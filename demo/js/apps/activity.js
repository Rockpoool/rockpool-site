import { h, icon, btn, ibtn } from '../core/ui.js';
import { bus } from '../core/db.js';
import * as wm from '../core/wm.js';
import { bytes } from '../core/fs.js';
export default async function (ctx) {
  const stats = h('div', { class: 'stats' }), list = h('div', { class: 'stack pad' }), cv = h('canvas', { class: 'spark', width: 600, height: 90 }); ctx.root.append(stats, cv, list);
  let last, hist = [];
  const box = (n, v, s, p) => h('div', {}, h('span', { class: 'dim' }, n), h('b', {}, v), h('small', { class: 'dim' }, s), p != null && h('div', { class: 'meter' }, h('i', { style: { width: p + '%' } })));
  async function tick() {
    if (!ctx.visible()) return; const S = globalThis.chrome?.system, e = await navigator.storage.estimate(); let cpu = null, mem, info;
    if (S?.cpu) { info = await S.cpu.getInfo(); mem = await S.memory.getInfo(); const t = info.processors.reduce((a, p) => [a[0] + p.usage.idle, a[1] + p.usage.total], [0, 0]); if (last) cpu = Math.round(100 * (1 - (t[0] - last[0]) / Math.max(1, t[1] - last[1]))); last = t; }
    if (cpu != null) { hist.push(cpu); hist = hist.slice(-60); }
    const used = mem ? mem.capacity - mem.availableCapacity : 0;
    stats.replaceChildren(box('Processor', cpu == null ? 'Measuring' : cpu + '%', info ? `${info.numOfProcessors} cores` : '', cpu || 0), mem ? box('Memory', bytes(used), `of ${bytes(mem.capacity)}`, used / mem.capacity * 100) : '', box('Rockpool files', bytes(e.usage), `of ${bytes(e.quota)} allowed`, e.usage / e.quota * 100));
    const g = cv.getContext('2d'); g.clearRect(0, 0, 600, 90); g.beginPath(); g.moveTo(0, 90); hist.forEach((v, i) => g.lineTo(600 - (hist.length - 1 - i) * 10.2, 88 - v * .84)); g.lineTo(600, 90); g.closePath(); if (hist.length > 1) { g.fillStyle = getComputedStyle(ctx.root).getPropertyValue('--accent'); g.globalAlpha = .75; g.fill(); g.globalAlpha = 1; }
  }
  const draw = () => list.replaceChildren(h('h2', {}, `${wm.wins.length} open ${wm.wins.length === 1 ? 'window' : 'windows'}`), h('div', {}, wm.wins.map(w => h('div', { class: 'item' }, wm.glyph(w.app, 28), h('span', { class: 't' }, w.title), h('small', {}, `Desktop ${w.desk + 1}${w.min ? ', minimised' : ''}`), btn('Show', () => wm.focus(w), { kind: 'plain' }), btn('Close', () => wm.close(w), { kind: 'plain' })))));
  ctx.on(bus, 'wins', draw); draw(); tick(); ctx.every(1500, tick);
}
