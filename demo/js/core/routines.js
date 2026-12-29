// "When this happens, do that." Runs in whichever Rockpool tab is on screen.
import { get, settings, saveSettings } from './db.js';
import { day, pad, toast } from './ui.js';
import * as wm from './wm.js';
import { find } from './registry.js';
import { notice } from './shell.js';
export const DO = { open: 'Open an app', wall: 'Change wallpaper', theme: 'Switch light or dark', say: 'Show a message', quiet: 'Do not disturb', desk: 'Go to a desktop', close: 'Close all windows' };
export async function perform(r) {
  for (const a of r.steps) try {
    if (a.do === 'open' && find(a.what)) await wm.launch(a.what, {}, a.snap ? { snap: a.snap } : {});
    if (a.do === 'wall') saveSettings({ wall: a.what }); if (a.do === 'theme') saveSettings({ theme: a.what }); if (a.do === 'say') notice(r.name, a.what); if (a.do === 'quiet') saveSettings({ quiet: a.what === 'on' }); if (a.do === 'desk') wm.goDesk(+a.what); if (a.do === 'close') for (const w of [...wm.wins]) await wm.close(w);
  } catch (e) { toast(`${r.name}: ${e.message}`); }
}
const ran = () => { try { return JSON.parse(RP.store.getItem('ran')) || {}; } catch { return {}; } };
async function tick() {
  if (document.hidden || document.documentElement.dataset.state !== 'on') return; const n = new Date(), now = `${pad(n.getHours())}:${pad(n.getMinutes())}`, done = ran();
  for (const r of await get('routines', [])) { if (!r.on || r.when !== 'time' || r.time !== now || !(r.days || [0, 1, 2, 3, 4, 5, 6]).includes(n.getDay())) continue; const k = day() + now; if (done[r.id] === k) continue; done[r.id] = k; RP.store.setItem('ran', JSON.stringify(done)); await perform(r); }
}
export async function signedIn() { for (const r of await get('routines', [])) if (r.on && r.when === 'signin') await perform(r); }
export const start = () => { setInterval(tick, 10000); };
