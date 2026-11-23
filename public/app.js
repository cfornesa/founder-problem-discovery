const $ = (selector) => document.querySelector(selector);
const profileTemplate = `Short summary:\n[Write a few lines]\n\nSkills:\n[One fact per line]\n\nWork history:\n[One role or fact per line]\n\nEducation:\n[One fact per line]\n\nTraits:\n[One trait per line]\n\nInterests:\n[One interest per line]\n\nProjects:\n[One project per line]\n\nLimits:\n[One limit per line]\n\nPlaces:\n[Country, region, or city]\n\nTools:\n[One tool per line, with level: want to learn, understands, or expert]\n\nPurposes:\n[Career or income, learning or study, fun, and/or community]\n\nLeave out passwords and private facts about other people.`;
const elements = {
  publicHome: $('#public-home'), appHeader: $('#app-header'),
  signIn: $('#sign-in-view'), app: $('#app-view'), profileStart: $('#profile-start'), profileEdit: $('#profile-edit'),
  week: $('#week-view'), source: $('#profile-source'), draft: $('#make-draft'), notice: $('#notice'), cards: $('#cards'),
  profileView: $('#profile-loop-view'), profileCurrent: $('#profile-current'), profileTools: $('#profile-tools'), profileProposals: $('#profile-proposals'), profileHistory: $('#profile-history'), profileFollowup: $('#profile-followup'), profileVersion: $('#profile-version'), profileShareOffer: $('#profile-share-offer'),
  report: $('#run-report'), run: $('#run-week'), settings: $('#run-settings'), settingsView: $('#settings-view'),
  graphWeight: $('#graph-weight'), graphWeightState: $('#graph-weight-state'), cadence: $('#cadence-days'), share: $('#profile-share'),
  shareLabel: $('#profile-share-label'), runsUsed: $('#runs-used'), nextRun: $('#next-run-date'), saveSettings: $('#save-settings'),
  settingsSaved: $('#settings-saved'), setSelect: $('#set-select'), olderNotice: $('#older-set-notice'), setActions: $('#set-actions'),
  shareOffer: $('#share-offer'), shareOfferText: $('#share-offer-text'), shareOfferValue: $('#share-offer-value'), shareOfferActions: $('#share-offer-actions'),
  ideas: $('#ideas-view'), ideaClusters: $('#idea-clusters'), ideasList: $('#ideas-list'), ideasEmpty: $('#ideas-empty'), ideaSearch: $('#idea-search'), ideaTagOptions: $('#idea-tag-options'), ideaTagSummary: $('#idea-tag-summary'),
  clearIdeaFilter: $('#clear-idea-filter'), ideaFilterLine: $('#idea-filter-line'), ideaFilterName: $('#idea-filter-name'),
  backlog: $('#backlog-view'), backlogList: $('#backlog-list'), gauge: $('#gauge-view'), gaugeIntents: $('#gauge-intents'), gaugeTags: $('#gauge-tags'), navigation: $('#main-navigation'),
  graph: $('#graph-view'), graphList: $('#graph-list'), graphSearch: $('#graph-search'), graphTags: $('#graph-tags'), graphStatus: $('#graph-status'), graphEmpty: $('#graph-empty'), problemPage: $('#problem-page-view'),
  projects: $('#projects-view'), projectsOffer: $('#projects-offer'),
};
let appearancePreference = 'system';
const deviceTheme = window.matchMedia('(prefers-color-scheme: dark)');
function applyAppearance(value) {
  appearancePreference = ['day', 'night', 'system'].includes(value) ? value : 'system';
  const night = appearancePreference === 'night' || (appearancePreference === 'system' && deviceTheme.matches);
  document.documentElement.dataset.theme = night ? 'night' : 'day';
  const header = $('#appearance-header');
  if (header) header.value = appearancePreference;
  document.querySelectorAll('input[name="appearance"]').forEach((input) => { input.checked = input.value === appearancePreference; });
}
deviceTheme.addEventListener('change', () => { if (appearancePreference === 'system') applyAppearance('system'); });
let clerk;
let savedProfile = null;
let latestWeek = null;
let loadedUserId = null;
let projectsOfferSeen = false;
let profileSavedThisSession = false;
let savedPublicProfile = null;
let portfolioOrderMode = false;
let portfolioDraftIds = [];
let currentWeekReadOnly = false;
let triageActive = false;
let triageDeferredIds = new Set();
let weekList = [];
let ideasData = [];
let ideaClusters = [];
let ideaTags = new Set();
let ideaSort = { kept: 'rating', other: 'rating' };
let ideaIntentFilter = '';
let queueItems = null;
let graphData = null;
let problemReturnView = 'week';
let currentProblemId = null;
let problemHistory = [];
const notMeReasons = [
  ['too_big', 'Too big'], ['no_energy', 'No energy'], ['wrong_market', 'Wrong market'],
  ['wrong_skill', 'Wrong skill'], ['bad_timing', 'Bad timing'],
];
const optionIntents = ['career', 'learning', 'fun', 'community'];
const optionIntentLabels = { career: 'Career or income', learning: 'Learning or study', fun: 'Fun', community: 'Community' };

function showNotice(message = '') {
  elements.notice.textContent = message;
  elements.notice.hidden = !message;
}

function showLastAttemptNotice(notice, lastAttempt) {
  if (!lastAttempt) return;
  const dropCounts = lastAttempt.dropCounts || {};
  const drops = Object.entries(dropCounts).filter(([reason, count]) => count > 0 && !['g1', 'g4'].includes(reason)).map(([reason, count]) => `${reason} ${count}`);
  notice.append(document.createElement('br'), document.createTextNode(`Last attempt: ${lastAttempt.candidates} candidates, ${lastAttempt.valid} valid.${drops.length ? ` ${drops.join(', ')}` : ''}${dropCounts.g1 || dropCounts.g4 ? ' g1 repeats bad_problem_shape; g4 repeats bad_first_move.' : ''}`));
}

function setPageHeading(text) { document.querySelector('.page-header h1').textContent = text; }

function showView(name) {
  for (const [key, element] of Object.entries({ week: elements.week, ideas: elements.ideas, graph: elements.graph, problem: elements.problemPage, backlog: elements.backlog, gauge: elements.gauge, settings: elements.settingsView, profile: elements.profileView, projects: elements.projects })) element.hidden = key !== name;
  const headings = { week: 'Your problem sets', ideas: 'All Ideas', graph: 'Graph', problem: 'Problem details', backlog: 'Backlog', gauge: 'Interest Gauge', settings: 'Run settings', profile: 'Profile', projects: 'My Projects' };
  setPageHeading(headings[name] || headings.week);
}

let projectsCache=[];
const projectFilters={tag:'',stage:'',tool:''};
let profileForEdit = null;
const projectStageLabels={ideation:'Ideation',prototype:'Prototype',production:'Production',paused:'Paused',completed:'Completed'};
function filterProjects(items,filters){return items.filter(x=>(!filters.tag||x.tags.includes(filters.tag))&&(!filters.stage||x.stage===filters.stage)&&(!filters.tool||x.tools.some(t=>t.name===filters.tool)));}
function shouldShowProjectsOffer(savedThisSession,seen){return Boolean(savedThisSession&&!seen);}
async function openProjects(){try{const data=await request('/api/projects');projectsCache=data.projects||[];renderProjects(data.profileProjectLines||[]);showView('projects');}catch(error){showNotice(error.message);}}
function renderProjects(profileLines=[]){const root=elements.projects;root.replaceChildren();appendText(root,'h2','My Projects');const add=button('Add a project',()=>renderProjectForm());root.append(add);root.append(button(portfolioOrderMode?'Leave portfolio order':'Portfolio order',()=>{portfolioOrderMode=!portfolioOrderMode;portfolioDraftIds=projectsCache.filter(p=>p.visibility==='public').slice().sort((a,b)=>(a.portfolioOrder??Infinity)-(b.portfolioOrder??Infinity)||new Date(a.createdAt)-new Date(b.createdAt)).map(p=>p.id);renderProjects(profileLines);},'button button-quiet'));
  if(portfolioOrderMode){const publicProjects=portfolioDraftIds.map(id=>projectsCache.find(p=>p.id===id)).filter(Boolean);appendText(root,'p','Arrange the public projects on your page. Changes take effect when you save.','quiet');for(let i=0;i<publicProjects.length;i++){const p=publicProjects[i],row=document.createElement('article');row.className='panel';appendText(row,'h3',p.title);row.append(button('Move up',()=>{if(i>0){[portfolioDraftIds[i-1],portfolioDraftIds[i]]=[portfolioDraftIds[i],portfolioDraftIds[i-1]];renderProjects(profileLines);}},'button button-quiet'),button('Move down',()=>{if(i<publicProjects.length-1){[portfolioDraftIds[i+1],portfolioDraftIds[i]]=[portfolioDraftIds[i],portfolioDraftIds[i+1]];renderProjects(profileLines);}},'button button-quiet'));root.append(row);}root.append(button('Save order',async()=>{try{await request('/api/projects/order',{method:'PUT',body:JSON.stringify({ids:portfolioDraftIds})});portfolioOrderMode=false;await openProjects();showNotice('Portfolio order saved.');}catch(error){showNotice(error.message);}}));return;}
  if(!projectsCache.length){appendText(root,'p','No projects yet. Add a past project, or start one from an idea you kept.','quiet');if(profileLines.length){appendText(root,'h3','From your profile');for(const line of profileLines){const row=document.createElement('p');appendText(row,'span',line);row.append(document.createTextNode(' '));row.append(button('Add as a project',()=>renderProjectForm({title:line}),'button button-quiet'));root.append(row);}}return;}
  const filters=document.createElement('div');filters.className='project-filters';const select=(label,key,values)=>{const wrap=document.createElement('label');wrap.textContent=label+' ';const s=document.createElement('select');s.dataset.projectFilter=key;for(const v of ['All',...values]){const o=document.createElement('option');o.value=v==='All'?'':v;o.textContent=v==='All'?'All':v;s.append(o);}s.value=projectFilters[key];s.addEventListener('change',()=>{projectFilters[key]=s.value;renderProjects(profileLines);});wrap.append(s);filters.append(wrap);return s;};
  select('Tag','tag',[...new Set(projectsCache.flatMap(x=>x.tags))].sort());select('Stage','stage',[...new Set(projectsCache.map(x=>x.stage))].sort());select('Tool','tool',[...new Set(projectsCache.flatMap(x=>x.tools.map(t=>t.name)))].sort());root.append(filters);
  for(const p of filterProjects(projectsCache,projectFilters)){const row=document.createElement('article');row.className='panel';const h=document.createElement('h3');h.append(button(p.title,()=>openProject(p.id),'button button-quiet'));row.append(h);appendText(row,'p',`${p.origin==='external'?'Added by you':'From an idea here'} · ${projectStageLabels[p.stage]} · ${p.visibility}`);appendText(row,'p',`Tools: ${p.tools.map(t=>t.name).join(', ')||'None'}`);const tags=document.createElement('p');tags.append(document.createTextNode('Tags: '));for(const name of p.tags){const b=button(name,()=>{projectFilters.tag=name;renderProjects(profileLines);},'button button-quiet');tags.append(b,document.createTextNode(' '));}row.append(tags,button('Edit',()=>renderProjectForm(p),'button button-quiet'));root.append(row);}}
function button(label,fn,cls='button'){const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.addEventListener('click',fn);return b;}
function visibleProjectInsights(insights){return (insights||[]).filter(item=>item.state!=='rejected');}
async function openProject(id){try{const {project}=await request(`/api/projects/${encodeURIComponent(id)}`);const root=elements.projects;root.replaceChildren();root.append(button('Back to My Projects',openProjects,'button button-quiet'));appendText(root,'h2',project.title);appendText(root,'p',project.origin==='external'?'Added by you':'From an idea here');appendText(root,'p',projectStageLabels[project.stage]);appendText(root,'p',project.description||'No description.');if(project.context)appendText(root,'p',`Private context: ${project.context}`);if(project.partnerNote)appendText(root,'p',`Private note: ${project.partnerNote}`);if(project.websiteUrl)appendLink(root,'Website',project.websiteUrl);if(project.videoUrl){if(project.videoKind==='youtube'){const frame=document.createElement('iframe');const u=new URL(project.videoUrl);const id=u.hostname.includes('youtu.be')?u.pathname.slice(1):u.searchParams.get('v');if(id){frame.src=`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`;frame.title='YouTube video';frame.allowFullscreen=true;root.append(frame);}}else appendLink(root,'Video',project.videoUrl);}appendText(root,'p',`Tools: ${project.tools.map(t=>`${t.name} (${t.level||'new'})`).join(', ')||'None'}`);appendText(root,'p',`Tags: ${project.tags.join(', ')||'None'}`);appendText(root,'p',`Visibility: ${project.visibility}`);root.append(button('Edit',()=>renderProjectForm(project),'button button-quiet'));
  const pool=await request(`/api/projects/${encodeURIComponent(id)}/insights`);appendText(root,'p',`${pool.used} of ${pool.limit} reviews used this month.`,'quiet');root.append(button('Improve this project',async()=>{try{const result=await request(`/api/projects/${encodeURIComponent(id)}/improve`,{method:'POST',body:'{}'});showNotice(`${result.message} ${result.counts.invalidKind} invalid kinds, ${result.counts.invalidCitation} unmatched citations, ${result.counts.beyondFive} beyond five dropped.`);openProject(id);}catch(error){showNotice(error.message);}},'button button-quiet'));
  const reviewData=await request(`/api/projects/${encodeURIComponent(id)}/website-reviews`);if(project.websiteUrl){root.append(button('Review my site',async()=>{try{const result=await request(`/api/projects/${encodeURIComponent(id)}/website-review`,{method:'POST',body:'{}'});showNotice(result.outcome==='no_read'?'No pages could be read. No AI call was made.':`Review ${result.outcome}. ${result.counts.invalidKind} invalid kinds, ${result.counts.invalidCitation} unmatched citations, ${result.counts.beyondFive} beyond five dropped.`);openProject(id);}catch(error){showNotice(error.message);}},'button button-quiet'));}else appendText(root,'p','Add a website address to review your site.','quiet');
  appendText(root,'h3','Website reviews');const snapshots=(reviewData.reviews||[]).filter(review=>!review.dismissed);if(!snapshots.length)appendText(root,'p','No website reviews yet.','quiet');for(const review of snapshots){const card=document.createElement('article');card.className='panel';const date=String(review.read_date).slice(0,10);appendText(card,'h4',`Review · ${date}`);appendText(card,'p',`Outcome: ${review.outcome}. Pages read: ${(review.pages||[]).join(', ')||'None'}.`,'quiet');for(const item of review.fetch_outcomes||[])appendText(card,'p',`${item.address}: ${item.outcome}`,'quiet');for(const finding of review.findings||[]){appendText(card,'h5',`${finding.kind}: ${finding.text}`);const citation=finding.citation||{};appendText(card,'p',citation.statedFact?`Stated fact: ${citation.statedFact}`:`Cites ${citation.url} · ${citation.readDate}: “${citation.quote}”`,'quiet');}card.append(button('Dismiss review',async()=>{try{await request(`/api/projects/${encodeURIComponent(id)}/website-reviews/${encodeURIComponent(review.id)}`,{method:'DELETE'});openProject(id);}catch(error){showNotice(error.message);}},'button button-quiet'));root.append(card);}
  appendText(root,'h3','Project insights');const visibleInsights=visibleProjectInsights(pool.insights);if(!visibleInsights.length)appendText(root,'p','No reviews yet.','quiet');for(const item of visibleInsights){const card=document.createElement('article');card.className='panel';appendText(card,'h4',`${item.kind}: ${item.text}`);appendText(card,'p',`Cites: ${item.citations.join('; ')}`,'quiet');if(item.state==='proposed'){const editedText=document.createElement('textarea');editedText.value=item.text;editedText.setAttribute('aria-label','Edit this insight');card.append(editedText);if(item.proposedChange){const value=Array.isArray(item.proposedChange.value)?item.proposedChange.value.join(', '):item.proposedChange.value;const editedValue=document.createElement('textarea');editedValue.value=value;editedValue.setAttribute('aria-label',`Edit proposed ${item.proposedChange.field}`);appendText(card,'p',`Proposed ${item.proposedChange.field}:`);card.append(editedValue);card.append(button('Accept',async()=>{try{const nextValue=item.proposedChange.field==='tags'?editedValue.value.split(',').map(x=>x.trim()).filter(Boolean):editedValue.value;await request(`/api/projects/${encodeURIComponent(id)}/insights/${encodeURIComponent(item.id)}/decision`,{method:'POST',body:JSON.stringify({decision:'accept',text:editedText.value,value:nextValue})});openProject(id);}catch(e){showNotice(e.message);}},'button button-quiet'));}else card.append(button('Keep as a note',async()=>{await request(`/api/projects/${encodeURIComponent(id)}/insights/${encodeURIComponent(item.id)}/decision`,{method:'POST',body:JSON.stringify({decision:'accept',text:editedText.value})});openProject(id);},'button button-quiet'));card.append(button('Reject',async()=>{await request(`/api/projects/${encodeURIComponent(id)}/insights/${encodeURIComponent(item.id)}/decision`,{method:'POST',body:JSON.stringify({decision:'reject'})});openProject(id);},'button button-quiet'));}else if(item.state==='adopted')card.append(button('Remove note',async()=>{await request(`/api/projects/${encodeURIComponent(id)}/insights/${encodeURIComponent(item.id)}`,{method:'DELETE'});openProject(id);},'button button-quiet'));root.append(card);}
  if(['ideation','prototype'].includes(project.stage))root.append(button('Mark as developed',()=>{const select=document.createElement('select');for(const s of ['ideation','prototype','production','paused','completed']){const o=document.createElement('option');o.value=s;o.textContent=projectStageLabels[s];if(s==='production')o.selected=true;select.append(o);}root.append(select,button('Save stage',async()=>{project.stage=select.value;await request(`/api/projects/${encodeURIComponent(id)}`,{method:'PUT',body:JSON.stringify(project)});openProject(id);}),button('Cancel',()=>openProject(id),'button button-quiet'));},'button button-quiet'));renderOwnerAssets(root,'project',id);showView('projects');}catch(error){showNotice(error.message);}}
async function startOrOpenProject(optionId,projectId){if(projectId)return openProject(projectId);try{const result=await request('/api/projects/from-option',{method:'POST',body:JSON.stringify({optionId})});await openProject(result.project.id);}catch(error){showNotice(error.message);}}
async function renderOwnerAssets(root,kind,id){
  const section=document.createElement('section');section.className='panel';appendText(section,'h3','Links and photo');
  const linkForm=document.createElement('form');const label=document.createElement('input');label.maxLength=30;label.placeholder='Label (up to 30 characters)';const url=document.createElement('input');url.type='url';url.placeholder='https://';const add=button('Add link',()=>{});add.type='submit';linkForm.append(label,url,add);section.append(linkForm);
  const list=document.createElement('div');section.append(list);async function refresh(){const data=await request(`/api/owner-links/${kind}/${encodeURIComponent(id)}`);list.replaceChildren();appendText(list,'p',`${data.legacyCount} existing links count toward the limit of five.`,'quiet');for(const link of data.links){const row=document.createElement('p');appendLink(row,link.label,link.url);row.append(' ');row.append(button('Remove',async()=>{await request(`/api/owner-links/${encodeURIComponent(link.id)}`,{method:'DELETE'});refresh();},'button button-quiet'));list.append(row);}const photo=document.createElement('img');photo.src=`/media/${kind}/${encodeURIComponent(id)}?v=${Date.now()}`;photo.alt='';photo.style.maxWidth='240px';try{const detail=await request(`/api/owner-photos/${kind}/${encodeURIComponent(id)}`);photo.alt=detail.photo?.alt_text||'';}catch{}photo.onerror=()=>photo.remove();list.append(photo);list.append(button('Remove photo',async()=>{await request(`/api/owner-photos/${kind}/${encodeURIComponent(id)}`,{method:'DELETE'});photo.remove();},'button button-quiet'));}
  linkForm.addEventListener('submit',async e=>{e.preventDefault();try{await request(`/api/owner-links/${kind}/${encodeURIComponent(id)}`,{method:'POST',body:JSON.stringify({label:label.value,url:url.value})});label.value='';url.value='';await refresh();}catch(err){showNotice(err.message);}});
  const photoForm=document.createElement('form');const file=document.createElement('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';const alt=document.createElement('input');alt.placeholder='Photo alt text';alt.maxLength=500;const upload=button('Save photo',()=>{});upload.type='submit';photoForm.append(file,alt,upload);section.append(photoForm);photoForm.addEventListener('submit',async e=>{e.preventDefault();const f=file.files[0];if(!f)return showNotice('Choose a photo first.');const bytes=new Uint8Array(await f.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));try{await request(`/api/owner-photos/${kind}/${encodeURIComponent(id)}`,{method:'POST',body:JSON.stringify({data:btoa(binary),altText:alt.value})});await refresh();}catch(err){showNotice(err.message);}});
  root.append(section);try{await refresh();}catch(error){showNotice(error.message);}
}

function renderProjectForm(project={}){const root=elements.projects;root.replaceChildren();appendText(root,'h2',project.id?'Edit project':'Add a project');const form=document.createElement('form');const field=(label,name,type='text',value='')=>{const l=document.createElement('label');l.textContent=label;let i;if(type==='textarea'){i=document.createElement('textarea');i.value=value||'';}else{i=document.createElement('input');i.type=type;i.value=value||'';}i.name=name;l.append(i);form.append(l);return i;};const selectField=(label,name,values,current)=>{const l=document.createElement('label');l.textContent=label+' ';const s=document.createElement('select');s.name=name;for(const [v,t] of values){const o=document.createElement('option');o.value=v;o.textContent=t;s.append(o);}s.value=current;l.append(s);form.append(l);return s;};const title=field('Title','title','text',project.title),desc=field('Description','description','textarea',project.description);desc.maxLength=1000;const context=field('Project context (private)','context','textarea',project.context||'');context.maxLength=5000;appendText(form,'p',`${context.value.length}/5000 characters. This field is private.`,'quiet');context.addEventListener('input',()=>{context.nextElementSibling.textContent=`${context.value.length}/5000 characters. This field is private.`;});const count=appendText(form,'p',`${desc.value.length}/1000`,'quiet');desc.addEventListener('input',()=>count.textContent=`${desc.value.length}/1000`);const partnerNote=field('Private note for who already helps or who you will approach','partnerNote','textarea',project.partnerNote);partnerNote.maxLength=1000;const partnerCount=appendText(form,'p',`${partnerNote.value.length}/1000 characters. This note is private.`,'quiet');partnerNote.addEventListener('input',()=>partnerCount.textContent=`${partnerNote.value.length}/1000 characters. This note is private.`);const stage=selectField('Stage','stage',['ideation','prototype','production','paused','completed'].map(s=>[s,projectStageLabels[s]]),project.stage||'ideation');field('Website','websiteUrl','url',project.websiteUrl);field('Video (YouTube first, or any other video link)','videoUrl','url',project.videoUrl);const tags=field('Tags (comma-separated)','tags','text',(project.tags||[]).join(', '));appendText(form,'p','Up to eight tags. Empty tags are dropped and repeated tags count once.','quiet');const toolList=document.createElement('div');toolList.className='project-tool-list';form.append(toolList);let toolEntries=(project.tools||[]).map(t=>({...t}));const toolInput=field('Add a tool','toolInput');const addTool=button('Add tool',async()=>{const name=toolInput.value.trim();if(!name)return;try{const knownData=await request('/api/tools');const known=(knownData.tools||[]).find(t=>t.name.toLowerCase()===name.toLowerCase());toolEntries.push({name:known?.name||name,level:known?.level||null});toolInput.value='';drawTools(knownData.tools||[]);}catch(error){showNotice(error.message);}});addTool.addEventListener('click',()=>{});form.append(addTool);function drawTools(known=[]){toolList.replaceChildren();for(let i=0;i<toolEntries.length;i++){const t=toolEntries[i],row=document.createElement('div');row.className='button-row';appendText(row,'span',`${t.name}${t.level?` · ${t.level.replaceAll('_',' ')}`:' · pick a level'}`);if(!t.level){const sel=document.createElement('select');sel.setAttribute('aria-label',`Level for ${t.name}`);for(const [v,label] of [['','Choose a level'],['want_to_learn','Want to learn'],['understands','Understands'],['expert','Expert']]){const o=document.createElement('option');o.value=v;o.textContent=label;sel.append(o);}sel.addEventListener('change',()=>t.level=sel.value||null);row.append(sel);}row.append(button('Remove',()=>{toolEntries.splice(i,1);drawTools(known);},'button button-quiet'));toolList.append(row);}}request('/api/tools').then(d=>{const known=d.tools||[];toolEntries=toolEntries.map(t=>{const k=known.find(x=>x.name.toLowerCase()===t.name.toLowerCase());return k?{name:k.name,level:k.level}:t;});drawTools(known);}).catch(()=>drawTools());const visibility=selectField('Visibility','visibility',[['private','Private'],['public','Public']],project.visibility||'private');appendText(form,'p','Public projects show on your public page when it is on.','quiet');const save=button('Save project',()=>{});save.type='submit';form.append(save);form.addEventListener('submit',async e=>{e.preventDefault();if(!title.value.trim()){showNotice('A project needs a title.');return;}const toolRows=toolEntries;try{const payload={title:title.value,description:desc.value,context:context.value,partnerNote:partnerNote.value,stage:stage.value,websiteUrl:form.elements.websiteUrl.value,videoUrl:form.elements.videoUrl.value,tags:tags.value.split(','),tools:toolRows,visibility:visibility.value};const result=await request(project.id?`/api/projects/${encodeURIComponent(project.id)}`:'/api/projects',{method:project.id?'PUT':'POST',body:JSON.stringify(payload)});await openProjects();if(result.project)openProject(result.project.id);}catch(error){showNotice(error.message);}});if(project.id){let confirm=false;const remove=button('Remove this project',async()=>{if(!confirm){confirm=true;const line=document.createElement('p');line.textContent=`Remove “${project.title}”? This cannot be undone.`;line.dataset.projectDeleteConfirm='true';form.insertBefore(line,remove);return;}try{remove.disabled=true;await request(`/api/projects/${encodeURIComponent(project.id)}`,{method:'DELETE'});await openProjects();showNotice('Project removed.');}catch(error){remove.disabled=false;showNotice(error.message);}},'button button-quiet');form.append(remove);}form.append(button('Cancel',openProjects,'button button-quiet'));root.append(form);showView('projects');}

function appendLink(parent, text, href, className = '') {
  const link = document.createElement('a'); link.textContent = text; link.href = href;
  if (className) link.className = className;
  parent.append(link); return link;
}

function appendSourceLink(parent, source) {
  let url;
  try { const parsed = new URL(source.url); if (['http:', 'https:'].includes(parsed.protocol)) url = parsed.href; } catch { /* Show invalid source URLs as text. */ }
  if (url) appendLink(parent, source.title, url);
  else appendText(parent, 'span', source.title);
}

function graphTagOptions() {
  const tags = [...new Set((graphData?.problems || []).flatMap((problem) => problem.tags))].sort((a, b) => a.localeCompare(b));
  elements.graphTags.replaceChildren();
  for (const tag of tags) { const option = document.createElement('option'); option.value = tag; option.textContent = titleCaseTag(tag); elements.graphTags.append(option); }
}

function renderGraph() {
  if (!graphData) return;
  elements.graphList.replaceChildren();
  const search = elements.graphSearch.value.trim().toLowerCase();
  const tags = [...elements.graphTags.selectedOptions].map((option) => option.value.toLowerCase());
  const status = elements.graphStatus.value;
  const all = graphData.problems || [];
  const rows = all.filter((problem) => (!search || `${problem.title} ${problem.statement}`.toLowerCase().includes(search))
    && (!tags.length || tags.every((tag) => problem.tags.some((value) => value.toLowerCase() === tag)))
    && (status === 'all' || (status === 'decided') === Boolean(problem.decision)));
  elements.graphEmpty.hidden = rows.length > 0;
  elements.graphEmpty.replaceChildren();
  if (all.length) elements.graphEmpty.textContent = 'No problems match these filters.';
  else { elements.graphEmpty.append(document.createTextNode('No problems yet. ')); appendLink(elements.graphEmpty, 'Open Sets', '#sets').addEventListener('click', (event) => { event.preventDefault(); showView('week'); }); elements.graphEmpty.append(document.createTextNode(' to make your first set.')); }
  for (const problem of rows) {
    const details = document.createElement('details'); details.className = 'graph-row';
    const summary = document.createElement('summary'); summary.className = 'graph-title-button'; summary.textContent = problem.title;
    summary.setAttribute('role', 'button'); summary.setAttribute('aria-expanded', 'false');
    details.append(summary);
    details.addEventListener('toggle', () => summary.setAttribute('aria-expanded', String(details.open)));
    const body = document.createElement('div'); body.className = 'graph-row-body';
    const pageTitle = document.createElement('h3'); appendLink(pageTitle, problem.title, `#problem/${encodeURIComponent(problem.id)}`).addEventListener('click', (event) => { event.preventDefault(); openProblem(problem.id, 'graph'); }); body.append(pageTitle);
    appendText(body, 'p', problem.statement);
    appendText(body, 'h3', 'Options');
    const optionList = document.createElement('ul');
    for (const option of problem.options) {
      const line = document.createElement('li');
      appendText(line, 'span', `${option.text} · ${option.role || 'Own option'}${option.intent ? ` · ${optionIntentLabels[option.intent] || option.intent}` : ''}${option.mechanismTag || option.audienceTag ? ` · ${[option.mechanismTag, option.audienceTag].filter(Boolean).join(' · ')}` : ''}${option.status ? ` · ${option.status}` : ''}`);
      optionList.append(line);
    }
    body.append(optionList);
    appendText(body, 'p', `Tags: ${problem.tags.join(', ') || 'None'}`);
    appendText(body, 'h3', 'Sources');
    const sourceList = document.createElement('ul');
    for (const source of problem.sources) { const line = document.createElement('li'); appendSourceLink(line, source); if (source.isLead) appendText(line, 'span', ' · Lead source'); sourceList.append(line); }
    body.append(sourceList);
    if (problem.decision) { appendText(body, 'h3', 'Decision'); appendText(body, 'p', `${problem.decision.kind} · ${problem.decision.date}`); for (const chip of problem.decision.chips) appendText(body, 'p', `${chip.kind}: ${chip.value}${chip.freeText ? ` · ${chip.freeText}` : ''}`); }
    if (problem.editHistory.length) { appendText(body, 'h3', 'Edit history'); for (const edit of problem.editHistory) appendText(body, 'p', `${edit.beforeText} → ${edit.afterText}`); }
    appendText(body, 'h3', 'Links');
    const linkList = document.createElement('ul');
    for (const link of problem.links) {
      const line = document.createElement('li');
      if (link.kind === 'shared-tag') { appendText(line, 'span', `Shares the tag ${link.tag} with kept ideas: `); link.ideas.forEach((idea, index) => { if (index) line.append(document.createTextNode(', ')); appendLink(line, idea.problemTitle, `#problem/${encodeURIComponent(idea.problemId)}`).addEventListener('click', (event) => { event.preventDefault(); openProblem(idea.problemId, 'graph'); }); }); }
      else if (link.kind === 'pick') appendText(line, 'span', `Picked over ${link.count} other options.`);
      else if (link.kind === 'passed-over') appendText(line, 'span', 'Passed over for a kept idea on this problem.');
      else if (link.kind === 'signal') { appendText(line, 'span', `Profile line (${link.profilePart}): ${link.text} · `); appendLink(line, 'Open Profile', '#profile').addEventListener('click', (event) => { event.preventDefault(); openProfile().catch((error) => showNotice(error.message)); }); }
      linkList.append(line);
    }
    if (!problem.links.length) appendText(linkList, 'li', 'No stored links.');
    body.append(linkList);
    const full = document.createElement('p'); appendLink(full, 'Open full page', `#problem/${encodeURIComponent(problem.id)}`).addEventListener('click', (event) => { event.preventDefault(); openProblem(problem.id, 'graph'); }); body.append(full);
    details.append(body); elements.graphList.append(details);
  }
}

async function openGraph() {
  graphData = await request('/api/graph'); graphTagOptions(); renderGraph(); showView('graph');
}

async function backFromProblem() {
  if (problemHistory.length) {
    const priorId = problemHistory.pop();
    try { const prior = await request(`/api/graph/problem/${encodeURIComponent(priorId)}`); renderProblem(prior.problem, null); }
    catch (error) { showNotice(error.message); }
  } else { currentProblemId = null; showView(problemReturnView); }
}

function renderProblem(problem, fromOptionId) {
  const root = elements.problemPage; root.replaceChildren();
  const back = document.createElement('button'); back.type = 'button'; back.className = 'button button-quiet'; back.textContent = 'Back'; back.addEventListener('click', backFromProblem); root.append(back);
  currentProblemId = problem.id;
  appendText(root, 'h2', problem.title);
  appendText(root, 'p', `Set of ${String(problem.weekStart).slice(0, 10)} · ${problem.decision ? 'Decided' : 'No decision yet'}`, 'quiet');
  appendText(root, 'p', problem.statement);
  if (problem.gateFacts?.length) appendText(root, 'p', `Why you: This needs ${problem.gateFacts.join(' and ')}.`, 'gate-line');
  appendText(root, 'h3', 'Sources');
  for (const source of problem.sources) { const p = document.createElement('p'); appendSourceLink(p, source); if (source.isLead) appendText(p, 'span', ' · Lead source'); root.append(p); }
  appendText(root, 'h3', 'Options');
  for (const option of problem.options) { const p = document.createElement('p'); appendText(p, 'span', `${option.text} · ${option.role || 'Own option'}${option.intent ? ` · ${optionIntentLabels[option.intent] || option.intent}` : ''}${option.mechanismTag || option.audienceTag ? ` · ${[option.mechanismTag, option.audienceTag].filter(Boolean).join(' · ')}` : ''}${option.status ? ` · ${option.status}` : ''}`); if (option.id === fromOptionId) appendText(p, 'strong', ' · You opened this option'); for(const tool of option.tools||[])appendText(p,'span',toolDisplayLine(tool),'option-tool');if(Object.hasOwn(option,'projectId'))p.append(button(option.projectId?'Open project':'Start a project',()=>startOrOpenProject(option.id,option.projectId),'button button-quiet')); root.append(p); }
  if (problem.reach) appendText(root, 'p', `Reach: ${problem.reach}`, 'reach-line');
  appendText(root, 'p', `Tags: ${problem.tags.join(', ') || 'None'}`);
  appendText(root, 'h3', 'Your decision');
  if (problem.decision) { appendText(root, 'p', `${problem.decision.kind} · ${problem.decision.date}`); for (const chip of problem.decision.chips) appendText(root, 'p', `${chip.kind}: ${chip.value}${chip.freeText ? ` · ${chip.freeText}` : ''}`); }
  else appendText(root, 'p', 'No decision yet.');
  if (problem.editHistory.length) { appendText(root, 'h3', 'Edit history'); for (const edit of problem.editHistory) appendText(root, 'p', `${edit.beforeText} → ${edit.afterText}`); }
  appendText(root, 'h3', 'Links');
  for (const link of problem.links) { const p = document.createElement('p'); if (link.kind === 'shared-tag') { p.textContent = `Shares the tag ${link.tag} with kept ideas: `; for (const idea of link.ideas) appendLink(p, `${idea.problemTitle} `, `#problem/${encodeURIComponent(idea.problemId)}`).addEventListener('click', (event) => { event.preventDefault(); openProblem(idea.problemId, 'problem'); }); }
    else if (link.kind === 'signal') { p.textContent = `Profile line (${link.profilePart}): ${link.text} · `; appendLink(p, 'Open Profile', '#profile').addEventListener('click', (event) => { event.preventDefault(); openProfile().catch((error) => showNotice(error.message)); }); }
    else p.textContent = link.kind === 'pick' ? `Picked over ${link.count} other options.` : 'Passed over for a kept idea on this problem.'; root.append(p); }
  showView('problem');
}

async function deleteProblemFromCard(problem, card) {
  const confirm = document.createElement('div');
  confirm.className = 'panel';
  appendText(confirm, 'p', `Delete “${problem.title}”? This cannot be undone. This removes its options, your rating, and your decision.`);
  const remove = button('Delete this problem', async () => {
    remove.disabled = true;
    try {
      await request(`/api/problems/${encodeURIComponent(problem.id)}`, { method: 'DELETE' });
      const saved = await request('/api/weeks/latest');
      latestWeek = saved.week;
      renderWeek(latestWeek);
      await refreshQueue();
      if (!latestWeek) await loadWeekList();
      showNotice('Problem deleted.');
    } catch (error) { remove.disabled = false; showNotice(error.message); }
  });
  confirm.append(remove, button('Keep this problem', () => confirm.remove(), 'button button-quiet'));
  card.append(confirm);
}

function confirmSetDelete(week, root) {
  const confirm = document.createElement('div');
  confirm.className = 'panel';
  const date = String(week.week_start).slice(0, 10);
  appendText(confirm, 'p', `Delete the set of ${date}, version ${week.version}? This cannot be undone. This removes all its problems and your actions on them. This does not restore runs.`);
  const remove = button('Delete this set', async () => {
    remove.disabled = true;
    try {
      await request(`/api/weeks/${encodeURIComponent(week.id)}`, { method: 'DELETE' });
      await loadWeekList();
      const latest = weekList[0];
      if (latest) await selectSet(latest.id);
      else { latestWeek = null; renderWeek(null); }
      showNotice('Set deleted.');
    } catch (error) { remove.disabled = false; showNotice(error.message); }
  });
  confirm.append(remove, button('Keep this set', () => confirm.remove(), 'button button-quiet'));
  root.append(confirm);
}

async function openProblem(id, fromView, optionId = null) {
  try {
    if (fromView === 'problem' && currentProblemId) problemHistory.push(currentProblemId);
    else { problemHistory = []; problemReturnView = fromView || 'week'; }
    const data = await request(`/api/graph/problem/${encodeURIComponent(id)}`); renderProblem(data.problem, optionId);
  }
  catch (error) { if (error.message.includes('not found')) { elements.problemPage.replaceChildren(); const back = document.createElement('button'); back.type = 'button'; back.className = 'button button-quiet'; back.textContent = 'Back'; back.addEventListener('click', backFromProblem); elements.problemPage.append(back); appendText(elements.problemPage, 'p', 'This problem was not found.'); showView('problem'); } else showNotice(error.message); }
}

function renderQueueNav() {
  const button = elements.navigation.querySelector('[data-view="backlog"]');
  if (button) button.textContent = queueItems === null ? 'Backlog' : `Backlog · ${queueItems.length}`;
}

async function refreshQueue() {
  try {
    const data = await request('/api/queue'); queueItems = data.items || []; renderQueueNav(); return data;
  } catch { queueItems = null; renderQueueNav(); return null; }
}

function profileLineDiff(before = {}, after = {}) {
  const changes=[];
  const parts=['summary','skills','workHistory','education','traits','interests','projects','limits','facts','intents'];
  for(const part of parts){
    const oldLines=Array.isArray(before[part])?before[part]:(before[part]?[before[part]]:[]);
    const newLines=Array.isArray(after[part])?after[part]:(after[part]?[after[part]]:[]);
    if(JSON.stringify(oldLines)===JSON.stringify(newLines)) continue;
    for(const line of oldLines) if(!newLines.includes(line)) changes.push({part,old:line,new:''});
    for(const line of newLines) if(!oldLines.includes(line)) changes.push({part,old:'',new:line});
  }
  return changes;
}

function renderProfileLoop(data) {
  elements.profileVersion.textContent=`Version ${data.version}`;
  elements.profileCurrent.replaceChildren();
  for(const part of ['summary','skills','workHistory','education','traits','interests','projects','limits','facts','intents']){
    const value=data.profile?.[part]; if(!value?.length && !value) continue;
    const section=document.createElement('section');
    appendText(section,'h4',part==='workHistory'?'Work history':part==='intents'?'Purposes':part[0].toUpperCase()+part.slice(1));
    const lines=Array.isArray(value)?value:[value];
    if(part==='interests') { const list=document.createElement('ul'); for(const line of lines) appendText(list,'li',line); section.append(list); }
    else for(const line of lines) appendText(section,'p',line);
    elements.profileCurrent.append(section);
  }
  const geography=data.profile?.geography||{};
  const place=[geography.city,geography.region,geography.country].filter(Boolean).join(', ');
  if(place){appendText(elements.profileCurrent,'h4','Places');appendText(elements.profileCurrent,'p',place);}
  elements.profileProposals.replaceChildren();
  if(!data.proposals?.length) appendText(elements.profileProposals,'p','No profile changes wait for you.','quiet');
  for(const proposal of data.proposals||[]){
    const card=document.createElement('article'); card.className='profile-proposal';
    appendText(card,'h4',`${proposal.action} · ${proposal.profile_part}`);
    if(proposal.old_text) appendText(card,'p',`Old line: ${proposal.old_text}`);
    if(proposal.new_text) appendText(card,'p',`New line: ${proposal.new_text}`);
    appendText(card,'p',proposal.reason_text);
    const edit=document.createElement('input'); edit.type='text'; edit.value=proposal.new_text||''; edit.setAttribute('aria-label','Edit proposed profile line');
    const row=document.createElement('div'); row.className='button-row';
    for(const [label,endpoint] of [['Accept','accept'],['Edit and accept','edit'],['Reject','reject']]){
      const button=document.createElement('button'); button.type='button'; button.className='button button-quiet'; button.textContent=label;
      button.addEventListener('click',async()=>{try{const result=await request(`/api/profile/proposals/${encodeURIComponent(proposal.id)}/${endpoint}`,{method:'POST',body:endpoint==='edit'?JSON.stringify({newText:edit.value}):'{}'});showNotice(result.message||`Proposal ${result.status.replace('_',' ')}.`);await openProfile();}catch(error){showNotice(error.message);}}); row.append(button);
    }
    card.append(edit,row); elements.profileProposals.append(card);
  }
  renderFollowup(data.followup);
  elements.profileShareOffer.hidden=!data.shareOffer;
  elements.profileHistory.replaceChildren();
  const history=data.history||[];
  for(let index=0;index<history.length;index++){
    const item=history[index], prior=history[index+1];
    const entry=document.createElement('article'); entry.className='profile-history-entry';
    appendText(entry,'h4',`Version ${item.version}`);
    appendText(entry,'p',item.change_note||'Profile saved');
    const changes=profileLineDiff(prior?.profile_json||{},item.profile_json||{});
    for(const change of changes){
      if(change.old) appendText(entry,'p',`Old line: ${change.old}`);
      if(change.new) appendText(entry,'p',`New line: ${change.new}`);
    }
    if(index===0&&history.length>1){const undo=document.createElement('button');undo.type='button';undo.className='button button-quiet';undo.textContent='Undo';undo.addEventListener('click',async()=>{try{await request('/api/profile/undo',{method:'POST',body:'{}'});await openProfile();showNotice('The prior profile version is restored.');}catch(error){showNotice(error.message);}});entry.append(undo);}
    elements.profileHistory.append(entry);
  }
  if(!history.length) appendText(elements.profileHistory,'p','No profile history yet.','quiet');
  const waiting=(data.proposals?.length||0)+(data.followup?.status==='offered'?1:0);
  const nav=elements.navigation.querySelector('[data-view="profile"]'); if(nav) nav.textContent=waiting?`Profile · ${waiting}`:'Profile';
}

function renderFollowup(followup) {
  elements.profileFollowup.replaceChildren();
  if(!followup){appendText(elements.profileFollowup,'p','No follow-up questions wait for you.','quiet');return;}
  const items=followup.answers?.items||[];
  const answeredByIndex=new Map(items.filter(item=>!item.skipAll).map(item=>[item.index,item]));
  (followup.questions||[]).forEach((question,index)=>{
    const card=document.createElement('article');card.className='profile-proposal';appendText(card,'h4',question.text);
    const saved=answeredByIndex.get(index);
    if(saved?.skipped){appendText(card,'p','Skipped.','quiet');elements.profileFollowup.append(card);return;}
    if(saved){
      appendText(card,'p',`Your answer: ${Array.isArray(saved.answer)?saved.answer.join(', '):saved.answer}`);
      if(question.kind==='proxy'){
        const note=document.createElement('textarea');note.rows=2;note.value=saved.note??question.workingNotes?.[saved.answer]??'';note.setAttribute('aria-label','Working note');card.append(note);
        const save=document.createElement('button');save.type='button';save.className='button button-quiet';save.textContent='Save working note';save.addEventListener('click',()=>saveProxyNote(followup.id,index,note.value));card.append(save);
        const remove=document.createElement('button');remove.type='button';remove.className='button button-quiet';remove.textContent='Delete working note';remove.addEventListener('click',()=>saveProxyNote(followup.id,index,''));card.append(remove);
      }
      elements.profileFollowup.append(card);return;
    }
    if(question.type==='tags'||question.type==='multi_choice'){
      const form=document.createElement('form');const selected=[];
      for(const [choiceIndex,label] of (question.choices||[]).entries()){
        const value=question.choiceValues?.[choiceIndex]||label;const wrapper=document.createElement('label');wrapper.className='tag-option';
        const input=document.createElement('input');input.type='checkbox';input.value=value;input.addEventListener('change',()=>{if(input.checked&&!selected.includes(value))selected.push(value);else if(!input.checked)selected.splice(selected.indexOf(value),1);});
        wrapper.append(input,document.createTextNode(label));form.append(wrapper);
      }
      if(question.type==='tags'){
        const own=document.createElement('input');own.type='text';own.placeholder='Or write your own';own.setAttribute('aria-label','Your own answer');form.append(own);
        form.addEventListener('submit',event=>{event.preventDefault();if(own.value.trim())selected.push(own.value.trim());submitFollowup(followup.id,index,selected);});
      } else form.addEventListener('submit',event=>{event.preventDefault();submitFollowup(followup.id,index,selected);});
      const save=document.createElement('button');save.type='submit';save.className='button';save.textContent='Save answer';form.append(save);card.append(form);
    } else if(question.type==='choice'){
      for(const choice of question.choices||[]){const button=document.createElement('button');button.type='button';button.className='button button-quiet';button.textContent=choice;button.addEventListener('click',()=>submitFollowup(followup.id,index,choice));card.append(button);}
    } else {
      const input=document.createElement(question.type==='text'?'textarea':'input');input.setAttribute('aria-label','Your answer');if(question.type==='text')input.rows=2;card.append(input);
      const save=document.createElement('button');save.type='button';save.className='button';save.textContent='Save answer';save.addEventListener('click',()=>submitFollowup(followup.id,index,input.value));card.append(save);
    }
    const skip=document.createElement('button');skip.type='button';skip.className='button button-quiet';skip.textContent='Skip this question';skip.addEventListener('click',()=>submitFollowup(followup.id,index,null,true));card.append(skip);
    elements.profileFollowup.append(card);
  });
  if(followup.status==='offered'){
    const skip=document.createElement('button');skip.type='button';skip.className='button button-quiet';skip.textContent='Skip this set';skip.addEventListener('click',async()=>{try{await request(`/api/profile/followups/${encodeURIComponent(followup.id)}/skip`,{method:'POST',body:'{}'});await openProfile();}catch(error){showNotice(error.message);}});elements.profileFollowup.append(skip);
  }
}

async function submitFollowup(id,index,answer,skip=false){
  try{await request(`/api/profile/followups/${encodeURIComponent(id)}/answer`,{method:'POST',body:JSON.stringify({index,answer,skip})});await openProfile();showNotice(skip?'Question skipped.':'Answer saved.');}
  catch(error){showNotice(error.message);}
}

async function saveProxyNote(id,index,note){
  try{await request(`/api/profile/followups/${encodeURIComponent(id)}/proxy-note`,{method:'PUT',body:JSON.stringify({index,note})});await openProfile();showNotice(note?'Working note saved.':'Working note deleted.');}
  catch(error){showNotice(error.message);}
}

const publicQuestionBank = [
  ['free_month','What problem would you solve with one free month?'],['master_tool','What tool do you want to master this year?'],
  ['proud_hidden','What work are you proud of that few people have seen?'],['teach_hour','What could you teach in one hour?'],
  ['child_build','What did you build or make as a child?'],['favourite_wrong','What is your favourite wrong idea?'],
  ['learning_now','What are you learning now?'],['good_day','What does a good day of making look like for you?'],
];
async function renderPublicProfile(){
  const root=$('#public-profile-form');root.replaceChildren();let data;try{data=await request('/api/public-profile');}catch(error){appendText(root,'p',error.message,'quiet');return;}savedPublicProfile=data;
  const form=document.createElement('form');const label=(text,input)=>{const wrap=document.createElement('label');wrap.append(document.createTextNode(text),input);form.append(wrap);return input;};
  const handle=document.createElement('input');handle.type='text';handle.maxLength=30;handle.autocomplete='nickname';handle.value=data.handle||'';label('Handle',handle);appendText(form,'p','Use 3 to 30 letters, numbers, underscores, or hyphens. Start with a letter or a number. Reserved words cannot be used.','quiet');
  const display=document.createElement('input');display.value=data.displayName||'';label('Display name',display);
  const short=document.createElement('textarea');short.maxLength=160;short.rows=2;short.value=data.shortBio||'';label('Short bio',short);const shortCount=appendText(form,'p',`${short.value.length}/160`,'quiet');short.addEventListener('input',()=>shortCount.textContent=`${short.value.length}/160`);
  const long=document.createElement('textarea');long.maxLength=1000;long.rows=5;long.value=data.longBio||'';label('Long bio',long);const longCount=appendText(form,'p',`${long.value.length}/1000`,'quiet');long.addEventListener('input',()=>longCount.textContent=`${long.value.length}/1000`);
  const website=document.createElement('input');website.type='url';website.value=data.websiteUrl||'';label('Main website',website);
  const questionArea=document.createElement('fieldset');const legend=document.createElement('legend');legend.textContent='Pick up to three questions';questionArea.append(legend);form.append(questionArea);
  const picked=(data.answers||[]).slice().sort((a,b)=>a.position-b.position).map(a=>({questionCode:a.questionCode,answerText:a.answerText}));
  const drawQuestions=()=>{questionArea.querySelectorAll('.question-choice').forEach(x=>x.remove());for(const [code,text] of publicQuestionBank){const wrap=document.createElement('div');wrap.className='question-choice';const l=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=picked.some(a=>a.questionCode===code);check.addEventListener('change',()=>{if(check.checked){if(picked.length>=3){check.checked=false;showNotice('Pick at most three questions.');return;}picked.push({questionCode:code,answerText:''});}else picked.splice(picked.findIndex(a=>a.questionCode===code),1);drawQuestions();});l.append(check,document.createTextNode(` ${text}`));wrap.append(l);const answer=picked.find(a=>a.questionCode===code);if(answer){const input=document.createElement('textarea');input.maxLength=280;input.rows=2;input.value=answer.answerText;input.setAttribute('aria-label',`Answer: ${text}`);const count=appendText(wrap,'p',`${input.value.length}/280`,'quiet');input.addEventListener('input',()=>{answer.answerText=input.value;count.textContent=`${input.value.length}/280`;});wrap.append(input);}questionArea.append(wrap);}};drawQuestions();
  const toggleLabel=document.createElement('label'),toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=data.isPublic;toggleLabel.append(toggle,document.createTextNode(' Show my public page'));form.append(toggleLabel);
  const cost=appendText(form,'p','If you change your handle, your old address stops working at once. Links you already shared will break.','quiet');
  const updateHandle=()=>{const changed=handle.value.trim().toLowerCase()!==(data.handle||'');cost.hidden=!changed;};handle.addEventListener('input',updateHandle);updateHandle();
  if(data.handle&&data.isPublic){const address=appendText(root,'p','');const a=document.createElement('a');a.href=`${location.origin}/vision/@${encodeURIComponent(data.handle)}`;a.textContent=a.href;address.append(a);}
  const save=document.createElement('button');save.type='submit';save.className='button';save.textContent='Save public profile';form.append(save);form.addEventListener('submit',async event=>{event.preventDefault();try{const answers=picked.map((a,index)=>({questionCode:a.questionCode,answerText:a.answerText,position:index+1}));await request('/api/public-profile',{method:'PUT',body:JSON.stringify({handle:handle.value,displayName:display.value,shortBio:short.value,longBio:long.value,websiteUrl:website.value,isPublic:toggle.checked,answers})});await renderPublicProfile();showNotice('Public profile saved.');}catch(error){showNotice(error.message);}});root.append(form);const privacy=document.createElement('p');const proof=document.createElement('a');proof.href='/data-and-privacy.html';proof.textContent='How we use your data';privacy.append(proof);root.append(privacy);renderOwnerAssets(root,'profile','me');
}
async function openProfile() {
  const data=await request('/api/profile/loop');
  savedProfile=data.profile;
  const me=await request('/api/me');projectsOfferSeen=Boolean(me.projectsOfferSeen);elements.projectsOffer.hidden=!shouldShowProjectsOffer(profileSavedThisSession,projectsOfferSeen);
  renderProfileLoop(data);
  await loadToolsSection();
  await renderPublicProfile();
  showView('profile');
}

const toolLevelLabels = { want_to_learn: 'Wants to learn', understands: 'Understands', expert: 'Expert' };
const toolLevels = ['want_to_learn', 'understands', 'expert'];

function toolLevelSelect(level, label) {
  const select=document.createElement('select');
  select.setAttribute('aria-label',label);
  if(level==null){const blank=document.createElement('option');blank.value='';blank.textContent='Choose a level';blank.selected=true;select.append(blank);}
  for(const value of toolLevels){const option=document.createElement('option');option.value=value;option.textContent=toolLevelLabels[value];option.selected=value===level;select.append(option);}
  return select;
}

async function loadToolsSection() {
  const data=await request('/api/tools');
  renderToolsSection(data);
}

function renderToolsSection(data) {
  const root=elements.profileTools;
  root.replaceChildren();
  for(const proposal of data.proposals||[]){
    const card=document.createElement('article');card.className='profile-proposal';
    appendText(card,'h4',proposal.name);
    appendText(card,'p',proposal.level?(toolLevelLabels[proposal.level]||proposal.level):'Choose a level when you accept this find.');
    appendText(card,'p',proposal.reason_text);
    const level=toolLevelSelect(proposal.level,`Level for proposed ${proposal.name}`);
    const row=document.createElement('div');row.className='button-row';
    const accept=document.createElement('button');accept.type='button';accept.className='button';accept.textContent='Accept';
    accept.addEventListener('click',async()=>{if(!level.value){showNotice('Choose a level for this tool first.');return;}try{const body=level.value===proposal.level?'{}':JSON.stringify({level:level.value});await request(`/api/tool-proposals/${encodeURIComponent(proposal.id)}/accept`,{method:'POST',body});await loadToolsSection();showNotice('Tool proposal saved.');}catch(error){showNotice(error.message);}});
    const reject=document.createElement('button');reject.type='button';reject.className='button button-quiet';reject.textContent='Reject';
    reject.addEventListener('click',async()=>{try{await request(`/api/tool-proposals/${encodeURIComponent(proposal.id)}/reject`,{method:'POST',body:'{}'});await loadToolsSection();showNotice('Tool proposal rejected.');}catch(error){showNotice(error.message);}});
    row.append(level,accept,reject);card.append(row);root.append(card);
  }
  for(const level of toolLevels){
    const rows=(data.tools||[]).filter(tool=>tool.level===level);
    if(!rows.length)continue;
    appendText(root,'h4',toolLevelLabels[level]);
    for(const tool of rows){
      const row=document.createElement('div');row.className='tool-row';
      appendText(row,'span',tool.name);
      const select=toolLevelSelect(tool.level,`Level for ${tool.name}`);
      const save=document.createElement('button');save.type='button';save.className='button button-quiet';save.textContent='Save';
      save.addEventListener('click',async()=>{try{await request(`/api/tools/${encodeURIComponent(tool.id)}/level`,{method:'POST',body:JSON.stringify({level:select.value})});await loadToolsSection();showNotice('Tool level saved.');}catch(error){showNotice(error.message);}});
      const remove=document.createElement('button');remove.type='button';remove.className='button button-quiet';remove.textContent='Remove';
      remove.addEventListener('click',async()=>{try{await request(`/api/tools/${encodeURIComponent(tool.id)}`,{method:'DELETE'});await loadToolsSection();showNotice('Tool removed.');}catch(error){showNotice(error.message);}});
      row.append(select,save,remove);root.append(row);
    }
  }
  if(!(data.tools||[]).length)appendText(root,'p','No tools yet. Add the tools you know, and the tools you want to learn.','quiet');
  const form=document.createElement('form');form.className='tool-add-form';
  const name=document.createElement('input');name.type='text';name.required=true;name.maxLength=80;name.placeholder='Tool name';name.setAttribute('aria-label','Tool name');
  const level=toolLevelSelect('understands','Level for new tool');
  const add=document.createElement('button');add.type='submit';add.className='button';add.textContent='Add';
  form.append(name,level,add);
  form.addEventListener('submit',async(event)=>{event.preventDefault();try{const result=await request('/api/tools',{method:'POST',body:JSON.stringify({name:name.value,level:level.value})});await loadToolsSection();showNotice(result.message||'Tool added.');}catch(error){if(error.message.includes('already have this tool')){await loadToolsSection();showNotice(error.message);}else showNotice(error.message);}});
  appendText(root,'h4','Add a tool');root.append(form);
}

async function refreshProfileNav() {
  try { renderProfileLoop(await request('/api/profile/loop')); } catch { /* Keep the last known count when the profile surface is unavailable. */ }
}

async function request(path, options = {}) {
  const token = await clerk.session?.getToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, { ...options, headers, credentials: 'same-origin' });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || 'The run could not finish. Try again later.');
    error.lastAttempt = result.lastAttempt || null;
    error.outcome = result;
    throw error;
  }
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
  document.querySelectorAll('[data-intent]').forEach((field) => {
    field.checked = Array.isArray(profile.intents) && profile.intents.includes(field.value);
  });
  elements.profileEdit.dataset.sourceText = profile.sourceText || '';
  if (Array.isArray(profile.tools)) elements.profileEdit.dataset.toolFinds = JSON.stringify(profile.tools);
  else delete elements.profileEdit.dataset.toolFinds;
}

function readProfileForm() {
  const profile = {
    summary: $('[data-profile-field="summary"]').value.trim(),
    sourceText: elements.profileEdit.dataset.sourceText || '',
    geography: {},
  };
  if (elements.profileEdit.dataset.toolFinds) profile.toolFinds = JSON.parse(elements.profileEdit.dataset.toolFinds);
  document.querySelectorAll('[data-profile-lines]').forEach((field) => {
    profile[field.dataset.profileLines] = field.value.split('\n').map((line) => line.trim()).filter(Boolean);
  });
  document.querySelectorAll('[data-geo-field]').forEach((field) => {
    profile.geography[field.dataset.geoField] = field.value.trim();
  });
  profile.intents = optionIntents.filter((intent) => [...document.querySelectorAll('[data-intent]')].some((field) => field.value === intent && field.checked));
  return profile;
}

function showProfileEditor(profile, sourceText = '') {
  fillProfile({ ...profile, sourceText: profile?.sourceText || sourceText });
  elements.profileStart.hidden = true;
  elements.profileEdit.hidden = false;
  elements.week.hidden = true;
  elements.profileView.hidden = true;
  setPageHeading('Edit your profile');
}

function showSavedProfile() {
  elements.profileStart.hidden = true;
  elements.profileEdit.hidden = true;
  elements.week.hidden = false;
  setPageHeading('Your problem sets');
}

async function loadAccount() {
  try {
    const data = await request('/api/me');
    savedProfile = data.profile;
    projectsOfferSeen = Boolean(data.projectsOfferSeen);
    elements.navigation.hidden = !savedProfile;
    elements.profileStart.hidden = Boolean(savedProfile);
    elements.profileEdit.hidden = true;
    elements.week.hidden = !savedProfile;
    if (!savedProfile) setPageHeading('Start with your profile');
    if (savedProfile) {
      const week = await request('/api/weeks/latest');
      latestWeek = week.week;
      renderWeek(latestWeek);
      await refreshQueue();
      await loadSettings();
      await loadWeekList();
      await openProfile();
      showView('week');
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

function partialSetMessage(count, reasonClass) {
  const reason = reasonClass === 'sources_thin'
    ? " The week's sources were thin."
    : ' Too few candidates held up.';
  return `This set has ${count} problems. We aimed for 12. We could not find enough strong problems from this week's sources.${reason} Choose one problem to explore.`;
}

function renderWeek(week) {
  elements.cards.replaceChildren();
  elements.setActions.replaceChildren();
  elements.report.hidden = true;
  currentWeekReadOnly = Boolean(week?.readOnly);
  elements.olderNotice.hidden = !currentWeekReadOnly;
  elements.run.disabled = currentWeekReadOnly;
  elements.run.textContent = 'Run a new set';
  triageActive = Boolean(triageActive && week && !currentWeekReadOnly);
  if (!week) {
    $('#week-state').textContent = 'No set yet. Run a new set when you are ready.';
    return;
  }
  const twoPlaceSetLabel = '2-place set — sources from 2 places';
  const placeLabel = week.placeLabel === twoPlaceSetLabel ? ` · ${twoPlaceSetLabel}` : '';
  $('#week-state').textContent = `${week.state === 'partial' ? 'Partial set · ' : 'Set of '}${String(week.week_start).slice(0, 10)} · version ${week.version}${placeLabel}`;
  const problems = week.problems || [];
  if (week.state === 'partial') {
    appendText(elements.setActions, 'p', partialSetMessage(problems.length, week.partialReason), 'partial-set-note');
  }
  elements.setActions.append(button('Delete this set', () => confirmSetDelete(week, elements.setActions), 'button button-quiet'));
  const latest = !currentWeekReadOnly;
  if (latest && !triageActive) elements.setActions.append(button('Start triage', () => {
    triageActive = true;
    triageDeferredIds = new Set();
    renderWeek(week);
  }, 'button button-quiet'));
  if (triageActive) {
    const decided = problems.filter(problemHasAct).length;
    appendText(elements.setActions, 'p', `${decided} decided · ${problems.length - decided} to go.`, 'triage-progress');
    elements.setActions.append(button('Return to full set', () => {
      triageActive = false;
      triageDeferredIds = new Set();
      renderWeek(week);
    }, 'button button-quiet'));
    const next = problems.find((problem) => !problemHasAct(problem) && !triageDeferredIds.has(problem.id));
    if (next) {
      renderCard(next, { triage: true });
      const triageCard = elements.cards.lastChild;
      triageCard.append(button('Decide later', () => {
        triageDeferredIds.add(next.id);
        renderWeek(week);
      }, 'button button-quiet'));
    } else {
      appendText(elements.cards, 'p', 'You have deferred every untouched card in this sitting.', 'quiet');
      elements.cards.append(button('Return to full set', () => {
        triageActive = false;
        triageDeferredIds = new Set();
        renderWeek(week);
      }, 'button button-quiet'));
    }
  } else {
    for (const problem of problems) renderCard(problem);
  }
  if (!triageActive) showReport(week);
}

function problemHasAct(problem) {
  return problem.rating != null || Boolean(problem.not_me) || Boolean(problem.decision);
}

function updateProfileShareLabel() {
  const share = Number(elements.share.value);
  elements.shareLabel.textContent = `${share}% from your profile and interests · ${100 - share}% open to new areas`;
}

function renderShareOffer(offer) {
  elements.shareOffer.hidden=!offer;
  elements.shareOfferActions.replaceChildren();
  if(!offer)return;
  const reason=String(offer.reason||'').replace(/[. ]+$/,'');
  elements.shareOfferText.textContent=`Based on your recent answers: ${reason}. Move the profile share from ${offer.current} to ${offer.proposed}?`;
  elements.shareOfferValue.value=offer.proposed;
  const act=async(action)=>{
    const body=action==='edit'?{value:Number(elements.shareOfferValue.value)}:{};
    try{const result=await request(`/api/profile/share-offers/${encodeURIComponent(offer.id)}/${action}`,{method:'POST',body:JSON.stringify(body)});
      if(result.appliedValue!==undefined)elements.share.value=result.appliedValue;
      await loadSettings();showNotice(action==='reject'?'Share offer rejected.':'Profile share saved.');
    }catch(error){showNotice(error.message);}
  };
  for(const [label,action] of [['Accept','accept'],['Edit','edit'],['Reject','reject']]){
    const button=document.createElement('button');button.type='button';button.className='button button-quiet';button.textContent=label;button.addEventListener('click',()=>act(action));elements.shareOfferActions.append(button);
  }
}

async function loadSettings() {
  const settings = await request('/api/settings');
  const appearance = ['day', 'night', 'system'].includes(settings.appearance) ? settings.appearance : 'system';
  try { localStorage.setItem('ykc-appearance', appearance); } catch {}
  applyAppearance(appearance);
  elements.cadence.value = settings.cadenceDays;
  elements.share.value = settings.profileShare;
  elements.graphWeight.checked = settings.graphWeightEnabled;
  renderShareOffer(settings.shareOffer);
  elements.graphWeightState.hidden = settings.decisionsCount >= 10;
  if (settings.decisionsCount < 10) elements.graphWeightState.textContent = `Not active yet — ${settings.decisionsCount} of 10 decisions recorded.`;
  updateProfileShareLabel();
  elements.nextRun.textContent = settings.nextRunAt ? `Next scheduled run: ${new Date(settings.nextRunAt).toISOString().slice(0, 10)}.` : 'The first run starts your first window.';
  elements.runsUsed.textContent = `${settings.runsUsed} of ${settings.runsAllowed} runs used this month.`;
}

async function saveAppearance(value) {
  applyAppearance(value);
  try {
    const settings = await request('/api/settings', { method: 'PUT', body: JSON.stringify({ appearance: value }) });
    const saved = ['day', 'night', 'system'].includes(settings.appearance) ? settings.appearance : 'system';
    try { localStorage.setItem('ykc-appearance', saved); } catch {}
    applyAppearance(saved);
  } catch (error) {
    showNotice(error.message);
    loadSettings().catch(() => {});
  }
}

async function loadWeekList(selectedId = latestWeek?.id) {
  const result = await request('/api/weeks');
  weekList = result.weeks || [];
  elements.setSelect.replaceChildren();
  for (let index = 0; index < weekList.length; index += 1) {
    const set = weekList[index];
    const option = document.createElement('option');
    option.value = set.id;
    const date = String(set.week_start).slice(0, 10);
    option.textContent = index === 0 ? `Latest set · ${date} · version ${set.version}` : `${date} · version ${set.version}`;
    elements.setSelect.append(option);
  }
  elements.setSelect.disabled = !weekList.length;
  if (selectedId && weekList.some((set) => set.id === selectedId)) elements.setSelect.value = selectedId;
}

async function selectSet(id) {
  const latestId = weekList[0]?.id;
  const result = id === latestId ? await request('/api/weeks/latest') : await request(`/api/weeks/${encodeURIComponent(id)}`);
  latestWeek = result.week;
  renderWeek(latestWeek);
}

async function saveSettings() {
  elements.saveSettings.disabled = true;
  elements.settingsSaved.hidden = true;
  try {
    await request('/api/settings', { method: 'PUT', body: JSON.stringify({ cadenceDays: Number(elements.cadence.value), profileShare: Number(elements.share.value), graphWeightEnabled: elements.graphWeight.checked }) });
    await loadSettings();
    elements.settingsSaved.hidden = false;
  } catch (error) { showNotice(error.message); }
  finally { elements.saveSettings.disabled = false; }
}

function renderCard(problem, { queue = false, triage = false } = {}) {
  const card = document.createElement('article');
  card.className = 'problem-card';
  card.dataset.problemId = problem.id;
  const title = document.createElement('h3');
  appendLink(title, problem.title, `#problem/${encodeURIComponent(problem.id)}`).addEventListener('click', (event) => { event.preventDefault(); openProblem(problem.id, queue ? 'backlog' : 'week'); });
  card.append(title);
  appendText(card, 'p', problem.statement);
  if (problem.direction) appendText(card, 'p', `Direction: ${problem.direction}`, 'direction');
  if (Array.isArray(problem.options) && problem.options.length) renderChoiceBlock(problem, card);
  else if (problem.deliverable) appendText(card, 'p', `You would make: ${problem.deliverable}`, 'deliverable');
  if (problem.reach) appendText(card, 'p', `Reach: ${problem.reach}`, 'reach-line');
  if (problem.first_move) appendText(card, 'p', problem.first_move, 'first-move');
  const why = `Why you: This needs ${problem.gate_facts.join(' and ')}.`;
  appendText(card, 'p', why, 'gate-line');
  const article = problem.lead_article || {};
  if (problem.sources?.length) renderSources(problem.sources, card);
  else if (article.link) {
    const source = document.createElement('p'); source.className = 'source-line';
    appendText(source, 'span', 'Lead article: ');
    const link = document.createElement('a'); link.href = article.link; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = article.title || 'Open article'; source.append(link);
    appendText(source, 'span', ` · ${article.publisher || 'Source'} · ${article.date || 'Date unknown'} · News`); card.append(source);
  }
  const tags = document.createElement('div');
  tags.className = 'tags';
  for (const tag of problem.tags || []) appendText(tags, 'span', tag, 'tag');
  card.append(tags);
  const marks = document.createElement('div');
  marks.className = 'marks';
  appendText(marks, 'span', problem.lane);
  appendText(marks, 'span', problem.geography);
  card.append(marks);
  if (!queue && !triage) {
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
  if (!queue && !triage && !currentWeekReadOnly) card.append(button('Delete this problem', () => deleteProblemFromCard(problem, card), 'button button-quiet'));
  if (currentWeekReadOnly) card.querySelectorAll('button, select').forEach((control) => { control.disabled = true; });
  }
  (queue ? elements.backlogList : elements.cards).append(card);
}

const roleLabels = { strong: 'Strong fit', unusual: 'Unusual angle', wild: 'Wild card' };
const reasonLabels = {
  best_fit: 'Best fit', fastest_to_build: 'Fastest to build', most_novel: 'Most novel', most_useful: 'Most useful',
  too_big: 'Too big', wrong_audience: 'Wrong audience', too_costly: 'Too costly', too_similar: 'Too similar', not_my_skills: 'Not my skills',
  all_too_similar: 'All too similar', none_fits_my_skills: 'None fit my skills', wrong_problem: 'Wrong problem', better_angle: 'Better angle', bad_timing: 'Bad timing',
};
const failureReasons = ['all_too_similar', 'none_fits_my_skills', 'wrong_problem', 'better_angle', 'too_big', 'bad_timing'];

function renderSources(sources, card) {
  const section = document.createElement('section'); section.className = 'sources-block';
  appendText(section, 'h4', 'Sources for this problem.');
  const typeLabels = { news_article: 'News article', research_paper: 'Research paper', journal_article: 'Journal article', press_release: 'Press release', white_paper: 'White paper', policy_report: 'Policy report', art_publication: 'Art publication', social_post: 'Social post', preprint: 'Preprint' };
  const trust = { press_release: 'Publisher statement', white_paper: 'Publisher research', preprint: 'Not peer reviewed' };
  for (const source of sources) {
    const line = document.createElement('p'); line.className = 'source-line';
    const link = document.createElement('a'); link.href = source.link; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = source.title; line.append(link);
    let date = source.sourceDate ? String(source.sourceDate).slice(0, 10) : 'Date unknown';
    appendText(line, 'span', ` · ${source.publisher || 'Publisher unknown'} · ${date} · ${typeLabels[source.type] || source.type}`);
    if (source.paywall === true) appendText(line, 'span', ' · Paywall');
    if (trust[source.type]) appendText(line, 'span', ` · ${trust[source.type]}`);
    section.append(line);
  }
  card.append(section);
}

function renderChoiceBlock(problem, card, modeOverride = '') {
  const block = document.createElement('section'); block.className = 'choice-block'; block.dataset.problemId = problem.id;
  block.dataset.choiceMode = modeOverride;
  appendText(block, 'h4', 'Choose a project for this problem.');
  const decision = problem.decision;
  const mode = modeOverride || card?.dataset.choiceMode || '';
  const selected = decision?.optionId;
  const group = document.createElement('fieldset'); group.className = 'option-group';
  const legend = document.createElement('legend'); legend.textContent = 'Project options'; group.append(legend);
  for (const [index, option] of (problem.options || []).filter((item) => item.origin === 'model').sort((a, b) => a.position - b.position).entries()) {
    const row = document.createElement(decision?.kind === 'none' && mode !== 'change' ? 'div' : 'label'); row.className = 'option-row';
    if (decision?.kind === 'none' && mode !== 'change') row.classList.add('option-muted');
    if ((problem.queueCard || !currentWeekReadOnly) && (!decision || mode === 'change')) {
      const input = document.createElement('input'); input.type = 'radio'; input.name = `choice-${problem.id}`; input.value = option.id;
      input.checked = selected === option.id; input.setAttribute('aria-label', `${roleLabels[option.role] || option.role}: ${option.currentText}`);
      input.addEventListener('change', () => saveDecision(problem, { kind: 'pick', optionId: option.id })); row.append(input);
    }
    const details = document.createElement('span'); details.className = 'option-details';
    const title = decision?.kind === 'pick' && decision.optionId === option.id ? 'Your pick · ' : '';
    appendText(details, 'strong', `${title}${roleLabels[option.role] || option.role} · ${option.differenceLabel}`);
    appendText(details, 'span', option.currentText, 'option-text');
    for(const tool of option.tools||[])appendText(details,'span',toolDisplayLine(tool),'option-tool');
    appendText(details, 'span', `${option.mechanismTag} · ${option.audienceTag}`, 'option-tags');
    const cue = appendText(details, 'span', option.cue || '', 'option-cue'); cue.hidden = !option.cue; cue.dataset.optionCue = option.id;
    row.append(details); group.append(row);
    if (decision?.kind === 'pick' && decision.optionId === option.id && !currentWeekReadOnly && mode !== 'change') {
      const actions = document.createElement('div'); actions.className = 'choice-actions';
      const edit = document.createElement('button'); edit.className = 'button button-quiet'; edit.type = 'button'; edit.textContent = 'Edit'; edit.addEventListener('click', () => renderCardChoice(problem, 'edit'));
      const change = document.createElement('button'); change.className = 'button button-quiet'; change.type = 'button'; change.textContent = 'Change'; change.addEventListener('click', () => renderCardChoice(problem, 'change'));
      actions.append(edit, change); group.append(actions);
      for (const kind of ['pick_reason', 'pass_reason']) {
        const chips = document.createElement('div'); chips.className = 'reason-chips';
        const values = kind === 'pick_reason' ? ['best_fit', 'fastest_to_build', 'most_novel', 'most_useful'] : ['too_big', 'wrong_audience', 'too_costly', 'too_similar', 'not_my_skills'];
        for (const value of values) {
          const button = document.createElement('button'); button.type = 'button'; button.className = 'chip-button'; button.textContent = reasonLabels[value];
          button.setAttribute('aria-pressed', String((decision.chips || []).some((chip) => chip.kind === kind && chip.value === value)));
          button.addEventListener('click', () => saveChip(decision.id, kind, value, problem)); chips.append(button);
        }
        group.append(chips);
      }
      if (mode === 'edit') renderEditForm(block, problem, option);
    }
  }
  block.append(group);
  if (decision?.kind === 'none' && mode !== 'change') {
    appendText(block, 'p', 'None of these projects fit.', 'decision-state');
    if (!currentWeekReadOnly) { const change = document.createElement('button'); change.className = 'button button-quiet'; change.type = 'button'; change.textContent = 'Change'; change.addEventListener('click', () => renderCardChoice(problem, 'change')); block.append(change); }
  }
  if (decision?.kind === 'own') {
    appendText(block, 'p', 'Your project', 'decision-state');
    const ownOption = problem.options.find((option) => option.id === decision.optionId);
    if (ownOption) {
      appendText(block, 'p', ownOption.currentText, 'own-project-text');
      if (ownOption.cue) appendText(block, 'p', ownOption.cue, 'option-cue');
      if (!currentWeekReadOnly) {
        const edit = document.createElement('button'); edit.className = 'button button-quiet'; edit.type = 'button'; edit.textContent = 'Edit'; edit.addEventListener('click', () => renderCardChoice(problem, 'edit-own')); block.append(edit);
        if (mode === 'edit-own') renderEditForm(block, problem, ownOption);
      }
    }
  }
  if ((problem.queueCard || !currentWeekReadOnly) && !decision) {
    const actions = document.createElement('div'); actions.className = 'choice-actions';
    const none = document.createElement('button'); none.className = 'button button-quiet'; none.type = 'button'; none.textContent = 'None of these'; none.addEventListener('click', () => renderCardChoice(problem, 'none'));
    const own = document.createElement('button'); own.className = 'button button-quiet'; own.type = 'button'; own.textContent = 'Write my own'; own.addEventListener('click', () => renderCardChoice(problem, 'own'));
    actions.append(none, own); block.append(actions);
    if (mode === 'none') renderFailureChoices(block, problem);
    if (mode === 'own') renderOwnForm(block, problem);
  }
  card.append(block);
}

function toolDisplayLine(tool) {
  if(tool.relation==='yours_expert')return `Tool: ${tool.name} — you are an expert.`;
  if(tool.relation==='yours_known')return `Tool: ${tool.name} — you understand it.`;
  if(tool.relation==='yours_to_learn')return `Tool: ${tool.name} — you want to learn it.`;
  if(tool.relation==='adjacent')return `Tool: ${tool.name} — similar to ${tool.base}, a good first step.`;
  if(tool.relation==='new')return `Tool: ${tool.name} — new to you.`;
  return '';
}

function renderFailureChoices(block, problem) {
  const list = document.createElement('div'); list.className = 'reason-chips';
  for (const value of failureReasons) { const button = document.createElement('button'); button.type = 'button'; button.className = 'chip-button'; button.textContent = reasonLabels[value]; button.addEventListener('click', () => saveDecision(problem, { kind: 'none', chip: { value } })); list.append(button); }
  block.append(list);
}

function renderOwnForm(block, problem) {
  const form = document.createElement('form'); form.className = 'own-form';
  const input = document.createElement('textarea'); input.maxLength = 200; input.required = true; input.rows = 2; input.placeholder = 'The project I would make'; input.setAttribute('aria-label', 'Write your project'); form.append(input);
  const select = document.createElement('select'); select.required = true; select.setAttribute('aria-label', 'Choose one reason');
  const empty = document.createElement('option'); empty.value = ''; empty.textContent = 'Choose one reason'; select.append(empty);
  for (const value of failureReasons) { const option = document.createElement('option'); option.value = value; option.textContent = reasonLabels[value]; select.append(option); }
  form.append(select);
  const intentSelect = document.createElement('select'); intentSelect.required = true; intentSelect.setAttribute('aria-label', 'What is this project for?');
  const intentEmpty = document.createElement('option'); intentEmpty.value = ''; intentEmpty.textContent = 'What is this project for?'; intentEmpty.disabled = true; intentEmpty.selected = true; intentSelect.append(intentEmpty);
  for (const intent of optionIntents) { const option = document.createElement('option'); option.value = intent; option.textContent = optionIntentLabels[intent]; intentSelect.append(option); }
  form.append(intentSelect);
  const save = document.createElement('button'); save.className = 'button'; save.type = 'submit'; save.textContent = 'Save my project'; form.append(save);
  form.addEventListener('submit', (event) => { event.preventDefault(); if (input.value.trim() && select.value && intentSelect.value) saveDecision(problem, { kind: 'own', ownText: input.value, chip: { value: select.value }, intent: intentSelect.value }); }); block.append(form);
}

function renderEditForm(block, problem, option) {
  const form = document.createElement('form'); form.className = 'edit-form';
  const input = document.createElement('textarea'); input.maxLength = 200; input.required = true; input.rows = 2; input.value = option.currentText; input.setAttribute('aria-label', 'Edit your project'); form.append(input);
  const save = document.createElement('button'); save.className = 'button'; save.type = 'submit'; save.textContent = 'Save edit'; form.append(save);
  const original = document.createElement('details'); const summary = document.createElement('summary'); summary.textContent = 'See original'; original.append(summary); appendText(original, 'p', option.text); form.append(original);
  form.addEventListener('submit', async (event) => { event.preventDefault(); try { const result = await request(`/api/decisions/${encodeURIComponent(problem.decision.id)}/edit`, { method: 'POST', body: JSON.stringify({ afterText: input.value }) }); problem.options = problem.options.map((item) => item.id === result.option.id ? result.option : item); renderCardChoice(problem, ''); } catch (error) { showNotice(error.message); } }); block.append(form);
}

function renderCardChoice(problem, modeOverride) {
  const container = problem.queueCard ? elements.backlogList : elements.cards;
  const card = [...container.querySelectorAll('.problem-card')].find((node) => node.querySelector('.choice-block')?.dataset.problemId === problem.id);
  if (!card) return;
  const old = card.querySelector('.choice-block'); const mode = modeOverride === undefined ? old?.dataset.choiceMode || '' : modeOverride;
  const replacement = document.createElement('div'); replacement.className = 'choice-holder';
  renderChoiceBlock(problem, replacement, mode);
  const next = replacement.firstElementChild; old.replaceWith(next);
}

async function saveDecision(problem, payload) {
  try {
    const result = await request(`/api/problems/${encodeURIComponent(problem.id)}/decision`, { method: 'POST', body: JSON.stringify(payload) });
    problem.decision = result.decision; problem.options = result.options;
    if (problem.queueCard) {
      await openBacklog();
      const week = await request('/api/weeks/latest'); latestWeek = week.week; renderWeek(latestWeek);
    } else if (triageActive) {
      await refreshQueue();
      await refreshProfileNav();
      const week = await request('/api/weeks/latest');
      latestWeek = week.week;
      renderWeek(latestWeek);
      showNotice('Choice saved.');
      return;
    } else { await refreshQueue(); await refreshCurrentSetCues(); renderCardChoice(problem, ''); }
    await refreshProfileNav();
    showNotice('Choice saved.');
  } catch (error) { showNotice(error.message); }
}

async function refreshCurrentSetCues() {
  try {
    const data = await request('/api/weeks/latest');
    if (!data.week || !latestWeek || data.week.id !== latestWeek.id) return;
    for (const fresh of data.week.problems || []) {
      const problem = latestWeek.problems.find((item) => item.id === fresh.id);
      const card = [...elements.cards.querySelectorAll('.problem-card')].find((item) => item.dataset.problemId === fresh.id);
      for (const option of fresh.options || []) {
        const saved = problem?.options.find((item) => item.id === option.id);
        if (saved) saved.cue = option.cue;
        const line = [...(card?.querySelectorAll('[data-option-cue]') || [])].find((item) => item.dataset.optionCue === option.id);
        if (line) { line.textContent = option.cue || ''; line.hidden = !option.cue; }
      }
    }
  } catch { /* Keep a saved choice or rating if the cue refresh is unavailable. */ }
}

async function saveChip(decisionId, kind, value, problem) {
  try {
    const result = await request(`/api/decisions/${encodeURIComponent(decisionId)}/chips`, { method: 'POST', body: JSON.stringify({ kind, value }) });
    const chips = problem.decision.chips || [];
    if (!chips.some((chip) => chip.id === result.chip.id)) chips.push(result.chip);
    problem.decision.chips = chips; renderCardChoice(problem, '');
    await refreshProfileNav();
  } catch (error) { showNotice(error.message); }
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
    await refreshQueue();
    await refreshProfileNav();
    showNotice(notMe ? 'Not me mark saved.' : 'Not me mark cleared.');
  } catch (error) { showNotice(error.message); }
}

async function saveRating(problemId, value, buttons) {
  buttons.querySelectorAll('button').forEach((button) => { button.disabled = true; });
  try {
    await request(`/api/problems/${encodeURIComponent(problemId)}/rating`, {
      method: 'PUT', body: JSON.stringify({ rating: value }),
    });
    if (triageActive) {
      await refreshQueue();
      await refreshProfileNav();
      const week = await request('/api/weeks/latest');
      latestWeek = week.week;
      renderWeek(latestWeek);
      showNotice('Rating saved. You can change it at any time.');
      return;
    }
    await refreshCurrentSetCues();
    await refreshQueue();
    await refreshProfileNav();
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

async function openIdeas(intent = '') {
  try {
    ideaIntentFilter = intent;
    if (intent) ideaTags.clear();
    const data = await request(`/api/ideas${intent ? `?intent=${encodeURIComponent(intent)}` : ''}`);
    ideasData = data.ideas || [];
    ideaClusters = data.clusters || [];
    renderIdeas(ideaClusters);
    showView('ideas');
  } catch (error) { showNotice(error.message); }
}

function renderIdeas(clusters) {
  elements.ideaClusters.replaceChildren();
  elements.ideasList.replaceChildren();
  elements.ideasEmpty.hidden = ideasData.length > 0;
  const activeFilter = [ideaIntentFilter && (optionIntentLabels[ideaIntentFilter] || ideaIntentFilter), ...[...ideaTags].map(titleCaseTag), elements.ideaSearch.value.trim()].filter(Boolean).join(', ');
  elements.ideaFilterLine.hidden = !activeFilter;
  if (activeFilter) elements.ideaFilterName.textContent = `Showing ideas for ${activeFilter}`;
  elements.ideaTagOptions.replaceChildren();
  const allTags = [...new Set(ideasData.flatMap((idea) => [idea.mechanismTag, idea.audienceTag, ...(idea.problemTags || []).map((tag) => typeof tag === 'string' ? tag : tag?.tag ?? tag?.name)]).map((tag) => String(tag || '').trim().toLowerCase()).filter(Boolean))].sort();
  elements.ideaTagSummary.textContent = `Choose tags${ideaTags.size ? ` · ${ideaTags.size} selected` : ''}`;
  for (const tag of allTags) {
    const label = document.createElement('label'); label.className = 'tag-option';
    const check = document.createElement('input'); check.type = 'checkbox'; check.checked = ideaTags.has(tag);
    check.addEventListener('change', () => { if (check.checked) ideaTags.add(tag); else ideaTags.delete(tag); renderIdeas(clusters); });
    label.append(check, document.createTextNode(titleCaseTag(tag))); elements.ideaTagOptions.append(label);
  }
  for (const cluster of clusters) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'idea-cluster';
    button.setAttribute('aria-pressed', String(ideaTags.has(cluster.tag.trim().toLowerCase())));
    button.textContent = `${cluster.tag} · ${cluster.count}`;
    button.addEventListener('click', () => {
      ideaTags = new Set([cluster.tag.trim().toLowerCase()]);
      if (ideaIntentFilter) openIdeas(); else renderIdeas(clusters);
    });
    elements.ideaClusters.append(button);
  }
  const statusLabels = { picked: 'Picked', own: 'Your project', unchosen: 'Not chosen' };
  const query = elements.ideaSearch.value.trim().toLowerCase();
  const visibleIdeas = ideasData.filter((idea) => (!query || `${idea.currentText} ${idea.title}`.toLowerCase().includes(query))
    && (!ideaTags.size || [idea.mechanismTag, idea.audienceTag, ...(idea.problemTags || []).map((tag) => typeof tag === 'string' ? tag : tag?.tag ?? tag?.name)].some((tag) => ideaTags.has(String(tag || '').trim().toLowerCase()))));
  elements.ideasEmpty.hidden = visibleIdeas.length > 0;
  elements.ideasEmpty.textContent = ideasData.length ? 'No ideas match these filters.' : 'No project ideas yet. Choose a project from a problem set.';
  const sections = [
    ['Your picks and own ideas', visibleIdeas.filter((idea) => idea.status === 'picked' || idea.status === 'own'), 'kept'],
    ['Not chosen yet', visibleIdeas.filter((idea) => idea.status === 'unchosen'), 'other'],
  ];
  for (const [heading, list, key] of sections) {
    if (!list.length) continue;
    appendText(elements.ideasList, 'h3', heading, 'idea-section-title');
    const sort = document.createElement('select'); sort.setAttribute('aria-label', `Sort ${heading}`);
    for (const [value, label] of [['rating', 'Problem rating'], ['date', 'Set date'], ['az', 'Idea A–Z'], ['za', 'Idea Z–A']]) { const option = document.createElement('option'); option.value = value; option.textContent = label; sort.append(option); }
    sort.value = ideaSort[key]; sort.addEventListener('change', () => { ideaSort[key] = sort.value; renderIdeas(clusters); }); elements.ideasList.append(sort);
    const ordered = [...list].sort((a, b) => ideaSort[key] === 'date' ? String(b.weekStart).localeCompare(String(a.weekStart))
      : ideaSort[key] === 'az' ? a.currentText.localeCompare(b.currentText)
        : ideaSort[key] === 'za' ? b.currentText.localeCompare(a.currentText)
          : (b.rankRating ?? 0) - (a.rankRating ?? 0));
    for (const idea of ordered) {
      const card = document.createElement('article'); card.className = 'idea-card';
      const ideaTitle = document.createElement('h3');
      appendLink(ideaTitle, idea.currentText, `#problem/${encodeURIComponent(idea.problemId)}`).addEventListener('click', (event) => { event.preventDefault(); openProblem(idea.problemId, 'ideas', idea.id); });
      card.append(ideaTitle);
      if (idea.cue) appendText(card, 'p', idea.cue, 'option-cue');
      if (idea.edited) appendText(card, 'span', 'Edited', 'edited-mark');
      const problemTitle = document.createElement('p'); problemTitle.className = 'idea-problem-title';
      appendLink(problemTitle, idea.title, `#problem/${encodeURIComponent(idea.problemId)}`).addEventListener('click', (event) => { event.preventDefault(); openProblem(idea.problemId, 'ideas', idea.id); }); card.append(problemTitle);
      appendText(card, 'p', `${idea.origin === 'user' ? 'Your own' : roleLabels[idea.role] || idea.role} · ${statusLabels[idea.status] || idea.status}`, 'quiet');
      const tags = document.createElement('div'); tags.className = 'tags';
      for (const tag of [idea.mechanismTag, idea.audienceTag]) if (tag) appendText(tags, 'span', tag, 'tag');
      card.append(tags);
      if((idea.status==='picked'||idea.status==='own')&&Object.hasOwn(idea,'projectId'))card.append(button(idea.projectId?'Open project':'Start a project',()=>startOrOpenProject(idea.id,idea.projectId),'button button-quiet'));
      elements.ideasList.append(card);
    }
  }
}

async function openBacklog() {
  try {
    const data = await refreshQueue();
    if (!data) return;
    elements.backlogList.replaceChildren();
    const items = data.items || [];
    if (!items.length) appendText(elements.backlogList, 'p', 'Nothing waits for a decision. New sets will fill this page.', 'quiet');
    for (const item of items) {
      item.queueCard = true;
      renderCard(item, { queue: true });
    }
    showView('backlog');
  } catch (error) { showNotice(error.message); }
}

function titleCaseTag(tag) {
  return String(tag || '').split(' ').map((word) => word ? word[0].toUpperCase() + word.slice(1) : word).join(' ');
}

const gaugeSentences = {
  mechanism: 'How a project works: the method, tool, or system at its center.',
  audience: 'Who a project is for: the people it serves or reaches.',
  problem: 'What a problem is about: the topic it sits in.',
  career: 'Projects that build your work, your role, or your income.',
  learning: 'Projects that teach you a skill or a subject.',
  fun: 'Projects you would take on for the enjoyment of them.',
  community: 'Projects that help a group of people you are part of.',
};

function gaugeRow(name, row, { intent = '' } = {}) {
  const details = document.createElement('details'); details.className = 'idea-card gauge-row';
  const summary = document.createElement('summary'); summary.textContent = name; details.append(summary);
  if (row.sentence) appendText(details, 'p', row.sentence, 'quiet');
  appendText(details, 'p', `Stated: ${row.stated}`, 'quiet');
  appendText(details, 'p', `Shown: ${row.shownAvailable === false ? 'Not available' : row.shown}`, 'quiet');
  if (row.note) appendText(details, 'p', row.note);
  if (row.gloss) appendText(details, 'p', row.gloss, 'quiet');
  if (row.relatedTitles?.length) appendText(details, 'p', `Related problems: ${row.relatedTitles.join(' · ')}`, 'quiet');
  const chosen = row.chosenProjects || [];
  if (chosen.length) {
    appendText(details, 'p', 'Chosen projects', 'quiet');
    const list = document.createElement('ul');
    for (const project of chosen.slice(0, 10)) {
      const li = document.createElement('li'); const link = document.createElement('a'); link.href = '#ideas';
      link.textContent = `${project.text} · ${project.problemTitle}`;
      link.addEventListener('click', (event) => { event.preventDefault(); if (intent) openIdeas(intent); else { ideaTags = new Set([row.tag]); openIdeas(); } });
      li.append(link); list.append(li);
    }
    details.append(list);
  }
  return details;
}

async function openGauge() {
  try {
    const data = await request('/api/gauge');
    let tags = data.tags || [];
    if (tags.some((row) => row.gloss == null)) {
      try {
        const result = await request('/api/gauge/glosses', { method: 'POST', body: JSON.stringify({}) });
        tags = tags.map((row) => ({ ...row, gloss: result.glosses?.[row.tag] || null }));
      } catch { /* The Gauge remains usable when gloss generation fails. */ }
    }
    elements.gaugeIntents.replaceChildren(); elements.gaugeTags.replaceChildren();
    const intentSection = document.createElement('details'); intentSection.className = 'gauge-section';
    const intentSummary = document.createElement('summary'); intentSummary.textContent = `Your projects are for — ${(data.intents || []).length}`; intentSection.append(intentSummary);
    for (const row of data.intents || []) {
      intentSection.append(gaugeRow(optionIntentLabels[row.intent] || row.intent, { ...row, sentence: gaugeSentences[row.intent] }, { intent: row.intent }));
    }
    elements.gaugeIntents.append(intentSection);
    if (!tags.length) appendText(elements.gaugeTags, 'p', 'No tags carry signal yet. Tags appear here as you rate, pick, and write.', 'quiet');
    for (const [kind, heading] of [['mechanism', 'Mechanism'], ['audience', 'Audience'], ['problem', 'Problem themes']]) {
      const rows = tags.filter((row) => row.kind === kind);
      if (!rows.length) continue;
      const section = document.createElement('details'); section.className = 'gauge-section';
      const summary = document.createElement('summary'); summary.textContent = `${heading} — ${rows.length} tags`; section.append(summary);
      appendText(section, 'p', gaugeSentences[kind], 'quiet');
      for (const row of rows) section.append(gaugeRow(titleCaseTag(row.tag), row));
      elements.gaugeTags.append(section);
    }
    showView('gauge');
  } catch (error) { showNotice(error.message); }
}

function showReport(week) {
  const problems = week.problems || [];
  const normalize = (value) => String(value || '').toLowerCase().trim().replace(/\s+/g, ' ');
  const lanes = Object.fromEntries(['Novel', 'Interest', 'Project'].map((lane) => [lane, problems.filter((item) => item.lane === lane).length]));
  const geos = [...new Set(problems.map((item) => item.geography))];
  $('#report-count').textContent = `Count: ${problems.length} (${problems.length >= 4 && problems.length <= 24 ? 'pass' : 'check'})`;
  $('#report-lanes').textContent = `Lanes: Novel ${lanes.Novel}, Interest ${lanes.Interest}, Project ${lanes.Project}.`;
  const optionRows = problems.flatMap((problem) => problem.options || []);
  const roleCounts = week.roleCounts || Object.fromEntries(['strong', 'unusual', 'wild'].map((role) => [role, optionRows.filter((option) => option.role === role).length]));
  const intentCounts = week.intentCounts || Object.fromEntries(optionIntents.map((intent) => [intent, optionRows.filter((option) => option.intent === intent).length]));
  const roleTotal = Object.values(roleCounts).reduce((sum, count) => sum + Number(count || 0), 0);
  const intentTotal = Object.values(intentCounts).reduce((sum, count) => sum + Number(count || 0), 0);
  const rolesLine = $('#report-roles');
  rolesLine.textContent = `Projects by kind: Strong fit ${roleCounts.strong}, Unusual angle ${roleCounts.unusual}, Wild card ${roleCounts.wild}.`;
  rolesLine.hidden = roleTotal === 0;
  const intentsLine = $('#report-intents');
  intentsLine.textContent = `Projects by intent: Career ${intentCounts.career}, Learning ${intentCounts.learning}, Fun ${intentCounts.fun}, Community ${intentCounts.community}.`;
  intentsLine.hidden = intentTotal === 0;
  const steeringFacts = week.steering_facts;
  const steeringLine = $('#report-steering');
  const steeringTags = Array.isArray(steeringFacts?.topTags) ? steeringFacts.topTags.map(titleCaseTag) : [];
  steeringLine.textContent = `This set leans toward ${steeringTags.join(', ')} — from your picks and high ratings.`;
  steeringLine.hidden = !(steeringFacts?.active === true && Number(steeringFacts.displaced) >= 1 && steeringTags.length > 0);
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
  const dropCounts = week.dropCounts || {};
  const dropLine = $('#report-drops');
  dropLine.textContent = `Card candidates rejected by checks: problem ${dropCounts.bad_problem_shape ?? dropCounts.g1 ?? 0}, source ${dropCounts.g2 || 0}, fit ${dropCounts.g3 || 0}, first move ${dropCounts.bad_first_move ?? dropCounts.g4 ?? 0}, project shape ${dropCounts.shape || 0}.`;
  dropLine.hidden = !Object.keys(dropCounts).length;
  const directionCount = problems.filter((problem) => {
    const text = String(problem.direction || '').trim();
    return text.length >= 30 && normalize(text) !== normalize(problem.title) && normalize(text) !== normalize(problem.statement);
  }).length;
  for (const [id, text] of [
    ['report-directions', `Direction field checks: ${directionCount}/${problems.length} pass.`],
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
  const resultLine = $('#profile-draft-result');
  resultLine.hidden = true;
  elements.draft.disabled = true;
  elements.draft.textContent = 'Reading your overview…';
  try {
    const result = await request('/api/profile/draft', { method: 'POST', body: JSON.stringify({ text }) });
    if (result.outcome === 'cap_reached') {
      resultLine.textContent = result.limitType === 'monthly_ai_usage'
        ? `You have reached this month's AI use limit. You used ${result.callsUsed} of ${result.cap} profile reads. Try again next month.`
        : `You have reached the monthly profile limit. ${result.callsUsed} of ${result.cap} reads have been used. Try again next month.`;
      resultLine.hidden = false;
      showNotice(resultLine.textContent);
      return;
    }
    if (result.outcome === 'provider_error') {
      resultLine.textContent = 'There was a reading error. Your overview is still here. Please try again.';
      resultLine.hidden = false;
      showNotice(resultLine.textContent);
      return;
    }
    if (result.outcome === 'empty_output') {
      resultLine.textContent = 'We could not read that overview. Your text is still here. Try again, or use the template above to organize it.';
      resultLine.hidden = false;
      showNotice(resultLine.textContent);
      return;
    }
    showProfileEditor(result.draft, text);
    showNotice('Check and edit the draft. It is not saved yet.');
  } catch (error) { showNotice(error.message); }
  finally { elements.draft.disabled = false; elements.draft.textContent = 'Read my overview'; }
}

const stagedProfileFiles = [];
function renderStagedProfileFiles() {
  const list = $('#profile-file-list'); list.replaceChildren();
  stagedProfileFiles.forEach((file, index) => {
    const row = document.createElement('li');
    const extension = file.name.toLowerCase().split('.').pop();
    const type = file.type || ({ txt: 'text/plain', md: 'text/markdown', pdf: 'application/pdf' })[extension] || 'Unknown type';
    appendText(row, 'span', `${file.name} · ${type}`);
    const remove = button('Remove', () => { stagedProfileFiles.splice(index, 1); renderStagedProfileFiles(); }, 'button button-quiet');
    remove.setAttribute('aria-label', `Remove ${file.name}`); row.append(remove); list.append(row);
  });
}

async function onHarvestProfileFiles() {
  if (!stagedProfileFiles.length) return showNotice('Add at least one file first.');
  const form = new FormData(); form.append('mode', $('#profile-harvest-mode').value);
  for (const file of stagedProfileFiles) form.append('files', file, file.name);
  const submit = $('#harvest-profile-files'), line = $('#profile-file-result');
  submit.disabled = true; line.hidden = true; submit.textContent = 'Reading your files…';
  try {
    const result = await request('/api/profile/harvest', { method: 'POST', body: form });
    if (result.outcome === 'cap_reached') {
      line.textContent = result.limitType === 'monthly_ai_usage'
        ? `You have reached this month's AI use limit. You used ${result.callsUsed} of ${result.cap} profile reads. Try again next month.`
        : `You have reached the monthly profile limit. ${result.callsUsed} of ${result.cap} reads have been used. Try again next month.`;
      line.hidden = false; return;
    }
    if (result.outcome === 'provider_error') { line.textContent = 'There was a reading error. Your files are still here. Please try again.'; line.hidden = false; return; }
    if (result.outcome === 'empty_output') { line.textContent = 'We could not find profile context in these files.'; line.hidden = false; return; }
    if (result.mode === 'enhance') { stagedProfileFiles.splice(0); renderStagedProfileFiles(); showNotice('Suggested additions are ready for you to review on your Profile page.'); await refreshProfileNav(); return; }
    const diff = $('#profile-replace-diff'); diff.replaceChildren(); diff.hidden = false;
    appendText(diff, 'h3', 'Old profile and new draft');
    const old = result.previous || {};
    for (const [label, profile] of [['Old profile', old], ['New draft', result.draft]]) {
      const section = document.createElement('section'); appendText(section, 'h4', label);
      for (const part of ['summary','skills','workHistory','education','traits','interests','projects','limits','facts','intents']) {
        const value = profile?.[part]; if (!value?.length && !value) continue;
        appendText(section, 'p', `${part}: ${Array.isArray(value) ? value.join('; ') : value}`);
      }
      diff.append(section);
    }
    showProfileEditor(result.draft); showNotice('Check and edit the draft. It is not saved yet.');
  } catch (error) {
    const errors = error.outcome?.errors;
    if (Array.isArray(errors)) { line.replaceChildren(); for (const item of errors) appendText(line, 'p', `${item.name}: ${item.reason}`); line.hidden = false; }
    else showNotice(error.message);
  } finally { submit.disabled = false; submit.textContent = 'Read this file set'; }
}

async function onSaveProfile(event) {
  event.preventDefault();
  const button = event.submitter;
  if (button) button.disabled = true;
  try {
    const profile = readProfileForm();
    const toolFinds = profile.toolFinds;
    delete profile.toolFinds;
    const result = await request('/api/profile', { method: 'PUT', body: JSON.stringify({ profile, ...(toolFinds ? { toolFinds } : {}) }) });
    savedProfile = result.profile;
    profileSavedThisSession = true;
    const me = await request('/api/me'); projectsOfferSeen = Boolean(me.projectsOfferSeen);
    elements.navigation.hidden = false;
    showSavedProfile();
    const week = await request('/api/weeks/latest');
    latestWeek = week.week;
    renderWeek(latestWeek);
    await loadSettings();
    await loadWeekList();
    await refreshQueue();
    await refreshProfileNav();
    if (!latestWeek) $('#run-week').textContent = 'Run a new set';
    showNotice('Profile saved. You can run a new set now.');
  } catch (error) { showNotice(error.message); }
  finally { if (button) button.disabled = false; }
}

async function onRun() {
  if (!savedProfile) return showNotice('Save your profile before you run a new set.');
  elements.run.disabled = true;
  elements.run.textContent = 'Finding problems for your new set…';
  showNotice('Your run is starting. This may take up to 3 minutes.');
  const clientTimeout = AbortSignal.timeout(180000);
  let runTimer;
  let savedSetReceived = false;
  let savedSetNotice = 'Your new set is ready. Ratings save when you choose them.';
  try {
    const result = await Promise.race([
      request('/api/run', { method: 'POST', body: '{}', signal: clientTimeout }),
      new Promise((_, reject) => { runTimer = setTimeout(() => reject(new DOMException('Run timed out.', 'TimeoutError')), 180000); }),
    ]);
    if (result.outcome === 'RUN_CALL_BUDGET' && !result.report) {
      showNotice(result.error || 'This run used all its AI steps before it finished. Nothing was saved. Try again later.');
      elements.run.disabled = false;
      elements.run.textContent = 'Run a new set';
      return;
    }
    if (result.outcome === 'RUN_CALL_BUDGET') {
      savedSetNotice = `This set has ${result.report.count} problems. We aimed for 12. The run reached its AI step budget before it finished. Review your saved set below.`;
    }
    if (result.report.state === 'partial') {
      savedSetNotice = partialSetMessage(result.report.count, result.report.partialReason);
    }
    savedSetReceived = true;
    elements.run.textContent = 'Run a new set';
    showNotice(savedSetNotice);
    const report = result.report;
    $('#week-state').textContent = `Set of ${report.weekStart} · version ${report.version}`;
    latestWeek = {
      id: report.weekId,
      version: report.version, week_start: report.weekStart, state: report.state,
      partialReason: report.partialReason,
      problems: report.problems.map((problem) => ({ ...problem, gate_facts: problem.gateFacts, lead_article: problem.leadArticle })),
    };
    elements.cards.replaceChildren();
    for (const problem of latestWeek.problems) renderCard(problem);
    const reportWeek = {
      id: report.weekId, version: report.version,
      state: report.state, partialReason: report.partialReason,
      week_start: report.weekStart,
      search_queries: report.searchQueries,
      roleCounts: report.roleCounts,
      intentCounts: report.intentCounts,
      dropCounts: report.dropCounts,
      problems: report.problems.map((problem) => ({
        ...problem, gate_facts: problem.gateFacts, lead_article: problem.leadArticle,
      })),
    };
    showReport(reportWeek);
    $('#report-lanes').textContent = `Lanes: Novel ${report.lanes.Novel}, Interest ${report.lanes.Interest}, Project ${report.lanes.Project}.`;
    $('#report-geos').textContent = `Places: ${report.geographies.join(', ')}.`;
    $('#query-privacy').textContent = `Privacy check: ${report.profileTextInSearchQueries ? 'fail' : 'pass'}. Profile text was not included in search queries.`;
    latestWeek = reportWeek;
    currentWeekReadOnly = false;
    elements.run.disabled = false;
    await loadWeekList(report.weekId);
    await loadSettings();
    const saved = await request('/api/weeks/latest');
    latestWeek = saved.week;
    renderWeek(latestWeek);
    await refreshQueue();
    showNotice(savedSetNotice);
  } catch (error) {
    if (savedSetReceived) {
      showNotice(savedSetNotice);
      elements.run.disabled = false;
      elements.run.textContent = 'Run a new set';
      return;
    }
    const outcome = error.outcome || {};
    let reason = outcome.error;
    if (error.name === 'TimeoutError' || error.name === 'AbortError' || !outcome.outcome) {
      reason = 'The server did not give an answer. Check your connection, then try the run again.';
    }
    if (outcome.outcome === 'pool_failure') {
      const counts = outcome.counts || {};
      const searchReason = counts.searchesFailed > 0
        ? `${counts.searchesFailed} of ${counts.searchesAttempted} searches failed. The run needs recent sources.`
        : '';
      const placeReason = counts.places < 3
        ? `We found sources in ${counts.places} of the 3 places a set needs.`
        : '';
      reason = [placeReason, searchReason].filter(Boolean).join(' ')
        || 'There were not enough recent articles for a set. Try again later.';
      if (!/try again|wait|ask an administrator/i.test(reason)) reason += ' Try again later.';
    }
    if (outcome.outcome === 'floor_failure') {
      const counts = outcome.counts || {};
      const problemReason = counts.valid < 4
        ? `The run found ${counts.valid || 0} valid problems. A set needs 4.`
        : '';
      const placeReason = counts.places < 3
        ? `The run found sources in ${counts.places || 0} of the 3 places a set needs.`
        : '';
      reason = [problemReason, placeReason, 'Try again later.'].filter(Boolean).join(' ');
    }
    showNotice(reason || 'The server did not give an answer. Check your connection, then try the run again.');
    if (outcome.outcome === 'pool_failure' && outcome.counts) {
      const counts = outcome.counts;
      elements.notice.append(document.createElement('br'), document.createTextNode(`Last attempt: ${counts.searchesFailed} of ${counts.searchesAttempted} searches failed, ${counts.articles} articles, ${counts.places} places.`));
    }
    showLastAttemptNotice(elements.notice, outcome.lastAttempt || error.lastAttempt);
    elements.run.disabled = false;
    elements.run.textContent = 'Run a new set';
  } finally {
    clearTimeout(runTimer);
  }
}

async function setup() {
  const status = await fetch('/api/status').then((response) => response.json()).catch(() => ({}));
  if (!window.APP_CONFIG?.clerkPublishableKey || !window.Clerk) {
    loadHomeShowcase();
    return;
  }
  clerk = window.Clerk;
  await clerk.load();
  const refresh = async () => {
    if (!clerk.user) {
      loadedUserId = null;
      elements.app.hidden = true;
      elements.signIn.hidden = true;
      elements.publicHome.hidden = false;
      elements.appHeader.hidden = true;
      loadHomeShowcase();
      const link = $('#public-sign-in');
      link.href = clerk.buildSignInUrl({ redirectUrl: window.location.origin });
      link.textContent = 'Sign in';
      return;
    }
    $('#delete-done')?.remove();
    elements.signIn.hidden = true;
    elements.publicHome.hidden = true;
    elements.appHeader.hidden = false;
    if (!$('#app-tagline')) {
      const tagline = document.createElement('p');
      tagline.id = 'app-tagline';
      tagline.className = 'eyebrow';
      tagline.textContent = 'Your Kind of Change';
      elements.appHeader.querySelector('.eyebrow').after(tagline);
    }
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
          profileForEdit = data.profile || {};
          elements.profileStart.hidden = false;
          elements.profileEdit.hidden = true;
          elements.profileView.hidden = true;
          elements.week.hidden = true;
          setPageHeading('Start with your profile');
        } catch (error) { showNotice(error.message); }
      });
      $('.account-row').prepend(edit);
    }
    if (accountChanged) await loadAccount();
    if (!status.database) showNotice('The database is not set up yet.');
    else if (!status.generation) showNotice('The AI provider is not set up yet.');
  };
  $('#sign-out').addEventListener('click', () => clerk.signOut());
  $('#profile-template').value = profileTemplate;
  $('#profile-path-form').addEventListener('click', () => {
    showProfileEditor(profileForEdit || {});
    showNotice('Fill in the fields, then save your profile.');
  });
  $('#profile-path-overview').addEventListener('click', () => {
    $('#profile-source').value = '';
    $('#profile-overview-path').hidden = false;
    $('#profile-source').focus();
  });
  $('#copy-profile-template').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(profileTemplate); showNotice('Template copied.'); }
    catch { showNotice('Copy is not available here. Select and copy the template text.'); }
  });
  elements.draft.addEventListener('click', onDraft);
  $('#add-profile-file').addEventListener('click', () => $('#profile-file-input').click());
  $('#profile-file-input').addEventListener('change', (event) => { const file = event.target.files?.[0]; if (file) stagedProfileFiles.push(file); event.target.value = ''; renderStagedProfileFiles(); });
  $('#add-profile-text').addEventListener('click', () => { $('#profile-text-value').value = ''; $('#profile-text-editor').hidden = false; $('#profile-text-value').focus(); });
  $('#cancel-profile-text').addEventListener('click', () => { $('#profile-text-editor').hidden = true; });
  $('#save-profile-text').addEventListener('click', () => { const text = $('#profile-text-value').value.trim(); if (!text) return showNotice('Add text before you save it.'); stagedProfileFiles.push(new File([text], 'Pasted text.txt', { type: 'text/plain' })); $('#profile-text-editor').hidden = true; renderStagedProfileFiles(); });
  $('#harvest-profile-files').addEventListener('click', onHarvestProfileFiles);
  $('#profile-form').addEventListener('submit', onSaveProfile);
  $('#edit-source').addEventListener('click', () => {
    elements.profileEdit.hidden = true;
    elements.profileStart.hidden = false;
    elements.source.value = '';
    setPageHeading('Start with your profile');
  });
  elements.run.addEventListener('click', onRun);
  elements.share.addEventListener('input', updateProfileShareLabel);
  elements.saveSettings.addEventListener('click', saveSettings);
  $('#appearance-header').addEventListener('change', (event) => saveAppearance(event.target.value));
  document.querySelectorAll('input[name="appearance"]').forEach((input) => input.addEventListener('change', (event) => saveAppearance(event.target.value)));
  const deleteStart = $('#start-delete-data');
  const deleteConfirm = $('#delete-data-confirm');
  deleteStart.addEventListener('click', () => { deleteConfirm.hidden = false; deleteStart.hidden = true; });
  $('#cancel-delete-data').addEventListener('click', () => { deleteConfirm.hidden = true; deleteStart.hidden = false; });
  $('#confirm-delete-data').addEventListener('click', async (event) => {
    const confirmButton = event.currentTarget;
    confirmButton.disabled = true;
    try {
      const result = await request('/api/me/data', { method: 'DELETE' });
      const done = document.createElement('p');
      done.id = 'delete-done';
      done.className = 'quiet';
      done.setAttribute('role', 'status');
      done.textContent = result.message;
      elements.signIn.append(done);
      await clerk.signOut();
    } catch (error) {
      confirmButton.disabled = false;
      showNotice(error.message);
    }
  });
  elements.setSelect.addEventListener('change', () => selectSet(elements.setSelect.value).catch((error) => showNotice(error.message)));
  elements.navigation.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => {
    const view = button.dataset.view;
    if (view === 'ideas') openIdeas();
    else if (view === 'graph') openGraph().catch((error) => showNotice(error.message));
    else if (view === 'backlog') openBacklog();
    else if (view === 'gauge') openGauge();
    else if (view === 'profile') openProfile().catch((error) => showNotice(error.message));
    else if (view === 'projects') openProjects();
    else if (view === 'settings') { showView(view); loadSettings().catch((error) => showNotice(error.message)); }
    else showView(view);
  }));
  $('#projects-offer-add').addEventListener('click',()=>renderProjectForm());
  $('#projects-offer-skip').addEventListener('click',async()=>{try{await request('/api/projects/offer/seen',{method:'POST',body:'{}'});projectsOfferSeen=true;elements.projectsOffer.hidden=true;}catch(error){showNotice(error.message);}});
  elements.profileShareOffer.querySelector('[data-open-settings]')?.addEventListener('click',(event)=>{event.preventDefault();showView('settings');loadSettings().catch((error)=>showNotice(error.message));});
  elements.ideaSearch.addEventListener('input', () => renderIdeas(ideaClusters));
  elements.graphSearch.addEventListener('input', renderGraph);
  elements.graphTags.addEventListener('change', renderGraph);
  elements.graphStatus.addEventListener('change', renderGraph);
  elements.clearIdeaFilter.addEventListener('click', () => { elements.ideaSearch.value = ''; ideaTags.clear(); ideaIntentFilter = ''; openIdeas(); });
  clerk.addListener(() => refresh());
  await refresh();
}
let homeShowcaseLoaded = false;
async function loadHomeShowcase() {
  if (homeShowcaseLoaded) return;
  homeShowcaseLoaded = true;
  try {
    const response = await fetch('/showcase/home');
    if (!response.ok) return;
    const markup = await response.text();
    if (!markup.trim()) return;
    $('#home-showcase-cards').innerHTML = markup;
    $('#home-showcase').hidden = false;
    document.querySelectorAll('#public-home .example-link').forEach((link) => { link.hidden = false; });
  } catch {}
}

setup().catch((error) => {
  console.error(`App startup failed (${error?.name || 'Error'}).`);
  $('#setup-state').hidden = false;
  $('#setup-state').textContent = 'The app could not start. Reload this page to try again.';
});
