import { h, ibtn, icon, input, toast } from '../core/ui.js';
import { settings, saveSettings } from '../core/db.js';
import { toUrl, searchUrl, ENGINES } from '../core/shell.js';
import { frame, hint } from './webapp.js';
import { popup, newTab } from '../core/ext.js';
import { uid } from '../core/fs.js';
export default function (ctx) {
  let tabs = [], cur; const strip = h('div', { class: 'tabstrip' }), view = h('div', { class: 'views' }), addr = input({ class: 'grow', placeholder: 'Search or type an address', onkeydown: e => { if (e.key === 'Enter') go(addr.value); }, onfocus: () => addr.select() });
  const url = () => cur?.stack[cur.at];
  ctx.root.append(strip, h('div', { class: 'bar' }, ibtn('arrow-left', 'Back', () => step(-1)), ibtn('arrow-right', 'Forward', () => step(1)), ibtn('rotate-cw', 'Reload', () => load()), addr, ibtn('star', 'Add to Shelf', () => { const u = url(); if (!u) return; const n = new URL(u).hostname.replace(/^www\./, ''); saveSettings({ webapps: [...settings.webapps, { id: 'web-' + uid(), url: u, name: n, color: '#1b5f7d' }] }); toast(`Added ${n} to your apps`); }), ibtn('app-window', 'Open in its own window', () => url() && popup(url())), ibtn('external-link', 'Open in a Chrome tab', () => url() && newTab(url()))), view);
  const save = () => ctx.remember({ urls: tabs.map(t => t.stack[t.at]).filter(Boolean) });
  function step(d) { if (cur.stack[cur.at + d] !== undefined) { cur.at += d; load(); } }
  function go(t) { if (!t.trim()) return; const u = toUrl(t), next = u || searchUrl(t.trim()); if (!u && !settings.embed) return newTab(next); cur.stack.splice(cur.at + 1, 99, next); cur.at++; load(); }
  function load() { const u = url(); cur.el.replaceChildren(...(u ? [frame(u), hint(u) || ''] : [start()])); draw(); save(); }
  function start() { const q = input({ placeholder: 'Search the web or type an address', onkeydown: e => { if (e.key === 'Enter') go(q.value); } }); return h('div', { class: 'b-start' }, h('h1', {}, 'Where to?'), h('label', {}, icon('search', 20), q), h('div', { class: 'b-links' }, [['Wikipedia', 'https://en.m.wikipedia.org'], ['OpenStreetMap', 'https://www.openstreetmap.org/export/embed.html?bbox=-0.24,51.46,0.02,51.56'], ['Internet Archive', 'https://archive.org'], ['Project Gutenberg', 'https://www.gutenberg.org']].map(([n, u]) => h('button', { onclick: () => go(u) }, n))), h('p', { class: 'dim' }, settings.embed ? `Searches use ${ENGINES[settings.engine][0]}.` : `Searches open ${ENGINES[settings.engine][0]} in a Chrome tab. Addresses open here when the site allows it.`)); }
  function add(u) { cur = { stack: [u || ''], at: 0, el: h('div', { class: 'view' }) }; tabs.push(cur); view.append(cur.el); load(); }
  function drop(t) { const i = tabs.indexOf(t); t.el.remove(); tabs.splice(i, 1); if (!tabs.length) return ctx.close(); if (cur === t) cur = tabs[Math.max(0, i - 1)]; draw(); save(); }
  const name = t => { const u = t.stack[t.at]; return u ? new URL(u).hostname.replace(/^www\./, '') : 'New page'; };
  function draw() { strip.replaceChildren(...tabs.map(t => h('div', { class: 'tab' + (t === cur ? ' on' : ''), onclick: () => { cur = t; draw(); } }, h('button', {}, name(t)), ibtn('x', 'Close page', e => { e.stopPropagation(); drop(t); }, { size: 13 }))), ibtn('plus', 'New page', () => add())); tabs.forEach(t => t.el.hidden = t !== cur); addr.value = url() || ''; ctx.title(name(cur)); }
  const open = ctx.args.urls?.length ? ctx.args.urls : [ctx.args.url || '']; open.forEach(add);
}
