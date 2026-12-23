import { h, btn } from '../core/ui.js';
export default function (ctx) {
  const k = (keys, t) => h('tr', {}, h('td', {}, keys.split(' ').map(x => h('kbd', {}, x))), h('td', {}, t));
  ctx.root.append(h('div', { class: 'guide stack' }, h('h1', {}, 'Your tab has a tide now.'), h('p', {}, 'Rockpool is a small desktop that opens with every new tab. Windows, files and notes stay where you left them.'),
    h('div', { class: 'row wrap' }, btn('Browse the apps', () => ctx.launch('shelf'), { kind: 'primary' }), btn('Change the look', () => ctx.launch('settings', { page: 'look' })), btn('Start a document', () => ctx.launch('writer'))),
    h('h2', {}, 'Keys'), h('table', { class: 'keys' }, h('tbody', {}, k('Ctrl K', 'Find apps, files, open tabs, or do a sum'), k('Alt ← →', 'Snap the window to half the screen'), k('Alt ↑ ↓', 'Maximise, or restore and minimise'), k('Alt 1–4', 'Go to a desktop. Add Shift to bring the window along'), k('Alt `', 'Next window'), k('Alt D', 'Show or hide everything'), k('Alt W', 'Close the window'))),
    h('h2', {}, 'Good to know'), h('ul', { class: 'bul' }, h('li', {}, 'Drag files from your computer onto the desktop or into Files.'), h('li', {}, 'Drag a window to a side, corner or the top edge to snap it.'), h('li', {}, 'Right-click almost anything for more.'), h('li', {}, 'Tabs, Bookmarks, History and Downloads each ask Chrome for access the first time you open them.'), h('li', {}, 'Your files live in this browser only. Save a backup in Settings before removing Rockpool or clearing Chrome’s data.'))));
}
