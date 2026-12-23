// Open, autosave and rename, shared by every app that edits a file.
import { h, prompt, toast, debounce, ibtn } from '../core/ui.js';
import * as fs from '../core/fs.js';
export async function docFile(ctx, { ext, folder = 'documents', name = 'Untitled', read, write }) {
  let id = ctx.args.file, node = id && await fs.node(id); if (id && !node) throw Error('That file has been deleted.');
  const label = h('button', { class: 'doc-name', title: 'Rename', onclick: async () => { if (!node) await save(); const v = await prompt('Rename', node.name.replace(/\.[^.]+$/, ''), { yes: 'Rename' }); if (v) { node = await fs.rename(node.id, v + '.' + fs.ext(node.name)); show(); } } }), state = h('small', { class: 'dim' });
  const show = () => { label.textContent = node ? node.name : `${name}.${ext}`; ctx.title(label.textContent); };
  let busy = Promise.resolve();
  const save = () => busy = busy.catch(() => {}).then(async () => { try { const data = await write(node); if (node && await fs.node(node.id)) node = await fs.update(node.id, data); else node = await fs.create(folder, `${name}.${ext}`, data); ctx.remember({ file: node.id }); state.textContent = 'Saved'; show(); } catch (e) { state.textContent = 'Not saved'; toast('Could not save: ' + e.message); throw e; } });
  const auto = debounce(save, 700); ctx.onClose(() => auto.flush());
  if (node) await read(node); show();
  return { label, state, save, touch() { state.textContent = 'Saving'; auto(); }, get node() { return node; } };
}
