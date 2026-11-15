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
const esc = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const href = (value) => { try { const u = new URL(value); return ['http:', 'https:'].includes(u.protocol) ? u.href : null; } catch { return null; } };
const notFound = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Your Kind of Change</title></head><body><p>This page is not here. — Your Kind of Change</p></body></html>';

export async function readPublicPortfolio(db, handle) {
  const profile = await db.query('SELECT user_id,handle,display_name,short_bio,long_bio,website_url,is_public FROM public_profiles WHERE handle=$1 AND is_public=true AND handle IS NOT NULL', [String(handle).toLowerCase()]);
  if (!profile.rowCount) return null;
  const row = profile.rows[0];
  const [answers, projects] = await Promise.all([
    db.query('SELECT question_code,answer_text,position FROM public_profile_answers WHERE user_id=$1 ORDER BY position', [row.user_id]),
    db.query("SELECT id,title,description,stage,website_url,video_url,video_kind,public_slug,portfolio_order,created_at FROM projects WHERE user_id=$1 AND visibility='public' ORDER BY portfolio_order ASC NULLS LAST,created_at ASC", [row.user_id]),
  ]);
  const [profileLinks, profilePhoto] = await Promise.all([
    db.query("SELECT label,url FROM owner_links WHERE user_id=$1 AND owner_kind='profile' AND owner_id=$1 ORDER BY position", [row.user_id]),
    db.query("SELECT alt_text FROM owner_photos WHERE user_id=$1 AND owner_kind='profile' AND owner_id=$1", [row.user_id]),
  ]);
  const items = [];
  for (const project of projects.rows) {
    const [tags, tools] = await Promise.all([
      db.query('SELECT name FROM project_tags WHERE project_id=$1 ORDER BY position', [project.id]),
      db.query('SELECT pt.name,ut.level FROM project_tools pt LEFT JOIN user_tools ut ON ut.user_id=$1 AND ut.name_key=pt.tool_key WHERE pt.project_id=$2 ORDER BY pt.position', [row.user_id, project.id]),
    ]);
    const [links, photo] = await Promise.all([
      db.query("SELECT label,url FROM owner_links WHERE user_id=$1 AND owner_kind='project' AND owner_id=$2 ORDER BY position", [row.user_id,project.id]),
      db.query("SELECT alt_text FROM owner_photos WHERE user_id=$1 AND owner_kind='project' AND owner_id=$2", [row.user_id,project.id]),
    ]);
    items.push({ ...project, tags: tags.rows.map(x => x.name), tools: tools.rows, links: links.rows, photo: photo.rows[0] || null });
  }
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
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><style>body{font:16px/1.6 system-ui,sans-serif;max-width:800px;margin:2rem auto;padding:0 1rem;color:#20251f}a{color:#245c48}article{border:1px solid #d7ddd5;border-radius:12px;padding:1rem;margin:1rem 0}.tag{display:inline-block;margin:.2rem .4rem .2rem 0}.video{aspect-ratio:16/9}.video iframe{width:100%;height:100%;border:0}footer{margin-top:3rem;color:#667}</style></head><body>${content}<footer>Your Kind of Change</footer></body></html>`;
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
  return page(profile, `${name} — Your Kind of Change`, content.join(''));
}
export function renderPublicProject(profile, project) { return page(profile, `${project.title} — ${profile.display_name || profile.handle}`, projectMarkup(project, profile.handle, true)); }
