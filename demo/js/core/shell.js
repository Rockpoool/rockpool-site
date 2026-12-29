import { h, icon, ibtn, menu, toast, prompt, clamp, upload, pad, empty, btn, seg, copyText } from './ui.js';
import { bus, emit, settings, saveSettings, get, set } from './db.js';
import * as fs from './fs.js';
import * as wm from './wm.js';
import { APPS, installed, find, setPinned, onDesk, setOnDesk, CATS } from './registry.js';
import { evaluate, nice } from './expr.js';
import { commands, powerMenu, clips, symbols, peek } from './extras.js';
import { lock } from './login.js';
import { me, face } from './people.js';

const dock = document.getElementById('dock'), desk = document.getElementById('desk'), layer = document.getElementById('layer');
export const time = (d = new Date(), o = {}) => d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: !settings.clock24, ...o });

// ---------- Opening files ----------
export async function openNode(n) {
  if (n.type === 'dir') return wm.launch('files', { at: n.id });
  const app = fs.appFor(n);
  if (!app) { const { saveToDisk } = await import('./ui.js'); return toast(fs.ext(n.name) ? `No app here opens .${fs.ext(n.name)} files.` : 'No app here opens this kind of file.', { action: 'Save to computer', run: () => saveToDisk(n.blob, n.name) }); }
  return wm.launch(app, { file: n.id }, { fresh: ['music'].includes(app) ? false : true });
}
export async function importFiles(files, parent) {
  const made = [];
  for (const f of files) made.push(await fs.create(parent, f.name, f, f.type || fs.mimeOf(f.name)));
  if (files.length) toast(files.length === 1 ? `Added ${files[0].name}` : `Added ${files.length} files`);
  return made;
}
export async function trashWithUndo(ids) {
  try { for (const id of ids) await fs.trash(id); } catch (e) { return toast(e.message); }
  toast(ids.length > 1 ? `Moved ${ids.length} items to Trash` : 'Moved to Trash', { action: 'Undo', run: async () => { for (const id of ids) await fs.restore(id); } });
}

// ---------- Dock ----------
let clockEl, noteDot;
function drawDock() {
  const pins = settings.pins.map(find).filter(a => a && !settings.hidden.includes(a.id)), run = [];
  for (const w of wm.wins) if (!pins.some(p => p.id === w.app.id) && !run.some(a => a.id === w.app.id)) run.push(w.app);
  const item = app => {
    const ws = wm.wins.filter(w => w.app.id === app.id), on = ws.includes(wm.state.active);
    return h('button', { class: 'dock-app' + (ws.length ? ' open' : '') + (on ? ' on' : ''), title: app.name, 'aria-label': app.name, draggable: true, 'data-app': app.id,
      onclick: e => { if (!ws.length || e.ctrlKey && app.multi) wm.launch(app.id); else if (ws.length > 1) { const r = e.currentTarget.getBoundingClientRect(); menu(r.right + 6, r.top, [...ws.map(w => ({ label: w.title, icon: 'app-window', run: () => wm.focus(w) })), '-', app.multi && { label: 'New window', icon: 'plus', run: () => wm.launch(app.id) }]); } else on ? wm.minimize(ws[0]) : wm.focus(ws[0]); },
      onauxclick: e => { if (e.button === 1 && app.multi) wm.launch(app.id); },
      oncontextmenu: e => { e.preventDefault(); menu(e.clientX, e.clientY, appMenu(app, ws)); },
      ondragstart: e => e.dataTransfer.setData('rp/app', app.id), ondragover: e => { if (e.dataTransfer.types.includes('rp/app')) e.preventDefault(); },
      ondrop: e => { const id = e.dataTransfer.getData('rp/app'); if (!id) return; e.preventDefault(); const p = settings.pins.filter(x => x !== id), i = p.indexOf(app.id); p.splice(i < 0 ? p.length : i, 0, id); saveSettings({ pins: p }); }
    }, wm.glyph(app, 40));
  };
  const used = new Set(wm.wins.map(w => w.desk));
  const you = me();
  clockEl = h('button', { class: 'dock-clock', title: 'Date, notices and quick settings', onclick: togglePanel });
  dock.replaceChildren(
    h('button', { class: 'dock-find', title: 'Find anything (Ctrl K)', 'aria-label': 'Find anything', onclick: () => finder() }, icon('search', 20)),
    h('div', { class: 'dock-apps' }, pins.map(item), run.length ? h('hr') : null, run.map(item)),
    h('button', { class: 'dock-over', title: 'Overview (Alt Q)', 'aria-label': 'Overview', onclick: () => wm.overview() }, icon('layout-dashboard', 17)),
    h('div', { class: 'desks', role: 'group', 'aria-label': 'Desktops' }, [0, 1, 2, 3].map(n => h('button', { class: (n === wm.state.desk ? 'on ' : '') + (used.has(n) ? 'used' : ''), title: `${settings.deskNames[n] || 'Desktop ' + (n + 1)} (Alt ${n + 1})`, 'aria-label': `Desktop ${n + 1}`, onclick: () => wm.goDesk(n), ondragover: e => e.preventDefault() }))),
    clockEl, you && h('button', { class: 'dock-me', title: you.name + ': lock, sleep, switch', 'aria-label': 'Account and power', onclick: powerMenu }, face(you, 34)));
  tick();
}
export const appMenu = (app, ws = wm.wins.filter(w => w.app.id === app.id)) => [
  { label: ws.length && !app.multi ? 'Show' : ws.length ? 'New window' : 'Open', icon: 'app-window', run: () => wm.launch(app.id) },
  settings.pins.includes(app.id) ? { label: 'Unpin from dock', icon: 'pin-off', run: () => setPinned(app.id, false) } : { label: 'Pin to dock', icon: 'pin', run: () => setPinned(app.id, true) },
  onDesk(app.id) ? { label: 'Take off the desktop', icon: 'monitor', run: () => setOnDesk(app.id, false) } : { label: 'Add to desktop', icon: 'monitor', run: () => setOnDesk(app.id, true) },
  !app.core && !app.web && { label: 'Remove from Rockpool', icon: 'eye-off', run: () => { saveSettings({ hidden: [...settings.hidden, app.id] }); toast(`Removed ${app.name}`, { action: 'Undo', run: () => saveSettings({ hidden: settings.hidden.filter(x => x !== app.id) }) }); } },
  ws.length && '-', ws.length && { label: ws.length > 1 ? 'Close all' : 'Close', icon: 'x', danger: true, run: async () => { for (const w of [...ws]) await wm.close(w); } }];
function tick() {
  const d = new Date();
  clockEl?.replaceChildren(h('b', {}, time(d)), h('span', {}, d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })), notices.length ? h('i', { class: 'dot' }) : '');
}

// ---------- Side panel: date, notices, quick settings ----------
const notices = [];
export function notice(title, body) { notices.unshift({ title, body, at: new Date() }); tick(); if (settings.quiet) return; toast(title + (body ? `: ${body}` : ''), { ms: 9000 }); chime(); }
export function chime() {
  try { const a = new AudioContext(); [659, 880, 1109].forEach((f, i) => { const o = a.createOscillator(), v = a.createGain(), t = a.currentTime + i * .16; o.frequency.value = f; v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(.18, t + .02); v.gain.exponentialRampToValueAtTime(.0001, t + .9); o.connect(v).connect(a.destination); o.start(t); o.stop(t + 1); }); setTimeout(() => a.close(), 2000); } catch {}
}
async function togglePanel() {
  const old = layer.querySelector('.panel'); if (old) return old.remove();
  const today = new Date(), ev = (await get('calendar', [])).filter(e => e.date === `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const quick = (ic, label, on, run) => h('button', { class: 'quick', 'aria-pressed': String(on), onclick: () => { run(); p.remove(); togglePanel(); } }, icon(ic, 18), label);
  const dark = document.documentElement.dataset.theme === 'dark';
  const p = h('div', { class: 'panel' },
    h('h2', {}, today.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })),
    ev.length ? h('ul', { class: 'agenda' }, ev.map(e => h('li', { style: { '--c': e.color } }, h('b', {}, e.time || 'All day'), e.title))) : h('p', { class: 'dim' }, 'Nothing in your calendar today.'),
    h('div', { class: 'quicks' }, quick(dark ? 'moon' : 'sun', dark ? 'Dark' : 'Light', dark, () => saveSettings({ theme: dark ? 'light' : 'dark' })), quick('waves', 'Moving water', settings.motion, () => saveSettings({ motion: !settings.motion })),
      quick('expand', 'Full screen', !!document.fullscreenElement, () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()), quick('bell-off', 'Do not disturb', settings.quiet, () => saveSettings({ quiet: !settings.quiet })), quick('sunrise', 'Night light', settings.night === 'on', () => saveSettings({ night: settings.night === 'on' ? 'off' : 'on' })), quick('settings', 'Settings', false, () => wm.launch('settings'))),
    h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Notices'), notices.length ? btn('Clear', () => { notices.length = 0; tick(); p.remove(); togglePanel(); }, { kind: 'plain' }) : null),
    notices.length ? h('ul', { class: 'notices' }, notices.slice(0, 20).map(n => h('li', {}, h('b', {}, n.title), n.body && h('span', {}, n.body), h('time', {}, time(n.at))))) : h('p', { class: 'dim' }, 'Alarms and reminders will show here.'));
  layer.append(p);
}
addEventListener('pointerdown', e => { if (!e.target.closest?.('.panel,.dock-clock')) layer.querySelector('.panel')?.remove(); }, true);

// ---------- Finder: one box for apps, files, tabs, sums and the web ----------
// Searches always go to the search engine the person has chosen in their browser. Rockpool never picks one.
export const webSearch = (text, where = 'CURRENT_TAB') => rpDemo.leave();
export function toUrl(t) {
  t = t.trim(); if (/^https?:\/\/\S+$/i.test(t)) return t;
  return /^(localhost(:\d+)?|[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,})(:\d+)?([/?#]\S*)?$/i.test(t) ? (t.startsWith('localhost') ? 'http://' : 'https://') + t : null;
}
export async function finder(seed = '') {
  if (layer.querySelector('.finder')) return layer.querySelector('.finder').remove();
  const back = document.activeElement; let files = [], tabs = [];
  let hits = [], sel = 0;
  const box = h('input', { type: 'text', placeholder: 'Find anything, do a sum, or try “5 miles in km” or “note buy milk”', spellcheck: false, 'aria-label': 'Find anything', value: seed, oninput: draw }), out = h('div', { class: 'finder-hits' });
  const shut = () => { f.remove(); back?.focus?.({ preventScroll: true }); };
  const f = h('div', { class: 'finder', onpointerdown: e => { if (e.target === f) shut(); }, onkeydown: e => {
    if (e.key === 'Escape') shut(); else if (e.key === 'ArrowDown') sel = Math.min(sel + 1, hits.length - 1); else if (e.key === 'ArrowUp') sel = Math.max(sel - 1, 0); else if (e.key === 'Enter') { const x = hits[sel]; if (x) { shut(); x.run(); } } else return;
    e.preventDefault(); e.stopPropagation(); mark();
  } }, h('div', { class: 'finder-box' }, h('label', {}, icon('search', 22), box), out));
  const mark = () => [...out.querySelectorAll('.hit')].forEach((b, i) => { b.classList.toggle('sel', i === sel); if (i === sel) b.scrollIntoView({ block: 'nearest' }); });
  const score = (name, q) => { const n = name.toLowerCase(); return n.startsWith(q) ? 3 : n.split(/\s+/).some(w => w.startsWith(q)) ? 2 : n.includes(q) ? 1 : 0; };
  const best = (arr, key, q, n) => arr.map(x => [score(key(x), q), x]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
  function draw() {
    const q = box.value.trim(), l = q.toLowerCase(); hits = []; sel = 0; out.replaceChildren();
    const apps = installed(), appHit = a => ({ glyph: wm.glyph(a, 34), name: a.name, sub: a.desc, menu: a, run: () => wm.launch(a.id) });
    if (!q) {
      for (const c of [...CATS, 'My sites']) { const g = apps.filter(a => a.cat === c); if (!g.length) continue; out.append(h('h3', {}, c), h('div', { class: 'finder-grid' }, g.map(a => { const x = appHit(a), i = hits.push(x) - 1; return h('button', { class: 'hit tile', title: a.desc, onclick: () => { shut(); x.run(); }, oncontextmenu: e => { e.preventDefault(); menu(e.clientX, e.clientY, appMenu(a)); }, onpointermove: () => { sel = i; mark(); } }, wm.glyph(a, 46), a.name); }))); }
      return mark();
    }
    if (/\d/.test(q) && /[-+*/^%(×÷]/.test(q)) try { const v = nice(evaluate(q)); hits.push({ ic: 'calculator', name: v, sub: 'Copy the answer', run: () => copyText(v) }); } catch {}
    hits.push(...commands(q)); hits.unshift(...best(apps, a => a.name, l, 6).map(appHit));
    if (hits.length < 4 && l.length > 2) hits.push(...apps.filter(a => a.desc.toLowerCase().includes(l) && !hits.some(x => x.menu === a)).slice(0, 3).map(appHit));
    const url = toUrl(q), web = [...(url ? [{ ic: 'globe', name: 'Go to ' + q, sub: 'Opens in this tab', run: () => rpDemo.leave() }] : []), { ic: 'search', name: `Search the web for “${q}”`, sub: 'With your browser’s search engine', run: () => webSearch(q) }];
    if (url) hits.unshift(...web.splice(0, 1));
    hits.push(...best(files, n => n.name, l, 6).map(n => ({ ic: fs.iconFor(n), name: n.name, sub: n.type === 'dir' ? 'Folder' : fs.bytes(n.size), run: () => openNode(n) })));
    hits.push(...tabs.filter(t => (t.title + t.url).toLowerCase().includes(l)).slice(0, 5).map(t => ({ ic: 'panels-top-left', name: t.title, sub: 'Switch to this tab', run: () => { chrome.tabs.update(t.id, { active: true }); chrome.windows.update(t.windowId, { focused: true }); } })));
    hits.push(...web);
    out.append(...hits.map((x, i) => h('button', { class: 'hit', onclick: () => { shut(); x.run(); }, onpointermove: () => { if (sel !== i) { sel = i; mark(); } } }, x.glyph || h('span', { class: 'hit-ic' }, icon(x.ic, 19)), h('span', { class: 'hit-t' }, x.name), h('small', {}, x.sub)))); mark();
  }
  layer.append(f); draw(); box.focus();
  // The box takes keys straight away; files and open tabs join the results as they load.
  files = (await fs.all()).filter(n => n.parent !== 'trash' && n.parent !== 'root');
  try { if (await chrome.permissions.contains({ permissions: ['tabs'] })) tabs = (await chrome.tabs.query({})).filter(t => t.url && !t.url.startsWith(location.origin) && !t.url.startsWith('chrome://newtab')); } catch {}
  if (f.isConnected && box.value.trim()) { const keep = sel; draw(); sel = Math.min(keep, hits.length - 1); mark(); }
}

// ---------- Desktop icons ----------
let selected = new Set();
export function nodeMenu(n, sel = [n.id]) {
  return [{ label: 'Open', icon: 'app-window', run: () => openNode(n) },
    n.type === 'file' && { label: 'Quick look', icon: 'eye', key: 'Space', run: () => peek(n) },
    { label: fs.ext(n.name) === 'zip' ? 'Open in Archive' : 'Compress to zip', icon: 'folder-archive', run: async () => { if (fs.ext(n.name) === 'zip') return wm.launch('archive', { file: n.id }); const { zipNodes } = await import('../apps/archive.js'); try { const z = await zipNodes(sel); toast(`Made ${z.name}`); } catch (e) { toast(e.message); } } },
    n.type === 'file' && fs.kind(n) !== 'text' && ['doc', 'sheet'].includes(fs.kind(n)) && { label: 'Open in Code', icon: 'code-xml', run: () => wm.launch('code', { file: n.id }, { fresh: true }) },
    fs.kind(n) === 'image' && { label: 'Draw on it in Markup', icon: 'highlighter', run: () => wm.launch('markup', { file: n.id }, { fresh: true }) },
    fs.kind(n) === 'image' && { label: 'Edit in Paint', icon: 'brush', run: () => wm.launch('paint', { file: n.id }, { fresh: true }) },
    fs.kind(n) === 'image' && { label: 'Use as wallpaper', icon: 'image', run: () => import('./walls.js').then(m => m.addFile(n.blob, n.name)).catch(e => toast(e.message)) },
    n.type === 'file' && { label: 'Save to computer', icon: 'download', run: async () => (await import('./ui.js')).saveToDisk(n.blob, n.name) }, '-',
    { label: 'Rename', icon: 'pencil', disabled: !!fs.PLACES[n.id], run: async () => { const v = await prompt('Rename', n.name, { yes: 'Rename' }); if (v) fs.rename(n.id, v); } },
    { label: 'Duplicate', icon: 'copy', run: () => fs.copy(n.id, n.parent === 'root' ? 'documents' : n.parent) },
    { label: 'Move to Trash', icon: 'trash-2', danger: true, disabled: !!fs.PLACES[n.id], run: () => trashWithUndo(sel) }];
}
export function thumbFor(n, size) {
  if (fs.kind(n) === 'image' && n.blob && n.size < 2e7) { const u = URL.createObjectURL(n.blob); return h('img', { class: 'thumb', src: u, alt: '', draggable: false, onload: () => URL.revokeObjectURL(u), onerror: () => URL.revokeObjectURL(u) }); }
  return h('span', { class: 'node-ic k-' + fs.kind(n) }, icon(fs.iconFor(n), size));
}
export function nodeTile(n, o) {
  return h('button', { class: 'node' + (o.selected?.has(n.id) ? ' sel' : ''), draggable: true, 'data-id': n.id, title: n.name,
    onclick: e => { e.stopPropagation(); o.pick(n, e.ctrlKey || e.metaKey || e.shiftKey); }, ondblclick: () => o.open(n),
    onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); o.open(n); } if (e.key === ' ') { e.preventDefault(); peek(n); } if (e.key === 'F2' && !fs.PLACES[n.id]) prompt('Rename', n.name, { yes: 'Rename' }).then(v => v && fs.rename(n.id, v)); if (e.key === 'Delete') trashWithUndo(o.selected.has(n.id) ? [...o.selected] : [n.id]); },
    oncontextmenu: e => { e.preventDefault(); e.stopPropagation(); if (!o.selected.has(n.id)) o.pick(n); menu(e.clientX, e.clientY, o.menu ? o.menu(n) : nodeMenu(n, [...o.selected])); },
    ondragstart: e => { if (!o.selected.has(n.id)) o.pick(n); e.dataTransfer.setData('rp/nodes', JSON.stringify([...o.selected])); },
    ...(n.type === 'dir' ? dropInto(n.id) : {}) }, thumbFor(n, 26), h('span', { class: 'node-name' }, n.name), o.detail && h('small', {}, n.type === 'dir' ? '' : fs.bytes(n.size)), o.detail && h('small', {}, new Date(n.mtime).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })));
}
export function dropInto(parent) {
  const ok = e => e.dataTransfer.types.includes('rp/nodes') || e.dataTransfer.types.includes('Files');
  return { ondragover: e => { if (ok(e)) { e.preventDefault(); e.stopPropagation(); e.currentTarget.classList.add('drop'); } }, ondragleave: e => e.currentTarget.classList.remove('drop'),
    ondrop: async e => { if (!ok(e)) return; e.preventDefault(); e.stopPropagation(); e.currentTarget.classList.remove('drop'); const f = [...e.dataTransfer.files], ids = e.dataTransfer.getData('rp/nodes'); if (ids) try { for (const id of JSON.parse(ids)) await fs.move(id, typeof parent === 'function' ? parent() : parent); } catch (x) { toast(x.message); } else await importFiles(f, typeof parent === 'function' ? parent() : parent); } };
}
// ---------- Where desktop icons sit ----------
// Moved icons keep the spot they were given. The rest fill the first free places in columns.
const TILE = { w: 92, h: 96 }, STEP = { x: 98, y: 102 };
let grabbed = null; // how far into each dragged icon the pointer was
const deskArea = () => { const a = wm.area(), d = settings.dock; return settings.autohide ? { x: d === 'left' ? 80 : 0, y: d === 'top' ? 80 : 0, w: innerWidth - (d === 'bottom' || d === 'top' ? 0 : 80), h: innerHeight - (d === 'bottom' || d === 'top' ? 80 : 0) } : a; };
function layout(ids) {
  const a = deskArea(), free = wm.area(), at = {}, taken = [];
  for (const id of ids) { const p = settings.deskPos[id]; if (p) taken.push(at[id] = { x: clamp(p.x, free.x, free.x + free.w - TILE.w), y: clamp(p.y, free.y, free.y + free.h - 70) }); }
  const rows = Math.max(1, Math.floor((a.h - 26) / STEP.y)); let n = 0;
  for (const id of ids) while (!at[id]) {
    const p = { x: a.x + 14 + Math.floor(n / rows) * STEP.x, y: a.y + 16 + (n % rows) * STEP.y }; n++;
    if (n > 600 || !taken.some(t => Math.abs(t.x - p.x) < TILE.w - 12 && Math.abs(t.y - p.y) < TILE.h - 14)) at[id] = p;
  }
  return at;
}
const deskIds = () => [...desk.querySelectorAll('.node')].map(t => t.dataset.id);
// Saving one move fixes every icon where it is, so the others don't shuffle up to fill the gap.
function place(moves) {
  const now = layout(deskIds());
  for (const [id, p] of Object.entries(moves)) now[id] = { x: Math.round(p.x), y: Math.round(p.y) };
  saveSettings({ deskPos: now });
}
const dropSpots = (ids, e) => Object.fromEntries(ids.map((id, i) => { const g = grabbed?.[id] || { x: TILE.w / 2 - i * 22, y: 30 - i * 22 }; return [id, { x: e.clientX - g.x, y: e.clientY - g.y }]; }));
function tidy() { const old = settings.deskPos; saveSettings({ deskPos: {} }); toast('Icons tidied', { action: 'Undo', run: () => saveSettings({ deskPos: old }) }); }
// A label sitting on the big white clock needs its own background to be readable.
const onClock = p => settings.wall !== 'photo' && (settings.bigClock || settings.showDate) && Math.abs(p.x + TILE.w / 2 - innerWidth / 2) < Math.min(innerWidth * .235, innerHeight * .42) * 1.5 && p.y > innerHeight * .2 && p.y < innerHeight * .68;

async function drawDesk() {
  const nodes = await fs.list('desktop'), notes = (await get('notes', [])).filter(n => n.pinned);
  selected = new Set([...selected].filter(id => nodes.some(n => n.id === id)));
  const o = { selected, open: openNode, pick(n, add) { if (!add) selected.clear(); selected.has(n.id) ? selected.delete(n.id) : selected.add(n.id); desk.querySelectorAll('.node').forEach(t => t.classList.toggle('sel', selected.has(t.dataset.id))); } };
  const apps = settings.deskApps.map(find).filter(a => a && !settings.hidden.includes(a.id));
  desk.replaceChildren(h('div', { class: 'desk-icons' }, apps.map(appTile), nodes.map(n => nodeTile(n, o))), ...notes.map((n, i) => sticky(n, i)));
  const at = layout(deskIds());
  for (const t of desk.querySelectorAll('.node')) { const p = at[t.dataset.id]; t.style.left = p.x + 'px'; t.style.top = p.y + 'px'; t.classList.toggle('on-clock', onClock(p)); }
}
// Apps on the desktop behave like files: click to select, double-click or Enter to open.
const appTile = app => h('button', { class: 'node app-tile', title: app.name, draggable: true, 'data-id': 'app:' + app.id,
  onclick: e => { selected.clear(); desk.querySelectorAll('.node').forEach(t => t.classList.toggle('sel', t === e.currentTarget)); }, ondblclick: () => wm.launch(app.id),
  onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); wm.launch(app.id); } if (e.key === 'Delete') { setOnDesk(app.id, false); toast(`Took ${app.name} off the desktop`, { action: 'Undo', run: () => setOnDesk(app.id, true) }); } },
  oncontextmenu: e => { e.preventDefault(); e.stopPropagation(); menu(e.clientX, e.clientY, appMenu(app)); },
  ondragstart: e => e.dataTransfer.setData('rp/app', app.id) }, wm.glyph(app, 46), h('span', { class: 'node-name' }, app.name));
function sticky(n, i) {
  const pos = n.pos || { x: innerWidth - 250 - (i % 3) * 226, y: deskArea().y + 28 + (i / 3 | 0) * 210 };
  const save = async patch => { const all = await get('notes', []), m = all.find(x => x.id === n.id); if (m) { Object.assign(m, patch); await set('notes', all); } };
  const el = h('article', { class: 'sticky', style: { '--c': n.color || '#f3dc8f', left: clamp(pos.x, 0, innerWidth - 60) + 'px', top: clamp(pos.y, wm.area().y, innerHeight - 40) + 'px' }, ondblclick: () => wm.launch('notes', { note: n.id }),
    onpointerdown: e => { if (e.button || e.target.closest('button')) return; const x = e.clientX - el.offsetLeft, y = e.clientY - el.offsetTop, mv = m => { el.style.left = m.clientX - x + 'px'; el.style.top = m.clientY - y + 'px'; }, up = m => { removeEventListener('pointermove', mv); if (Math.abs(m.clientX - e.clientX) + Math.abs(m.clientY - e.clientY) > 4) save({ pos: { x: el.offsetLeft, y: el.offsetTop } }); }; addEventListener('pointermove', mv); addEventListener('pointerup', up, { once: true }); } },
    ibtn('pin-off', 'Take off the desktop', () => save({ pinned: false }), { size: 14 }), h('p', {}, n.text));
  return el;
}
export const newDoc = async (kind, parent) => {
  const F = { txt: ['Untitled.txt', ''], doc: ['Untitled.doc', '<p><br></p>'], sheet: ['Untitled.sheet', '{"cells":{}}'] }[kind];
  openNode(await fs.create(parent, ...F));
};
export const newMenu = parent => [
  { label: 'New folder', icon: 'folder', run: async () => { const v = await prompt('New folder', 'New folder', { yes: 'Create' }); if (v) fs.mkdir(parent, v); } }, { label: 'New document', icon: 'file-text', run: () => newDoc('doc', parent) }, { label: 'New spreadsheet', icon: 'table', run: () => newDoc('sheet', parent) }, { label: 'New text file', icon: 'file-code', run: () => newDoc('txt', parent) },
  { label: 'Add files from computer', icon: 'upload', run: async () => importFiles(await upload(), parent) }];

// ---------- Auto-hide ----------
function autohide() {
  const edge = document.getElementById('dock-edge'); let t;
  const show = () => { clearTimeout(t); if (settings.autohide && !document.body.classList.contains('dragging')) dock.classList.add('show'); };
  const busy = () => dock.matches(':hover') || edge.matches(':hover') || layer.querySelector('.menu,.panel') || dock.querySelector(':focus-visible');
  const hide = (ms = 450) => { clearTimeout(t); t = setTimeout(() => busy() ? hide() : dock.classList.remove('show'), ms); };
  for (const e of ['pointerenter', 'pointerdown', 'dragenter']) edge.addEventListener(e, show);
  dock.addEventListener('pointerenter', show); dock.addEventListener('focusin', show);
  for (const e of ['pointerleave', 'focusout', 'dragleave', 'drop']) { dock.addEventListener(e, () => hide()); edge.addEventListener(e, () => hide()); }
  dock.addEventListener('contextmenu', e => { if (e.target.closest('.dock-app')) return; e.preventDefault(); menu(e.clientX, e.clientY, [{ label: settings.autohide ? 'Keep the dock on screen' : 'Hide the dock automatically', icon: settings.autohide ? 'pin' : 'eye-off', run: () => saveSettings({ autohide: !settings.autohide }) }, { label: 'Dock settings', icon: 'settings', run: () => wm.launch('settings', { page: 'desk' }) }]); });
  bus.addEventListener('settings', e => { if (e.detail?.autohide) { show(); hide(1200); } });
}

export function start() {
  autohide();
  desk.addEventListener('click', e => { if (!e.target.closest('.node')) { selected.clear(); desk.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); } });
  desk.addEventListener('dblclick', e => { if (!e.target.closest('.node,.sticky')) finder(); });
  desk.addEventListener('contextmenu', e => { if (e.target.closest('.sticky')) return; e.preventDefault(); menu(e.clientX, e.clientY, [{ label: 'Show or hide windows', icon: 'layers', key: 'Alt D', run: wm.showDesktop }, { label: 'Tidy up icons', icon: 'layout-grid', disabled: !Object.keys(settings.deskPos).length, run: tidy }, { label: 'Add widgets', icon: 'layout-dashboard', run: () => wm.launch('widgets') }, { label: 'Change wallpaper', icon: 'image', run: () => wm.launch('settings', { page: 'look' }) }]); });
  const isApp = e => e.dataTransfer.types.includes('rp/app');
  const has = (e, t) => e.dataTransfer.types.includes(t);
  desk.addEventListener('dragstart', e => {
    const t = e.target.closest?.('.node'); if (!t) return;
    const with_ = has(e, 'rp/nodes') ? JSON.parse(e.dataTransfer.getData('rp/nodes')) : [t.dataset.id];
    grabbed = {}; for (const el of desk.querySelectorAll('.node')) if (with_.includes(el.dataset.id)) { const r = el.getBoundingClientRect(); grabbed[el.dataset.id] = { x: e.clientX - r.left, y: e.clientY - r.top }; }
  });
  document.addEventListener('dragend', () => { grabbed = null; });
  desk.addEventListener('dragover', e => { if (isApp(e) || has(e, 'rp/nodes') || has(e, 'Files')) { e.preventDefault(); desk.classList.toggle('drop', has(e, 'Files')); } });
  desk.addEventListener('dragleave', e => { if (!desk.contains(e.relatedTarget)) desk.classList.remove('drop'); });
  desk.addEventListener('drop', async e => {
    desk.classList.remove('drop'); const app = e.dataTransfer.getData('rp/app'), nodes = e.dataTransfer.getData('rp/nodes'), files = [...e.dataTransfer.files];
    if (app && find(app)) { e.preventDefault(); const spot = dropSpots(['app:' + app], e); if (!onDesk(app)) setOnDesk(app, true); place(spot); }
    else if (nodes) { e.preventDefault(); const ids = JSON.parse(nodes), spots = dropSpots(ids, e); try { for (const id of ids) await fs.move(id, 'desktop'); place(spots); } catch (x) { toast(x.message); } }
    else if (files.length) { e.preventDefault(); const at = { clientX: e.clientX, clientY: e.clientY }, made = await importFiles(files, 'desktop'); place(dropSpots(made.map(n => n.id), at)); }
  });
  addEventListener('resize', () => { clearTimeout(desk.t); desk.t = setTimeout(drawDesk, 120); });
  // Dropping on an app in the dock reorders; dropping anywhere else on it adds to the end.
  dock.addEventListener('dragover', e => { if (isApp(e)) e.preventDefault(); });
  dock.addEventListener('drop', e => { const id = !e.defaultPrevented && isApp(e) && e.dataTransfer.getData('rp/app'); if (id && find(id)) { e.preventDefault(); setPinned(id, true); } });
  bus.addEventListener('settings', e => { const p = e.detail || {}; if (!Object.keys(p).length || p.deskApps || p.deskPos || p.webapps || p.hidden || 'dock' in p || 'autohide' in p || 'wall' in p || 'bigClock' in p || 'showDate' in p) requestAnimationFrame(drawDesk); });
  bus.addEventListener('wins', drawDock); bus.addEventListener('fs', drawDesk); bus.addEventListener('kv', e => { if (e.detail.key === 'notes') drawDesk(); });
  bus.addEventListener('settings', () => { drawDock(); requestAnimationFrame(wm.refresh); });
  drawDock(); drawDesk(); setInterval(tick, 5000);
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'KeyK') { e.preventDefault(); return finder(); }
    if (!e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]') || document.documentElement.dataset.state !== 'on') return;
    const w = wm.state.active, S = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'max' }[e.code];
    if (/^Digit[1-4]$/.test(e.code)) { const n = +e.code[5] - 1; e.shiftKey && w ? wm.sendTo(w, n) : wm.goDesk(n); }
    else if (S) { if (w) wm.snap(w, S); } else if (e.code === 'ArrowDown') { if (w) w.snap ? wm.snap(w, w.snap) : wm.minimize(w); }
    else if (e.code === 'KeyW') { if (w) wm.close(w); } else if (e.code === 'KeyD') wm.showDesktop(); else if (e.code === 'KeyQ') wm.overview(); else if (e.code === 'KeyT') { if (w) wm.keepOnTop(w); } else if (e.code === 'KeyL') { if (me()?.id !== 'guest') lock(); } else if (e.code === 'KeyV') clips(); else if (e.code === 'KeyS') symbols(); else if (e.code === 'Backquote') wm.cycle(e.shiftKey); else return;
    e.preventDefault();
  });
  addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }); addEventListener('drop', e => { if (e.dataTransfer?.files.length) e.preventDefault(); });
  globalThis.chrome?.runtime?.onMessage?.addListener(m => { if (m.type === 'ring' && m.info.uid === RP.uid && !document.hidden && document.documentElement.dataset.state === 'on') notice(m.info.title, m.info.body); });
}
