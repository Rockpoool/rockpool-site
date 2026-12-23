import { h, ibtn, icon, btn, input, toast, empty, field, dialog, ask } from '../core/ui.js';
import { gate, newTab } from '../core/ext.js';
import { fav, host } from './chromelists.js';
import { toUrl } from '../core/shell.js';
export default ctx => gate(ctx, 'bookmarks', 'bookmark', 'Open your bookmarks here', 'Chrome will ask to let Rockpool read and change your bookmarks.', () => {
  let at = '1'; const B = chrome.bookmarks, q = input({ type: 'search', placeholder: 'Search bookmarks', class: 'grow', oninput: () => draw() }), side = h('aside', { class: 'side' }), out = h('div', { class: 'main pad' });
  ctx.root.append(h('div', { class: 'bar' }, q, btn('Add bookmark', () => edit(), { icon: 'plus' })), h('div', { class: 'split' }, side, out));
  async function edit(b) { const t = input({ value: b?.title || '' }), u = input({ value: b?.url || '', placeholder: 'example.com' }); if (!await dialog(b ? 'Edit bookmark' : 'Add bookmark', h('div', { class: 'stack' }, field('Name', t), (!b || b.url) && field('Address', u)), [{ label: 'Cancel', value: false }, { label: b ? 'Save' : 'Add', value: true }])) return; const url = toUrl(u.value) || (b?.url === u.value ? b.url : null); if ((!b || b.url) && !url) return toast('That address doesn’t look right.'); try { b ? await B.update(b.id, { title: t.value, ...(b.url ? { url } : {}) }) : await B.create({ parentId: at, title: t.value || host(url), url }); } catch (e) { toast(e.message); } }
  async function draw() {
    const l = q.value.trim(), [tree] = await B.getTree(), rows = []; const walk = (n, d) => { if (n.url) return; if (n.id !== tree.id) rows.push(h('button', { class: n.id === at && !l ? 'on' : '', style: { paddingLeft: 10 + d * 14 + 'px' }, onclick: () => { at = n.id; q.value = ''; draw(); } }, icon('folder', 16), n.title || 'Folder')); n.children?.forEach(c => walk(c, d + 1)); }; walk(tree, -1); side.replaceChildren(...rows);
    let kids = []; try { kids = l ? (await B.search(l)).filter(b => b.url) : await B.getChildren(at); } catch { at = '1'; }
    out.replaceChildren(...kids.map(b => h('div', { class: 'item' }, b.url ? fav(b.url) : icon('folder', 18), h('button', { class: 't', style: { textAlign: 'left' }, onclick: () => { if (b.url) newTab(b.url).catch?.(e => toast(e.message)); else { at = b.id; draw(); } } }, b.title || host(b.url)), h('small', {}, b.url ? host(b.url) : ''), ibtn('pencil', 'Edit', () => edit(b)), ibtn('trash-2', 'Delete', async () => { if (!b.url && !await ask(`Delete the folder “${b.title}”?`, 'Everything inside it is deleted from Chrome too.', 'Delete folder', 'danger')) return; b.url ? await B.remove(b.id) : await B.removeTree(b.id); if (b.url) toast('Bookmark deleted', { action: 'Undo', run: () => B.create({ parentId: b.parentId, title: b.title, url: b.url, index: b.index }) }); }))));
    if (!kids.length) out.append(empty('bookmark', l ? 'No bookmarks match' : 'This folder is empty'));
  }
  for (const e of ['onCreated', 'onRemoved', 'onChanged', 'onMoved']) { B[e].addListener(draw); ctx.onClose(() => B[e].removeListener(draw)); } draw();
});
