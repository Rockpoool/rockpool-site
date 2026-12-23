// Compares this copy with the one on GitHub. Only the version number is read; nothing about you is sent.
import { h, icon, btn, dialog, toast } from './ui.js';
import { settings } from './db.js';
import { copyCodeButton, fileCodeButton } from './savecode.js';

const REPO = 'treatwashere/rockpool';
const LATEST = `https://raw.githubusercontent.com/${REPO}/main/manifest.json`, ZIP = `https://github.com/${REPO}/archive/refs/heads/main.zip`;
const HOUR = 36e5, real = !!globalThis.chrome?.runtime?.id;
export const current = () => real ? chrome.runtime.getManifest().version : '';
export const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const read = () => { try { return JSON.parse(localStorage.getItem('rp:update')) || {}; } catch { return {}; } }, write = p => localStorage.setItem('rp:update', JSON.stringify({ ...read(), ...p }));

async function latest() {
  const r = await fetch(LATEST, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(10000) }); if (!r.ok) throw Error('GitHub answered ' + r.status);
  const v = (await r.json()).version; if (!/^\d+(\.\d+){0,3}$/.test(v)) throw Error('No version number found'); write({ at: Date.now(), latest: v }); return v;
}
// A copy from a web store updates itself, so it is never nagged.
const fromStore = async () => { try { return (await chrome.management.getSelf()).installType === 'normal'; } catch { return false; } };

// Runs on every new tab, but asks GitHub at most every three hours and shows the popup at most once a day per version.
export async function check() {
  if (!real) return;
  const was = localStorage.getItem('rp:version'), now = current(); localStorage.setItem('rp:version', now);
  if (was && newer(now, was)) toast(`Rockpool is now version ${now}`, { ms: 6000 });
  if (!settings.updates || await fromStore()) return;
  const s = read(); let v = s.latest; if (!s.at || Date.now() - s.at > 3 * HOUR) try { v = await latest(); } catch { return; }
  if (v && newer(v, now) && !(s.shown === v && Date.now() < s.later)) popup(v);
}
export async function checkNow() {
  if (!real) return toast('This works in the installed extension.');
  if (await fromStore()) return toast('Your browser keeps this copy up to date.');
  try { const v = await latest(); newer(v, current()) ? popup(v) : toast(`You have the latest version, ${current()}`); } catch { toast('Could not reach GitHub. Check your connection, then try again.'); }
}

export function popup(v) {
  if (document.querySelector('dialog[open]')) return;
  write({ shown: v, later: Date.now() + 24 * HOUR });
  const step = (title, text, ...kids) => h('li', {}, h('b', {}, title), text && h('p', {}, text), kids.length ? h('div', { class: 'row wrap' }, kids) : null);
  dialog(`Rockpool needs an update`, h('div', { class: 'stack' }, h('p', {}, `Version ${v} is ready. You have ${current()}.`),
    h('ol', { class: 'steps' },
      step('Save your things', 'Your code holds your files, notes, settings and wallpapers. Anyone who has it can read them, so keep it private.', copyCodeButton(), fileCodeButton()),
      step('Download the new version', '', h('a', { class: 'btn', href: ZIP, target: '_blank', rel: 'noopener' }, icon('download', 16), `Download ${v}`)),
      step('Swap the files', 'Unzip it, then copy everything inside over the files in your current Rockpool folder. Keep the same folder and nothing is lost. If you use a new folder, put your code in under Settings, Backup and storage.'),
      step('Finish', '', btn('I’ve swapped the files', finish, { icon: 'refresh-cw', kind: 'primary' })))), [{ label: 'Remind me tomorrow', value: false, kind: 'plain' }]).then(() => {});
}
// Chrome reads an unpacked extension from its folder, so the folder itself says whether the new files are there.
async function finish() {
  let disk; try { disk = (await (await fetch(chrome.runtime.getURL('manifest.json'), { cache: 'no-store' })).json()).version; } catch { return toast('manifest.json is missing from the Rockpool folder. Copy the new files in again.', { ms: 7000 }); }
  if (!newer(disk, current())) return toast(`That folder still has version ${disk}. Copy the new files into the folder Chrome loaded Rockpool from.`, { ms: 8000 });
  await chrome.storage.local.set({ reopen: true }); chrome.runtime.reload();
}
