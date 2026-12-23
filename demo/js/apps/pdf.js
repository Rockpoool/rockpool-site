import { h } from '../core/ui.js';
import * as fs from '../core/fs.js';
export default async function (ctx) { const n = await fs.node(ctx.args.file); if (!n) throw Error('That file has been deleted.'); ctx.title(n.name); const u = URL.createObjectURL(new Blob([n.blob], { type: 'application/pdf' })); ctx.onClose(() => URL.revokeObjectURL(u)); ctx.root.append(h('iframe', { class: 'web', src: u, title: n.name })); }
