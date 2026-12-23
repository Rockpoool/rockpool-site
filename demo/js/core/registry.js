import { settings, saveSettings } from './db.js';
// id, name, glyph, colour, category, [w,h], description, extra
const C = { coral: '#d9405f', kelp: '#1f7a63', deep: '#1b5f7d', urchin: '#6a4c9c', sand: '#b5791f', moss: '#5c7a23', slate: '#46626b', rust: '#b4532a' };
const A = (id, name, icon, color, cat, size, desc, o = {}) => ({ id, name, icon, color: C[color], cat, w: size[0], h: size[1], desc, load: () => import(`../apps/${o.file || id}.js`), ...o });
export const APPS = [
  A('files', 'Files', 'folder-open', 'deep', 'System', [820, 540], 'Folders, uploads, search and trash', { core: 1, multi: 1 }),
  A('settings', 'Settings', 'sliders-horizontal', 'slate', 'System', [760, 560], 'Look, dock, permissions and backups', { core: 1 }),
  A('shelf', 'Shelf', 'layout-grid', 'coral', 'System', [820, 580], 'Add, remove and make your own apps', { core: 1 }),
  A('activity', 'Activity', 'activity', 'kelp', 'System', [640, 500], 'Open windows, processor, memory and storage'),
  A('terminal', 'Terminal', 'square-terminal', 'slate', 'System', [680, 440], 'Type commands to move files and open apps', { multi: 1 }),
  A('guide', 'Guide', 'life-buoy', 'coral', 'System', [620, 560], 'Shortcuts and how things work', { core: 1 }),
  A('browser', 'Browser', 'compass', 'deep', 'Web', [1000, 660], 'Tabs and pages inside a window', { multi: 1 }),
  A('tabs', 'Tabs', 'panels-top-left', 'urchin', 'Web', [700, 560], 'Find, close and tidy every open Chrome tab'),
  A('bookmarks', 'Bookmarks', 'bookmark', 'coral', 'Web', [720, 560], 'Your Chrome bookmarks, searchable'),
  A('history', 'History', 'history', 'sand', 'Web', [720, 560], 'Where you have been, by day'),
  A('downloads', 'Downloads', 'download', 'kelp', 'Web', [680, 520], 'Everything Chrome has downloaded'),
  A('weather', 'Weather', 'cloud-sun', 'deep', 'Web', [520, 580], 'Seven-day forecast for any town'),
  A('maps', 'Maps', 'map', 'moss', 'Web', [860, 600], 'Search OpenStreetMap'),
  A('writer', 'Writer', 'pen-line', 'deep', 'Work', [820, 640], 'Documents with headings, lists and images', { multi: 1 }),
  A('notes', 'Notes', 'sticky-note', 'sand', 'Work', [720, 500], 'Quick notes you can stick to the desktop'),
  A('tasks', 'Tasks', 'square-kanban', 'coral', 'Work', [860, 560], 'Boards with cards you drag between columns'),
  A('calendar', 'Calendar', 'calendar-days', 'urchin', 'Work', [860, 620], 'Month view with reminders'),
  A('sheet', 'Sheet', 'table', 'kelp', 'Work', [900, 580], 'Spreadsheet with formulas and CSV', { multi: 1 }),
  A('code', 'Code', 'code-xml', 'slate', 'Work', [920, 600], 'Edit any text file and run HTML live', { multi: 1 }),
  A('focus', 'Focus', 'hourglass', 'kelp', 'Work', [440, 560], 'Work sessions with generated sea sounds'),
  A('clock', 'Clock', 'alarm-clock', 'rust', 'Tools', [560, 540], 'World clock, alarms, timer and stopwatch'),
  A('calculator', 'Calculator', 'calculator', 'rust', 'Tools', [360, 560], 'Type whole sums, keep a history'),
  A('converter', 'Converter', 'arrow-left-right', 'moss', 'Tools', [480, 460], 'Length, weight, data, cooking and more'),
  A('passwords', 'Password Maker', 'key-round', 'slate', 'Tools', [480, 500], 'Strong passwords and passphrases, never stored'),
  A('snippets', 'Snippets', 'clipboard-list', 'sand', 'Tools', [680, 480], 'Text you paste often, one click to copy'),
  A('toolbox', 'Text Toolbox', 'wrench', 'moss', 'Tools', [780, 560], 'Count, clean, format, encode and compare text'),
  A('qr', 'QR Maker', 'qr-code', 'slate', 'Tools', [560, 520], 'QR codes for links, text and Wi-Fi'),
  A('resizer', 'Image Resizer', 'scaling', 'kelp', 'Tools', [720, 540], 'Resize and convert images in bulk'),
  A('paint', 'Paint', 'brush', 'coral', 'Create', [980, 660], 'Layers, brushes, shapes and fill', { multi: 1 }),
  A('pixel', 'Pixel', 'grid-3x3', 'urchin', 'Create', [860, 640], 'Pixel art with animation frames'),
  A('photos', 'Photos', 'image', 'sand', 'Create', [840, 600], 'View, crop, rotate and filter', { multi: 1 }),
  A('music', 'Music', 'disc-3', 'urchin', 'Create', [660, 520], 'Plays the audio in your files'),
  A('beats', 'Beats', 'drum', 'rust', 'Create', [820, 480], 'Sixteen-step drum and bass machine'),
  A('piano', 'Piano', 'piano', 'slate', 'Create', [820, 380], 'Play and record with your keyboard'),
  A('capture', 'Capture', 'video', 'coral', 'Create', [680, 560], 'Record screen, camera or voice'),
  A('palette', 'Palette', 'palette', 'urchin', 'Create', [640, 540], 'Pick colours, build schemes, check contrast'),
  A('solitaire', 'Solitaire', 'spade', 'kelp', 'Play', [800, 620], 'Klondike, with undo'),
  A('chess', 'Chess', 'crown', 'slate', 'Play', [720, 580], 'Against the computer or a friend'),
  A('sudoku', 'Sudoku', 'hash', 'deep', 'Play', [640, 560], 'Fresh puzzles at three levels'),
  A('urchins', 'Urchins', 'sparkles', 'urchin', 'Play', [600, 600], 'Clear the sand without stepping on a spine'),
  A('eel', 'Eel', 'worm', 'moss', 'Play', [600, 580], 'Eat, grow, and mind the drifting rocks'),
  A('reversi', 'Reversi', 'circle-dot', 'rust', 'Play', [620, 540], 'Flip the board against the computer'),
  A('pdf', 'PDF Viewer', 'file-text', 'coral', 'System', [820, 640], 'Reads PDF files', { hiddenApp: 1, multi: 1 })
].filter(a => rpDemo.apps.includes(a.id));
export const CATS = ['System', 'Web', 'Work', 'Tools', 'Create', 'Play'];
const asApp = w => ({ id: w.id, name: w.name, icon: 'globe', letter: w.name.trim()[0]?.toUpperCase(), color: w.color, cat: 'My sites', w: 1000, h: 660, desc: new URL(w.url).hostname, web: w, img: w.icon, load: () => import('../apps/webapp.js') });
export const find = id => APPS.find(a => a.id === id) || (w => w && asApp(w))(settings.webapps.find(w => w.id === id));
export const installed = () => [...APPS.filter(a => !a.hiddenApp && !settings.hidden.includes(a.id)), ...settings.webapps.map(asApp)];
export const COLORS = Object.values(C);
export const onDesk = id => settings.deskApps.includes(id);
export function setOnDesk(id, on) { saveSettings({ deskApps: on ? [...settings.deskApps.filter(p => p !== id), id] : settings.deskApps.filter(p => p !== id) }); }
export function setPinned(id, on) { saveSettings({ pins: on ? [...settings.pins.filter(p => p !== id), id] : settings.pins.filter(p => p !== id) }); }
