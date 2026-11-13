import crypto from 'node:crypto';

export const FACTS_PART = 'facts';
export const PROFILE_PARTS = ['summary', 'skills', 'workHistory', 'education', 'traits', 'interests', 'projects', 'limits', 'facts', 'intents'];

const passLabels = { too_big: 'too big', wrong_audience: 'for the wrong audience', too_costly: 'too costly', too_similar: 'too similar', not_my_skills: 'outside their skills' };
const failureLabels = { all_too_similar: 'too similar', none_fits_my_skills: 'outside their skills', wrong_problem: 'the wrong problem', better_angle: 'a better angle', too_big: 'too big', bad_timing: 'poorly timed' };
const titles = { best_fit: 'Best fit', fastest_to_build: 'Fastest to build', most_novel: 'Most novel', most_useful: 'Most useful' };
const uid = () => crypto.randomUUID();

function repeatedDirection(key, rows) {
  const [, kind, value] = key.split(':');
  if (kind === 'pass_reason') return { text: `Tends to pass on projects that are ${passLabels[value] || value.replaceAll('_', ' ')}`, example: rows[0].detail?.example || 'a recent project' };
  if (kind === 'rating' && key.startsWith('rating:high:')) {
    const tag = key.slice('rating:high:'.length);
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
    const proposalId = uid();
    const quoted = signal.detail.answer;
    await db.query(`INSERT INTO profile_proposals(id,user_id,action,profile_part,new_text,reason_text,signal_ids,status)
      VALUES($1,$2,'add',$3,$4,$5,$6::jsonb,'proposed')`, [proposalId,userId,signal.profilePart || FACTS_PART,quoted,
      `You wrote “${quoted}”.`,JSON.stringify([id])]);
    await db.query('UPDATE signal_ledger SET counted_for=$2 WHERE id=$1 AND user_id=$3', [id, proposalId, userId]);
  } else if (signal.signalClass === 'repeated') await evaluateSignals(db, userId);
  return id;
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
