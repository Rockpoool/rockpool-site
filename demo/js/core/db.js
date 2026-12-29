// IndexedDB: one store for app data ("kv"), one for the file system ("nodes").
const chan = new BroadcastChannel('rockpool-plus:' + RP.uid);
const me = Math.random().toString(36).slice(2);
export const bus = new EventTarget();
export const emit = (type, detail) => bus.dispatchEvent(new CustomEvent(type, { detail }));
export const broadcast = (type, detail) => { emit(type, detail); chan.postMessage({ me, type, detail }); };
chan.onmessage = e => { if (e.data.me !== me) emit(e.data.type, { ...e.data.detail, remote: true }); };

let opening;
export function open() {
  return opening ||= new Promise((ok, no) => {
    const r = indexedDB.open(RP.db(RP.uid), 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('kv');
      r.result.createObjectStore('nodes', { keyPath: 'id' }).createIndex('parent', 'parent');
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
export async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((ok, no) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => ok(req?.result);
    t.onerror = t.onabort = () => no(t.error);
  });
}
export const get = async (k, def) => (await tx('kv', 'readonly', s => s.get(k))) ?? def;
export const set = async (k, v) => { await tx('kv', 'readwrite', s => s.put(v, k)); broadcast('kv', { key: k }); };
export const del = k => tx('kv', 'readwrite', s => s.delete(k));
export const keys = () => tx('kv', 'readonly', s => s.getAllKeys());

// Settings live in localStorage because they are needed before first paint.
const defaults = { theme: 'auto', accent: '#d4355b', dock: 'left', wall: 'tide', wallColor: '#1d4a52', wallId: null, motion: true, clock24: true, bigClock: true, showDate: true, autohide: false,
  restore: true, pins: ['files', 'browser', 'tabs', 'writer', 'notes', 'tasks', 'calendar', 'paint', 'music', 'shelf', 'settings'],
  hidden: [], webapps: [], deskApps: [], deskPos: {}, embed: false, googleIcons: true, pack: 'tide', corners: 'soft', font: 'onest', glass: false, sounds: false, quiet: false, night: 'off', nightLevel: .45, lockAfter: 0, sleepAfter: 10, slideshow: 0, deskNames: ['', '', '', ''], kit: 'all', name: '', city: null, units: 'c' };
let saved = {};
try { saved = JSON.parse(RP.store.getItem('settings')) || {}; } catch {}
export const settings = { ...defaults, ...saved };
export function saveSettings(patch) {
  Object.assign(settings, patch);
  RP.store.setItem('settings', JSON.stringify(settings));
  emit('settings', patch);
}
addEventListener('storage', e => {
  if (e.key === RP.pre + 'settings' && e.newValue) { Object.assign(settings, JSON.parse(e.newValue)); emit('settings', {}); }
});
