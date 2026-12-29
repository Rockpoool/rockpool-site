import { settings, saveSettings, bus } from './db.js';
import { picture, upgrade, walls } from './walls.js';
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

// Behind the sign-in screen the time sits higher and smaller, clear of the picture and PIN box.
const gated = () => document.documentElement.dataset.state === 'login', clockSize = () => gated() ? Math.min(W * .15, H * .24) : Math.min(W * .235, H * .42);
// The time is drawn once a minute onto its own sheet, then stamped onto the scene every frame.
function writeTime(cs, color) {
  const text = new Date().toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: !settings.clock24 }).replace(/\s?[ap]m/i, ''), key = [text, W, H, color, cs].join();
  if (stamp === key) return;
  stamp = key; off.width = W * D; off.height = cs * 1.3 * D; og.setTransform(D, 0, 0, D, 0, 0); og.font = `800 ${cs}px Bricolage, sans-serif`; og.textAlign = 'center'; og.fillStyle = color; og.fillText(text, W / 2, cs);
}
// Every scene but Tide: called part-way through, so nearer things pass in front of the time.
function clock(foot, color = '#fff', alpha = .93) {
  ink = color; if (!settings.bigClock) { dateAt = H * .32; return; }
  const cs = clockSize(); if (gated()) foot = H * .4; writeTime(cs, color); g.save(); g.globalAlpha = alpha; g.drawImage(off, 0, foot - cs, W, cs * 1.3); g.restore(); dateAt = foot - cs * .78;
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
  const cs = clockSize(), cy = gated() ? H * .4 : level + cs * .16;
  dateAt = settings.bigClock ? cy - cs * .78 : level - 40;
  if (settings.bigClock) {
    writeTime(cs, '#fff');
    g.save(); g.beginPath(); g.rect(0, 0, W, level + 12); g.clip(); g.globalAlpha = .93; g.drawImage(off, 0, cy - cs, W, cs * 1.3); g.restore();
  }
  for (let l = 0; l < 3; l++) { g.globalAlpha = l ? .55 : 1; g.fillStyle = vgrad(level, H, near, deep); curve(level + l * (H - level) * .2, t, l); g.fill(); }
  g.globalAlpha = 1;
  if (settings.bigClock && !gated()) { // the submerged part, bent by the water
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
// ---------- More scenes ----------
const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }; // the same scatter every time
const blob = (x, y, rx, ry, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
function swimmer(x, y, s, dir, c, t) { g.save(); g.translate(x, y); g.scale(dir * s, s); g.fillStyle = c; g.beginPath(); g.moveTo(-15, 0); g.quadraticCurveTo(-28, -11 + Math.sin(t * .012) * 3, -30, -10); g.quadraticCurveTo(-24, 0, -30, 10); g.quadraticCurveTo(-28, 11, -15, 0); g.fill(); blob(0, 0, 18, 9); g.fillStyle = 'rgba(255,255,255,.3)'; blob(3, -3, 10, 3); g.fillStyle = '#fff'; blob(11, -2, 2.6, 2.6); g.fillStyle = '#0c2b35'; blob(11.6, -2, 1.3, 1.3); g.restore(); }
function reef(t) {
  g.fillStyle = vgrad(0, H, '#4fc0c9', '#0c4a68'); g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 5; i++) { const x = W * (.1 + i * .22) + Math.sin(t * .00018 + i) * 50; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 70, 0); g.lineTo(x - 90, H); g.lineTo(x - 260, H); g.fill(); }
  for (let i = 0; i < 9; i++) { const d = i % 2 ? 1 : -1, sp = .014 + rnd(i) * .02, x = ((rnd(i + 9) * W + t * sp) % (W + 160)) - 80; swimmer(d > 0 ? x : W - x, H * (.12 + rnd(i + 3) * .5) + Math.sin(t * .001 + i) * 12, .7 + rnd(i + 5) * .5, d, ['#ffb14e', '#ff7d6b', '#ffe08a', '#c4a2f2'][i % 4], t + i * 400); }
  clock(H * .6);
  for (let i = 0; i < 4; i++) { const x = (rnd(i + 40) * W + t * .03) % (W + 200) - 100; swimmer(x, H * (.3 + rnd(i + 21) * .36), 1.3, 1, ['#ff7d6b', '#ffd166'][i % 2], t + i * 300); }
  for (let l = 0; l < 2; l++) { g.fillStyle = ['#0f5a72', '#0a3a52'][l]; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, H * (.84 + l * .07) + Math.sin(x * .006 + l * 3) * 22); g.lineTo(W + 20, H); g.fill();
    for (let i = 0; i < 11; i++) { const x = rnd(i + l * 30) * W, y = H * (.87 + l * .07), c = ['#e8637a', '#f0a03e', '#a878d8', '#3fb79a'][(i + l) % 4]; g.strokeStyle = g.fillStyle = c; g.lineCap = 'round'; if (i % 3) { g.lineWidth = 7 + l * 2; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x, y + 20); g.quadraticCurveTo(x + k * 7, y - 20, x + k * 15 + Math.sin(t * .001 + i + k) * 4, y - 38 - rnd(i + k + 8) * 26); g.stroke(); } } else { blob(x, y, 36, 26); g.fillStyle = 'rgba(255,255,255,.22)'; for (let k = 0; k < 7; k++) blob(x - 22 + k * 7.5, y - 8 + (k % 3) * 6, 2.4, 2.4); } } }
}
function snow(t) {
  g.fillStyle = vgrad(0, H, '#31466f', '#d7b9c9'); g.fillRect(0, 0, W, H); g.fillStyle = '#fdf3e2'; blob(W * .78, H * .2, 34, 34);
  const hill = (y, a, f, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, H * y + Math.sin(x * f + y * 9) * a + Math.sin(x * f * 2.7) * a * .3); g.lineTo(W + 20, H); g.fill(); };
  hill(.56, 46, .003, '#8d93bb'); clock(H * .62); hill(.68, 34, .004, '#c3cbe2');
  for (let i = 0; i < 26; i++) { const x = rnd(i) * W, y = H * (.72 + rnd(i + 50) * .16), s = .7 + rnd(i + 80) * 1.1; g.fillStyle = '#33476a'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x, y - (92 - k * 20) * s); g.lineTo(x + (13 + k * 8) * s, y - (52 - k * 22) * s); g.lineTo(x - (13 + k * 8) * s, y - (52 - k * 22) * s); g.fill(); } g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.moveTo(x, y - 92 * s); g.lineTo(x + 7 * s, y - 70 * s); g.lineTo(x - 7 * s, y - 70 * s); g.fill(); }
  hill(.88, 16, .005, '#f3f6fb'); g.fillStyle = '#fff'; for (let i = 0; i < 130; i++) { const sp = .02 + rnd(i) * .04; g.globalAlpha = .5 + rnd(i + 7) * .5; blob((rnd(i + 200) * W + Math.sin(t * .0006 + i) * 30 + W) % W, (rnd(i + 400) * H + t * sp) % H, 1.3 + rnd(i) * 2, 1.3 + rnd(i) * 2); } g.globalAlpha = 1;
}
function rain(t) {
  g.fillStyle = vgrad(0, H, '#4c626d', '#8ba0a3'); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) { g.fillStyle = ['rgba(255,196,120,.26)', 'rgba(150,220,215,.2)', 'rgba(255,140,130,.18)'][i % 3]; const r = 26 + rnd(i) * 56; blob(rnd(i + 11) * W, H * (.35 + rnd(i + 22) * .6), r, r); }
  clock(H * .6);
  for (let i = 0; i < 70; i++) { const life = 9000 + rnd(i) * 14000, p = ((t + rnd(i + 5) * life) % life) / life, x = rnd(i + 60 + Math.floor((t + rnd(i + 5) * life) / life)) * W, r = 2.5 + rnd(i + 90) * 5, y = (p < .5 ? rnd(i + 30) * .5 : rnd(i + 30) * .5 + (p - .5) * 1.6) * H; if (p > .5) { g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = r; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, rnd(i + 30) * .5 * H); g.lineTo(x, y); g.stroke(); } g.fillStyle = 'rgba(230,242,243,.42)'; blob(x, y, r, r * 1.25); g.fillStyle = 'rgba(255,255,255,.85)'; blob(x - r * .3, y - r * .4, r * .25, r * .25); }
}
function meadow(t) {
  g.fillStyle = vgrad(0, H, '#8fcdf0', '#eef5d8'); g.fillRect(0, 0, W, H); g.fillStyle = '#fffbe8'; blob(W * .2, H * .2, 46, 46);
  g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 4; i++) { const x = (rnd(i) * W + t * .008) % (W + 300) - 150, y = H * (.1 + rnd(i + 4) * .2); blob(x, y, 62, 17); blob(x - 24, y - 12, 26, 19); blob(x + 16, y - 16, 32, 24); }
  ['#a9d08a', '#83bd68', '#5f9f4b'].forEach((c, l) => { if (l === 1) clock(H * .63, '#24512c', 1); g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, H * (.56 + l * .14) + Math.sin(x * .003 + l * 2) * 34); g.lineTo(W + 20, H); g.fill(); });
  for (let i = 0; i < 60; i++) { const x = rnd(i) * W, y = H * (.86 + rnd(i + 70) * .14), k = 20 + rnd(i + 9) * 26, s = Math.sin(t * .0011 + x * .01) * 6; g.strokeStyle = '#3d7a34'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - k * .6, x + s, y - k); g.stroke(); g.fillStyle = ['#fff', '#f6c945', '#ee6a7c', '#a88be0'][i % 4]; for (let p = 0; p < 5; p++) blob(x + s + Math.cos(p * 1.257) * 4, y - k + Math.sin(p * 1.257) * 4, 3, 3); g.fillStyle = '#e09a2c'; blob(x + s, y - k, 2.4, 2.4); }
}
function space(t) {
  g.fillStyle = vgrad(0, H, '#120f2e', '#3b2357'); g.fillRect(0, 0, W, H); for (let k = 0; k < 3; k++) for (const [x, y, r] of stars) { g.globalAlpha = .4 + .5 * Math.abs(Math.sin(t * .0005 + x * 70 + k)); g.fillStyle = k ? '#fff' : '#ffd9b8'; blob((x + k * .31) % 1 * W, (y * 1.05 + k * .37) % 1 * H, r * .8, r * .8); } g.globalAlpha = 1;
  const px = W * .8, py = H * .27, R = Math.min(W, H) * .15; g.save(); g.translate(px, py); g.rotate(-.35); g.strokeStyle = 'rgba(247,206,160,.75)'; g.lineWidth = R * .13; g.beginPath(); g.ellipse(0, 0, R * 1.75, R * .4, 0, Math.PI, 7); g.stroke(); g.fillStyle = '#e08a5b'; blob(0, 0, R, R); g.save(); g.beginPath(); g.arc(0, 0, R, 0, 7); g.clip(); g.fillStyle = '#f0ad78'; g.fillRect(-R, -R * .45, R * 2, R * .22); g.fillStyle = '#c96f49'; g.fillRect(-R, R * .15, R * 2, R * .28); g.fillStyle = 'rgba(20,8,40,.3)'; blob(R * .55, R * .3, R * 1.1, R * 1.2); g.restore(); g.beginPath(); g.ellipse(0, 0, R * 1.75, R * .4, 0, 0, Math.PI); g.stroke(); g.restore();
  g.fillStyle = '#7fc8b2'; blob(W * .16, H * .22, R * .3, R * .3); g.fillStyle = 'rgba(18,10,46,.4)'; blob(W * .16 + R * .1, H * .22 + R * .06, R * .26, R * .28);
  const c = (t % 9000) / 9000; if (c < .12) { g.strokeStyle = `rgba(255,255,255,${1 - c / .12})`; g.lineWidth = 2; const x = W * (.3 + c * 3), y = H * (.08 + c * 1.6); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 70, y - 38); g.stroke(); }
  clock(H * .64); g.fillStyle = '#1a1238'; g.beginPath(); g.ellipse(W * .5, H * 1.5, W * .9, H * .62, 0, 0, 7); g.fill(); g.fillStyle = '#251a4b'; for (let i = 0; i < 14; i++) blob(rnd(i) * W, H * (.95 + rnd(i + 3) * .05), 18 + rnd(i) * 40, 5 + rnd(i) * 6);
}
function city(t) {
  const hr = new Date().getHours(), lit = hr >= 17 || hr < 7; g.fillStyle = lit ? vgrad(0, H, '#1c1f4a', '#e0766d') : vgrad(0, H, '#8cc4e6', '#fbe5c8'); g.fillRect(0, 0, W, H); g.fillStyle = lit ? '#f7e9d0' : '#fff7dc'; blob(W * .24, H * .24, 36, 36);
  for (let l = 0; l < 3; l++) { if (l === 1) clock(H * .56, lit ? '#fff' : '#213a5e'); const c = lit ? ['#5b4676', '#382f5c', '#1b1a3c'][l] : ['#b8cbdc', '#7f9bb6', '#486682'][l]; let x = -20, i = l * 40; while (x < W) { const w = 46 + rnd(i) * 66, b = H * (.18 + rnd(i + 7) * .24) * (1.05 - l * .14), y = H - b - (2 - l) * H * .1; g.fillStyle = c; g.fillRect(x, y, w, H); if (rnd(i + 2) > .7) g.fillRect(x + w / 2 - 2, y - 26, 4, 26); for (let wy = y + 12; wy < H - 8; wy += 17) for (let wx = x + 8, k = 0; wx < x + w - 12; wx += 15, k++) { const on = rnd(i * 31 + wy * .7 + k * 3) > .55; if (lit ? on : l === 2 && on) { g.fillStyle = lit ? `rgba(255,214,130,${.35 + l * .25})` : 'rgba(255,255,255,.35)'; g.fillRect(wx, wy, 6, 8); g.fillStyle = c; } } x += w + 5; i++; } }
  const p = (t * .02) % (W + 200) - 100; g.fillStyle = lit ? '#ffb3a7' : '#e5644f'; blob(p, H * .14 + Math.sin(t * .0006) * 10, 32, 14); g.fillRect(p - 10, H * .14 + 14 + Math.sin(t * .0006) * 10, 20, 6);
}
export const SCENES = { tide, kelp, dunes, night, reef, snow, rain, meadow, space, city };
export const SCENE_NAMES = { tide: 'Tide', kelp: 'Kelp', dunes: 'Dunes', night: 'Night', reef: 'Reef', snow: 'Snow', rain: 'Rain', meadow: 'Meadow', space: 'Space', city: 'City' };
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
new MutationObserver(() => { last = 0; }).observe(document.documentElement, { attributeFilter: ['data-state'] });
let turn = 0, shown = null;
async function reload() {
  const my = ++turn, id = settings.wall === 'photo' ? settings.wallId : null;
  if (id !== shown) { const p = id ? await picture(id) : null; if (my !== turn) return; photo = p; shown = p ? id : null; } // a link that failed is tried again next time
  last = 0; stamp = ''; paint(settings.motion ? performance.now() : 9000);
}
// Slideshow: steps through your own pictures.
setInterval(async () => { const m = settings.slideshow; if (!m || document.hidden || settings.wall !== 'photo') return; const at = +RP.store.getItem('slide') || 0; if (Date.now() - at < m * 6e4) return; RP.store.setItem('slide', Date.now()); const l = await walls(); if (l.length > 1) saveSettings({ wallId: l[(l.findIndex(w => w.id === settings.wallId) + 1) % l.length].id }); }, 10000);
export function start() { addEventListener('resize', size); bus.addEventListener('settings', reload); size(); upgrade().catch(console.error).then(reload); document.fonts.load('800 80px Bricolage').then(() => { stamp = ''; last = 0; }); raf = requestAnimationFrame(loop); }
export function thumb(name, c) { const keep = [W, H, D]; const a = c.getContext('2d'); [W, H] = [innerWidth, innerHeight]; g.save(); ink = '#fff'; SCENES[name](9000); a.drawImage(cv, 0, 0, c.width, c.height); g.restore(); [W, H, D] = keep; last = 0; paint(performance.now()); }
