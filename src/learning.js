const INTENTS = ['career', 'learning', 'fun', 'community'];
const ROLE_LABELS = { strong: 'Strong fit', unusual: 'Unusual angle', wild: 'Wild card' };

function normalize(value) {
  return String(value ?? '').trim().toLowerCase();
}

function level(count) {
  if (count <= 0) return 'low';
  if (count === 1) return 'middle';
  return 'high';
}

function signalNote(stated, shown) {
  const order = { low: 0, middle: 1, high: 2 };
  if (stated === shown) return null;
  if (order[stated] > order[shown]) return 'You say this matters. Your picks do not show it yet.';
  return 'Your picks return to this. Your profile does not name it.';
}

function curatedProfileLines(profile) {
  const textFields = ['summary', 'skills', 'workHistory', 'education', 'traits', 'interests', 'projects', 'limits', 'facts'];
  const lines = [];
  for (const field of textFields) {
    const value = profile?.[field];
    if (Array.isArray(value)) {
      for (const item of value) lines.push(...String(item ?? '').split(/\r?\n/));
    } else if (typeof value === 'string') {
      lines.push(...value.split(/\r?\n/));
    }
  }
  return lines.map(normalize).filter(Boolean);
}

async function loadLearningRows(db, userId) {
  const result = await db.query(`
    WITH latest_weeks AS (
      SELECT id, user_id, week_start, version,
        row_number() OVER (ORDER BY week_start DESC, version DESC, id DESC) AS set_order
      FROM (
        SELECT DISTINCT ON (user_id, week_start) id, user_id, week_start, version
        FROM weeks
        WHERE user_id = $1
        ORDER BY user_id, week_start, version DESC, created_at DESC, id DESC
      ) windows
    )
    SELECT p.id AS problem_id, p.week_id, w.week_start, w.set_order,
      row_number() OVER (PARTITION BY w.id ORDER BY p.created_at, p.id) AS problem_order,
      p.title AS problem_title, p.tags AS problem_tags,
      r.interest AS rating, r.priority, COALESCE(r.not_me, false) AS not_me,
      d.id AS decision_id, d.kind AS decision_kind, d.option_id AS decision_option_id,
      c.id AS chip_id,
      o.id AS option_id, o.role, o.origin, o.position AS option_position,
      o.mechanism_tag, o.audience_tag, o.intent,
      COALESCE(e.after_text, o.text) AS current_text, (e.id IS NOT NULL) AS edited
    FROM latest_weeks w
    JOIN problems p ON p.week_id = w.id AND p.user_id = w.user_id
    LEFT JOIN ratings r ON r.user_id = p.user_id AND r.problem_id = p.id
    LEFT JOIN decisions d ON d.user_id = p.user_id AND d.problem_id = p.id AND d.is_current = true
    LEFT JOIN decision_chips c ON c.decision_id = d.id AND c.user_id = d.user_id
    LEFT JOIN options o ON o.problem_id = p.id AND o.user_id = p.user_id
    LEFT JOIN LATERAL (
      SELECT oe.id, oe.after_text
      FROM option_edits oe
      WHERE oe.decision_id = d.id AND oe.option_id = o.id
      ORDER BY oe.created_at DESC, oe.id DESC
      LIMIT 1
    ) e ON true
    ORDER BY w.set_order, p.created_at, p.id, o.position NULLS LAST, o.id, c.created_at, c.id
  `, [userId]);
  const profileResult = await db.query('SELECT profile_json FROM profiles WHERE user_id = $1', [userId]);
  const byProblem = new Map();

  for (const row of result.rows) {
    let problem = byProblem.get(row.problem_id);
    if (!problem) {
      problem = {
        id: row.problem_id,
        weekId: row.week_id,
        setOrder: Number(row.set_order),
        problemOrder: Number(row.problem_order),
        title: row.problem_title,
        tags: Array.isArray(row.problem_tags) ? row.problem_tags : [],
        rating: row.rating == null ? null : Number(row.rating),
        priority: row.priority == null ? null : Number(row.priority),
        notMe: Boolean(row.not_me),
        decisionKind: row.decision_kind,
        decisionOptionId: row.decision_option_id,
        options: [],
        chips: new Set(),
      };
      byProblem.set(row.problem_id, problem);
    }
    if (row.option_id && !problem.options.some((option) => option.id === row.option_id)) {
      problem.options.push({
        id: row.option_id,
        role: row.role,
        origin: row.origin,
        position: Number(row.option_position),
        text: row.current_text,
        edited: Boolean(row.edited),
        mechanismTag: row.mechanism_tag,
        audienceTag: row.audience_tag,
        intent: row.intent,
      });
    }
    if (row.chip_id) problem.chips.add(row.chip_id);
  }

  return { problems: [...byProblem.values()], profile: profileResult.rows[0]?.profile_json || {} };
}

function isKept(problem, option) {
  if (problem.decisionKind === 'pick') return problem.decisionOptionId === option.id;
  if (problem.decisionKind === 'own') return problem.decisionOptionId === option.id && option.origin === 'user';
  return problem.decisionKind == null && (problem.rating === 4 || problem.rating === 5);
}

function tagsOnProblem(problem) {
  return [...new Set(problem.tags.map((tag) => normalize(typeof tag === 'string' ? tag : tag?.tag ?? tag?.name)).filter(Boolean))];
}

function tagsOnOption(option) {
  return [option.mechanismTag, option.audienceTag].map(normalize).filter(Boolean);
}

function allTags(problem) {
  return [...new Set([...tagsOnProblem(problem), ...problem.options.flatMap(tagsOnOption)])];
}

export async function computeBacklog(db, userId) {
  const { problems } = await loadLearningRows(db, userId);
  const items = [];

  for (const problem of problems) {
    for (const option of problem.options.filter((candidate) => isKept(problem, candidate))) {
      let reason;
      if (problem.decisionKind === 'pick') reason = 'You picked this.';
      else if (problem.decisionKind === 'own') reason = 'You wrote this.';
      else reason = `You rated its problem ${problem.rating}, with no decision yet.`;
      items.push({
        text: option.text,
        edited: option.edited,
        problemTitle: problem.title,
        roleLabel: option.origin === 'user' ? 'Your own' : (ROLE_LABELS[option.role] || option.role),
        reason,
        priorityPlace: problem.priority,
        _priority: problem.priority,
        _rating: problem.rating,
        _setOrder: problem.setOrder,
        _problemOrder: problem.problemOrder,
        _optionPosition: option.position,
      });
    }
  }

  items.sort((left, right) => {
    const leftHasPriority = left._priority !== null;
    const rightHasPriority = right._priority !== null;
    if (leftHasPriority !== rightHasPriority) return leftHasPriority ? -1 : 1;
    if (leftHasPriority && left._priority !== right._priority) return left._priority - right._priority;
    const ratingOrder = (right._rating ?? 0) - (left._rating ?? 0);
    if (ratingOrder) return ratingOrder;
    if (left._setOrder !== right._setOrder) return left._setOrder - right._setOrder;
    if (left._problemOrder !== right._problemOrder) return left._problemOrder - right._problemOrder;
    return left._optionPosition - right._optionPosition;
  });

  return {
    items: items.slice(0, 10).map(({ _priority, _rating, _setOrder, _problemOrder, _optionPosition, ...item }) => item),
  };
}

export async function computeGauge(db, userId) {
  const { problems, profile } = await loadLearningRows(db, userId);
  const profileLines = curatedProfileLines(profile);
  const tags = new Map();
  const ensureTag = (tag) => {
    if (!tags.has(tag)) {
      tags.set(tag, {
        statedCount: profileLines.filter((line) => line.includes(tag)).length,
        shownFor: new Set(),
        shownAgainst: new Set(),
        mechanismTags: new Set(),
        audienceTags: new Set(),
        problemTags: new Set(),
        keptProblems: new Set(),
        problems: new Map(),
      });
    }
    return tags.get(tag);
  };

  for (const problem of problems) {
    const problemTagSet = tagsOnProblem(problem);
    const optionTagSet = new Set(problem.options.flatMap(tagsOnOption));
    const keptOptions = problem.options.filter((option) => isKept(problem, option));
    const shownFor = new Set(keptOptions.flatMap(tagsOnOption));
    const shownAgainst = new Set();

    if (problem.notMe) for (const tag of [...problemTagSet, ...optionTagSet]) shownAgainst.add(tag);

    if (problem.chips.size > 0 && (problem.decisionKind === 'pick' || problem.decisionKind === 'own')) {
      for (const tag of problemTagSet) shownFor.add(tag);
      const chosen = problem.options.find((option) => option.id === problem.decisionOptionId);
      if (chosen) for (const tag of tagsOnOption(chosen)) shownFor.add(tag);
    }

    if (problem.chips.size > 0 && problem.decisionKind === 'none') {
      for (const tag of [...problemTagSet, ...optionTagSet]) shownAgainst.add(tag);
    }

    if (problem.rating === 4 || problem.rating === 5) {
      for (const tag of [...problemTagSet, ...optionTagSet]) shownFor.add(tag);
    }

    for (const tag of allTags(problem)) {
      const signal = ensureTag(tag);
      if (problemTagSet.includes(tag)) signal.problemTags.add(problem.id);
      if (problem.options.some((option) => normalize(option.mechanismTag) === tag)) signal.mechanismTags.add(problem.id);
      if (problem.options.some((option) => normalize(option.audienceTag) === tag)) signal.audienceTags.add(problem.id);
      signal.problems.set(problem.id, problem);
      if (keptOptions.some((option) => tagsOnOption(option).includes(tag)) || (keptOptions.length && problemTagSet.includes(tag))) {
        signal.keptProblems.add(problem.id);
      }
    }
    for (const tag of shownFor) ensureTag(tag).shownFor.add(problem.id);
    for (const tag of shownAgainst) ensureTag(tag).shownAgainst.add(problem.id);
  }

  const tagRows = [...tags.entries()]
    .filter(([, signal]) => signal.statedCount > 0 || signal.shownFor.size > 0 || signal.shownAgainst.size > 0)
    .map(([tag, signal]) => {
      const shownScore = signal.shownFor.size - signal.shownAgainst.size;
      const stated = level(signal.statedCount);
      const shown = shownScore <= 0 ? 'low' : shownScore === 1 ? 'middle' : 'high';
      const kind = signal.mechanismTags.size ? 'mechanism' : signal.audienceTags.size ? 'audience' : 'problem';
      const relatedTitles = [...signal.problems.values()]
        .sort((left, right) => Number(signal.keptProblems.has(right.id)) - Number(signal.keptProblems.has(left.id))
          || (right.rating ?? -Infinity) - (left.rating ?? -Infinity)
          || left.setOrder - right.setOrder
          || left.problemOrder - right.problemOrder)
        .slice(0, 2)
        .map((problem) => problem.title);
      const shownAvailable = signal.shownFor.size > 0 || signal.shownAgainst.size > 0;
      return { tag, kind, relatedTitles, stated, shown, note: shownAvailable ? signalNote(stated, shown) : null, shownAvailable, shownScore };
    })
    .sort((left, right) => Number(right.note !== null) - Number(left.note !== null)
      || right.shownScore - left.shownScore
      || left.tag.localeCompare(right.tag))
    .map(({ shownScore, ...row }) => row);

  const intentRows = INTENTS.map((intent) => {
    const stated = Array.isArray(profile.intents) && profile.intents.includes(intent) ? 'high' : 'low';
    const shownCount = problems.reduce((count, problem) => count + problem.options
      .filter((option) => isKept(problem, option) && option.intent === intent).length, 0);
    const shown = level(shownCount);
    const shownAvailable = shownCount > 0;
    return { intent, stated, shown, note: shownAvailable ? signalNote(stated, shown) : null, shownAvailable };
  });

  return { tags: tagRows, intents: intentRows };
}
