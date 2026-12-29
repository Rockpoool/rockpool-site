// First-time setup. The tide is the progress bar: it comes in a little further with every step.
import { h, icon, btn, input, field, seg, select, toggle, toast, upload, dialog } from './ui.js';
import { settings, saveSettings } from './db.js';
import { AVATARS, face, photoFace, users, addUser, makePin, setUnlocked, cancelSetup } from './people.js';
import { SCENE_NAMES, thumb } from './wallpaper.js';
import { APPS } from './registry.js';
import { useCode } from './backup.js';
import { has } from './ext.js';

export const PACKS = [['tide', 'Tide', '#f4f9f7', '#0d2f38', '#d4355b'], ['reef', 'Reef', '#fff6f2', '#5a2338', '#d9522f'], ['moss', 'Moss', '#f5f8ec', '#28401f', '#4f7d1f'], ['berry', 'Berry', '#faf4fc', '#3a2054', '#a03aa8'], ['ember', 'Ember', '#fdf6ea', '#4a2714', '#b8501a'], ['frost', 'Frost', '#f2f7fd', '#1b3558', '#2f6bc4'], ['ink', 'Ink', '#ffffff', '#161616', '#161616']];
export const usePack = id => { const p = PACKS.find(p => p[0] === id); saveSettings({ pack: id, accent: id === 'ink' && document.documentElement.dataset.theme === 'dark' ? '#8a8a8a' : p[4] }); };
export const packTile = ([id, name, bg, ink, accent], on, use) => h('button', { type: 'button', class: 'pack' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: use }, h('i', { style: { background: `linear-gradient(135deg, ${bg} 0 50%, ${ink} 50%)` } }, h('u', { style: { background: accent } })), name);
const KITS = {
  all: ['A bit of everything', 'sparkles', ['files', 'browser', 'writer', 'notes', 'tasks', 'calendar', 'paint', 'music', 'shelf', 'settings']],
  work: ['Work', 'briefcase', ['files', 'browser', 'writer', 'sheet', 'slides', 'tasks', 'calendar', 'invoices', 'shelf', 'settings']],
  school: ['School', 'graduation-cap', ['files', 'browser', 'writer', 'flashcards', 'mindmap', 'notes', 'calendar', 'calculator', 'shelf', 'settings']],
  create: ['Making things', 'palette', ['files', 'paint', 'whiteboard', 'pixel', 'flipbook', 'collage', 'photos', 'beats', 'shelf', 'settings']],
  play: ['Games and fun', 'gamepad-2', ['crabhop', 'currents', 'pairs', 'chess', 'solitaire', 'urchins', 'reefgrid', 'draughts', 'shelf', 'settings']],
  calm: ['Keeping life in order', 'heart', ['journal', 'habits', 'calendar', 'notes', 'tasks', 'countdown', 'focus', 'weather', 'shelf', 'settings']]
};
const HELLO = ['Hello', 'Hola', 'Bonjour', 'Olá', 'Ciao', 'Hallo', 'Hej', 'Cześć', 'Merhaba', 'Aloha'];

export function setup() {
  const root = document.getElementById('gate'), more = users().length > 0, free = Object.keys(AVATARS).filter(k => !users().some(u => u.avatar === k)), q = { avatar: (free.length ? free : Object.keys(AVATARS)).at(Math.random() * (free.length || 10) | 0), name: '', pin: '', pin2: '', hint: '', kit: 'all' };
  document.documentElement.dataset.state = 'setup'; document.getElementById('app').inert = true;
  if (!settings.name) saveSettings({ clock24: !new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12, units: /-US$/.test(navigator.language) ? 'f' : 'c', bigClock: true });
  return new Promise(done => {
    let at = 0, hello; const sea = h('div', { class: 'sea' }), card = h('section', { class: 'setup-card', 'aria-live': 'polite' }); root.replaceChildren(sea, card);
    const S = [
      { bare: 1, view() { const t = h('h1', { class: 'hello' }, 'Hello'); let i = 0; hello = setInterval(() => { i = (i + 1) % HELLO.length; t.textContent = HELLO[i]; }, 1900);
        return [t, h('p', { class: 'lead' }, more ? 'Let’s set up a Rockpool for someone new. Their files, notes and look stay separate.' : 'Welcome to Rockpool. A few quick questions and your desktop is ready.'), h('div', { class: 'stack mid' }, btn('Get started', next, { kind: 'primary big-btn' }), btn('I have a save code', code, { kind: 'big-btn' }), more ? btn('Go back', cancelSetup, { kind: 'plain' }) : null), h('small', { class: 'dim' }, 'A save code from Rockpool 1.5 or later works, and so does one from Rockpool+.')]; } },
      { title: 'Who’s this for?', text: 'Your name and picture show on the sign-in screen. They stay on this computer.', view() {
        const big = h('div'), grid = h('div', { class: 'faces' }), n = input({ value: q.name, maxLength: 30, placeholder: 'Your name', class: 'big-in', oninput: () => { q.name = n.value; ok(); } });
        const draw = () => { big.replaceChildren(face(q, 112)); grid.replaceChildren(...Object.keys(AVATARS).map(k => h('button', { type: 'button', title: k, 'aria-label': 'Picture: ' + k, 'aria-pressed': String(q.avatar === k), onclick: () => { q.avatar = k; draw(); } }, face({ avatar: k }, 46))), h('button', { type: 'button', class: 'own', title: 'Use your own picture', 'aria-label': 'Use your own picture', 'aria-pressed': String(q.avatar.startsWith('data:')), onclick: async () => { const [f] = await upload('image/*', false); if (f) try { q.avatar = await photoFace(f); draw(); } catch (e) { toast(e.message); } } }, icon('camera', 20))); }; draw();
        return [h('div', { class: 'who' }, big, h('div', { class: 'stack' }, field('Name', n), h('b', {}, 'Picture'), grid))]; }, ready: () => q.name.trim() },
      { title: 'Keep it private?', text: 'Add a PIN or password and Rockpool asks for it when you start your browser, or when you lock it.', view() {
        const a = input({ type: 'password', value: q.pin, autocomplete: 'new-password', oninput: () => { q.pin = a.value; ok(); } }), b = input({ type: 'password', value: q.pin2, autocomplete: 'new-password', oninput: () => { q.pin2 = b.value; ok(); } }), c = input({ value: q.hint, maxLength: 60, oninput: () => { q.hint = c.value; ok(); } }), note = h('p', { class: 'warn' });
        this.note = note; return [h('div', { class: 'stack narrow' }, field('PIN or password', a, 'At least 4 characters. Leave it empty to skip.'), field('Same again', b), field('Hint', c, 'Anyone at the sign-in screen can read this.'), note, h('div', { class: 'note' }, icon('info', 18), h('p', {}, 'This keeps people out of the screen. It doesn’t scramble your files, so don’t rely on it for secrets, and don’t reuse an important password. If you forget it, it can’t be recovered.')))]; },
        ready() { const m = !q.pin && !q.pin2 ? '' : q.pin.length < 4 ? 'Use at least 4 characters.' : q.pin2 && q.pin !== q.pin2 ? 'These don’t match yet.' : q.hint && q.hint.toLowerCase().includes(q.pin.toLowerCase()) ? 'Your hint gives the PIN away.' : ''; if (this.note) this.note.textContent = m; return !m && q.pin === q.pin2; }, next: () => q.pin ? 'Next' : 'Skip' },
      { title: 'Your corner of the world', text: 'So times and temperatures look right to you.', view: () => [h('div', { class: 'stack narrow' },
        h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Clock'), seg([[true, '18:30'], [false, '6:30']], settings.clock24, v => saveSettings({ clock24: v }))), h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Temperature'), seg([['c', '°C'], ['f', '°F']], settings.units, v => saveSettings({ units: v }))),
        toggle('Reopen my windows in new tabs', settings.restore, v => saveSettings({ restore: v })), toggle('Small sounds', settings.sounds, v => saveSettings({ sounds: v }), 'Soft clicks when windows open and close'))] },
      { title: 'Make it yours', text: 'Everything here can be changed later in Settings.', wide: 1, view() {
        const packs = h('div', { class: 'packs' }), sc = h('div', { class: 'scenes six' }), dp = () => packs.replaceChildren(...PACKS.map(p => packTile(p, settings.pack === p[0], () => { usePack(p[0]); dp(); })));
        const tiles = Object.entries(SCENE_NAMES).map(([k, n]) => { const c = h('canvas', { width: 220, height: 130 }), b = h('div', { class: 'scene' }, h('button', { type: 'button', onclick: () => { saveSettings({ wall: k }); mark(); } }, c, h('span', {}, n))); b.k = k; setTimeout(() => thumb(k, c)); return b; }), mark = () => tiles.forEach(t => t.classList.toggle('on', settings.wall === t.k)); sc.append(...tiles); mark(); dp();
        return [h('div', { class: 'row' }, h('b', { class: 'grow' }, 'Light or dark'), seg([['auto', 'Match system'], ['light', 'Light'], ['dark', 'Dark']], settings.theme, v => saveSettings({ theme: v }))), h('b', {}, 'Colours'), packs, h('b', {}, 'Wallpaper'), sc]; } },
      { title: 'Where should the dock go?', text: 'It holds your favourite apps, the clock and your four desktops.', view() {
        const g = h('div', { class: 'docks' }), d = () => g.replaceChildren(...[['left', 'Left'], ['bottom', 'Bottom'], ['top', 'Top'], ['right', 'Right']].map(([k, n]) => h('button', { type: 'button', class: 'dk ' + k + (settings.dock === k ? ' on' : ''), 'aria-pressed': String(settings.dock === k), onclick: () => { saveSettings({ dock: k }); d(); } }, h('i', {}, h('u')), n))); d();
        return [g, h('div', { class: 'narrow' }, toggle('Hide it until I point at the edge', settings.autohide, v => saveSettings({ autohide: v })))]; } },
      { title: 'What will you use it for?', text: 'This picks what goes in your dock. Every app is still there whichever you choose.', view() {
        const g = h('div', { class: 'kits' }), d = () => g.replaceChildren(...Object.entries(KITS).map(([k, [n, ic]]) => h('button', { type: 'button', 'aria-pressed': String(q.kit === k), onclick: () => { q.kit = k; d(); } }, icon(ic, 26), n))); d(); return [g]; } },
      { title: 'Connect your browser', text: 'Each one is optional. Your browser asks you to confirm, and nothing read this way leaves your computer.', view: () => [h('div', { class: 'stack narrow', style: { gap: 0 } }, [['tabs', 'Tabs', 'Find, group and tidy open tabs'], ['bookmarks', 'Bookmarks', 'Open and edit them here'], ['history', 'History', 'Search where you have been'], ['downloads', 'Downloads', 'See what has been downloaded'], ['notifications', 'Notifications', 'Alarms and reminders when Rockpool is closed']].map(([p, n, w]) => { const t = toggle(n, false, async (v, el) => { try { const ok = await chrome.permissions[v ? 'request' : 'remove']({ permissions: [p] }); if (!ok) el.checked = !v; } catch { el.checked = false; toast('That isn’t available here.'); } }, w); has({ permissions: [p] }).then(v => t.querySelector('input').checked = v); return t; }))], next: () => 'Finish' },
      { bare: 1, async view() { const l = h('p', { class: 'lead' }, 'Filling the pool'), b = h('div', { class: 'meter wide-m' }, h('i', { style: { width: '4%' } })), t = h('h1', {}, `Nearly there, ${q.name.trim()}`); setTimeout(async () => {
        try { l.textContent = 'Saving who you are'; const u = { id: RP.uid, name: q.name.trim(), avatar: q.avatar, hint: q.hint.trim(), ...(q.pin ? { pin: await makePin(q.pin) } : {}) }; q.pin = q.pin2 = ''; b.firstChild.style.width = '40%'; saveSettings({ name: u.name, ...(q.carried ? {} : { kit: q.kit, pins: KITS[q.kit][2].filter(id => APPS.some(a => a.id === id)) }) }); l.textContent = 'Putting your apps in the dock'; b.firstChild.style.width = '75%'; await setUnlocked(u.id); addUser(u); b.firstChild.style.width = '100%'; t.textContent = `Come on in, ${u.name}`; l.textContent = 'Your desktop is ready.'; card.append(btn('Open my desktop', leave, { kind: 'primary big-btn' })); card.querySelector('.big-btn').focus(); } catch (e) { l.textContent = 'Something went wrong: ' + e.message; card.append(btn('Try again', () => show(at), { kind: 'primary' })); } }, 60); return [t, l, b]; } }
    ];
    const leave = () => { root.classList.add('bye'); setTimeout(() => { root.classList.remove('bye'); root.replaceChildren(); document.documentElement.dataset.state = 'on'; document.getElementById('app').inert = false; done(true); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520); };
    const next = () => show(at + 1);
    let nextBtn; const ok = () => { if (nextBtn) { nextBtn.disabled = !(S[at].ready ? S[at].ready() : true); nextBtn.textContent = S[at].next ? S[at].next() : 'Next'; } };
    async function code() {
      const t = h('textarea', { rows: 6, class: 'code-box', spellcheck: false, placeholder: 'ROCKPOOL1-', 'aria-label': 'Save code' }), f = h('input', { type: 'file', accept: '.txt,text/plain', 'aria-label': 'Save code file', onchange: async () => { if (f.files[0]) t.value = await f.files[0].text(); } });
      if (!await dialog('Bring your things over', h('div', { class: 'stack' }, h('p', {}, 'In your old Rockpool, open Settings, then Backup and storage, and copy the save code.'), field('Paste your code', t), field('Or choose the file it’s in', f)), [{ label: 'Cancel', value: false }, { label: 'Bring it over', value: true }]) || !t.value.trim()) return;
      try { await useCode(t.value); q.carried = true; toast('Your files, notes and settings are in. Just a few questions left.', { ms: 5000 }); q.name ||= settings.name || ''; show(1); } catch (e) { toast(e.message, { ms: 7000 }); }
    }
    async function show(i) {
      clearInterval(hello); at = i; const s = S[i]; if (q.carried && i === 6) return show(i + 1); // a save code already has a dock
      root.style.setProperty('--tide', 12 + i / (S.length - 1) * 76 + '%');
      const body = await s.view(); nextBtn = null; card.className = 'setup-card' + (s.bare ? ' bare' : '') + (s.wide ? ' wide' : '');
      if (s.bare) card.replaceChildren(...body.filter(Boolean)); else { nextBtn = h('button', { class: 'btn primary', type: 'submit' }, 'Next'); card.replaceChildren(h('form', { onsubmit: e => { e.preventDefault(); if (!nextBtn.disabled) next(); } }, h('header', {}, h('h1', {}, s.title), h('p', { class: 'dim' }, s.text)), h('div', { class: 'setup-body' }, body), h('footer', { class: 'row' }, h('small', { class: 'dim grow' }, `Step ${i} of ${S.length - 2}`), btn('Back', () => show(q.carried && i === 7 ? 5 : i - 1)), nextBtn))); ok(); }
      (card.querySelector('input:not([type=checkbox]),.big-btn') || nextBtn)?.focus({ preventScroll: true }); card.scrollTop = 0;
    }
    show(0);
  });
}
