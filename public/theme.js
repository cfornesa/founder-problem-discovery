try {
  const raw = document.querySelector('meta[name="site-appearance"]')?.content;
  const appearance = ['day', 'night', 'system'].includes(raw) ? raw : 'system';
  const dark = appearance === 'night'
    || (appearance === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'night' : 'day';
} catch {
  document.documentElement.dataset.theme = 'day';
}
