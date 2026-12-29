// The buttons and boxes around save codes, shared by Settings, the Guide and the update popup.
import { h, btn, dialog, field, toast, saveToDisk, day } from './ui.js';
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
  const how = await keepOrReplace('code'); if (!how) return;
  try { finished(await useCode(t.value, how === 'both')); } catch (e) { toast(e.message, { ms: 7000 }); }
}
// Asked for codes and backup files alike. Keep both is last, so it is the main button.
export const keepOrReplace = what => dialog('Keep what’s here too?', h('div', { class: 'stack' },
  h('p', {}, h('b', {}, 'Keep both'), ` adds the files, notes, tasks and more from the ${what} next to what’s here. Nothing is deleted, and exact copies aren’t doubled. Your look, dock, and things there can only be one of, such as a beat, a flipbook or a half-played game, stay as they are here.`),
  h('p', {}, h('b', {}, 'Replace everything'), ` deletes what’s here and uses only the ${what}.`)), [{ label: 'Cancel', value: null }, { label: 'Replace everything', value: 'replace', kind: 'danger' }, { label: 'Keep both', value: 'both' }]);
export function finished(m) { if (m) RP.store.setItem('added', JSON.stringify([m.files, m.items])); location.reload(); }
export function sayAdded() { const a = RP.store.getItem('added'); if (!a) return; RP.store.removeItem('added'); const [f, n] = JSON.parse(a), w = [f && `${f} ${f === 1 ? 'file' : 'files'}`, n && `${n} other ${n === 1 ? 'thing' : 'things'}`].filter(Boolean); toast(w.length ? `Added ${w.join(' and ')}` : 'Everything in that was already here', { ms: 7000 }); }
