import assert from 'node:assert/strict';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { answerFollowup, updateProxyWorkingNote } from '../src/profile-loop.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set a fresh disposable local database URL.');
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/a2_[a-z0-9_]+$/);
const db = new pg.Pool({ connectionString: url.href, max: 4 });
let fault = false;
let faultUpdate = false;
const wrapped = {
  async connect() {
    const client = await db.connect();
    return {
      async query(sql, ...args) {
        if (fault && /^\s*INSERT INTO signal_ledger/i.test(sql)) {
          fault = false;
          throw new Error('Injected signal failure');
        }
        if (faultUpdate && /^\s*UPDATE signal_ledger SET detail/i.test(sql)) {
          faultUpdate = false;
          throw new Error('Injected signal update failure');
        }
        return client.query(sql, ...args);
      },
      release() { client.release(); }
    };
  }
};
const user = 'a2-user';
const direct = text => ({kind:'direct',type:'text',profile_part:'facts',text,trigger:{kind:'gap'}});
const proxy = {kind:'proxy',type:'choice',text:'Wordle or Sudoku?',workingNotes:{Wordle:'Words'},trigger:{kind:'first_set'}};
async function seed(id, date, questions) {
  await db.query("INSERT INTO profile_followups(id,user_id,window_start,trigger_kind,questions,status) VALUES($1,$2,$3,'first_set',$4::jsonb,'offered')",
    [id,user,date,JSON.stringify(questions)]);
}
async function follow(id) {
  return (await db.query('SELECT status,answers FROM profile_followups WHERE id=$1 AND user_id=$2',[id,user])).rows[0];
}
async function signals(id) {
  return (await db.query("SELECT * FROM signal_ledger WHERE user_id=$1 AND source_kind='followup' AND source_id=$2 ORDER BY signal_key",[user,id])).rows;
}
async function proposal(signal) {
  return (await db.query('SELECT * FROM profile_proposals WHERE user_id=$1 AND id=$2',[user,signal.counted_for])).rows[0];
}
try {
  assert.equal((await db.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'")).rows[0].n,0,'Database must be fresh');
  await ensureSchema(db);
  await db.query('INSERT INTO profiles(user_id,profile_json) VALUES($1,$2::jsonb)',[user,JSON.stringify({facts:['Clinic work']})]);
  await seed('direct','2026-01-05',[direct('First question'),direct('Second question')]);
  await seed('proxy','2026-01-12',[proxy]);
  await seed('skip','2026-01-19',[direct('Skip question')]);
  await seed('skip-all','2026-01-26',[direct('Skip set')]);

  fault = true;
  await assert.rejects(answerFollowup(wrapped,user,'direct',{index:0,answer:'First answer'}),/Injected signal failure/);
  assert.equal((await follow('direct')).status,'offered');
  assert.equal((await follow('direct')).answers,null);
  assert.equal((await signals('direct')).length,0);
  console.log('P1 PASS: failed answer and signal leave no rows.');

  assert.equal((await answerFollowup(wrapped,user,'direct',{index:0,answer:'First answer'})).status,'answered');
  const first = (await signals('direct'))[0];
  assert.ok(first.counted_for);
  const firstProposal = await proposal(first);
  assert.equal(firstProposal.action,'add');
  assert.deepEqual(firstProposal.signal_ids,[first.id]);
  assert.equal((await follow('direct')).answers.items[0].answer,'First answer');
  console.log('P2 PASS: retry saved answer, signal and counted proposal.');

  await answerFollowup(wrapped,user,'direct',{index:1,answer:'Second answer'});
  const before = await signals('direct');
  assert.equal(before.length,2);
  assert.ok(await proposal(before.find(row=>row.detail.answer==='Second answer')));
  assert.equal((await answerFollowup(wrapped,user,'direct',{index:1,answer:'Second answer'})).alreadyAnswered,true);
  assert.equal((await signals('direct')).length,2);
  assert.equal((await follow('direct')).answers.items.length,2);
  console.log('P3 PASS: duplicate answer does not add a signal.');

  assert.equal((await answerFollowup(wrapped,user,'proxy',{index:0,answer:'Wordle',note:'Words'})).workingNote,'Words');
  const original = (await signals('proxy'))[0];
  assert.deepEqual(original.detail,{answer:'Wordle',note:'Words'});
  // Remove the fixture signal to exercise the insert path in the note update.
  await db.query('DELETE FROM signal_ledger WHERE id=$1 AND user_id=$2',[original.id,user]);
  const oldNote = (await follow('proxy')).answers.items[0].note;
  fault = true;
  await assert.rejects(updateProxyWorkingNote(wrapped,user,'proxy',0,'New note'),/Injected signal failure/);
  assert.equal((await follow('proxy')).answers.items[0].note,oldNote);
  assert.equal((await signals('proxy')).length,0);
  assert.deepEqual(await updateProxyWorkingNote(wrapped,user,'proxy',0,'New note'),{workingNote:'New note'});
  assert.equal((await follow('proxy')).answers.items[0].note,(await signals('proxy'))[0].detail.note);
  faultUpdate = true;
  await assert.rejects(updateProxyWorkingNote(wrapped,user,'proxy',0,'Rejected note'),/Injected signal update failure/);
  assert.equal((await follow('proxy')).answers.items[0].note,'New note');
  assert.equal((await signals('proxy'))[0].detail.note,'New note');
  await updateProxyWorkingNote(wrapped,user,'proxy',0,'Updated note');
  assert.equal((await follow('proxy')).answers.items[0].note,(await signals('proxy'))[0].detail.note);
  await updateProxyWorkingNote(wrapped,user,'proxy',0,'');
  assert.equal((await signals('proxy')).length,0);
  console.log('P4 PASS: proxy insert failure rolled back; retry, update and clear succeeded.');

  assert.deepEqual(await answerFollowup(wrapped,user,'skip',{index:0,skip:true}),{status:'offered',skipped:true});
  assert.equal((await follow('skip')).answers.items[0].skipped,true);
  assert.deepEqual(await answerFollowup(wrapped,user,'skip-all',{skipAll:true}),{status:'skipped'});
  assert.equal((await follow('skip-all')).status,'skipped');
  assert.equal((await signals('skip')).length,0);
  assert.equal((await signals('skip-all')).length,0);
  console.log('P5 PASS: skip and skip-all write no signals.');

  await seed('other','2026-02-02',[
    {kind:'direct',type:'multi_choice',profile_part:'intents',text:'Choose intents',trigger:{kind:'gap'}},
    {kind:'direct',type:'choice',profile_part:'facts',text:'Does clinic work still matter?',trigger:{kind:'conflict',tag:'clinic'}}
  ]);
  await answerFollowup(wrapped,user,'other',{index:0,answer:['Build','Research']});
  const intents = await signals('other');
  assert.equal(intents.length,2);
  for (const signal of intents) assert.equal((await proposal(signal)).action,'add');
  const conflict = await answerFollowup(wrapped,user,'other',{index:1,answer:'Matters less now'});
  assert.ok(conflict.proposalId);
  const removal = (await db.query('SELECT * FROM profile_proposals WHERE id=$1 AND user_id=$2',[conflict.proposalId,user])).rows[0];
  assert.equal(removal.action,'remove');
  assert.equal(removal.old_text,'Clinic work');
  assert.equal((await signals('other')).find(row=>row.counted_for===removal.id).id,removal.signal_ids[0]);
  console.log('Additional PASS: multi-value intents and conflict removal proposal.');
} finally {
  await db.end();
}
