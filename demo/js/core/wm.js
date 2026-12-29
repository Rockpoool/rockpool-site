import { h, icon, toast, ask, clamp, menu, debounce, seg, dialog } from './ui.js';
import { bus, emit, get, set, settings, saveSettings } from './db.js';
import { find } from './registry.js';

export const wins = [];
const on = () => document.documentElement.dataset.state === 'on'; // apps don't hear keys, and games pause, while the screen is locked
export const state = { desk: 0, desks: 4, active: null };
const holder = document.getElementById('windows');
let z = 10, seq = 1;

export function area() {
  // An auto-hiding dock floats over windows, so they get the whole screen.
  if (settings.autohide) return { x: 0, y: 0, w: innerWidth, h: innerHeight };
  const k = document.getElementById('dock'), d = settings.dock, right = k.offsetLeft + k.offsetWidth; // offsets ignore the slide animation
  return d === 'top' ? { x: 0, y: k.offsetTop + k.offsetHeight + 6, w: innerWidth, h: innerHeight - k.offsetTop - k.offsetHeight - 6 } : d === 'bottom' ? { x: 0, y: 0, w: innerWidth, h: k.offsetTop - 6 } : d === 'right' ? { x: 0, y: 0, w: k.offsetLeft - 6, h: innerHeight } : { x: right + 6, y: 0, w: innerWidth - right - 6, h: innerHeight };
}
const place = w => {
  let b = w.box;
  if (w.snap) { const a = area(), [x, y, ww, hh] = SNAPS[w.snap], g = w.snap === 'max' ? 0 : 4; b = { x: a.x + a.w * x + g, y: a.y + a.h * y + g, w: a.w * ww - g * 2, h: a.h * hh - g * 2 }; }
  else b = { ...b, y: Math.max(b.y, area().y) }; // never under a dock along the top
  Object.assign(w.el.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
  w.el.classList.toggle('max', w.snap === 'max');
};
const SNAPS = { max: [0, 0, 1, 1], left: [0, 0, .5, 1], right: [.5, 0, .5, 1], tl: [0, 0, .5, .5], tr: [.5, 0, .5, .5], bl: [0, .5, .5, .5], br: [.5, .5, .5, .5], w23: [0, 0, .667, 1], e13: [.667, 0, .333, 1], w13: [0, 0, .333, 1], e23: [.333, 0, .667, 1], mid: [.333, 0, .334, 1], th: [0, 0, 1, .5], bh: [0, .5, 1, .5] };
const LAYOUTS = [['left', 'right'], ['w23', 'e13'], ['w13', 'e23'], ['w13', 'mid', 'e13'], ['tl', 'tr', 'bl', 'br'], ['left', 'tr', 'br'], ['th', 'bh']];

export function refresh() {
  for (const w of wins) { w.el.hidden = w.min || w.desk !== state.desk; w.el.classList.toggle('active', w === state.active); place(w); }
  emit('wins'); saveSession();
}
// Windows kept on top live in their own band above the rest, still under the dock.
function raise(w) {
  if (++z > 1900) { z = 10; for (const o of [...wins].sort((a, b) => a.el.style.zIndex - b.el.style.zIndex)) if (o !== w) o.el.style.zIndex = ++z + (o.top ? 2000 : 0); z++; }
  w.el.style.zIndex = z + (w.top ? 2000 : 0);
}
export function keepOnTop(w, on = !w.top) { w.top = on; w.el.classList.toggle('ontop', on); focus(w); }
export function focus(w) {
  if (!w) { state.active = null; return refresh(); }
  w.min = false; if (w.desk !== state.desk) state.desk = w.desk;
  raise(w);
  state.active = w; refresh();
  if (!w.el.contains(document.activeElement)) w.el.focus({ preventScroll: true });
}
const top = () => wins.filter(w => !w.min && w.desk === state.desk).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0];
export function minimize(w) { w.min = true; if (state.active === w) state.active = null; focus(top()); }
export function snap(w, s) { w.snap = w.snap === s ? null : s; focus(w); }
export function goDesk(n) { state.desk = clamp(n, 0, state.desks - 1); state.active = null; focus(top()); }
export function sendTo(w, n) { w.desk = n; goDesk(n); focus(w); }
export function showDesktop() {
  const vis = wins.filter(w => !w.min && w.desk === state.desk);
  if (vis.length) { vis.forEach(w => { w.min = true; w.peek = true; }); state.active = null; refresh(); }
  else { wins.filter(w => w.peek && w.desk === state.desk).forEach(w => { w.min = w.peek = false; }); focus(top()); }
}
export function cycle(back) {
  const v = wins.filter(w => w.desk === state.desk); if (!v.length) return;
  focus(v[(v.indexOf(state.active) + (back ? -1 : 1) + v.length) % v.length]);
}
export async function close(w, force) {
  if (!force && w.api?.beforeClose && !(await w.api.beforeClose())) return false;
  const i = wins.indexOf(w); if (i < 0) return true;
  wins.splice(i, 1); w.cleanup.splice(0).forEach(f => { try { f(); } catch (e) { console.error(e); } });
  emit('sound', 'close'); w.el.remove(); if (state.active === w) state.active = null; focus(top()); return true;
}

export async function launch(id, args = {}, o = {}) {
  const app = find(id);
  if (!app) return toast('That comes with the full version of Rockpool.');
  if (!app.multi && !o.fresh) { const e = wins.find(w => w.app.id === id); if (e) { focus(e); if (Object.keys(args).length) e.api?.reopen?.(args); return e; } }
  const a = area(), n = wins.length % 7;
  const W = Math.min(app.w, a.w - 24), H = Math.min(app.h, a.h - 24);
  const w = { id: seq++, app, args, top: !!o.top, desk: o.desk ?? state.desk, min: !!o.min, snap: o.snap || null, cleanup: [], title: app.name,
    box: o.box || { x: a.x + Math.max(12, (a.w - W) / 2 + (n - 3) * 26), y: a.y + Math.max(12, (a.h - H) / 2 + (n - 3) * 22), w: W, h: H } };
  w.box.x = clamp(w.box.x, a.x - w.box.w + 120, a.x + a.w - 120); w.box.y = clamp(w.box.y, a.y, a.y + a.h - 60);
  const body = h('div', { class: `win-body app-${app.web ? 'webapp' : app.id}` });
  const label = h('span', { class: 'win-title' }, app.name);
  const bar = h('header', { class: 'win-bar' }, glyph(app, 20), label, h('div', { class: 'win-ctl' },
    h('button', { title: 'Minimise', 'aria-label': 'Minimise', onclick: () => minimize(w) }, icon('minus', 15)),
    h('button', { title: 'Maximise', 'aria-label': 'Maximise', onclick: () => snap(w, 'max') }, icon('square', 12)),
    h('button', { class: 'x', title: 'Close', 'aria-label': 'Close', onclick: () => close(w) }, icon('x', 16))));
  w.el = h('section', { class: 'win', tabIndex: -1, role: 'dialog', 'aria-label': app.name }, bar, body, ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map(d => h('i', { class: 'rs rs-' + d, onpointerdown: e => resize(e, w, d) })));
  w.el.addEventListener('pointerdown', () => { if (state.active !== w) focus(w); }, true);
  bar.addEventListener('pointerdown', e => drag(e, w));
  bar.addEventListener('dblclick', e => { if (!e.target.closest('button')) snap(w, 'max'); });
  bar.addEventListener('contextmenu', e => { e.preventDefault(); menu(e.clientX, e.clientY, winMenu(w)); });
  holder.append(w.el); wins.push(w); w.el.classList.toggle('ontop', w.top); if (!restoring) emit('sound', 'open');
  const big = bar.querySelectorAll('.win-ctl button')[1]; let hov; big.addEventListener('pointerenter', () => { hov = setTimeout(() => layouts(w, big), 420); }); big.addEventListener('pointerleave', () => clearTimeout(hov)); big.addEventListener('click', () => clearTimeout(hov));
  if (w.min) refresh(); else focus(w);
  const ctx = {
    root: body, args, win: w, app,
    title(t) { w.title = t || app.name; label.textContent = t ? `${t} – ${app.name}` : app.name; emit('wins'); },
    remember(x) { w.args = x; saveSession(); },
    onClose: f => w.cleanup.push(f),
    every(ms, f) { const t = setInterval(f, ms); w.cleanup.push(() => clearInterval(t)); return t; },
    on(target, type, f, opt) { target.addEventListener(type, f, opt); w.cleanup.push(() => target.removeEventListener(type, f, opt)); },
    // Keys that reach this window only while it is in front and nobody is typing in a field.
    keys(f) { ctx.on(document, 'keydown', e => { if (state.active === w && !w.min && on() && !document.querySelector('dialog[open],.finder') && !e.target.closest?.('input,textarea,select,[contenteditable=true]')) f(e); }); },
    visible: () => on() && !w.min && w.desk === state.desk && !document.hidden,
    close: f => close(w, f), launch,
    // Saved app data. Another Rockpool tab changing it reloads the window rather than overwriting.
    async store(key, def) {
      const s = { value: await get(key, def) };
      const write = debounce(() => set(key, s.value), 250);
      s.save = write; w.cleanup.push(() => write.flush());
      ctx.on(bus, 'kv', e => { if (e.detail.remote && e.detail.key === key) reload(); });
      return s;
    }
  };
  const reload = async () => { w.cleanup.splice(0).forEach(f => f()); body.replaceChildren(); w.api = await mod.default(ctx); };
  let mod;
  try { mod = await app.load(); w.api = await mod.default(ctx); }
  catch (e) { console.error(e); body.replaceChildren(h('div', { class: 'empty' }, icon('triangle-alert', 34), h('b', {}, `${app.name} could not open`), h('p', {}, e.message))); }
  w.ready = true;
  return w;
}
export const deskName = n => settings.deskNames?.[n] || `desktop ${n + 1}`;
// A little chart of layouts, shown when you rest on the maximise button.
function layouts(w, by) {
  document.querySelector('.layouts')?.remove(); const r = by.getBoundingClientRect();
  const el = h('div', { class: 'layouts', onpointerleave: () => el.remove() }, LAYOUTS.map(l => h('div', { class: 'lay' }, l.map(s => { const [x, y, ww, hh] = SNAPS[s]; return h('button', { 'aria-label': 'Place here', style: { left: x * 100 + '%', top: y * 100 + '%', width: ww * 100 + '%', height: hh * 100 + '%' }, onclick: () => { el.remove(); w.snap = s; focus(w); } }); }))));
  document.getElementById('layer').append(el); el.style.left = clamp(r.left - 150, 8, innerWidth - 330) + 'px'; el.style.top = r.bottom + 4 + 'px';
  const away = e => { if (!el.contains(e.target)) { el.remove(); removeEventListener('pointerdown', away, true); } }; addEventListener('pointerdown', away, true);
}
// ---------- Overview: every window at once, and all four desktops ----------
let shut = null;
export const inOverview = () => !!shut;
export function overview() {
  if (shut) return shut();
  const back = h('div', { class: 'ov-back' }), front = h('div', { class: 'ov-front', role: 'dialog', 'aria-label': 'Overview' }); document.getElementById('app').append(back, front); document.body.classList.add('overview');
  const reset = () => wins.forEach(w => { w.el.style.transform = ''; w.el.classList.remove('ov'); });
  const draw = () => {
    reset(); const v = wins.filter(w => w.desk === state.desk); v.forEach(w => { w.min = false; }); refresh();
    const n = v.length, W = innerWidth, top_ = 150, H = innerHeight - top_ - 40, cols = Math.max(1, Math.ceil(Math.sqrt(n * W / H * .75))), rows = Math.ceil(n / cols), cw = (W - 160) / cols, ch = H / Math.max(1, rows);
    const covers = v.map((w, i) => { const r = { x: parseFloat(w.el.style.left), y: parseFloat(w.el.style.top), w: w.el.offsetWidth, h: w.el.offsetHeight }, k = Math.min(1, (cw - 34) / r.w, (ch - 58) / r.h), last = i >= n - (n % cols || cols), pad_ = last && n % cols ? (cols - n % cols) * cw / 2 : 0, x = 80 + pad_ + (i % cols) * cw + (cw - r.w * k) / 2, y = top_ + Math.floor(i / cols) * ch + (ch - 34 - r.h * k) / 2; w.el.classList.add('ov'); w.el.style.transform = `translate(${x - r.x}px,${y - r.y}px) scale(${k})`;
      return h('div', { class: 'ov-win', draggable: true, style: { left: x + 'px', top: y + 'px', width: r.w * k + 'px', height: r.h * k + 'px' }, ondragstart: e => e.dataTransfer.setData('rp/win', String(w.id)) }, h('button', { class: 'ov-pick', 'aria-label': 'Go to ' + w.title, onclick: () => { shut(); focus(w); } }), h('button', { class: 'ov-x', title: 'Close', 'aria-label': 'Close ' + w.title, onclick: async () => { shut(); if (await close(w) && wins.some(o => o.desk === state.desk)) overview(); } }, icon('x', 15)), h('span', {}, glyph(w.app, 20), w.title)); });
    const desks = [0, 1, 2, 3].map(i => { const l = wins.filter(w => w.desk === i); return h('div', { class: 'ov-desk' + (i === state.desk ? ' on' : ''), ondragover: e => { if (e.dataTransfer.types.includes('rp/win')) e.preventDefault(); }, ondrop: e => { const w = wins.find(w => w.id === +e.dataTransfer.getData('rp/win')); if (w) { e.preventDefault(); w.desk = i; draw(); } } }, h('button', { 'aria-label': 'Go to ' + deskName(i), onclick: () => { state.desk = i; state.active = null; draw(); } }, l.slice(0, 6).map(w => glyph(w.app, 24))), h('input', { value: settings.deskNames?.[i] || '', placeholder: `Desktop ${i + 1}`, maxLength: 20, 'aria-label': `Name for desktop ${i + 1}`, onchange: e => { const d = [...(settings.deskNames || ['', '', '', ''])]; d[i] = e.target.value.trim(); saveSettings({ deskNames: d }); } })); });
    front.replaceChildren(h('div', { class: 'ov-desks' }, desks), ...covers, n ? '' : h('p', { class: 'ov-none' }, 'Nothing open on this desktop'));
  };
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); shut(); } }; addEventListener('keydown', key);
  front.addEventListener('click', e => { if (e.target === front) shut(); });
  shut = () => { shut = null; removeEventListener('keydown', key); reset(); back.remove(); front.remove(); document.body.classList.remove('overview'); focus(top()); }; draw(); front.querySelector('.ov-pick')?.focus();
}
export const winMenu = w => [
  { label: 'Snap left', icon: 'arrow-left', key: 'Alt ←', run: () => snap(w, 'left') }, { label: 'Snap right', icon: 'arrow-right', key: 'Alt →', run: () => snap(w, 'right') },
  { label: w.snap === 'max' ? 'Restore' : 'Maximise', icon: 'maximize-2', key: 'Alt ↑', run: () => snap(w, 'max') }, { label: w.top ? 'Stop keeping on top' : 'Keep on top', icon: w.top ? 'pin-off' : 'pin', key: 'Alt T', run: () => keepOnTop(w) }, '-',
  ...[0, 1, 2, 3].filter(n => n !== w.desk).map(n => ({ label: `Move to ${deskName(n)}`, icon: 'move', run: () => sendTo(w, n) })), '-',
  { label: 'Close', icon: 'x', key: 'Alt W', danger: true, run: () => close(w) }];

export function glyph(app, size = 44) {
  const shape = [...app.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 5;
  const letter = () => h('b', {}, app.letter);
  if (app.img) {
    const el = h('span', { class: 'glyph pic g' + shape, style: { '--c': app.color, '--s': size + 'px' } });
    el.append(h('img', { referrerPolicy: 'no-referrer', alt: '', draggable: false, src: app.img, onerror: () => { el.classList.remove('pic'); el.replaceChildren(letter()); } })); return el;
  }
  return h('span', { class: 'glyph g' + shape, style: { '--c': app.color, '--s': size + 'px' } }, app.letter ? letter() : icon(app.icon, size * .54));
}

const ghost = h('div', { class: 'ghost', hidden: true }); holder.after(ghost);
function track(e, move, end) {
  e.preventDefault(); document.body.classList.add('dragging');
  const up = ev => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); document.body.classList.remove('dragging'); end?.(ev); };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
function drag(e, w) {
  if (e.button || e.target.closest('button')) return;
  const a = area(); let sx = e.clientX, sy = e.clientY, moved = false, target = null, ox, oy;
  track(e, m => {
    if (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 5) return;
    if (!moved) { moved = true; if (w.snap) { const r = w.el.getBoundingClientRect(); w.box.x = m.clientX - w.box.w * ((sx - r.left) / r.width); w.box.y = r.top; w.snap = null; } ox = m.clientX - w.box.x; oy = m.clientY - w.box.y; }
    w.box.x = m.clientX - ox; w.box.y = clamp(m.clientY - oy, area().y, innerHeight - 36); place(w);
    const L = m.clientX < a.x + 14, R = m.clientX > a.x + a.w - 14, T = m.clientY < a.y + 10, H = a.h / 4;
    target = L || R ? (m.clientY < a.y + H ? (L ? 'tl' : 'tr') : m.clientY > a.y + a.h - H ? (L ? 'bl' : 'br') : L ? 'left' : 'right') : T ? 'max' : null;
    ghost.hidden = !target;
    if (target) { const [x, y, ww, hh] = SNAPS[target]; Object.assign(ghost.style, { left: a.x + a.w * x + 6 + 'px', top: a.y + a.h * y + 6 + 'px', width: a.w * ww - 12 + 'px', height: a.h * hh - 12 + 'px' }); }
  }, () => { ghost.hidden = true; if (target) w.snap = target; if (moved) refresh(); });
}
function resize(e, w, d) {
  if (e.button) return;
  const r = w.el.getBoundingClientRect(); w.box = { x: r.left, y: r.top, w: r.width, h: r.height }; w.snap = null;
  const s = { ...w.box }, sx = e.clientX, sy = e.clientY, mw = 280, mh = 180;
  track(e, m => {
    const dx = m.clientX - sx, dy = m.clientY - sy;
    if (d.includes('e')) w.box.w = Math.max(mw, s.w + dx); if (d.includes('s')) w.box.h = Math.max(mh, s.h + dy);
    if (d.includes('w')) { w.box.w = Math.max(mw, s.w - dx); w.box.x = s.x + s.w - w.box.w; }
    if (d.includes('n')) { w.box.h = Math.max(mh, s.h - dy); w.box.y = s.y + s.h - w.box.h; }
    place(w);
  }, refresh);
}

let restoring = false;
const saveSession = debounce(() => { if (!restoring) RP.store.setItem('session', JSON.stringify({ desk: state.desk, wins: [...wins].sort((a, b) => a.el.style.zIndex - b.el.style.zIndex).map(w => ({ id: w.app.id, args: w.args, box: w.box, snap: w.snap, min: w.min, desk: w.desk, top: w.top })) })); }, 300);
addEventListener('pagehide', () => { saveSession.flush(); wins.forEach(w => w.cleanup.forEach(f => { try { f(); } catch {} })); });
export async function restore() {
  if (!settings.restore) return;
  let s; try { s = JSON.parse(RP.store.getItem('session')); } catch {} if (!s) return;
  restoring = true;
  for (const w of s.wins) if (find(w.id)) await launch(w.id, w.args, { ...w, fresh: true });
  restoring = false; goDesk(s.desk || 0);
}
addEventListener('resize', debounce(() => refresh(), 60));
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
