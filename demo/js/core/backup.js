// Everything in Rockpool as one thing you can carry: a backup file, or a save code to paste.
import { settings, saveSettings, get, keys, tx } from './db.js';
import * as fs from './fs.js';
import { ring } from './ext.js';

const toData = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
const toBytes = s => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; };
const toBlob = d => { const i = d.indexOf(','); return new Blob([toBytes(d.slice(i + 1))], { type: d.slice(5, i).replace(/;base64$/, '') }); };
const pipe = (blob, stream) => new Response(blob.stream().pipeThrough(stream)).blob();

export async function backup() {
  const kv = {}, nodes = [];
  for (const k of await keys()) { const v = await get(k); kv[k] = v instanceof Blob ? { $blob: await toData(v) } : v; }
  for (const n of await fs.all()) nodes.push({ ...n, blob: n.blob ? await toData(n.blob) : null });
  const alarms = globalThis.chrome?.storage ? await chrome.storage.local.get(null) : {};
  return new Blob([JSON.stringify({ rockpool: 1, at: new Date().toISOString(), settings, kv, nodes, alarms })], { type: 'application/json' });
}
const web = u => /^https?:\/\//i.test(u || '');
async function apply(text) {
  let d; try { d = JSON.parse(text); } catch {}
  if (d?.rockpool !== 1 || !Array.isArray(d.nodes) || !d.kv || !d.settings) throw Error('That isn’t from Rockpool.');
  // Decode everything before touching what is already here, so a damaged copy changes nothing.
  const nodes = d.nodes.map(n => { const o = { ...n }; if (n.blob) o.blob = toBlob(n.blob); else delete o.blob; return o; });
  const kv = Object.entries(d.kv).map(([k, v]) => [k, v?.$blob ? toBlob(v.$blob) : v]);
  const next = { ...d.settings, embed: false, webapps: (d.settings.webapps || []).filter(w => web(w.url)) };
  await tx('nodes', 'readwrite', s => { s.clear(); nodes.forEach(n => s.put(n)); });
  await tx('kv', 'readwrite', s => { s.clear(); kv.forEach(([k, v]) => s.put(v, k)); });
  if (globalThis.chrome?.storage) {
    const old = Object.keys(await chrome.storage.local.get(null)).filter(k => k.startsWith('ring:'));
    await chrome.storage.local.remove(old); for (const k of old) await chrome.alarms.clear(k.slice(5));
    for (const [k, v] of Object.entries(d.alarms || {})) if (k.startsWith('ring:') && (v.daily || v.when > Date.now())) await ring(k.slice(5), v);
  }
  localStorage.removeItem('rp:session'); saveSettings(next);
}
export const restoreBackup = async file => apply(await file.text());

const MARK = 'ROCKPOOL1-';
export async function makeCode() { return MARK + (await toData(await pipe(await backup(), new CompressionStream('gzip')))).split(',')[1]; }
export async function useCode(code) {
  code = code.replace(/\s+/g, '');
  if (!code.startsWith(MARK)) throw Error('That isn’t a Rockpool save code. It should start with ' + MARK);
  let text; try { text = await (await pipe(new Blob([toBytes(code.slice(MARK.length))]), new DecompressionStream('gzip'))).text(); } catch { throw Error('Part of that code is missing. Copy the whole thing and try again.'); }
  await apply(text);
}
