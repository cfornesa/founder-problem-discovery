async function startHome() {
  const link = document.querySelector('#public-sign-in');
  link.href = '/app';
  loadHomeShowcase();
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
