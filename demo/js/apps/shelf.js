import { h, btn, input, field, dialog, toast, menu, ask } from '../core/ui.js';
import { settings, saveSettings, bus } from '../core/db.js';
import { APPS, CATS, installed, COLORS, find } from '../core/registry.js';
import { glyph, wins, close } from '../core/wm.js';
import { appMenu, toUrl } from '../core/shell.js';
import { uid } from '../core/fs.js';

export default function (ctx) {
  const q = input({ type: 'search', placeholder: 'Search apps', class: 'grow', oninput: draw }), out = h('div', { class: 'main pad' });
  ctx.root.append(h('div', { class: 'bar' }, q, btn('Add a website', () => site(), { icon: 'plus', kind: 'primary' })), out);
  async function site(old) {
    const url = input({ value: old?.url || '', placeholder: 'example.com', required: true }), name = input({ value: old?.name || '', placeholder: 'Shown under its icon' }); let color = old?.color || COLORS[settings.webapps.length % COLORS.length];
    const sw = h('div', { class: 'row' }); const ds = () => sw.replaceChildren(...COLORS.map(c => h('button', { type: 'button', class: 'sw' + (c === color ? ' on' : ''), 'aria-label': c, style: { background: c }, onclick: () => { color = c; ds(); } }))); ds();
    if (!await dialog(old ? 'Edit website' : 'Add a website', h('div', { class: 'stack' }, field('Address', url), field('Name', name), sw), [{ label: 'Cancel', value: false }, { label: old ? 'Save' : 'Add', value: true }])) return;
    const u = toUrl(url.value); if (!u) return toast('That address doesn’t look right. Try something like example.com.');
    const n = name.value.trim() || new URL(u).hostname.replace(/^www\./, '').split('.')[0].replace(/^./, c => c.toUpperCase());
    saveSettings({ webapps: old ? settings.webapps.map(w => w.id === old.id ? { ...w, url: u, name: n, color } : w) : [...settings.webapps, { id: 'web-' + uid(), url: u, name: n, color }] }); toast(old ? 'Saved' : `Added ${n}`);
  }
  function draw() {
    const l = q.value.toLowerCase(), hit = a => (a.name + a.desc).toLowerCase().includes(l), all = APPS.filter(a => !a.hiddenApp && hit(a));
    const card = a => { const off = settings.hidden.includes(a.id); return h('div', { class: 'card' + (off ? ' off' : ''), oncontextmenu: e => { e.preventDefault(); if (!off) menu(e.clientX, e.clientY, appMenu(a)); } }, glyph(a, 44), h('div', { class: 'grow' }, h('b', {}, a.name), h('p', { class: 'dim' }, a.desc)),
      a.web ? h('div', { class: 'row' }, btn('Edit', () => site(a.web), { kind: 'plain' }), btn('Remove', async () => { if (await ask(`Remove ${a.name}?`, 'Only the shortcut goes. The website is not affected.', 'Remove')) { for (const w of wins.filter(w => w.app.id === a.id)) await close(w, true); saveSettings({ webapps: settings.webapps.filter(w => w.id !== a.id), pins: settings.pins.filter(p => p !== a.id) }); } }, { kind: 'plain' })) : null,
      off ? btn('Add', () => saveSettings({ hidden: settings.hidden.filter(x => x !== a.id) }), { kind: 'primary' }) : btn('Open', () => ctx.launch(a.id))); };
    const mine = installed().filter(a => a.web && hit(a));
    out.replaceChildren(...[['My sites', mine], ...CATS.map(c => [c, all.filter(a => a.cat === c)])].filter(g => g[1].length).flatMap(([c, g]) => [h('h2', { class: 'shelf-h' }, c), h('div', { class: 'cards' }, g.map(card))]));
    if (!out.children.length) out.append(h('p', { class: 'dim' }, 'No apps match. You can add any website as an app.'));
  }
  ctx.on(bus, 'settings', draw); draw();
}
