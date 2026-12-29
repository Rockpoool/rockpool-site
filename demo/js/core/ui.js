import icons from './icons.js';

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) p.startsWith('--') ? el.style.setProperty(p, x) : el.style[p] = x;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && !['list', 'form', 'style', 'role'].includes(k) && !k.includes('-')) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter(k => k != null && k !== false));
  return el;
}
export function icon(name, size = 18) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  s.innerHTML = icons[name] || icons.file;
  return s;
}
export const btn = (label, onclick, o = {}) => h('button', { type: 'button', class: 'btn ' + (o.kind || ''), onclick, title: o.title, disabled: o.disabled }, o.icon && icon(o.icon, 16), label);
export const ibtn = (name, title, onclick, o = {}) => h('button', { type: 'button', class: 'ibtn ' + (o.class || ''), onclick, title, 'aria-label': title }, icon(name, o.size || 17));
export const field = (label, control, hint) => h('label', { class: 'field' }, h('span', {}, label), control, hint && h('small', {}, hint));
export const input = p => h('input', { type: 'text', spellcheck: false, autocomplete: 'off', ...p });
export function select(options, value, onchange, p = {}) {
  const s = h('select', { ...p, onchange: e => onchange?.(e.target.value) }, options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v }, l); }));
  if (value != null) s.value = value;
  return s;
}
export const toggle = (label, on, onchange, hint) => h('label', { class: 'toggle' }, h('span', {}, label, hint && h('small', {}, hint)), h('input', { type: 'checkbox', checked: on, role: 'switch', onchange: e => onchange(e.target.checked, e.target) }));
export const seg = (options, value, onchange) => {
  const el = h('div', { class: 'seg', role: 'group' });
  const draw = v => el.replaceChildren(...options.map(o => { const [k, l] = Array.isArray(o) ? o : [o, o]; return h('button', { type: 'button', 'aria-pressed': String(k === v), onclick: () => { draw(k); onchange(k); } }, l); }));
  draw(value); el.set = draw; return el;
};
export const empty = (ic, title, text, action) => h('div', { class: 'empty' }, icon(ic, 34), h('b', {}, title), text && h('p', {}, text), action);

export function toast(text, o = {}) {
  const t = h('div', { class: 'toast' }, h('span', {}, text), o.action && h('button', { onclick: () => { t.remove(); o.run(); } }, o.action));
  const all = document.getElementById('toasts'); all.append(t); while (all.children.length > 3) all.firstChild.remove();
  setTimeout(() => t.remove(), o.ms || (o.action ? 7000 : 3200));
}

export function menu(x, y, items) {
  closeMenu();
  const el = h('div', { class: 'menu', role: 'menu' }, items.filter(Boolean).map(i => i === '-' ? h('hr') : h('button', { role: 'menuitem', disabled: i.disabled, class: i.danger ? 'danger' : '', onclick: () => { closeMenu(); i.run(); } }, icon(i.icon || 'chevron-right', 16), h('span', {}, i.label), i.key && h('kbd', {}, i.key))));
  document.getElementById('layer').append(el);
  const r = el.getBoundingClientRect();
  el.style.left = Math.max(6, Math.min(x, innerWidth - r.width - 6)) + 'px';
  el.style.top = Math.max(6, Math.min(y, innerHeight - r.height - 6)) + 'px';
  el.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  el.addEventListener('keydown', e => {
    const b = [...el.querySelectorAll('button:not(:disabled)')], i = b.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') b[(i + 1) % b.length].focus(); else if (e.key === 'ArrowUp') b[(i - 1 + b.length) % b.length].focus(); else if (e.key === 'Escape') closeMenu(); else return;
    e.preventDefault(); e.stopPropagation();
  });
}
export const closeMenu = () => document.querySelector('.menu')?.remove();
addEventListener('pointerdown', e => { if (!e.target.closest?.('.menu')) closeMenu(); }, true);
addEventListener('blur', closeMenu);

export function dialog(title, body, actions) {
  return new Promise(ok => {
    const back = document.activeElement;
    const done = v => { d.close(); d.remove(); back?.focus?.({ preventScroll: true }); ok(v); };
    const d = h('dialog', { class: 'dialog', oncancel: e => { e.preventDefault(); done(null); } },
      h('form', { method: 'dialog', onsubmit: e => { e.preventDefault(); const a = actions.at(-1); done(a.value instanceof Function ? a.value() : a.value); } },
        h('h2', {}, title), body, h('div', { class: 'row end' }, actions.map((a, i) => h('button', { type: i === actions.length - 1 ? 'submit' : 'button', class: 'btn ' + (a.kind || (i === actions.length - 1 ? 'primary' : '')), onclick: i === actions.length - 1 ? null : () => done(a.value instanceof Function ? a.value() : a.value) }, a.label)))));
    document.body.append(d); d.showModal();
    d.querySelector('input,textarea,select')?.focus(); d.querySelector('input')?.select?.();
  });
}
export const ask = (title, text, yes = 'OK', kind) => dialog(title, text && h('p', {}, text), [{ label: 'Cancel', value: false }, { label: yes, value: true, kind }]);
export function prompt(title, value = '', o = {}) {
  const i = input({ value, placeholder: o.placeholder || '', type: o.type || 'text', required: true });
  return dialog(title, o.label ? field(o.label, i) : i, [{ label: 'Cancel', value: null }, { label: o.yes || 'OK', value: () => i.value.trim() || null }]);
}
export function upload(accept = '', multiple = true) {
  return new Promise(ok => { const i = h('input', { type: 'file', accept, multiple, onchange: () => ok([...i.files]), oncancel: () => ok([]) }); i.click(); });
}
export function saveToDisk(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
export const copyText = async (t, msg = 'Copied') => { await navigator.clipboard.writeText(t); import('./db.js').then(m => m.emit('copied', t)); toast(msg); };
export const debounce = (fn, ms = 350) => { let t; const f = (...a) => { clearTimeout(t); t = setTimeout(() => { t = 0; fn(...a); }, ms); }; f.flush = () => { if (t) { clearTimeout(t); t = 0; fn(); } }; return f; };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const pad = n => String(n).padStart(2, '0');
export const day = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const canvasBlob = (c, type = 'image/png', q) => new Promise(r => c.toBlob(r, type, q));
export const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That image could not be read.')); i.src = src; });

// Keeps formatting, drops anything that can run or phone home.
const KEEP = new Set('P,DIV,BR,B,STRONG,I,EM,U,S,STRIKE,H1,H2,H3,H4,UL,OL,LI,BLOCKQUOTE,PRE,CODE,A,SPAN,HR,IMG,TABLE,TBODY,THEAD,TR,TD,TH,FONT'.split(','));
export function sanitize(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = n => { for (const c of [...n.children]) {
    if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'TEMPLATE', 'SVG', 'MATH'].includes(c.tagName.toUpperCase())) { c.remove(); continue; }
    walk(c);
    if (!KEEP.has(c.tagName)) { c.replaceWith(...c.childNodes); continue; }
    for (const a of [...c.attributes]) {
      const ok = (a.name === 'href' && /^(https?:|mailto:)/i.test(a.value)) || (a.name === 'src' && /^data:image\/(png|jpeg|gif|webp);/i.test(a.value)) || (a.name === 'style' && !/url|expression/i.test(a.value) && /^\s*(text-align|color|background-color)\s*:[^;]+;?\s*$/i.test(a.value)) || (a.name === 'color' && c.tagName === 'FONT');
      if (!ok) c.removeAttribute(a.name);
    }
  } };
  walk(doc.body); return doc.body.innerHTML;
}
