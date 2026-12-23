import { h, ibtn, input, empty, btn, toast } from '../core/ui.js';
import { uid } from '../core/fs.js';
const COL = ['#f3dc8f', '#f6b8b0', '#b9dfc4', '#b5d9e8', '#d3c3ea', '#f4f1e6'];
export default async function (ctx) {
  const s = await ctx.store('notes', []); let id = ctx.args.note || s.value[0]?.id; const q = input({ type: 'search', placeholder: 'Search', class: 'grow', oninput: () => list() }), items = h('div', { class: 'stack', style: { gap: '4px' } }), main = h('div', { class: 'main' });
  ctx.root.append(h('div', { class: 'split' }, h('aside', { class: 'side', style: { width: '230px' } }, h('div', { class: 'row', style: { marginBottom: '8px' } }, q, ibtn('plus', 'New note', add)), items), main));
  function add() { const n = { id: uid(), text: '', color: COL[s.value.length % 5], at: Date.now() }; s.value.unshift(n); id = n.id; s.save(); list(); edit(); }
  function list() { const l = q.value.toLowerCase(); items.replaceChildren(...s.value.filter(n => n.text.toLowerCase().includes(l)).map(n => h('button', { class: 'item' + (n.id === id ? ' on' : ''), onclick: () => { id = n.id; list(); edit(); } }, h('i', { class: 'chip', style: { background: n.color } }), h('span', { class: 't' }, n.text.split('\n')[0] || 'New note')))); }
  function edit() {
    const n = s.value.find(x => x.id === id); if (!n) return main.replaceChildren(empty('sticky-note', 'No note open', 'Write something down and stick it to your desktop.', btn('New note', add, { kind: 'primary' })));
    const t = h('textarea', { class: 'note-edit', value: n.text, placeholder: 'Write here', style: { '--c': n.color }, oninput: () => { n.text = t.value; n.at = Date.now(); s.save(); list(); } });
    main.replaceChildren(h('div', { class: 'bar' }, COL.map(c => h('button', { class: 'sw' + (c === n.color ? ' on' : ''), 'aria-label': 'Colour ' + c, style: { background: c }, onclick: () => { n.color = c; s.save(); list(); edit(); } })), h('span', { class: 'grow' }), btn(n.pinned ? 'On the desktop' : 'Stick to desktop', () => { n.pinned = !n.pinned; s.save(); edit(); }, { icon: n.pinned ? 'pin-off' : 'pin' }), ibtn('trash-2', 'Delete note', () => { const i = s.value.indexOf(n); s.value.splice(i, 1); id = s.value[0]?.id; s.save(); list(); edit(); toast('Note deleted', { action: 'Undo', run: () => { s.value.splice(i, 0, n); id = n.id; s.save(); list(); edit(); } }); })), t); t.focus();
  }
  list(); edit(); return { reopen: a => { if (a.note) { id = a.note; list(); edit(); } } };
}
