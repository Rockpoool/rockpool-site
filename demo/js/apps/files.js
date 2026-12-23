import { h, ibtn, icon, menu, btn, empty, ask, input, toast, upload } from '../core/ui.js';
import * as fs from '../core/fs.js';
import { bus, settings } from '../core/db.js';
import { nodeTile, nodeMenu, newMenu, openNode, dropInto, importFiles } from '../core/shell.js';

export default async function (ctx) {
  let at = ctx.args.at || 'documents', back = [], view = localStorage.getItem('rp:files') || 'grid', q = '';
  const sel = new Set();
  const side = h('aside', { class: 'side' }), crumbs = h('div', { class: 'row grow crumbs' }), main = h('div', { class: 'main files-main', ...dropInto(() => at === 'trash' || at === 'root' ? 'documents' : at) }), status = h('footer', { class: 'files-status' });
  const find = input({ placeholder: 'Search files', type: 'search', style: { width: '150px' }, oninput: () => { q = find.value.toLowerCase(); draw(); } });
  const go = (id, keep) => { if (!keep) back.push(at); at = id; sel.clear(); q = find.value = ''; ctx.remember({ at }); draw(); };
  const PL = [['root', 'Home', 'house'], ['desktop', 'Desktop', 'monitor'], ['documents', 'Documents', 'file-text'], ['pictures', 'Pictures', 'image'], ['music', 'Music', 'music'], ['downloads', 'Downloads', 'download'], ['trash', 'Trash', 'trash-2']];
  ctx.root.append(h('div', { class: 'bar' }, ibtn('arrow-left', 'Back', () => back.length && go(back.pop(), true)), crumbs, find,
    ibtn(view === 'grid' ? 'rows-3' : 'grid-2x2', 'Change view', e => { view = view === 'grid' ? 'list' : 'grid'; localStorage.setItem('rp:files', view); e.currentTarget.replaceChildren(icon(view === 'grid' ? 'rows-3' : 'grid-2x2', 17)); draw(); }),
    ibtn('upload', 'Add files from computer', async () => importFiles(await upload(), at === 'root' || at === 'trash' ? 'documents' : at)), btn('New', e => { const r = e.currentTarget.getBoundingClientRect(); menu(r.left, r.bottom + 4, newMenu(at === 'root' || at === 'trash' ? 'documents' : at)); }, { icon: 'plus' })), h('div', { class: 'split' }, side, h('div', { class: 'main' }, main, status)));
  let turn = 0;
  async function draw() {
    const my = ++turn; let here = await fs.node(at); if (!here) { at = 'documents'; here = await fs.node(at); }
    const items = q ? (await fs.all()).filter(n => n.parent !== 'trash' && n.name.toLowerCase().includes(q)) : await fs.list(at), trail = await fs.path(at);
    if (my !== turn) return;
    ctx.title(q ? `Search: ${q}` : here.name);
    side.replaceChildren(...PL.map(([id, n, ic]) => h('button', { class: id === at ? 'on' : '', onclick: () => go(id), ...(id === 'root' || id === 'trash' ? {} : dropInto(id)) }, icon(ic, 17), n)));
    crumbs.replaceChildren(...trail.flatMap((n, i) => [i ? icon('chevron-right', 13) : null, h('button', { onclick: () => go(n.id) }, n.name)]).filter(Boolean));
    const o = { selected: sel, detail: view === 'list', open: n => at === 'trash' ? toast('Restore it first to open it.') : n.type === 'dir' ? go(n.id) : openNode(n), pick(n, add) { if (!add) sel.clear(); sel.has(n.id) ? sel.delete(n.id) : sel.add(n.id); main.querySelectorAll('.node').forEach(t => t.classList.toggle('sel', sel.has(t.dataset.id))); foot(items); },
      menu: at === 'trash' ? n => [{ label: 'Put back', icon: 'archive-restore', run: async () => { for (const id of [...sel]) await fs.restore(id); } }, { label: 'Delete forever', icon: 'trash-2', danger: true, run: async () => { if (await ask(`Delete ${sel.size > 1 ? sel.size + ' items' : n.name} forever?`, 'This can’t be undone.', 'Delete forever', 'danger')) for (const id of [...sel]) await fs.erase(id); } }] : null };
    main.className = 'main files-main ' + view;
    main.replaceChildren(...items.map(n => nodeTile(n, o)));
    if (!items.length) main.append(q ? empty('search', 'No files match', 'Try part of the file name.') : at === 'trash' ? empty('trash-2', 'Trash is empty') : empty('folder', 'Nothing in here yet', 'Drop files from your computer here, or make something new.'));
    foot(items);
  }
  function foot(items) {
    const size = items.filter(n => !sel.size || sel.has(n.id)).reduce((a, n) => a + (n.size || 0), 0);
    status.replaceChildren(sel.size ? `${sel.size} selected, ${fs.bytes(size)}` : `${items.length} ${items.length === 1 ? 'item' : 'items'}, ${fs.bytes(size)}`);
    if (at === 'trash' && items.length) status.append(btn('Empty Trash', async () => { if (await ask('Empty the Trash?', `${items.length} items will be deleted. This can’t be undone.`, 'Empty Trash', 'danger')) for (const n of items) await fs.erase(n.id); }, { kind: 'plain' }));
  }
  main.addEventListener('click', e => { if (!e.target.closest('.node')) { sel.clear(); draw(); } });
  main.addEventListener('contextmenu', e => { if (e.target.closest('.node') || at === 'trash' || at === 'root') return; e.preventDefault(); menu(e.clientX, e.clientY, newMenu(at)); });
  ctx.on(bus, 'fs', draw); await draw();
  return { reopen: a => a.at && go(a.at) };
}
