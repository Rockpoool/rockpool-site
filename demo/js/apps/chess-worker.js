import { Chess } from '../vendor/chess.js';
const V = { p: 100, n: 320, b: 332, r: 500, q: 900, k: 0 };
const mid = (r, c) => 14 - 4 * (Math.abs(r - 3.5) + Math.abs(c - 3.5));
function score(g) { let s = 0; const b = g.board(); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const p = b[r][c]; if (!p) continue; const adv = p.color === 'w' ? 6 - r : r - 1; let v = V[p.type]; if (p.type === 'p') v += adv * adv * 2 + (c > 1 && c < 6 ? adv * 4 : 0); else if (p.type === 'k') v -= mid(r, c) * 1.5; else v += mid(r, c) * (p.type === 'n' ? 2.4 : p.type === 'b' ? 1.6 : .6); s += p.color === 'w' ? v : -v; } return g.turn() === 'w' ? s : -s; }
let stop = 0; const order = m => m.map(x => [(x.captured ? 10 * V[x.captured] - V[x.piece] : 0) + (x.promotion ? 800 : 0), x]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
function search(g, d, a, b, q) { if (performance.now() > stop) throw 0; const all = g.moves({ verbose: true }); if (!all.length) return g.isCheck() ? -99999 - d : 0; if (g.isDraw()) return 0; let list = all; if (d <= 0) { const s = score(g); if (q <= 0) return s; if (s >= b) return s; a = Math.max(a, s); list = all.filter(m => m.captured); if (!list.length) return s; } let best = d <= 0 ? a : -1e9; for (const m of order(list)) { g.move(m); let v; try { v = -search(g, d - 1, -b, -a, d <= 0 ? q - 1 : q); } finally { g.undo(); } if (v > best) best = v; if (v > a) a = v; if (a >= b) break; } return best; }
onmessage = ({ data: { fen, level, id } }) => {
  const g = new Chess(fen), all = order(g.moves({ verbose: true })); let pick = all[0]; stop = performance.now() + [300, 1200, 3500][level];
  let ranked = all.map(m => [0, m]);
  try { for (let d = 1; d <= [1, 2, 5][level]; d++) { const r = []; let a = -1e9; for (const [, m] of ranked) { g.move(m); let v; try { v = -search(g, d - 1, -1e9, level === 0 ? 1e9 : -a, level ? 3 : 0); } finally { g.undo(); } r.push([v, m]); a = Math.max(a, v); } ranked = r.sort((x, y) => y[0] - x[0]); pick = ranked[0][1]; } } catch (e) { if (e) throw e; }
  if (level === 0) { const near = ranked.filter(r => r[0] > ranked[0][0] - 90); pick = near[Math.random() * near.length | 0][1]; }
  postMessage({ id, move: { from: pick.from, to: pick.to, promotion: pick.promotion } });
};
