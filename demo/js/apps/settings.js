import { h, icon, btn, ibtn, prompt, dialog, toggle, seg, select, input, field, upload, ask, toast, saveToDisk, day } from '../core/ui.js';
import { settings, saveSettings, set, get, keys, tx } from '../core/db.js';
import * as fs from '../core/fs.js';
import { thumb, SCENE_NAMES } from '../core/wallpaper.js';
import { PACKS, usePack, packTile } from '../core/setup.js';
import { me, saveMe, users, face, photoFace, AVATARS, makePin, checkPin, removeUser, wipe, startSetup } from '../core/people.js';
import { lock, signOut } from '../core/login.js';
import { toUrl } from '../core/shell.js';
import { walls, blobOf, addFile, addLink, remove } from '../core/walls.js';
import { setEmbed, has } from '../core/ext.js';
import { fillIcons } from '../core/sites.js';
import { backup, restoreBackup } from '../core/backup.js';
import { copyCodeButton, fileCodeButton, enterCode, keepOrReplace, finished } from '../core/savecode.js';

// Asks for the current PIN before changing anything about how someone signs in.
async function prove(u) {
  if (!u.pin) return true; const i = input({ type: 'password', autocomplete: 'off' });
  if (!await dialog('Type your PIN first', field('PIN or password', i), [{ label: 'Cancel', value: false }, { label: 'Next', value: true }])) return false;
  if (await checkPin(u, i.value)) return true; toast('That’s not right.'); return false;
}
async function newPin(u, go) {
  if (!await prove(u)) return; const a = input({ type: 'password', autocomplete: 'new-password' }), b = input({ type: 'password', autocomplete: 'new-password' }), c = input({ value: u.hint || '', maxLength: 60 });
  if (!await dialog(u.pin ? 'Change your PIN' : 'Add a PIN', h('div', { class: 'stack' }, field('New PIN or password', a, 'At least 4 characters'), field('Same again', b), field('Hint', c, 'Anyone at the sign-in screen can read this')), [{ label: 'Cancel', value: false }, { label: 'Save', value: true }])) return;
  if (a.value.length < 4) return toast('Use at least 4 characters. Nothing was changed.'); if (a.value !== b.value) return toast('Those didn’t match. Nothing was changed.'); if (c.value.toLowerCase().includes(a.value.toLowerCase())) return toast('That hint gives the PIN away. Nothing was changed.');
  saveMe({ pin: await makePin(a.value), hint: c.value.trim() }); toast('PIN saved'); go('you');
}
function you(go) {
  const u = me(); if (u.id === 'guest') return [h('h2', {}, 'Guest'), h('p', {}, 'Nothing here is kept. When you leave, your files, notes and settings are cleared.'), btn('Leave and clear', signOut, { icon: 'log-out' })];
  const n = input({ value: u.name, maxLength: 30, onchange: () => { const v = n.value.trim(); if (!v) return n.value = u.name; saveMe({ name: v }); saveSettings({ name: v }); go('you'); } });
  return [h('h2', {}, 'You'), h('div', { class: 'who' }, face(u, 92), h('div', { class: 'stack grow' }, field('Name', n), h('div', { class: 'faces' }, Object.keys(AVATARS).map(k => h('button', { 'aria-label': 'Picture: ' + k, 'aria-pressed': String(u.avatar === k), onclick: () => { saveMe({ avatar: k }); saveSettings({}); go('you'); } }, face({ avatar: k }, 38))), h('button', { class: 'own', 'aria-label': 'Use your own picture', onclick: async () => { const [f] = await upload('image/*', false); if (f) try { saveMe({ avatar: await photoFace(f) }); saveSettings({}); go('you'); } catch (e) { toast(e.message); } } }, icon('camera', 18))))),
    h('h3', {}, 'Signing in'), h('div', { class: 'row wrap' }, btn(u.pin ? 'Change PIN' : 'Add a PIN', () => newPin(u, go), { icon: 'key' }), u.pin && btn('Remove PIN', async () => { if (await prove(u)) { saveMe({ pin: undefined, hint: '' }); saveSettings({ lockAfter: 0 }); toast('PIN removed'); go('you'); } }), btn('Lock now', lock, { icon: 'lock' })),
    u.pin && h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Lock when I’m away for'), select([[0, 'Never'], [1, '1 minute'], [5, '5 minutes'], [15, '15 minutes'], [30, '30 minutes']], settings.lockAfter, v => saveSettings({ lockAfter: +v }))),
    h('p', { class: 'dim' }, 'A PIN keeps people out of the screen. It doesn’t scramble your files, so someone who knows their way around this computer could still get at them.'),
    h('h3', {}, 'People here'), h('div', {}, users().map(o => h('div', { class: 'item' }, face(o, 34), h('span', { class: 't' }, o.name + (o.id === u.id ? ' (you)' : '')), h('small', {}, o.pin ? 'Has a PIN' : 'No PIN')))), h('div', { class: 'row wrap' }, btn('Add a person', async () => { if (await ask('Set up someone new?', 'This page will reload into setup. Save any painting first.', 'Set up')) startSetup(); }, { icon: 'user-plus' }), btn('Switch person', signOut, { icon: 'users' }),
      btn('Delete my account', async () => { if (!await prove(u)) return; if (await ask(`Delete ${u.name}?`, 'Your files, notes and settings in Rockpool are deleted. This can’t be undone, so copy your save code first if you might want them.', 'Delete everything', 'danger')) { await removeUser(u.id); signOut(); } }, { kind: 'plain' }))];
}
export default async function (ctx) {
  const side = h('aside', { class: 'side' }), main = h('div', { class: 'main pad' }); ctx.root.append(h('div', { class: 'split' }, side, main));
  const P = {
    you: ['You', 'user', () => you(go)],
    look: ['Look', 'palette', async () => {
      const tile = (on, pic, name, use, extra) => h('div', { class: 'scene' + (on ? ' on' : '') }, h('button', { onclick: use, 'aria-pressed': String(on), title: name }, pic, h('span', {}, name)), extra);
      const scenes = Object.entries(SCENE_NAMES).map(([k, n]) => { const c = h('canvas', { width: 220, height: 130 }); requestAnimationFrame(() => thumb(k, c)); return tile(settings.wall === k, c, n, () => { saveSettings({ wall: k }); go('look'); }); });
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
        h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Colours')), h('div', { class: 'packs' }, PACKS.map(p => packTile(p, settings.pack === p[0], () => { usePack(p[0]); go('look'); }))),
        h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Corners'), seg([['soft', 'Soft'], ['round', 'Round'], ['square', 'Square']], settings.corners, v => saveSettings({ corners: v }))),
        h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Lettering'), seg([['onest', 'Rockpool'], ['system', 'System'], ['serif', 'Bookish'], ['mono', 'Typewriter']], settings.font, v => saveSettings({ font: v }))),
        toggle('See-through title bars and dock', settings.glass, v => saveSettings({ glass: v })),
        h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Change between my own pictures'), select([[0, 'Never'], [5, 'Every 5 minutes'], [30, 'Every half hour'], [120, 'Every 2 hours'], [1440, 'Every day']], settings.slideshow, v => saveSettings({ slideshow: +v }))),
        toggle('Moving wallpaper', settings.motion, v => saveSettings({ motion: v }), 'Pauses by itself behind a maximised window'), toggle('Big clock', settings.bigClock, v => saveSettings({ bigClock: v }), 'On every wallpaper except your own pictures'), toggle('Date in the background', settings.showDate, v => saveSettings({ showDate: v }), 'On every wallpaper except your own pictures')]; }],
    desk: ['Desktop', 'monitor', () => [h('h2', {}, 'Desktop'), h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Dock position'), seg([['left', 'Left'], ['bottom', 'Bottom'], ['top', 'Top'], ['right', 'Right']], settings.dock, v => saveSettings({ dock: v }))),
      toggle('Hide the dock automatically', settings.autohide, v => saveSettings({ autohide: v }), 'Windows use the whole screen. Point at the dock’s edge and it slides over them'),
      toggle('24-hour clock', settings.clock24, v => saveSettings({ clock24: v })), toggle('Reopen windows in new tabs', settings.restore, v => saveSettings({ restore: v }), 'Brings back the windows you had open'),
      h('p', { class: 'dim' }, 'Web searches use the search engine set in your browser.')]],
    comfort: ['Sound, sleep and light', 'moon', () => [h('h2', {}, 'Sound, sleep and light'), toggle('Small sounds', settings.sounds, v => saveSettings({ sounds: v }), 'Soft clicks when windows open and close'), toggle('Do not disturb', settings.quiet, v => saveSettings({ quiet: v }), 'Alarms still show in the side panel, without a sound or popup'),
      h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Night light'), seg([['off', 'Off'], ['on', 'On'], ['auto', '8 pm to 7 am']], settings.night, v => saveSettings({ night: v }))), h('label', { class: 'row' }, h('span', { class: 'grow' }, 'Warmth'), h('input', { type: 'range', min: .15, max: .8, step: .05, value: settings.nightLevel, oninput: e => saveSettings({ nightLevel: +e.target.value }) })),
      h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Sleep when I’m away for'), select([[0, 'Never'], [2, '2 minutes'], [5, '5 minutes'], [10, '10 minutes'], [30, '30 minutes']], settings.sleepAfter, v => saveSettings({ sleepAfter: +v }))), h('p', { class: 'dim' }, 'Sleep shows only your wallpaper. It never happens while a video or music is playing.')]],
    web: ['Websites', 'globe', () => [h('h2', {}, 'Websites'), h('p', {}, 'Many sites refuse to load inside another page, so Rockpool opens those in a window of their own.'),
      toggle('Let every site open inside Rockpool', settings.embed, async (v, el) => { try { const ok = await setEmbed(v); if (!ok) { el.checked = false; return toast('Access was not given, so nothing changed.'); } saveSettings({ embed: v }); } catch (e) { el.checked = !v; toast(e.message); } }, 'Chrome will ask for access to all sites'),
      h('div', { class: 'note' }, icon('info', 18), h('p', {}, 'When this is on, Rockpool removes the headers that stop framing, along with the page’s own content rules, but only for pages shown inside Rockpool. Ordinary tabs are untouched. Avoid using it for banking or anything sensitive. Some sites still won’t sign you in this way.')),
      toggle('Ask Google for missing icons', settings.googleIcons, v => { saveSettings({ googleIcons: v }); if (v) fillIcons(true); }, 'Rockpool asks the website first. If it finds nothing, it sends Google the site’s name to get an icon')]],
    data: ['Backup and storage', 'hard-drive', async () => { const e = await navigator.storage.estimate(), files = await fs.all(); return [h('h2', {}, 'Backup and storage'), h('p', {}, `${files.filter(f => f.type === 'file').length} files, using ${fs.bytes(e.usage)}. Everything is kept in this browser on this computer.`), h('div', { class: 'meter' }, h('i', { style: { width: Math.max(.5, e.usage / e.quota * 100) + '%' } })),
      h('p', { class: 'dim' }, 'Removing Rockpool from Chrome deletes your files, so save a copy first. Anyone who has your code or backup can read what’s in it, so keep it private.'),
      h('h3', {}, 'Save code'), h('p', {}, 'One code with everything: files, notes, settings, wallpapers and alarms. Put it into a new version, a new folder or another computer.'),
      h('div', { class: 'row wrap' }, copyCodeButton({ kind: 'primary' }), fileCodeButton(), btn('Use a save code', enterCode, { icon: 'archive-restore' })),
      h('h3', {}, 'Backup file'),
      h('div', { class: 'row wrap' }, btn('Save a backup', async () => { saveToDisk(await backup(), `Rockpool backup ${day()}.json`); toast('Backup saved to your computer'); }, { icon: 'save' }), btn('Restore a backup', async () => { const [f] = await upload('.json', false); const how = f && await keepOrReplace('backup'); if (how) try { finished(await restoreBackup(f, how === 'both')); } catch (e) { toast(e.message); } }, { icon: 'archive-restore' })),
      h('hr'), btn('Reset Rockpool', async () => { if (await ask('Reset Rockpool?', 'This deletes every file, note and setting in Rockpool. It can’t be undone.', 'Delete everything', 'danger')) { await tx('nodes', 'readwrite', s => s.clear()); await tx('kv', 'readwrite', s => s.clear()); const m = me(); await wipe(RP.uid); if (m?.id !== 'guest') RP.store.setItem('settings', JSON.stringify({ name: m.name })); location.reload(); } }, { kind: 'plain' })]; }],
    access: ['Permissions', 'lock', async () => { const rows = []; for (const [p, n, why] of [['tabs', 'Tabs', 'Tabs app and tab search'], ['bookmarks', 'Bookmarks', 'Bookmarks app'], ['history', 'History', 'History app'], ['downloads', 'Downloads', 'Downloads app'], ['sessions', 'Closed tabs', 'Reopen closed tabs'], ['notifications', 'Notifications', 'Alarms and reminders']]) { rows.push(toggle(n, await has({ permissions: [p] }), async (v, el) => { try { const ok = await chrome.permissions[v ? 'request' : 'remove']({ permissions: [p] }); if (!ok) el.checked = !v; } catch (e) { el.checked = !v; toast(e.message); } }, why)); } return [h('h2', {}, 'Permissions'), h('p', { class: 'dim' }, 'Each one is off until you allow it. Nothing read this way leaves your computer.'), ...rows]; }],
    about: ['About', 'info', () => [h('h2', {}, 'Rockpool ' + (globalThis.chrome?.runtime?.getManifest?.().version || '')), h('p', {}, 'A desktop that lives in your new tab. No account, no tracking, no ads.'),
      h('p', { class: 'dim' }, 'Weather uses Open-Meteo and Maps uses OpenStreetMap. They only receive the place you look up. Dictionary uses dictionaryapi.dev, which receives the word you look up. If a website you add has no icon Rockpool can find, it asks Google for one, which tells Google that site’s name. You can turn that off under Websites.'), h('p', {}, h('a', { href: 'https://rockpoolsite.vercel.app/privacy/', target: '_blank', rel: 'noopener' }, 'Privacy policy')), h('p', { class: 'dim' }, 'Type: Bricolage Grotesque, Onest and Martian Mono (SIL Open Font Licence). Glyphs: Lucide (ISC). Chess rules: chess.js (BSD). QR encoding: qrcode-generator (MIT). “QR Code” is a registered trademark of DENSO WAVE.')]] };
  for (const k of Object.keys(P)) if (k !== 'look' && k !== 'desk') delete P[k]; // the rest is in the full version
  async function go(k) { if (!P[k]) k = 'look'; side.replaceChildren(...Object.entries(P).map(([id, [n, ic]]) => h('button', { class: id === k ? 'on' : '', onclick: () => go(id) }, icon(ic, 17), n))); main.replaceChildren(h('div', { class: 'stack' }, (await P[k][2]()).filter(Boolean))); }
  await go(ctx.args.page || 'you'); return { reopen: a => a.page && go(a.page) };
}
