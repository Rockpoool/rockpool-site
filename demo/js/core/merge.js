// "Keep both": puts what a save code holds next to what is already here.
// Nothing here is deleted. Works everything out first and returns it, so the caller writes it in one go.
import { uid } from './fs.js';

const plain = x => JSON.stringify(x, (k, v) => k === 'id' ? undefined : k === 'name' && typeof v === 'string' ? v.replace(/ \(brought over\)$/, '') : v);
const same = async (a, b) => { if (!a || !b || a.size !== b.size) return a === b; const [x, y] = (await Promise.all([a.arrayBuffer(), b.arrayBuffer()])).map(q => new Uint8Array(q)); return x.every((v, i) => v === y[i]); };
const low = s => (s || '').toLowerCase();
// Things already here, plus anything new. An item with the same id but different contents comes in as its own item.
function lists(a = [], b = [], ids, n) {
  const seen = new Set(a.map(plain)), used = new Set(a.map(x => x?.id).filter(Boolean)), out = [...a];
  for (const x of b) { if (seen.has(plain(x))) continue; seen.add(plain(x)); const y = structuredClone(x); if (y?.id && used.has(y.id)) { y.id = uid(); ids[x.id] = y.id; } if (y?.id) used.add(y.id); out.push(y); n.c++; }
  return out;
}
const named = (a = [], b = [], ids, n) => { const had = a.length, out = lists(a, b, ids, n), names = new Set(a.map(x => low(x.name))); for (const x of out.slice(had)) if (names.has(low(x.name))) x.name += ' (brought over)'; return out; };
const best = (a = {}, b = {}, pick) => { const o = { ...b, ...a }; for (const k in b) if (typeof a[k] === 'number' && typeof b[k] === 'number') o[k] = pick(a[k], b[k]); return o; };

const RULES = {
  notes: lists, calendar: lists, snippets: lists, contacts: lists, countdowns: lists, tabsets: lists, walls: lists, routines: named, maps: lists, decks: named,
  boards: (a, b, ids, n) => named(a, b.filter(x => x.cols?.some(c => c.cards?.length)), ids, n),
  cards(a, b, ids, n) { const out = structuredClone(a); return [...out, ...b.filter(d => { const m = out.find(x => x.id === d.id || low(x.name) === low(d.name)); if (!m) return n.c++, true; const has = new Set(m.cards.map(c => c.a + '\n' + c.b)); for (const c of d.cards) if (!has.has(c.a + '\n' + c.b)) { m.cards.push({ ...c, id: uid() }); n.c++; } return false; })]; },
  habits(a, b, ids, n) { const out = structuredClone(a); for (const x of b) { const m = out.find(y => low(y.name) === low(x.name)); if (m) m.days = { ...x.days, ...m.days }; else { out.push({ ...x, id: out.some(y => y.id === x.id) ? uid() : x.id }); n.c++; } } return out; },
  journal(a, b, ids, n) { const o = { ...b, ...a }; for (const d in b) { const x = a[d], y = b[d]; if (!x) { n.c++; continue; } const s = x.text?.trim() || '', t = y.text?.trim() || ''; o[d] = { ...y, ...x, mood: x.mood ?? y.mood, text: s.includes(t) ? x.text : t.includes(s) ? y.text : x.text + '\n\n' + y.text }; } return o; },
  money(a, b, ids, n) { if (!a.rows.length) return b; return { ...a, rows: lists(a.rows, b.rows, ids, n), limits: { ...b.limits, ...a.limits } }; },
  invoices: (a, b, ids, n) => ({ ...a, from: a.from || b.from, pay: a.pay || b.pay, next: Math.max(a.next, b.next), list: lists(a.list, b.list, ids, n) }),
  board(a, b, ids, n) {
    const seen = new Set(a.items.map(plain)), add = structuredClone(b.items.filter(x => !seen.has(plain(x)))); if (!add.length) return a; if (!a.items.length) return b;
    const ys = l => l.flatMap(i => i.p ? i.p.map(p => p[1]) : [i.y, i.y + (i.h || 40)]), dy = ys(a.items).reduce((m, y) => Math.max(m, y), -1e9) + 90 - ys(add).reduce((m, y) => Math.min(m, y), 1e9);
    for (const i of add) i.p ? i.p = i.p.map(([x, y]) => [x, y + dy]) : i.y += dy; n.c += add.length; return { ...a, items: [...a.items, ...add] };
  },
  clock: (a, b, ids, n) => ({ ...a, zones: [...new Set([...a.zones, ...b.zones])], alarms: lists(a.alarms, b.alarms, ids, n), timers: lists(a.timers, (b.timers || []).filter(t => t.end > Date.now()), ids, n) }),
  palettes: (a, b, ids, n) => ({ ...a, saved: lists(a.saved, b.saved, ids, n) }),
  focus: (a, b) => ({ ...a, log: best(a.log, b.log, Math.max) }),
  words: (a, b) => [...new Set([...a, ...b])].slice(0, 12), calc: a => a,
  crabhop: (a, b) => best(a, b, Math.max), eel: (a, b) => ({ ...a, best: Math.max(a.best || 0, b.best || 0) }),
  currents: (a, b) => ({ ...a, best: best(a.best, b.best, Math.min) }), pairs: (a, b) => ({ ...a, best: best(a.best, b.best, Math.min) }), urchins: (a, b) => ({ ...a, best: best(a.best, b.best, Math.min) }),
  widgets: (a, b) => a.length ? a : b
};

export async function merge(mine, theirs) {
  const ids = {}, kv = {}, extra = [], n = { c: 0 };
  // Apps
  for (const [k, v] of Object.entries(theirs.kv)) {
    if (k === 'fs:ready' || k.startsWith('wall:')) continue; const a = mine.kv[k];
    if (a == null) { kv[k] = v; if (Array.isArray(v)) n.c += v.length; continue; }
    if (k === 'money' && a.rows.length && v.rows.length && a.cur !== v.cur) { // two currencies can't share one total
      extra.push([`Money in ${v.cur}.csv`, 'Date,Type,Category,Description,Amount\r\n' + v.rows.map(r => [r.date, r.kind === 'in' ? 'In' : 'Out', r.cat, `"${String(r.what).replace(/"/g, '""').replace(/^[=+@-]/, "'$&")}"`, r.amount].join(',')).join('\r\n')]); continue;
    }
    const f = RULES[k]; if (f) kv[k] = f(a, v, ids, n); // no rule: there can only be one of it, so the one here stays
  }
  for (const w of theirs.kv.walls || []) { const b = theirs.kv['wall:' + w.id], id = ids[w.id] || w.id; if (b && !mine.kv['wall:' + id] && (kv.walls || []).some(x => x.id === id)) kv['wall:' + id] = b; }
  // Files and folders. Folders with the same name in the same place become one; identical files aren't doubled.
  const at = new Map(), kids = {}, nodes = [], files = { n: 0 }, taken = new Set(mine.nodes.map(x => x.id)); for (const x of mine.nodes) (kids[x.parent] ||= []).push(x);
  const free = (p, name) => { const has = new Set((kids[p] || []).map(x => low(x.name))); if (!has.has(low(name))) return name; const m = name.match(/^(.+)(\.[^.]+)$/), [b, e] = m ? [m[1], m[2]] : [name, '']; for (let i = 2; ; i++) if (!has.has(low(`${b} ${i}${e}`))) return `${b} ${i}${e}`; };
  const put = (x, parent) => { const y = { ...x, parent, name: parent === 'trash' ? x.name : free(parent, x.name) }; if (taken.has(y.id)) y.id = uid(); taken.add(y.id); if (y.from) y.from = at.get(y.from) || y.from; (kids[parent] ||= []).push(y); nodes.push(y); if (y.type === 'file') files.n++; return y; };
  const PL = new Set(theirs.nodes.filter(x => x.parent === 'root').map(x => x.id)), under = {}; for (const x of theirs.nodes) (under[x.parent] ||= []).push(x);
  const known = new Set(['root', 'trash', ...theirs.nodes.map(x => x.id)]);
  async function walk(from, to) {
    for (const x of under[from] || []) {
      const here = kids[to] || [];
      if (x.type === 'dir') { const m = here.find(y => y.type === 'dir' && low(y.name) === low(x.name)); const id = m && to !== 'trash' ? m.id : put(x, to).id; at.set(x.id, id); await walk(x.id, id); continue; }
      if (from === 'desktop' && x.name === 'Welcome.txt' && here.some(y => y.name === 'Welcome.txt')) continue;
      let dup = false; for (const y of here) if (y.type === 'file' && y.size === x.size && (low(y.name) === low(x.name) || y.id === x.id) && await same(y.blob, x.blob)) { dup = true; break; }
      if (!dup) put(x, to);
    }
  }
  for (const id of PL) { const p = theirs.nodes.find(x => x.id === id), m = mine.nodes.find(x => x.id === id) || (kids.root || []).find(y => y.type === p.type && low(y.name) === low(p.name)); if (p.type !== 'dir') { put(p, 'root'); continue; } const to = m ? m.id : put(p, 'root').id; at.set(id, to); await walk(id, to); }
  for (const x of theirs.nodes) if (!known.has(x.parent)) under.lost = [...(under.lost || []), x]; await walk('lost', 'documents'); await walk('trash', 'trash');
  // Settings stay as they are here. Websites added as apps, and a town for the weather, come over.
  const s = mine.settings, t = theirs.settings, urls = new Set((s.webapps || []).map(w => w.url)), wid = new Set((s.webapps || []).map(w => w.id));
  const settings = { ...s, city: s.city || t.city || null, webapps: [...(s.webapps || []), ...(t.webapps || []).filter(w => !urls.has(w.url)).map(w => wid.has(w.id) ? { ...w, id: uid() } : w)] };
  // An alarm follows its own item, and one that is already set here is left alone.
  const alarms = {}; for (const [k, v] of Object.entries(theirs.alarms || {})) { const m = k.match(/^ring:(alarm|cal|timer)-(.+)$/); if (!m) continue; const key = `ring:${m[1]}-${ids[m[2]] || m[2]}`; if (!mine.alarms?.[key]) alarms[key] = v; }
  return { kv, nodes, settings, alarms, extra, files: files.n, items: n.c };
}
