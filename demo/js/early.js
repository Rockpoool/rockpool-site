// Runs before anything else: works out who this tab belongs to, then paints in their colours straight away.
// Every person has their own settings (localStorage, "rpp:<id>:") and their own database.
(() => {
  const L = localStorage, json = (k, d) => { try { return JSON.parse(L.getItem(k)) ?? d; } catch { return d; } };
  const users = json('rpp:users', []); let uid = L.getItem('rpp:draft'), setup = !!uid;
  if (!uid) { uid = L.getItem('rpp:current'); if (uid !== 'guest' && !users.some(u => u.id === uid)) uid = users[0]?.id; }
  const old1 = Object.keys(L).filter(k => k.startsWith('rp:')), moved = L.getItem('rpp:moved'); // set once that desktop has been deleted
  if (moved) old1.forEach(k => L.removeItem(k));
  if (!uid && !moved && old1.length) {
    uid = 'home'; const old = json('rp:settings', {}), me = { id: uid, name: (old.name || '').trim() || 'Me', avatar: 'crab' };
    L.setItem('rpp:users', JSON.stringify([me])); L.setItem('rpp:current', uid); L.setItem('rpp:came-from-1', '1'); L.setItem('rp:begun', '1');
  }
  if (!uid) { uid = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); L.setItem('rpp:draft', uid); setup = true; }
  // Anyone from before Rockpool 2 is "home". Their things stay exactly where Rockpool 1 kept them.
  const pre = uid === 'home' ? 'rp:' : `rpp:${uid}:`;
  globalThis.RP = { uid, setup, pre, json, db: id => id === 'home' ? 'rockpool' : 'rockpool-plus:' + id, store: { getItem: k => L.getItem(pre + k), setItem: (k, v) => L.setItem(pre + k, v), removeItem: k => L.removeItem(pre + k) } };
  const s = json(pre + 'settings', {}), d = document.documentElement;
  RP.dress = s => {
    d.dataset.theme = s.theme === 'dark' || ((!s.theme || s.theme === 'auto') && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    d.dataset.dock = s.dock || 'left'; d.dataset.pack = s.pack || 'tide'; d.dataset.corners = s.corners || 'soft'; d.dataset.font = s.font || 'onest';
    d.toggleAttribute('data-autohide', !!s.autohide); d.toggleAttribute('data-glass', !!s.glass);
    d.style.setProperty('--accent', s.accent || '#d4355b');
  };
  RP.dress(s); d.dataset.state = 'wait';
})();
