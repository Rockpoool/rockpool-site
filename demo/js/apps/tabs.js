import { h, ibtn, btn, input, toast, ask, empty, debounce } from '../core/ui.js';
import { gate, has } from '../core/ext.js';
import { fav, host } from './chromelists.js';
import { get, set } from '../core/db.js';
export default ctx => gate(ctx, ['tabs', 'sessions'], 'panels-top-left', 'See all your tabs in one place', 'Chrome will ask to let Rockpool read your open tabs. They are only shown here.', () => {
  const q = input({ type: 'search', placeholder: 'Search tabs', class: 'grow', oninput: () => draw() }), out = h('div', { class: 'main pad' });
  ctx.root.append(h('div', { class: 'bar' }, q, btn('Close duplicates', dupes), btn('Group by site', group), btn('Save all as a set', saveSet)), out);
  const all = async () => (await chrome.tabs.query({})).filter(t => !(t.url || '').startsWith(location.origin) && !/^chrome:\/\/newtab/.test(t.url || ''));
  const closeTabs = async (ids, msg) => { await chrome.tabs.remove(ids); toast(msg, { action: 'Undo', run: async () => { for (let i = 0; i < ids.length; i++) await chrome.sessions.restore(); } }); };
  async function dupes() { const seen = new Set(), ids = []; for (const t of await all()) seen.has(t.url) && !t.active && !t.pinned ? ids.push(t.id) : seen.add(t.url); ids.length ? closeTabs(ids, `Closed ${ids.length} duplicate ${ids.length === 1 ? 'tab' : 'tabs'}`) : toast('No duplicate tabs'); }
  async function group() { let n = 0; for (const w of await chrome.windows.getAll({ windowTypes: ['normal'] })) { const m = Map.groupBy((await all()).filter(t => t.windowId === w.id && !t.pinned && t.groupId < 0), t => host(t.url)); for (const [, l] of m) if (l.length > 1) { await chrome.tabs.group({ tabIds: l.map(t => t.id), createProperties: { windowId: w.id } }); n++; } } toast(n ? `Made ${n} ${n === 1 ? 'group' : 'groups'}` : 'No sites have more than one loose tab'); }
  async function saveSet() { const l = (await all()).filter(t => /^https?:/.test(t.url)).map(t => ({ title: t.title, url: t.url })); if (!l.length) return toast('No web pages are open'); const s = await get('tabsets', []); s.unshift({ at: Date.now(), tabs: l }); await set('tabsets', s); toast(`Saved ${l.length} tabs`); draw(); }
  let n = 0;
  async function draw() {
    const my = ++n, l = q.value.toLowerCase(), hit = t => ((t.title || '') + t.url).toLowerCase().includes(l), tabs = (await all()).filter(hit), closed = (await chrome.sessions.getRecentlyClosed({ maxResults: 12 })).filter(s => s.tab && hit(s.tab)), sets = await get('tabsets', []); if (my !== n) return;
    const by = [...Map.groupBy(tabs, t => t.windowId)];
    out.replaceChildren(...by.flatMap(([w, ts], i) => [h('h2', { class: 'shelf-h' }, by.length > 1 ? `Window ${i + 1}` : `${ts.length} open ${ts.length === 1 ? 'tab' : 'tabs'}`), ...ts.map(t => h('div', { class: 'item' + (t.active ? ' on' : ''), ondblclick: () => show(t) }, fav(t.url || '', t.favIconUrl), h('button', { class: 't', style: { textAlign: 'left' }, onclick: () => show(t) }, t.title || t.url), h('small', {}, host(t.url || '')), t.audible || t.mutedInfo?.muted ? ibtn(t.mutedInfo.muted ? 'bell-off' : 'volume-2', t.mutedInfo.muted ? 'Unmute' : 'Mute', () => chrome.tabs.update(t.id, { muted: !t.mutedInfo.muted })) : null, ibtn('x', 'Close tab', () => closeTabs([t.id], 'Closed ' + (t.title || 'tab')))))]));
    if (!tabs.length) out.append(empty('panels-top-left', l ? 'No tabs match' : 'No other tabs open'));
    if (closed.length) out.append(h('h2', { class: 'shelf-h' }, 'Recently closed'), ...closed.map(s => h('button', { class: 'item', onclick: () => chrome.sessions.restore(s.tab.sessionId) }, fav(s.tab.url), h('span', { class: 't' }, s.tab.title), h('small', {}, 'Reopen'))));
    if (sets.length) out.append(h('h2', { class: 'shelf-h' }, 'Saved sets'), ...sets.map(s => h('div', { class: 'item' }, h('span', { class: 't' }, `${s.tabs.length} tabs from ${new Date(s.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`), btn('Open all', () => s.tabs.forEach(t => chrome.tabs.create({ url: t.url, active: false })), { kind: 'plain' }), btn('Delete', async () => { await set('tabsets', sets.filter(x => x !== s)); draw(); }, { kind: 'plain' }))));
  }
  const show = t => { chrome.tabs.update(t.id, { active: true }); chrome.windows.update(t.windowId, { focused: true }); };
  const soon = debounce(draw, 150); for (const e of ['onCreated', 'onUpdated', 'onRemoved', 'onActivated', 'onMoved']) { chrome.tabs[e].addListener(soon); ctx.onClose(() => chrome.tabs[e].removeListener(soon)); }
  draw();
});
