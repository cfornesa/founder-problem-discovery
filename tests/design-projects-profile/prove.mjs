import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readPublicPortfolio } from '../../src/public-pages.js';

const app = await readFile(new URL('../../public/app.js', import.meta.url), 'utf8');
const between = (from, to) => app.slice(app.indexOf(from), app.indexOf(to, app.indexOf(from)));

// Minimal fake DOM: enough to run renderProjects and print a text outline.
class El {
  constructor(tag) { this.tag = tag; this.children = []; this.dataset = {}; this.className = ''; this._text = ''; this.listeners = {}; }
  set textContent(v) { this._text = v; this.children = []; }
  get textContent() { return this._text + this.children.map(c => c.textContent ?? c).join(''); }
  append(...n) { this.children.push(...n.map(x => typeof x === 'string' ? { textContent: x, tag: '#text', children: [] } : x)); }
  replaceChildren() { this.children = []; this._text = ''; }
  addEventListener(t, f) { this.listeners[t] = f; }
}
const doc = { createElement: tag => new El(tag), createTextNode: t => ({ tag: '#text', textContent: t, children: [] }) };
function outline(node, depth = 0) {
  if (node.tag === '#text') return '';
  const own = node.tag === 'button' || ['h2', 'h3', 'h4', 'summary', 'p', 'span'].includes(node.tag);
  let line = own ? `${'  '.repeat(depth)}${node.tag === 'button' ? '[' + node.textContent + ']' : node.tag + ': ' + node.textContent}\n` : '';
  if (node.tag === 'p' || node.tag === 'h3' || node.tag === 'h4' || node.tag === 'h2' || node.tag === 'summary' || node.tag === 'button') return line;
  return line + node.children.map(c => outline(c, depth + (own ? 1 : 0))).join('');
}
const factory = new Function('document', `
  const elements={projects:new (arguments[1])('div')};
  let projectsCache=[],portfolioOrderMode=false,portfolioDraftIds=[];
  const projectFilters={tag:'',stage:'',tool:''};
  const renderProjectForm=()=>{},openProject=()=>{},openProjects=()=>{};
  ${between('const projectStageLabels', 'function shouldShowProjectsOffer')}
  function appendText(parent,tag,text,className=''){const e=document.createElement(tag);e.textContent=text;if(className)e.className=className;parent.append(e);return e;}
  function button(label,fn,cls='button'){const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.addEventListener('click',fn);return b;}
  ${between('function renderProjects(', 'function button(')}
  return {render:(items,lines)=>{projectsCache=items;renderProjects(lines);return elements.projects;}};
`);
const { render } = factory(doc, El);

const mk = (id, title, origin, extra = {}) => ({ id, title, origin, stage: 'ideation', visibility: 'private', tools: [], tags: [], createdAt: '2026-11-01', ...extra });
const founder = [mk('g3', 'Generated C', 'platform'), mk('g2', 'Generated B', 'platform'), mk('g1', 'Generated A', 'platform'), mk('e1', 'My real site', 'external', { stage: 'production', visibility: 'public' })];
const mixed = outline(render(founder, ['Old blog']));
console.log('--- mixed origins ---\n' + mixed);
assert.ok(mixed.indexOf('Your work') < mixed.indexOf('My real site'));
assert.ok(mixed.indexOf('My real site') < mixed.indexOf('Ideas you started here (3)'));
assert.ok(mixed.indexOf('Ideas you started here (3)') < mixed.indexOf('Generated C'));
assert.ok(!/Your work[\s\S]*Generated[\s\S]*Ideas you started here/.test(mixed), 'generated never sits inside Your work');
assert.ok(!mixed.includes('Added by you') && !mixed.includes('From an idea here'));
assert.ok(!mixed.includes('Add as a project'), 'profile lines hidden when own work exists');
const group = render(founder, []).children.find(c => c.tag === 'details');
assert.ok(group && group.open !== true, 'idea group closed by default');

const onlyIdeas = outline(render(founder.filter(p => p.origin === 'platform'), ['Old blog', 'Shop']));
console.log('--- founder today: only generated ---\n' + onlyIdeas);
assert.match(onlyIdeas, /Add a project you have already worked on/);
assert.equal((onlyIdeas.match(/Add as a project/g) || []).length, 2, 'profile lines offered even with generated projects');
assert.match(onlyIdeas, /Ideas you started here \(3\)/);

const empty = outline(render([], []));
assert.match(empty, /Add a project you have already worked on/);
assert.ok(!empty.includes('Ideas you started here'));

// Existing controls still wired in the source.
for (const label of ["'Add a project'", "'Portfolio order'", "'Leave portfolio order'", "'Move up'", "'Move down'", "'Save order'", "'Edit'"]) assert.ok(app.includes(label), label);
assert.match(app, /'\/api\/projects\/order',\{method:'PUT'/);
assert.match(app, /Details and links live in My Projects/);
assert.match(app, /One project you have worked on per line: its name, what it is, a link/);

// Public page: query keeps portfolio order, then external before platform, and renders no origin label.
const rows = [{ id: 'p1', title: 'T', description: '', stage: 'ideation', public_slug: 't', origin: 'platform', created_at: 1 }];
let sql = '';
const fake = { async query(q) { if (q.includes('FROM public_profiles')) return { rowCount: 1, rows: [{ user_id: 'u', handle: 'h', is_public: true }] }; if (q.includes('FROM projects')) { sql = q; return { rowCount: 1, rows }; } return { rowCount: 0, rows: [] }; } };
await readPublicPortfolio(fake, 'h');
assert.match(sql, /ORDER BY portfolio_order ASC NULLS LAST,\(origin='external'\) DESC,created_at ASC/);
assert.match(sql, /visibility='public'/);
console.log('--- public order ---\n' + sql.slice(sql.indexOf('ORDER BY')));
console.log('design-projects-profile proof passed');
