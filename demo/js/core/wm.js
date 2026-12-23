import { h, icon, toast, ask, clamp, menu, debounce, seg, dialog } from './ui.js';
import { bus, emit, get, set, settings } from './db.js';
import { find } from './registry.js';

export const wins = [];
export const state = { desk: 0, desks: 4, active: null };
const holder = document.getElementById('windows');
let z = 10, seq = 1;

export function area() {
  // An auto-hiding dock floats over windows, so they get the whole screen.
  if (settings.autohide) return { x: 0, y: 0, w: innerWidth, h: innerHeight };
  const k = document.getElementById('dock'), d = settings.dock, right = k.offsetLeft + k.offsetWidth; // offsets ignore the slide animation
  return d === 'bottom' ? { x: 0, y: 0, w: innerWidth, h: k.offsetTop - 6 } : d === 'right' ? { x: 0, y: 0, w: k.offsetLeft - 6, h: innerHeight } : { x: right + 6, y: 0, w: innerWidth - right - 6, h: innerHeight };
}
const place = w => {
  let b = w.box;
  if (w.snap) { const a = area(), [x, y, ww, hh] = SNAPS[w.snap], g = w.snap === 'max' ? 0 : 4; b = { x: a.x + a.w * x + g, y: a.y + a.h * y + g, w: a.w * ww - g * 2, h: a.h * hh - g * 2 }; }
  Object.assign(w.el.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
  w.el.classList.toggle('max', w.snap === 'max');
};
const SNAPS = { max: [0, 0, 1, 1], left: [0, 0, .5, 1], right: [.5, 0, .5, 1], tl: [0, 0, .5, .5], tr: [.5, 0, .5, .5], bl: [0, .5, .5, .5], br: [.5, .5, .5, .5] };

export function refresh() {
  for (const w of wins) { w.el.hidden = w.min || w.desk !== state.desk; w.el.classList.toggle('active', w === state.active); place(w); }
  emit('wins'); saveSession();
}
export function focus(w) {
  if (!w) { state.active = null; return refresh(); }
  w.min = false; if (w.desk !== state.desk) state.desk = w.desk;
  if (state.active !== w || w.el.style.zIndex != z) w.el.style.zIndex = ++z;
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
  w.el.remove(); if (state.active === w) state.active = null; focus(top()); return true;
}

export async function launch(id, args = {}, o = {}) {
  const app = find(id);
  if (!app) return toast('That comes with the full version of Rockpool.');
  if (!app.multi && !o.fresh) { const e = wins.find(w => w.app.id === id); if (e) { focus(e); if (Object.keys(args).length) e.api?.reopen?.(args); return e; } }
  const a = area(), n = wins.length % 7;
  const W = Math.min(app.w, a.w - 24), H = Math.min(app.h, a.h - 24);
  const w = { id: seq++, app, args, desk: o.desk ?? state.desk, min: !!o.min, snap: o.snap || null, cleanup: [], title: app.name,
    box: o.box || { x: a.x + Math.max(12, (a.w - W) / 2 + (n - 3) * 26), y: Math.max(12, (a.h - H) / 2 + (n - 3) * 22), w: W, h: H } };
  w.box.x = clamp(w.box.x, a.x - w.box.w + 120, a.x + a.w - 120); w.box.y = clamp(w.box.y, 0, a.h - 60);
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
  holder.append(w.el); wins.push(w);
  if (w.min) refresh(); else focus(w);
  const ctx = {
    root: body, args, win: w, app,
    title(t) { w.title = t || app.name; label.textContent = t ? `${t} – ${app.name}` : app.name; emit('wins'); },
    remember(x) { w.args = x; saveSession(); },
    onClose: f => w.cleanup.push(f),
    every(ms, f) { const t = setInterval(f, ms); w.cleanup.push(() => clearInterval(t)); return t; },
    on(target, type, f, opt) { target.addEventListener(type, f, opt); w.cleanup.push(() => target.removeEventListener(type, f, opt)); },
    // Keys that reach this window only while it is in front and nobody is typing in a field.
    keys(f) { ctx.on(document, 'keydown', e => { if (state.active === w && !w.min && !document.querySelector('dialog[open],.finder') && !e.target.closest?.('input,textarea,select,[contenteditable=true]')) f(e); }); },
    visible: () => !w.min && w.desk === state.desk && !document.hidden,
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
export const winMenu = w => [
  { label: 'Snap left', icon: 'arrow-left', key: 'Alt ←', run: () => snap(w, 'left') }, { label: 'Snap right', icon: 'arrow-right', key: 'Alt →', run: () => snap(w, 'right') },
  { label: w.snap === 'max' ? 'Restore' : 'Maximise', icon: 'maximize-2', key: 'Alt ↑', run: () => snap(w, 'max') }, '-',
  ...[0, 1, 2, 3].filter(n => n !== w.desk).map(n => ({ label: `Move to desktop ${n + 1}`, icon: 'move', run: () => sendTo(w, n) })), '-',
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
    w.box.x = m.clientX - ox; w.box.y = clamp(m.clientY - oy, 0, innerHeight - 36); place(w);
    const L = m.clientX < a.x + 14, R = m.clientX > a.x + a.w - 14, T = m.clientY < 10, H = a.h / 4;
    target = L || R ? (m.clientY < H ? (L ? 'tl' : 'tr') : m.clientY > a.h - H ? (L ? 'bl' : 'br') : L ? 'left' : 'right') : T ? 'max' : null;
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
const saveSession = debounce(() => { if (!restoring) localStorage.setItem('rp:session', JSON.stringify({ desk: state.desk, wins: [...wins].sort((a, b) => a.el.style.zIndex - b.el.style.zIndex).map(w => ({ id: w.app.id, args: w.args, box: w.box, snap: w.snap, min: w.min, desk: w.desk })) })); }, 300);
addEventListener('pagehide', () => { saveSession.flush(); wins.forEach(w => w.cleanup.forEach(f => { try { f(); } catch {} })); });
export async function restore() {
  if (!settings.restore) return;
  let s; try { s = JSON.parse(localStorage.getItem('rp:session')); } catch {} if (!s) return;
  restoring = true;
  for (const w of s.wins) if (find(w.id)) await launch(w.id, w.args, { ...w, fresh: true });
  restoring = false; goDesk(s.desk || 0);
}
addEventListener('resize', debounce(() => refresh(), 60));
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
