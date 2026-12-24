const $ = (selector) => document.querySelector(selector);
let clerk;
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


let pendingLogo = '';
let loadedLogo = '';
let logoError = '';
let logoReading = false;
let logoReadVersion = 0;
const logoTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'];
function showLogoPreview(stored) {
  const preview = $('#content-logo-preview');
  preview.hidden = !stored;
  if (stored) preview.src = stored === true ? '/site-logo' : stored;
  else preview.removeAttribute('src');
}
function readLogoFile(event) {
  const file = event.target.files[0];
  const version = ++logoReadVersion;
  logoReading = false;
  logoError = '';
  if (!file) return;
  const status = $('#home-content-status');
  if (!logoTypes.includes(file.type)) {
    logoError = 'Choose a PNG, JPEG, WebP, GIF, or SVG image.';
    status.textContent = logoError;
    return;
  }
  const reader = new FileReader();
  logoReading = true;
  reader.onload = () => {
    if (version !== logoReadVersion) return;
    logoReading = false;
    const value = String(reader.result);
    if (value.length > 350000 || !value.startsWith(`data:${file.type};base64,`)) {
      logoError = 'The logo is too large. Choose an image under about 0.25 MB.';
      status.textContent = logoError;
      return;
    }
    pendingLogo = value;
    showLogoPreview(value);
    status.textContent = '';
  };
  reader.onerror = () => {
    if (version !== logoReadVersion) return;
    logoReading = false;
    logoError = 'The logo could not be read. Choose the file again.';
    status.textContent = logoError;
  };
  reader.readAsDataURL(file);
}
function removeLogo() {
  ++logoReadVersion;
  logoReading = false;
  logoError = '';
  pendingLogo = '';
  $('#content-logo').value = '';
  showLogoPreview(false);
  $('#home-content-status').textContent = '';
}

async function saveHomeEditor(event) {
  event.preventDefault();
  const status = $('#home-content-status');
  const button = event.currentTarget.querySelector('button[type="submit"]');
  if (logoReading || logoError) {
    status.textContent = logoError || 'Wait for the logo to finish loading.';
    return;
  }
  const fields = {
    heroTitle: $('#content-hero-title').value,
    tagline: $('#content-tagline').value,
    introText: $('#content-intro').value,
    showcaseLinkText: $('#content-showcase-link').value,
    showcaseOn: String($('#content-showcase-on').checked),
    appearance: $('#content-appearance').value,
    logo: pendingLogo,
    logoDisplay: $('#content-logo-display').value,
  };
  button.disabled = true;
  status.textContent = '';
  try {
    await request('/api/site-content', { method: 'POST', body: JSON.stringify(fields) });
    status.textContent = fields.logo === loadedLogo
      ? 'Home page text saved.'
      : fields.logo ? 'Home page text saved. Logo updated.' : 'Home page text saved. Logo removed.';
    loadedLogo = fields.logo;
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

async function startAdmin() {
  const note = $('#admin-note');
  const message = $('#admin-note-text');
  const panel = $('#home-content-panel');
  const unavailable = 'Sign-in is not available on this page. Open the dashboard to sign in.';
  if (!window.APP_CONFIG?.clerkPublishableKey || !window.Clerk) {
    message.textContent = unavailable;
    return;
  }
  clerk = window.Clerk;
  try {
    await clerk.load();
  } catch {
    message.textContent = unavailable;
    return;
  }
  if (!clerk.user) {
    message.textContent = 'Sign in with the admin account to use this page.';
    const link = document.createElement('a');
    link.href = '/app';
    link.textContent = 'Open dashboard';
    note.append(link);
    return;
  }
  try {
    const content = await request('/api/site-content');
    $('#content-hero-title').value = content.heroTitle;
    $('#content-tagline').value = content.tagline;
    $('#content-intro').value = content.introText;
    $('#content-showcase-link').value = content.showcaseLinkText;
    $('#content-showcase-on').checked = content.showcaseOn === 'true';
    $('#content-appearance').value = content.appearance;
    pendingLogo = content.logo;
    loadedLogo = content.logo;
    $('#content-logo').value = '';
    $('#content-logo-display').value = content.logoDisplay;
    showLogoPreview(Boolean(content.logo));
    $('#home-content-status').textContent = '';
    note.hidden = true;
    panel.hidden = false;
  } catch {
    message.textContent = 'This page is for the site admin. Your account cannot open the site controls.';
  }
}
$('#home-content-form').addEventListener('submit', saveHomeEditor);
$('#content-logo').addEventListener('change', readLogoFile);
$('#remove-content-logo').addEventListener('click', removeLogo);
startAdmin();
