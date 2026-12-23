import { h, input, btn, ibtn, toast } from '../core/ui.js';
import { newTab } from '../core/ext.js';
import { settings } from '../core/db.js';
export default function (ctx) {
  let p = ctx.args.p || (settings.city ? { ...settings.city, d: .06 } : { name: 'London', lat: 51.507, lon: -.128, d: .08 }); const q = input({ placeholder: 'Search for a place', class: 'grow', onkeydown: e => e.key === 'Enter' && go() }), f = h('iframe', { class: 'web', title: 'Map' });
  ctx.root.append(h('div', { class: 'bar' }, q, btn('Search', () => go()), ibtn('plus', 'Closer', () => { p.d /= 2; show(); }), ibtn('minus', 'Further', () => { p.d = Math.min(40, p.d * 2); show(); }), ibtn('external-link', 'Open the full map', () => newTab(`https://www.openstreetmap.org/#map=${Math.round(9 - Math.log2(p.d))}/${p.lat}/${p.lon}`))), f);
  const show = () => { const d = p.d; f.src = `https://www.openstreetmap.org/export/embed.html?bbox=${p.lon - d * 1.6},${p.lat - d},${p.lon + d * 1.6},${p.lat + d}&layer=mapnik&marker=${p.lat},${p.lon}`; ctx.title(p.name); ctx.remember({ p }); };
  async function go() { if (!q.value.trim()) return; try { const [r] = await (await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q.value))).json(); if (!r) return toast('No place found. Try adding the town or country.'); const b = r.boundingbox.map(Number); p = { name: r.display_name.split(',')[0], lat: +r.lat, lon: +r.lon, d: Math.max(.003, (b[1] - b[0]) * .7) }; show(); } catch { toast('Could not reach the map. Check your connection.'); } }
  show();
}
