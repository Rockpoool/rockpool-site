// Who uses this copy, how they sign in, and what they look like.
import { h, canvasBlob, loadImage } from './ui.js';
const L = localStorage, real = !!globalThis.chrome?.storage?.session;
export const users = () => RP.json('rpp:users', []);
const keep = l => L.setItem('rpp:users', JSON.stringify(l));
export const me = () => RP.uid === 'guest' ? { id: 'guest', name: 'Guest', avatar: 'whelk' } : users().find(u => u.id === RP.uid);
export function saveMe(patch) { const l = users(), u = l.find(x => x.id === RP.uid); if (u) { Object.assign(u, patch); keep(l); } }
export function addUser(u) { keep([...users().filter(x => x.id !== u.id), u]); L.setItem('rpp:current', u.id); L.removeItem('rpp:draft'); RP.setup = false; }

// ---------- PINs ----------
// Kept only as a salted, slow hash. It keeps people out of the screen; it does not scramble the files underneath.
const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a))), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function hash(pin, salt) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']); return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 250000 }, k, 256)); }
export async function makePin(pin) { const salt = crypto.getRandomValues(new Uint8Array(16)); return { salt: b64(salt), hash: await hash(pin, salt) }; }
const tries = id => RP.json('rpp:tries:' + id, { n: 0, until: 0 });
export const waitFor = id => Math.max(0, Math.ceil((tries(id).until - Date.now()) / 1000));
export async function checkPin(u, pin) {
  if (waitFor(u.id)) return false;
  const ok = await hash(pin, un64(u.pin.salt)) === u.pin.hash;
  if (ok) { L.removeItem('rpp:tries:' + u.id); return true; }
  const n = tries(u.id).n + 1; L.setItem('rpp:tries:' + u.id, JSON.stringify({ n, until: n >= 5 ? Date.now() + Math.min(900, 30 * 2 ** (n - 5)) * 1000 : 0 })); return false;
}

// ---------- Signing in and out ----------
// The browser forgets this when it closes, so the sign-in screen comes back once per browser session.
export const unlocked = async () => real ? (await chrome.storage.session.get('unlocked')).unlocked : sessionStorage.getItem('rpp:unlocked');
export const setUnlocked = async id => { if (real) id ? await chrome.storage.session.set({ unlocked: id }) : await chrome.storage.session.remove('unlocked'); else id ? sessionStorage.setItem('rpp:unlocked', id) : sessionStorage.removeItem('rpp:unlocked'); };
export const line = new BroadcastChannel('rockpool-plus');
export async function become(id) { L.setItem('rpp:current', id); await setUnlocked(id); if (id !== RP.uid) { line.postMessage({ type: 'switch' }); location.reload(); return new Promise(() => {}); } line.postMessage({ type: 'unlock', id }); }
export async function wipe(id) {
  if (id === 'home') L.setItem('rpp:moved', '1');
  for (const k of Object.keys(L)) if (k.startsWith(id === 'home' ? 'rp:' : `rpp:${id}:`) || k === 'rpp:tries:' + id) L.removeItem(k);
  if (globalThis.chrome?.storage?.local) for (const k of Object.keys(await chrome.storage.local.get(null))) if (k.startsWith(`ring:${id}|`)) { await chrome.alarms.clear(k.slice(5)); await chrome.storage.local.remove(k); }
  await new Promise(r => { const q = indexedDB.deleteDatabase(RP.db(id)); q.onsuccess = q.onerror = q.onblocked = r; });
}
export async function removeUser(id) { keep(users().filter(u => u.id !== id)); if (L.getItem('rpp:current') === id) L.removeItem('rpp:current'); await wipe(id); }
export function startSetup() { L.setItem('rpp:draft', 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)); location.reload(); }
export async function cancelSetup() { const id = RP.uid; L.removeItem('rpp:draft'); await wipe(id); location.reload(); }
export async function guest() { await wipe('guest'); L.setItem('rpp:guest:settings', JSON.stringify({ name: 'Guest', wall: 'reef' })); await become('guest'); location.reload(); }

// ---------- Pictures ----------
// Ten small rockpool neighbours, drawn on a 48 grid.
const eye = (x, y, r = 2.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + .5}" cy="${y + .3}" r="${r * .52}" fill="#12313a"/>`;
export const AVATARS = {
  crab: ['#f6c79c', `<path d="M10 20q-5-7 1-10 1 4 5 4M38 20q5-7-1-10-1 4-5 4" fill="none" stroke="#c92f54" stroke-width="4" stroke-linecap="round"/><path d="M13 33l-5 4M35 33l5 4M15 36l-3 5M33 36l3 5" stroke="#a82747" stroke-width="3" stroke-linecap="round"/><ellipse cx="24" cy="29" rx="14" ry="10" fill="#d9405f"/><path d="M19 32q5 4 10 0" fill="none" stroke="#7d1b36" stroke-width="2" stroke-linecap="round"/>${eye(19, 22, 3.4)}${eye(29, 22, 3.4)}`],
  fish: ['#bfe3e6', `<path d="M36 24l9-8v16z" fill="#e08a2c"/><ellipse cx="23" cy="24" rx="16" ry="11" fill="#f0a53e"/><path d="M20 13.500q5 10.500 0 21M29 14.500q4 9.500 0 19" stroke="#fff4dc" stroke-width="3" fill="none"/>${eye(12.500, 21.500, 3)}<path d="M8 28q3 2 5 0" stroke="#7a4710" stroke-width="1.800" fill="none" stroke-linecap="round"/>`],
  star: ['#cfe0f5', `<path d="M24 7q3 0 4 9 1 2 3 2 9 0 10 3 0 3-7 8-2 1-1 4 3 8 1 10-3 2-9-4-1-1-2 0-6 6-9 4-2-2 1-10 1-3-1-4-7-5-7-8 1-3 10-3 2 0 3-2 1-9 4-9z" fill="#e8705a"/><g fill="#f7a78f"><circle cx="24" cy="14" r="1.500"/><circle cx="35" cy="22.500" r="1.500"/><circle cx="13" cy="22.500" r="1.500"/><circle cx="17" cy="38" r="1.500"/><circle cx="31" cy="38" r="1.500"/></g>${eye(20, 25)}${eye(28, 25)}<path d="M21 31q3 2.500 6 0" stroke="#7a2b1f" stroke-width="1.800" fill="none" stroke-linecap="round"/>`],
  octopus: ['#f3dc8f', `<path d="M11 24q0-14 13-14t13 14q0 6 2 9 2 4-2 5-3 0-4-4-1 6-5 6-3-1-3-5-1-1-2 0 0 4-3 5-4 0-5-6-1 4-4 4-4-1-2-5 2-3 2-9z" fill="#7a55b8"/>${eye(19, 22, 3.200)}${eye(29, 22, 3.200)}<path d="M21 28q3 2.500 6 0" stroke="#3e2766" stroke-width="1.900" fill="none" stroke-linecap="round"/>`],
  jelly: ['#1f4a63', `<path d="M14 26q1 7-1 13M20 27q2 8 0 14M28 27q-2 8 0 14M34 26q-1 7 1 13" stroke="#f3b6cf" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="M9 27q0-17 15-17t15 17q-3 2.500-5 0-3 2.500-5 0-2.500 2.500-5 0-2.500 2.500-5 0-2 2.500-5 0-2 2.500-5 0z" fill="#ef8db4"/>${eye(19, 21)}${eye(29, 21)}`],
  turtle: ['#d6ecd2', `<ellipse cx="39" cy="26" rx="6" ry="5" fill="#8cc06a"/><path d="M12 33l-5 5M30 34l4 5" stroke="#8cc06a" stroke-width="6" stroke-linecap="round"/><path d="M7 31q0-17 14-17t14 17q-14 5-28 0z" fill="#3f8a4f"/><path d="M14 20l7 4 7-4M21 24v8M12 30l9-6 9 6" stroke="#2c6539" stroke-width="2" fill="none"/>${eye(40.500, 24.500, 2)}`],
  whale: ['#f7d3c4', `<path d="M37 17q0-6 5-8 0 4 3 6-3 3-6 3" fill="#31688f"/><path d="M4 26q2-12 16-12 14 0 17 6 2-2 3-4l2 2q0 18-20 18Q5 37 4 26z" fill="#3b7ba8"/><path d="M5 29q12 6 26 5-6 4-13 3-11-1-13-8z" fill="#dcecf4"/>${eye(12, 24, 2.300)}<path d="M19 10q-1-4-4-4M19 10q1-4 4-4" stroke="#6fb0d6" stroke-width="2" fill="none" stroke-linecap="round"/>`],
  urchin: ['#bfe3da', `<g stroke="#4a3570" stroke-width="2.600" stroke-linecap="round">${Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.283; return `<path d="M${(24 + Math.cos(a) * 11).toFixed(1)} ${(26 + Math.sin(a) * 11).toFixed(1)}L${(24 + Math.cos(a) * 18).toFixed(1)} ${(26 + Math.sin(a) * 18).toFixed(1)}"/>`; }).join('')}</g><circle cx="24" cy="26" r="12" fill="#6a4c9c"/>${eye(20, 25, 3)}${eye(28, 25, 3)}<path d="M21 31q3 2 6 0" stroke="#2f1f4d" stroke-width="1.800" fill="none" stroke-linecap="round"/>`],
  seal: ['#a9c6dc', `<path d="M12 42q-2-28 12-28t12 28z" fill="#6d7f88"/><path d="M16 42q0-14 8-14t8 14z" fill="#a8b6bc"/>${eye(19, 23, 2.700)}${eye(29, 23, 2.700)}<ellipse cx="24" cy="28" rx="3" ry="2" fill="#22343b"/><path d="M15 29l-6-1M15 31l-6 1M33 29l6-1M33 31l6 1" stroke="#e9f0f2" stroke-width="1.200" stroke-linecap="round"/>`],
  whelk: ['#e7d9f3', `<path d="M24 8q12 6 13 18 0 12-13 13-13-1-13-11 0-8 9-9 8 0 8 7 0 5-5 5-4 0-4-3" fill="#e9b46a" stroke="#a8702c" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 8q2 6-2 11" stroke="#a8702c" stroke-width="2.200" fill="none"/>`]
};
export function face(u, size = 40) {
  const a = AVATARS[u?.avatar], el = h('span', { class: 'face', style: { '--s': size + 'px', background: a?.[0] || '#bfe3e6' } });
  if (u?.avatar?.startsWith?.('data:image/')) el.append(h('img', { src: u.avatar, alt: '', draggable: false }));
  else el.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${(a || AVATARS.fish)[1]}</svg>`;
  return el;
}
export async function photoFace(file) { const u = URL.createObjectURL(file); try { const i = await loadImage(u), s = Math.min(i.width, i.height), c = h('canvas', { width: 160, height: 160 }); c.getContext('2d').drawImage(i, (i.width - s) / 2, (i.height - s) / 2, s, s, 0, 0, 160, 160); return c.toDataURL('image/jpeg', .85); } finally { URL.revokeObjectURL(u); } }
