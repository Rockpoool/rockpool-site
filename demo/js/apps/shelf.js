import { h, btn, ibtn, input, field, dialog, toast, toggle, menu, ask, upload, loadImage, debounce } from '../core/ui.js';
import { settings, saveSettings, bus } from '../core/db.js';
import { APPS, CATS, installed, COLORS, onDesk, setOnDesk, setPinned } from '../core/registry.js';
import { glyph, wins, close } from '../core/wm.js';
import { appMenu, toUrl } from '../core/shell.js';
import { addSite, editSite, removeSite, findIcon, fromGoogle, askSite, canRead } from '../core/sites.js';

export default function (ctx) {
  const q = input({ type: 'search', placeholder: 'Search apps', class: 'grow', oninput: draw }), out = h('div', { class: 'main pad' });
  ctx.root.append(h('div', { class: 'bar' }, q, btn('Add a website', () => site(), { icon: 'plus', kind: 'primary' })), out);

  async function site(old) {
    let color = old?.color || COLORS[settings.webapps.length % COLORS.length], icon = old?.icon || null, ownIcon = !!old?.ownIcon, desk = true, dock = true, turn = 0;
    const url = input({ value: old?.url || '', placeholder: 'example.com', required: true, oninput: () => { look(); show(); } }), name = input({ value: old?.name || '', placeholder: 'Shown under its icon', oninput: () => show() });
    const pic = h('div', { class: 'site-pic' }), note = h('small', { class: 'dim' }), sw = h('div', { class: 'row' });
    const source = i => fromGoogle(i) ? 'Using the icon Google has for this site' : 'Using the site’s own icon';
    const label = () => name.value.trim() || url.value.replace(/^https?:\/\/(www\.)?/, '') || '?';
    const show = () => { pic.replaceChildren(glyph({ id: old?.id || 'web', color, img: icon, letter: label()[0].toUpperCase() }, 60)); own.hidden = !ownIcon; dig.hidden = true; };
    const own = btn('Use the site’s icon', () => { ownIcon = false; icon = null; show(); look(); }, { kind: 'plain' });
    const dig = btn('Look on the site', async () => { const u = toUrl(url.value), my = ++turn; try { const found = u && await askSite(u); if (my !== turn) return; icon = found || null; show(); note.textContent = found ? source(found) : 'Still no icon. Choose a picture instead.'; } catch (e) { toast(e.message); } }, { icon: 'search', title: 'Chrome asks for access to this one site, just to read its icon' });
    const look = debounce(async () => { if (ownIcon) return; const u = toUrl(url.value), my = ++turn; icon = null; show(); if (!u) return note.textContent = ''; note.textContent = 'Looking for its icon'; const found = await findIcon(u, () => my === turn); if (my !== turn || ownIcon) return; icon = found; note.textContent = found ? source(found) : 'No icon found, so it gets a letter'; show(); dig.hidden = !!found || !globalThis.chrome?.permissions || await canRead(u); }, 800);
    const pick = btn('Choose a picture', async () => { const [f] = await upload('image/*', false); if (!f) return; const src = URL.createObjectURL(f); try { const i = await loadImage(src), c = h('canvas', { width: 128, height: 128 }), k = Math.min(128 / (i.naturalWidth || 128), 128 / (i.naturalHeight || 128)), w = (i.naturalWidth || 128) * k, t = (i.naturalHeight || 128) * k; c.getContext('2d').drawImage(i, (128 - w) / 2, (128 - t) / 2, w, t); icon = c.toDataURL('image/webp', .9); ownIcon = true; turn++; note.textContent = 'Using your picture'; show(); } catch (e) { toast(e.message); } finally { URL.revokeObjectURL(src); } }, { icon: 'image' });
    const ds = () => sw.replaceChildren(...COLORS.map(c => h('button', { type: 'button', class: 'sw' + (c === color ? ' on' : ''), 'aria-label': 'Colour ' + c, style: { background: c }, onclick: () => { color = c; ds(); show(); } }))); ds(); show();
    const ok = await dialog(old ? 'Edit website' : 'Add a website', h('div', { class: 'stack' }, field('Address', url), field('Name', name), h('div', { class: 'row' }, pic, h('div', { class: 'grow' }, h('div', { class: 'row wrap' }, dig, pick, own), note)), h('div', { class: 'field' }, h('span', {}, 'Colour, if it has no icon'), sw),
      old ? null : h('div', {}, toggle('Put it on the desktop', true, v => desk = v), toggle('Pin it to the dock', true, v => dock = v))), [{ label: 'Cancel', value: false }, { label: old ? 'Save' : 'Add', value: true }]);
    turn++; if (!ok) return;
    const u = toUrl(url.value); if (!u) return toast('That address doesn’t look right. Try something like example.com.');
    const d = { url: u, name: name.value.trim(), color, icon, ownIcon };
    if (old) { editSite(old.id, d); toast('Saved'); } else { addSite({ ...d, desk, dock }); toast('Added ' + (d.name || new URL(u).hostname)); }
  }
  async function remove(a) {
    if (!await ask(`Remove ${a.name}?`, 'Only the shortcut goes. The website is not affected.', 'Remove')) return;
    for (const w of wins.filter(w => w.app.id === a.id)) await close(w, true);
    removeSite(a.id);
  }
  const place = (ic, on, add, off, set) => { const b = ibtn(ic, on ? off : add, () => set(!on)); b.setAttribute('aria-pressed', String(on)); return b; };
  function card(a) {
    const off = settings.hidden.includes(a.id);
    return h('div', { class: 'card' + (off ? ' off' : ''), draggable: !off, ondragstart: e => e.dataTransfer.setData('rp/app', a.id), oncontextmenu: e => { e.preventDefault(); if (!off) menu(e.clientX, e.clientY, [...appMenu(a), ...(a.web ? ['-', { label: 'Edit website', icon: 'pencil', run: () => site(a.web) }, { label: 'Remove website', icon: 'trash-2', danger: true, run: () => remove(a) }] : [])]); } },
      glyph(a, 44), h('div', { class: 'grow' }, h('b', {}, a.name), h('p', { class: 'dim' }, a.desc)),
      off ? btn('Add', () => saveSettings({ hidden: settings.hidden.filter(x => x !== a.id) }), { kind: 'primary' }) : h('div', { class: 'row card-b' },
        a.web && ibtn('pencil', 'Edit website', () => site(a.web)), a.web && ibtn('trash-2', 'Remove website', () => remove(a)),
        place('monitor', onDesk(a.id), 'Add to desktop', 'Take off the desktop', v => setOnDesk(a.id, v)), place('pin', settings.pins.includes(a.id), 'Pin to dock', 'Unpin from dock', v => setPinned(a.id, v)), btn('Open', () => ctx.launch(a.id))));
  }
  function draw() {
    const l = q.value.toLowerCase(), hit = a => (a.name + a.desc).toLowerCase().includes(l), all = APPS.filter(a => !a.hiddenApp && hit(a)), top = out.scrollTop;
    const mine = installed().filter(a => a.web && hit(a));
    out.replaceChildren(...[['My sites', mine], ...CATS.map(c => [c, all.filter(a => a.cat === c)])].filter(g => g[1].length).flatMap(([c, g]) => [h('h2', { class: 'shelf-h' }, c), h('div', { class: 'cards' }, g.map(card))]));
    if (!out.children.length) out.append(h('p', { class: 'dim' }, 'No apps match. You can add any website as an app.'));
    out.scrollTop = top;
  }
  ctx.on(bus, 'settings', draw); draw();
}
