import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const [html, css, app] = await Promise.all([
  readFile(new URL('../../public/index.html', import.meta.url), 'utf8'),
  readFile(new URL('../../public/styles.css', import.meta.url), 'utf8'),
  readFile(new URL('../../public/app.js', import.meta.url), 'utf8'),
]);

function block(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, `source block exists: ${startMarker}`);
  return source.slice(start, end);
}

class FixtureElement {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.listeners = new Map();
    this.attributes = {};
    this.dataset = {};
    this.hidden = false;
    this.value = '';
    this.textContent = '';
  }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  addEventListener(type, fn) {
    const list = this.listeners.get(type) || [];
    list.push(fn);
    this.listeners.set(type, list);
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  async dispatch(type, event = {}) {
    for (const listener of this.listeners.get(type) || []) await listener({ currentTarget: this, preventDefault() {}, ...event });
  }
}

const document = {
  createElement: (tag) => new FixtureElement(tag),
  createTextNode: (text) => ({ textContent: text }),
  querySelector: () => new FixtureElement('h1'),
};
const appendText = (parent, tag, text, className) => {
  const child = document.createElement(tag);
  child.textContent = text;
  if (className) child.className = className;
  parent.append(child);
  return child;
};

// A1: persistent initial live-region markup and actual notice text writes.
assert.match(html, /<p id="notice" class="notice" role="status" aria-live="polite"><\/p>/);
assert.ok(html.indexOf('id="notice"') < html.indexOf('<section id="app-view" hidden>'), 'notice is outside the hidden app subtree');
const notice = new FixtureElement('p');
const noticeVm = { elements: { notice }, document };
vm.runInNewContext(`${block(app, 'function showNotice(message = \'\')', '\nfunction showLastAttemptNotice')}\nglobalThis.showNotice = showNotice;`, noticeVm);
noticeVm.showNotice('Tool added.');
assert.equal(notice.textContent, 'Tool added.');
noticeVm.showNotice('Unable to add tool.');
assert.equal(notice.textContent, 'Unable to add tool.');
console.log('A1 PASS: initial status region and confirmation/error text writes are live.');

// A2: bind the exact navigation listener block from setup() to a fresh fixture DOM.
const setupStart = app.indexOf('async function setup()');
const navStart = app.indexOf("elements.navigation.querySelectorAll('[data-view]')", setupStart);
const navEnd = app.indexOf("  $('#projects-offer-add')", navStart);
assert.ok(navStart > setupStart && navEnd > navStart);
const setupTail = app.slice(setupStart);
assert.ok(navStart < setupStart + setupTail.indexOf('await refresh();'), 'nav handlers attach before initial refresh exposes the app');
const navButtons = ['week', 'ideas', 'graph', 'backlog', 'gauge', 'settings', 'profile', 'projects'].map((view) => {
  const button = new FixtureElement('button');
  button.dataset.view = view;
  return button;
});
const selectedViews = [];
const actionCounts = Object.fromEntries(navButtons.map((button) => [button.dataset.view, 0]));
const switchView = (view) => { selectedViews.push(view); actionCounts[view] += 1; };
const navVm = {
  elements: { navigation: { querySelectorAll: () => navButtons } },
  openIdeas: () => switchView('ideas'),
  openGraph: async () => switchView('graph'),
  openBacklog: () => switchView('backlog'),
  openGauge: () => switchView('gauge'),
  openProfile: async () => switchView('profile'),
  openProjects: () => switchView('projects'),
  showView: switchView,
  loadSettings: async () => {},
  showNotice() {},
};
vm.runInNewContext(app.slice(navStart, navEnd), navVm);
for (const button of navButtons) {
  const before = selectedViews.length;
  await button.dispatch('click');
  await Promise.resolve();
  assert.equal(selectedViews.length, before + 1, `${button.dataset.view} switches on its first simulated click`);
  assert.equal(actionCounts[button.dataset.view], 1, `${button.dataset.view} acts once`);
}

// Exercise the real renderToolsSection submit handler and hold the POST open to
// prove that its confirmation cannot appear before the add request completes.
const profileTools = new FixtureElement('div');
const notices = [];
let postCount = 0;
let postStarted;
let releasePost;
const postStartedPromise = new Promise((resolve) => { postStarted = resolve; });
const postGate = new Promise((resolve) => { releasePost = resolve; });
const request = async (path, options = {}) => {
  if (path === '/api/tools' && options.method === 'POST') {
    postCount += 1;
    postStarted();
    await postGate;
    return { message: 'Tool added.' };
  }
  if (path === '/api/tools') return { tools: [] };
  throw new Error(`Unexpected fixture request ${path}`);
};
const toolLevels = ['want_to_learn', 'understands', 'expert'];
const toolLevelLabels = { want_to_learn: 'Wants to learn', understands: 'Understands', expert: 'Expert' };
function toolLevelSelect(level, label) {
  const select = document.createElement('select');
  select.setAttribute('aria-label', label);
  for (const value of toolLevels) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = toolLevelLabels[value];
    select.append(option);
  }
  select.value = level;
  return select;
}
const toolVm = {
  document,
  elements: { profileTools },
  appendText,
  toolLevels,
  toolLevelLabels,
  toolLevelSelect,
  request,
  async loadToolsSection() { await request('/api/tools'); },
  showNotice: (message) => notices.push(message),
};
vm.runInNewContext(`${block(app, 'function renderToolsSection(data)', '\nasync function refreshProfileNav')}\nglobalThis.renderToolsSection = renderToolsSection;`, toolVm);
toolVm.renderToolsSection({ tools: [], proposals: [] });
const form = profileTools.children.find((child) => child.tagName === 'FORM');
const [nameField] = form.children;
nameField.value = 'Fixture tool';
let prevented = false;
const submitPromise = form.listeners.get('submit')[0]({ preventDefault() { prevented = true; } });
await postStartedPromise;
assert.equal(prevented, true);
assert.equal(postCount, 1, 'first submit sends exactly one add request');
assert.deepEqual(notices, [], 'confirmation is absent while the add is pending');
releasePost();
await submitPromise;
assert.deepEqual(notices, ['Tool added.'], 'confirmation appears after the add and reload path');
console.log('A2 PASS (DOM-level fixture; real-browser verdict is deployed acceptance): each nav acts once on first simulated click; Add posts once and confirms after completion.');

// A3: skip-link order, target, and focus visibility.
const focusables = [...html.matchAll(/<(a|button|input|select|textarea)\b[^>]*>/gi)].map((match) => match[0]);
assert.match(focusables[0], /^<a class="skip-link" href="#main-content">/);
assert.match(html, /<main class="page" id="main-content">/);
assert.match(css, /\.skip-link:focus\s*\{\s*top:\s*8px;/);
console.log('A3 PASS: skip link is first focusable, targets main, and is visible on focus.');

// A4: execute the shipped showView function against a minimal DOM fixture.
const viewNames = ['week', 'ideas', 'graph', 'problem', 'backlog', 'gauge', 'settings', 'profile', 'projects'];
const viewElements = Object.fromEntries(viewNames.map((name) => [name === 'week' ? 'week' : name === 'settings' ? 'settingsView' : name === 'profile' ? 'profileView' : name === 'problem' ? 'problemPage' : name, new FixtureElement('section')]));
const heading = new FixtureElement('h1');
const viewVm = { elements: viewElements, document: { querySelector: () => heading } };
vm.runInNewContext(`${block(app, 'function setPageHeading(text)', '\nlet projectsCache=')}\nglobalThis.showView = showView;`, viewVm);
const expectedHeadings = { week: 'Your problem sets', ideas: 'All Ideas', graph: 'Graph', problem: 'Problem details', backlog: 'Backlog', gauge: 'Interest Gauge', settings: 'Run settings', profile: 'Profile', projects: 'My Projects' };
for (const view of viewNames) {
  viewVm.showView(view);
  assert.equal(heading.textContent, expectedHeadings[view]);
}
assert.match(app, /setPageHeading\('Start with your profile'\)/);
assert.match(app, /setPageHeading\('Edit your profile'\)/);
console.log('A4 PASS: shipped view renderer sets the matching main heading for every view.');

// A5: execute the shipped profile renderer and inspect its interest list DOM.
const profileCurrent = new FixtureElement('div');
const profileVersion = new FixtureElement('p');
const profileProposals = new FixtureElement('div');
const profileFollowup = new FixtureElement('div');
const profileHistory = new FixtureElement('div');
const profileShareOffer = new FixtureElement('section');
const profileNav = new FixtureElement('button');
const profileVm = {
  document,
  elements: { profileCurrent, profileVersion, profileProposals, profileFollowup, profileHistory, profileShareOffer, navigation: { querySelector: () => profileNav } },
  appendText,
  profileLineDiff: () => [],
  renderFollowup() {},
};
vm.runInNewContext(`${block(app, 'function renderProfileLoop(data)', '\nfunction renderFollowup(followup)')}\nglobalThis.renderProfileLoop = renderProfileLoop;`, profileVm);
profileVm.renderProfileLoop({ version: 1, profile: { interests: ['Data and AI tooling', 'Creative practice', 'Nonprofits', 'Public services'] }, proposals: [], history: [] });
const interestSection = profileCurrent.children.find((section) => section.children[0]?.textContent === 'Interests');
assert.ok(interestSection);
const interestList = interestSection.children.find((child) => child.tagName === 'UL');
assert.deepEqual(interestList.children.map((item) => item.textContent), ['Data and AI tooling', 'Creative practice', 'Nonprofits', 'Public services']);
console.log('A5 PASS: interests render as distinct list items in the DOM.');

// A6: compute the radio control size from the shipped CSS declaration.
const radioRule = css.match(/\.option-row input\[type=radio\]\s*\{([^}]+)\}/)?.[1];
assert.ok(radioRule, 'radio target rule exists');
const width = Number(radioRule.match(/width:\s*(\d+)px/)?.[1]);
const height = Number(radioRule.match(/height:\s*(\d+)px/)?.[1]);
assert.ok(width >= 24 && height >= 24);
console.log(`A6 PASS: shipped radio target computes to ${width} × ${height} CSS px (minimum 24 × 24).`);

// A7: profile purpose controls remain wrapped by their accessible labels.
const intentFieldset = html.match(/<fieldset class="intent-picker">([\s\S]*?)<\/fieldset>/)?.[1];
assert.ok(intentFieldset);
const purposeLabels = [...intentFieldset.matchAll(/<label>([\s\S]*?)<\/label>/g)].map((match) => match[1]);
assert.equal(purposeLabels.length, 4);
assert.ok(purposeLabels.every((label) => /<input type="checkbox" data-intent/.test(label)));
assert.match(css, /\.intent-picker label\s*\{\s*display:\s*flex/);
console.log('A7 PASS: each purpose checkbox is nested in its label and laid out with its text.');

// A8: WCAG relative-luminance contrast using the shipped CSS variables.
const muted = css.match(/--text-quiet:\s*(#[0-9a-f]{6})/i)?.[1];
const background = css.match(/background:\s*(#[0-9a-f]{6})/i)?.[1];
assert.equal(muted, '#52605b');
assert.equal(background, '#f5f6f2');
const luminance = (hex) => {
  const channels = hex.slice(1).match(/.{2}/g).map((part) => parseInt(part, 16) / 255);
  const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};
const l1 = luminance(muted), l2 = luminance(background);
const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
assert.ok(ratio >= 4.5);
console.log(`A8 PASS: ${muted} on ${background} = ${ratio.toFixed(2)}:1 (minimum 4.5:1).`);

console.log('Bound: this suite proves DOM-level behavior with fixture event dispatch and CSS declarations. It does not replace deployed real-browser or screen-reader acceptance.');
