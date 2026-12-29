import { h, icon, btn, toast, empty } from '../core/ui.js';
import { bus } from '../core/db.js';
import { TYPES, list, add, removeWidget } from '../core/widgets.js';
export default async function (ctx) {
  const on = h('div'), shop = h('div', { class: 'shop' }, Object.entries(TYPES).map(([k, t]) => h('button', { onclick: async () => { await add(k); toast(`${t.name} added to your desktop`); } }, icon(t.icon, 24), t.name)));
  const draw = async () => { const l = await list(); on.replaceChildren(h('h2', { class: 'shelf-h' }, 'On your desktop'), ...l.map(w => h('div', { class: 'item' }, icon(TYPES[w.type]?.icon, 20), h('span', { class: 't' }, TYPES[w.type]?.name), btn('Remove', () => removeWidget(w.id), { kind: 'plain' }))), l.length ? '' : h('p', { class: 'dim' }, 'Nothing yet. Press one above to add it.')); };
  ctx.root.append(h('div', { class: 'main pad stack' }, h('p', {}, 'Press a widget to put it on your desktop, then drag it where you like.'), shop, on)); ctx.on(bus, 'kv', e => e.detail.key === 'widgets' && draw()); draw();
}
