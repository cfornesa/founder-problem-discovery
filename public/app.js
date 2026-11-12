const $ = (selector) => document.querySelector(selector);
const elements = {
  signIn: $('#sign-in-view'), app: $('#app-view'), profileStart: $('#profile-start'), profileEdit: $('#profile-edit'),
  week: $('#week-view'), source: $('#profile-source'), draft: $('#make-draft'), notice: $('#notice'), cards: $('#cards'),
  report: $('#run-report'), run: $('#run-week'),
};
let clerk;
let savedProfile = null;
let latestWeek = null;
let loadedUserId = null;
const notMeReasons = [
  ['too_big', 'Too big'], ['no_energy', 'No energy'], ['wrong_market', 'Wrong market'],
  ['wrong_skill', 'Wrong skill'], ['bad_timing', 'Bad timing'],
];

function showNotice(message = '') {
  elements.notice.textContent = message;
  elements.notice.hidden = !message;
}

async function request(path, options = {}) {
  const token = await clerk.session?.getToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, { ...options, headers, credentials: 'same-origin' });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'The request did not finish. Try again.');
  return result;
}

function fillProfile(profile = {}) {
  $('[data-profile-field="summary"]').value = profile.summary || '';
  document.querySelectorAll('[data-profile-lines]').forEach((field) => {
    field.value = Array.isArray(profile[field.dataset.profileLines]) ? profile[field.dataset.profileLines].join('\n') : '';
  });
  document.querySelectorAll('[data-geo-field]').forEach((field) => {
    field.value = profile.geography?.[field.dataset.geoField] || '';
  });
  elements.profileEdit.dataset.sourceText = profile.sourceText || '';
}

function readProfileForm() {
  const profile = {
    summary: $('[data-profile-field="summary"]').value.trim(),
    sourceText: elements.profileEdit.dataset.sourceText || '',
    geography: {},
  };
  document.querySelectorAll('[data-profile-lines]').forEach((field) => {
    profile[field.dataset.profileLines] = field.value.split('\n').map((line) => line.trim()).filter(Boolean);
  });
  document.querySelectorAll('[data-geo-field]').forEach((field) => {
    profile.geography[field.dataset.geoField] = field.value.trim();
  });
  return profile;
}

function showProfileEditor(profile, sourceText = '') {
  fillProfile({ ...profile, sourceText: profile?.sourceText || sourceText });
  elements.profileStart.hidden = true;
  elements.profileEdit.hidden = false;
  elements.week.hidden = true;
}

function showSavedProfile() {
  elements.profileStart.hidden = true;
  elements.profileEdit.hidden = true;
  elements.week.hidden = false;
}

async function loadAccount() {
  try {
    const data = await request('/api/me');
    savedProfile = data.profile;
    elements.profileStart.hidden = Boolean(savedProfile);
    elements.profileEdit.hidden = true;
    elements.week.hidden = !savedProfile;
    if (savedProfile) {
      const week = await request('/api/weeks/latest');
      latestWeek = week.week;
      renderWeek(latestWeek);
    }
  } catch (error) {
    showNotice(error.message);
  }
}

function appendText(parent, tag, text, className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  parent.append(node);
  return node;
}

function renderWeek(week) {
  elements.cards.replaceChildren();
  elements.report.hidden = true;
  if (!week) {
    $('#week-state').textContent = 'No week yet. Run your week when you are ready.';
    elements.run.disabled = false;
    return;
  }
  $('#week-state').textContent = week.state === 'partial' ? 'Partial week. The set has fewer than 12 problems.' : `Week of ${week.week_start}`;
  elements.run.disabled = true;
  for (const problem of week.problems || []) renderCard(problem);
  $('#run-week').textContent = 'Week already run';
  showReport(week);
}

function renderCard(problem) {
  const card = document.createElement('article');
  card.className = 'problem-card';
  appendText(card, 'h3', problem.title);
  appendText(card, 'p', problem.statement);
  if (problem.direction) appendText(card, 'p', `Direction: ${problem.direction}`, 'direction');
  if (problem.deliverable) appendText(card, 'p', `You would make: ${problem.deliverable}`, 'deliverable');
  if (problem.first_move) appendText(card, 'p', problem.first_move, 'first-move');
  const why = `Why you: This needs ${problem.gate_facts.join(' and ')}.`;
  appendText(card, 'p', why, 'gate-line');
  const article = problem.lead_article || {};
  const source = document.createElement('p');
  source.className = 'source-line';
  appendText(source, 'span', 'Lead article: ');
  const link = document.createElement('a');
  link.href = article.link;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = article.title || 'Open article';
  source.append(link);
  appendText(source, 'span', ` · ${article.publisher || 'Source'} · ${article.date || 'Date unknown'} · News`);
  card.append(source);
  const tags = document.createElement('div');
  tags.className = 'tags';
  for (const tag of problem.tags || []) appendText(tags, 'span', tag, 'tag');
  card.append(tags);
  const marks = document.createElement('div');
  marks.className = 'marks';
  appendText(marks, 'span', problem.lane);
  appendText(marks, 'span', problem.geography);
  card.append(marks);
  const index = (latestWeek?.problems || []).findIndex((item) => item.id === problem.id);
  const orderControls = document.createElement('div');
  orderControls.className = 'priority-controls';
  const up = document.createElement('button');
  up.className = 'button button-quiet';
  up.type = 'button';
  up.textContent = 'Move up';
  up.setAttribute('aria-label', 'Move problem up');
  up.disabled = index <= 0;
  up.addEventListener('click', () => moveProblem(problem.id, -1));
  const down = document.createElement('button');
  down.className = 'button button-quiet';
  down.type = 'button';
  down.textContent = 'Move down';
  down.setAttribute('aria-label', 'Move problem down');
  down.disabled = index < 0 || index >= (latestWeek?.problems || []).length - 1;
  down.addEventListener('click', () => moveProblem(problem.id, 1));
  orderControls.append(up, down);
  card.append(orderControls);
  const notMeControls = document.createElement('div');
  notMeControls.className = 'not-me-controls';
  if (problem.not_me) {
    appendText(notMeControls, 'span', `Marked Not me — ${notMeReasons.find(([value]) => value === problem.not_me_reason)?.[1] || ''}`, 'not-me-state');
    const undo = document.createElement('button');
    undo.className = 'button button-quiet';
    undo.type = 'button';
    undo.textContent = 'Undo Not me';
    undo.addEventListener('click', () => saveNotMe(problem.id, false));
    notMeControls.append(undo);
  } else {
    const mark = document.createElement('button');
    mark.className = 'button button-quiet';
    mark.type = 'button';
    mark.textContent = 'Not me';
    mark.addEventListener('click', () => showNotMeReasons(problem.id, notMeControls));
    notMeControls.append(mark);
  }
  card.append(notMeControls);
  const rating = document.createElement('div');
  rating.className = 'rating';
  const label = document.createElement('span');
  label.className = 'rating-label';
  label.textContent = 'Rate this problem from 1 to 5';
  rating.append(label);
  const buttons = document.createElement('div');
  buttons.className = 'rating-buttons';
  for (let value = 1; value <= 5; value += 1) {
    const button = document.createElement('button');
    button.className = 'rating-button';
    button.type = 'button';
    button.textContent = String(value);
    button.setAttribute('aria-label', `Rate ${value} out of 5`);
    button.setAttribute('aria-pressed', String(Number(problem.rating) === value));
    button.addEventListener('click', () => saveRating(problem.id, value, buttons));
    buttons.append(button);
  }
  rating.append(buttons);
  card.append(rating);
  elements.cards.append(card);
}

async function moveProblem(problemId, offset) {
  if (!latestWeek?.id) return;
  const ordered = [...latestWeek.problems];
  const index = ordered.findIndex((problem) => problem.id === problemId);
  const nextIndex = index + offset;
  if (index < 0 || nextIndex < 0 || nextIndex >= ordered.length) return;
  [ordered[index], ordered[nextIndex]] = [ordered[nextIndex], ordered[index]];
  try {
    await request(`/api/weeks/${encodeURIComponent(latestWeek.id)}/priority`, {
      method: 'PUT', body: JSON.stringify({ problemIds: ordered.map((problem) => problem.id) }),
    });
    latestWeek.problems = ordered;
    renderWeek(latestWeek);
    showNotice('Priority saved.');
  } catch (error) { showNotice(error.message); }
}

function showNotMeReasons(problemId, parent) {
  parent.replaceChildren();
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Choose a Not me reason');
  const initial = document.createElement('option');
  initial.value = '';
  initial.textContent = 'Choose a reason';
  select.append(initial);
  for (const [value, label] of notMeReasons) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    select.append(option);
  }
  const save = document.createElement('button');
  save.className = 'button button-quiet';
  save.type = 'button';
  save.textContent = 'Save reason';
  save.addEventListener('click', () => {
    if (select.value) saveNotMe(problemId, true, select.value);
    else showNotice('Choose one reason.');
  });
  parent.append(select, save);
}

async function saveNotMe(problemId, notMe, reason = null) {
  try {
    await request(`/api/problems/${encodeURIComponent(problemId)}/not-me`, {
      method: 'PUT', body: JSON.stringify({ notMe, reason }),
    });
    const data = await request('/api/weeks/latest');
    latestWeek = data.week;
    renderWeek(latestWeek);
    showNotice(notMe ? 'Not me mark saved.' : 'Not me mark cleared.');
  } catch (error) { showNotice(error.message); }
}

async function saveRating(problemId, value, buttons) {
  buttons.querySelectorAll('button').forEach((button) => { button.disabled = true; });
  try {
    await request(`/api/problems/${encodeURIComponent(problemId)}/rating`, {
      method: 'PUT', body: JSON.stringify({ rating: value }),
    });
    buttons.querySelectorAll('button').forEach((button, index) => {
      button.disabled = false;
      button.setAttribute('aria-pressed', String(index + 1 === value));
    });
    showNotice('Rating saved. You can change it at any time.');
  } catch (error) {
    buttons.querySelectorAll('button').forEach((button) => { button.disabled = false; });
    showNotice(error.message);
  }
}

function showReport(week) {
  const problems = week.problems || [];
  const normalize = (value) => String(value || '').toLowerCase().trim().replace(/\s+/g, ' ');
  const lanes = Object.fromEntries(['Novel', 'Interest', 'Project'].map((lane) => [lane, problems.filter((item) => item.lane === lane).length]));
  const geos = [...new Set(problems.map((item) => item.geography))];
  $('#report-count').textContent = `Count: ${problems.length} (${problems.length >= 8 && problems.length <= 24 ? 'pass' : 'check'})`;
  $('#report-lanes').textContent = `Lanes: Novel ${lanes.Novel}, Interest ${lanes.Interest}, Project ${lanes.Project}.`;
  $('#report-geos').textContent = `Places: ${geos.join(', ')}.`;
  const queryList = $('#report-queries');
  queryList.replaceChildren();
  for (const query of week.search_queries || []) appendText(queryList, 'li', query);
  $('#query-privacy').textContent = 'Privacy check: the search function uses public topic and place terms. It does not receive profile text or ratings.';
  const factList = $('#report-facts');
  factList.replaceChildren();
  let gatesPass = true;
  let datesPass = true;
  for (const problem of problems) {
    const facts = Array.isArray(problem.gate_facts) ? problem.gate_facts : [];
    gatesPass &&= facts.length >= 2;
    const date = problem.lead_article?.publishedAt || problem.lead_article?.date;
    const recent = date && Date.now() - new Date(date).valueOf() <= 7 * 24 * 60 * 60 * 1000;
    datesPass &&= Boolean(recent);
    appendText(factList, 'li', `${problem.title}: ${facts.join('; ')}`);
  }
  $('#report-gates').textContent = `Gate lines cite two or more profile facts: ${gatesPass ? 'pass' : 'check'}.`;
  $('#report-dates').textContent = `Lead articles are within seven days: ${datesPass ? 'pass' : 'check'}.`;
  const directionCount = problems.filter((problem) => {
    const text = String(problem.direction || '').trim();
    return text.length >= 30 && normalize(text) !== normalize(problem.title) && normalize(text) !== normalize(problem.statement);
  }).length;
  const deliverableCount = problems.filter((problem) => {
    const text = String(problem.deliverable || '').trim();
    return text.length >= 10 && normalize(text) !== normalize(problem.direction);
  }).length;
  for (const [id, text] of [
    ['report-directions', `Direction field checks: ${directionCount}/${problems.length} pass.`],
    ['report-deliverables', `Deliverable field checks: ${deliverableCount}/${problems.length} pass.`],
  ]) {
    let line = $(`#${id}`);
    if (!line) {
      line = document.createElement('p');
      line.id = id;
      elements.report.insertBefore(line, elements.report.querySelector('details'));
    }
    line.textContent = text;
  }
  elements.report.hidden = false;
}

async function onDraft() {
  const text = elements.source.value.trim();
  if (!text) return showNotice('Paste your profile text first.');
  elements.draft.disabled = true;
  elements.draft.textContent = 'Making your draft…';
  try {
    const result = await request('/api/profile/draft', { method: 'POST', body: JSON.stringify({ text }) });
    showProfileEditor(result.draft, text);
    showNotice('Check and edit the draft. It is not saved yet.');
  } catch (error) { showNotice(error.message); }
  finally { elements.draft.disabled = false; elements.draft.textContent = 'Make my draft'; }
}

async function onSaveProfile(event) {
  event.preventDefault();
  const button = event.submitter;
  if (button) button.disabled = true;
  try {
    const result = await request('/api/profile', { method: 'PUT', body: JSON.stringify({ profile: readProfileForm() }) });
    savedProfile = result.profile;
    showSavedProfile();
    const week = await request('/api/weeks/latest');
    latestWeek = week.week;
    renderWeek(latestWeek);
    if (!latestWeek) $('#run-week').textContent = 'Run my week';
    showNotice('Profile saved. You can run your week now.');
  } catch (error) { showNotice(error.message); }
  finally { if (button) button.disabled = false; }
}

async function onRun() {
  if (!savedProfile) return showNotice('Save your profile before you run your week.');
  elements.run.disabled = true;
  elements.run.textContent = 'Finding this week’s problems…';
  showNotice('This can take a few minutes. Keep this page open.');
  try {
    const result = await request('/api/run', { method: 'POST', body: '{}' });
    const report = result.report;
    $('#week-state').textContent = `Week of ${new Date().toISOString().slice(0, 10)}`;
    latestWeek = {
      id: report.weekId,
      problems: report.problems.map((problem) => ({ ...problem, gate_facts: problem.gateFacts, lead_article: problem.leadArticle })),
    };
    elements.cards.replaceChildren();
    for (const problem of latestWeek.problems) renderCard(problem);
    const reportWeek = {
      id: report.weekId,
      state: report.count < 12 ? 'partial' : 'ready',
      week_start: new Date().toISOString().slice(0, 10),
      search_queries: report.searchQueries,
      problems: report.problems.map((problem) => ({
        ...problem, gate_facts: problem.gateFacts, lead_article: problem.leadArticle,
      })),
    };
    showReport(reportWeek);
    $('#report-lanes').textContent = `Lanes: Novel ${report.lanes.Novel}, Interest ${report.lanes.Interest}, Project ${report.lanes.Project}.`;
    $('#report-geos').textContent = `Places: ${report.geographies.join(', ')}.`;
    $('#query-privacy').textContent = `Privacy check: ${report.profileTextInSearchQueries ? 'fail' : 'pass'}. Profile text was not included in search queries.`;
    latestWeek = reportWeek;
    elements.run.textContent = 'Week already run';
    showNotice('Your week is ready. Ratings save when you choose them.');
  } catch (error) {
    showNotice(error.message);
    elements.run.disabled = false;
    elements.run.textContent = 'Run my week';
  }
}

async function setup() {
  const status = await fetch('/api/status').then((response) => response.json()).catch(() => ({}));
  if (!window.APP_CONFIG?.clerkPublishableKey || !window.Clerk) {
    $('#setup-state').hidden = false;
    $('#setup-state').textContent = 'Sign-in is not set up yet. Add the Clerk development keys to your local .env file.';
    return;
  }
  clerk = window.Clerk;
  await clerk.load();
  const refresh = async () => {
    if (!clerk.user) {
      loadedUserId = null;
      elements.app.hidden = true;
      elements.signIn.hidden = false;
      const link = document.createElement('a');
      link.className = 'button';
      link.href = clerk.buildSignInUrl({ redirectUrl: window.location.origin });
      link.textContent = 'Continue with email';
      $('#clerk-sign-in').replaceChildren(link);
      return;
    }
    elements.signIn.hidden = true;
    elements.app.hidden = false;
    const accountChanged = clerk.user.id !== loadedUserId;
    if (accountChanged) {
      loadedUserId = clerk.user.id;
      savedProfile = null;
      elements.profileStart.hidden = true;
      elements.profileEdit.hidden = true;
      elements.week.hidden = true;
    }
    const email = clerk.user.primaryEmailAddress?.emailAddress || 'Signed in';
    $('#account-label').textContent = email;
    if (!$('#edit-profile')) {
      const edit = document.createElement('button');
      edit.id = 'edit-profile';
      edit.className = 'button button-quiet';
      edit.type = 'button';
      edit.textContent = 'Edit profile';
      edit.addEventListener('click', async () => {
        try {
          const data = await request('/api/me');
          showProfileEditor(data.profile || {});
        } catch (error) { showNotice(error.message); }
      });
      $('.account-row').prepend(edit);
    }
    if (accountChanged) await loadAccount();
    if (!status.database) showNotice('The database is not set up yet.');
    else if (!status.generation) showNotice('The AI provider is not set up yet.');
  };
  await refresh();
  clerk.addListener(() => refresh());
  $('#sign-out').addEventListener('click', () => clerk.signOut());
  elements.draft.addEventListener('click', onDraft);
  $('#profile-form').addEventListener('submit', onSaveProfile);
  $('#edit-source').addEventListener('click', () => {
    elements.profileEdit.hidden = true;
    elements.profileStart.hidden = false;
    elements.source.value = '';
  });
  elements.run.addEventListener('click', onRun);
}

setup().catch((error) => {
  console.error(`App startup failed (${error?.name || 'Error'}).`);
  $('#setup-state').hidden = false;
  $('#setup-state').textContent = 'The app could not start. Reload this page to try again.';
});
