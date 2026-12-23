import { h } from '../core/ui.js';
import * as fs from '../core/fs.js';
import { installed } from '../core/registry.js';
import { evaluate, nice } from '../core/expr.js';
import { openNode, toUrl, searchUrl } from '../core/shell.js';
import { newTab } from '../core/ext.js';
import { settings, saveSettings } from '../core/db.js';
export default async function (ctx) {
  let cwd = 'root', hist = [], hi = 0; const out = h('div', { class: 'term-out' }), inp = h('input', { type: 'text', spellcheck: false, 'aria-label': 'Command' }), ps = h('span', { class: 'ps' });
  ctx.root.append(h('div', { class: 'term', onclick: () => { if (!getSelection().toString()) inp.focus(); } }, out, h('label', {}, ps, inp)));
  const say = (t, c = '') => { out.append(h('pre', { class: c }, t)); };
  const pathOf = async id => '/' + (await fs.path(id)).slice(1).map(n => n.name).join('/'), prompt = async () => { ps.textContent = (await pathOf(cwd)) + ' $'; };
  const want = async p => { if (!p) throw Error('Name a file or folder.'); const n = await fs.resolve(p, cwd); if (!n) throw Error(`There is no “${p}” here.`); return n; };
  const dirAndName = async p => { const i = p.lastIndexOf('/'), d = i < 0 ? await fs.node(cwd) : await want(p.slice(0, i) || '/'); if (d.type !== 'dir') throw Error('That is not a folder.'); if (d.id === 'root') throw Error('Pick a folder first, for example: cd documents'); return [d.id, p.slice(i + 1)]; };
  const words = s => [...s.matchAll(/"([^"]*)"|(\S+)/g)].map(m => m[1] ?? m[2]);
  const CMD = {
    help: ['List commands', () => say(Object.entries(CMD).map(([k, v]) => k.padEnd(9) + v[0]).join('\n'))],
    ls: ['List a folder', async a => { const d = a[0] ? await want(a[0]) : { id: cwd }; const l = await fs.list(d.id); say(l.map(n => (n.type === 'dir' ? n.name + '/' : n.name).padEnd(34) + (n.type === 'dir' ? '' : fs.bytes(n.size))).join('\n') || 'Empty'); }],
    cd: ['Change folder', async a => { const n = a[0] ? await want(a[0]) : { id: 'root', type: 'dir' }; if (n.type !== 'dir') throw Error('That is not a folder.'); cwd = n.id; }],
    pwd: ['Show this folder’s path', async () => say(await pathOf(cwd))], cat: ['Show a text file', async a => { const n = await want(a[0]); if (n.type === 'dir') throw Error('That is a folder.'); say((await n.blob.text()).slice(0, 50000)); }],
    write: ['write name text', async a => { const [d, n] = await dirAndName(a.shift() || ''); if (!n) throw Error('Use: write name.txt your text'); const e = (await fs.list(d)).find(x => x.name === n); e ? await fs.update(e.id, a.join(' ') + '\n') : await fs.create(d, n, a.join(' ') + '\n'); }],
    mkdir: ['Make a folder', async a => { const [d, n] = await dirAndName(a[0] || ''); if (!n) throw Error('Give the folder a name.'); await fs.mkdir(d, n); }], touch: ['Make an empty file', async a => { const [d, n] = await dirAndName(a[0] || ''); if (!n) throw Error('Give the file a name.'); await fs.create(d, n); }],
    cp: ['cp file folder', async a => { const n = await want(a[0]), d = await want(a[1]); if (d.type !== 'dir') throw Error('The second name must be a folder.'); await fs.copy(n.id, d.id); }], mv: ['mv file folder-or-name', async a => { const n = await want(a[0]); if (!a[1]) throw Error('Say where to move it.'); const d = await fs.resolve(a[1], cwd); d?.type === 'dir' ? await fs.move(n.id, d.id) : await fs.rename(n.id, a[1]); }],
    rm: ['Move to Trash', async a => { const n = await want(a[0]); await fs.trash(n.id); say(`${n.name} is in the Trash.`); }], find: ['Search file names', async a => { const l = (a[0] || '').toLowerCase(), r = []; for (const n of await fs.all()) if (n.parent !== 'trash' && n.name.toLowerCase().includes(l)) r.push(await pathOf(n.id)); say(r.join('\n') || 'Nothing found'); }],
    open: ['Open an app, file or website', async a => { const t = a.join(' '), app = installed().find(x => x.id === t.toLowerCase() || x.name.toLowerCase() === t.toLowerCase()); if (app) return void ctx.launch(app.id); const n = await fs.resolve(t, cwd); if (n) return void openNode(n); const u = toUrl(t); if (u) return void newTab(u); throw Error(`Nothing called “${t}”.`); }],
    apps: ['List apps', () => say(installed().map(a => a.id.padEnd(14) + a.desc).join('\n'))], calc: ['Work out a sum', a => say(nice(evaluate(a.join(' '))))], search: ['Search the web', a => void newTab(searchUrl(a.join(' ')))],
    theme: ['theme light, dark or auto', a => { if (!['light', 'dark', 'auto'].includes(a[0])) throw Error('Choose light, dark or auto.'); saveSettings({ theme: a[0] }); }], date: ['Show the date', () => say(new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' }))], echo: ['Print text', a => say(a.join(' '))], clear: ['Clear the screen', () => out.replaceChildren()], exit: ['Close Terminal', () => void ctx.close()] };
  inp.addEventListener('keydown', async e => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); hi = Math.max(0, Math.min(hist.length, hi + (e.key === 'ArrowUp' ? -1 : 1))); inp.value = hist[hi] || ''; }
    else if (e.key === 'Tab') { e.preventDefault(); const w = inp.value.split(' '), l = w.at(-1).toLowerCase(); const pool = w.length === 1 ? Object.keys(CMD) : (await fs.list(cwd)).map(n => n.name), m = pool.filter(x => x.toLowerCase().startsWith(l)); if (m.length === 1) { w[w.length - 1] = m[0].includes(' ') ? `"${m[0]}"` : m[0]; inp.value = w.join(' ') + ' '; } else if (m.length) say(m.join('  '), 'dim'); }
    else if (e.key === 'Enter') { const line = inp.value.trim(); inp.value = ''; say(ps.textContent + ' ' + line, 'dim'); if (line) { hist.push(line); hi = hist.length; const [c, ...a] = words(line); try { if (!Object.hasOwn(CMD, c.toLowerCase())) throw Error(`No command called “${c}”. Type help for the list.`); await CMD[c.toLowerCase()][1](a); } catch (x) { say(x.message, 'err'); } await prompt(); } }
    out.parentElement.scrollTop = 1e9;
  });
  say('Type help for commands. Tab completes names.', 'dim'); await prompt(); inp.focus();
}
