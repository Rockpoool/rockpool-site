// Websites saved as apps, and finding the icon each one uses.
import { settings, saveSettings } from './db.js';
import { has } from './ext.js';
import { uid } from './fs.js';
import { COLORS } from './registry.js';

// Resolves with the address if it really is a picture, or null.
const probe = (src, min = 2) => new Promise(ok => {
  const i = new Image(), t = setTimeout(() => ok(null), 7000), done = v => { clearTimeout(t); ok(v); };
  i.referrerPolicy = 'no-referrer'; i.onload = () => done(i.naturalWidth && i.naturalWidth < min ? null : src); i.onerror = () => done(null); i.src = src;
});
const pattern = url => { const host = new URL(url).hostname.replace(/^www\./, ''); return { origins: [`*://${/^[\d.]+$|:/.test(host) ? '' : '*.'}${host}/*`] }; };
export const canRead = url => has(pattern(url)).catch(() => false);
// Asks Chrome for this one site, reads its icon, then gives the access straight back.
export async function askSite(url) {
  const p = pattern(url), had = await canRead(url);
  if (!had && !await chrome.permissions.request(p)) return null;
  try { return await findIcon(url); } finally { if (!had) chrome.permissions.remove(p).catch(() => {}); }
}
// With access to the site, the page itself says where its icon is.
async function declared(url) {
  if (!await canRead(url)) return [];
  try {
    const r = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(7000) }), doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    const size = l => l.rel.includes('apple') ? 180 : /svg/.test(l.type + l.getAttribute('href')) ? 170 : parseInt(l.getAttribute('sizes')) || 16;
    return [...doc.querySelectorAll('link[rel~="icon" i][href], link[rel="apple-touch-icon" i][href]')].sort((a, b) => size(b) - size(a)).slice(0, 4).map(l => new URL(l.getAttribute('href'), r.url).href).filter(u => /^(https?|data):/.test(u));
  } catch { return []; }
}
// Backup only: Google's icon service, told the site's name and nothing else. Its "don't know" globe is
// always 16 pixels, so anything that small is ignored. Private addresses are never sent.
const isPrivate = host => !host.includes('.') || /^[\d.]+$|:|\.(local|localhost|internal|lan|home|test|arpa)$/i.test(host);
export const fromGoogle = icon => !!icon?.startsWith('https://www.google.com/s2/favicons');
async function googleIcon(url) {
  const host = new URL(url).hostname;
  return settings.googleIcons && !isPrivate(host) ? probe('https://www.google.com/s2/favicons?sz=128&domain=' + encodeURIComponent(host), 17) : null;
}
// Asks the site itself first. `wanted` lets a caller stop before the backup if the address has changed.
export async function findIcon(url, wanted = () => true) {
  const { origin } = new URL(url), tries = [...await declared(url), origin + '/apple-touch-icon.png', origin + '/favicon.ico', origin + '/favicon.svg', origin + '/favicon.png'];
  return (await Promise.all(tries.map(t => probe(t)))).find(Boolean) || (wanted() ? await googleIcon(url) : null);
}
const patch = (id, p) => saveSettings({ webapps: settings.webapps.map(w => w.id === id ? { ...w, ...p } : w) });
export async function refreshIcon(id) {
  const w = settings.webapps.find(w => w.id === id); if (!w) return null;
  const icon = await findIcon(w.url), now = settings.webapps.find(x => x.id === id);
  if (now?.url === w.url && !now.ownIcon) patch(id, { icon, looked: 2 });
  return icon;
}
export const siteName = url => new URL(url).hostname.replace(/^www\./, '').split('.')[0].replace(/^./, c => c.toUpperCase());
export function addSite({ url, name, color, icon, ownIcon, desk = true, dock = true }) {
  const id = 'web-' + uid();
  saveSettings({ webapps: [...settings.webapps, { id, url, name: name || siteName(url), color: color || COLORS[settings.webapps.length % COLORS.length], ...(ownIcon ? { icon, ownIcon } : icon ? { icon } : {}) }],
    ...(desk ? { deskApps: [...settings.deskApps, id] } : {}), ...(dock ? { pins: [...settings.pins, id] } : {}) });
  if (!icon) refreshIcon(id);
  return id;
}
export function editSite(id, { url, name, color, icon, ownIcon }) {
  const old = settings.webapps.find(w => w.id === id), same = old.url === url && !!old.ownIcon === !!ownIcon;
  patch(id, { url, name: name || siteName(url), color, ownIcon: !!ownIcon, icon: icon || (same ? old.icon : null) });
  if (!ownIcon && !icon && !(same && old.icon)) refreshIcon(id);
}
export function removeSite(id) {
  saveSettings({ webapps: settings.webapps.filter(w => w.id !== id), pins: settings.pins.filter(p => p !== id), deskApps: settings.deskApps.filter(p => p !== id) });
}
// Sites still showing a letter get one more look, once, after an update or when the backup is turned on.
export async function fillIcons(again) { for (const w of settings.webapps) if (!w.icon && !w.ownIcon && (again || w.looked !== 2)) await refreshIcon(w.id); }
