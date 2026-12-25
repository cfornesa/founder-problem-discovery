import crypto from 'node:crypto';
import { toolNameKey, toolLevels, proposeProfileTools } from './tools.js';
import { writeSignal } from './profile-loop.js';

export const projectStages = ['ideation','prototype','production','paused','completed'];
const norm = (value) => String(value || '').trim().toLocaleLowerCase();
function slugBase(title){return Array.from(String(title).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'')).slice(0,60).join('').replace(/-+$/g,'')||'project';}
export function optionIsKept(kind, selectedOptionId, optionId, origin) {
  return selectedOptionId === optionId && (kind === 'pick' || (kind === 'own' && ['user','own'].includes(origin)));
}

export function validateProjectPayload(value = {}) {
  const title=String(value.title||'').trim();
  if (!title) throw Object.assign(new Error('A project needs a title.'),{status:400});
  const description=String(value.description||'');
  if(description.length>1000)throw Object.assign(new Error('A description can hold at most 1000 characters.'),{status:400});
  const context=String(value.context||'');
  if(context.length>5000)throw Object.assign(new Error('Project context can hold at most 5000 characters.'),{status:400});
  const partnerNote=String(value.partnerNote||'');
  if(partnerNote.length>1000)throw Object.assign(new Error('A private note can hold at most 1000 characters.'),{status:400});
  const url=(field,label)=>{const v=String(value[field]||'').trim();if(!v)return null;try{const u=new URL(v);if(!['http:','https:'].includes(u.protocol))throw 0;return v;}catch{throw Object.assign(new Error(`That ${label} is not a link.`),{status:400});}};
  const websiteUrl=url('websiteUrl','website'),videoUrl=url('videoUrl','video');
  const stage=String(value.stage||'ideation');if(!projectStages.includes(stage))throw Object.assign(new Error('Unknown stage.'),{status:400});
  const visibility=String(value.visibility||'private');if(!['private','public'].includes(visibility))throw Object.assign(new Error('Choose a valid visibility.'),{status:400});
  const tags=[...new Map((Array.isArray(value.tags)?value.tags:[]).map(x=>String(x).trim()).filter(Boolean).map(name=>[norm(name),name])).values()].slice(0,8);
  const tools=[...new Map((Array.isArray(value.tools)?value.tools:[]).map(x=>({name:String(x?.name||'').trim(),level:x?.level||null})).filter(x=>x.name).map(x=>[toolNameKey(x.name),x])).values()];
  if(tools.length>20)throw Object.assign(new Error('A project can hold at most 20 tools.'),{status:400});
  if(tools.some(t=>t.name.length>100))throw Object.assign(new Error('A tool name can hold at most 100 characters.'),{status:400});
  return {title,description,context,partnerNote,stage,websiteUrl,videoUrl,videoKind:videoUrl?(['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(new URL(videoUrl).hostname.toLowerCase())?'youtube':'other'):null,tags,tools,visibility};
}

async function fullProject(db,userId,id) {
  const q=await db.query('SELECT * FROM projects WHERE id=$1 AND user_id=$2',[id,userId]);if(!q.rowCount)return null;
  const [tools,tags]=await Promise.all([db.query('SELECT name,level FROM project_tools WHERE project_id=$1 ORDER BY position',[id]),db.query('SELECT name FROM project_tags WHERE project_id=$1 ORDER BY position',[id])]);
  const known=await db.query('SELECT name,name_key,level FROM user_tools WHERE user_id=$1',[userId]);const byKey=new Map(known.rows.map(x=>[x.name_key,x]));
  const p=q.rows[0];return {id:p.id,origin:p.origin,optionId:p.option_id,problemId:p.problem_id,title:p.title,description:p.description,context:p.context||'',partnerNote:p.partner_note||'',stage:p.stage,websiteUrl:p.website_url,videoUrl:p.video_url,videoKind:p.video_kind,visibility:p.visibility,publicSlug:p.public_slug,portfolioOrder:p.portfolio_order,createdAt:p.created_at,tools:tools.rows.map(t=>({name:t.name,level:byKey.get(toolNameKey(t.name))?.level??t.level??null})),tags:tags.rows.map(t=>t.name)};
}

export async function listProjects(db,userId) {
  const rows=await db.query('SELECT * FROM projects WHERE user_id=$1 ORDER BY created_at DESC,id',[userId]);
  const profile=await db.query('SELECT profile_json FROM profiles WHERE user_id=$1',[userId]);
  const profileProjectLines=profile.rows[0]?.profile_json?.projects||[];
  if(!rows.rows.length)return {projects:[],profileProjectLines};
  const ids=rows.rows.map(p=>p.id);
  const [tools,tags,known]=await Promise.all([
    db.query('SELECT project_id,name,level FROM project_tools WHERE project_id=ANY($1::text[]) ORDER BY position',[ids]),
    db.query('SELECT project_id,name FROM project_tags WHERE project_id=ANY($1::text[]) ORDER BY position',[ids]),
    db.query('SELECT name,name_key,level FROM user_tools WHERE user_id=$1',[userId])
  ]);
  const byKey=new Map(known.rows.map(x=>[x.name_key,x]));
  const toolsByProject=new Map(),tagsByProject=new Map();
  for(const t of tools.rows){
    if(!toolsByProject.has(t.project_id))toolsByProject.set(t.project_id,[]);
    toolsByProject.get(t.project_id).push({name:t.name,level:byKey.get(toolNameKey(t.name))?.level??t.level??null});
  }
  for(const t of tags.rows){
    if(!tagsByProject.has(t.project_id))tagsByProject.set(t.project_id,[]);
    tagsByProject.get(t.project_id).push(t.name);
  }
  const projects=rows.rows.map(p=>({id:p.id,origin:p.origin,optionId:p.option_id,problemId:p.problem_id,title:p.title,description:p.description,context:p.context||'',partnerNote:p.partner_note||'',stage:p.stage,websiteUrl:p.website_url,videoUrl:p.video_url,videoKind:p.video_kind,visibility:p.visibility,publicSlug:p.public_slug,portfolioOrder:p.portfolio_order,createdAt:p.created_at,tools:toolsByProject.get(p.id)||[],tags:tagsByProject.get(p.id)||[]}));
  return {projects,profileProjectLines};
}
export async function getProject(db,userId,id){return fullProject(db,userId,id);}
export async function saveProject(db,userId,input,id=null,callerClient=null){const p=validateProjectPayload(input);if(id){const links=await (callerClient||db).query("SELECT count(*)::int AS count FROM owner_links WHERE user_id=$1 AND owner_kind='project' AND owner_id=$2",[userId,id]);if(Number(links.rows[0]?.count||0)+[p.websiteUrl,p.videoUrl].filter(Boolean).length>5)throw Object.assign(new Error('A project can have at most five links, including its website and video.'),{status:400});}const client=callerClient||await db.connect();const projectId=id||crypto.randomUUID();const existingProjectTools=new Set();try{if(!callerClient)await client.query('BEGIN');
  if(id){const old=await client.query('SELECT id FROM projects WHERE id=$1 AND user_id=$2 FOR UPDATE',[id,userId]);if(!old.rowCount){if(!callerClient)await client.query('ROLLBACK');return null;}const oldTools=await client.query('SELECT tool_key FROM project_tools WHERE project_id=$1',[id]);for(const row of oldTools.rows)existingProjectTools.add(row.tool_key);await client.query(`UPDATE projects SET title=$3,description=$4,partner_note=$5,stage=$6,website_url=$7,video_url=$8,video_kind=$9,visibility=$10,context=$11,updated_at=now() WHERE id=$1 AND user_id=$2`,[id,userId,p.title,p.description,p.partnerNote,p.stage,p.websiteUrl,p.videoUrl,p.videoKind,p.visibility,p.context]);await client.query('DELETE FROM project_tools WHERE project_id=$1',[id]);await client.query('DELETE FROM project_tags WHERE project_id=$1',[id]);}
  else await client.query(`INSERT INTO projects(id,user_id,origin,title,description,partner_note,stage,website_url,video_url,video_kind,visibility,context) VALUES($1,$2,'external',$3,$4,$5,$6,$7,$8,$9,$10,$11)`,[projectId,userId,p.title,p.description,p.partnerNote,p.stage,p.websiteUrl,p.videoUrl,p.videoKind,p.visibility,p.context]);
  if(p.visibility==='public'){
    const current=await client.query('SELECT public_slug FROM projects WHERE id=$1 AND user_id=$2 FOR UPDATE',[projectId,userId]);
    if(current.rows[0]?.public_slug==null){const base=slugBase(p.title);let slug=base,n=2;while((await client.query('SELECT 1 FROM projects WHERE user_id=$1 AND public_slug=$2 AND id<>$3',[userId,slug,projectId])).rowCount)slug=`${base}-${n++}`;await client.query('UPDATE projects SET public_slug=$2 WHERE id=$1 AND public_slug IS NULL',[projectId,slug]);}
  }
  const known=await client.query('SELECT name,name_key,level FROM user_tools WHERE user_id=$1',[userId]);const map=new Map(known.rows.map(x=>[x.name_key,x]));
  for(let i=0;i<p.tools.length;i++){const t=p.tools[i],key=toolNameKey(t.name),held=map.get(key);const preservedNull=!held&&existingProjectTools.has(key)&&t.level==null;let level=held?.level||t.level;if(!held&&!toolLevels.includes(level)&&!preservedNull)throw Object.assign(new Error('Pick a level for each new tool.'),{status:400});if(!held&&!preservedNull){await client.query(`INSERT INTO user_tools(id,user_id,name,name_key,level,source) VALUES($1,$2,$3,$4,$5,'project') ON CONFLICT(user_id,name_key) DO NOTHING`,[crypto.randomUUID(),userId,t.name,key,level]);}await client.query('INSERT INTO project_tools(project_id,tool_key,name,level,position) VALUES($1,$2,$3,$4,$5)',[projectId,key,held?.name||t.name,held?.level??(preservedNull?null:level),i+1]);}
  for(let i=0;i<p.tags.length;i++){const tag=p.tags[i];await client.query('INSERT INTO project_tags(project_id,tag_key,name,position) VALUES($1,$2,$3,$4)',[projectId,norm(tag),tag,i+1]);}
  await client.query('UPDATE profiles SET projects_offer_seen=true WHERE user_id=$1',[userId]);await writeProjectProposals(client,userId,projectId,p);if(!callerClient)await client.query('COMMIT');
 }catch(e){if(!callerClient)await client.query('ROLLBACK').catch(()=>{});throw e;}finally{if(!callerClient)client.release();}return fullProject(callerClient||db,userId,projectId);}

function includesToolName(text,name){const escaped=String(name).trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+');if(!escaped)return false;return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`,'iu').test(text);}
async function writeProjectProposals(db,userId,projectId,p){
  const dictionary=await db.query(`SELECT name FROM user_tools WHERE user_id=$1
    UNION SELECT name FROM tool_proposals WHERE user_id=$1
    UNION SELECT tool_name AS name FROM option_tools WHERE user_id=$1
    UNION SELECT pt.name FROM project_tools pt JOIN projects pj ON pj.id=pt.project_id WHERE pj.user_id=$1`,[userId]);
  const held=await db.query('SELECT name_key FROM user_tools WHERE user_id=$1',[userId]);const heldKeys=new Set(held.rows.map(r=>r.name_key));const savedKeys=new Set(p.tools.map(t=>toolNameKey(t.name)));
  const text=`${p.title}\n${p.description}`;const candidates=new Map();for(const row of dictionary.rows){const key=toolNameKey(row.name);if(!key||heldKeys.has(key)||savedKeys.has(key)||candidates.has(key)||!includesToolName(text,row.name))continue;candidates.set(key,{name:row.name,level:null});}
  await proposeProfileTools(db,userId,[...candidates.values()],{sourceKind:'project',sourceId:projectId,reasonText:`Mentioned in project: ${p.title}`});
  if(p.stage!=='production'||!p.tools.length)return;
  const waiting=await db.query(`SELECT 1 FROM profile_proposals pp WHERE pp.user_id=$1 AND pp.profile_part='projects' AND pp.action='add' AND pp.status='proposed'
    AND EXISTS (SELECT 1 FROM signal_ledger sl WHERE sl.user_id=pp.user_id AND sl.counted_for=pp.id AND sl.source_kind='project' AND sl.source_id=$2) LIMIT 1`,[userId,projectId]);
  if(waiting.rowCount)return;
  const names=p.tools.map(t=>t.name);const toolText=names.length===1?names[0]:`${names.slice(0,-1).join(', ')} and ${names.at(-1)}`;const sentence=`Built ${p.title} with ${toolText}.`;
  await writeSignal(db,userId,{signalClass:'direct',signalKey:`project-production:${projectId}`,profilePart:'projects',sourceKind:'project',sourceId:projectId,detail:{answer:sentence,example:p.title,profilePart:'projects'},proposalText:sentence,reasonText:`From your project: ${p.title}`});
}

export async function startProjectFromOption(db,userId,optionId){
  const option=await db.query(`SELECT o.id,o.problem_id,o.origin,o.text,COALESCE(e.after_text,o.text) AS current_text,d.kind AS decision_kind,d.option_id AS selected_option_id
    FROM options o LEFT JOIN decisions d ON d.problem_id=o.problem_id AND d.user_id=o.user_id AND d.is_current=true
    LEFT JOIN LATERAL (SELECT oe.after_text FROM option_edits oe WHERE oe.decision_id=d.id AND oe.option_id=o.id ORDER BY oe.created_at DESC,oe.id DESC LIMIT 1) e ON true
    WHERE o.id=$1 AND o.user_id=$2`,[optionId,userId]);
  if(!option.rowCount)return {notFound:true};const row=option.rows[0];if(!optionIsKept(row.decision_kind,row.selected_option_id,row.id,row.origin))return {notKept:true};
  const existing=await db.query("SELECT id FROM projects WHERE user_id=$1 AND origin='platform' AND option_id=$2",[userId,optionId]);if(existing.rowCount)return {project:await fullProject(db,userId,existing.rows[0].id),created:false};
  const client=await db.connect();const id=crypto.randomUUID();let optionTools=[];try{await client.query('BEGIN');
    await client.query(`INSERT INTO projects(id,user_id,origin,option_id,problem_id,title,description,stage,visibility) VALUES($1,$2,'platform',$3,$4,$5,'','ideation','private')`,[id,userId,row.id,row.problem_id,row.current_text]);
    const tools=await client.query('SELECT tool_name,tool_key,position FROM option_tools WHERE user_id=$1 AND option_id=$2 ORDER BY position',[userId,row.id]);optionTools=tools.rows;for(const t of optionTools)await client.query('INSERT INTO project_tools(project_id,tool_key,name,level,position) VALUES($1,$2,$3,NULL,$4)',[id,toolNameKey(t.tool_name)||t.tool_key,t.tool_name,t.position]);
    await client.query('UPDATE profiles SET projects_offer_seen=true WHERE user_id=$1',[userId]);
    const project={title:row.current_text,description:'',stage:'ideation',websiteUrl:'',videoUrl:'',tags:[],tools:optionTools.map(t=>({name:t.tool_name,level:null})),visibility:'private'};await writeProjectProposals(client,userId,id,project);
    await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK').catch(()=>{});if(error.code==='23505'){const concurrent=await db.query("SELECT id FROM projects WHERE user_id=$1 AND origin='platform' AND option_id=$2",[userId,row.id]);if(concurrent.rowCount)return {project:await fullProject(db,userId,concurrent.rows[0].id),created:false};}throw error;}finally{client.release();}
  return {project:await fullProject(db,userId,id),created:true};
}
export async function deleteProject(db,userId,id){
  const c=await db.connect();
  try{
    await c.query('BEGIN');
    const q=await c.query('DELETE FROM projects WHERE id=$1 AND user_id=$2 RETURNING id',[id,userId]);
    if(!q.rowCount){await c.query('ROLLBACK');return false;}
    await c.query("DELETE FROM owner_links WHERE user_id=$1 AND owner_kind='project' AND owner_id=$2",[userId,id]);
    await c.query("DELETE FROM owner_photos WHERE user_id=$1 AND owner_kind='project' AND owner_id=$2",[userId,id]);
    await c.query(`DELETE FROM profile_proposals WHERE user_id=$1 AND signal_ids ?| ARRAY(
      SELECT id FROM signal_ledger WHERE user_id=$1 AND source_kind='project' AND source_id=$2)`,[userId,id]);
    await c.query("DELETE FROM signal_ledger WHERE user_id=$1 AND source_kind='project' AND source_id=$2",[userId,id]);
    await c.query("DELETE FROM tool_proposals WHERE user_id=$1 AND source_kind='project' AND source_id=$2",[userId,id]);
    await c.query('COMMIT');
    return true;
  }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e;}finally{c.release();}
}
