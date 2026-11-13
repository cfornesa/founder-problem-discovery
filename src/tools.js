import crypto from 'node:crypto';

export const toolLevels = ['want_to_learn', 'understands', 'expert'];
export const optionToolRelations = ['yours_expert', 'yours_known', 'yours_to_learn', 'adjacent', 'new'];
const levelLabels = { want_to_learn: 'Wants to learn', understands: 'Understands', expert: 'Expert' };

export function toolNameKey(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function validateToolFinds(value) {
  if (!Array.isArray(value)) return [];
  const found = new Set();
  const result = [];
  for (const item of value) {
    const name = String(item?.name || '').trim().replace(/\s+/g, ' ');
    const nameKey = toolNameKey(name);
    if (!name || name.length > 80 || !toolLevels.includes(item?.level) || !nameKey || found.has(nameKey)) continue;
    found.add(nameKey);
    result.push({ name, level: item.level });
    if (result.length === 5) break;
  }
  return result;
}

export async function proposeProfileTools(db, userId, finds, { sourceKind = 'profile_text', sourceId = null, reasonText: projectReason = 'Mentioned in a project.' } = {}) {
  const validated = sourceKind === 'profile_text' ? validateToolFinds(finds) : [...new Map((Array.isArray(finds) ? finds : [])
    .map((item) => String(item?.name || '').trim().replace(/\s+/g, ' ')).filter((name) => name && name.length <= 80)
    .map((name) => [toolNameKey(name), { name, level: null }])).values()];
  let dropped = 0;
  let written = 0;
  for (const find of validated) {
    const nameKey = toolNameKey(find.name);
    const existingTool = await db.query('SELECT level FROM user_tools WHERE user_id=$1 AND name_key=$2', [userId, nameKey]);
    if (existingTool.rowCount && (sourceKind === 'project' || existingTool.rows[0].level === find.level)) continue;
    const rejected = sourceKind === 'project'
      ? await db.query("SELECT 1 FROM tool_proposals WHERE user_id=$1 AND name_key=$2 AND status='rejected' LIMIT 1", [userId, nameKey])
      : await db.query("SELECT 1 FROM tool_proposals WHERE user_id=$1 AND name_key=$2 AND level=$3 AND source_kind=$4 AND status='rejected' LIMIT 1", [userId, nameKey, find.level, sourceKind]);
    if (rejected.rowCount) continue;
    const duplicate = sourceKind === 'project'
      ? await db.query("SELECT 1 FROM tool_proposals WHERE user_id=$1 AND name_key=$2 AND status='proposed' LIMIT 1", [userId, nameKey])
      : await db.query("SELECT 1 FROM tool_proposals WHERE user_id=$1 AND name_key=$2 AND level=$3 AND source_kind=$4 AND status='proposed' LIMIT 1", [userId, nameKey, find.level, sourceKind]);
    if (duplicate.rowCount) continue;
    if (written >= 5) { dropped += 1; continue; }
    if (sourceKind === 'project') {
      await db.query(`INSERT INTO tool_proposals(id,user_id,name,name_key,level,source_kind,source_id,reason_text,status)
        VALUES($1,$2,$3,$4,NULL,'project',$5,$6,'proposed')`, [crypto.randomUUID(), userId, find.name, nameKey, sourceId, projectReason]);
      written += 1;
      continue;
    }
    const current = existingTool.rows[0]?.level;
    const reasonText = current
      ? `Your profile says ${find.name} belongs at ${levelLabels[find.level]}. You currently hold it at ${levelLabels[current]}. This is a level change.`
      : `Your profile says you ${find.level === 'want_to_learn' ? 'want to learn' : find.level === 'understands' ? 'understand' : 'are an expert in'} ${find.name}.`;
    await db.query(`INSERT INTO tool_proposals(id,user_id,name,name_key,level,source_kind,source_id,reason_text,status)
      VALUES($1,$2,$3,$4,$5,$6,NULL,$7,'proposed')`, [crypto.randomUUID(), userId, find.name, nameKey, find.level, sourceKind, reasonText]);
    written += 1;
  }
  return { written, dropped };
}

export async function readUserTools(db, userId) {
  const [tools, proposals] = await Promise.all([
    db.query('SELECT id,name,name_key,level,source,created_at,updated_at FROM user_tools WHERE user_id=$1 ORDER BY CASE level WHEN \'expert\' THEN 1 WHEN \'understands\' THEN 2 ELSE 3 END,name_key', [userId]),
    db.query("SELECT id,name,level,reason_text,created_at FROM tool_proposals WHERE user_id=$1 AND status='proposed' ORDER BY created_at,id", [userId]),
  ]);
  return { tools: tools.rows, proposals: proposals.rows };
}

export async function addManualTool(db, userId, rawName, level) {
  const name = String(rawName || '').trim().replace(/\s+/g, ' ');
  const nameKey = toolNameKey(name);
  if (!name || name.length > 80 || !toolLevels.includes(level)) throw Object.assign(new Error('Enter a tool name under 80 characters and choose a level.'), { status: 400 });
  const existing = await db.query('SELECT id,name,name_key,level,source,created_at,updated_at FROM user_tools WHERE user_id=$1 AND name_key=$2', [userId, nameKey]);
  if (existing.rowCount) return { row: existing.rows[0], duplicate: true };
  const result = await db.query(`INSERT INTO user_tools(id,user_id,name,name_key,level,source)
    VALUES($1,$2,$3,$4,$5,'manual') ON CONFLICT(user_id,name_key) DO NOTHING
    RETURNING id,name,name_key,level,source,created_at,updated_at`, [crypto.randomUUID(), userId, name, nameKey, level]);
  if (result.rowCount) return { row: result.rows[0], duplicate: false };
  const concurrentDuplicate = await db.query('SELECT id,name,name_key,level,source,created_at,updated_at FROM user_tools WHERE user_id=$1 AND name_key=$2', [userId, nameKey]);
  return { row: concurrentDuplicate.rows[0], duplicate: true };
}

export async function decideToolProposal(db, userId, proposalId, action, editedLevel) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const proposal = await client.query("SELECT id,name,name_key,level,source_kind,status FROM tool_proposals WHERE id=$1 AND user_id=$2 AND status='proposed' FOR UPDATE", [proposalId, userId]);
    if (!proposal.rowCount) { await client.query('ROLLBACK'); return null; }
    const row = proposal.rows[0];
    if (action === 'reject') {
      await client.query("UPDATE tool_proposals SET status='rejected',decided_at=now() WHERE id=$1 AND user_id=$2", [proposalId, userId]);
      await client.query('COMMIT');
      return { status: 'rejected' };
    }
    const level = editedLevel === undefined ? row.level : editedLevel;
    if (!toolLevels.includes(level)) { await client.query('ROLLBACK'); throw Object.assign(new Error('Choose a valid tool level.'), { status: 400 }); }
    const source = row.source_kind === 'project' ? 'project' : 'profile_text';
    await client.query(`INSERT INTO user_tools(id,user_id,name,name_key,level,source)
      VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(user_id,name_key)
      DO UPDATE SET name=EXCLUDED.name,level=EXCLUDED.level,source=EXCLUDED.source,updated_at=now()`, [crypto.randomUUID(), userId, row.name, row.name_key, level, source]);
    const status = editedLevel === undefined ? 'accepted' : 'accepted_edited';
    await client.query('UPDATE tool_proposals SET status=$3,decided_at=now() WHERE id=$1 AND user_id=$2', [proposalId, userId, status]);
    await client.query('COMMIT');
    return { status };
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
  finally { client.release(); }
}
