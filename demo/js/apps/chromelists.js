// Shared pieces for the apps that read Chrome's own lists.
import { h } from '../core/ui.js';
export const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
export const fav = (url, src) => src && /^(https?|data):/.test(src) ? h('img', { class: 'fav', src, alt: '', onerror: e => e.target.replaceWith(fav(url)) }) : h('b', { class: 'fav' }, (host(url)[0] || '?').toUpperCase());
