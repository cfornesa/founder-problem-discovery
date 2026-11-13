import crypto from 'node:crypto';
import { computeGauge, readStrongTags } from './learning.js';

export const FACTS_PART = 'facts';
export const PROFILE_PARTS = ['summary', 'skills', 'workHistory', 'education', 'traits', 'interests', 'projects', 'limits', 'facts', 'intents'];

const passLabels = { too_big: 'too big', wrong_audience: 'for the wrong audience', too_costly: 'too costly', too_similar: 'too similar', not_my_skills: 'outside their skills' };
const failureLabels = { all_too_similar: 'too similar', none_fits_my_skills: 'outside their skills', wrong_problem: 'the wrong problem', better_angle: 'a better angle', too_big: 'too big', bad_timing: 'poorly timed' };
const titles = { best_fit: 'Best fit', fastest_to_build: 'Fastest to build', most_novel: 'Most novel', most_useful: 'Most useful' };
const uid = () => crypto.randomUUID();

function repeatedDirection(key, rows) {
  const [, kind, value] = key.split(':');
  if (kind === 'pass_reason') return { text: `Tends to pass on projects that are ${passLabels[value] || value.replaceAll('_', ' ')}`, example: rows[0].detail?.example || 'a recent project' };
  if (key.startsWith('rating:high:')) {
    const tag = key.slice('rating:high:'.length).replace(/\b\w/g, (letter) => letter.toUpperCase());
    return { text: `Interested in ${tag}`, example: rows[0].detail?.example || 'a recent project' };
  }
  if (key.startsWith('notme:')) {
    const tag = key.slice('notme:'.length);
    return { text: `Not interested in ${tag}`, example: rows[0].detail?.example || 'a recent project' };
  }
  return null;
}

export async function evaluateSignals(db, userId) {
  const groups = await db.query(`SELECT signal_key, array_agg(id ORDER BY created_at, id) AS ids,
    jsonb_agg(detail ORDER BY created_at, id) AS details, count(*)::int AS count
    FROM signal_ledger WHERE user_id=$1 AND signal_class='repeated' AND counted_for IS NULL
    GROUP BY signal_key HAVING count(*) >= 3`, [userId]);
  for (const group of groups.rows) {
    const direction = repeatedDirection(group.signal_key, group.details.map((detail) => ({ detail })));
    if (!direction) continue;
    const key = group.signal_key;
    const profilePart = group.details[0]?.profilePart || FACTS_PART;
    const existing = await db.query(`SELECT 1 FROM profile_proposals WHERE user_id=$1 AND profile_part=$2 AND action='add' AND new_text=$3 AND status IN ('proposed','accepted') LIMIT 1`, [userId, profilePart, direction.text]);
    if (existing.rowCount) continue;
    const rejected = await db.query(`SELECT 1 FROM profile_proposals WHERE user_id=$1 AND profile_part=$2 AND action='add' AND new_text=$3 AND status='rejected' LIMIT 1`, [userId, profilePart, direction.text]);
    if (rejected.rowCount) continue;
    const id = uid();
    const reason = `${group.count} signals point this way. One example is “${direction.example}”.`;
    await db.query(`INSERT INTO profile_proposals(id,user_id,action,profile_part,new_text,reason_text,signal_ids,status)
      VALUES($1,$2,'add',$3,$4,$5,$6::jsonb,'proposed')`, [id, userId, profilePart, direction.text, reason, JSON.stringify(group.ids)]);
    await db.query(`UPDATE signal_ledger SET counted_for=$2 WHERE id=ANY($1::text[]) AND user_id=$3`, [group.ids, id, userId]);
  }
}

export async function writeSignal(db, userId, signal) {
  const id = uid();
  await db.query(`INSERT INTO signal_ledger(id,user_id,signal_class,signal_key,detail,source_kind,source_id,profile_part)
    VALUES($1,$2,$3,$4,$5::jsonb,$6,$7,$8)`, [id, userId, signal.signalClass, signal.signalKey,
    JSON.stringify(signal.detail || {}), signal.sourceKind || null, signal.sourceId || null, signal.profilePart || null]);
  if (signal.signalClass === 'direct') {
    if (signal.propose === false) return id;
    const proposalId = uid();
    const quoted = signal.detail.answer;
    const proposedText = signal.proposalText || quoted;
    const blocked = await db.query(`SELECT 1 FROM profile_proposals WHERE user_id=$1 AND profile_part=$2 AND action='add' AND new_text=$3 AND status IN ('proposed','accepted','rejected') LIMIT 1`, [userId,signal.profilePart || FACTS_PART,proposedText]);
    if (blocked.rowCount) return id;
    await db.query(`INSERT INTO profile_proposals(id,user_id,action,profile_part,new_text,reason_text,signal_ids,status)
      VALUES($1,$2,'add',$3,$4,$5,$6::jsonb,'proposed')`, [proposalId,userId,signal.profilePart || FACTS_PART,proposedText,
      signal.reasonText || `You wrote “${quoted}”.`,JSON.stringify([id])]);
    await db.query('UPDATE signal_ledger SET counted_for=$2 WHERE id=$1 AND user_id=$3', [id, proposalId, userId]);
  } else if (signal.signalClass === 'repeated') await evaluateSignals(db, userId);
  return id;
}

function weekWindow(date = new Date()) {
  const value=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()));
  value.setUTCDate(value.getUTCDate()-((value.getUTCDay()+6)%7));
  return value.toISOString().slice(0,10);
}

const firstSetQuestions=(tags=[])=>[
  {kind:'direct',type:'tags',profile_part:'facts',text:'What types of problems do you want to solve?',choices:tags,trigger:{kind:'first_set'}},
  {kind:'direct',type:'tags',profile_part:'facts',text:'What types of problems do you enjoy solving?',choices:tags,trigger:{kind:'first_set'}},
  {kind:'direct',type:'tags',profile_part:'facts',text:'What types of problems do you not want, even if you could solve them?',choices:tags,trigger:{kind:'first_set'}},
  {kind:'direct',type:'choice',profile_part:'facts',text:'How much time do you have for a project in a normal week?',choices:['under 2 hours','2–5 hours','5–10 hours','more'],trigger:{kind:'first_set'}},
  {kind:'direct',type:'choice',profile_part:'facts',text:'Do you want projects you can do alone, projects with others, or both?',choices:['alone','with others','both'],trigger:{kind:'first_set'}},
  {kind:'direct',type:'text',profile_part:'facts',optional:true,text:'Is there an area you are curious about but have no background in?',choices:[],trigger:{kind:'first_set'}},
  {kind:'proxy',type:'choice',profile_part:null,text:'Wordle or Sudoku?',choices:['Wordle','Sudoku'],trigger:{kind:'first_set'},workingNotes:{Wordle:'You lean toward language and patterns in words, and small daily puzzles.',Sudoku:'You lean toward number logic and clear rules.'}},
  {kind:'proxy',type:'choice',profile_part:null,text:'Cook from a recipe, or cook from what is in the kitchen?',choices:['Recipe','Kitchen'],trigger:{kind:'first_set'},workingNotes:{Recipe:'You lean toward a structured process with known steps.',Kitchen:'You lean toward improvising with what exists.'}},
];

export async function offerFirstSet(db,userId) {
  const profile=await db.query('SELECT 1 FROM profiles WHERE user_id=$1',[userId]); if(!profile.rowCount)return null;
  const window=weekWindow();
  const existing=await db.query('SELECT id FROM profile_followups WHERE user_id=$1 LIMIT 1',[userId]); if(existing.rowCount)return null;
  const tags=await db.query('SELECT DISTINCT lower(tag) AS tag FROM problems p CROSS JOIN LATERAL jsonb_array_elements_text(p.tags) tag WHERE p.user_id=$1 ORDER BY tag LIMIT 30',[userId]);
  const questions=firstSetQuestions(tags.rows.map(row=>row.tag));
  try {
    const result=await db.query(`INSERT INTO profile_followups(id,user_id,window_start,trigger_kind,questions,status)
      VALUES($1,$2,$3,'first_set',$4::jsonb,'offered') RETURNING *`,[uid(),userId,window,JSON.stringify(questions)]);
    return result.rows[0];
  } catch(error) { if(error.code==='23505')return null; throw error; }
}

function profileNamesTag(profile,tag) {
  const normalized=String(tag).toLowerCase();
  return ['summary','skills','workHistory','education','traits','interests','projects','limits','facts']
    .some(part=>Array.isArray(profile?.[part])?profile[part].some(line=>String(line).toLowerCase().includes(normalized)):String(profile?.[part]||'').toLowerCase().includes(normalized));
}
const displayTag=(tag)=>String(tag).replace(/\b\w/g,letter=>letter.toUpperCase());

async function skippedRecently(db,userId,trigger,tag,currentWindow) {
  const rows=await db.query("SELECT window_start,answers FROM profile_followups WHERE user_id=$1 AND status IN ('offered','answered','skipped') AND window_start >= $2::date - 28",[userId,currentWindow]);
  return rows.rows.some(row=>(row.answers?.items||[]).some(answer=>{
    if(!answer.skipped)return false;
    if(trigger==='conflict'||trigger==='new_interest')return ['conflict','new_interest'].includes(answer.trigger?.kind)&&String(answer.trigger?.tag||'')===String(tag||'');
    if(trigger==='gap')return answer.trigger?.kind==='gap'&&answer.trigger?.part===tag;
    return answer.trigger?.kind===trigger&&String(answer.trigger?.tag||'')===String(tag||'');
  }));
}

export async function evaluateFollowups(db,userId) {
  const window=weekWindow();
  const existing=await db.query('SELECT 1 FROM profile_followups WHERE user_id=$1 AND window_start=$2',[userId,window]); if(existing.rowCount)return null;
  const profileResult=await db.query('SELECT profile_json FROM profiles WHERE user_id=$1',[userId]); if(!profileResult.rowCount)return null;
  const profile=profileResult.rows[0].profile_json;
  const kept=await db.query(`SELECT count(DISTINCT p.id)::int AS count FROM problems p
    LEFT JOIN decisions d ON d.problem_id=p.id AND d.user_id=p.user_id AND d.is_current=true
    LEFT JOIN ratings r ON r.problem_id=p.id AND r.user_id=p.user_id
    WHERE p.user_id=$1 AND (d.kind IN ('pick','own') OR (d.id IS NULL AND r.interest IN (4,5)))`,[userId]);
  const questions=[];
  if(kept.rows[0].count>0) {
    const gauge=await computeGauge(db,userId);
    for(const row of gauge.tags.filter(item=>item.note)) {
      const statedWithoutShown=row.note==='You say this matters. Your picks do not show it yet.';
      const label=displayTag(row.tag);
      const text=statedWithoutShown?`Your profile says ${label} matters to you, but your picks have not shown it. Which fits?`:`Your picks keep returning to ${label}, but your profile does not name it. Which fits?`;
      const choices=statedWithoutShown?['Still matters','Matters less now','The projects were wrong']:['Add it to my profile','Not a real interest','Ask me later'];
      if(await skippedRecently(db,userId,'conflict',row.tag,window))continue;
      questions.push({kind:'direct',type:'choice',profile_part:'facts',text,choices,trigger:{kind:'conflict',tag:row.tag,statedWithoutShown}});
      if(questions.length===3)break;
    }
    if(questions.length<3) {
      const strong=await readStrongTags(db,userId);
      const claimed=new Set(questions.filter(q=>q.trigger?.kind==='conflict').map(q=>q.trigger.tag));
      const last=await db.query(`SELECT created_at FROM profile_followups f WHERE user_id=$1
        AND (status IN ('answered','skipped') OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(COALESCE(answers->'items','[]'::jsonb)) item WHERE item->>'skipped'='true'
        )) ORDER BY created_at DESC LIMIT 1`,[userId]);
      const since=last.rows[0]?.created_at||new Date(0);
      const recent=await db.query(`SELECT lower(tag) AS tag FROM (
        SELECT p.id,tag FROM problems p JOIN weeks w ON w.id=p.week_id AND w.user_id=p.user_id
        LEFT JOIN decisions d ON d.problem_id=p.id AND d.user_id=p.user_id AND d.is_current=true
        LEFT JOIN ratings r ON r.problem_id=p.id AND r.user_id=p.user_id
        JOIN options o ON o.problem_id=p.id AND o.user_id=p.user_id
        CROSS JOIN LATERAL unnest(ARRAY[o.mechanism_tag,o.audience_tag]) AS tag
        WHERE p.user_id=$1 AND w.created_at>$2 AND
          ((d.kind IN ('pick','own') AND o.id=d.option_id) OR (d.id IS NULL AND r.interest IN (4,5)))
      ) s WHERE tag IS NOT NULL GROUP BY lower(tag) HAVING count(DISTINCT id)>=2`,[userId,since]);
      const recentTags=new Set(recent.rows.map(row=>row.tag));
      for(const tag of strong) {
        if(!recentTags.has(tag)||profileNamesTag(profile,tag)||claimed.has(tag)||await skippedRecently(db,userId,'new_interest',tag,window))continue;
        questions.push({kind:'direct',type:'choice',profile_part:'facts',text:`Your picks have started returning to ${displayTag(tag)}. Is this a lasting interest?`,choices:['Yes, add it','Just lately','No'],trigger:{kind:'new_interest',tag}});
        if(questions.length===3)break;
      }
    }
    if(questions.length<3) {
      const facts=Array.isArray(profile.facts)?profile.facts.filter(Boolean):[];
      if(!facts.length) {
        const tags=await db.query('SELECT DISTINCT lower(tag) AS tag FROM problems p CROSS JOIN LATERAL jsonb_array_elements_text(p.tags) tag WHERE p.user_id=$1 ORDER BY tag LIMIT 30',[userId]);
        questions.push({...firstSetQuestions(tags.rows.map(row=>row.tag))[0],trigger:{kind:'gap',part:'facts'}});
      }
      if(questions.length<3&&!(profile.intents||[]).length&&!await skippedRecently(db,userId,'gap','intents',window)) {
        questions.push({kind:'direct',type:'multi_choice',profile_part:'intents',text:'What do you want these projects to be for?',choices:['Career or income','Learning or study','Fun','Community'],choiceValues:['career','learning','fun','community'],trigger:{kind:'gap',part:'intents'}});
      }
    }
  }
  if(!questions.length)return null;
  const triggerKind=questions.some(q=>q.trigger.kind==='conflict')?'conflict':questions.some(q=>q.trigger.kind==='new_interest')?'new_interest':'gap';
  try {
    const result=await db.query(`INSERT INTO profile_followups(id,user_id,window_start,trigger_kind,questions,status)
      VALUES($1,$2,$3,$4,$5::jsonb,'offered') RETURNING *`,[uid(),userId,window,triggerKind,JSON.stringify(questions.slice(0,3))]);
    return result.rows[0];
  } catch(error) { if(error.code==='23505')return null; throw error; }
}

function responseLine(question,answer) {
  const value=Array.isArray(answer)?answer.join(', '):String(answer).trim();
  if(question.trigger?.kind==='conflict'||question.trigger?.kind==='new_interest')return `Interested in ${displayTag(question.trigger.tag)}`;
  if(question.text==='What types of problems do you want to solve?')return `I want to solve ${value} problems.`;
  if(question.text==='What types of problems do you enjoy solving?')return `I enjoy solving ${value} problems.`;
  if(question.text==='What types of problems do you not want, even if you could solve them?')return `Not interested in ${value}.`;
  if(question.text==='How much time do you have for a project in a normal week?')return `I have ${value} for a project in a normal week.`;
  if(question.text==='Do you want projects you can do alone, projects with others, or both?')return `I want to work ${value}.`;
  if(question.text==='Is there an area you are curious about but have no background in?')return value;
  if(question.profile_part==='intents')return value;
  return value;
}

async function proposalForRemove(db,userId,followupId,question,answer,signalId,profilePart='facts') {
  const profile=(await db.query('SELECT profile_json FROM profiles WHERE user_id=$1',[userId])).rows[0]?.profile_json||{};
  const tag=String(question.trigger?.tag||'').toLowerCase();
  let oldText=null;
  for(const part of ['facts','skills','workHistory','education','traits','interests','projects','limits']) {
    const line=(profile[part]||[]).find(value=>String(value).toLowerCase().includes(tag));
    if(line){profilePart=part;oldText=line;break;}
  }
  if(!oldText)return null;
  const blocked=await db.query("SELECT 1 FROM profile_proposals WHERE user_id=$1 AND profile_part=$2 AND action='remove' AND old_text=$3 AND status IN ('proposed','accepted','rejected') LIMIT 1",[userId,profilePart,oldText]);
  if(blocked.rowCount)return null;
  const proposalId=uid();
  await db.query(`INSERT INTO profile_proposals(id,user_id,action,profile_part,old_text,reason_text,signal_ids,status)
    VALUES($1,$2,'remove',$3,$4,$5,$6::jsonb,'proposed')`,[proposalId,userId,profilePart,oldText,`You answered “${answer}” to “${question.text}”.`,JSON.stringify([signalId])]);
  await db.query('UPDATE signal_ledger SET counted_for=$2 WHERE id=$1 AND user_id=$3',[signalId,proposalId,userId]);
  return proposalId;
}

export async function answerFollowup(db,userId,followupId,{index,answer,skip=false,note,skipAll=false}) {
  const client=await db.connect(); let followup,question,items,becameAnswered=false;
  try {
    await client.query('BEGIN');
    const found=await client.query("SELECT * FROM profile_followups WHERE id=$1 AND user_id=$2 AND status IN ('offered','answered') FOR UPDATE",[followupId,userId]);
    if(!found.rowCount)throw new Error('This follow-up is no longer waiting.');
    followup=found.rows[0]; items=followup.answers?.items||[];
    if(skipAll){if(followup.status!=='offered')throw new Error('This set has already been answered.');await client.query("UPDATE profile_followups SET status='skipped',answers=$3::jsonb WHERE id=$1 AND user_id=$2",[followupId,userId,JSON.stringify({items:[...items,{skipAll:true}]})]);await client.query('COMMIT');return {status:'skipped'};}
    const questions=followup.questions||[]; question=questions[index];
    if(!question)throw new Error('Choose a question in this set.');
    const value=Array.isArray(answer)?answer.map(item=>String(item).trim()).filter(Boolean):String(answer||'').trim();
    if(!skip && question.type==='multi_choice' && (!Array.isArray(value) || value.length===0))throw new Error('Choose at least one answer or skip this question.');
    if(!skip && !value && question.optional!==true)throw new Error('Choose an answer or skip this question.');
    const shouldSkip=skip||(!value&&question.optional===true);
    const prior=items.filter(item=>item.index!==index);
    const existing=items.find(item=>item.index===index&&!item.skipped);
    if(existing){await client.query('ROLLBACK');return {status:followup.status,alreadyAnswered:true};}
    const item={index,answer:shouldSkip?'skip':value,skipped:Boolean(shouldSkip),trigger:question.trigger||null,...(note!==undefined?{note:String(note)}:{})};
    items=[...prior,item];
    const answered=items.some(entry=>!entry.skipped&&!entry.skipAll&&entry.answer);
    becameAnswered=followup.status!=='answered'&&answered;
    await client.query('UPDATE profile_followups SET status=$3,answers=$4::jsonb WHERE id=$1 AND user_id=$2',[followupId,userId,answered?'answered':followup.status,JSON.stringify({items})]);
    await client.query('COMMIT');
  } catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;} finally{client.release();}
  if(skip||(!answer&&question.optional===true))return {status:'offered',skipped:true};
  const answerText=Array.isArray(answer)?answer.join(', '):String(answer||'').trim();
  if(question.kind==='proxy') {
    const mapping=question.workingNotes?.[answerText]||'';
    if(note!==undefined && String(note).trim()==='') {
      const prefix=question.text==='Wordle or Sudoku?'?'proxy:puzzle:':'proxy:cooking:';
      await db.query("DELETE FROM signal_ledger WHERE user_id=$1 AND source_kind='followup' AND source_id=$2 AND signal_class='proxy' AND signal_key LIKE $3",[userId,followupId,`${prefix}%`]);
    return {status:'answered',workingNote:'',becameAnswered};
    }
    const noteValue=note===undefined?mapping:String(note);
    const proxyKey=question.text==='Wordle or Sudoku?'?`proxy:puzzle:${answerText.toLowerCase()}`:`proxy:cooking:${answerText.toLowerCase()}`;
    const prefix=question.text==='Wordle or Sudoku?'?'proxy:puzzle:':'proxy:cooking:';
    await db.query("DELETE FROM signal_ledger WHERE user_id=$1 AND source_kind='followup' AND source_id=$2 AND signal_class='proxy' AND signal_key LIKE $3",[userId,followupId,`${prefix}%`]);
    await db.query(`INSERT INTO signal_ledger(id,user_id,signal_class,signal_key,detail,source_kind,source_id)
      VALUES($1,$2,'proxy',$3,$4::jsonb,'followup',$5)`,[uid(),userId,proxyKey,JSON.stringify({answer:answerText,note:noteValue}),followupId]);
    return {status:'answered',workingNote:noteValue,becameAnswered};
  }
  const trigger=question.trigger||{};
  if(question.profile_part==='intents') {
    const values=Array.isArray(answer)?answer:[answer];
    for(const value of values) await writeSignal(db,userId,{signalClass:'direct',signalKey:`answer:gap:intents:${value}`,profilePart:'intents',sourceKind:'followup',sourceId:followupId,detail:{answer:value,question:question.text},proposalText:String(value),reasonText:`You chose “${value}” for “${question.text}”.`});
    return {status:'answered',becameAnswered};
  }
  const noProposal=(trigger.kind==='conflict'&&['Still matters','Not a real interest','The projects were wrong','Ask me later'].includes(answerText))
    ||(trigger.kind==='new_interest'&&answerText!=='Yes, add it')
    ||(trigger.kind==='conflict'&&answerText==='Matters less now');
  const line=responseLine(question,answer);
  const proposeText=noProposal?null:line;
  const signalId=await writeSignal(db,userId,{signalClass:'direct',signalKey:`answer:${trigger.kind||'followup'}:${index}`,profilePart:question.profile_part||FACTS_PART,sourceKind:'followup',sourceId:followupId,detail:{answer:answerText,question:question.text},propose:!noProposal,...(proposeText?{proposalText:proposeText,reasonText:`You answered “${answerText}” to “${question.text}”.`}:{})});
  if(trigger.kind==='conflict'&&answerText==='Matters less now')return {status:'answered',proposalId:await proposalForRemove(db,userId,followupId,question,answerText,signalId),becameAnswered};
  return {status:'answered',becameAnswered};
}

export async function determineShareOffer(db,userId,followupId,decisionCount) {
  const followup=await db.query("SELECT id FROM profile_followups WHERE id=$1 AND user_id=$2 AND status='answered' AND share_offer IS NULL",[followupId,userId]);
  if(!followup.rowCount)return null;
  const pending=await db.query("SELECT 1 FROM profile_followups WHERE user_id=$1 AND share_offer->>'status'='offered' LIMIT 1",[userId]);
  if(pending.rowCount)return null;
  await db.query('INSERT INTO run_settings(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING',[userId]);
  const [kept,ratings,settings]=await Promise.all([
    db.query(`SELECT count(DISTINCT p.id)::int AS count FROM problems p
      LEFT JOIN decisions d ON d.problem_id=p.id AND d.user_id=p.user_id AND d.is_current=true
      LEFT JOIN ratings r ON r.problem_id=p.id AND r.user_id=p.user_id
      WHERE p.user_id=$1 AND (d.kind IN ('pick','own') OR (d.id IS NULL AND r.interest IN (4,5)))`,[userId]),
    db.query('SELECT count(*)::int AS count FROM ratings WHERE user_id=$1',[userId]),
    db.query('SELECT profile_share FROM run_settings WHERE user_id=$1',[userId]),
  ]);
  const keptCount=kept.rows[0].count;
  const current=settings.rows[0].profile_share;
  const band=keptCount>=6&&decisionCount>=10?75:decisionCount>0||ratings.rows[0].count>0?70:60;
  const proposed=current+Math.max(-10,Math.min(10,band-current));
  if(proposed===current)return null;
  const rejected=await db.query(`SELECT 1 FROM profile_followups WHERE user_id=$1
    AND share_offer->>'status'='rejected' AND share_offer->>'current'=$2 AND share_offer->>'proposed'=$3 LIMIT 1`,[userId,String(current),String(proposed)]);
  if(rejected.rowCount)return null;
  const reason=band===75?`You hold ${keptCount} kept ideas and ${decisionCount} decisions. That is a rich signal, so sets can lean ${proposed<current?'less':'more'} on your profile.`
    :band===70?'You have ratings and picks on record. Sets can lean on your profile at the base degree.'
      :proposed<current?'Your profile signal is still thin. Sets can lean less on your profile for now.'
        :'Your profile signal is still thin. The share moves toward the base degree for now.';
  const offer={current,proposed,reason,status:'offered'};
  const saved=await db.query("UPDATE profile_followups SET share_offer=$3::jsonb WHERE id=$1 AND user_id=$2 AND share_offer IS NULL RETURNING share_offer",[followupId,userId,JSON.stringify(offer)]);
  return saved.rows[0]?.share_offer||null;
}

export async function updateProxyWorkingNote(db,userId,followupId,index,note) {
  const result=await db.query("SELECT questions,answers FROM profile_followups WHERE id=$1 AND user_id=$2 AND status='answered'",[followupId,userId]);
  if(!result.rowCount)throw new Error('This answered set was not found.');
  const question=result.rows[0].questions?.[index], item=(result.rows[0].answers?.items||[]).find(value=>value.index===index);
  if(question?.kind!=='proxy'||!item||item.skipped)throw new Error('This proxy answer was not found.');
  const answer=String(item.answer||'');
  const key=question.text==='Wordle or Sudoku?'?`proxy:puzzle:${answer.toLowerCase()}`:`proxy:cooking:${answer.toLowerCase()}`;
  const value=String(note||'').trim();
  const answers=result.rows[0].answers||{items:[]};
  const updatedItems=(answers.items||[]).map(entry=>entry.index===index?{...entry,note:value}:entry);
  await db.query('UPDATE profile_followups SET answers=$3::jsonb WHERE id=$1 AND user_id=$2',[followupId,userId,JSON.stringify({...answers,items:updatedItems})]);
  if(!value){await db.query("DELETE FROM signal_ledger WHERE user_id=$1 AND source_kind='followup' AND source_id=$2 AND signal_key=$3",[userId,followupId,key]);return {workingNote:''};}
  const saved=await db.query("UPDATE signal_ledger SET detail=jsonb_set(detail,'{note}',to_jsonb($4::text),true) WHERE user_id=$1 AND source_kind='followup' AND source_id=$2 AND signal_key=$3 RETURNING id",[userId,followupId,key,value]);
  if(!saved.rowCount)await db.query(`INSERT INTO signal_ledger(id,user_id,signal_class,signal_key,detail,source_kind,source_id)
    VALUES($1,$2,'proxy',$3,$4::jsonb,'followup',$5)`,[uid(),userId,key,JSON.stringify({answer,note:value}),followupId]);
  return {workingNote:value};
}

export async function captureDecision(db, userId, decision, chips, problem) {
  for (const chip of chips) {
    await writeSignal(db, userId, { signalClass: 'repeated', signalKey: `chip:${chip.kind}:${chip.value}`,
      profilePart: FACTS_PART, sourceKind: 'decision', sourceId: decision.id,
      detail: { example: problem.title, profilePart: FACTS_PART, label: (chip.kind === 'pass_reason' ? passLabels[chip.value] : chip.kind === 'failure_reason' ? failureLabels[chip.value] : titles[chip.value]) || chip.value } });
  }
  if (decision.kind === 'pick') await writeSignal(db, userId, { signalClass: 'repeated', signalKey: `pick:role:${decision.role || 'strong'}`, sourceKind: 'decision', sourceId: decision.id });
  if (decision.kind === 'own' && decision.ownText) await writeSignal(db,userId,{signalClass:'direct',signalKey:'answer:own_reason',profilePart:FACTS_PART,sourceKind:'decision',sourceId:decision.id,detail:{answer:decision.ownText}});
}

export async function captureChip(db, userId, decisionId, kind, value, title) {
  await writeSignal(db, userId, { signalClass: 'repeated', signalKey: `chip:${kind}:${value}`,
    profilePart: FACTS_PART, sourceKind: 'decision', sourceId: decisionId,
    detail: { example: title, profilePart: FACTS_PART } });
}

export async function captureRating(db, userId, problem, rating) {
  if (rating === 3) return;
  if (rating < 1 || rating > 5) return;
  for (const tag of problem.tags || []) await writeSignal(db,userId,{signalClass:'repeated',signalKey:`rating:${rating >= 4 ? 'high' : 'low'}:${tag}`,profilePart:FACTS_PART,sourceKind:'rating',sourceId:problem.id,detail:{example:problem.title,profilePart:FACTS_PART}});
}

export async function captureNotMe(db, userId, problem) {
  for (const tag of problem.tags || []) await writeSignal(db,userId,{signalClass:'repeated',signalKey:`notme:${tag}`,profilePart:FACTS_PART,sourceKind:'not_me',sourceId:problem.id,detail:{example:problem.title,profilePart:FACTS_PART}});
}

export async function ensureInitialVersion(db, userId) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const profile = await client.query('SELECT profile_json FROM profiles WHERE user_id=$1 FOR UPDATE', [userId]);
    if (!profile.rowCount) { await client.query('COMMIT'); return null; }
    const existing = await client.query('SELECT version FROM profile_versions WHERE user_id=$1 ORDER BY version LIMIT 1', [userId]);
    if (!existing.rowCount) await client.query(`INSERT INTO profile_versions(id,user_id,version,profile_json,change_note) VALUES($1,$2,1,$3::jsonb,'Initial version')`,[uid(),userId,JSON.stringify(profile.rows[0].profile_json)]);
    await client.query('COMMIT');
    return profile.rows[0].profile_json;
  } catch(error) { await client.query('ROLLBACK').catch(()=>{}); throw error; }
  finally { client.release(); }
}

export async function initializeProfileHistory(db, userId) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const profile = await client.query('SELECT profile_json FROM profiles WHERE user_id=$1 FOR UPDATE', [userId]);
    if (!profile.rowCount) { await client.query('COMMIT'); return { profile: null, initialized: false }; }
    const prior = await client.query('SELECT 1 FROM profile_versions WHERE user_id=$1 LIMIT 1', [userId]);
    if (prior.rowCount) { await client.query('COMMIT'); return { profile: profile.rows[0].profile_json, initialized: false }; }
    await client.query(`INSERT INTO profile_versions(id,user_id,version,profile_json,change_note) VALUES($1,$2,1,$3::jsonb,'Initial version')`,
      [uid(),userId,JSON.stringify(profile.rows[0].profile_json)]);
    const oldDecisions = await client.query(`SELECT d.id,d.kind,d.option_id,o.role,o.text AS own_text,p.title
      FROM decisions d LEFT JOIN options o ON o.id=d.option_id AND o.user_id=d.user_id
      LEFT JOIN problems p ON p.id=d.problem_id AND p.user_id=d.user_id WHERE d.user_id=$1 ORDER BY d.created_at,d.id`,[userId]);
    for (const decision of oldDecisions.rows) {
      const chips=await client.query('SELECT chip_kind,chip_value FROM decision_chips WHERE user_id=$1 AND decision_id=$2 ORDER BY created_at,id',[userId,decision.id]);
      for (const chip of chips.rows) await client.query(`INSERT INTO signal_ledger(id,user_id,signal_class,signal_key,detail,source_kind,source_id,profile_part)
        VALUES($1,$2,'repeated',$3,$4::jsonb,'decision',$5,'facts')`,[uid(),userId,`chip:${chip.chip_kind}:${chip.chip_value}`,JSON.stringify({example:decision.title,profilePart:'facts'}),decision.id]);
      if(decision.kind==='pick') await client.query(`INSERT INTO signal_ledger(id,user_id,signal_class,signal_key,source_kind,source_id)
        VALUES($1,$2,'repeated',$3,'decision',$4)`,[uid(),userId,`pick:role:${decision.role||'strong'}`,decision.id]);
      if(decision.kind==='own'&&decision.own_text) {
        const signalId=uid(), proposalId=uid();
        await client.query(`INSERT INTO signal_ledger(id,user_id,signal_class,signal_key,detail,source_kind,source_id,profile_part,counted_for)
          VALUES($1,$2,'direct','answer:own_reason',$3::jsonb,'decision',$4,'facts',$5)`,[signalId,userId,JSON.stringify({answer:decision.own_text}),decision.id,proposalId]);
        await client.query(`INSERT INTO profile_proposals(id,user_id,action,profile_part,new_text,reason_text,signal_ids,status)
          VALUES($1,$2,'add','facts',$3,$4,$5::jsonb,'proposed')`,[proposalId,userId,decision.own_text,`You wrote “${decision.own_text}”.`,JSON.stringify([signalId])]);
      }
    }
    const ratings=await client.query(`SELECT r.problem_id,r.interest,r.not_me,p.title,p.tags FROM ratings r JOIN problems p ON p.id=r.problem_id AND p.user_id=r.user_id WHERE r.user_id=$1`,[userId]);
    for(const row of ratings.rows) {
      for(const tag of row.tags||[]) {
        if(row.interest===4||row.interest===5) await client.query(`INSERT INTO signal_ledger(id,user_id,signal_class,signal_key,detail,source_kind,source_id,profile_part) VALUES($1,$2,'repeated',$3,$4::jsonb,'rating',$5,'facts')`,[uid(),userId,`rating:high:${tag}`,JSON.stringify({example:row.title,profilePart:'facts'}),row.problem_id]);
        if(row.interest===1||row.interest===2) await client.query(`INSERT INTO signal_ledger(id,user_id,signal_class,signal_key,detail,source_kind,source_id,profile_part) VALUES($1,$2,'repeated',$3,$4::jsonb,'rating',$5,'facts')`,[uid(),userId,`rating:low:${tag}`,JSON.stringify({example:row.title,profilePart:'facts'}),row.problem_id]);
        if(row.not_me) await client.query(`INSERT INTO signal_ledger(id,user_id,signal_class,signal_key,detail,source_kind,source_id,profile_part) VALUES($1,$2,'repeated',$3,$4::jsonb,'not_me',$5,'facts')`,[uid(),userId,`notme:${tag}`,JSON.stringify({example:row.title,profilePart:'facts'}),row.problem_id]);
      }
    }
    await evaluateSignals(client,userId);
    await client.query('COMMIT');
    return {profile:profile.rows[0].profile_json,initialized:true};
  } catch(error) { await client.query('ROLLBACK').catch(()=>{}); throw error; }
  finally { client.release(); }
}

function applyLine(profile, proposal, newText) {
  const part = proposal.profile_part;
  if (!Array.isArray(profile[part])) throw new Error('This profile part cannot accept a line change.');
  const lines = [...profile[part]];
  if (proposal.action === 'add') {
    if (!lines.includes(newText)) lines.push(newText);
  } else {
    const index = lines.indexOf(proposal.old_text);
    if (index < 0) return null;
    if (proposal.action === 'remove') lines.splice(index, 1);
    else lines[index] = newText;
  }
  return { ...profile, [part]: lines };
}

export async function decideProposal(db, userId, proposalId, decision, editedText = null) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query("SELECT * FROM profile_proposals WHERE id=$1 AND user_id=$2 AND status='proposed' FOR UPDATE", [proposalId, userId]);
    if (!found.rowCount) throw new Error('This proposal is no longer waiting.');
    const proposal = found.rows[0];
    if (decision === 'reject') {
      await client.query("UPDATE profile_proposals SET status='rejected', decided_at=now() WHERE id=$1 AND user_id=$2", [proposalId, userId]);
      await client.query('COMMIT');
      return { status: 'rejected' };
    }
    const newText = decision === 'edit' ? String(editedText || '').trim() : proposal.new_text;
    if (decision === 'edit' && !newText) throw new Error('Enter the profile line you want to use.');
    const current = await client.query('SELECT profile_json FROM profiles WHERE user_id=$1 FOR UPDATE', [userId]);
    if (!current.rowCount) throw new Error('Your profile was not found.');
    const updated = applyLine(current.rows[0].profile_json, proposal, newText);
    if (!updated) {
      await client.query("UPDATE profile_proposals SET status='stale', decided_at=now() WHERE id=$1 AND user_id=$2", [proposalId, userId]);
      await client.query('COMMIT');
      return { status: 'stale', message: 'This proposal is out of date. The old profile line is no longer there, so nothing changed.' };
    }
    const latest = await client.query('SELECT COALESCE(MAX(version),0)::int AS version FROM profile_versions WHERE user_id=$1', [userId]);
    const reason = proposal.reason_text;
    await client.query('UPDATE profiles SET profile_json=$2::jsonb, updated_at=now() WHERE user_id=$1', [userId, JSON.stringify(updated)]);
    await client.query('INSERT INTO profile_versions(id,user_id,version,profile_json,change_note) VALUES($1,$2,$3,$4::jsonb,$5)',
      [uid(), userId, latest.rows[0].version + 1, JSON.stringify(updated), `Proposal ${proposalId}: ${reason}`]);
    const status = decision === 'edit' ? 'accepted_edited' : 'accepted';
    await client.query('UPDATE profile_proposals SET status=$3, decided_at=now() WHERE id=$1 AND user_id=$2', [proposalId, userId, status]);
    await client.query('COMMIT');
    return { status, profile: updated };
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
  finally { client.release(); }
}
