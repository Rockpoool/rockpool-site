import { settings, bus } from './db.js';
import { picture, upgrade } from './walls.js';
// The signature: the water is a clock. The sky follows your real time of day, the sun and
// moon cross with the hours, and the tide comes in and out twice a day around the time itself.
const cv = document.getElementById('wall'), g = cv.getContext('2d');
let W, H, D, raf, last = 0, photo = null;
const SKY = [ // hour, top, horizon, water near, water deep
  [0, '#0b1c33', '#1d3d57', '#17465a', '#071a27'], [5, '#1c2f55', '#6b5f86', '#2a5a70', '#0c2736'], [6.8, '#5a7fae', '#f3b98d', '#5d9aa2', '#17485a'],
  [9, '#79b7d6', '#d9ecdf', '#53aca9', '#17606c'], [13, '#5cabd4', '#cfeae6', '#3fa5a5', '#125a68'], [17, '#7fb0cf', '#f6d9a8', '#4b9d9f', '#165061'],
  [19, '#5b5a93', '#f08d73', '#5d7c93', '#173b52'], [21, '#1f2c56', '#6b5480', '#2b5670', '#0b2637'], [24, '#0b1c33', '#1d3d57', '#17465a', '#071a27']];
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export function skyAt(hr) { let i = 0; while (SKY[i + 1][0] < hr) i++; const a = SKY[i], b = SKY[i + 1], t = (hr - a[0]) / (b[0] - a[0]); return [1, 2, 3, 4].map(k => mix(a[k], b[k], t)); }
const stars = Array.from({ length: 90 }, (_, i) => [((i * 73.13) % 97) / 97, ((i * 41.7) % 61) / 61, .5 + (i % 3) * .5]);
const off = document.createElement('canvas'), og = off.getContext('2d');
let stamp = '', dateAt = null, ink = '#fff';

function size() { D = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight; cv.width = W * D; cv.height = H * D; stamp = ''; paint(performance.now()); }
const wave = (x, t, l) => Math.sin(x * .0042 * (1 + l * .3) + t * .00042 * (1 + l * .25) + l * 1.9) * (9 - l) + Math.sin(x * .011 + t * .0007 + l) * 3.2;
function curve(y, t, l) { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 24; x += 24) g.lineTo(x, y + wave(x, t, l)); g.lineTo(W + 24, H); g.closePath(); }
function vgrad(y0, y1, a, b) { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; }

const clockSize = () => Math.min(W * .235, H * .42);
// The time is drawn once a minute onto its own sheet, then stamped onto the scene every frame.
function writeTime(cs, color) {
  const text = new Date().toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: !settings.clock24 }).replace(/\s?[ap]m/i, ''), key = [text, W, H, color].join();
  if (stamp === key) return;
  stamp = key; off.width = W * D; off.height = cs * 1.3 * D; og.setTransform(D, 0, 0, D, 0, 0); og.font = `800 ${cs}px Bricolage, sans-serif`; og.textAlign = 'center'; og.fillStyle = color; og.fillText(text, W / 2, cs);
}
// Every scene but Tide: called part-way through, so nearer things pass in front of the time.
function clock(foot, color = '#fff', alpha = .93) {
  ink = color; if (!settings.bigClock) { dateAt = H * .32; return; }
  const cs = clockSize(); writeTime(cs, color); g.save(); g.globalAlpha = alpha; g.drawImage(off, 0, foot - cs, W, cs * 1.3); g.restore(); dateAt = foot - cs * .78;
}

function tide(t) {
  const now = new Date(), hr = now.getHours() + now.getMinutes() / 60, [top, hor, near, deep] = skyAt(hr);
  const level = H * (.6 - .06 * Math.sin(hr / 24 * Math.PI * 4 - 1));
  g.fillStyle = vgrad(0, level, top, hor); g.fillRect(0, 0, W, level + 20);
  const night = hr < 5.5 ? 1 : hr < 7 ? (7 - hr) / 1.5 : hr > 21 ? 1 : hr > 19 ? (hr - 19) / 2 : 0;
  if (night) for (const [x, y, r] of stars) { g.globalAlpha = night * (.4 + .3 * Math.sin(t * .0008 + x * 90)); g.fillStyle = '#eef6f3'; g.beginPath(); g.arc(x * W, y * level * .85, r, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  const sunUp = hr > 6 && hr < 20, p = sunUp ? (hr - 6) / 14 : ((hr + 4) % 24) / 10, sx = W * (.12 + .76 * p), sy = level - Math.sin(p * Math.PI) * level * .78 + 26, R = sunUp ? 38 : 26;
  const glow = g.createRadialGradient(sx, sy, R * .6, sx, sy, R * 5); glow.addColorStop(0, sunUp ? 'rgba(255,240,205,.5)' : 'rgba(215,232,240,.25)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow; g.fillRect(sx - R * 5, sy - R * 5, R * 10, R * 10); g.fillStyle = sunUp ? '#fff3d6' : '#e6eef0'; g.beginPath(); g.arc(sx, sy, R, 0, 7); g.fill();
  // The time, standing in the water
  const cs = clockSize(), cy = level + cs * .16;
  dateAt = settings.bigClock ? cy - cs * .78 : level - 40;
  if (settings.bigClock) {
    writeTime(cs, '#fff');
    g.save(); g.beginPath(); g.rect(0, 0, W, level + 12); g.clip(); g.globalAlpha = .93; g.drawImage(off, 0, cy - cs, W, cs * 1.3); g.restore();
  }
  for (let l = 0; l < 3; l++) { g.globalAlpha = l ? .55 : 1; g.fillStyle = vgrad(level, H, near, deep); curve(level + l * (H - level) * .2, t, l); g.fill(); }
  g.globalAlpha = 1;
  if (settings.bigClock) { // the submerged part, bent by the water
    g.save(); curve(level, t, 0); g.clip(); g.globalAlpha = .3;
    const y0 = level - 14 - (cy - cs), strip = 3, tall = cs * 1.3;
    for (let y = Math.max(0, y0); y < tall; y += strip) { const k = (y - y0) / cs, dx = Math.sin(y * .09 + t * .0016) * (2 + k * 16); g.drawImage(off, 0, y * D, W * D, strip * D, dx, cy - cs + y, W, strip + .4); }
    g.restore();
  }
  g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.4; g.beginPath(); for (let x = 0; x <= W; x += 12) g.lineTo(x, level + wave(x, t, 0)); g.stroke();
}
function kelp(t) {
  g.fillStyle = vgrad(0, H, '#2f9c94', '#062a33'); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) { g.save(); g.globalAlpha = .07; g.fillStyle = '#fff'; const x = W * (i / 5) + Math.sin(t * .0002 + i) * 40; g.beginPath(); g.moveTo(x, -10); g.lineTo(x + 50, -10); g.lineTo(x - 140, H); g.lineTo(x - 330, H); g.fill(); g.restore(); }
  for (let l = 0; l < 3; l++) { if (l === 2) clock(H * .6); for (let i = 0; i < 9; i++) {
    const x0 = ((i * 157 + l * 83) % 1000) / 1000 * W * 1.05, tall = H * (.55 + ((i * 37 + l * 19) % 40) / 100), s = 1 + l * .5; g.strokeStyle = g.fillStyle = ['#14625f', '#12504a', '#0d3a35'][l]; g.lineWidth = 3 * s; g.beginPath();
    const pt = y => x0 + Math.sin(y * .006 + t * .0006 + i) * (y / tall) * 46; g.moveTo(x0, H); for (let y = 0; y <= tall; y += 16) g.lineTo(pt(y), H - y); g.stroke();
    for (let y = 30; y < tall; y += 38) { const side = (y / 38 | 0) % 2 ? 1 : -1; g.save(); g.translate(pt(y), H - y); g.rotate(side * (.9 + Math.sin(t * .0008 + y) * .12)); g.beginPath(); g.ellipse(0, -20 * s, 5 * s, 22 * s, 0, 0, 7); g.fill(); g.restore(); }
  } }
  clock(H * .6, '#fff', .6); // again, fainter, so the front plants never hide the time
}
function dunes(t) {
  g.fillStyle = vgrad(0, H * .7, '#f0c9a0', '#f9e8cd'); g.fillRect(0, 0, W, H); g.fillStyle = '#fff6e3'; g.beginPath(); g.arc(W * .72, H * .28, 54, 0, 7); g.fill();
  ['#e4b98a', '#d79c70', '#bd7b5b', '#8c5650', '#573c48'].forEach((c, l) => { if (l === 2) clock(H * .63, '#7a4540', 1); g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, H * (.46 + l * .11) + Math.sin(x * .0022 * (1 + l * .35) + l * 2.4 + t * .00002 * (l + 1)) * 48 + Math.sin(x * .006 + l) * 12); g.lineTo(W + 20, H); g.fill(); });
}
function night(t) {
  g.fillStyle = vgrad(0, H, '#0a1230', '#27406b'); g.fillRect(0, 0, W, H);
  for (let b = 0; b < 3; b++) { const y = H * (.3 + b * .1); g.beginPath(); for (let x = 0; x <= W; x += 20) g.lineTo(x, y + Math.sin(x * .004 + t * .0002 + b) * 60); for (let x = W; x >= 0; x -= 20) g.lineTo(x, y - 190 + Math.sin(x * .003 + t * .00015 + b * 2) * 80); g.fillStyle = vgrad(y - 240, y + 60, 'rgba(110,220,190,0)', ['rgba(110,220,190,.22)', 'rgba(150,140,230,.2)', 'rgba(90,190,210,.16)'][b]); g.fill(); }
  for (let k = 0; k < 2; k++) for (const [x, y, r] of stars) { g.globalAlpha = .5 + .4 * Math.sin(t * .001 + x * 60 + k); g.fillStyle = '#fff'; g.beginPath(); g.arc((x + k * .37) % 1 * W, (y + k * .23) % 1 * H, r * .8, 0, 7); g.fill(); }
  g.globalAlpha = 1; clock(H * .62); g.fillStyle = '#070d1f'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 16; x += 16) g.lineTo(x, H * .88 + Math.sin(x * .005) * 26 + Math.sin(x * .021) * 7); g.lineTo(W + 16, H); g.fill();
}
export const SCENES = { tide, kelp, dunes, night };
// Sits just above the clock.
function drawDate(y) {
  const px = Math.max(20, Math.min(44, W * .026));
  g.save(); g.font = `650 ${px}px Bricolage, sans-serif`; g.textAlign = 'center'; g.fillStyle = ink; if (ink === '#fff') g.shadowColor = 'rgba(4,32,42,.55)'; g.shadowBlur = 14 * D; g.shadowOffsetY = D;
  g.fillText(new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), W / 2, y); g.restore();
}
function paint(t) {
  dateAt = null; ink = '#fff';
  g.setTransform(D, 0, 0, D, 0, 0);
  const own = settings.wall === 'photo' && photo; // your own pictures are left clear: no time, no date
  if (own) { const s = Math.max(W / photo.width, H / photo.height); g.imageSmoothingQuality = 'high'; g.drawImage(photo, (W - photo.width * s) / 2, (H - photo.height * s) / 2, photo.width * s, photo.height * s); }
  else if (settings.wall === 'color') { g.fillStyle = settings.wallColor; g.fillRect(0, 0, W, H); const [r, v, b] = hex(settings.wallColor); clock(H * .6, r * .3 + v * .59 + b * .11 > 165 ? '#12313a' : '#fff'); }
  else (SCENES[settings.wall] || tide)(t);
  if (settings.showDate && !own) drawDate(dateAt);
}
let covered = () => false; export const setCovered = f => covered = f;
const still = matchMedia('(prefers-reduced-motion: reduce)');
function loop(t) {
  raf = requestAnimationFrame(loop);
  const moving = settings.motion && !still.matches && SCENES[settings.wall];
  if (t - last < (moving ? 40 : 5000) || covered()) return;
  last = t; paint(moving ? t : 9000);
}
let turn = 0, shown = null;
async function reload() {
  const my = ++turn, id = settings.wall === 'photo' ? settings.wallId : null;
  if (id !== shown) { const p = id ? await picture(id) : null; if (my !== turn) return; photo = p; shown = p ? id : null; } // a link that failed is tried again next time
  last = 0; stamp = ''; paint(settings.motion ? performance.now() : 9000);
}
export function start() { addEventListener('resize', size); bus.addEventListener('settings', reload); size(); upgrade().catch(console.error).then(reload); document.fonts.load('800 80px Bricolage').then(() => { stamp = ''; last = 0; }); raf = requestAnimationFrame(loop); }
export function thumb(name, c) { const keep = [W, H, D]; const a = c.getContext('2d'); [W, H] = [innerWidth, innerHeight]; g.save(); ink = '#fff'; SCENES[name](9000); a.drawImage(cv, 0, 0, c.width, c.height); g.restore(); [W, H, D] = keep; last = 0; paint(performance.now()); }
