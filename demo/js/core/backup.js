// Everything in Rockpool as one thing you can carry: a backup file, or a save code to paste.
import { settings, saveSettings, get, keys, tx } from './db.js';
import * as fs from './fs.js';
import { ring } from './ext.js';
import { merge } from './merge.js';

const toData = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
const toBytes = s => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; };
const toBlob = d => { const i = d.indexOf(','); return new Blob([toBytes(d.slice(i + 1))], { type: d.slice(5, i).replace(/;base64$/, '') }); };
const pipe = (blob, stream) => new Response(blob.stream().pipeThrough(stream)).blob();

// Pictures can sit anywhere inside an app's data (a Flipbook is a list of them), so look all the way down.
async function pack(v) { if (v instanceof Blob) return { $blob: await toData(v) }; if (Array.isArray(v)) return Promise.all(v.map(pack)); if (v && typeof v === 'object') return Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await pack(x)]))); return v; }
function unpack(v) { if (Array.isArray(v)) return v.map(unpack); if (v && typeof v === 'object') return typeof v.$blob === 'string' ? toBlob(v.$blob) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unpack(x)])); return v; }
const mineOnly = () => 'ring:' + RP.uid + '|';
async function gather() {
  const kv = {}, alarms = {}, mine = mineOnly(); for (const k of await keys()) kv[k] = await get(k);
  if (globalThis.chrome?.storage) for (const [k, v] of Object.entries(await chrome.storage.local.get(null))) if (k.startsWith(mine)) { const { uid, who, ...info } = v; alarms['ring:' + k.slice(mine.length)] = info; }
  return { settings: { ...settings }, kv, nodes: await fs.all(), alarms };
}
export async function backup() {
  const d = await gather(), nodes = []; for (const n of d.nodes) nodes.push({ ...n, blob: n.blob ? await toData(n.blob) : null });
  return new Blob([JSON.stringify({ rockpool: 1, at: new Date().toISOString(), settings: d.settings, kv: await pack(d.kv), nodes, alarms: d.alarms })], { type: 'application/json' });
}
const web = u => /^https?:\/\//i.test(u || '');
async function apply(text, both) {
  let d; try { d = JSON.parse(text); } catch {}
  if (d?.rockpool !== 1 || !Array.isArray(d.nodes) || !d.kv || !d.settings) throw Error('That isn’t from Rockpool.');
  // Decode everything before touching what is already here, so a damaged copy changes nothing.
  const nodes = d.nodes.map(n => { const o = { ...n }; if (n.blob) o.blob = toBlob(n.blob); else delete o.blob; return o; });
  const kv = Object.entries(d.kv).map(([k, v]) => [k, unpack(v)]);
  if (both) return addTo({ ...d, nodes, kv: Object.fromEntries(kv) });
  const next = { ...d.settings, embed: false, name: settings.name || d.settings.name || '', webapps: (d.settings.webapps || []).filter(w => web(w.url)) };
  await tx('nodes', 'readwrite', s => { s.clear(); nodes.forEach(n => s.put(n)); });
  await tx('kv', 'readwrite', s => { s.clear(); kv.forEach(([k, v]) => s.put(v, k)); });
  if (globalThis.chrome?.storage) {
    const mine = 'ring:' + RP.uid + '|', old = Object.keys(await chrome.storage.local.get(null)).filter(k => k.startsWith(mine));
    await chrome.storage.local.remove(old); for (const k of old) await chrome.alarms.clear(k.slice(5));
    for (const [k, v] of Object.entries(d.alarms || {})) if (k.startsWith('ring:') && (v.daily || v.when > Date.now())) await ring(k.slice(5), v);
  }
  RP.store.removeItem('session'); saveSettings(next);
}
// Keep both. Everything is worked out before anything is written.
async function addTo(theirs) {
  theirs.settings.webapps = (theirs.settings.webapps || []).filter(w => web(w.url));
  const m = await merge(await gather(), theirs);
  await tx('nodes', 'readwrite', s => { m.nodes.forEach(n => s.put(n)); }); await tx('kv', 'readwrite', s => { Object.entries(m.kv).forEach(([k, v]) => s.put(v, k)); });
  for (const [name, text] of m.extra) await fs.create('documents', name, text);
  if (globalThis.chrome?.storage) for (const [k, v] of Object.entries(m.alarms)) if (v.daily || v.when > Date.now()) await ring(k.slice(5), v);
  saveSettings(m.settings); return m;
}
export const restoreBackup = async (file, both) => apply(await file.text(), both);

const MARK = 'ROCKPOOL1-';
export async function makeCode() { return MARK + (await toData(await pipe(await backup(), new CompressionStream('gzip')))).split(',')[1]; }
export async function useCode(code, both) {
  code = code.replace(/\s+/g, '');
  if (!code.startsWith(MARK)) throw Error('That isn’t a Rockpool save code. It should start with ' + MARK);
  let text; try { text = await (await pipe(new Blob([toBytes(code.slice(MARK.length))]), new DecompressionStream('gzip'))).text(); } catch { throw Error('Part of that code is missing. Copy the whole thing and try again.'); }
  return apply(text, both);
}
