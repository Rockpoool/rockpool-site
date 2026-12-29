// The smaller Rockpool comforts: commands, copied things, symbols, night light, sounds, sleep, quick look.
import { h, icon, menu, toast, copyText, clamp, dialog, input } from './ui.js';
import { bus, settings, saveSettings, get, set } from './db.js';
import * as wm from './wm.js';
import * as fs from './fs.js';
import { lock, signOut } from './login.js';
import { me, face, users } from './people.js';
import { addTask } from './widgets.js';
import { convert, U } from '../apps/converter.js';

// ---------- Search box commands ----------
const CMDS = [['Lock', 'lock', 'Ask for your PIN again', lock, 'lock screen'], ['Switch person', 'users', 'Go to the sign-in screen', signOut, 'sign out log off user'], ['Sleep', 'moon', 'Quiet full-screen wallpaper', () => sleep(), 'screensaver'], ['Overview', 'layout-dashboard', 'All windows and desktops', () => wm.overview(), 'windows desktops'], ['Dark mode', 'sun-moon', 'Switch between light and dark', () => saveSettings({ theme: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark' }), 'light theme'], ['Do not disturb', 'bell-off', 'Keep notices quiet', () => { saveSettings({ quiet: !settings.quiet }); toast(settings.quiet ? 'Do not disturb is on' : 'Do not disturb is off'); }, 'quiet mute'], ['Night light', 'sunrise', 'Warmer screen colours', () => saveSettings({ night: settings.night === 'on' ? 'off' : 'on' }), 'warm blue'], ['Copied things', 'clipboard', 'What you copied recently', () => clips(), 'clipboard history'], ['Symbols', 'smile', 'Pick a symbol or emoji to copy', () => symbols(), 'emoji character'], ['Show desktop', 'monitor', 'Hide or bring back windows', () => wm.showDesktop(), 'minimise']];
const UNIT = { m: 'metres', metre: 'metres', meters: 'metres', cm: 'cm', mm: 'mm', km: 'km', mile: 'miles', miles: 'miles', mi: 'miles', ft: 'feet', foot: 'feet', feet: 'feet', in: 'inches', inch: 'inches', inches: 'inches', yard: 'yards', yards: 'yards', g: 'grams', grams: 'grams', kg: 'kg', oz: 'ounces', ounces: 'ounces', lb: 'pounds', lbs: 'pounds', pounds: 'pounds', stone: 'stone', c: '°C', f: '°F', '°c': '°C', '°f': '°F', celsius: '°C', fahrenheit: '°F', l: 'litres', litres: 'litres', ml: 'ml', cups: 'cups (US)', pints: 'pints (UK)', mb: 'MB', gb: 'GB', kb: 'KB', tb: 'TB', mph: 'mph', kmh: 'km/h', 'km/h': 'km/h', hours: 'hours', minutes: 'minutes', days: 'days', weeks: 'weeks', seconds: 'seconds' };
export function commands(q) {
  const l = q.toLowerCase(), out = []; let m;
  if ((m = l.match(/^(-?[\d.,]+)\s*([a-z°/]+)\s+(?:in|to|as|into)\s+([a-z°/]+)$/))) { const a = UNIT[m[2]], b = UNIT[m[3]], c = Object.keys(U).find(k => a in U[k] && b in U[k]); if (c) { const v = +convert(c, +m[1].replace(/,/g, ''), a, b).toPrecision(7); out.push({ ic: 'arrow-left-right', name: `${v} ${b}`, sub: 'Copy the answer', run: () => copyText(String(v)) }); } }
  if ((m = q.match(/^note[: ]\s*(.+)/i))) out.push({ ic: 'sticky-note', name: `New note: ${m[1]}`, sub: 'Saved in Notes', run: async () => { const n = await get('notes', []); n.unshift({ id: fs.uid(), text: m[1], color: '#f3dc8f', at: Date.now() }); await set('notes', n); toast('Note saved'); } });
  if ((m = q.match(/^(?:task|todo)[: ]\s*(.+)/i))) out.push({ ic: 'square-kanban', name: `New task: ${m[1]}`, sub: 'Added to your board', run: async () => { await addTask(m[1]); toast('Task added'); } });
  if (l.length > 1) out.push(...CMDS.filter(c => c[0].toLowerCase().includes(l) || c[4].split(' ').some(w => w.startsWith(l))).slice(0, 3).map(c => ({ ic: c[1], name: c[0], sub: c[2], run: c[3] })));
  return out;
}

// ---------- Power menu ----------
export function powerMenu(e) { const r = e.currentTarget.getBoundingClientRect(), u = me(); menu(r.right + 8, settings.dock === 'top' ? r.bottom + 14 : r.top - 150, [{ label: u?.id === 'guest' ? 'Guest' : `${u?.name}’s account`, icon: 'user', disabled: u?.id === 'guest', run: () => wm.launch('settings', { page: 'you' }) }, '-', { label: 'Lock', icon: 'lock', key: 'Alt L', disabled: u?.id === 'guest', run: lock }, { label: 'Sleep', icon: 'moon', run: () => sleep() }, { label: u?.id === 'guest' ? 'Leave and clear guest' : users().length > 1 ? 'Switch person' : 'Sign out', icon: 'log-out', run: signOut }]); }

// ---------- Copied things: kept in memory only, gone when the tab closes ----------
let kept = [];
const keep = t => { t = (t || '').trim(); if (t && t.length < 20000 && !document.activeElement?.matches?.('input[type=password]')) kept = [t, ...kept.filter(x => x !== t)].slice(0, 20); };
export const clips = () => { menu(innerWidth / 2 - 140, innerHeight * .2, kept.length ? kept.map(t => ({ label: t.replace(/\s+/g, ' ').slice(0, 60), icon: 'clipboard', run: () => into(t) })) : [{ label: 'Nothing copied in this tab yet', icon: 'clipboard', disabled: true, run() {} }]); };
let lastField = null; document.addEventListener('focusin', e => { if (e.target.matches?.('input:not([type=checkbox],[type=range],[type=color],[type=password]),textarea,[contenteditable=true]') && !e.target.closest('.symbols')) lastField = e.target; });
function into(t) { if (lastField?.isConnected) { lastField.focus(); document.execCommand('insertText', false, t); } else copyText(t); }

// ---------- Symbols ----------
const SYM = { Smileys: '😀 😂 🙂 😉 😍 🥰 😎 🤔 😅 😭 😡 😴 🤯 🥳 🤗 🙃 😇 🤩 😬 🫠', Hands: '👍 👎 👏 🙌 🙏 👋 🤝 💪 ✌️ 🤞 👀 🫶', Nature: '🌊 🦀 🐚 🐠 🐙 🐢 🐋 🌱 🌸 🌻 🌙 ⭐ ☀️ ❄️ 🔥 🌈', Things: '🎉 🎁 🎂 ☕ 🍕 🍓 🎵 🎮 📌 📅 ✏️ 💡 🔒 🏆 🚀 💎 ❤️ 💜 💙 💚', Marks: '— – … • · “ ” ‘ ’ « » © ® ™ § ¶ † ° ′ ″', Money: '£ € $ ¥ ₹ ¢ ₿', Maths: '+ − × ÷ = ≠ ≈ ≤ ≥ ± √ ∞ π ∑ ∆ ½ ⅓ ¼ ¾ ² ³', Arrows: '← → ↑ ↓ ↔ ↕ ⇐ ⇒ ↩ ↪ ⟳', Letters: 'á à â ä ã å ç é è ê ë í ì î ï ñ ó ò ô ö õ ø œ ß ú ù û ü ý æ' };
export function symbols() {
  document.querySelector('.symbols')?.remove(); const el = h('div', { class: 'symbols', role: 'dialog', 'aria-label': 'Symbols', onkeydown: e => { if (e.key === 'Escape') { e.stopPropagation(); el.remove(); } } }, h('header', { class: 'row' }, h('b', { class: 'grow' }, 'Symbols'), h('button', { class: 'ibtn', 'aria-label': 'Close', onclick: () => el.remove() }, icon('x', 16))), h('div', { class: 'sym-body' }, Object.entries(SYM).map(([n, s]) => [h('h4', {}, n), h('div', {}, s.split(' ').map(c => h('button', { onpointerdown: e => e.preventDefault(), onclick: () => into(c) }, c)))])));
  document.getElementById('layer').append(el); el.querySelector('.sym-body button').focus();
}

// ---------- Night light ----------
const warm = document.getElementById('nightlight');
export function night() { const m = settings.night, hr = new Date().getHours(), on = m === 'on' || m === 'auto' && (hr >= 20 || hr < 7); warm.style.opacity = on ? settings.nightLevel : 0; }

// ---------- Small sounds ----------
let ac; function blip(kind) { if (!settings.sounds || settings.quiet || document.hidden) return; try { ac ||= new AudioContext(); if (ac.state === 'suspended') { ac.resume(); } const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), [a, b] = { open: [420, 640], close: [520, 330], sign: [523, 784] }[kind] || [440, 440]; o.type = 'sine'; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + .09); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.07, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .16); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .18); } catch {} }

// ---------- Sleep and auto-lock ----------
let idle = Date.now(), asleep = false;
export function sleep() { if (asleep) return; asleep = true; idle = 0; const html = document.documentElement; html.classList.add('asleep'); const wake = e => { if (e.type === 'pointermove' && Math.abs(e.movementX) + Math.abs(e.movementY) < 4) return; for (const t of ev) removeEventListener(t, wake, true); html.classList.remove('asleep'); asleep = false; idle = Date.now(); e.preventDefault?.(); if (settings.lockAfter && me()?.pin && lockDue) lock(); lockDue = false; }, ev = ['pointerdown', 'keydown', 'pointermove', 'wheel']; setTimeout(() => ev.forEach(t => addEventListener(t, wake, { capture: true, passive: false })), 700); }
let lockDue = false;
function watch() {
  for (const t of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(t, () => { if (!asleep) idle = Date.now(); }, { passive: true, capture: true });
  setInterval(() => { night(); if (document.hidden || document.documentElement.dataset.state !== 'on' || document.fullscreenElement) return; const busy = [...document.querySelectorAll('video,audio')].some(m => !m.paused), m = (Date.now() - (idle || Date.now())) / 6e4; if (busy) { idle = Date.now(); return; } if (settings.lockAfter && me()?.pin && !asleep && m >= settings.lockAfter) return void lock(); if (settings.sleepAfter && !asleep && m >= settings.sleepAfter) { sleep(); lockDue = !!settings.lockAfter; } }, 5000);
}

// ---------- Quick look: press Space on a file ----------
export async function peek(n) {
  if (!n || n.type === 'dir') return; const k = fs.kind(n), u = n.blob && URL.createObjectURL(n.blob); let v;
  if (k === 'image') v = h('img', { src: u, alt: n.name }); else if (k === 'video') v = h('video', { src: u, controls: true, autoplay: true }); else if (k === 'audio') v = h('audio', { src: u, controls: true, autoplay: true }); else if (k === 'text') v = h('pre', {}, (await n.blob.text()).slice(0, 6000)); else if (k === 'doc') v = h('pre', {}, new DOMParser().parseFromString(await n.blob.text(), 'text/html').body.textContent.slice(0, 6000)); else v = h('div', { class: 'empty' }, icon(fs.iconFor(n), 40), h('b', {}, n.name));
  const el = h('div', { class: 'peek', onclick: e => { if (e.target === el) shut(); } }, h('figure', {}, v, h('figcaption', {}, `${n.name}, ${fs.bytes(n.size)}`))), shut = () => { removeEventListener('keydown', key, true); el.remove(); u && URL.revokeObjectURL(u); }, key = e => { if ([' ', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); shut(); } }; addEventListener('keydown', key, true); document.getElementById('layer').append(el);
}
export function start() {
  document.addEventListener('copy', () => setTimeout(() => keep(getSelection().toString())), true); bus.addEventListener('copied', e => keep(e.detail));
  bus.addEventListener('sound', e => blip(e.detail)); bus.addEventListener('settings', night); night(); watch();
}
export const signSound = () => blip('sign');
