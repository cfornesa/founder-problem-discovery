async function startHome() {
  const link = document.querySelector('#public-sign-in');
  link.href = '/app';
  if (await loadHomeContent()) loadHomeShowcase();
  if (!window.APP_CONFIG?.clerkPublishableKey || !window.Clerk) return;
  const clerk = window.Clerk;
  await clerk.load();
  const refresh = () => {
    link.textContent = clerk.user ? 'Dashboard' : 'Sign in';
    link.href = clerk.user ? '/app' : clerk.buildSignInUrl({ signInForceRedirectUrl: new URL('/app', window.location.origin).href });
  };
  clerk.addListener(refresh);
  refresh();
}

async function loadHomeContent() {
  try {
    const response = await fetch('/api/home-content');
    if (!response.ok) return true;
    const content = await response.json();
    const fields = [
      ['#public-home-title', content.heroTitle],
      ['#home-tagline', content.tagline],
      ['#home-intro', content.introText],
      ['#home-showcase-link', content.showcaseLinkText],
      ['#home-showcase-bottom-link', content.showcaseLinkText],
    ];
    if (fields.some(([, value]) => typeof value !== 'string') || !['true', 'false'].includes(content.showcaseOn)) return true;
    for (const [selector, value] of fields) document.querySelector(selector).textContent = value;
    if (content.showcaseOn === 'false') {
      document.querySelector('#home-showcase').hidden = true;
      document.querySelectorAll('#public-home .example-link').forEach((link) => { link.hidden = true; });
      return false;
    }
  } catch {}
  return true;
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
    document.querySelector('#home-showcase-cards').innerHTML = markup;
    document.querySelector('#home-showcase').hidden = false;
    document.querySelectorAll('#public-home .example-link').forEach((link) => { link.hidden = false; });
  } catch {}
}

startHome().catch(() => {});
