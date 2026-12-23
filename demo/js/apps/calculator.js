import { h, btn, ibtn, seg, copyText } from '../core/ui.js';
import { evaluate, nice } from '../core/expr.js';
export default async function (ctx) {
  const s = await ctx.store('calc', []); let deg = true, ans = 0; const hist = h('div', { class: 'calc-h' }), inp = h('input', { type: 'text', class: 'calc-i', spellcheck: false, 'aria-label': 'Sum', oninput: live, onkeydown: e => { if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); done(); } if (e.key === 'Escape') { inp.value = ''; live(); } } }), res = h('output', { class: 'calc-r' });
  const ev = () => evaluate(inp.value, { deg, ans });
  function live() { try { res.textContent = inp.value.trim() ? nice(ev()) : ''; } catch { res.textContent = ''; } }
  function done() { if (!inp.value.trim()) return; try { ans = ev(); s.value.push([inp.value, nice(ans)]); s.value = s.value.slice(-60); s.save(); inp.value = nice(ans); res.textContent = ''; draw(); } catch (e) { res.textContent = e.message; } }
  const put = t => { inp.focus(); const a = inp.selectionStart, b = inp.selectionEnd; inp.setRangeText(t, a, b, 'end'); live(); };
  const draw = () => { hist.replaceChildren(...s.value.map(([q, a]) => h('button', { title: 'Use this answer', onclick: () => put(a) }, h('small', {}, q), h('b', {}, a)))); hist.scrollTop = 1e9; };
  const K = ['sin(', 'cos(', 'tan(', 'sqrt(', '^', 'log(', 'ln(', 'pi', '(', ')', '7', '8', '9', '÷', '%', '4', '5', '6', '×', '!', '1', '2', '3', '−', 'ans', '0', '.', '⌫', '+', '='];
  ctx.root.append(h('div', { class: 'bar' }, seg([['d', 'Degrees'], ['r', 'Radians']], 'd', v => { deg = v === 'd'; live(); }), h('span', { class: 'grow' }), ibtn('copy', 'Copy the answer', () => copyText(res.textContent || inp.value)), ibtn('trash-2', 'Clear history', () => { s.value = []; s.save(); draw(); })), hist, inp, res, h('div', { class: 'keys-c' }, K.map(k => h('button', { class: /^[\d.]$/.test(k) ? 'num' : k === '=' ? 'eq' : '', 'aria-label': k === '⌫' ? 'Delete' : k, onclick: () => k === '=' ? done() : k === '⌫' ? (inp.value = inp.value.slice(0, -1), live()) : put(k) }, k.replace('(', k.length > 1 ? '' : '('))))); draw(); inp.focus();
}
