import { h, ibtn, btn, icon } from '../core/ui.js';
import { settings, bus } from '../core/db.js';
import { popup, newTab } from '../core/ext.js';
export const frame = url => h('iframe', { class: 'web', src: url, sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads', allow: 'fullscreen; clipboard-write; autoplay', referrerpolicy: 'no-referrer-when-downgrade' });
export const hint = url => settings.embed ? null : h('div', { class: 'web-hint' }, icon('info', 16), h('span', { class: 'grow' }, 'Blank, or refused to connect? That site doesn’t allow being shown inside another page.'), btn('Open in its own window', () => popup(url)), btn('Change this', () => import('../core/wm.js').then(m => m.launch('settings', { page: 'web' })), { kind: 'plain' }), ibtn('x', 'Hide', e => e.currentTarget.parentElement.remove()));
export default function (ctx) {
  const url = ctx.app.web.url; let f = frame(url);
  ctx.root.append(h('div', { class: 'bar' }, ibtn('house', 'Back to the start page', () => { const n = frame(url); f.replaceWith(n); f = n; }), h('span', { class: 'grow dim' }, new URL(url).hostname), ibtn('app-window', 'Open in its own window', () => popup(url)), ibtn('external-link', 'Open in a tab', () => newTab(url))), f, hint(url) || '');
}
