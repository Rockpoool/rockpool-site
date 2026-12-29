// The sign-in screen. It is also the lock screen, laid over whatever was open.
import { h, icon, ibtn, btn, input, ask, dialog, field, toast } from './ui.js';
import { users, me, face, checkPin, waitFor, become, unlocked, setUnlocked, startSetup, guest, removeUser, line } from './people.js';
const root = document.getElementById('gate'), html = document.documentElement;
let open = null;

export function signIn({ locked = false } = {}) {
  if (open) return open;
  html.dataset.state = 'login'; document.getElementById('app').inert = true;
  return open = new Promise(done => {
    let who = me() || users()[0], timer;
    const finish = () => { clearInterval(timer); removeEventListener('keydown', key, true); root.replaceChildren(); html.dataset.state = 'on'; document.getElementById('app').inert = false; open = null; done(); };
    const enter = async u => { await become(u.id); finish(); };
    function draw(msg) {
      clearInterval(timer); const others = users(), asGuest = who.id === 'guest';
      const pin = who.pin ? input({ type: 'password', class: 'pin', placeholder: 'PIN or password', 'aria-label': 'PIN or password for ' + who.name, autocomplete: 'off' }) : null, note = h('p', { class: 'gate-note', role: 'alert' }, msg || (locked ? 'Locked' : ''));
      const go = async () => { if (!pin) return enter(who); const v = pin.value; if (!v || waitFor(who.id)) return; pin.disabled = true; const ok = await checkPin(who, v); pin.disabled = false; if (ok) return enter(who); draw(waitFor(who.id) ? '' : 'That’s not right. Try again.'); root.querySelector('.gate-me').classList.add('no'); };
      const form = h('form', { class: 'gate-me', onsubmit: e => { e.preventDefault(); go(); } }, face(who, 104), h('h1', {}, who.name),
        pin ? h('div', { class: 'pin-row' }, pin, h('button', { class: 'pin-go', title: 'Sign in', 'aria-label': 'Sign in' }, icon('arrow-right', 20))) : h('button', { class: 'btn primary big-btn' }, locked ? 'Carry on' : 'Sign in'), note,
        pin && who.hint ? h('button', { type: 'button', class: 'gate-link', onclick: () => note.textContent = 'Hint: ' + who.hint }, 'Show hint') : null, pin ? h('button', { type: 'button', class: 'gate-link', onclick: () => forgot(who) }, 'I forgot it') : null);
      root.replaceChildren(form, h('div', { class: 'gate-row' }, others.length > 1 || asGuest ? others.map(u => h('button', { class: 'gate-who' + (u.id === who.id ? ' on' : ''), onclick: () => { who = u; draw(); } }, face(u, 44), h('span', {}, u.name))) : null, h('span', { class: 'grow' }),
        null));
      const tick = () => { const s = waitFor(who.id); if (s) { note.textContent = `Too many tries. Wait ${s < 60 ? s + ' seconds' : Math.ceil(s / 60) + ' minutes'}.`; pin.disabled = true; } else if (pin?.disabled && !pin.value) { pin.disabled = false; note.textContent = ''; pin.focus(); } };
      if (pin) { tick(); timer = setInterval(tick, 1000); } (pin || form.querySelector('.big-btn')).focus();
    }
    const key = e => { if (e.altKey || e.ctrlKey || e.metaKey) e.stopPropagation(); }; addEventListener('keydown', key, true); // desktop shortcuts sleep while this is up
    draw(); open_ = finish;
  });
}
let open_ = null;
async function forgot(u) {
  const t = input({ placeholder: u.name });
  const ok = await dialog(`Forgot ${u.name}’s PIN?`, h('div', { class: 'stack' }, h('p', {}, 'It can’t be looked up or reset, because only a scrambled version is kept. You can remove this person and start again, which deletes their files, notes and settings here. If they have a save code, setup can bring everything back.'), field(`Type ${u.name} to confirm`, t)), [{ label: 'Go back', value: false }, { label: 'Remove this person', value: true, kind: 'danger' }]);
  if (!ok) return; if (t.value.trim().toLowerCase() !== u.name.trim().toLowerCase()) return toast('The name didn’t match, so nothing was removed.'); await removeUser(u.id); line.postMessage({ type: 'switch' }); location.reload();
}
export async function lock() { await setUnlocked(null); line.postMessage({ type: 'lock' }); await signIn({ locked: true }); }
export async function signOut() { await setUnlocked(null); line.postMessage({ type: 'switch' }); if (RP.uid === 'guest') { localStorage.removeItem('rpp:current'); const { wipe } = await import('./people.js'); await wipe('guest'); } location.reload(); }
line.onmessage = async e => {
  if (e.data.type === 'switch') location.reload();
  if (e.data.type === 'lock' && html.dataset.state === 'on') signIn({ locked: true });
  if (e.data.type === 'unlock' && open && e.data.id === RP.uid && await unlocked() === RP.uid) open_?.();
};
