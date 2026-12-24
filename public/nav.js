document.addEventListener('DOMContentLoaded', () => {
  const shell = document.querySelector('.site-navigation');
  if (!shell) return;
  const brand = shell.querySelector('.site-brand');
  const menu = shell.querySelector('.site-menu');
  const toggle = shell.querySelector('.site-menu-toggle');
  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
  });

  fetch('/api/home-content').then(response => response.ok ? response.json() : null).then(content => {
    if (!content) return;
    const name = 'My Own Making';
    if (content.hasLogo !== 'true' || !['logo', 'both'].includes(content.logoDisplay)) {
      brand.textContent = name;
      return;
    }
    const image = document.createElement('img');
    image.src = '/site-logo';
    image.alt = name;
    brand.replaceChildren(image);
    if (content.logoDisplay === 'both') brand.append(document.createTextNode(name));
  }).catch(() => {});

  function addItem(label, href, action) {
    const item = document.createElement('li');
    const control = document.createElement(action ? 'button' : 'a');
    control.textContent = label;
    if (action) {
      control.type = 'button';
      control.addEventListener('click', action);
    } else {
      control.href = href;
    }
    item.append(control);
    menu.append(item);
  }

  let probeUser;
  let probe;
  let renderVersion = 0;
  async function render(clerk) {
    const version = ++renderVersion;
    menu.replaceChildren();
    addItem('Home', '/');
    addItem('Showcase', '/showcase');
    const user = clerk?.user;
    if (!user) {
      addItem('Sign in', '/app');
      return;
    }
    addItem('Dashboard', '/app');
    if (probeUser !== user.id) {
      probeUser = user.id;
      probe = fetch('/api/site-content').then(response => response.status === 200).catch(() => false);
    }
    const admin = await probe;
    if (version !== renderVersion || clerk.user !== user) return;
    if (admin) addItem('Admin', '/admin');
    addItem('Sign out', null, async () => {
      await clerk.signOut();
      window.location.assign('/');
    });
  }

  render(null);
  if (!window.APP_CONFIG?.clerkPublishableKey || !window.Clerk) return;
  const clerk = window.Clerk;
  clerk.load().then(() => {
    clerk.addListener(() => render(clerk));
    render(clerk);
  }).catch(() => {});
});
