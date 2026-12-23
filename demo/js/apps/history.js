import { h, ibtn, btn, input, toast, empty, debounce, ask, select } from '../core/ui.js';
import { gate, newTab } from '../core/ext.js';
import { fav, host } from './chromelists.js';
export default ctx => gate(ctx, 'history', 'history', 'Search where you have been', 'Chrome will ask to let Rockpool read and change your browsing history. It is only shown here.', () => {
  let days = 7; const q = input({ type: 'search', placeholder: 'Search history', class: 'grow', oninput: debounce(() => draw(), 200) }), out = h('div', { class: 'main pad' });
  ctx.root.append(h('div', { class: 'bar' }, q, select([[1, 'Last 24 hours'], [7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days']], 7, v => { days = +v; draw(); })), out);
  async function draw() { const r = (await chrome.history.search({ text: q.value, maxResults: 600, startTime: Date.now() - days * 864e5 })).filter(x => !x.url.startsWith(location.origin)), g = Map.groupBy(r, x => new Date(x.lastVisitTime).toDateString()); out.replaceChildren(...[...g].flatMap(([d, l]) => [h('h2', { class: 'shelf-h' }, new Date(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })), ...l.map(x => h('div', { class: 'item' }, h('small', {}, new Date(x.lastVisitTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })), fav(x.url), h('button', { class: 't', style: { textAlign: 'left' }, onclick: () => newTab(x.url) }, x.title || x.url), h('small', {}, host(x.url)), ibtn('x', 'Remove from history', async e => { await chrome.history.deleteUrl({ url: x.url }); e.target.closest('.item')?.remove(); toast('Removed from history'); })))])); if (!r.length) out.append(empty('history', 'Nothing found', 'Try a longer period or a different word.')); }
  draw();
});
