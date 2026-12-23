import { h, icon, btn, ibtn, prompt, toggle, seg, select, input, field, upload, ask, toast, saveToDisk, day } from '../core/ui.js';
import { settings, saveSettings, set, get, keys, tx } from '../core/db.js';
import * as fs from '../core/fs.js';
import { thumb } from '../core/wallpaper.js';
import { ENGINES, toUrl } from '../core/shell.js';
import { walls, blobOf, addFile, addLink, remove } from '../core/walls.js';
import { setEmbed, has } from '../core/ext.js';
import { fillIcons } from '../core/sites.js';
import { backup, restoreBackup } from '../core/backup.js';
import { copyCodeButton, fileCodeButton, enterCode } from '../core/savecode.js';
import { checkNow } from '../core/updates.js';

export default async function (ctx) {
  const side = h('aside', { class: 'side' }), main = h('div', { class: 'main pad' }); ctx.root.append(h('div', { class: 'split' }, side, main));
  const P = {
    look: ['Look', 'palette', async () => {
      const tile = (on, pic, name, use, extra) => h('div', { class: 'scene' + (on ? ' on' : '') }, h('button', { onclick: use, 'aria-pressed': String(on), title: name }, pic, h('span', {}, name)), extra);
      const scenes = [['tide', 'Tide'], ['kelp', 'Kelp'], ['dunes', 'Dunes'], ['night', 'Night']].map(([k, n]) => { const c = h('canvas', { width: 220, height: 130 }); requestAnimationFrame(() => thumb(k, c)); return tile(settings.wall === k, c, n, () => { saveSettings({ wall: k }); go('look'); }); });
      const mine = await Promise.all((await walls()).map(async w => {
        const blob = await blobOf(w.id), src = blob ? URL.createObjectURL(blob) : w.url, free = () => blob && URL.revokeObjectURL(src);
        const pic = h('img', { referrerPolicy: 'no-referrer', alt: '', draggable: false, src, onload: free, onerror: free });
        return tile(settings.wall === 'photo' && settings.wallId === w.id, pic, w.name, () => { saveSettings({ wall: 'photo', wallId: w.id }); go('look'); },
          [h('small', { class: 'from', title: w.from === 'link' ? w.url + (w.copied ? '' : '\nLoaded from the link each time') : 'From this computer' }, icon(w.from === 'link' ? 'link' : 'monitor', 13)), ibtn('x', 'Remove ' + w.name, async () => { const undo = await remove(w.id); go('look'); toast('Wallpaper removed', { action: 'Undo', run: async () => { await undo(); go('look'); } }); }, { size: 14 })]);
      }));
      const add = async f => { try { await f(); } catch (e) { toast(e.message, { ms: 7000 }); } go('look'); };
      return [h('h2', {}, 'Look'), h('div', { class: 'scenes' }, scenes, mine),
        h('div', { class: 'row wrap' }, btn('Add from computer', async () => { const f = await upload('image/*'); if (f.length) add(async () => { for (const x of f) await addFile(x, x.name); }); }, { icon: 'image' }),
          btn('Add from a link', async () => { const v = await prompt('Add a wallpaper from a link', '', { label: 'Picture address', placeholder: 'https://example.com/beach.jpg', yes: 'Add' }), u = v && toUrl(v); if (!v) return; if (!u) return toast('That address doesn’t look right. It should start with https://'); toast('Getting the picture'); add(() => addLink(u)); }, { icon: 'link' }),
          h('label', { class: 'row' }, 'Plain colour', h('input', { type: 'color', value: settings.wallColor, oninput: e => saveSettings({ wall: 'color', wallColor: e.target.value }) }))),
        settings.wall === 'tide' && h('p', { class: 'dim' }, 'Tide follows your clock: the sky changes with the hour and the water rises and falls twice a day.'),
        h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Theme'), seg([['auto', 'Match system'], ['light', 'Light'], ['dark', 'Dark']], settings.theme, v => saveSettings({ theme: v }))),
        h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Accent'), ['#d4355b', '#c2522c', '#8d6512', '#2d7f4f', '#14788c', '#3b6fd4', '#7a55b8'].map(c => h('button', { class: 'sw' + (settings.accent === c ? ' on' : ''), title: c, 'aria-label': 'Accent ' + c, style: { background: c }, onclick: () => { saveSettings({ accent: c }); go('look'); } }))),
        toggle('Moving wallpaper', settings.motion, v => saveSettings({ motion: v }), 'Pauses by itself behind a maximised window'), toggle('Big clock', settings.bigClock, v => saveSettings({ bigClock: v }), 'On every wallpaper except your own pictures'), toggle('Date in the background', settings.showDate, v => saveSettings({ showDate: v }), 'On every wallpaper except your own pictures')]; }],
    desk: ['Desktop', 'monitor', () => [h('h2', {}, 'Desktop'), h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Dock position'), seg([['left', 'Left'], ['bottom', 'Bottom'], ['right', 'Right']], settings.dock, v => saveSettings({ dock: v }))),
      toggle('Hide the dock automatically', settings.autohide, v => saveSettings({ autohide: v }), 'Windows use the whole screen. Point at the dock’s edge and it slides over them'),
      toggle('24-hour clock', settings.clock24, v => saveSettings({ clock24: v })), toggle('Reopen windows in new tabs', settings.restore, v => saveSettings({ restore: v }), 'Brings back the windows you had open'),
      h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Search with'), select(Object.entries(ENGINES).map(([k, v]) => [k, v[0]]), settings.engine, v => saveSettings({ engine: v })))]],
    web: ['Websites', 'globe', () => [h('h2', {}, 'Websites'), h('p', {}, 'Many sites refuse to load inside another page, so Rockpool opens those in a window of their own.'),
      toggle('Let every site open inside Rockpool', settings.embed, async (v, el) => { try { const ok = await setEmbed(v); if (!ok) { el.checked = false; return toast('Access was not given, so nothing changed.'); } saveSettings({ embed: v }); } catch (e) { el.checked = !v; toast(e.message); } }, 'Chrome will ask for access to all sites'),
      h('div', { class: 'note' }, icon('info', 18), h('p', {}, 'When this is on, Rockpool removes the headers that stop framing, along with the page’s own content rules, but only for pages shown inside Rockpool. Ordinary tabs are untouched. Avoid using it for banking or anything sensitive. Some sites still won’t sign you in this way.')),
      toggle('Ask Google for missing icons', settings.googleIcons, v => { saveSettings({ googleIcons: v }); if (v) fillIcons(true); }, 'Rockpool asks the website first. If it finds nothing, it sends Google the site’s name to get an icon')]],
    data: ['Backup and storage', 'hard-drive', async () => { const e = await navigator.storage.estimate(), files = await fs.all(); return [h('h2', {}, 'Backup and storage'), h('p', {}, `${files.filter(f => f.type === 'file').length} files, using ${fs.bytes(e.usage)}. Everything is kept in this browser on this computer.`), h('div', { class: 'meter' }, h('i', { style: { width: Math.max(.5, e.usage / e.quota * 100) + '%' } })),
      h('p', { class: 'dim' }, 'Removing Rockpool from Chrome deletes your files, so save a copy first. Anyone who has your code or backup can read what’s in it, so keep it private.'),
      h('h3', {}, 'Save code'), h('p', {}, 'One code with everything: files, notes, settings, wallpapers and alarms. Put it into a new version, a new folder or another computer.'),
      h('div', { class: 'row wrap' }, copyCodeButton({ kind: 'primary' }), fileCodeButton(), btn('Use a save code', enterCode, { icon: 'archive-restore' })),
      h('h3', {}, 'Backup file'),
      h('div', { class: 'row wrap' }, btn('Save a backup', async () => { saveToDisk(await backup(), `Rockpool backup ${day()}.json`); toast('Backup saved to your computer'); }, { icon: 'save' }), btn('Restore a backup', async () => { const [f] = await upload('.json', false); if (f && await ask('Replace everything with this backup?', 'Your current files, notes and settings in Rockpool will be replaced.', 'Replace everything', 'danger')) try { await restoreBackup(f); location.reload(); } catch (e) { toast(e.message); } }, { icon: 'archive-restore' })),
      h('hr'), btn('Reset Rockpool', async () => { if (await ask('Reset Rockpool?', 'This deletes every file, note and setting in Rockpool. It can’t be undone.', 'Delete everything', 'danger')) { await tx('nodes', 'readwrite', s => s.clear()); await tx('kv', 'readwrite', s => s.clear()); globalThis.chrome?.alarms?.clearAll(); globalThis.chrome?.storage?.local.clear(); localStorage.clear(); location.reload(); } }, { kind: 'plain' })]; }],
    access: ['Permissions', 'lock', async () => { const rows = []; for (const [p, n, why] of [['tabs', 'Tabs', 'Tabs app and tab search'], ['bookmarks', 'Bookmarks', 'Bookmarks app'], ['history', 'History', 'History app'], ['downloads', 'Downloads', 'Downloads app'], ['sessions', 'Closed tabs', 'Reopen closed tabs'], ['notifications', 'Notifications', 'Alarms and reminders']]) { rows.push(toggle(n, await has({ permissions: [p] }), async (v, el) => { try { const ok = await chrome.permissions[v ? 'request' : 'remove']({ permissions: [p] }); if (!ok) el.checked = !v; } catch (e) { el.checked = !v; toast(e.message); } }, why)); } return [h('h2', {}, 'Permissions'), h('p', { class: 'dim' }, 'Each one is off until you allow it. Nothing read this way leaves your computer.'), ...rows]; }],
    about: ['About', 'info', () => [h('h2', {}, 'Rockpool ' + (globalThis.chrome?.runtime?.getManifest?.().version || '')), h('p', {}, 'A desktop that lives in your new tab. No account, no tracking, no ads.'),
      h('div', { class: 'row wrap' }, btn('Check for an update', checkNow, { icon: 'refresh-cw' })), toggle('Tell me when there’s an update', settings.updates, v => saveSettings({ updates: v }), 'Reads the latest version number from GitHub every few hours'), h('p', { class: 'dim' }, 'Weather uses Open-Meteo and Maps uses OpenStreetMap. They only receive the place you look up. If a website you add has no icon Rockpool can find, it asks Google for one, which tells Google that site’s name. You can turn that off under Websites.'), h('p', { class: 'dim' }, 'Type: Bricolage Grotesque, Onest and Martian Mono (SIL Open Font Licence). Glyphs: Lucide (ISC). Chess rules: chess.js (BSD). QR encoding: qrcode-generator (MIT). “QR Code” is a registered trademark of DENSO WAVE.')]] };
  for (const k of Object.keys(P)) if (k !== 'look' && k !== 'desk') delete P[k]; // the rest is in the full version
  async function go(k) { side.replaceChildren(...Object.entries(P).map(([id, [n, ic]]) => h('button', { class: id === k ? 'on' : '', onclick: () => go(id) }, icon(ic, 17), n))); main.replaceChildren(h('div', { class: 'stack' }, (await P[k][2]()).filter(Boolean))); }
  await go(ctx.args.page || 'look'); return { reopen: a => a.page && go(a.page) };
}
