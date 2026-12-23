// Your own wallpapers: pictures from this computer, and pictures from a link.
import { get, set, del, settings, saveSettings } from './db.js';
import { uid } from './fs.js';
import { loadImage } from './ui.js';

const LIMIT = 40e6;
export const walls = () => get('walls', []);
export const blobOf = id => get('wall:' + id);
const use = id => saveSettings({ wall: 'photo', wallId: id });
async function open(blob) { const u = URL.createObjectURL(blob); try { return await loadImage(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); } }

async function keep(entry, blob) {
  const w = { id: uid(), at: Date.now(), ...entry };
  if (blob) await set('wall:' + w.id, blob);
  await set('walls', [...await walls(), w]); use(w.id); return w;
}
export async function addFile(blob, name = 'Picture') {
  await open(blob).catch(() => { throw Error('That picture could not be read.'); });
  return keep({ name: name.replace(/\.[^.]+$/, ''), from: 'computer' }, blob);
}
// Saves a copy when the website allows it. Otherwise the picture is loaded from its link each time.
export async function addLink(url) {
  const old = (await walls()).find(w => w.url === url); if (old) { use(old.id); return old; }
  const name = decodeURIComponent(new URL(url).pathname.split('/').pop() || '').replace(/\.[^.]+$/, '') || new URL(url).hostname;
  let blob = null, page = false;
  try {
    const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000) });
    page = /text\/html/.test(r.headers.get('content-type') || '');
    if (r.ok && !page && +(r.headers.get('content-length') || 0) < LIMIT) { const b = await r.blob(); if (b.size < LIMIT && await open(b).catch(() => null)) blob = b; }
  } catch {}
  if (!blob && (page || !await fromLink(url))) throw Error(page ? 'That link is a web page, not a picture. Right-click the picture itself and choose “Copy image address”.' : 'No picture loaded from that link. Check it, or save the picture and add it from your computer.');
  return keep({ name, url, from: 'link', copied: !!blob }, blob);
}
const fromLink = url => new Promise(ok => { const i = new Image(), t = setTimeout(() => ok(null), 20000); i.referrerPolicy = 'no-referrer'; i.onload = () => { clearTimeout(t); ok(i); }; i.onerror = () => { clearTimeout(t); ok(null); }; i.src = url; });

export async function picture(id) {
  const blob = await blobOf(id); if (blob) return open(blob).catch(() => null);
  const w = (await walls()).find(w => w.id === id); return w?.url ? fromLink(w.url) : null;
}
export async function remove(id) {
  const all = await walls(), i = all.findIndex(w => w.id === id), w = all[i], blob = await blobOf(id), used = settings.wall === 'photo' && settings.wallId === id;
  await set('walls', all.filter(x => x.id !== id)); await del('wall:' + id); if (used) saveSettings({ wall: 'tide', wallId: null });
  return async () => { if (blob) await set('wall:' + id, blob); const now = await walls(); now.splice(i, 0, w); await set('walls', now); if (used) use(id); };
}
// Before 1.4 there was room for one picture. Move it into the list.
export async function upgrade() {
  const old = await get('wallpaper'); if (!old) return;
  const id = 'first'; await set('wall:' + id, old);
  if (!(await walls()).some(w => w.id === id)) await set('walls', [{ id, name: 'My picture', from: 'computer', at: Date.now() }, ...await walls()]);
  await del('wallpaper'); if (settings.wall === 'photo' && !settings.wallId) use(id);
}
