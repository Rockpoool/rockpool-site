// A small expression engine shared by Calculator, search and Sheet. No eval.
const F = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sqrt: Math.sqrt, ln: Math.log, log: Math.log10, exp: Math.exp, abs: Math.abs, floor: Math.floor, ceil: Math.ceil,
  round: (x, d = 0) => { const p = 10 ** d; return Math.round((x + Number.EPSILON) * p) / p; },
  sum: (...a) => nums(a).reduce((x, y) => x + y, 0), avg: (...a) => { const n = nums(a); if (!n.length) throw Error('No numbers'); return n.reduce((x, y) => x + y, 0) / n.length; },
  min: (...a) => Math.min(...nums(a)), max: (...a) => Math.max(...nums(a)), count: (...a) => nums(a).length, counta: (...a) => a.flat().filter(x => x !== '').length,
  if: (c, a, b = 0) => c ? a : b, concat: (...a) => a.flat().join(''), len: s => String(s).length, upper: s => String(s).toUpperCase(), lower: s => String(s).toLowerCase(), mod: (a, b) => ((a % b) + b) % b, today: () => new Date().toLocaleDateString('en-GB')
};
F.average = F.avg;
const nums = a => a.flat().filter(x => typeof x === 'number');
export const functions = Object.keys(F);
const RX = /\s*(?:(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|"([^"]*)"|(\$?[A-Za-z]{1,2}\$?\d+)(?![A-Za-z(])|([A-Za-zπ]+)|(<=|>=|<>|[-+*/^%(),:<>=&!×÷−]))/iy;

export function evaluate(src, env = {}) {
  const T = []; RX.lastIndex = 0;
  while (RX.lastIndex < src.trimEnd().length) {
    const at = RX.lastIndex, m = RX.exec(src);
    if (!m) throw Error('Unexpected “' + src.slice(at).trim()[0] + '”');
    T.push(m[1] != null ? { n: +m[1] } : m[2] != null ? { s: m[2] } : m[3] ? { r: m[3].replace(/\$/g, '').toUpperCase() } : m[4] ? { w: m[4].toLowerCase() } : { o: ({ '×': '*', '÷': '/', '−': '-' })[m[5]] || m[5] });
  }
  let i = 0;
  const is = (...o) => T[i] && o.includes(T[i].o) && T[i++].o;
  const need = o => { if (!is(o)) throw Error(`Missing “${o}”`); };
  const N = v => { if (v === '' || v == null) return 0; if (typeof v === 'boolean') return +v; if (typeof v !== 'number') throw Error('Not a number'); return v; };
  function cmp() { let a = cat(), o; while ((o = is('<', '>', '<=', '>=', '=', '<>'))) { const b = cat(); a = o === '<' ? a < b : o === '>' ? a > b : o === '<=' ? a <= b : o === '>=' ? a >= b : o === '=' ? a === b : a !== b; } return a; }
  function cat() { let a = add(); while (is('&')) a = String(a) + String(add()); return a; }
  function add() { let a = mul(), o; while ((o = is('+', '-'))) { const b = mul(); a = o === '+' ? N(a) + N(b) : N(a) - N(b); } return a; }
  function mul() { let a = un(), o; for (;;) { if ((o = is('*', '/'))) { const b = N(un()); if (o === '/' && b === 0) throw Error('Divide by zero'); a = o === '*' ? N(a) * b : N(a) / b; } else if (T[i] && (T[i].w && T[i].w !== 'of' || T[i].o === '(') ) a = N(a) * N(un()); else if (T[i]?.w === 'of') { i++; a = N(a) * N(un()); } else return a; } }
  function un() { if (is('-')) return -N(un()); if (is('+')) return N(un()); return pow(); }
  function pow() { const a = post(); return is('^') ? N(a) ** N(un()) : a; }
  function post() { let a = atom(); for (;;) { if (is('%')) a = N(a) / 100; else if (is('!')) { let r = 1; for (let k = 2; k <= Math.min(a, 171); k++) r *= k; a = r; } else return a; } }
  function atom() {
    const t = T[i++]; if (!t) throw Error('Unfinished');
    if (t.n != null) return t.n; if (t.s != null) return t.s;
    if (t.r) { if (!env.ref) throw Error('Unknown ' + t.r); if (is(':')) { const e = T[i++]; if (!e?.r) throw Error('Bad range'); return env.range(t.r, e.r); } return env.ref(t.r); }
    if (t.w) {
      if (is('(')) { const a = []; if (!is(')')) { do a.push(cmp()); while (is(',')); need(')'); } let f = F[t.w]; if (!f) throw Error('Unknown ' + t.w); if (env.deg && /^(sin|cos|tan)$/.test(t.w)) a[0] *= Math.PI / 180; const r = f(...a); return env.deg && /^a(sin|cos|tan)$/.test(t.w) ? r * 180 / Math.PI : r; }
      if (t.w === 'pi' || t.w === 'π') return Math.PI; if (t.w === 'e') return Math.E; if (t.w === 'true') return true; if (t.w === 'false') return false; if (t.w === 'ans' && env.ans != null) return env.ans;
      throw Error('Unknown ' + t.w);
    }
    if (t.o === '(') { const v = cmp(); need(')'); return v; }
    throw Error('Unexpected “' + t.o + '”');
  }
  const v = cmp(); if (i < T.length) throw Error('Unexpected input');
  if (typeof v === 'number' && !isFinite(v)) throw Error('Not a real number');
  return v;
}
export const nice = v => typeof v !== 'number' ? String(v) : Math.abs(v) >= 1e15 || (v && Math.abs(v) < 1e-9) ? v.toExponential(8).replace(/\.?0+e/, 'e') : String(+v.toPrecision(13));
