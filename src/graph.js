function tagValue(tag) {
  return String(typeof tag === 'string' ? tag : tag?.tag ?? tag?.name ?? '').trim();
}

function titleCase(tag) {
  return tag.split(' ').map((word) => word ? word[0].toUpperCase() + word.slice(1) : word).join(' ');
}

function kept(problem, option) {
  if (problem.decision?.kind === 'pick') return problem.decision.optionId === option.id;
  if (problem.decision?.kind === 'own') return problem.decision.optionId === option.id && option.origin === 'user';
  return !problem.decision && [4, 5].includes(problem.rating);
}

export async function readGraph(db, userId, problemId = null, includeAllVersions = false) {
  const problems = await db.query(`WITH latest_weeks AS (
      SELECT DISTINCT ON (user_id, week_start) id, user_id, week_start, version
      FROM weeks WHERE user_id=$1 ORDER BY user_id, week_start, version DESC, created_at DESC, id DESC
    ), selected_weeks AS (
      SELECT id,user_id,week_start,version FROM latest_weeks
      UNION
      SELECT w.id,w.user_id,w.week_start,w.version FROM weeks w JOIN problems target ON target.week_id=w.id AND target.user_id=w.user_id
      WHERE (($2::text IS NOT NULL AND w.user_id=$1 AND target.id=$2) OR $3::boolean AND w.user_id=$1)
    )
    SELECT p.id, p.week_id, p.title, p.statement, p.gate_facts, p.lane, p.geography, p.tags, p.created_at,
      w.week_start, w.version,
      row_number() OVER (ORDER BY w.week_start DESC, w.version DESC, w.id DESC) AS set_order,
      row_number() OVER (PARTITION BY w.id ORDER BY p.created_at, p.id) AS problem_order,
      r.interest AS rating, d.id AS decision_id, d.kind AS decision_kind, d.option_id AS decision_option_id, d.created_at AS decision_date
    FROM selected_weeks w JOIN problems p ON p.week_id=w.id AND p.user_id=w.user_id
    LEFT JOIN ratings r ON r.user_id=p.user_id AND r.problem_id=p.id
    LEFT JOIN decisions d ON d.user_id=p.user_id AND d.problem_id=p.id AND d.is_current=true
    ORDER BY w.week_start DESC, w.version DESC, w.id DESC, p.created_at, p.id`, [userId, problemId, includeAllVersions]);
  const rows = problems.rows;
  if (!rows.length) return { problems: [] };
  const ids = rows.map((row) => row.id);
  const [options, sources, decisions, edits, signals, profile] = await Promise.all([
    db.query(`SELECT o.id,o.problem_id,o.role,o.origin,o.position,o.text,o.mechanism_tag,o.audience_tag,o.intent,
      d.id AS decision_id,d.kind AS decision_kind,d.option_id AS decision_option_id,
      e.after_text AS current_text,(e.id IS NOT NULL) AS edited
      FROM options o LEFT JOIN decisions d ON d.problem_id=o.problem_id AND d.user_id=o.user_id AND d.is_current=true
      LEFT JOIN LATERAL (SELECT oe.id,oe.after_text FROM option_edits oe WHERE oe.option_id=o.id AND oe.user_id=o.user_id ORDER BY oe.created_at DESC,oe.id DESC LIMIT 1) e ON true
      WHERE o.user_id=$1 AND o.problem_id=ANY($2::text[]) ORDER BY o.position,o.id`, [userId, ids]),
    db.query('SELECT id,problem_id,title,link,is_lead FROM problem_sources WHERE user_id=$1 AND problem_id=ANY($2::text[]) ORDER BY created_at,id', [userId, ids]),
    db.query(`SELECT d.id,d.problem_id,d.kind,d.option_id,d.created_at,c.chip_kind,c.chip_value,c.free_text,c.id AS chip_id
      FROM decisions d LEFT JOIN decision_chips c ON c.decision_id=d.id AND c.user_id=d.user_id
      WHERE d.user_id=$1 AND d.problem_id=ANY($2::text[]) AND d.is_current=true ORDER BY c.created_at,c.id`, [userId, ids]),
    db.query(`SELECT oe.id,o.problem_id,oe.option_id,oe.before_text,oe.after_text,oe.created_at
      FROM option_edits oe JOIN options o ON o.id=oe.option_id AND o.user_id=oe.user_id
      WHERE oe.user_id=$1 AND o.problem_id=ANY($2::text[]) ORDER BY oe.created_at,oe.id`, [userId, ids]),
    db.query(`SELECT s.id,d.problem_id,d.option_id,s.profile_part,s.detail
      FROM signal_ledger s JOIN decisions d ON d.id=s.source_id AND d.user_id=s.user_id
      WHERE s.user_id=$1 AND d.problem_id=ANY($2::text[]) AND s.profile_part IS NOT NULL ORDER BY s.created_at,s.id`, [userId, ids]),
    db.query('SELECT profile_json FROM profiles WHERE user_id=$1', [userId]),
  ]);
  const byId = new Map(rows.map((row) => [row.id, {
    id: row.id, title: row.title, statement: row.statement, weekStart: row.week_start instanceof Date ? row.week_start.toISOString().slice(0, 10) : String(row.week_start).slice(0, 10), version: row.version,
    setOrder: Number(row.set_order), problemOrder: Number(row.problem_order), tags: (row.tags || []).map(tagValue).filter(Boolean),
    gateFacts: row.gate_facts || [], rating: row.rating == null ? null : Number(row.rating), options: [], sources: [], decision: null, editHistory: [], links: [],
  }]));
  for (const option of options.rows) {
    const problem = byId.get(option.problem_id);
    const selected = option.decision_option_id === option.id;
    const statusWords = [];
    if (selected && option.origin === 'user') statusWords.push('Your own');
    else if (selected && option.decision_kind === 'pick') statusWords.push('Picked');
    else if (option.decision_kind && !selected) statusWords.push('Unchosen');
    if (option.edited) statusWords.push('Edited');
    problem.options.push({ id: option.id, text: option.current_text || option.text, originalText: option.text, role: option.role?.toUpperCase() || null, origin: option.origin === 'user' ? 'own' : 'model', intent: option.intent, mechanismTag: option.mechanism_tag, audienceTag: option.audience_tag, status: statusWords.join(' · ') || null });
  }
  for (const source of sources.rows) byId.get(source.problem_id).sources.push({ id: source.id, title: source.title, url: source.link, isLead: source.is_lead });
  const decisionMap = new Map();
  for (const item of decisions.rows) {
    let decision = decisionMap.get(item.problem_id);
    if (!decision) { decision = { id: item.id, kind: item.kind, optionId: item.option_id, date: item.created_at, chips: [] }; decisionMap.set(item.problem_id, decision); }
    if (item.chip_id) decision.chips.push({ kind: item.chip_kind, value: item.chip_value, freeText: item.free_text });
  }
  for (const [id, decision] of decisionMap) byId.get(id).decision = decision;
  for (const edit of edits.rows) byId.get(edit.problem_id).editHistory.push({ id: edit.id, optionId: edit.option_id, beforeText: edit.before_text, afterText: edit.after_text, date: edit.created_at });
  const profileJson = profile.rows[0]?.profile_json || {};
  const partLines = (part) => {
    const value = profileJson[part];
    return (Array.isArray(value) ? value : typeof value === 'string' ? value.split(/\r?\n/) : []).map(String).filter(Boolean);
  };
  for (const signal of signals.rows) for (const line of partLines(signal.profile_part)) {
    byId.get(signal.problem_id).links.push({ kind: 'signal', optionId: signal.option_id, profilePart: signal.profile_part, text: line });
  }
  for (const problem of byId.values()) {
    for (const option of problem.options) {
      const isPicked = problem.decision?.optionId === option.id && ['pick', 'own'].includes(problem.decision.kind);
      if (isPicked) {
        const count = problem.options.filter((other) => other.id !== option.id).length;
        problem.links.push({ kind: 'pick', optionId: option.id, count });
      } else if (problem.decision && problem.decision.optionId !== option.id) problem.links.push({ kind: 'passed-over', optionId: option.id });
    }
  }
  const tagsFor = (problem) => [...new Set([...problem.tags, ...problem.options.flatMap((option) => [option.mechanismTag, option.audienceTag])].map((value) => String(value || '').trim()).filter(Boolean))];
  const tagIndex = new Map();
  for (const target of byId.values()) {
    const anyKept = target.options.some((option) => kept(target, option));
    const problemTags = target.tags.map((value) => value.trim().toLowerCase()).filter(Boolean);
    for (const option of target.options) {
      if (!kept(target, option)) continue;
      const tags = new Set([option.mechanismTag, option.audienceTag, ...(anyKept ? problemTags : [])]
        .map((value) => String(value || '').trim().toLowerCase()).filter(Boolean));
      for (const tag of tags) {
        if (!tagIndex.has(tag)) tagIndex.set(tag, []);
        tagIndex.get(tag).push({ optionId: option.id, problemId: target.id, problemTitle: target.title });
      }
    }
  }
  for (const problem of byId.values()) for (const rawTag of tagsFor(problem)) {
    const keptIdeas = (tagIndex.get(rawTag.toLowerCase()) || []).filter((entry) => entry.problemId !== problem.id);
    if (keptIdeas.length) {
      const label = titleCase(rawTag);
      problem.links.push({ kind: 'shared-tag', tag: label, ideas: keptIdeas });
    }
  }
  return { problems: [...byId.values()] };
}

export async function readGraphProblem(db, userId, id) {
  const graph = await readGraph(db, userId, id);
  return graph.problems.find((problem) => problem.id === id) || null;
}

export function cueForOption(graph, problemId, optionId) {
  const problem = graph.problems.find((item) => item.id === problemId);
  const option = problem?.options.find((item) => item.id === optionId);
  if (!problem || !option) return null;
  const optionTags = [option.mechanismTag, option.audienceTag, ...problem.tags]
    .map((tag) => String(tag || '').trim().toLowerCase()).filter(Boolean);
  const shared = problem.links.find((link) => link.kind === 'shared-tag' && optionTags.includes(link.tag.toLowerCase()));
  if (shared) return `Shares the tag ${shared.tag} with ${shared.ideas.length} kept ideas.`;
  const picked = problem.links.find((link) => link.kind === 'pick' && link.optionId === optionId);
  if (picked) return `Picked over ${picked.count} other options.`;
  if (problem.links.some((link) => link.kind === 'passed-over' && link.optionId === optionId)) return 'Passed over for a kept idea on this problem.';
  if (option.status?.includes('Edited')) return 'Edited from your original option.';
  return null;
}
