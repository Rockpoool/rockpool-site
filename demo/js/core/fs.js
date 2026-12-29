import { tx, broadcast, get as kget, set as kset } from './db.js';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const PLACES = { desktop: 'Desktop', documents: 'Documents', pictures: 'Pictures', music: 'Music', downloads: 'Downloads' };
const changed = () => broadcast('fs', {});

const TYPES = { txt: 'text/plain', md: 'text/markdown', html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', csv: 'text/csv', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', webm: 'video/webm', mp4: 'video/mp4', pdf: 'application/pdf', zip: 'application/zip', vcf: 'text/vcard', doc: 'text/html', sheet: 'application/json' };
export const ext = n => (n.match(/\.([^.]+)$/)?.[1] || '').toLowerCase();
export const mimeOf = n => TYPES[ext(n)] || 'application/octet-stream';
export function kind(n) {
  if (n.type === 'dir') return 'folder';
  const e = ext(n.name), m = n.mime || mimeOf(n.name);
  if (e === 'doc') return 'doc';
  if (e === 'sheet' || e === 'csv') return 'sheet';
  if (m.startsWith('image/')) return 'image';
  if (m.startsWith('audio/')) return 'audio';
  if (m.startsWith('video/')) return 'video';
  if (m === 'application/pdf') return 'pdf';
  if (m.startsWith('text/') || /^(json|js|ts|jsx|tsx|py|yml|yaml|xml|liquid|sh|log|ini|toml)$/.test(e)) return 'text';
  return 'other';
}
export const iconFor = n => ({ folder: 'folder', doc: 'file-text', sheet: 'table', image: 'image', audio: 'music', video: 'film', text: 'file-code', pdf: 'file-text' })[kind(n)] || 'file';
export const appFor = n => ({ doc: 'writer', sheet: 'sheet', image: 'photos', audio: 'music', video: 'photos', text: 'code', pdf: 'pdf' })[kind(n)] || (ext(n.name) === 'zip' ? 'archive' : undefined);

export async function init() {
  if (await kget('fs:ready')) return false;
  for (const [id, name] of Object.entries(PLACES)) await tx('nodes', 'readwrite', s => s.put({ id, name, parent: 'root', type: 'dir', mtime: Date.now(), size: 0 }));
  await kset('fs:ready', true);
  return true;
}
export const node = id => id === 'root' ? Promise.resolve({ id: 'root', name: 'Home', type: 'dir' }) : id === 'trash' ? Promise.resolve({ id: 'trash', name: 'Trash', type: 'dir' }) : tx('nodes', 'readonly', s => s.get(id));
export const all = () => tx('nodes', 'readonly', s => s.getAll());
export async function list(parent) {
  const r = await tx('nodes', 'readonly', s => s.index('parent').getAll(parent));
  return r.sort((a, b) => (a.type === b.type ? 0 : a.type === 'dir' ? -1 : 1) || a.name.localeCompare(b.name, undefined, { numeric: true }));
}
const put = n => tx('nodes', 'readwrite', s => s.put(n));
export async function freeName(parent, name) {
  const names = new Set((await list(parent)).map(n => n.name.toLowerCase()));
  if (!names.has(name.toLowerCase())) return name;
  const e = ext(name), base = e ? name.slice(0, -e.length - 1) : name;
  for (let i = 2; ; i++) { const t = `${base} ${i}${e ? '.' + e : ''}`; if (!names.has(t.toLowerCase())) return t; }
}
export async function mkdir(parent, name) {
  const n = { id: uid(), parent, name: await freeName(parent, name), type: 'dir', mtime: Date.now(), size: 0 };
  await put(n); changed(); return n;
}
export async function create(parent, name, data = '', mime) {
  mime ||= data.type || mimeOf(name);
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  const n = { id: uid(), parent, name: await freeName(parent, name), type: 'file', mime, size: blob.size, mtime: Date.now(), blob };
  await put(n); changed(); return n;
}
export async function update(id, data) {
  const n = await node(id);
  if (!n) throw new Error('That file no longer exists.');
  n.blob = data instanceof Blob ? data : new Blob([data], { type: n.mime });
  if (data instanceof Blob && data.type) n.mime = data.type;
  n.size = n.blob.size; n.mtime = Date.now();
  await put(n); changed(); return n;
}
export async function rename(id, name) {
  const n = await node(id); name = name.trim().replace(/\//g, '-');
  if (!name || name === n.name) return n;
  n.name = await freeName(n.parent, name); if (n.type === 'file') n.mime = mimeOf(n.name) === 'application/octet-stream' ? n.mime : mimeOf(n.name);
  await put(n); changed(); return n;
}
export async function move(id, parent) {
  const n = await node(id);
  if (!n || n.parent === parent || PLACES[id]) return;
  for (let p = parent; p && p !== 'root'; p = (await node(p))?.parent) if (p === id) throw new Error('A folder can’t go inside itself.');
  n.name = await freeName(parent, n.name); n.parent = parent; delete n.from;
  await put(n); changed();
}
export async function copy(id, parent) {
  const n = await node(id);
  if (n.type === 'file') return create(parent, n.name, n.blob, n.mime);
  const kids = await list(id), d = await mkdir(parent, n.name);
  for (const k of kids) if (k.id !== d.id) await copy(k.id, d.id);
  return d;
}
export async function trash(id) {
  if (PLACES[id]) throw new Error('Built-in folders stay put.');
  const n = await node(id); n.from = n.parent; n.parent = 'trash'; await put(n); changed();
}
export async function restore(id) {
  const n = await node(id), home = n.from && await node(n.from) ? n.from : 'desktop';
  n.name = await freeName(home, n.name); n.parent = home; delete n.from; await put(n); changed();
}
export async function erase(id) {
  for (const k of await list(id)) await erase(k.id);
  await tx('nodes', 'readwrite', s => s.delete(id)); changed();
}
export async function path(id) {
  const out = [];
  for (let n = await node(id); n; n = n.parent ? await node(n.parent) : null) out.unshift(n);
  if (out[0]?.id !== 'root' && out[0]?.id !== 'trash') out.unshift({ id: 'root', name: 'Home', type: 'dir' });
  return out;
}
export async function resolve(p, from = 'root') {
  let cur = p.startsWith('/') || p.startsWith('~') ? 'root' : from;
  for (const part of p.replace(/^~/, '').split('/').filter(Boolean)) {
    if (part === '.') continue;
    if (part === '..') { cur = (await node(cur))?.parent || 'root'; continue; }
    const hit = (await list(cur)).find(n => n.name.toLowerCase() === part.toLowerCase());
    if (!hit) return null;
    cur = hit.id;
  }
  return node(cur);
}
export async function putNode(n) { await put(n); }
export const bytes = b => b < 1000 ? b + ' B' : b < 1e6 ? (b / 1e3).toFixed(1) + ' KB' : b < 1e9 ? (b / 1e6).toFixed(1) + ' MB' : (b / 1e9).toFixed(2) + ' GB';
