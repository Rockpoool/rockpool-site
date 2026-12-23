// Applies the theme before first paint so a new tab never flashes the wrong colours.
(() => {
  let s = {};
  try { s = JSON.parse(localStorage.getItem('rp:settings')) || {}; } catch {}
  const d = document.documentElement;
  const dark = s.theme === 'dark' || ((!s.theme || s.theme === 'auto') && matchMedia('(prefers-color-scheme: dark)').matches);
  d.dataset.theme = dark ? 'dark' : 'light';
  d.dataset.dock = s.dock || 'left';
  d.toggleAttribute('data-autohide', !!s.autohide);
  if (s.accent) d.style.setProperty('--accent', s.accent);
})();
