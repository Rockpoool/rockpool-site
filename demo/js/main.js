import * as fs from './core/fs.js';
import * as wm from './core/wm.js';
import * as shell from './core/shell.js';
import * as wall from './core/wallpaper.js';
import { fillIcons } from './core/sites.js';
import { check } from './core/updates.js';
import { settings, set, saveSettings } from './core/db.js';

wall.setCovered(() => wm.wins.some(w => w.snap === 'max' && !w.min && w.desk === wm.state.desk));
wall.start();
const first = await fs.init();
if (first) {
  await fs.create('desktop', 'Welcome.txt', `Welcome to Rockpool.

Press Ctrl K to find any app, file or website.
Drag files from your computer straight onto the desktop.
Drag a window to a screen edge to snap it.
Alt 1 to Alt 4 switch between four desktops.

Everything you make is stored in this browser on this computer.
Settings has a backup button. Use it before you clear Chrome's or Edge's data or remove Rockpool.
`, 'text/plain');
  await set('notes', [{ id: fs.uid(), text: 'Double-click me to edit.\nDrag me anywhere.', color: '#f3dc8f', pinned: true, at: Date.now() }]);
}
// Version 1.0 shipped with an example spreadsheet. Bin it once, but only if it was never edited.
if (!localStorage.getItem('rp:no-sample')) {
  const sample = JSON.stringify({ cells: { A1: 'Item', B1: 'Budget', C1: 'Spent', D1: 'Left', A2: 'Food', B2: '320', C2: '214.5', D2: '=B2-C2', A3: 'Travel', B3: '90', C3: '61', D3: '=B3-C3', A4: 'Fun', B4: '120', C4: '140', D4: '=B4-C4', A6: 'Total', B6: '=SUM(B2:B4)', C6: '=SUM(C2:C4)', D6: '=B6-C6' } });
  for (const n of await fs.list('documents')) if (n.name === 'Household budget.sheet' && await n.blob.text() === sample) await fs.trash(n.id);
  localStorage.setItem('rp:no-sample', '1');
}
shell.start();
fillIcons();
await wm.restore();
await rpDemo.seed({ wm, fs, set, first });
globalThis.rockpool = { wm, fs, shell, settings, saveSettings };
document.documentElement.dataset.ready = '1';
if (!first) check();
