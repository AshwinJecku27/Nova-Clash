// ===================== GRAPHICS =====================
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const dist2 = (a, b, c, d) => (a - c) * (a - c) + (b - d) * (b - d);
function hexA(hex, a) {
  let h = hex.replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join('');
  const n = parseInt(h, 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}
function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(lerp(pa >> 16 & 255, pb >> 16 & 255, t)), g = Math.round(lerp(pa >> 8 & 255, pb >> 8 & 255, t)), bl = Math.round(lerp(pa & 255, pb & 255, t));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }
const glowCache = new Map();
function glow(color, r) {
  r = Math.max(4, Math.round(r / 4) * 4); const k = color + r;
  let c = glowCache.get(k); if (c) return c;
  c = mkCanvas(r * 2, r * 2); const g = c.getContext('2d');
  const gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, hexA(color, 1)); gr.addColorStop(0.18, hexA(color, 0.6)); gr.addColorStop(0.5, hexA(color, 0.16)); gr.addColorStop(1, hexA(color, 0));
  g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2); glowCache.set(k, c); return c;
}
function drawGlow(g, color, x, y, r, a = 1) { const s = glow(color, r); g.globalAlpha = a; g.drawImage(s, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }

// seeded rng
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- space backdrop ----------
const SPACE = { layers: null, w: 0, h: 0 };
function buildSpace(w, h) {
  SPACE.w = w; SPACE.h = h; const R = mulberry(77);
  const neb = mkCanvas(w, h), g = neb.getContext('2d');
  const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#05010f'); bg.addColorStop(0.5, '#0a0420'); bg.addColorStop(1, '#020812');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter';
  const cols = ['#5a1aa8', '#0a4ea8', '#a8155e', '#0a8a8a', '#3a1a8a'];
  for (let i = 0; i < 26; i++) {
    const x = R() * w, y = R() * h, r = (0.15 + R() * 0.35) * Math.max(w, h), c = cols[i % cols.length];
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, hexA(c, 0.16)); gr.addColorStop(0.5, hexA(c, 0.05)); gr.addColorStop(1, hexA(c, 0));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  // dust filaments
  for (let i = 0; i < 1400; i++) { const x = R() * w, y = R() * h; g.fillStyle = hexA(cols[i % 5], 0.05); g.beginPath(); g.arc(x, y, R() * 18 + 4, 0, TAU); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  const stars = [];
  for (let L = 0; L < 3; L++) {
    const c = mkCanvas(w, h), sg = c.getContext('2d'); const n = [520, 220, 70][L];
    for (let i = 0; i < n; i++) {
      const x = R() * w, y = R() * h, s = (L + 1) * (0.5 + R() * 0.7);
      const col = R() < 0.2 ? '#9fd8ff' : R() < 0.1 ? '#ffd0f0' : '#ffffff';
      sg.fillStyle = col; sg.globalAlpha = 0.4 + R() * 0.6; sg.beginPath(); sg.arc(x, y, s * 0.6, 0, TAU); sg.fill();
      if (L === 2 && R() < 0.5) { sg.globalAlpha = 0.5; sg.drawImage(glow(col, 10 * s), x - 10 * s, y - 10 * s, 20 * s, 20 * s); sg.fillRect(x - s * 5, y - 0.4, s * 10, 0.8); sg.fillRect(x - 0.4, y - s * 5, 0.8, s * 10); }
    }
    stars.push(c);
  }
  // distant planet
  const pl = mkCanvas(700, 700), pg = pl.getContext('2d');
  const pgr = pg.createRadialGradient(260, 260, 20, 350, 350, 300); pgr.addColorStop(0, '#5b3bd6'); pgr.addColorStop(0.6, '#24126b'); pgr.addColorStop(1, '#07031a');
  pg.fillStyle = pgr; pg.beginPath(); pg.arc(350, 350, 280, 0, TAU); pg.fill();
  pg.save(); pg.beginPath(); pg.arc(350, 350, 280, 0, TAU); pg.clip();
  for (let i = 0; i < 9; i++) { pg.fillStyle = hexA(i % 2 ? '#8a5cff' : '#2a1080', 0.18); pg.fillRect(0, 160 + i * 45 + Math.sin(i) * 10, 700, 18 + (i % 3) * 8); }
  pg.restore();
  pg.globalCompositeOperation = 'lighter'; pg.strokeStyle = hexA('#9b7bff', 0.7); pg.lineWidth = 5; pg.beginPath(); pg.arc(350, 350, 281, Math.PI * 0.9, Math.PI * 1.7); pg.stroke();
  pg.drawImage(glow('#7a4dff', 340), 10, 10, 680, 680);
  pg.globalCompositeOperation = 'source-over';
  pg.strokeStyle = hexA('#c9b8ff', 0.5); pg.lineWidth = 6; pg.beginPath(); pg.ellipse(350, 350, 340, 70, -0.35, Math.PI * 0.05, Math.PI * 0.95); pg.stroke();
  g.globalCompositeOperation = 'lighter'; g.drawImage(stars[0], 0, 0); g.globalCompositeOperation = 'source-over';
  SPACE.layers = { neb, stars, planet: pl };
}
function drawSpace(g, w, h, cx, cy, t) {
  if (!SPACE.layers || SPACE.w < w || SPACE.h < h) buildSpace(Math.max(w, 1280) * 1.25, Math.max(h, 800) * 1.25);
  const L = SPACE.layers, W = SPACE.w, H = SPACE.h;
  const tile = (img, px, py) => {
    const ox = ((px % W) + W) % W, oy = ((py % H) + H) % H;
    g.drawImage(img, -ox, -oy); g.drawImage(img, W - ox, -oy); g.drawImage(img, -ox, H - oy); g.drawImage(img, W - ox, H - oy);
  };
  tile(L.neb, cx * 0.05 + t * 3, cy * 0.05);
  g.globalAlpha = 0.85; g.drawImage(L.planet, w * 0.72 - cx * 0.03 - 250, h * 0.12 - cy * 0.03, 420, 420); g.globalAlpha = 1;
  g.globalAlpha = 0.8 + Math.sin(t * 2) * 0.2; tile(L.stars[1], cx * 0.2 + t * 8, cy * 0.2);
  g.globalAlpha = 1; tile(L.stars[2], cx * 0.35 + t * 14, cy * 0.35);
}

// ---------- brawler figure ----------
function palOf(d, skin) {
  const s = SKINS[skin || 0];
  if (!s || !s.c1) return { c1: d.c1, c2: d.c2, c3: mixHex(d.c1, '#05010f', 0.78), holo: 0 };
  return { c1: s.c1, c2: s.c2, c3: s.c3, holo: s.holo || 0 };
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function metal(g, p, y0, y1) { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, mixHex(p.c1, '#ffffff', 0.35)); gr.addColorStop(0.45, p.c1); gr.addColorStop(1, mixHex(p.c1, '#000000', 0.55)); return gr; }
function dark(g, p, y0, y1) { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, mixHex(p.c3, '#ffffff', 0.18)); gr.addColorStop(1, mixHex(p.c3, '#000000', 0.4)); return gr; }

// draws at origin = feet. a = aim angle, t = time, mv = moving(0..1)
function drawFigure(g, d, p, a, t, mv, opt = {}) { if (R3.ok && R3.fig(g, d, p, a, t, mv, opt)) return; drawFigure2D(g, d, p, a, t, mv, opt); }
function drawFigure2D(g, d, p, a, t, mv, opt = {}) {
  const face = Math.cos(a) < 0 ? -1 : 1;
  const hover = d.body === 'orb' || d.body === 'drone' || d.body === 'crystal';
  const bob = hover ? Math.sin(t * 3.2) * 3 - 6 : (mv ? -Math.abs(Math.sin(t * 13)) * 3 : Math.sin(t * 2.6) * 1.2);
  const lw = 2.4;
  g.save();
  const fire = opt.fire || 0, hit = opt.hit || 0;
  const sq = (mv ? Math.sin(t * 26) * 0.045 : Math.sin(t * 2.6) * 0.025) + fire * 0.07 - hit * 0.12;
  g.scale(1 + sq, 1 - sq); if (hit) g.rotate(Math.sin(t * 60) * hit * 0.12);
  if (p.holo) g.globalAlpha *= 0.82;
  // --- back accessories ---
  g.save(); g.translate(0, bob);
  backAcc(g, d, p, face, t, mv);
  g.restore();
  // --- legs / hover jets ---
  if (!hover) {
    const sw = mv ? Math.sin(t * 13) * 7 : 0;
    g.fillStyle = dark(g, p, -20, 0); g.strokeStyle = p.c2; g.lineWidth = 1.5;
    for (const s of [-1, 1]) { g.save(); g.translate(s * 7, -16); g.rotate(s * sw * 0.04); rr(g, -4.5, 0, 9, 16 + (s * sw > 0 ? -2 : 0), 4); ink(g, 3); g.fill(); g.restore(); }
    for (const s of [-1, 1]) { const ox = s * 7 + (s > 0 ? sw : -sw) * 0.35; g.fillStyle = metal(g, p, -4, 2); rr(g, ox - 7, -6 + (mv && s * sw > 0 ? -2 : 0), 14, 7, 3.5); ink(g, 3); g.fill(); }
  } else {
    g.globalCompositeOperation = 'lighter';
    drawGlow(g, p.c2, 0, -4 + bob * 0.3, 22 + Math.sin(t * 20) * 2, 0.7);
    g.globalCompositeOperation = 'source-over';
  }
  g.translate(0, bob);
  // --- body ---
  bodyShape(g, d, p, lw, t);
  // --- head ---
  headShape(g, d, p, face, t, lw);
  // --- front accessory ---
  frontAcc(g, d, p, face, t);
  // --- weapon ---
  g.save(); g.translate(face * 10, -30); g.rotate(a); if (face < 0) g.scale(1, -1);
  weapon(g, d, p, t, opt.fire || 0);
  g.restore();
  if (p.holo) { // scanlines
    g.globalCompositeOperation = 'lighter'; g.fillStyle = hexA(p.c1, 0.12);
    for (let y = -70; y < 0; y += 4) g.fillRect(-26, y + ((t * 30) % 4), 52, 1.2);
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();
}
const INK = '#0b0420';
function neon(g, col, w) { g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = w + 4.5; g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }
function ink(g, w) { g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = w || 3.5; g.stroke(); }
function shine(g, x, y, rx, ry, rot) { g.fillStyle = 'rgba(255,255,255,0.42)'; g.beginPath(); g.ellipse(x, y, rx, ry, rot || -0.5, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.arc(x + rx * 0.5, y - ry * 0.1, Math.min(rx, ry) * 0.35, 0, TAU); g.fill(); }
function bodyShape(g, d, p, lw, t) {
  const core = () => { // chest core
    shine(g, d.body === 'heavy' ? -10 : d.body === 'beast' ? -9 : -6, d.body === 'drone' ? -27 : -40, d.body === 'heavy' || d.body === 'beast' ? 6 : 4, 2.6);
    const pu = 0.75 + Math.sin(t * 4) * 0.25;
    g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c2, 0, -30, 14 * pu, 0.9); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, -30, 2.6, 0, TAU); g.fill();
  };
  switch (d.body) {
    case 'mech':
      g.fillStyle = metal(g, p, -46, -16); rr(g, -14, -44, 28, 28, 8); g.fill(); neon(g, p.c2, lw);
      g.fillStyle = dark(g, p, -46, -30); for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 15, -40, 7, 0, TAU); g.fill(); neon(g, hexA(p.c2, 0.8), 1.5); }
      g.fillStyle = dark(g, p, -24, -16); rr(g, -10, -24, 20, 7, 3); g.fill(); core(); break;
    case 'heavy':
      g.fillStyle = metal(g, p, -50, -14); g.beginPath(); g.moveTo(-22, -46); g.lineTo(22, -46); g.lineTo(15, -14); g.lineTo(-15, -14); g.closePath(); g.fill(); neon(g, p.c2, lw);
      g.fillStyle = dark(g, p, -52, -36); for (const s of [-1, 1]) { rr(g, s > 0 ? 14 : -28, -52, 14, 16, 5); g.fill(); neon(g, hexA(p.c2, 0.8), 1.5); }
      g.fillStyle = hexA(p.c2, 0.25); g.fillRect(-12, -22, 24, 3); core(); break;
    case 'slim':
      g.fillStyle = metal(g, p, -46, -16); g.beginPath(); g.ellipse(0, -31, 11, 15, 0, 0, TAU); g.fill(); neon(g, p.c2, lw);
      g.strokeStyle = hexA(p.c2, 0.6); g.lineWidth = 1.2; g.beginPath(); g.moveTo(-6, -40); g.lineTo(0, -22); g.lineTo(6, -40); g.stroke(); core(); break;
    case 'beast':
      g.fillStyle = metal(g, p, -44, -14); rr(g, -18, -42, 36, 26, 12); g.fill(); neon(g, p.c2, lw);
      g.fillStyle = dark(g, p, -36, -20); for (let i = 0; i < 3; i++) { g.fillRect(-13 + i * 9, -38, 4, 18); } core(); break;
    case 'orb':
      g.fillStyle = metal(g, p, -48, -12); g.beginPath(); g.arc(0, -30, 17, 0, TAU); g.fill(); neon(g, p.c2, lw);
      g.strokeStyle = hexA(p.c2, 0.7); g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, -30, 22, 6, Math.sin(t) * 0.3, 0, TAU); g.stroke(); core(); break;
    case 'crystal':
      g.fillStyle = metal(g, p, -54, -10); g.beginPath(); g.moveTo(0, -52); g.lineTo(16, -32); g.lineTo(0, -10); g.lineTo(-16, -32); g.closePath(); g.fill(); neon(g, p.c2, lw);
      g.strokeStyle = hexA('#ffffff', 0.5); g.lineWidth = 1; g.beginPath(); g.moveTo(0, -52); g.lineTo(-5, -32); g.lineTo(0, -10); g.moveTo(-16, -32); g.lineTo(16, -32); g.stroke(); core(); break;
    case 'drone':
      g.fillStyle = metal(g, p, -36, -16); g.beginPath(); g.ellipse(0, -24, 24, 9, 0, 0, TAU); g.fill(); neon(g, p.c2, lw);
      g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const x = -16 + i * 8; g.fillStyle = hexA(p.c2, 0.5 + 0.5 * Math.sin(t * 6 + i)); g.beginPath(); g.arc(x, -22, 1.8, 0, TAU); g.fill(); } g.globalCompositeOperation = 'source-over';
      g.fillStyle = dark(g, p, -40, -28); g.beginPath(); g.ellipse(0, -32, 13, 9, 0, Math.PI, TAU); g.fill(); break;
  }
}
function headShape(g, d, p, f, t, lw) {
  const hy = d.body === 'drone' ? -44 : d.body === 'heavy' ? -56 : d.body === 'crystal' ? -60 : -54;
  const blink = (Math.sin(t * 0.9) > 0.985) ? 0.2 : 1;
  g.save(); g.translate(0, hy - 3); g.scale(1.28, 1.28);
  switch (d.head) {
    case 'visor':
      g.fillStyle = dark(g, p, -13, 13); rr(g, -12, -12, 24, 22, 9); g.fill(); neon(g, p.c2, lw);
      g.fillStyle = p.c2; rr(g, -9 + f * 2, -5, 18, 6 * blink, 3); g.fill();
      g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c2, f * 2, -2, 16, 0.8); g.globalCompositeOperation = 'source-over'; break;
    case 'mono':
      g.fillStyle = dark(g, p, -13, 13); g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.fill(); neon(g, p.c2, lw);
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(f * 3, -1, 5.5, 5.5 * blink, 0, 0, TAU); g.fill();
      g.fillStyle = p.c2; g.beginPath(); g.arc(f * 4.5, -1, 2.8 * blink, 0, TAU); g.fill();
      g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c2, f * 3, -1, 14, 0.9); g.globalCompositeOperation = 'source-over'; break;
    case 'twin':
      g.fillStyle = dark(g, p, -13, 13); rr(g, -12, -11, 24, 21, 10); g.fill(); neon(g, p.c2, lw);
      g.fillStyle = p.c2; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(f * 3 + s * 5, -1, 2.8, 3.6 * blink, 0, 0, TAU); g.fill(); }
      g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c2, f * 3, -1, 14, 0.8); g.globalCompositeOperation = 'source-over'; break;
    case 'dome':
      g.fillStyle = hexA(p.c2, 0.25); g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill(); neon(g, hexA(p.c2, 0.9), lw);
      g.fillStyle = mixHex(p.c1, '#ffffff', 0.3); g.beginPath(); g.arc(f * 2, 2, 7, 0, TAU); g.fill();
      g.fillStyle = '#10051c'; for (const s of [-1, 1]) { g.beginPath(); g.arc(f * 3 + s * 3, 1, 1.4, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(-4, -6, 4, 2, -0.5, 0, TAU); g.fill(); break;
    case 'horns':
      g.fillStyle = metal(g, p, -24, 0); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 8, -6); g.quadraticCurveTo(s * 20, -12, s * 16, -24); g.lineTo(s * 4, -9); g.closePath(); g.fill(); }
      g.fillStyle = dark(g, p, -13, 13); rr(g, -12, -11, 24, 21, 8); g.fill(); neon(g, p.c2, lw);
      g.fillStyle = p.c2; g.beginPath(); g.moveTo(-8 + f * 2, -4); g.lineTo(8 + f * 2, -4); g.lineTo(f * 2, 2 * blink); g.closePath(); g.fill();
      g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c2, f * 2, -2, 14, 0.8); g.globalCompositeOperation = 'source-over'; break;
    case 'crown':
      g.fillStyle = dark(g, p, -13, 13); rr(g, -12, -10, 24, 21, 9); g.fill(); neon(g, p.c2, lw);
      g.fillStyle = metal(g, p, -24, -8); g.beginPath(); g.moveTo(-12, -8); g.lineTo(-10, -20); g.lineTo(-4, -12); g.lineTo(0, -24); g.lineTo(4, -12); g.lineTo(10, -20); g.lineTo(12, -8); g.closePath(); g.fill(); neon(g, p.c2, 1.2);
      g.fillStyle = p.c2; rr(g, -8 + f * 2, -3, 16, 5 * blink, 2.5); g.fill();
      g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c2, f * 2, 0, 14, 0.8); drawGlow(g, '#ffffff', 0, -22, 8, 0.8); g.globalCompositeOperation = 'source-over'; break;
    case 'hood':
      g.fillStyle = dark(g, p, -18, 12); g.beginPath(); g.moveTo(0, -20); g.quadraticCurveTo(16, -10, 13, 10); g.lineTo(-13, 10); g.quadraticCurveTo(-16, -10, 0, -20); g.fill(); neon(g, p.c2, lw);
      g.fillStyle = '#05010c'; g.beginPath(); g.ellipse(f * 2, 2, 8, 7, 0, 0, TAU); g.fill();
      g.fillStyle = p.c2; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(f * 3 + s * 3.5, 1, 1.8, 1.2 * blink + 0.3, 0, 0, TAU); g.fill(); }
      g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c2, f * 3, 1, 10, 0.9); g.globalCompositeOperation = 'source-over'; break;
  }
  if (d.head !== 'dome') shine(g, -f * 5, -7, 3.2, 1.8);
  g.restore();
}
function backAcc(g, d, p, f, t, mv) {
  switch (d.acc) {
    case 'cape': {
      const w = Math.sin(t * 5) * 3 + (mv ? 6 : 0);
      const gr = g.createLinearGradient(0, -46, 0, -8); gr.addColorStop(0, p.c3); gr.addColorStop(1, mixHex(p.c2, p.c3, 0.5));
      g.fillStyle = gr; g.beginPath(); g.moveTo(-12, -46); g.lineTo(12, -46); g.quadraticCurveTo(16 - f * w, -26, 14 - f * w, -6); g.lineTo(-14 - f * w, -6); g.quadraticCurveTo(-16 - f * w, -26, -12, -46); g.fill();
      g.strokeStyle = hexA(p.c2, 0.7); g.lineWidth = 1.2; g.stroke(); break;
    }
    case 'wings': {
      const fl = Math.sin(t * 6) * 0.15;
      g.globalCompositeOperation = 'lighter';
      for (const s of [-1, 1]) {
        g.save(); g.translate(s * 6, -38); g.rotate(s * (0.35 + fl)); g.fillStyle = hexA(p.c2, 0.35);
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 30, -26, s * 36, -6); g.quadraticCurveTo(s * 22, 0, s * 26, 10); g.quadraticCurveTo(s * 12, 4, 0, 6); g.closePath(); g.fill();
        g.strokeStyle = hexA(p.c2, 0.9); g.lineWidth = 1.3; g.stroke(); g.restore();
      }
      g.globalCompositeOperation = 'source-over'; break;
    }
    case 'jets':
      g.fillStyle = dark(g, p, -46, -20);
      for (const s of [-1, 1]) { rr(g, s * 12 - 5, -46, 10, 22, 4); g.fill(); g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c2, s * 12, -20, 10 + Math.random() * 4, 0.9); g.globalCompositeOperation = 'source-over'; }
      break;
    case 'fins':
      g.fillStyle = metal(g, p, -64, -40);
      for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * 9 - 4, -42); g.lineTo(i * 12, -60 + Math.abs(i) * 6); g.lineTo(i * 9 + 4, -42); g.closePath(); g.fill(); g.strokeStyle = hexA(p.c2, 0.8); g.lineWidth = 1; g.stroke(); }
      break;
    case 'tail': {
      g.strokeStyle = p.c1; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-f * 10, -20);
      g.quadraticCurveTo(-f * 30, -18 + Math.sin(t * 5) * 8, -f * 28, -40 + Math.sin(t * 4) * 6); g.stroke();
      g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c2, -f * 28, -40 + Math.sin(t * 4) * 6, 10, 1); g.globalCompositeOperation = 'source-over'; g.lineCap = 'butt'; break;
    }
    case 'scarf': {
      g.fillStyle = p.c2; const w = Math.sin(t * 7) * 4;
      g.beginPath(); g.moveTo(-f * 4, -44); g.quadraticCurveTo(-f * 22, -46 + w, -f * 30, -38 + w); g.lineTo(-f * 26, -34 + w); g.quadraticCurveTo(-f * 18, -40, -f * 4, -38); g.fill(); break;
    }
  }
}
function frontAcc(g, d, p, f, t) {
  const hy = d.body === 'drone' ? -44 : d.body === 'heavy' ? -56 : d.body === 'crystal' ? -60 : -54;
  switch (d.acc) {
    case 'antenna':
      g.strokeStyle = p.c2; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-f * 6, hy - 10); g.lineTo(-f * 10, hy - 24); g.stroke();
      g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c2, -f * 10, hy - 24, 8 + Math.sin(t * 8) * 2, 1); g.globalCompositeOperation = 'source-over'; break;
    case 'halo':
      g.globalCompositeOperation = 'lighter'; g.strokeStyle = hexA(p.c2, 0.9); g.lineWidth = 2.5; g.beginPath(); g.ellipse(0, hy - 18 + Math.sin(t * 2) * 1.5, 12, 3.5, 0, 0, TAU); g.stroke();
      drawGlow(g, p.c2, 0, hy - 18, 16, 0.5); g.globalCompositeOperation = 'source-over'; break;
    case 'shards':
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const an = t * 2 + i * TAU / 3, x = Math.cos(an) * 26, y = -30 + Math.sin(an) * 8;
        g.fillStyle = hexA(p.c2, 0.85); g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 3, y); g.lineTo(x, y + 6); g.lineTo(x - 3, y); g.closePath(); g.fill();
        drawGlow(g, p.c2, x, y, 8, 0.6);
      }
      g.globalCompositeOperation = 'source-over'; break;
  }
}
function weaponSil(g, d) {
  g.fillStyle = INK; g.beginPath();
  const W = { blaster: [0, -6, 30, 12], rifle: [-4, -7, 46, 12], cannon: [-2, -9, 34, 18], blade: [0, -5, 40, 10], staff: [-6, -4, 40, 8], orb: [8, -10, 24, 20], launcher: [-6, -10, 32, 20], gauntlet: [2, -10, 22, 20] }[d.wep] || [0, -5, 30, 10];
  rr(g, W[0] - 2.5, W[1] - 2.5, W[2] + 5, W[3] + 5, 6); g.fill();
}
function weapon(g, d, p, t, fire) {
  const kick = -fire * 5;
  g.translate(kick, 0);
  weaponSil(g, d);
  switch (d.wep) {
    case 'blaster': g.fillStyle = dark(g, p, -6, 6); rr(g, 0, -5, 22, 10, 3); g.fill(); g.fillStyle = metal(g, p, -3, 3); rr(g, 14, -3, 14, 6, 2); g.fill(); g.fillStyle = p.c2; g.fillRect(4, -1.5, 10, 3); break;
    case 'rifle': g.fillStyle = dark(g, p, -5, 5); rr(g, -4, -4, 26, 8, 3); g.fill(); g.fillStyle = metal(g, p, -2, 2); g.fillRect(20, -2, 20, 4); g.fillStyle = p.c2; g.fillRect(8, -7, 8, 3); g.fillRect(36, -2.5, 4, 5); break;
    case 'cannon': g.fillStyle = dark(g, p, -9, 9); rr(g, -2, -8, 24, 16, 5); g.fill(); g.fillStyle = metal(g, p, -7, 7); rr(g, 18, -7, 12, 14, 4); g.fill(); g.fillStyle = p.c2; g.beginPath(); g.arc(30, 0, 4, 0, TAU); g.fill(); break;
    case 'blade': {
      g.fillStyle = dark(g, p, -3, 3); g.fillRect(0, -3, 8, 6);
      g.globalCompositeOperation = 'lighter'; const gr = g.createLinearGradient(8, 0, 36, 0); gr.addColorStop(0, hexA(p.c2, 1)); gr.addColorStop(1, hexA(p.c2, 0.2));
      g.fillStyle = gr; g.beginPath(); g.moveTo(8, -4); g.lineTo(36, -1); g.lineTo(38, 0); g.lineTo(36, 1); g.lineTo(8, 4); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over'; break;
    }
    case 'staff': g.strokeStyle = metal(g, p, -2, 2); g.lineWidth = 3.5; g.beginPath(); g.moveTo(-6, 0); g.lineTo(28, 0); g.stroke();
      g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c2, 30, 0, 14 + Math.sin(t * 6) * 3, 1); g.fillStyle = '#fff'; g.beginPath(); g.arc(30, 0, 3.5, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; break;
    case 'orb': g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c2, 20, 0, 16 + Math.sin(t * 5) * 3, 1);
      g.strokeStyle = hexA(p.c1, 0.9); g.lineWidth = 1.2; g.beginPath(); g.arc(20, 0, 7 + Math.sin(t * 9), 0, TAU); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(20, 0, 3, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; break;
    case 'launcher': g.fillStyle = dark(g, p, -8, 8); rr(g, -6, -8, 30, 16, 6); g.fill(); g.strokeStyle = p.c2; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#05010c'; g.beginPath(); g.arc(24, 0, 6, 0, TAU); g.fill(); g.fillStyle = p.c2; g.fillRect(0, -10, 6, 3); break;
    case 'gauntlet': g.fillStyle = metal(g, p, -9, 9); rr(g, 2, -9, 20, 18, 7); g.fill(); g.strokeStyle = p.c2; g.lineWidth = 1.5; g.stroke(); g.fillStyle = p.c2; for (let i = 0; i < 3; i++) g.fillRect(18, -6 + i * 5, 5, 2.5); break;
  }
}

// ---------- particles ----------
const PARTS = [];
// every particle gets the same hidden class with numeric fields pre-filled: the per-frame x/y/t writes then stay
// unboxed doubles instead of allocating a fresh HeapNumber each (this was ~15 MB/10 s of garbage in busy fights)
function addP(o) {
  if (PARTS.length > 1400) PARTS.splice(0, 200);
  const p = { k: o.k, c: o.c, x: +o.x || 0, y: +o.y || 0, vx: o.vx !== undefined ? +o.vx : 0, vy: +o.vy || 0, mv: o.vx !== undefined, t: 0, life: +o.life || 1, s: +o.s || 0, r: +o.r || 0, rot: +o.rot || 0, vr: +o.vr || 0, z: +o.z || 0, vz: +o.vz || 0, drag: +o.drag || 0, a: +o.a || 0, x2: +o.x2 || 0, y2: +o.y2 || 0, w: +o.w || 0, y0: NaN };
  for (const key in o) if (!(key in p)) p[key] = o[key];
  PARTS.push(p); return p;
}
function burst(x, y, col, n = 12, spd = 300, life = 0.5, size = 3) {
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = spd * (0.3 + Math.random() * 0.9); addP({ k: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.5 + Math.random() * 0.8), c: col, s: size * (0.6 + Math.random() * 0.8), drag: 3 }); }
}
// ...and leaves the barrel differently, so a glance at the muzzle says what's coming
function muzzleFx(k, x, y, a, c, emp, el) {
  if (el) elemHit(x, y, el, c, emp ? 0.6 : 0.35);
  gglow(x, y, c, emp ? 80 : 54, 0.14, 0.75); addP({ k: 'flash', x, y, r: emp ? 34 : 22, life: 0.07, c: '#ffffff' });
  const m = emp ? 1.5 : 1, sp = (n, cone, v0, v1, life, size, col, kind) => { for (let i = 0; i < n; i++) { const q = a + rnd(-cone, cone), v = rnd(v0, v1) * m; addP({ k: kind || 'spark', x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v, life, c: col, s: size, drag: kind === 'shard' ? 6 : 0 }); } };
  switch (k) {
    case 'spread': sp(4, 0.4, 380, 560, 0.1, 2.2, '#fff2c8'); addP({ k: 'smoke', x: x + Math.cos(a) * 10, y: y + Math.sin(a) * 10, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60 - 30, life: 0.45, c: '#5a4a70', s: 12 }); break;
    case 'bolt': case 'pierce': case 'ricochet': sp(2, 0.05, 900, 1200, 0.09, 3, '#ffffff'); ring(x, y, c, 26 * m, 0.14, 2); break;
    case 'lob': case 'mine': for (let i = 0; i < 2; i++) addP({ k: 'smoke', x, y, vx: rnd(-30, 30), vy: rnd(-90, -40), life: rnd(0.4, 0.6), c: '#4a3a62', s: rnd(10, 15) }); break;
    case 'flame': case 'cone': for (let i = 0; i < 2; i++) addP({ k: 'dot', x, y, vx: Math.cos(a) * 200 + rnd(-40, 40), vy: Math.sin(a) * 200 - 60, life: 0.25, c: '#ffd07a', s: 9 }); break;
    case 'chain': addP({ k: 'zap', x, y, x2: x + Math.cos(a) * 34 + rnd(-8, 8), y2: y + Math.sin(a) * 34 + rnd(-8, 8), life: 0.08, c: '#fffbe0' }); break;
    case 'homing': sp(1, 0.2, 120, 160, 0.25, 7, c, 'shard'); { const s = a + Math.PI / 2; for (const d of [-1, 1]) addP({ k: 'shard', x, y, vx: Math.cos(s) * 160 * d, vy: Math.sin(s) * 160 * d, life: 0.22, c, s: 6, drag: 6 }); } break;
    case 'wave': ring(x, y, c, 30 * m, 0.2, 2); break;
    case 'burst': sp(2, 0.2, 420, 600, 0.08, 2, '#fff2c8'); break;
  }
}
// every weapon family lands differently: direction-aware sprays instead of one generic pop
function impactFx(p, t) {
  const x = p.x, y = p.y, c = p.col || '#ffffff', a = Math.atan2(p.vy || 0, p.vx || 1), big = t && t.type === 'boss';
  const spray = (n, ang, cone, v0, v1, life, size, col, k) => { for (let i = 0; i < n; i++) { const q = ang + rnd(-cone, cone), v = rnd(v0, v1); addP({ k: k || 'spark', x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v, life: life * rnd(0.7, 1.2), c: col, s: size * rnd(0.7, 1.2), drag: k === 'shard' ? 5 : 0 }); } };
  switch (p.kind) {
    case 'shot': // pellets: a tight spray punching through, a little kick-back, a pin-prick flash
      spray(3, a, 0.45, 320, 520, 0.17, 2.4, c); spray(2, a + Math.PI, 0.6, 120, 220, 0.14, 2, '#ffffff'); flash(x, y, '#ffffff', 18, 0.07); break;
    case 'bolt': case 'lance': // heavy round: long streaks exiting the far side, a shock ring, shards kicked back
      spray(2, a, 0.16, 700, 950, 0.2, 3.4, '#ffffff'); spray(3, a, 0.3, 450, 750, 0.24, 3, c); spray(3, a + Math.PI, 0.8, 160, 280, 0.32, 9, c, 'shard');
      ring(x, y, c, 46, 0.22, 3); flash(x, y, '#ffffff', 44, 0.09); break;
    case 'flame': // licks of fire: embers float up, a wisp of smoke, no hard flash
      for (let i = 0; i < 3; i++) addP({ k: 'dot', x: x + rnd(-10, 10), y: y + rnd(-6, 6), vx: rnd(-60, 60), vy: rnd(-160, -70), life: rnd(0.3, 0.5), c: i ? '#ffb43a' : c, s: rnd(6, 10) });
      if (Math.random() < 0.5) smoke(x, y, 1, '#3a2030'); break;
    case 'chain': // arc welder: forked crackles jumping off the target
      for (let i = 0; i < 3; i++) { const q = rnd(0, TAU), l = rnd(30, 55); addP({ k: 'zap', x, y: y - 10, x2: x + Math.cos(q) * l, y2: y - 10 + Math.sin(q) * l, life: 0.12, c: i ? c : '#fffbe0' }); }
      flash(x, y, '#e8f6ff', 34, 0.08); break;
    case 'homing': case 'missile': case 'drone': // seeker pop: spinning crystal shards and a crisp ring
      spray(6, a + Math.PI, Math.PI, 180, 300, 0.32, 8, c, 'shard'); ring(x, y, c, 34, 0.25, 3); flash(x, y, c, 30, 0.1); break;
    case 'wave': // a soft ripple that rolls through rather than bursting
      ring(x, y, c, 62, 0.36, 2); ring(x, y, '#ffffff', 34, 0.24, 1.5); puff(x, y, c, 0.8); break;
    case 'boom': // boomerang: a crescent slash fanning out to both sides
      spray(3, a + Math.PI / 2, 0.3, 300, 440, 0.2, 2.8, c); spray(3, a - Math.PI / 2, 0.3, 300, 440, 0.2, 2.8, c); flash(x, y, '#ffffff', 26, 0.08); break;
    case 'split': // cluster: splinters everywhere
      spray(5, a, Math.PI, 200, 360, 0.26, 7, c, 'shard'); flash(x, y, c, 30, 0.1); break;
    default: burst(x, y, c, 7, 260, 0.3, 3); flash(x, y, c, 30, 0.1); puff(x, y, c, 1);
  }
  if (big) ring(x, y, '#ffffff', 60, 0.2, 2);
  elemHit(x, y, elemOf(p.owner && p.owner.def), c, p.kind === 'shot' ? 0.55 : p.kind === 'flame' ? 0.35 : 1);
  // every hit lights the floor, kicks white-hot streaks and briefly borrows a real light
  gglow(x, y, c, p.kind === 'shot' ? 46 : 70, 0.28, 0.7); if (p.kind !== 'flame') { spray(2, a, 0.5, 500, 800, 0.14, 2.2, '#ffffff'); if (typeof R3 !== 'undefined' && R3.flash && (p.owner === G.me || (t && t === G.me))) R3.flash(x, y + 22, c, 50, 0.45); }
}
// elemental flavour, in flight: called per projectile per frame with its world position and radius
function elemTrail(p, el, x, y, s) {
  // spawn rates are tuned for 60 fps: scale by the real frame time so slow devices and slow-mo look the same
  const E = ELEM[el] || ELEM.shock, k60 = Math.min(3, ((typeof R3 !== 'undefined' && R3.fdt) || 1 / 60) * 60) * (p.kind === 'flame' ? 0.3 : 1), r = Math.random() / k60;
  switch (el) {
    case 'fire': if (r < 0.55) addP({ k: 'dot', x: x + rnd(-s, s) * 0.5, y: y + rnd(-s, s) * 0.5, vx: rnd(-30, 30) - (p.vx || 0) * 0.05, vy: rnd(-90, -40) - (p.vy || 0) * 0.05, life: rnd(0.25, 0.45), c: r < 0.2 ? '#fff36a' : r < 0.4 ? E.c : E.c2, s: rnd(4, 8) }); break;
    case 'ice': if (r < 0.35) addP({ k: 'shard', x, y, vx: rnd(-80, 80), vy: rnd(-80, 80), life: 0.35, c: r < 0.15 ? '#ffffff' : E.c, s: rnd(4, 7), drag: 4 }); break;
    case 'shock': if (r < 0.4) { const q = rnd(0, TAU), l = rnd(18, 34) + s * 0.6; addP({ k: 'zap', x, y, x2: x + Math.cos(q) * l, y2: y + Math.sin(q) * l, life: 0.06, c: r < 0.2 ? '#ffffff' : p.col }); } break;
    case 'void': if (r < 0.45) { const q = rnd(0, TAU), d = s * 2.2 + 18; addP({ k: 'spark', x: x + Math.cos(q) * d, y: y + Math.sin(q) * d, vx: -Math.cos(q) * d * 6 + (p.vx || 0), vy: -Math.sin(q) * d * 6 + (p.vy || 0), life: 0.16, c: r < 0.2 ? E.c : p.col, s: 2.4 }); } break;
    case 'light': if (r < 0.3) addP({ k: 'hstar', x: x + rnd(-8, 8), y: y + rnd(-8, 8), vx: 0, vy: 0, life: 0.35, c: r < 0.12 ? '#ffffff' : E.c, s: rnd(5, 9), rot: rnd(0, 6) }); break;
    case 'toxic': if (r < 0.35) addP({ k: 'dot', x: x + rnd(-6, 6), y: y + rnd(-6, 6), vx: rnd(-20, 20), vy: rnd(-50, -20), life: rnd(0.35, 0.6), c: r < 0.15 ? '#eaffb0' : E.c, s: rnd(4, 7) }); break;
    default: if (r < 0.12) addP({ k: 'spark', x, y, vx: -(p.vx || 0) * 0.25 + rnd(-60, 60), vy: -(p.vy || 0) * 0.25 + rnd(-60, 60), life: 0.12, c: '#fff2c8', s: 1.8 });
  }
}
// ...and when it lands (k scales it: pellets are small, supers are huge)
function elemHit(x, y, el, col, k = 1) {
  const E = ELEM[el] || ELEM.shock, n = Math.max(1, Math.round(6 * k));
  switch (el) {
    case 'fire': for (let i = 0; i < n; i++) addP({ k: 'dot', x: x + rnd(-12, 12) * k, y: y + rnd(-8, 8) * k, vx: rnd(-90, 90) * k, vy: rnd(-220, -80), life: rnd(0.35, 0.6), c: i % 3 ? E.c : '#fff36a', s: rnd(6, 11) }); gglow(x, y, E.c2, 70 * k, 0.35, 0.8); flash(x, y, E.c, 40 * k, 0.12); if (k > 0.8) smoke(x, y, 1, '#3a2030'); break;
    case 'ice': for (let i = 0; i < n + 2; i++) { const q = rnd(0, TAU), v = rnd(220, 420) * k; addP({ k: 'shard', x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v, life: rnd(0.3, 0.5), c: i % 3 ? E.c : '#ffffff', s: rnd(7, 12), drag: 5 }); } ring(x, y, E.c, 50 * k, 0.3, 3); flash(x, y, '#ffffff', 34 * k, 0.1); break;
    case 'shock': for (let i = 0; i < 2 + Math.round(k * 2); i++) { const q = rnd(0, TAU), l = rnd(40, 80) * k; addP({ k: 'zap', x, y, x2: x + Math.cos(q) * l, y2: y + Math.sin(q) * l, life: 0.14, c: i % 2 ? col : '#ffffff' }); } flash(x, y, E.c, 50 * k, 0.1); break;
    case 'void': for (let i = 0; i < n + 4; i++) { const q = i / (n + 4) * TAU, d = 70 * k; addP({ k: 'spark', x: x + Math.cos(q) * d, y: y + Math.sin(q) * d, vx: -Math.cos(q) * d * 5, vy: -Math.sin(q) * d * 5, life: 0.18, c: i % 2 ? col : E.c, s: 3 }); } ring(x, y, col, 40 * k, 0.3, 4); gglow(x, y, E.c2, 60 * k, 0.3, 0.6); break;
    case 'light': for (let i = 0; i < n; i++) { const q = rnd(0, TAU), v = rnd(120, 260) * k; addP({ k: 'hstar', x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v, life: 0.45, c: i % 2 ? E.c : '#ffffff', s: rnd(7, 12), rot: rnd(0, 6), drag: 5 }); } ring(x, y, E.c2, 46 * k, 0.28, 3); flash(x, y, '#ffffff', 46 * k, 0.12); break;
    case 'toxic': if (k > 0.8) puff(x, y, '#b6ff5a', k); for (let i = 0; i < n; i++) addP({ k: 'dot', x: x + rnd(-14, 14) * k, y: y + rnd(-10, 10) * k, vx: rnd(-40, 40) * k, vy: rnd(-90, -30), life: rnd(0.4, 0.7), c: i % 2 ? E.c : '#eaffb0', s: rnd(5, 9) }); gglow(x, y, E.c2, 50 * k, 0.3, 0.5); break;
    default: for (let i = 0; i < Math.max(2, n - 2); i++) { const a2 = rnd(0, TAU), s = rnd(150, 330) * k; addP({ k: 'debris', x, y, vx: Math.cos(a2) * s, vy: Math.sin(a2) * s, z: 0, vz: rnd(150, 300), life: rnd(0.4, 0.7), c: col, s: rnd(2.5, 4), rot: rnd(0, 6) }); }
  }
}
// a super erupts as a pillar of the pilot's element
function elemSuper(x, y, el, col) {
  const E = ELEM[el] || ELEM.shock;
  addP({ k: 'pillar', x, y, life: 0.7, c: el === 'kin' ? col : mixHex(col, E.c2, 0.45) });
  elemHit(x, y - 20, el, col, 2.2); ring(x, y, E.c2, 150, 0.5, 7); ring(x, y, col, 220, 0.65, 4); gglow(x, y, E.c2, 160, 0.5, 0.45);
}
function gglow(x, y, col, r = 60, life = 0.3, k = 0.6) { addP({ k: 'glow', x, y, r, life, c: col, w: k }); }
function ring(x, y, col, r = 100, life = 0.4, w = 6) { addP({ k: 'ring', x, y, r, life, c: col, w }); }
function flash(x, y, col, r = 60, life = 0.18) { addP({ k: 'flash', x, y, r, life, c: col }); }
function smoke(x, y, n = 6, col = '#2a1a44') { for (let i = 0; i < n; i++) addP({ k: 'smoke', x: x + rnd(-15, 15), y: y + rnd(-15, 15), vx: rnd(-40, 40), vy: rnd(-60, -10), life: rnd(0.6, 1.2), c: col, s: rnd(14, 28) }); }
// rapid hits on the same target roll up into one growing number instead of a cloud of digits
function dmgText(x, y, v, col, big, key) {
  if (SAVE.d && SAVE.d.gfx && SAVE.d.gfx.dmg === 0) return;
  if (key != null && typeof v === 'number') for (let i = PARTS.length - 1; i >= 0 && i > PARTS.length - 300; i--) { const p = PARTS[i]; if (p.k === 'text' && p.key === key && p.c === col && p.t < 0.55) { p.v += v; p.txt = String(p.v); p.t = 0.02; p.s = Math.min(42, p.s + 1.6); p.x = x + rnd(-4, 4); p.y0 = null; p.y = y; return; } }
  addP({ k: 'text', key, v, x: x + rnd(-10, 10), y, vx: 0, vy: -110, drag: 2.5, life: 0.9, txt: String(v), c: col, s: big ? 30 : 22 }); }
function puff(x, y, col, s = 1) { for (let i = 0; i < 3; i++) { const a = rnd(0, TAU); addP({ k: 'puff', x: x + Math.cos(a) * 6 * s, y: y + Math.sin(a) * 6 * s, vx: Math.cos(a) * 60 * s, vy: Math.sin(a) * 60 * s - 20, life: rnd(0.22, 0.32), c: col, s: rnd(9, 14) * s, drag: 6 }); } }
function explosion(x, y, col, r) {
  if (r >= 70 && typeof R3 !== 'undefined' && R3.wave) R3.wave(x, y, clamp(r / 220, 0.25, 0.8), clamp(r / 500, 0.14, 0.4), 0.55); if (r >= 40 && typeof R3 !== 'undefined' && R3.gblast) R3.gblast(x, y, r, clamp(r / 160, 0.35, 1));
  addP({ k: 'scorch', x, y, r: r * 0.75, life: 4, c: col });
  if (typeof R3 !== 'undefined' && R3.scar) R3.scar(x, y, r * 0.62, 'blast', col);
  if (typeof R3 !== 'undefined' && R3.ok && G.on) R3.flash(x, y, col, r); if (typeof R3 !== 'undefined' && R3.blast3 && G.on) R3.blast3(x, y, col, r);
  gglow(x, y, col, Math.min(r * 1.9, 260), 0.6, 0.5); gglow(x, y, '#ffffff', Math.min(r * 0.9, 120), 0.2, 0.55); flash(x, y, '#ffffff', r * 0.9, 0.12); flash(x, y, col, r * 1.6, 0.35); ring(x, y, col, r * 1.2, 0.4, 8); ring(x, y, '#ffffff', r * 0.8, 0.25, 3);
  burst(x, y, col, 22, r * 4, 0.6, 4); burst(x, y, '#ffffff', 8, r * 3, 0.35, 2.5);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rnd(-0.3, 0.3), d = r * rnd(0.2, 0.5); addP({ k: 'cloud', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, vx: Math.cos(a) * r * 1.6, vy: Math.sin(a) * r * 1.1 - 40, life: rnd(0.5, 0.8), c: col, s: r * rnd(0.28, 0.4), drag: 4 }); }
  for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, s = rnd(150, 400); addP({ k: 'debris', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, z: 0, vz: rnd(200, 420), life: rnd(0.6, 1), c: col, s: rnd(3, 6), rot: rnd(0, 6) }); }
}
// one pass, compacting in place: no per-particle splice (that was O(n²) during big fights)
function updParts(dt) {
  let w = 0;
  for (let i = 0; i < PARTS.length; i++) {
    const p = PARTS[i]; p.t += dt; if (p.t >= p.life) continue; PARTS[w++] = p;
    if (p.mv) { const dr = p.drag ? Math.exp(-p.drag * dt) : 1; p.vx *= dr; p.vy *= dr; p.x += p.vx * dt; p.y += p.vy * dt; }
    if (p.k === 'conf') { p.vy += 120 * dt; p.rot += p.vr * dt; p.x += Math.sin(p.t * 3 + p.s) * 30 * dt; }
    if (p.k === 'debris') { p.vz -= 1200 * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; p.vz *= -0.4; p.vx *= 0.6; p.vy *= 0.6; } p.rot += dt * 10; }
  }
  PARTS.length = w;
}
function drawParts(g, layer) {
  for (const p of PARTS) {
    const f = p.t / p.life, a = 1 - f;
    if (layer === 0 && p.k !== 'smoke') continue;
    if (layer === 1 && (p.k === 'smoke' || p.k === 'text')) continue;
    if (layer === 2 && p.k !== 'text') continue;
    switch (p.k) {
      case 'spark': { g.globalCompositeOperation = 'lighter'; const sp = Math.hypot(p.vx, p.vy) * 0.03 + 1; g.strokeStyle = hexA(p.c, a); g.lineWidth = p.s * a + 0.5; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.03 * sp * 0.3, p.y - p.vy * 0.03 * sp * 0.3); g.stroke(); break; }
      case 'dot': g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c, p.x, p.y, p.s * (1 - f * 0.5), a); break;
      case 'ring': g.globalCompositeOperation = 'lighter'; g.strokeStyle = hexA(p.c, a * 0.9); g.lineWidth = p.w * a + 1; g.beginPath(); g.arc(p.x, p.y, p.r * (0.2 + Math.pow(f, 0.5) * 0.8), 0, TAU); g.stroke(); break;
      case 'flash': g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c, p.x, p.y, p.r * (0.6 + f * 0.6), a); break;
      case 'smoke': g.globalCompositeOperation = 'source-over'; g.fillStyle = hexA(p.c, a * 0.45); g.beginPath(); g.arc(p.x, p.y, p.s * (0.6 + f), 0, TAU); g.fill(); break;
      case 'debris': g.globalCompositeOperation = 'lighter'; g.save(); g.translate(p.x, p.y - p.z); g.rotate(p.rot); g.fillStyle = hexA(p.c, a); g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); g.restore(); break;
      case 'conf': g.globalCompositeOperation = 'source-over'; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.cos(p.t * 6 + p.s)); g.fillStyle = p.c; g.globalAlpha = Math.min(1, a * 3); g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.globalAlpha = 1; g.restore(); break;
      case 'puff': { g.globalCompositeOperation = 'source-over'; const r = p.s * (0.5 + f * 0.9); g.globalAlpha = Math.min(1, a * 2); g.fillStyle = '#0b0420'; g.beginPath(); g.arc(p.x, p.y, r + 3, 0, TAU); g.fill(); g.fillStyle = f < 0.3 ? '#ffffff' : mixHex('#ffffff', p.c, 0.5); g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill(); g.globalAlpha = 1; break; }
      case 'cloud': { g.globalCompositeOperation = 'source-over'; const r = p.s * (0.6 + Math.sqrt(f) * 0.7); g.globalAlpha = Math.min(1, a * 1.8);
        g.fillStyle = '#0b0420'; g.beginPath(); g.arc(p.x, p.y, r + 4, 0, TAU); g.fill(); g.fillStyle = f < 0.15 ? '#fff6c8' : mixHex(mixHex(p.c, '#ffffff', 0.45), '#8a7ab8', clamp((f - 0.15) * 1.6, 0, 1)); g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.arc(p.x - r * 0.3, p.y - r * 0.35, r * 0.35, 0, TAU); g.fill(); g.globalAlpha = 1; break; }
      case 'mflash': { g.globalCompositeOperation = 'source-over'; g.save(); g.translate(p.x, p.y); g.rotate(p.a + (typeof G !== 'undefined' && G.flip ? 0 : 0)); const s = p.s * (1 - f * 0.4);
        g.beginPath(); for (let i = 0; i < 10; i++) { const an = i / 10 * TAU, rad = (i % 2 ? 0.45 : 1) * s * (i === 0 ? 1.6 : 1); i ? g.lineTo(Math.cos(an) * rad, Math.sin(an) * rad * 0.8) : g.moveTo(Math.cos(an) * rad, Math.sin(an) * rad * 0.8); } g.closePath();
        g.lineJoin = 'round'; g.strokeStyle = '#0b0420'; g.lineWidth = 3.5; g.stroke(); g.fillStyle = '#ffffff'; g.fill(); g.fillStyle = hexA(p.c, 0.8); g.beginPath(); g.arc(0, 0, s * 0.35, 0, TAU); g.fill(); g.restore(); break; }
      case 'hstar': { g.globalCompositeOperation = 'source-over'; g.save(); g.translate(p.x, p.y); g.rotate(p.rot + p.t * 8); const r = p.s * (f < 0.2 ? f / 0.2 : 1 - (f - 0.2) * 0.8);
        g.beginPath(); for (let i = 0; i < 8; i++) { const an = i / 8 * TAU, rad = i % 2 ? r * 0.38 : r; i ? g.lineTo(Math.cos(an) * rad, Math.sin(an) * rad) : g.moveTo(Math.cos(an) * rad, Math.sin(an) * rad); } g.closePath();
        g.lineJoin = 'round'; g.strokeStyle = '#0b0420'; g.lineWidth = 3; g.stroke(); g.fillStyle = p.c; g.fill(); g.restore(); break; }
      case 'ghost': { g.globalCompositeOperation = 'source-over'; g.save(); g.translate(p.x + Math.sin(p.t * 7) * 8, p.y); if (typeof G !== 'undefined' && G.flip) g.rotate(Math.PI); const sc2 = f < 0.15 ? f / 0.15 : 1; g.scale(sc2, sc2); g.globalAlpha = Math.min(1, a * 1.6);
        g.beginPath(); g.moveTo(-18, 14); g.lineTo(-18, -6); g.arc(0, -6, 18, Math.PI, 0); g.lineTo(18, 14); for (let i = 0; i < 4; i++) g.quadraticCurveTo(13.5 - i * 9 + 2, 6 + (i % 2) * 2, 9 - i * 9, 14); g.closePath();
        g.lineJoin = 'round'; g.strokeStyle = '#0b0420'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#f4f0ff'; g.fill(); g.fillStyle = hexA(p.c, 0.35); g.fill();
        g.strokeStyle = '#0b0420'; g.lineWidth = 2.5; for (const ex of [-7, 7]) { g.beginPath(); g.moveTo(ex - 3.5, -9); g.lineTo(ex + 3.5, -2); g.moveTo(ex + 3.5, -9); g.lineTo(ex - 3.5, -2); g.stroke(); }
        g.beginPath(); g.ellipse(0, 5, 4, 2.5, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; g.restore(); break; }
      case 'trail': g.globalCompositeOperation = 'lighter'; drawGlow(g, p.c, p.x, p.y, p.s * a, a * 0.7); break;
      case 'text': {
        g.globalCompositeOperation = 'source-over'; const sc = f < 0.15 ? 0.6 + f / 0.15 * 0.7 : 1.3 - Math.min(0.3, (f - 0.15) * 2);
        g.save(); g.translate(p.x, p.y); if (typeof G !== 'undefined' && G.flip) g.rotate(Math.PI);
        g.rotate(-0.08); g.font = `${Math.round(p.s * sc * 1.05)}px Bungee, "Russo One", sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.globalAlpha = Math.min(1, a * 2);
        g.lineWidth = 7; g.strokeStyle = '#0b0420'; g.strokeText(p.txt, 0, 3); g.strokeText(p.txt, 0, 0);
        if (p.rx) { const gg = g.createLinearGradient(0, -p.s, 0, 2); gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.45, p.c); gg.addColorStop(1, p.rx); g.fillStyle = gg; } else g.fillStyle = p.c; g.fillText(p.txt, 0, 0); g.globalAlpha = 1; g.restore(); break;
      }
    }
  }
  g.globalCompositeOperation = 'source-over';
}
