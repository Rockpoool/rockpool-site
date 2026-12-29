import * as fs from './core/fs.js';
import * as wm from './core/wm.js';
import * as shell from './core/shell.js';
import * as wall from './core/wallpaper.js';
import * as widgets from './core/widgets.js';
import * as routines from './core/routines.js';
import * as extras from './core/extras.js';
import { setup } from './core/setup.js';
import { signIn, lock, signOut } from './core/login.js';
import { unlocked, setUnlocked } from './core/people.js';
import { fillIcons } from './core/sites.js';
import { adoptAlarms } from './core/ext.js';
import { sayAdded } from './core/savecode.js';
import { set, settings, bus, saveSettings, emit } from './core/db.js';

const html = document.documentElement;
bus.addEventListener('settings', () => RP.dress(settings)); // first, so every other listener sees the new look
wall.setCovered(() => html.dataset.state === 'on' && !html.classList.contains('asleep') && wm.wins.some(w => w.snap === 'max' && !w.min && w.desk === wm.state.desk));
wall.start(); extras.night();
globalThis.rockpool = { wm, fs, shell, widgets, settings, saveSettings, lock, signOut };

let fresh = false;
// A Rockpool 1 desktop with no settings saved still has its files. Find them before offering setup.
if (RP.setup && !localStorage.getItem('rpp:users') && !localStorage.getItem('rpp:moved') && (await indexedDB.databases?.() || []).some(d => d.name === 'rockpool')) { localStorage.removeItem('rpp:draft'); localStorage.setItem('rp:begun', '1'); location.reload(); await new Promise(() => {}); }
const grown = localStorage.getItem('rpp:came-from-1'); // just updated from Rockpool 1: straight in, nothing to fill in
if (grown) { localStorage.removeItem('rpp:came-from-1'); await setUnlocked(RP.uid); }
if (RP.setup) { await fs.init(); await setup(); fresh = true; }
else if (RP.uid === 'guest' ? await unlocked() !== 'guest' : await unlocked() !== RP.uid) { await signIn(); fresh = true; }
else await setUnlocked(RP.uid);
html.dataset.state = 'on';

await fs.init();
const first = !RP.store.getItem('begun');
if (first) {
  RP.store.setItem('begun', '1');
  if (!(await fs.list('desktop')).length) await fs.create('desktop', 'Welcome.txt', `Welcome to Rockpool, ${settings.name || 'friend'}.

Press Ctrl K to find anything, do a sum, or type "note buy milk".
Alt Q shows every window and all four desktops.
Alt L locks the screen. Your picture in the dock has sleep and switching too.
Rest on a window's maximise button for more layouts.
Press Space on a file for a quick look.
Right-click the desktop to add widgets.

Everything you make is stored in this browser on this computer.
Settings has a save code with everything in it. Copy it before you remove Rockpool or clear your browser's data.
`, 'text/plain');
}
shell.start(); widgets.start(); routines.start(); extras.start();
fillIcons();
await wm.restore();
if (fresh) { emit('sound', 'sign'); routines.signedIn(); }
await rpDemo.seed({ wm, fs, set, first });
html.dataset.ready = '1';
sayAdded();
if (grown) { await adoptAlarms(); for (const w of wm.wins.filter(w => w.app.id === 'guide')) await wm.close(w, true); wm.launch('guide', { grown: true }); }
