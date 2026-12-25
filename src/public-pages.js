import { isFeedCard, REQUIRED_FEED_CARDS } from './feed-rule.js';

const questionBank = {
  free_month: 'What problem would you solve with one free month?',
  master_tool: 'What tool do you want to master this year?',
  proud_hidden: 'What work are you proud of that few people have seen?',
  teach_hour: 'What could you teach in one hour?',
  child_build: 'What did you build or make as a child?',
  favourite_wrong: 'What is your favourite wrong idea?',
  learning_now: 'What are you learning now?',
  good_day: 'What does a good day of making look like for you?',
};
const levelWords = { want_to_learn: 'Wants to learn', understands: 'Understands', expert: 'Expert' };
const stageWords = { ideation: 'Ideation', prototype: 'Prototype', production: 'Production', paused: 'Paused', completed: 'Completed' };
const publicFeedNotice = "This feed shows the founder's own problem sets, shared by his choice so visitors can see real work. Your sets are private. They are never shown in a public feed.";
const esc = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const href = (value) => { try { const u = new URL(value); return ['http:', 'https:'].includes(u.protocol) ? u.href : null; } catch { return null; } };
const notFound = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>My Own Making</title></head><body><p>This page is not here. — My Own Making</p></body></html>';

const sourceTypes = { news_article: 'News article', research_paper: 'Research paper', journal_article: 'Journal article', press_release: 'Press release', white_paper: 'White paper', policy_report: 'Policy report', art_publication: 'Art publication', social_post: 'Social post', preprint: 'Preprint' };
const trustNotes = { press_release: 'Publisher statement', white_paper: 'Publisher research', preprint: 'Not peer reviewed' };

export async function readPublicShowcase(db, limit = 5) {
  const configuredUserId = String(process.env.PUBLIC_SHOWCASE_USER_ID || '').trim();
  if (!configuredUserId) return null;
  const userId = configuredUserId;
  const weeks = await db.query("SELECT id,week_start FROM weeks WHERE user_id=$1 AND state IN ('ready','partial') ORDER BY created_at DESC,week_start DESC,id DESC", [userId]);
  const sets = [];
  for (const week of weeks.rows) {
    const result = await db.query(`SELECT p.id,p.title,p.who_has_it,p.statement,p.direction,p.deliverable,p.first_move,p.gate_facts,
      (SELECT json_agg(json_build_object('title',s.title,'type',s.type,'publisher',s.publisher,'date',s.source_date,'link',s.link,'paywall',s.paywall) ORDER BY s.is_lead DESC,s.source_date DESC NULLS LAST,s.created_at) FROM problem_sources s WHERE s.problem_id=p.id AND s.user_id=p.user_id) AS sources,
      (SELECT json_agg(json_build_object('role',o.role,'text',COALESCE((SELECT e.after_text FROM option_edits e JOIN decisions d ON d.id=e.decision_id WHERE d.problem_id=p.id AND d.user_id=p.user_id AND d.is_current=true AND d.kind='pick' AND d.option_id=o.id ORDER BY e.created_at DESC LIMIT 1),o.text),'picked',EXISTS(SELECT 1 FROM decisions d WHERE d.problem_id=p.id AND d.user_id=p.user_id AND d.is_current=true AND d.kind='pick' AND d.option_id=o.id)) ORDER BY CASE o.role WHEN 'strong' THEN 1 WHEN 'unusual' THEN 2 WHEN 'wild' THEN 3 END) FROM options o WHERE o.problem_id=p.id AND o.user_id=p.user_id AND o.origin='model') AS options
      FROM problems p WHERE p.week_id=$1 AND p.user_id=$2 ORDER BY p.created_at,p.id`, [week.id,userId]);
    const cards = result.rows.filter((card) => isFeedCard({
      title: card.title, whoHasIt: card.who_has_it, statement: card.statement,
      direction: card.direction, deliverable: card.deliverable, firstMove: card.first_move,
      gateFacts: card.gate_facts, sources: card.sources, options: card.options,
    }));
    if (cards.length >= REQUIRED_FEED_CARDS) sets.push({ date: week.week_start instanceof Date ? week.week_start.toISOString().slice(0,10) : String(week.week_start).slice(0,10), cards: cards.map(card => ({
      title: card.title, problem: `${card.who_has_it} — ${card.statement}`, gate: `This needs ${card.gate_facts.join(' and ')}.`, direction: card.direction, deliverable: card.deliverable, firstMove: card.first_move,
      sources: card.sources.map(source => ({ title: source.title, type: sourceTypes[source.type] || source.type, publisher: source.publisher || 'Publisher unknown', date: source.date, link: href(source.link), trust: source.paywall ? 'Paywall' : (trustNotes[source.type] || '') })).filter(source => source.link),
      options: card.options.sort((a,b) => ['strong','unusual','wild'].indexOf(a.role)-['strong','unusual','wild'].indexOf(b.role)).map(option => ({ role: option.role, text: option.text, picked: option.picked })),
    })) });
    if (sets.length === limit) break;
  }
  return sets.length ? sets : null;
}

function showcaseCards(showcase, limit = Infinity) {
  if (!showcase) return '';
  return showcase.cards.slice(0,limit).map(card => `<article class="showcase-card"><header class="shape-label"><span class="shape circle" aria-hidden="true"></span><strong>Problem</strong></header><h2>${esc(card.title)}</h2><p>${esc(card.problem)}</p><p class="gate-line">Why you: ${esc(card.gate.replace(/^This needs /,''))}</p><p><strong>Direction</strong><br>${esc(card.direction)}</p><div class="shape-label"><span class="shape square" aria-hidden="true"></span><strong>Deliverable</strong></div><p><strong>You would make:</strong> ${esc(card.deliverable)}</p><p>${esc(card.firstMove)}</p><section><h3>Sources</h3><ul>${card.sources.map(source=>`<li><a rel="nofollow noopener" href="${esc(source.link)}">${esc(source.title)}</a> · ${esc(source.type)} · ${esc(source.publisher)} · ${esc(source.date || 'Date unknown')}${source.trust?` · ${esc(source.trust)}`:''}</li>`).join('')}</ul></section><div class="shape-label"><span class="shape triangle" aria-hidden="true"></span><strong>Options</strong></div><div class="showcase-options">${card.options.map(option=>`<p class="role ${esc(option.role)}"><strong>${esc(option.role[0].toUpperCase()+option.role.slice(1))}</strong>: ${esc(option.text)}${option.picked?' <b>Picked</b>':''}</p>`).join('')}</div></article>`).join('');
}

export function renderShowcase(showcase, home = false) {
  if (!showcase?.length) return home ? '' : renderNotFound();
  const newest = showcase[0];
  if (home) return `<p class="permission-note">${publicFeedNotice}</p><div class="cards">${showcaseCards(newest, 2)}</div>`;
  const sections = showcase.map(set => `<section class="showcase-set"><h2>Set date: ${esc(new Date(`${set.date}T12:00:00Z`).toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}))}</h2><div class="cards">${showcaseCards(set)}</div></section>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>My Own Making — Your Kind of Problem.</title><link rel="stylesheet" href="/styles.css?v=showcase-2"><link rel="stylesheet" href="/nav.css"></head><body data-public-page="showcase"><header class="site-navigation">
      <a class="site-brand" href="/">My Own Making</a>
      <button class="site-menu-toggle" type="button" aria-controls="site-menu" aria-expanded="false" aria-label="Menu">☰</button>
      <nav aria-label="Site navigation"><ul id="site-menu" class="site-menu"></ul></nav>
    </header><main class="public-page"><header class="public-header"><p>My Own Making</p><p class="public-tagline">Your Kind of Change</p><h1>Your Kind of Problem.</h1><p>Real problem sets from the founder's own account, shown with his permission.</p></header><p class="permission-note">${publicFeedNotice}</p>${sections}</main><script src="/config.js"></script><script src="/vendor/clerk.js?v=iteration-1-5" defer></script><script src="/nav.js" defer></script></body></html>`;
}

export async function readPublicPortfolio(db, handle) {
  const profile = await db.query('SELECT user_id,handle,display_name,short_bio,long_bio,website_url,is_public FROM public_profiles WHERE handle=$1 AND is_public=true AND handle IS NOT NULL', [String(handle).toLowerCase()]);
  if (!profile.rowCount) return null;
  const row = profile.rows[0];
  const [answers, projects] = await Promise.all([
    db.query('SELECT question_code,answer_text,position FROM public_profile_answers WHERE user_id=$1 ORDER BY position', [row.user_id]),
    db.query("SELECT id,title,description,stage,website_url,video_url,video_kind,public_slug,portfolio_order,created_at,origin FROM projects WHERE user_id=$1 AND visibility='public' ORDER BY portfolio_order ASC NULLS LAST,(origin='external') DESC,created_at ASC", [row.user_id]),
  ]);
  const [profileLinks, profilePhoto] = await Promise.all([
    db.query("SELECT label,url FROM owner_links WHERE user_id=$1 AND owner_kind='profile' AND owner_id=$1 ORDER BY position", [row.user_id]),
    db.query("SELECT alt_text FROM owner_photos WHERE user_id=$1 AND owner_kind='profile' AND owner_id=$1", [row.user_id]),
  ]);
  const ids = projects.rows.map(project => project.id);
  const [tags, tools, links, photos] = await Promise.all([
    db.query('SELECT project_id,name FROM project_tags WHERE project_id=ANY($1) ORDER BY position', [ids]),
    db.query('SELECT pt.project_id,pt.name,ut.level FROM project_tools pt LEFT JOIN user_tools ut ON ut.user_id=$1 AND ut.name_key=pt.tool_key WHERE pt.project_id=ANY($2) ORDER BY pt.position', [row.user_id, ids]),
    db.query("SELECT owner_id,label,url FROM owner_links WHERE user_id=$1 AND owner_kind='project' AND owner_id=ANY($2) ORDER BY position", [row.user_id, ids]),
    db.query("SELECT owner_id,alt_text FROM owner_photos WHERE user_id=$1 AND owner_kind='project' AND owner_id=ANY($2)", [row.user_id, ids]),
  ]);
  const items = projects.rows.map(project => ({ ...project, tags: [], tools: [], links: [], photo: null }));
  const byId = new Map(items.map(project => [project.id, project]));
  for (const { project_id, name } of tags.rows) byId.get(project_id).tags.push(name);
  for (const { project_id, name, level } of tools.rows) byId.get(project_id).tools.push({ name, level });
  for (const { owner_id, label, url } of links.rows) byId.get(owner_id).links.push({ label, url });
  for (const { owner_id, alt_text } of photos.rows) byId.get(owner_id).photo = { alt_text };
  return { ...row, answers: answers.rows, projects: items, links: profileLinks.rows, photo: profilePhoto.rows[0] || null };
}

export async function readPublicProject(db, handle, slug) {
  const portfolio = await readPublicPortfolio(db, handle);
  if (!portfolio) return null;
  const project = portfolio.projects.find(item => item.public_slug === slug);
  return project ? { profile: portfolio, project } : null;
}

function youtubeId(value) {
  try {
    const u = new URL(value); const host = u.hostname.toLowerCase();
    if (host === 'youtu.be') return u.pathname.split('/').filter(Boolean)[0] || null;
    if (!['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)) return null;
    if (u.pathname === '/watch') return u.searchParams.get('v');
    const match = u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/); return match?.[1] || null;
  } catch { return null; }
}
function videoMarkup(project) {
  if (!project.video_url) return '';
  const id = project.video_kind === 'youtube' ? youtubeId(project.video_url) : null;
  if (id && /^[\w-]+$/.test(id)) return `<div class="video"><iframe src="https://www.youtube.com/embed/${esc(id)}" title="${esc(project.title)} video" loading="lazy" allowfullscreen></iframe></div>`;
  const url = href(project.video_url); return url ? `<p><a rel="nofollow noopener" href="${esc(url)}">Video</a></p>` : '';
}
function projectMarkup(project, handle, full = false) {
  const link = `/vision/@${encodeURIComponent(handle)}/${encodeURIComponent(project.public_slug)}`;
  const title = full ? `<h1>${esc(project.title)}</h1>` : `<h2><a href="${esc(link)}">${esc(project.title)}</a></h2>`;
  const description = full || project.description ? `<p>${esc(project.description)}</p>` : '';
  const website = href(project.website_url); const tags = project.tags.map(tag => `<a class="tag" href="?tag=${encodeURIComponent(tag)}">${esc(tag)}</a>`).join(' ');
  const tools = project.tools.map(tool => `${esc(tool.name)}${tool.level ? ` (${esc(levelWords[tool.level] || tool.level)})` : ''}`).join(', ');
  const extraLinks = (project.links || []).map(item => { const url=href(item.url); return url ? `<a rel="nofollow noopener" href="${esc(url)}">${esc(item.label)}</a>` : ''; }).join(' ');
  const photo = project.photo ? `<img src="/media/project/${encodeURIComponent(project.id)}" alt="${esc(project.photo.alt_text)}" style="max-width:100%;height:auto">` : '';
  return `<article>${title}${photo}<p>${esc(stageWords[project.stage] || project.stage)}</p>${description}${tools ? `<p>Tools: ${tools}</p>` : ''}${tags ? `<p>Tags: ${tags}</p>` : ''}${website ? `<p><a rel="nofollow noopener" href="${esc(website)}">Website</a></p>` : ''}${extraLinks ? `<p>${extraLinks}</p>` : ''}${videoMarkup(project)}</article>`;
}
function page(profile, title, content) {
  const name = profile.display_name || profile.handle;
  const description = [name, profile.short_bio].filter(Boolean).join(' — ');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><style>body{font:16px/1.6 system-ui,sans-serif;max-width:800px;margin:2rem auto;padding:0 1rem;color:#20251f}a{color:#245c48}article{border:1px solid #d7ddd5;border-radius:12px;padding:1rem;margin:1rem 0}.tag{display:inline-block;margin:.2rem .4rem .2rem 0}.video{aspect-ratio:16/9}.video iframe{width:100%;height:100%;border:0}footer{margin-top:3rem;color:#667}</style></head><body>${content}<footer>My Own Making</footer></body></html>`;
}
export function renderNotFound() { return notFound; }
export function renderPortfolio(profile, tag = '') {
  const name = profile.display_name || profile.handle; let projects = profile.projects;
  const profileLinks = (profile.links || []).map(item => {const url=href(item.url);return url?`<a rel="nofollow noopener" href="${esc(url)}">${esc(item.label)}</a>`:''}).join(' ');
  const profilePhoto = profile.photo ? `<img src="/media/profile/${encodeURIComponent(profile.user_id)}" alt="${esc(profile.photo.alt_text)}" style="max-width:100%;height:auto">` : '';
  const content = [`<header><h1>${esc(name)}</h1>${profilePhoto}${profile.short_bio ? `<p>${esc(profile.short_bio)}</p>` : ''}${href(profile.website_url) ? `<p><a href="${esc(href(profile.website_url))}">Website</a></p>` : ''}${profileLinks ? `<p>${profileLinks}</p>` : ''}${profile.long_bio ? `<p>${esc(profile.long_bio)}</p>` : ''}</header>`];
  const answers = profile.answers.filter(a => a.answer_text.trim() && questionBank[a.question_code]);
  if (answers.length) content.push(`<section><h2>A little more</h2>${answers.map(a => `<p><strong>${esc(questionBank[a.question_code])}</strong><br>${esc(a.answer_text)}</p>`).join('')}</section>`);
  if (tag) { projects = projects.filter(p => p.tags.includes(tag)); content.push(`<p>Showing projects tagged “${esc(tag)}”. <a href="/vision/@${encodeURIComponent(profile.handle)}">Clear filter</a></p>`); }
  content.push(`<section><h2>Projects</h2>${projects.map(p => projectMarkup(p, profile.handle)).join('')||'<p>No public projects yet.</p>'}</section>`);
  return page(profile, `${name} — My Own Making`, content.join(''));
}
export function renderPublicProject(profile, project) { return page(profile, `${project.title} — ${profile.display_name || profile.handle}`, projectMarkup(project, profile.handle, true)); }
