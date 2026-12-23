// Chrome features that need a yes first, plus alarms.
import { h, btn, empty, toast } from './ui.js';
const real = !!globalThis.chrome?.runtime?.id;
export const has = perms => real ? chrome.permissions.contains(perms) : Promise.resolve(false);
export async function gate(ctx, permission, ic, title, why, run) {
  if (await has({ permissions: [].concat(permission) })) return run();
  ctx.root.replaceChildren(empty(ic, title, why, btn('Allow access', async () => {
    try { if (await chrome.permissions.request({ permissions: [].concat(permission) })) { ctx.root.replaceChildren(); run(); } else toast('Access was not given, so nothing changed.'); } catch (e) { toast(e.message); }
  }, { kind: 'primary' })));
}
// Ask before scheduling so a reminder can appear when Rockpool is closed.
export const askNotify = async () => { try { return real && await chrome.permissions.request({ permissions: ['notifications'] }); } catch { return false; } };
export async function ring(name, info) {
  if (!real) return;
  await chrome.storage.local.set({ ['ring:' + name]: info });
  let when = info.when;
  if (info.daily) { const [a, b] = info.daily.split(':').map(Number), d = new Date(); d.setHours(a, b, 0, 0); if (d <= Date.now()) d.setDate(d.getDate() + 1); when = +d; }
  await chrome.alarms.create(name, { when });
}
export async function unring(name) { if (real) { await chrome.alarms.clear(name); await chrome.storage.local.remove('ring:' + name); } }
export async function setEmbed(on) {
  if (on && !(await chrome.permissions.request({ origins: ['<all_urls>'] }))) return false;
  // Only pages framed by Rockpool itself are affected. Normal tabs keep every protection.
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [1], addRules: on ? [{ id: 1, priority: 1, action: { type: 'modifyHeaders', responseHeaders: ['x-frame-options', 'content-security-policy', 'cross-origin-resource-policy'].map(header => ({ header, operation: 'remove' })) }, condition: { initiatorDomains: [chrome.runtime.id], resourceTypes: ['sub_frame'] } }] : [] });
  if (!on) await chrome.permissions.remove({ origins: ['<all_urls>'] });
  return true;
}
export const popup = url => real ? chrome.windows.create({ url, type: 'popup', width: 1100, height: 760 }) : rpDemo.leave();
export const newTab = url => real ? chrome.tabs.create({ url }) : rpDemo.leave();
