// The buttons and boxes around save codes, shared by Settings, the Guide and the update popup.
import { h, btn, dialog, field, ask, toast, saveToDisk, day } from './ui.js';
import { bytes } from './fs.js';
import { makeCode, useCode } from './backup.js';

export const copyCodeButton = (o = {}) => btn('Copy save code', async e => {
  const b = e.currentTarget; b.disabled = true;
  try {
    const code = await makeCode();
    if (code.length > 5e6) { saveToDisk(new Blob([code], { type: 'text/plain' }), `Rockpool save code ${day()}.txt`); toast(`Your code is ${bytes(code.length)}, too long to copy, so it was saved as a file.`, { ms: 7000 }); }
    else { await navigator.clipboard.writeText(code); toast(`Save code copied (${bytes(code.length)}). Paste it somewhere safe.`, { ms: 5000 }); }
    o.done?.();
  } catch (x) { toast('Could not make the code: ' + x.message); } finally { b.disabled = false; }
}, { icon: 'copy', ...o });
export const fileCodeButton = (o = {}) => btn('Save code as a file', async e => {
  const b = e.currentTarget; b.disabled = true;
  try { saveToDisk(new Blob([await makeCode()], { type: 'text/plain' }), `Rockpool save code ${day()}.txt`); toast('Save code downloaded'); o.done?.(); } catch (x) { toast('Could not make the code: ' + x.message); } finally { b.disabled = false; }
}, { icon: 'download', ...o });

export async function enterCode() {
  const t = h('textarea', { rows: 6, spellcheck: false, placeholder: 'ROCKPOOL1-', 'aria-label': 'Save code', class: 'code-box' });
  const pick = h('input', { type: 'file', accept: '.txt,text/plain', 'aria-label': 'Save code file', onchange: async () => { if (pick.files[0]) t.value = await pick.files[0].text(); } });
  if (!await dialog('Use a save code', h('div', { class: 'stack' }, field('Paste your code', t), field('Or choose the file it’s in', pick)), [{ label: 'Cancel', value: false }, { label: 'Next', value: true }])) return;
  if (!t.value.trim()) return toast('Paste a code first.');
  if (!await ask('Replace everything here with that code?', 'The files, notes and settings in this Rockpool will be replaced by the ones in the code.', 'Replace everything', 'danger')) return;
  try { await useCode(t.value); location.reload(); } catch (e) { toast(e.message, { ms: 7000 }); }
}
