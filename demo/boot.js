// Runs before Rockpool in the website demo. Stands in for what only the extension has.
(() => {
  for (const s of ['localStorage', 'sessionStorage']) try { window[s].setItem('rp:t', 1); window[s].removeItem('rp:t'); }
  catch { const m = new Map(); Object.defineProperty(window, s, { value: { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear() } }); }
  const apps = ['notes', 'paint', 'pixel', 'beats', 'crabhop', 'widgets', 'settings'];
  // Everyone trying the demo is one made-up person, already signed in, so there is no setup to sit through.
  for (const k of ['rp:settings', 'rp:session', 'rp:begun', 'rp:demo', 'rp:files', 'rpp:draft']) localStorage.removeItem(k); // from older demos
  localStorage.setItem('rpp:users', JSON.stringify([{ id: 'demo', name: 'Demo', avatar: 'crab' }])); localStorage.setItem('rpp:current', 'demo');
  if (!localStorage.getItem('rpp:demo:settings')) localStorage.setItem('rpp:demo:settings', JSON.stringify({ name: 'Demo', theme: 'light', restore: false, pins: apps, deskApps: ['paint', 'beats', 'crabhop'] }));
  if (!sessionStorage.getItem('rpp:demo:in')) { sessionStorage.setItem('rpp:demo:in', '1'); sessionStorage.setItem('rpp:unlocked', 'demo'); }
  // Don't take the keyboard from the page until someone clicks into the demo.
  const focus = HTMLElement.prototype.focus; HTMLElement.prototype.focus = function () {};
  addEventListener('pointerdown', () => { HTMLElement.prototype.focus = focus; }, { once: true, capture: true });
  const CRAB = ['................', '................', '..rr........rr..', '.rr.r......r.rr.', '.rrr........rrr.', '..rr..k..k..rr..', '...r..k..k..r...', '...rrrrrrrrrr...', '..rroorrrroorr..', '..rrrrrrrrrrrr..', '..rrrrkkkkrrrr..', '...rrrrrrrrrr...', '..r.rr.rr.rr.r..', '.r..r..rr..r..r.', '................', 'ssssssssssssssss'];
  const up = CRAB.map((r, i) => i === 2 ? '.rr..........rr.' : i === 3 ? 'rr.r........r.rr' : i === 4 ? 'rrr..........rrr' : i === 13 ? '..r.r..rr..r.r..' : r), C = { r: '#d9405f', o: '#f08d73', k: '#12313a', s: '#f3dc8f' }, px = f => [...f.join('')].map(c => C[c] || '');
  window.rpDemo = {
    apps,
    leave: () => import('./js/core/ui.js').then(m => m.toast('Links and web searches open once Rockpool is installed.')),
    async seed({ wm, fs, set, first }) {
      for (const n of await fs.list('desktop')) if (n.name === 'Welcome.txt') await fs.erase(n.id); // no text editor in the demo
      if (first) { await set('pixel', { n: 16, frames: [px(CRAB), px(up)], fps: 3 }); await set('notes', [{ id: 'hi', text: 'A small demo: 7 of 66 apps.\nDrag things around!', color: '#f3dc8f', pinned: true, at: Date.now() }]); }
      const w = Math.min(650, innerWidth * .56), h = Math.min(500, innerHeight * .74);
      if (!new URLSearchParams(location.search).has('bare')) await wm.launch('pixel', {}, { box: { x: innerWidth - w - 26, y: innerHeight - h - 22, w, h } });
      addEventListener('message', e => { if (e.source === parent && e.data?.open) { HTMLElement.prototype.focus = focus; wm.launch(String(e.data.open)); } });
      parent.postMessage({ rockpool: 'ready' }, '*');
    }
  };
})();
