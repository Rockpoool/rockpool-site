import { h, icon, btn, toggle, seg, select, input, field, upload, ask, toast, saveToDisk, day } from '../core/ui.js';
import { settings, saveSettings, set, get, keys, tx } from '../core/db.js';
import * as fs from '../core/fs.js';
import { thumb } from '../core/wallpaper.js';
import { ENGINES } from '../core/shell.js';
import { setEmbed, has } from '../core/ext.js';
import { fillIcons } from '../core/sites.js';

const toData = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
const toBlob = d => { const [m, b] = d.split(','), s = atob(b); return new Blob([Uint8Array.from(s, c => c.charCodeAt(0))], { type: m.slice(5).replace(/;base64$/, '') }); };
export async function backup() {
  const kv = {}, nodes = [];
  for (const k of await keys()) { const v = await get(k); kv[k] = v instanceof Blob ? { $blob: await toData(v) } : v; }
  for (const n of await fs.all()) nodes.push({ ...n, blob: n.blob ? await toData(n.blob) : null });
  const alarms = globalThis.chrome?.storage ? await chrome.storage.local.get(null) : {};
  return new Blob([JSON.stringify({ rockpool: 1, at: new Date().toISOString(), settings, kv, nodes, alarms })], { type: 'application/json' });
}
export async function restoreBackup(file) {
  let d; try { d = JSON.parse(await file.text()); } catch {} if (d?.rockpool !== 1 || !Array.isArray(d.nodes)) throw Error('That isn’t a Rockpool backup.');
  // Decode everything before touching what is already here, so a damaged backup changes nothing.
  const nodes = d.nodes.map(n => { const o = { ...n }; if (n.blob) o.blob = toBlob(n.blob); else delete o.blob; return o; }), kv = Object.entries(d.kv).map(([k, v]) => [k, v?.$blob ? toBlob(v.$blob) : v]);
  await tx('nodes', 'readwrite', s => { s.clear(); nodes.forEach(n => s.put(n)); }); await tx('kv', 'readwrite', s => { s.clear(); kv.forEach(([k, v]) => s.put(v, k)); });
  if (globalThis.chrome?.storage && d.alarms) await chrome.storage.local.set(d.alarms);
  localStorage.removeItem('rp:session'); saveSettings({ ...d.settings, embed: false });
}
export default async function (ctx) {
  const side = h('aside', { class: 'side' }), main = h('div', { class: 'main pad' }); ctx.root.append(h('div', { class: 'split' }, side, main));
  const P = {
    look: ['Look', 'palette', () => {
      const scenes = [['tide', 'Tide'], ['kelp', 'Kelp'], ['dunes', 'Dunes'], ['night', 'Night']].map(([k, n]) => { const c = h('canvas', { width: 220, height: 130 }); requestAnimationFrame(() => thumb(k, c)); return h('button', { class: 'scene' + (settings.wall === k ? ' on' : ''), onclick: () => { saveSettings({ wall: k }); go('look'); } }, c, n); });
      return [h('h2', {}, 'Look'), h('div', { class: 'scenes' }, scenes),
        h('div', { class: 'row wrap' }, btn('Use a photo', async () => { const [f] = await upload('image/*', false); if (f) { try { await createImageBitmap(f); } catch { return toast('That image could not be read.'); } await set('wallpaper', f); saveSettings({ wall: 'photo' }); go('look'); } }, { icon: 'image' }), h('label', { class: 'row' }, 'Plain colour', h('input', { type: 'color', value: settings.wallColor, oninput: e => saveSettings({ wall: 'color', wallColor: e.target.value }) }))),
        settings.wall === 'tide' && h('p', { class: 'dim' }, 'Tide follows your clock: the sky changes with the hour and the water rises and falls twice a day.'),
        h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Theme'), seg([['auto', 'Match system'], ['light', 'Light'], ['dark', 'Dark']], settings.theme, v => saveSettings({ theme: v }))),
        h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Accent'), ['#d4355b', '#c2522c', '#8d6512', '#2d7f4f', '#14788c', '#3b6fd4', '#7a55b8'].map(c => h('button', { class: 'sw' + (settings.accent === c ? ' on' : ''), title: c, 'aria-label': 'Accent ' + c, style: { background: c }, onclick: () => { saveSettings({ accent: c }); go('look'); } }))),
        toggle('Moving wallpaper', settings.motion, v => saveSettings({ motion: v }), 'Pauses by itself behind a maximised window'), toggle('Big clock in the water', settings.bigClock, v => saveSettings({ bigClock: v }), 'Shown on the Tide wallpaper'), toggle('Date in the background', settings.showDate, v => saveSettings({ showDate: v }), 'Shown on every wallpaper')]; }],
    desk: ['Desktop', 'monitor', () => [h('h2', {}, 'Desktop'), h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Dock position'), seg([['left', 'Left'], ['bottom', 'Bottom'], ['right', 'Right']], settings.dock, v => saveSettings({ dock: v }))),
      toggle('Hide the dock automatically', settings.autohide, v => saveSettings({ autohide: v }), 'Windows use the whole screen. Point at the dock’s edge and it slides over them'),
      toggle('24-hour clock', settings.clock24, v => saveSettings({ clock24: v })), toggle('Reopen windows in new tabs', settings.restore, v => saveSettings({ restore: v }), 'Brings back the windows you had open'),
      h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Search with'), select(Object.entries(ENGINES).map(([k, v]) => [k, v[0]]), settings.engine, v => saveSettings({ engine: v })))]],
    web: ['Websites', 'globe', () => [h('h2', {}, 'Websites'), h('p', {}, 'Many sites refuse to load inside another page, so Rockpool opens those in a window of their own.'),
      toggle('Let every site open inside Rockpool', settings.embed, async (v, el) => { try { const ok = await setEmbed(v); if (!ok) { el.checked = false; return toast('Access was not given, so nothing changed.'); } saveSettings({ embed: v }); } catch (e) { el.checked = !v; toast(e.message); } }, 'Chrome will ask for access to all sites'),
      h('div', { class: 'note' }, icon('info', 18), h('p', {}, 'When this is on, Rockpool removes the headers that stop framing, along with the page’s own content rules, but only for pages shown inside Rockpool. Ordinary tabs are untouched. Avoid using it for banking or anything sensitive. Some sites still won’t sign you in this way.')),
      toggle('Ask Google for missing icons', settings.googleIcons, v => { saveSettings({ googleIcons: v }); if (v) fillIcons(true); }, 'Rockpool asks the website first. If it finds nothing, it sends Google the site’s name to get an icon')]],
    data: ['Backup and storage', 'hard-drive', async () => { const e = await navigator.storage.estimate(), files = await fs.all(); return [h('h2', {}, 'Backup and storage'), h('p', {}, `${files.filter(f => f.type === 'file').length} files, using ${fs.bytes(e.usage)}. Everything is kept in this browser on this computer.`), h('div', { class: 'meter' }, h('i', { style: { width: Math.max(.5, e.usage / e.quota * 100) + '%' } })),
      h('p', { class: 'dim' }, 'Removing Rockpool from Chrome deletes your files, so save a backup first. A backup is not encrypted.'),
      h('div', { class: 'row wrap' }, btn('Save a backup', async () => { saveToDisk(await backup(), `Rockpool backup ${day()}.json`); toast('Backup saved to your computer'); }, { icon: 'save', kind: 'primary' }), btn('Restore a backup', async () => { const [f] = await upload('.json', false); if (f && await ask('Replace everything with this backup?', 'Your current files, notes and settings in Rockpool will be replaced.', 'Replace everything', 'danger')) try { await restoreBackup(f); location.reload(); } catch (e) { toast(e.message); } }, { icon: 'archive-restore' })),
      h('hr'), btn('Reset Rockpool', async () => { if (await ask('Reset Rockpool?', 'This deletes every file, note and setting in Rockpool. It can’t be undone.', 'Delete everything', 'danger')) { await tx('nodes', 'readwrite', s => s.clear()); await tx('kv', 'readwrite', s => s.clear()); globalThis.chrome?.alarms?.clearAll(); globalThis.chrome?.storage?.local.clear(); localStorage.clear(); location.reload(); } }, { kind: 'plain' })]; }],
    access: ['Permissions', 'lock', async () => { const rows = []; for (const [p, n, why] of [['tabs', 'Tabs', 'Tabs app and tab search'], ['bookmarks', 'Bookmarks', 'Bookmarks app'], ['history', 'History', 'History app'], ['downloads', 'Downloads', 'Downloads app'], ['sessions', 'Closed tabs', 'Reopen closed tabs'], ['notifications', 'Notifications', 'Alarms and reminders']]) { rows.push(toggle(n, await has({ permissions: [p] }), async (v, el) => { try { const ok = await chrome.permissions[v ? 'request' : 'remove']({ permissions: [p] }); if (!ok) el.checked = !v; } catch (e) { el.checked = !v; toast(e.message); } }, why)); } return [h('h2', {}, 'Permissions'), h('p', { class: 'dim' }, 'Each one is off until you allow it. Nothing read this way leaves your computer.'), ...rows]; }],
    about: ['About', 'info', () => [h('h2', {}, 'Rockpool ' + (globalThis.chrome?.runtime?.getManifest?.().version || '')), h('p', {}, 'A desktop that lives in your new tab. No account, no tracking, no ads.'), h('p', { class: 'dim' }, 'Weather uses Open-Meteo and Maps uses OpenStreetMap. They only receive the place you look up. If a website you add has no icon Rockpool can find, it asks Google for one, which tells Google that site’s name. You can turn that off under Websites.'), h('p', { class: 'dim' }, 'Type: Bricolage Grotesque, Onest and Martian Mono (SIL Open Font Licence). Glyphs: Lucide (ISC). Chess rules: chess.js (BSD). QR encoding: qrcode-generator (MIT). “QR Code” is a registered trademark of DENSO WAVE.')]] };
  delete P.access; // needs the real extension, as does opening every site inside Rockpool
  P.web[2] = () => [h('h2', {}, 'Websites'), toggle('Ask Google for missing icons', settings.googleIcons, v => { saveSettings({ googleIcons: v }); if (v) fillIcons(true); }, 'Rockpool asks the website first. If it finds nothing, it sends Google the site’s name to get an icon')];
  async function go(k) { side.replaceChildren(...Object.entries(P).map(([id, [n, ic]]) => h('button', { class: id === k ? 'on' : '', onclick: () => go(id) }, icon(ic, 17), n))); main.replaceChildren(h('div', { class: 'stack' }, (await P[k][2]()).filter(Boolean))); }
  await go(ctx.args.page || 'look'); return { reopen: a => a.page && go(a.page) };
}
