import crypto from 'node:crypto';
import { toolNameKey, toolLevels } from './tools.js';

export const projectStages = ['ideation','prototype','production','paused','completed'];
const norm = (value) => String(value || '').trim().toLocaleLowerCase();

export function validateProjectPayload(value = {}) {
  const title=String(value.title||'').trim();
  if (!title) throw Object.assign(new Error('A project needs a title.'),{status:400});
  const description=String(value.description||'');
  if(description.length>1000)throw Object.assign(new Error('A description can hold at most 1000 characters.'),{status:400});
  const url=(field,label)=>{const v=String(value[field]||'').trim();if(!v)return null;try{const u=new URL(v);if(!['http:','https:'].includes(u.protocol))throw 0;return v;}catch{throw Object.assign(new Error(`That ${label} is not a link.`),{status:400});}};
  const websiteUrl=url('websiteUrl','website'),videoUrl=url('videoUrl','video');
  const stage=String(value.stage||'ideation');if(!projectStages.includes(stage))throw Object.assign(new Error('Unknown stage.'),{status:400});
  const visibility=String(value.visibility||'private');if(!['private','public'].includes(visibility))throw Object.assign(new Error('Choose a valid visibility.'),{status:400});
  const tags=[...new Map((Array.isArray(value.tags)?value.tags:[]).map(x=>String(x).trim()).filter(Boolean).map(name=>[norm(name),name])).values()].slice(0,8);
  const tools=[...new Map((Array.isArray(value.tools)?value.tools:[]).map(x=>({name:String(x?.name||'').trim(),level:x?.level||null})).filter(x=>x.name).map(x=>[toolNameKey(x.name),x])).values()];
  return {title,description,stage,websiteUrl,videoUrl,videoKind:videoUrl?(['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(new URL(videoUrl).hostname.toLowerCase())?'youtube':'other'):null,tags,tools,visibility};
}

async function fullProject(db,userId,id) {
  const q=await db.query('SELECT * FROM projects WHERE id=$1 AND user_id=$2',[id,userId]);if(!q.rowCount)return null;
  const [tools,tags]=await Promise.all([db.query('SELECT name,level FROM project_tools WHERE project_id=$1 ORDER BY position',[id]),db.query('SELECT name FROM project_tags WHERE project_id=$1 ORDER BY position',[id])]);
  const known=await db.query('SELECT name,name_key,level FROM user_tools WHERE user_id=$1',[userId]);const byKey=new Map(known.rows.map(x=>[x.name_key,x]));
  const p=q.rows[0];return {id:p.id,origin:p.origin,optionId:p.option_id,problemId:p.problem_id,title:p.title,description:p.description,stage:p.stage,websiteUrl:p.website_url,videoUrl:p.video_url,videoKind:p.video_kind,visibility:p.visibility,tools:tools.rows.map(t=>({name:t.name,level:byKey.get(toolNameKey(t.name))?.level??t.level??null})),tags:tags.rows.map(t=>t.name)};
}

export async function listProjects(db,userId){const ids=await db.query('SELECT id FROM projects WHERE user_id=$1 ORDER BY created_at DESC,id',[userId]);const profile=await db.query('SELECT profile_json FROM profiles WHERE user_id=$1',[userId]);const projects=[];for(const row of ids.rows)projects.push(await fullProject(db,userId,row.id));return {projects,profileProjectLines:profile.rows[0]?.profile_json?.projects||[]};}
export async function getProject(db,userId,id){return fullProject(db,userId,id);}
export async function saveProject(db,userId,input,id=null){const p=validateProjectPayload(input);const client=await db.connect();const projectId=id||crypto.randomUUID();try{await client.query('BEGIN');
  if(id){const old=await client.query('SELECT id FROM projects WHERE id=$1 AND user_id=$2 FOR UPDATE',[id,userId]);if(!old.rowCount){await client.query('ROLLBACK');return null;}await client.query(`UPDATE projects SET title=$3,description=$4,stage=$5,website_url=$6,video_url=$7,video_kind=$8,visibility=$9,updated_at=now() WHERE id=$1 AND user_id=$2`,[id,userId,p.title,p.description,p.stage,p.websiteUrl,p.videoUrl,p.videoKind,p.visibility]);await client.query('DELETE FROM project_tools WHERE project_id=$1',[id]);await client.query('DELETE FROM project_tags WHERE project_id=$1',[id]);}
  else await client.query(`INSERT INTO projects(id,user_id,origin,title,description,stage,website_url,video_url,video_kind,visibility) VALUES($1,$2,'external',$3,$4,$5,$6,$7,$8,$9)`,[projectId,userId,p.title,p.description,p.stage,p.websiteUrl,p.videoUrl,p.videoKind,p.visibility]);
  const known=await client.query('SELECT name,name_key,level FROM user_tools WHERE user_id=$1',[userId]);const map=new Map(known.rows.map(x=>[x.name_key,x]));
  for(let i=0;i<p.tools.length;i++){const t=p.tools[i],key=toolNameKey(t.name),held=map.get(key);let level=held?.level||t.level;if(!held&&!toolLevels.includes(level))throw Object.assign(new Error('Pick a level for each new tool.'),{status:400});if(!held){await client.query(`INSERT INTO user_tools(id,user_id,name,name_key,level,source) VALUES($1,$2,$3,$4,$5,'project') ON CONFLICT(user_id,name_key) DO NOTHING`,[crypto.randomUUID(),userId,t.name,key,level]);}await client.query('INSERT INTO project_tools(project_id,tool_key,name,level,position) VALUES($1,$2,$3,$4,$5)',[projectId,key,held?.name||t.name,held?.level||level,i+1]);}
  for(let i=0;i<p.tags.length;i++){const tag=p.tags[i];await client.query('INSERT INTO project_tags(project_id,tag_key,name,position) VALUES($1,$2,$3,$4)',[projectId,norm(tag),tag,i+1]);}
  await client.query('UPDATE profiles SET projects_offer_seen=true WHERE user_id=$1',[userId]);await client.query('COMMIT');
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}return fullProject(db,userId,projectId);}
export async function deleteProject(db,userId,id){const c=await db.connect();try{await c.query('BEGIN');const q=await c.query('DELETE FROM projects WHERE id=$1 AND user_id=$2 RETURNING id',[id,userId]);if(!q.rowCount){await c.query('ROLLBACK');return false;}await c.query('COMMIT');return true;}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e;}finally{c.release();}}
