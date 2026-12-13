// ===================== RENDER / INPUT / LOOP =====================
const CAM = { x: 0, y: 0, z: 1, sx: 0, sy: 0 };
let CV, CX, VW = 0, VH = 0, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  VW = window.innerWidth; VH = window.innerHeight;
  CV.width = VW * DPR; CV.height = VH * DPR; CV.style.width = VW + 'px'; CV.style.height = VH + 'px';
}
function viewZoom() { const portrait = VH > VW, k = G.mode === 'raid' ? 0.84 : 1; return k * (portrait ? VW / (T * 9.2) : Math.min(VW / (T * 16), VH / (T * 10))); }
function w2s(x, y) { return { x: (x - CAM.x) * CAM.z + VW / 2, y: (y - CAM.y) * CAM.z + VH / 2 }; }
function s2w(x, y) { return { x: (x - VW / 2) / CAM.z + CAM.x, y: (y - VH / 2) / CAM.z + CAM.y }; }

function renderGame(g, dt) {
  if (R3.ok) { if (!R3.shown) { R3.show(true); R3.shown = true; } return R3.frame(g, dt); }
  const me = G.me, m = G.map;
  G.zoomP = Math.max(0, (G.zoomP || 0) - dt * 0.4); CAM.z = viewZoom() * (1 + G.zoomP);
  // camera
  let fx = me ? me.x : m.W * T / 2, fy = me ? me.y - 30 : m.H * T / 2;
  if (me && !me.alive) { const ally = G.ents.find(e => e.type === 'b' && e.alive && e.team === me.team && !e.decoy && G.mode !== 'orbit'); if (G.mode === 'orbit' && G.spec && G.spec.alive) { fx = G.spec.x; fy = G.spec.y; } else if (ally && me.rsp > 2.5) { /* stay */ } }
  if (me && me.alive && INP.hasMouse && !INP.touchOn) { fx += (INP.mouse.wx - me.x) * 0.12; fy += (INP.mouse.wy - me.y) * 0.12; }
  if (G.boss && G.boss.alive && me) { const d = Math.hypot(G.boss.x - fx, G.boss.y - fy); if (d < 11 * T) { const k = 0.32 * clamp(1 - d / (11 * T), 0, 1) + 0.12; fx = lerp(fx, G.boss.x, k); fy = lerp(fy, G.boss.y - 110, k); } }
  const flip = me && me.team === 1 && G.mode !== 'orbit';
  CAM.x = lerp(CAM.x, fx, Math.min(1, dt * 6)); CAM.y = lerp(CAM.y, fy, Math.min(1, dt * 6));
  G.shake = Math.max(0, G.shake - dt * 30);
  const sk = shakeK(), sx = (Math.random() - 0.5) * G.shake * sk, sy = (Math.random() - 0.5) * G.shake * sk;
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawSpace(g, VW, VH, CAM.x * CAM.z, CAM.y * CAM.z, G.t);
  g.save();
  g.translate(VW / 2 + sx, VH / 2 + sy); g.scale(CAM.z, CAM.z); g.translate(-CAM.x, -CAM.y);
  if (flip) { g.translate(CAM.x, CAM.y); g.rotate(Math.PI); g.translate(-CAM.x, -CAM.y); }
  G.flip = flip;
  // view bounds (world)
  const hw = VW / 2 / CAM.z + 140, hh = VH / 2 / CAM.z + 140;
  const vx0 = CAM.x - hw, vx1 = CAM.x + hw, vy0 = CAM.y - hh, vy1 = CAM.y + hh;
  drawRocks(g);
  g.drawImage(floorFor(), -80, -80);
  drawRim(g);
  drawGround(g, vx0, vy0, vx1, vy1);
  drawParts(g, 0);
  drawPads(g);
  drawTele(g);
  // sorted pass
  const list = [];
  const tx0 = Math.max(0, Math.floor(vx0 / T)), tx1 = Math.min(m.W - 1, Math.floor(vx1 / T)), ty0 = Math.max(0, Math.floor(vy0 / T)), ty1 = Math.min(m.H - 1, Math.floor(vy1 / T));
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) { const v = m.t[y * m.W + x]; if (v === 4 || v === 5) list.push({ y: (y + 1) * T - (flip ? T : 0), w: v, tx: x, ty: y }); }
  for (const s of wallStrips(flip)) { const wy = flip ? m.H - 1 - s.y : s.y; if (wy < ty0 - 1 || wy > ty1 + 1) continue; list.push({ y: (wy + 1) * T - (flip ? T : 0), strip: s }); }
  for (const e of G.ents) { if (e.x < vx0 || e.x > vx1 || e.y < vy0 || e.y > vy1) continue; if (!e.alive) continue; list.push({ y: e.y, e }); }
  list.sort((a, b) => flip ? b.y - a.y : a.y - b.y);
  for (const it of list) {
    if (it.strip) drawStrip(g, it.strip, flip);
    else if (it.w) drawWall(g, it.tx, it.ty, it.w, flip);
    else drawEnt(g, it.e);
  }
  drawFog(g, tx0, tx1, ty0, ty1, flip);
  drawProjs(g);
  drawLasers(g);
  drawParts(g, 1); drawFx(g);
  drawOverhead(g);
  drawChats(g);
  drawAim(g);
  drawParts(g, 2);
  drawMotes(g, hw, hh);
  g.restore();
  drawHUD(g, dt);
}
function upright(g, x, y, fn) { if (G.flip) { g.save(); g.translate(x, y); g.rotate(Math.PI); g.translate(-x, -y); fn(); g.restore(); } else fn(); }

function drawPads(g) {
  const ps = G.map && G.map.pads; if (!ps) return;
  for (const p of ps) { const c = Math.cos(p.a), s = Math.sin(p.a); g.fillStyle = '#2a2050'; g.beginPath(); g.ellipse(p.x, p.y, 26, 22, 0, 0, TAU); g.fill(); g.strokeStyle = '#7dffef'; g.lineWidth = 4; g.stroke();
    g.strokeStyle = '#bfffe8'; g.lineWidth = 4; g.lineCap = 'round'; for (let k = 0; k < 3; k++) { const u = (G.t * 1.3 + k / 3) % 1, d = u * 40 - 10, x = p.x + c * d, y = p.y + s * d; g.globalAlpha = Math.sin(u * Math.PI); g.beginPath(); g.moveTo(x - c * 8 - s * 10, y - s * 8 + c * 10); g.lineTo(x, y); g.lineTo(x - c * 8 + s * 10, y - s * 8 - c * 10); g.stroke(); } g.globalAlpha = 1; }
}
function drawRocks(g) {
  for (const k of G.rocks || []) {
    const y = k.y + Math.sin(G.t * 0.6 + k.s) * 10; g.save(); g.translate(k.x, y); g.rotate(k.rot + G.t * k.vr);
    g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, rad = k.r * k.sh[i]; i ? g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); } g.closePath();
    g.fillStyle = k.col; g.fill(); g.strokeStyle = '#0b0420'; g.lineWidth = 5; g.stroke();
    g.strokeStyle = 'rgba(48,240,255,0.55)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, k.r * 0.8, -2.5, -1.2); g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(k.r * 0.3, k.r * 0.2, k.r * 0.25, 0, TAU); g.fill(); g.restore();
  }
}
function drawRim(g) {
  const m = G.map, W = m.W * T, H = m.H * T, P = 2 * (W + H); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 10; i++) {
    let d = ((G.t * 260 + i * P / 10) % P), x, y; if (d < W) { x = d; y = 0; } else if ((d -= W) < H) { x = W; y = d; } else if ((d -= H) < W) { x = W - d; y = H; } else { d -= W; x = 0; y = H - d; }
    drawGlow(g, i % 2 ? '#30f0ff' : '#ff3df2', x, y, 26, 0.9);
  }
  g.globalCompositeOperation = 'source-over';
}
function floorFor() {
  if (G.mode === 'orbit' || !G.me) return MG.floor;
  const tm = G.me.team; MG.floors = MG.floors || {}; if (MG.floors[tm]) return MG.floors[tm];
  const base = MG.floor, c = mkCanvas(base.width, base.height), g = c.getContext('2d'); g.drawImage(base, 0, 0); g.translate(80, 80);
  const m = G.map, W = m.W * T, H = m.H * T;
  for (const [zt, y0] of [[0, H - 4 * T], [1, 0]]) {
    const col = zt === tm ? '#3aa0ff' : '#ff3d6e'; g.fillStyle = hexA(col, 0.17); g.fillRect(0, y0, W, 4 * T);
    g.save(); g.beginPath(); g.rect(0, y0, W, 4 * T); g.clip(); g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 12; for (let i = -12; i < W / 48 + 4; i++) { g.beginPath(); g.moveTo(i * 48, y0); g.lineTo(i * 48 + 4 * T, y0 + 4 * T); g.stroke(); } g.restore();
    const ly = zt === 0 ? y0 : y0 + 4 * T; g.strokeStyle = '#0b0420'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, ly); g.lineTo(W, ly); g.stroke(); g.strokeStyle = col; g.lineWidth = 4; g.setLineDash([22, 14]); g.stroke(); g.setLineDash([]);
  }
  return (MG.floors[tm] = c);
}
function drawGround(g, vx0, vy0, vx1, vy1) {
  const m = G.map, cx = m.W * T / 2, cy = m.H * T / 2, t = G.t;
  g.globalCompositeOperation = 'lighter';
  if (G.mode === 'uplink') {
    const st = G.zoneState, col = st === 0 ? (G.me.team === 0 ? '#3aa0ff' : '#ff3d6e') : st === 1 ? (G.me.team === 1 ? '#3aa0ff' : '#ff3d6e') : st === 2 ? '#ffd23a' : '#30f0ff';
    g.fillStyle = hexA(col, 0.1 + Math.sin(t * 4) * 0.04); g.beginPath(); g.arc(cx, cy, 2.4 * T, 0, TAU); g.fill();
    g.strokeStyle = hexA(col, 0.9); g.lineWidth = 4; g.setLineDash([20, 12]); g.lineDashOffset = -t * 40; g.beginPath(); g.arc(cx, cy, 2.4 * T, 0, TAU); g.stroke(); g.setLineDash([]);
    drawGlow(g, col, cx, cy, 120, 0.6);
    // beacon pylon
    if (!R3.ok) {
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#1a1040'; rr(g, cx - 16, cy - 70, 32, 70, 8); g.fill(); g.strokeStyle = col; g.lineWidth = 2; g.stroke();
    g.globalCompositeOperation = 'lighter'; drawGlow(g, col, cx, cy - 80, 40 + Math.sin(t * 6) * 6, 1); g.fillStyle = hexA(col, 0.15); g.fillRect(cx - 6, cy - 900, 12, 820); }
  }
  if (G.mode === 'rush') {
    g.fillStyle = hexA('#c04dff', 0.2); g.beginPath(); g.arc(cx, cy, 44, 0, TAU); g.fill();
    for (let i = 0; i < 3; i++) { g.strokeStyle = hexA('#d06bff', 0.6); g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 40 + ((t * 30 + i * 20) % 60), 0, TAU); g.stroke(); }
    const f = 1 - clamp(G.coreT / 7, 0, 1); g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 52, -Math.PI / 2, -Math.PI / 2 + f * TAU); g.stroke();
  }
  // areas
  for (const a of G.areas) {
    const f = a.t / a.life, al = Math.min(1, (1 - f) * 3) * Math.min(1, a.t * 5);
    if (a.k === 'orbital') {
      g.strokeStyle = hexA('#ff3d6e', 0.9); g.lineWidth = 4; g.beginPath(); g.arc(a.x, a.y, a.r, 0, TAU); g.stroke();
      g.fillStyle = hexA(a.col, 0.15 + f * 0.25); g.beginPath(); g.arc(a.x, a.y, a.r * f, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(a.x - 20, a.y); g.lineTo(a.x + 20, a.y); g.moveTo(a.x, a.y - 20); g.lineTo(a.x, a.y + 20); g.stroke();
      continue;
    }
    const col = a.k === 'heal' ? '#4dff9a' : a.col;
    g.fillStyle = hexA(col, 0.14 * al); g.beginPath(); g.arc(a.x, a.y, a.r, 0, TAU); g.fill();
    g.strokeStyle = hexA(col, 0.8 * al); g.lineWidth = 3; g.beginPath(); g.arc(a.x, a.y, a.r, 0, TAU); g.stroke();
    if (a.k === 'hole') { for (let i = 0; i < 4; i++) { g.strokeStyle = hexA(col, 0.5 * al); g.lineWidth = 3; g.beginPath(); g.arc(a.x, a.y, a.r * (1 - ((t * 0.8 + i / 4) % 1)), 0, TAU); g.stroke(); } g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.beginPath(); g.arc(a.x, a.y, 26 + Math.sin(t * 10) * 3, 0, TAU); g.fill(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(a.x, a.y, 28, 0, TAU); g.stroke(); }
    if (a.k === 'heal') for (let i = 0; i < 3; i++) { const an = t * 2 + i * 2.1; g.fillStyle = hexA(col, 0.8 * al); g.fillRect(a.x + Math.cos(an) * a.r * 0.6 - 2, a.y + Math.sin(an) * a.r * 0.6 - 8, 4, 16); g.fillRect(a.x + Math.cos(an) * a.r * 0.6 - 8, a.y + Math.sin(an) * a.r * 0.6 - 2, 16, 4); }
    if (a.k === 'freeze') { for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + t * 0.5; g.strokeStyle = hexA('#ffffff', 0.4 * al); g.lineWidth = 2; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x + Math.cos(an) * a.r * 0.9, a.y + Math.sin(an) * a.r * 0.9); g.stroke(); } }
  }
  // mines
  for (const p of G.projs) if (p.kind === 'mineArmed') {
    const vis = p.team === G.me.team || p.t < 0.6 || Math.hypot(G.me.x - p.x, G.me.y - p.y) < 2.5 * T; if (!vis) continue;
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#140a2a'; g.beginPath(); g.arc(p.x, p.y, 13, 0, TAU); g.fill();
    g.globalCompositeOperation = 'lighter'; const blink = Math.sin(G.t * 10 + p.x) > 0; g.strokeStyle = hexA(p.team === G.me.team ? '#3aa0ff' : '#ff3d6e', 0.9); g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 13, 0, TAU); g.stroke();
    if (blink) drawGlow(g, p.col, p.x, p.y, 16, 1);
  }
  // pickups
  if (!R3.ok) for (const p of G.picks) {
    const bob = Math.sin(G.t * 4 + p.id) * 5;
    if (p.k === 'orb') { const oc = ORBS[p.pw].c; drawGlow(g, oc, p.x, p.y - 20 + bob, 40, 0.9); g.globalCompositeOperation = 'source-over'; g.fillStyle = oc; g.strokeStyle = '#0b0420'; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y - 20 + bob, 11, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x - 3, p.y - 24 + bob, 3.5, 0, TAU); g.fill(); continue; }
    if (p.k === 'core') {
      drawGlow(g, '#c04dff', p.x, p.y - 18 + bob, 30, 0.8);
      g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(p.x, p.y + 2, 12, 5, 0, 0, TAU); g.fill();
      const s = 12; g.save(); g.translate(p.x, p.y - 18 + bob); g.rotate(G.t * 2);
      const gr = g.createLinearGradient(0, -s, 0, s); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#d06bff'); gr.addColorStop(1, '#6a1aa8');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, -s * 1.3); g.lineTo(s * 0.8, 0); g.lineTo(0, s * 1.3); g.lineTo(-s * 0.8, 0); g.closePath(); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); g.restore();
      g.globalCompositeOperation = 'lighter';
    } else {
      drawGlow(g, '#4dff9a', p.x, p.y - 18 + bob, 34, 0.9);
      g.globalCompositeOperation = 'source-over'; g.save(); g.translate(p.x, p.y - 18 + bob);
      g.fillStyle = '#0d2a1c'; rr(g, -9, -13, 18, 26, 5); g.fill(); g.strokeStyle = '#4dff9a'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#4dff9a'; g.fillRect(-4, -8, 8, 16 * (0.6 + 0.4 * Math.sin(G.t * 5))); g.restore(); g.globalCompositeOperation = 'lighter';
    }
  }
  // storm ring
  if (G.ring) {
    g.globalCompositeOperation = 'source-over';
    const R2 = G.ring; const far = (Math.max(Math.abs(vx0 - R2.x), Math.abs(vx1 - R2.x)) ** 2 + Math.max(Math.abs(vy0 - R2.y), Math.abs(vy1 - R2.y)) ** 2) > R2.r * R2.r;
    if (far) { g.fillStyle = 'rgba(120,0,60,0.32)'; g.beginPath(); g.rect(vx0, vy0, vx1 - vx0, vy1 - vy0); g.arc(R2.x, R2.y, R2.r, 0, TAU, true); g.fill('evenodd'); }
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = hexA('#ff3d6e', 0.9); g.lineWidth = 6; g.beginPath(); g.arc(G.ring.x, G.ring.y, G.ring.r, 0, TAU); g.stroke();
    g.strokeStyle = hexA('#ff9de0', 0.5); g.lineWidth = 2; g.setLineDash([30, 20]); g.lineDashOffset = G.t * 60; g.beginPath(); g.arc(G.ring.x, G.ring.y, G.ring.r - 14, 0, TAU); g.stroke(); g.setLineDash([]);
  }
  g.globalCompositeOperation = 'source-over';
  // shadows
  g.fillStyle = 'rgba(0,0,0,0.38)';
  if (!R3.ok) for (const e of G.ents) if (e.alive && (e.type !== 'b' || drawableFor(e))) { g.beginPath(); g.ellipse(e.x, e.y, e.r * (e.z ? 0.7 : 1.05), e.r * 0.42, 0, 0, TAU); g.fill(); }
}
function drawableFor(e) { return e.type !== 'b' || visibleTo(e, G.me.team); }
function drawStrip(g, s, flip) {
  if (!flip) { g.drawImage(s.c, s.ox, s.oy); return; }
  const m = G.map, W = m.W * T, H = m.H * T, cx = W - (s.ox + s.c.width / 2), cy = H - (s.oy + s.c.height / 2);
  g.save(); g.translate(cx, cy); g.rotate(Math.PI); g.drawImage(s.c, -s.c.width / 2, -s.c.height / 2); g.restore();
}
function drawWall(g, x, y, v, flip) {
  const px = x * T, py = y * T, m = G.map;
  if (v === 4) { upright(g, px + T / 2, py + T / 2, () => g.drawImage(MG.crystal, px - 10, py + T - (T + 40) - 2)); return; }
  if (v === 5) { upright(g, px + T / 2, py + T / 2, () => { g.globalAlpha = 0.85 + Math.sin(G.t * 8) * 0.1; g.drawImage(MG.temp, px - 4, py - WH - 4); g.globalAlpha = 1; }); return; }
  const below = flip ? (y > 0 ? m.t[(y - 1) * m.W + x] : 0) : (y < m.H - 1 ? m.t[(y + 1) * m.W + x] : 0);
  if (!flip) { if (below !== 1) g.drawImage(MG.wallFront, px, py + T - 30); g.drawImage(MG.wallTop, px, py - 30); if ((x * 7 + y * 13) % 6 === 0) { const on = Math.sin(G.t * 4 + x + y) > 0; g.globalCompositeOperation = 'lighter'; drawGlow(g, (x + y) % 2 ? '#ff3df2' : '#30f0ff', px + T / 2, py - 2, on ? 22 : 10, on ? 1 : 0.4); g.globalCompositeOperation = 'source-over'; } }
  else { g.save(); g.translate(px + T / 2, py + T / 2); g.rotate(Math.PI); if (below !== 1) g.drawImage(MG.wallFront, -T / 2, T / 2 - 30); g.drawImage(MG.wallTop, -T / 2, -T / 2 - 30); g.restore(); }
}
function drawFog(g, tx0, tx1, ty0, ty1, flip) {
  const m = G.map, my = G.me, B = MG.bush; if (!B) return;
  const allies = G.ents.filter(e => e.type === 'b' && e.alive && e.team === my.team);
  const tiles = [];
  for (let yy = ty0; yy <= ty1; yy++) for (let x = tx0; x <= tx1; x++) {
    const y = flip ? ty1 - (yy - ty0) : yy;
    if (m.t[y * m.W + x] !== 2) continue;
    const px = x * T + T / 2, py = y * T + T / 2;
    let a = 1; for (const e of allies) { const d = Math.hypot(e.x - px, e.y - py); if (d < 1.9 * T) a = Math.min(a, 0.3 + d / (1.9 * T) * 0.5); }
    const sw = Math.sin(G.t * 1.6 + x * 0.9 + y * 0.4) * 0.035, sq = 1 + Math.sin(G.t * 2.2 + x + y * 1.3) * 0.012 + (a < 1 ? Math.sin(G.t * 12) * 0.02 : 0);
    const up = flip ? y + 1 : y - 1, top = up < 0 || up >= m.H || m.t[up * m.W + x] !== 2;
    const dn = flip ? y - 1 : y + 1, bot = dn < 0 || dn >= m.H || m.t[dn * m.W + x] !== 2;
    tiles.push({ px, py, a, sw, sq, v: (x * 7 + y * 3) & 1, top, bot });
  }
  const put = (img, t) => { g.globalAlpha = t.a; g.save(); g.translate(t.px, t.py); if (flip) g.rotate(Math.PI); g.translate(0, T / 2 + 4); g.transform(1, 0, t.sw, 1, 0, 0); g.scale(1 / t.sq, t.sq); g.drawImage(img, -img.width / 2, -img.height + 18); g.restore(); };
  for (const t of tiles) put(B.ink, t);
  for (const t of tiles) put(t.top ? B.body : B.flat, t);
  for (const t of tiles) if (t.bot) put(B.dark, t);
  for (const t of tiles) put(t.top ? B.hi[t.v] : B.lo[t.v], t);
  g.globalAlpha = 1;
}
function drawEnt(g, e) {
  if (e.type === 'crate') return upright(g, e.x, e.y, () => drawCrate(g, e));
  if (e.type === 'd') return upright(g, e.x, e.y, () => drawTurret(g, e));
  if (e.type === 'boss') return drawBoss(g, e);
  if (!visibleTo(e, G.me.team)) return;
  const pal = palOf(e.def, e.skin);
  upright(g, e.x, e.y, () => {
    g.save(); g.translate(e.x, e.y);
    // team ring
    const tc = teamCol(e);
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = hexA(tc, 0.85); g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 30, 12, 0, 0, TAU); g.stroke();
    if (e === G.me) { g.strokeStyle = hexA(tc, 0.35); g.lineWidth = 8; g.beginPath(); g.ellipse(0, 0, 34, 14, 0, 0, TAU); g.stroke(); }
    if (e.odT > 0) { drawGlow(g, pal.c2, 0, -30, 70 + Math.sin(G.t * 20) * 6, 0.6); for (let i = 0; i < 2; i++) { const an = G.t * 8 + i * Math.PI; g.strokeStyle = hexA('#ffffff', 0.8); g.lineWidth = 2; g.beginPath(); g.ellipse(0, -30, 40, 50, an, 0, 1.2); g.stroke(); } }
    if (e.sup >= 1 && e.alive && !e.dummy) { const tc2 = '#ffd23a'; g.strokeStyle = hexA(tc2, 0.9); g.lineWidth = 4; for (let i = 0; i < 3; i++) { const a0 = G.t * 3 + i * TAU / 3; g.beginPath(); g.ellipse(0, 0, 40, 16, 0, a0, a0 + 1.3); g.stroke(); } if (Math.random() < 0.12) addP({ k: 'dot', x: e.x + rnd(-24, 24), y: e.y - rnd(0, 60), vx: 0, vy: -80, life: 0.5, c: tc2, s: 8 }); }
    g.globalCompositeOperation = 'source-over';
    if (e.mv && !e.z && Math.random() < 0.1) addP({ k: 'smoke', x: e.x + rnd(-10, 10), y: e.y + 2, vx: rnd(-25, 25), vy: rnd(-25, -5), life: 0.45, c: '#8a7ad8', s: rnd(5, 9) });
    let alpha = 1; if (e.st.cloak > 0) alpha = e.team === G.me.team ? 0.4 : 0.15; if (e.decoy && e.team === G.me.team) alpha = 0.75;
    if (e.st.spawnProt > 0) alpha *= 0.6 + Math.sin(G.t * 20) * 0.3;
    g.globalAlpha = alpha;
    const z = e.z || 0; g.translate(0, -z);
    const aim = G.flip ? e.aim + Math.PI : e.aim;
    const lean = clamp((e.vx || 0) / 900, -1, 1) * 0.14 * (G.flip ? -1 : 1); if (lean) g.rotate(lean); g.scale(1.14, 1.14);
    drawFigure(g, e.def, pal, aim, G.t + (e.idn || (e.idn = Math.random() * 10)), e.mv, { fire: e.fire, hit: Math.max(0, e.flashT) * 6 });
    g.globalAlpha = 1; if (e.flashT > 0) { g.globalCompositeOperation = 'lighter'; drawGlow(g, '#ffffff', 0, -34, 52, Math.min(0.75, e.flashT * 8)); g.globalCompositeOperation = 'source-over'; }
    // status fx
    g.globalCompositeOperation = 'lighter';
    if (e.st.shield > 0) { g.strokeStyle = hexA('#ffd23a', 0.7); g.lineWidth = 3; hexPath(g, 0, -32, 44, G.t); g.stroke(); g.fillStyle = hexA('#ffd23a', 0.08); g.fill(); }
    if (e.st.bubble > 0) { g.fillStyle = hexA('#3ad7ff', 0.12); g.strokeStyle = hexA('#3ad7ff', 0.8); g.lineWidth = 2.5; g.beginPath(); g.arc(0, -32, 48, 0, TAU); g.fill(); g.stroke(); }
    if (e.st.stun > 0) for (let i = 0; i < 3; i++) { const an = G.t * 6 + i * 2.1; drawGlow(g, '#ffd23a', Math.cos(an) * 20, -80 + Math.sin(an) * 6, 8, 1); }
    if (e.st.slow > 0) { g.strokeStyle = hexA('#9ff6ff', 0.7); g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, 26, 10, 0, 0, TAU); g.stroke(); }
    if (e.st.buff > 0) drawGlow(g, '#ff3df2', 0, -30, 50, 0.4);
    if (e.st.burn > 0 && Math.random() < 0.4) addP({ k: 'dot', x: e.x + rnd(-12, 12), y: e.y - rnd(10, 50), vx: 0, vy: -100, life: 0.35, c: '#ff8a2a', s: 12 });
    g.globalCompositeOperation = 'source-over';
    g.restore();
  });
}
function hexPath(g, x, y, r, t) { g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU + t * 0.5; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 1.1; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); }
function drawCrate(g, e) {
  g.save(); g.translate(e.x, e.y); if (e.flashT > 0) e.flashT -= 0.016;
  const hp = e.hp / e.maxHp, wob = e.flashT > 0 ? Math.sin(G.t * 70) * 3 : 0; g.translate(wob, 0);
  g.fillStyle = '#0b0420'; rr(g, -33, -72, 66, 76, 14); g.fill();
  let cg = g.createLinearGradient(0, -36, 0, 2); cg.addColorStop(0, '#3fc28a'); cg.addColorStop(1, '#1f7a5a'); g.fillStyle = cg; rr(g, -29, -38, 58, 38, 10); g.fill();
  cg = g.createLinearGradient(0, -68, 0, -34); cg.addColorStop(0, '#b8ffd8'); cg.addColorStop(1, '#5fe0a6'); g.fillStyle = cg; rr(g, -29, -68, 58, 36, 10); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.6)'; rr(g, -22, -63, 44, 5, 2.5); g.fill();
  g.fillStyle = '#0b0420'; rr(g, -9, -58, 18, 18, 5); g.fill(); g.fillStyle = '#ffd23a'; g.beginPath(); g.moveTo(2, -55); g.lineTo(-4, -48); g.lineTo(1, -48); g.lineTo(-2, -42); g.lineTo(5, -50); g.lineTo(0, -50); g.closePath(); g.fill();
  g.fillStyle = '#0b0420'; rr(g, -22, -24, 44, 9, 4.5); g.fill(); g.fillStyle = hp > 0.5 ? '#4dff9a' : hp > 0.25 ? '#ffd23a' : '#ff3d6e'; rr(g, -20, -22, 40 * hp, 5, 2.5); g.fill();
  g.globalCompositeOperation = 'lighter'; drawGlow(g, '#4dff9a', 0, -50, 34, 0.35 + Math.sin(G.t * 4) * 0.15);
  if (e.flashT > 0) drawGlow(g, '#ffffff', 0, -40, 50, 0.6);
  g.globalCompositeOperation = 'source-over'; g.restore();
}
function drawTurret(g, e) {
  g.save(); g.translate(e.x, e.y);
  g.fillStyle = '#1a1040'; g.beginPath(); g.ellipse(0, -8, 24, 12, 0, 0, TAU); g.fill(); g.strokeStyle = e.col; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#2a1f5a'; rr(g, -10, -40, 20, 32, 6); g.fill(); g.stroke();
  g.save(); g.translate(0, -40); g.rotate(G.flip ? e.aim + Math.PI : e.aim); g.fillStyle = '#3a2a7a'; rr(g, -8, -7, 34, 14, 5); g.fill(); g.strokeStyle = e.col; g.stroke(); g.restore();
  g.globalCompositeOperation = 'lighter'; drawGlow(g, e.col, 0, -40, 22 + Math.sin(G.t * 8) * 4, 0.9); g.globalCompositeOperation = 'source-over';
  g.restore();
}
function drawProjs(g) {
  g.globalCompositeOperation = 'lighter';
  g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(30,12,90,0.28)';
  for (const p of G.projs) if (p.kind !== 'mineArmed' && p.kind !== 'lob' && p.kind !== 'flame') { g.beginPath(); g.ellipse(p.x, p.y + (G.flip ? -24 : 24), Math.max(6, p.r || 8) * 1.1, Math.max(3, p.r || 8) * 0.45, 0, 0, TAU); g.fill(); }
  g.globalCompositeOperation = 'lighter';
  for (const p of G.projs) {
    if (p.kind === 'mineArmed') continue;
    if (p.kind === 'lob') {
      const sh = p.dmg || p.onLand; g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(p.x, p.y, 12, 5, 0, 0, TAU); g.fill();
      if (p.team !== G.me.team && sh && p.aoe) { g.strokeStyle = hexA('#ff3d6e', 0.6); g.lineWidth = 2; g.beginPath(); g.arc(p.tx, p.ty, p.aoe, 0, TAU); g.stroke(); }
      g.globalCompositeOperation = 'lighter';
      drawGlow(g, p.col, p.x, p.y - p.z, 26, 1); g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y - p.z, 6, 0, TAU); g.fill();
      if (Math.random() < 0.6) addP({ k: 'trail', x: p.x, y: p.y - p.z, life: 0.3, c: p.col, s: 14 });
      continue;
    }
    const a = Math.atan2(p.vy, p.vx), sp = Math.hypot(p.vx, p.vy);
    switch (p.kind) {
      case 'flame': drawGlow(g, p.c1, p.x, p.y, p.r * (1.2 + p.t * 3), 0.7); drawGlow(g, p.col, p.x, p.y, p.r * 0.8, 0.8); break;
      case 'wave': { g.save(); g.translate(p.x, p.y); g.rotate(a); g.strokeStyle = hexA(p.col, 0.9); g.lineWidth = 6; g.beginPath(); g.arc(-20, 0, p.r + 6, -0.9, 0.9); g.stroke(); g.strokeStyle = hexA('#ffffff', 0.8); g.lineWidth = 2; g.stroke(); g.restore(); drawGlow(g, p.col, p.x, p.y, p.r * 1.4, 0.4); break; }
      case 'boom': { g.save(); g.translate(p.x, p.y); g.rotate(p.spin); g.strokeStyle = hexA(p.col, 1); g.lineWidth = 4; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, 0, p.r, i * 2.1, i * 2.1 + 1.2); g.stroke(); } g.restore(); drawGlow(g, p.col, p.x, p.y, 30, 0.7); break; }
      case 'missile': { g.save(); g.translate(p.x, p.y); g.rotate(a); g.fillStyle = '#ddd'; rr(g, -18, -7, 30, 14, 6); g.fill(); g.fillStyle = p.col; g.fillRect(-18, -9, 6, 18); g.restore(); drawGlow(g, '#ff9d2e', p.x - Math.cos(a) * 24, p.y - Math.sin(a) * 24, 26, 1); smoke(p.x - Math.cos(a) * 24, p.y - Math.sin(a) * 24, 1, '#3a2a55'); break; }
      case 'drone': { drawGlow(g, p.col, p.x, p.y, 20, 0.9); g.fillStyle = '#fff'; g.save(); g.translate(p.x, p.y); g.rotate(a); g.beginPath(); g.moveTo(8, 0); g.lineTo(-6, -6); g.lineTo(-3, 0); g.lineTo(-6, 6); g.closePath(); g.fill(); g.restore(); break; }
      default: {
        const len = Math.min(40, sp * 0.026) + p.r, ca = Math.cos(a), sa = Math.sin(a), w = Math.max(5, p.r * 1.9);
        drawGlow(g, p.col, p.x, p.y, p.r * 3, 0.7);
        g.globalCompositeOperation = 'source-over'; g.lineCap = 'round';
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - ca * len, p.y - sa * len);
        g.strokeStyle = '#0b0420'; g.lineWidth = w + 5; g.stroke(); g.strokeStyle = p.col; g.lineWidth = w; g.stroke();
        g.strokeStyle = '#ffffff'; g.lineWidth = w * 0.42; g.beginPath(); g.moveTo(p.x - ca * 2, p.y - sa * 2); g.lineTo(p.x - ca * len * 0.55, p.y - sa * len * 0.55); g.stroke(); g.lineCap = 'butt';
        g.globalCompositeOperation = 'lighter';
        if (Math.random() < 0.14) addP({ k: 'trail', x: p.x - ca * len, y: p.y - sa * len, life: 0.25, c: p.col, s: w * 1.6 });
      }
    }
  }
  g.globalCompositeOperation = 'source-over';
}
function drawFx(g) {
  g.globalCompositeOperation = 'lighter';
  for (const p of PARTS) {
    const f = p.t / p.life, a = 1 - f;
    if (p.k === 'beam') {
      g.lineCap = 'round'; g.strokeStyle = hexA(p.c, a * 0.5); g.lineWidth = p.w * 2.2 * (1 - f * 0.5); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x2, p.y2); g.stroke();
      g.strokeStyle = hexA('#ffffff', a); g.lineWidth = p.w * 0.6 * (1 - f); g.stroke(); g.lineCap = 'butt';
    } else if (p.k === 'zap') {
      g.strokeStyle = hexA(p.c, a); g.lineWidth = 3; g.beginPath(); g.moveTo(p.x, p.y); const n = 7;
      for (let i = 1; i < n; i++) { const t = i / n; g.lineTo(lerp(p.x, p.x2, t) + rnd(-12, 12), lerp(p.y, p.y2, t) + rnd(-12, 12)); } g.lineTo(p.x2, p.y2); g.stroke();
      g.strokeStyle = hexA('#ffffff', a); g.lineWidth = 1; g.stroke();
    } else if (p.k === 'pillar') {
      const w = 46 * (1 - f) + 6, gr = g.createLinearGradient(0, p.y - 900, 0, p.y); gr.addColorStop(0, hexA(p.c, 0)); gr.addColorStop(1, hexA(p.c, a * 0.9));
      g.fillStyle = gr; g.fillRect(p.x - w / 2, p.y - 900, w, 900); g.fillStyle = hexA('#ffffff', a * 0.8); g.fillRect(p.x - w / 6, p.y - 900, w / 3, 900); drawGlow(g, p.c, p.x, p.y, 90 * a + 20, a);
    } else if (p.k === 'arc') {
      g.fillStyle = hexA(p.c, a * 0.35); g.beginPath(); g.moveTo(p.x, p.y); g.arc(p.x, p.y, p.r * (0.6 + f * 0.4), p.a - p.arc / 2, p.a + p.arc / 2); g.closePath(); g.fill();
      g.strokeStyle = hexA('#ffffff', a); g.lineWidth = 4 * a; g.beginPath(); g.arc(p.x, p.y, p.r * (0.6 + f * 0.4), p.a - p.arc / 2, p.a + p.arc / 2); g.stroke();
    }
  }
  g.globalCompositeOperation = 'source-over';
}
function drawOverhead(g) {
  for (const e of G.ents) {
    if (!e.alive || e.decoy && e.team !== G.me.team && false) continue;
    if (e.type === 'b' && !visibleTo(e, G.me.team)) continue;
    if (e.type === 'boss') continue;
    const y0 = e.y - (e.z || 0) - (e.type === 'b' ? 92 : e.type === 'd' ? 66 : 74);
    upright(g, e.x, e.y, () => {
      const w = e.type === 'b' ? 78 : 56, x0 = e.x - w / 2;
      const col = e.type === 'crate' ? '#4dff9a' : teamCol(e);
      if (e.type === 'b') {
        g.font = '15px "Russo One", sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#0b0420';
        const nm = e.mate ? '♦ ' + e.name : e.name; g.strokeText(nm, e.x, y0 - 8); g.fillStyle = e.mate ? '#ffd23a' : col; g.fillText(nm, e.x, y0 - 8);
      }
      g.fillStyle = '#0b0420'; rr(g, x0 - 3, y0 - 3, w + 6, 16, 6); g.fill();
      const f = clamp(e.hp / e.maxHp, 0, 1);
      const gr = g.createLinearGradient(x0, 0, x0 + w, 0); gr.addColorStop(0, mixHex(col, '#ffffff', 0.2)); gr.addColorStop(1, col);
      g.fillStyle = gr; rr(g, x0, y0, Math.max(4, w * f), 10, 4); g.fill();
      if (e.type === 'b') {
        g.font = '800 10px "Russo One", sans-serif'; g.fillStyle = '#fff'; g.fillText(Math.ceil(e.hp), e.x, y0 + 9);
        if (e === G.me) { // ammo
          const n = e.maxAmmo, sw = (w - (n - 1) * 3) / n;
          for (let i = 0; i < n; i++) { const fx = x0 + i * (sw + 3), fy = y0 + 15; g.fillStyle = 'rgba(5,1,12,0.85)'; g.fillRect(fx, fy, sw, 6); const fill = i < Math.floor(e.ammo) ? 1 : i === Math.floor(e.ammo) ? e.rl : 0; g.fillStyle = fill >= 1 ? '#ffb020' : '#7a5a20'; g.fillRect(fx, fy, sw * fill, 6); }
        }
        // badges
        let bx = e.x + w / 2 + 12;
        if (G.mode === 'hunt') { drawStar(g, bx, y0 + 4, 9, '#ffd23a'); g.fillStyle = '#05010c'; g.font = '900 10px "Russo One"'; g.fillText(e.bounty, bx, y0 + 8); }
        if (G.mode === 'rush' && e.cores) { g.fillStyle = '#d06bff'; g.font = '900 13px "Russo One"'; g.strokeText(e.cores, bx, y0 + 9); g.fillText(e.cores, bx, y0 + 9); }
        if (e.cells) { g.fillStyle = '#4dff9a'; g.font = '900 12px "Russo One"'; g.strokeText('+' + e.cells, e.x - w / 2 - 14, y0 + 9); g.fillText('+' + e.cells, e.x - w / 2 - 14, y0 + 9); }
        if (e.sup >= 1 && e.team === G.me.team) { g.globalCompositeOperation = 'lighter'; drawGlow(g, '#ffd23a', e.x, y0 - 30, 12, 0.9); g.globalCompositeOperation = 'source-over'; }
      }
    });
  }
  // respawn markers
  if (!G.me.alive && G.me.rsp > 0) upright(g, G.me.spawn.x, G.me.spawn.y, () => { g.font = '900 30px "Russo One"'; g.textAlign = 'center'; g.fillStyle = hexA('#7dffef', 0.8); g.fillText(Math.ceil(G.me.rsp), G.me.spawn.x, G.me.spawn.y - 20); });
}
function drawStar(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, rr2 = i % 2 ? r * 0.45 : r; i ? g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2) : g.moveTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } g.closePath(); g.fill(); }

// aim indicator for local player
function drawAim(g) {
  const me = G.me; if (!me || !me.alive || G.over || G.cd > 0) return;
  const sup = INP.aimMode === 'super';
  const show = sup || INP.aimMode === 'atk' || (INP.hasMouse && !INP.touchOn);
  if (!show) return;
  const a = INP.aimAng, col = sup ? '#ffd23a' : '#ffffff', alpha = INP.aimMode ? 0.32 : 0.12;
  const k = sup ? me.def.sup.k : me.def.atk.k;
  const rng = sup ? supRange(me) : atkRange(me);
  const dist = INP.aimDist != null ? clamp(INP.aimDist, T, rng) : rng;
  g.save(); g.translate(me.x, me.y); g.globalCompositeOperation = 'lighter';
  g.fillStyle = hexA(col, alpha); g.strokeStyle = hexA(col, alpha * 2);
  const lobLike = ['lob', 'mine', 'leap', 'heal', 'blackhole', 'freeze', 'orbital', 'storm', 'blink', 'rift'].includes(k);
  const area = { lob: me.def.atk.aoe, mine: 80, leap: 120, heal: 150, blackhole: 160, freeze: 150, orbital: 150, storm: 160, blink: 100, rift: 115 }[k];
  if (lobLike) {
    const tx = Math.cos(a) * dist, ty = Math.sin(a) * dist;
    g.setLineDash([10, 10]); g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(tx / 2, ty / 2 - 120, tx, ty); g.stroke(); g.setLineDash([]);
    g.beginPath(); g.arc(tx, ty, area, 0, TAU); g.fill(); g.stroke();
  } else if (k === 'cone' || k === 'stun' || k === 'flame' || (k === 'spread' && me.def.atk.sp > 0.5) || k === 'barrage') {
    const arc = k === 'cone' ? me.def.atk.arc : k === 'stun' ? 0.9 : k === 'barrage' ? 1.1 : k === 'flame' ? 0.35 : me.def.atk.sp; const r = k === 'stun' ? 6 * T : k === 'barrage' ? 7.5 * T : rng;
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, a - arc / 2, a + arc / 2); g.closePath(); g.fill(); g.stroke();
  } else if (['nova', 'shield', 'buff', 'bubble', 'rewind', 'cloak'].includes(k)) {
    const r = { nova: 180, shield: 140, buff: 220, bubble: 240, rewind: 130, cloak: 40 }[k]; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.stroke();
  } else {
    const w = k === 'laser' ? 36 : k === 'wave' ? 30 : k === 'wall' ? 20 : 12; const r = k === 'dash' ? 4.4 * T : k === 'laser' ? 11.5 * T : rng;
    g.rotate(a); g.beginPath(); rr(g, 0, -w, r, w * 2, w); g.fill(); g.stroke();
  }
  g.restore(); g.globalCompositeOperation = 'source-over';
}

// ===================== EXTRA FX / QUICK CHAT =====================
const QC = [['GG!', '#4dff9a'], ['Nice!', '#ffd23a'], ['Help!', '#ff3d6e'], ['Haha!', '#30f0ff'], ['Oops!', '#ff8a1f'], ["Let's go!", '#ff3df2']];
// ---------- PINGS: mark a spot for your team (G key at the cursor, or tap/click the minimap). Allies see a marker
// and a minimap blip, it reaches human teammates online, and bot teammates head there. Near a foe it reads as ATTACK,
// near the Orbital Cache as GRAB, otherwise GO HERE.
const PING_LIFE = 4.5, PING_K = { go: ['#30f0ff', 'GO HERE'], atk: ['#ff3d6e', 'ATTACK'], oc: ['#ffd23a', 'GRAB IT'] };
function doPing(x, y, from) {
  if (!from || !G.map || !G.on || G.over) return; const m = G.map; x = clamp(x, T / 2, m.W * T - T / 2); y = clamp(y, T / 2, m.H * T - T / 2);
  if (from === G.me) { if (G.t - (G.pingT || -9) < 0.7) return; G.pingT = G.t; if (G.net) G.pingN = [((G.pingN && G.pingN[0]) || 0) + 1, Math.round(x), Math.round(y)]; }
  let k = 'go'; if (G.oc && G.oc.ph <= 1 && Math.hypot(G.oc.x - x, G.oc.y - y) < 2.5 * T) k = 'oc';
  else for (const e of G.ents) if (e.type === 'b' && e.alive && e.team !== from.team && visibleTo(e, from.team) && Math.hypot(e.x - x, e.y - y) < 2 * T) { k = 'atk'; break; }
  G.pings = (G.pings || []).filter(p => G.t - p.t < PING_LIFE && p.who !== from); G.pings.push({ x, y, t: G.t, who: from, team: from.team, k, n: from.name });
  if (G.me && from.team === G.me.team) { AU.play('beep', k === 'atk' ? 1.3 : 1.9, 0.7); AU.play('beep', k === 'atk' ? 1.6 : 2.4, 0.5); ring(x, y, PING_K[k][0], 70, 0.5, 4); }
  // bot teammates answer the call
  for (const e of G.ents) if (e.bot && e.auth && e.alive && e !== from && e.team === from.team && e.type === 'b' && !e.decoy && !e.minion) e.bot.ping = { x, y, t: G.t };
}
function quickChat(e, i) { if (!e || (e.chat && G.t - e.chat.t < 1.2)) return; e.chat = { i, t: G.t, n: ((e.chat && e.chat.n) || 0) + 1 }; AU.play('emote', i, e.local ? 1 : 0.5 * soundFalloff(e)); }
function spawnBeam(e) { addP({ k: 'pillar', x: e.x, y: e.y, life: 0.55, c: e.local ? '#7dffef' : teamCol(e) }); ring(e.x, e.y, '#ffffff', 80, 0.35, 5); }
function drawChats(g) {
  for (const e of G.ents) {
    if (!e.chat || e.type !== 'b' || !e.alive) continue; const el = G.t - e.chat.t; if (el > (e.chat.d || 2.2) || el < 0) continue; if (!visibleTo(e, G.me.team)) continue;
    const CD = e.chat.d || 2.2, q = e.chat.txt ? [e.chat.txt, e.chat.c || '#ff3d6e'] : QC[e.chat.i] || QC[0], s = el < 0.15 ? el / 0.15 * 1.15 : el < 0.25 ? 1.15 - (el - 0.15) * 1.5 : 1, a = el > CD - 0.3 ? (CD - el) / 0.3 : 1;
    upright(g, e.x, e.y, () => { g.save(); g.translate(e.x, e.y - 150 - (e.z || 0)); g.scale(s, s); g.globalAlpha = a;
      g.font = e.chat.txt ? '16px Bungee, "Russo One"' : '22px Bungee, "Russo One"'; const w = g.measureText(q[0]).width + 30;
      g.fillStyle = '#0b0420'; rr(g, -w / 2 - 3, -22, w + 6, 44, 18); g.fill(); g.beginPath(); g.moveTo(-10, 18); g.lineTo(0, 34); g.lineTo(12, 18); g.fill();
      g.fillStyle = '#ffffff'; rr(g, -w / 2, -19, w, 38, 15); g.fill(); g.beginPath(); g.moveTo(-6, 17); g.lineTo(0, 27); g.lineTo(8, 17); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = mixHex(q[1], '#000000', 0.25); g.fillText(q[0], 0, 1); g.textBaseline = 'alphabetic'; g.restore(); });
  }
}
function drawMotes(g, hw, hh) {
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 22; i++) { const sp = 14 + (i % 5) * 7, W = hw * 2, H = hh * 2;
    const x = CAM.x - hw + ((i * 977.3 + G.t * sp * (i % 2 ? 1 : -0.6)) % W + W) % W, y = CAM.y - hh + ((i * 613.7 - G.t * sp * 0.8) % H + H) % H;
    drawGlow(g, i % 3 ? '#7dffef' : '#ff8af2', x, y, 7 + (i % 4) * 3, 0.25 + 0.2 * Math.sin(G.t * 2 + i)); }
  g.globalCompositeOperation = 'source-over';
}
// ===================== HUD =====================
function otext(g, t, x, y, size, col, sw) {
  g.font = `${size}px Bungee, "Russo One", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = sw; g.strokeStyle = '#0b0420'; g.strokeText(t, x, y + sw * 0.4); g.strokeText(t, x, y);
  const gr = g.createLinearGradient(0, y - size / 2, 0, y + size / 2); gr.addColorStop(0, mixHex(col, '#ffffff', 0.55)); gr.addColorStop(0.5, col); gr.addColorStop(1, mixHex(col, '#000000', 0.25));
  g.fillStyle = gr; g.fillText(t, x, y);
}
// broadcast-style callout: a slanted band with neon rails, a chromatic ghost on entry and a light sweep across the letters
function hype(g, txt, size, col, t) {
  g.font = `${size}px Bungee, "Russo One", sans-serif`; const w = g.measureText(txt).width, bw = w + size * 1.2, bh = size * 1.2, k = size * 0.3, ex = Math.min(1, t * 6);
  g.save(); const bgr = g.createLinearGradient(0, -bh / 2, 0, bh / 2); bgr.addColorStop(0, 'rgba(58,35,144,0.92)'); bgr.addColorStop(1, 'rgba(22,10,58,0.92)');
  g.beginPath(); g.moveTo(-bw / 2 * ex + k, -bh / 2); g.lineTo(bw / 2 * ex + k, -bh / 2); g.lineTo(bw / 2 * ex - k, bh / 2); g.lineTo(-bw / 2 * ex - k, bh / 2); g.closePath();
  g.fillStyle = bgr; g.fill(); g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#0b0420'; g.stroke(); g.restore();
  g.save(); g.shadowColor = col; g.shadowBlur = 16; g.fillStyle = col; g.fillRect(-bw / 2 * ex + k * 0.6, -bh / 2 + 4, bw * ex - k * 0.6, 4); g.fillRect(-bw / 2 * ex - k * 0.6, bh / 2 - 8, bw * ex - k * 0.6, 4); g.restore();
  // chevrons pointing in from both sides
  g.save(); g.fillStyle = col; g.strokeStyle = '#0b0420'; g.lineWidth = 2.5; for (let i = 0; i < 3; i++) { const x = -bw / 2 * ex - k - 18 - i * 20 - Math.max(0, 1 - t * 3) * 60; for (const sg of [1, -1]) { const X = x * sg; g.beginPath(); g.moveTo(X, -11); g.lineTo(X + 11 * sg, 0); g.lineTo(X, 11); g.lineTo(X - 6 * sg, 11); g.lineTo(X + 5 * sg, 0); g.lineTo(X - 6 * sg, -11); g.closePath(); g.globalAlpha = 1 - i * 0.28; g.stroke(); g.fill(); } } g.restore();
  // chromatic ghosts that snap together as it lands
  const sp = Math.max(0, 1 - t * 4) * size * 0.14; if (sp > 0.5) { g.save(); g.globalCompositeOperation = 'lighter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha *= 0.6; g.fillStyle = '#30f0ff'; g.fillText(txt, -sp, 0); g.fillStyle = '#ff3df2'; g.fillText(txt, sp, 0); g.restore(); }
  otext(g, txt, 0, 0, size, col, Math.max(8, size * 0.13));
  // a white glint sweeping across the letters
  const sw = ((t * 1.4) % 1.6) - 0.3; if (sw > -0.2 && sw < 1.2) { g.save(); g.font = `${size}px Bungee, "Russo One", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const x = -w / 2 + sw * w, lg = g.createLinearGradient(x - 40, 0, x + 40, 0); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,0.7)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.beginPath(); g.rect(x - 40, -size, 80, size * 2); g.clip(); g.fillStyle = lg; g.fillText(txt, 0, 0); g.restore(); }
}
function koPopup(big) {
  G.streak = (G.t - (G.lastKo || -99) < 7) ? (G.streak || 0) + 1 : 1; G.lastKo = G.t;
  const txt = ['KO!', 'DOUBLE KO!', 'TRIPLE KO!', 'RAMPAGE!', 'UNSTOPPABLE!'][Math.min(4, G.streak - 1)];
  G.pops.push({ txt, c: ['#ffd23a', '#30f0ff', '#ff3df2', '#ff8a1f', '#ff3d6e'][Math.min(4, G.streak - 1)], t: 0, life: 1.6, size: 64 + Math.min(4, G.streak - 1) * 8 });
  if (G.streak > 1) AU.play('reveal', G.streak);
}
const TIPS = ['WASD to move · mouse to aim · click to fire · SPACE auto-aims at the nearest foe', 'Hits charge your SUPER: press E or right-click to unleash it', 'Press SHIFT to Rift Dash: a quick hop that dodges every hit', 'Duck into bushes to vanish from sight, and use walls as cover', 'Upgrade pilots to Power 7 to unlock Tech gadgets (press Q)'];
const TIPS_T = ['Left stick moves · drag the right stick to aim · tap it to auto-fire', 'Hits charge your SUPER: drag the gold button to aim it, tap to auto-cast', 'Tap the » button to Rift Dash: a quick hop that dodges every hit', 'Duck into bushes to vanish from sight, and use walls as cover', 'Upgrade pilots to Power 7 to unlock a Tech gadget button'];
function drawSupCine(g, dt) {
  const c = G.supCine; if (!c) return; if (G.over) { G.supCine = null; return; } c.t += dt; const L = 1.05; if (c.t > L) { G.supCine = null; return; }
  const inn = Math.min(1, c.t / 0.16), out = c.t > L - 0.22 ? (c.t - (L - 0.22)) / 0.22 : 0, e = 1 - Math.pow(1 - inn, 3), h = Math.min(70, VH * 0.1);
  g.save();
  if (c.t < 0.12) { g.fillStyle = hexA(c.c, 0.22 * (1 - c.t / 0.12)); g.fillRect(0, 0, VW, VH); }
  // anime speed lines rushing in on the caster
  if (c.t < 0.6) { const me = G.me, pp = R3.ok && me ? R3.proj(me.x, 1, me.y) : { x: VW / 2, y: VH / 2 }, a = Math.min(1, (0.6 - c.t) / 0.25) * Math.min(1, c.t / 0.05), R0 = Math.min(VW, VH) * (0.22 + c.t * 0.25), R1 = Math.hypot(VW, VH);
    g.save(); g.translate(pp.x, pp.y); g.globalAlpha = a * 0.75;
    for (let i = 0; i < 44; i++) { const h = Math.sin(i * 91.7) * 43758.5, f = h - Math.floor(h), an = i / 44 * TAU + f * 0.12 + Math.floor(c.t * 30) * 0.013, w = 0.004 + f * 0.012, r0 = R0 * (0.85 + f * 0.6);
      g.fillStyle = i % 3 ? '#ffffff' : mixHex(c.c, '#ffffff', 0.4); g.beginPath(); g.moveTo(Math.cos(an) * r0, Math.sin(an) * r0); g.lineTo(Math.cos(an - w) * R1, Math.sin(an - w) * R1); g.lineTo(Math.cos(an + w) * R1, Math.sin(an + w) * R1); g.closePath(); g.fill(); }
    g.restore(); }
  g.translate(VW / 2 + (1 - e) * -VW * 1.2 + out * VW * 1.2, VH * 0.3); g.rotate(-0.07);
  g.fillStyle = '#0b0420'; g.fillRect(-VW, -h / 2 - 6, VW * 2, h + 12);
  const gr = g.createLinearGradient(-VW / 2, 0, VW / 2, 0); gr.addColorStop(0, hexA(c.c1, 0)); gr.addColorStop(0.25, c.c1); gr.addColorStop(0.75, c.c); gr.addColorStop(1, hexA(c.c, 0)); g.fillStyle = gr; g.fillRect(-VW, -h / 2, VW * 2, h);
  g.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 9; i++) { const x = ((i * 173 + c.t * 1600) % (VW * 1.6)) - VW * 0.8, y = -h / 2 + 6 + (i * 37) % (h - 12); g.fillRect(x, y, 60 + (i % 3) * 40, 3); }
  g.font = `${Math.round(h * 0.22)}px "Russo One"`; g.textAlign = 'center'; g.fillStyle = '#0b0420'; g.fillText(`${c.p.toUpperCase()} · SUPER`, 0, -h * 0.27);
  otext(g, c.n.toUpperCase() + '!', 0, h * 0.1, Math.round(h * 0.52), '#ffffff', 8);
  // the pilot bursts out of the banner
  if (c.d) { const pin = Math.min(1, Math.max(0, (c.t - 0.05) / 0.18)), pe = pin < 1 ? 1 - Math.pow(1 - pin, 3) * (1 + 1.7 * (1 - pin)) : 1, ps = h * 0.034 * (0.6 + pe * 0.55), px = -Math.min(VW * 0.36, 380) - (1 - pin) * 200;
    g.save(); g.translate(px, h * 0.62); g.rotate(0.07); g.scale(ps, ps);
    g.globalCompositeOperation = 'lighter'; drawGlow(g, c.c, 0, -55, 90, 0.7); g.globalCompositeOperation = 'source-over';
    g.drawImage(figSnap(c.d, c.sk || 0, 2), -66, -122, 132, 132); g.restore(); }
  g.restore();
}
// the Orbital Cache, when it is off screen: a gold chevron on the edge of the view pointing the way, with the distance
// threat arrows: enemies you could see but who are off screen (behind you, usually) get a red marker on the
// edge of the view with their face, pulsing harder the closer they are; only foes you're allowed to see
// camera affordances: a glowing chevron sweep while the cursor is orbiting the view from a screen edge,
// and a recenter button under the minimap whenever the view is turned away from its home angle
function drawCamUI(g) {
  if (!R3.ok || !G.me) return; const ek = R3.edgeK || 0;
  if (Math.abs(ek) > 0.04) { const side = ek > 0 ? 1 : -1, a = Math.min(1, Math.abs(ek) * 1.4), x = side > 0 ? VW - 26 : 26, y = VH / 2; g.save(); g.globalAlpha = a;
    const gr = g.createLinearGradient(side > 0 ? VW : 0, 0, side > 0 ? VW - 90 : 90, 0); gr.addColorStop(0, 'rgba(125,255,239,0.35)'); gr.addColorStop(1, 'rgba(125,255,239,0)'); g.fillStyle = gr; g.fillRect(side > 0 ? VW - 90 : 0, 70, 90, VH - 130);
    g.strokeStyle = '#7dffef'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'; for (let i = 0; i < 3; i++) { const o = ((G.t * 2.2 + i / 3) % 1), xx = x - side * o * 26; g.globalAlpha = a * (1 - o) * 0.9; g.beginPath(); g.moveTo(xx - side * 9, y - 16); g.lineTo(xx, y); g.lineTo(xx - side * 9, y + 16); g.stroke(); }
    g.restore(); }
  const u = INP.camU || 0, off = Math.abs(Math.atan2(Math.sin(u), Math.cos(u))); const r = G.miniR;
  if (off > 0.35 && r && !G.over) { const cx = r.x0 + 16, cy = r.y0 + r.h + 26; BTN.rec = { cx, cy, r: 15 }; g.save(); g.fillStyle = 'rgba(11,4,32,0.82)'; g.beginPath(); g.arc(cx, cy, 15, 0, TAU); g.fill(); g.strokeStyle = '#7dffef'; g.lineWidth = 2; g.stroke();
    g.translate(cx, cy); g.rotate(-u); g.fillStyle = '#7dffef'; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 4); g.lineTo(0, 1); g.lineTo(-6, 4); g.closePath(); g.fill(); g.restore();
    g.font = '700 11px "Baloo 2"'; g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillText('Recenter', cx + 21, cy + 4); } else BTN.rec = null;
}
function drawThreats(g) {
  const me = G.me; if (!me || !me.alive || !R3.ok || G.over || G.cd > 0) return; const L = [];
  for (const e of G.ents) { if (e.type !== 'b' || !e.alive || e.team === me.team || e.decoy || !visibleTo(e, me.team)) continue; const d = Math.hypot(e.x - me.x, e.y - me.y); if (d > 16 * T) continue;
    const p = R3.proj(e.x, 0.9, e.y), m = 40, inside = p.ok && p.x > m && p.x < VW - m && p.y > 80 && p.y < VH - 60; if (!inside) L.push([d, e, p]); }
  L.sort((a, b) => a[0] - b[0]); const cx = VW / 2, cy = VH / 2;
  for (let i = 0; i < Math.min(4, L.length); i++) { const [d, e, p] = L[i]; let dx = p.x - cx, dy = p.y - cy; if (!p.ok) { dx = -dx; dy = -dy; } const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const k = Math.min((VW / 2 - 44) / Math.max(1e-3, Math.abs(dx)), (VH / 2 - 84) / Math.max(1e-3, Math.abs(dy))), x = cx + dx * k, y = cy + dy * k, a = Math.atan2(dy, dx);
    const near = clamp(1 - d / (16 * T), 0, 1), pu = 1 + Math.max(0, Math.sin(G.t * (6 + near * 8))) * 0.12 * (0.4 + near), r = (18 + near * 8) * pu, hot = G.t - (e.lastAtk || -9) < 0.6;
    g.save(); g.translate(x, y); g.globalAlpha = 0.55 + near * 0.45;
    g.fillStyle = hot ? '#ff3d6e' : 'rgba(255,61,110,0.85)'; g.rotate(a); g.beginPath(); g.moveTo(r + 13, 0); g.lineTo(r + 1, -9); g.lineTo(r + 1, 9); g.closePath(); g.fill(); g.rotate(-a);
    g.fillStyle = 'rgba(11,4,32,0.85)'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.lineWidth = hot ? 4 : 3; g.strokeStyle = '#ff3d6e'; g.stroke();
    g.font = `${Math.round(r)}px "Lilita One", "Baloo 2"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ff9db5'; g.fillText((e.def.name || '?')[0], 0, 1); g.textBaseline = 'alphabetic';
    g.save(); g.beginPath(); g.arc(0, 0, r - 2, 0, TAU); g.clip(); g.drawImage(figSnap(e.def, e.skin || 0, 2), -r * 1.15, -r * 1.55, r * 2.3, r * 2.3); g.restore();
    g.font = '700 10px "Baloo 2"'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = '#0b0420'; g.lineWidth = 3; const tt = Math.round(d / T) + 'm'; g.strokeText(tt, 0, r + 12); g.fillText(tt, 0, r + 12);
    g.restore(); }
}
// Comet Ball: an edge arrow toward the comet while it's off screen, in the colour of whoever has it
function drawBallArrow(g) {
  const b = G.ball, me = G.me; if (!b || b.gone || !me || !R3.ok || b.h === me) return; const p = R3.proj(b.x, 0.4, b.y); if (!p) return;
  const m = 46, inside = p.ok && p.x > m && p.x < VW - m && p.y > 90 && p.y < VH - 70; if (inside) return;
  const cx = VW / 2, cy = VH / 2; let dx = p.x - cx, dy = p.y - cy; if (!p.ok) { dx = -dx; dy = -dy; } const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  const k = Math.min((VW / 2 - m) / Math.max(1e-3, Math.abs(dx)), (VH / 2 - 80) / Math.max(1e-3, Math.abs(dy))), x = cx + dx * k, y = cy + dy * k, a = Math.atan2(dy, dx), col = b.h ? (b.h.team === me.team ? '#3aa0ff' : '#ff3d6e') : '#ffb43a';
  g.save(); g.translate(x, y); g.fillStyle = 'rgba(11,4,32,0.75)'; g.beginPath(); g.arc(0, 0, 19, 0, TAU); g.fill(); g.strokeStyle = col; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, 0, 12, 5, G.t * 3, 0, TAU); g.stroke();
  g.fillStyle = col; g.rotate(a); g.beginPath(); g.moveTo(29, 0); g.lineTo(21, -7); g.lineTo(21, 7); g.closePath(); g.fill(); g.restore();
}
function drawOcArrow(g) {
  const c = G.oc, me = G.me; if (!c || c.ph > 1 || !me || !me.alive || !R3.ok) return; const p = R3.proj(c.x, 0.5, c.y); if (!p) return;
  const m = 46, inside = p.ok && p.x > m && p.x < VW - m && p.y > 90 && p.y < VH - 70; if (inside) return;
  const cx = VW / 2, cy = VH / 2; let dx = p.x - cx, dy = p.y - cy; if (!p.ok) { dx = -dx; dy = -dy; } const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  const k = Math.min((VW / 2 - m) / Math.max(1e-3, Math.abs(dx)), (VH / 2 - 80) / Math.max(1e-3, Math.abs(dy))), x = cx + dx * k, y = cy + dy * k, a = Math.atan2(dy, dx), pu = 1 + Math.sin(G.t * 8) * 0.08;
  g.save(); g.translate(x, y); g.scale(pu, pu); g.fillStyle = 'rgba(11,4,32,0.75)'; g.beginPath(); g.arc(0, 0, 21, 0, TAU); g.fill(); g.strokeStyle = '#ffd23a'; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = '#ffd23a'; g.beginPath(); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU - Math.PI / 2, r = i % 2 ? 4 : 9.5; g.lineTo(Math.cos(q) * r, Math.sin(q) * r - 2); } g.closePath(); g.fill();
  g.rotate(a); g.beginPath(); g.moveTo(31, 0); g.lineTo(23, -7); g.lineTo(23, 7); g.closePath(); g.fill(); g.restore();
  g.font = '800 10px "Russo One"'; g.textAlign = 'center'; g.fillStyle = '#ffe9a8'; g.fillText(Math.round(Math.hypot(c.x - me.x, c.y - me.y) / T) + 'm', x, y + 14);
}
// Void Wraith: a purple edge arrow toward the neutral giant (or where it is about to rise) while it's off screen
function drawWrArrow(g) {
  const W = G.wr && G.wr.alive ? G.wr : null, q = W || (G.wrS && !G.wrBless && G.t < (G.wrSt || 0) + 9 ? G.wrS : null), me = G.me; if (!q || !me || !me.alive || !R3.ok) return; const p = R3.proj(q.x, 0.8, q.y); if (!p) return;
  const m = 46, inside = p.ok && p.x > m && p.x < VW - m && p.y > 90 && p.y < VH - 70; if (inside) return;
  const cx = VW / 2, cy = VH / 2; let dx = p.x - cx, dy = p.y - cy; if (!p.ok) { dx = -dx; dy = -dy; } const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  const k = Math.min((VW / 2 - m) / Math.max(1e-3, Math.abs(dx)), (VH / 2 - 80) / Math.max(1e-3, Math.abs(dy))), x = cx + dx * k, y = cy + dy * k, a = Math.atan2(dy, dx), pu = 1 + Math.sin(G.t * 6) * 0.07;
  g.save(); g.translate(x, y); g.scale(pu, pu); g.fillStyle = 'rgba(11,4,32,0.8)'; g.beginPath(); g.arc(0, 0, 21, 0, TAU); g.fill(); g.strokeStyle = '#b46aff'; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = '#d8b4ff'; g.beginPath(); g.moveTo(-9, 7); g.lineTo(-6, -6); g.quadraticCurveTo(0, -12, 6, -6); g.lineTo(9, 7); g.lineTo(4, 3); g.lineTo(0, 8); g.lineTo(-4, 3); g.closePath(); g.fill(); g.fillStyle = '#2a0a4a'; g.fillRect(-4, -4, 2.5, 3); g.fillRect(1.5, -4, 2.5, 3);
  g.fillStyle = '#b46aff'; g.rotate(a); g.beginPath(); g.moveTo(31, 0); g.lineTo(23, -7); g.lineTo(23, 7); g.closePath(); g.fill(); g.restore();
  if (W) { g.fillStyle = 'rgba(11,4,32,0.8)'; g.fillRect(x - 18, y + 24, 36, 4); g.fillStyle = '#b46aff'; g.fillRect(x - 18, y + 24, 36 * W.hp / W.maxHp, 4); }
}
// ping labels over the arena (and a chevron on the screen edge when the spot is out of view)
// scoreboard: hold Tab (or tap the score bar on touch) for every pilot's takedowns, deaths, damage and Super
// team resonance card: the elemental bond of each team, shown through the countdown and into the fight
function drawRes(g, a, mini) {
  const R = G.res && G.me && G.res[G.me.team]; if (!R || a <= 0) return; const E = G.res[1 - (G.me.team || 0)];
  g.save(); g.globalAlpha = Math.max(0, Math.min(1, a)); g.textAlign = 'center'; g.textBaseline = 'middle';
  const cx = VW / 2, cy = mini ? VH * 0.7 : VH * 0.42 + 158, w = Math.min(VW - 24, mini ? 360 : 460), h = mini ? 54 : 46 + R.lines.length * 19 + (E ? 22 : 0);
  const c1 = EL[R.els[0]].c, c2 = EL[R.els[R.els.length - 1]].c, gr = g.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  gr.addColorStop(0, c1 + '55'); gr.addColorStop(0.5, 'rgba(14,6,34,0.86)'); gr.addColorStop(1, c2 + '55');
  g.fillStyle = gr; g.beginPath(); g.roundRect(cx - w / 2, cy - 24, w, h, 14); g.fill(); g.strokeStyle = c1 + 'aa'; g.lineWidth = 1.5; g.stroke();
  // element orbs
  const n = R.els.length; for (let i = 0; i < n; i++) { const el = EL[R.els[i]], ox = cx - w / 2 + 26 + i * 18, oy = cy; const rg = g.createRadialGradient(ox - 3, oy - 3, 1, ox, oy, 10); rg.addColorStop(0, el.c2); rg.addColorStop(1, el.c); g.fillStyle = rg; g.beginPath(); g.arc(ox, oy, 8, 0, 6.283); g.fill(); g.strokeStyle = '#0008'; g.lineWidth = 1; g.stroke(); }
  g.font = '700 11px "Russo One"'; g.fillStyle = 'rgba(255,255,255,0.65)'; g.fillText(mini ? 'RESONANCE ACTIVE' : 'TEAM RESONANCE', cx, cy - 11);
  const tg = g.createLinearGradient(cx - 120, 0, cx + 120, 0); tg.addColorStop(0, EL[R.els[0]].c2); tg.addColorStop(1, c2);
  g.font = `700 ${(mini ? 17 : 19) * (R.name.length > 20 ? 0.74 : 1)}px "Russo One"`; g.fillStyle = tg; g.shadowColor = c1; g.shadowBlur = 10; g.fillText(R.name.toUpperCase(), cx, cy + 8, w - 90); g.shadowBlur = 0;
  if (!mini) { g.font = '600 13px "Baloo 2"'; g.fillStyle = '#e8e4ff'; R.lines.forEach((l, i) => g.fillText(l, cx, cy + 30 + i * 19, w - 30));
    if (E) { g.font = '600 12px "Baloo 2"'; g.fillStyle = '#ff9ab0'; g.fillText(`Enemy bond: ${E.name}`, cx, cy + 30 + R.lines.length * 19 + 4, w - 30); } }
  g.restore();
}
function drawScoreboard(g) {
  const me = G.me; if (!me || G.over || !(INP.keys.tab || G.sbOpen)) return;
  const pl = G.ents.filter(e => e.type === 'b' && !e.decoy && !e.minion && !e.dummy), solo = G.mode === 'orbit';
  const teams = solo ? [pl.slice().sort((a, b) => (b.alive - a.alive) || b.kills - a.kills || b.dmgDone - a.dmgDone)] : [me.team, 1 - me.team].map(t => pl.filter(e => e.team === t).sort((a, b) => b.kills - a.kills || b.dmgDone - a.dmgDone));
  const rowH = solo ? 34 : 50, n = Math.max(1, ...teams.map(t => t.length)), W = Math.min(VW - 24, solo ? 560 : 880), cw = solo ? W : (W - 16) / 2, H = 64 + n * rowH + 14;
  const x0 = VW / 2 - W / 2, y0 = Math.max(70, VH / 2 - H / 2), kf = v => v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1) + 'K' : String(Math.round(v));
  g.save(); g.fillStyle = 'rgba(3,0,12,0.45)'; g.fillRect(0, 0, VW, VH);
  teams.forEach((L, ti) => { const x = x0 + ti * (cw + 16), mine = solo || ti === 0, tc = solo ? '#ffd23a' : mine ? '#3aa0ff' : '#ff3d6e';
    g.fillStyle = 'rgba(8,3,24,0.9)'; rr(g, x, y0, cw, H, 16); g.fill(); g.strokeStyle = tc; g.lineWidth = 3; g.stroke();
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '400 18px Bungee'; g.fillStyle = tc; g.fillText(solo ? 'PILOTS' : mine ? 'YOUR TEAM' : 'ENEMY TEAM', x + 16, y0 + 24);
    if (!solo && G.score) { g.textAlign = 'right'; g.fillStyle = '#fff'; g.fillText(String(G.mode === 'uplink' ? Math.floor(G.prog[ti === 0 ? me.team : 1 - me.team]) + '%' : G.score[ti === 0 ? me.team : 1 - me.team]), x + cw - 16, y0 + 24); }
    g.font = '800 11px "Russo One"'; g.fillStyle = '#b9a8ff'; g.textAlign = 'center'; const cK = x + cw - 150, cD = x + cw - 108, cG = x + cw - 58;
    g.fillText('KO', cK, y0 + 50); g.fillText('DOWN', cD, y0 + 50); g.fillText('DMG', cG, y0 + 50);
    L.forEach((e, i) => { const y = y0 + 64 + i * rowH, cy = y + rowH / 2, ps = rowH - 8, pal = palOf(e.def, e.skin);
      if (e === me) { g.fillStyle = hexA(tc, 0.18); rr(g, x + 6, y + 1, cw - 12, rowH - 2, 10); g.fill(); }
      g.globalAlpha = e.alive ? 1 : 0.45; g.save(); rr(g, x + 12, y + 4, ps, ps, 8); g.clip(); g.fillStyle = hexA(pal.c1, 0.35); g.fillRect(x + 12, y + 4, ps, ps); g.drawImage(figSnap(e.def, e.skin, 1), x + 12 - ps * 0.12, y + 4 - ps * 0.05, ps * 1.25, ps * 1.25); g.restore();
      g.textAlign = 'left'; g.font = `400 ${solo ? 13 : 15}px Bungee`; g.fillStyle = e === me ? '#7dffef' : '#fff'; g.fillText(String(e.name).replace(' [BOT]', '').slice(0, 14), x + 20 + ps, solo ? cy : cy - 8);
      if (!solo) { g.font = '700 11px "Baloo 2"'; g.fillStyle = pal.c2; g.fillText(e.def.name + (e.alive ? '' : e.rsp > 0 ? ` · back in ${Math.ceil(e.rsp)}` : ' · down'), x + 20 + ps, cy + 10); }
      if (e.sup >= 1 && e.alive && (mine || solo)) drawStar(g, x + cw - 186, cy, 8, '#ffd23a');
      if (e.augL && e.augL.length && !solo) { g.save(); g.translate(x + cw - 228 - (e.augL.length - 1) * 7.5, cy + 3); augPlate(g, e, -6); g.restore(); }
      g.textAlign = 'center'; g.font = '800 15px "Russo One"'; g.fillStyle = '#fff'; g.fillText(String(e.kills || 0), cK, cy); g.fillStyle = '#ff8aa8'; g.fillText(String(e.deaths || 0), cD, cy); g.fillStyle = '#ffd23a'; g.fillText(kf(e.dmgDone || 0), cG, cy);
      g.globalAlpha = 1; }); });
  g.textAlign = 'center'; g.font = '700 12px "Baloo 2"'; g.fillStyle = '#b9a8ff'; g.fillText(INP.touchOn ? 'Tap anywhere to close' : 'Release Tab to close', VW / 2, y0 + H + 16);
  g.restore();
}
function drawPings(g) {
  if (!G.pings || !G.me || !R3.ok) return;
  for (const p of G.pings) { const f = (G.t - p.t) / PING_LIFE; if (f >= 1 || p.team !== G.me.team) continue; const q = R3.proj(p.x, 1.6, p.y), col = PING_K[p.k][0], a = f > 0.8 ? (1 - f) / 0.2 : 1, pop = Math.min(1, (G.t - p.t) * 6);
    let x = q.x, y = q.y, edge = !q.ok || x < 30 || x > VW - 30 || y < 80 || y > VH - 60; if (edge) { const dx = (q.ok ? q.x : -q.x) - VW / 2, dy = (q.ok ? q.y : -q.y) - VH / 2, L = Math.hypot(dx, dy) || 1, k = Math.min((VW / 2 - 40) / Math.max(1e-3, Math.abs(dx / L)), (VH / 2 - 90) / Math.max(1e-3, Math.abs(dy / L))); x = VW / 2 + dx / L * k; y = VH / 2 + dy / L * k; }
    g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(pop, pop); g.font = '800 11px "Russo One"'; g.textAlign = 'center'; const lab = PING_K[p.k][1], tw = g.measureText(lab).width + 16;
    g.fillStyle = 'rgba(11,4,32,0.8)'; rr(g, -tw / 2, -28, tw, 18, 9); g.fill(); g.strokeStyle = col; g.lineWidth = 2; g.stroke(); g.fillStyle = col; g.fillText(lab, 0, -15);
    g.font = '700 9px "Baloo 2"'; g.fillStyle = '#ffffffcc'; g.fillText(p.who === G.me ? 'you' : p.n, 0, -1); g.restore(); }
}
function drawPops(g, dt) {
  G.pops = (G.pops || []).filter(p => (p.t += dt) < p.life);
  // stack pops that share a slot: newer ones take the slot, older ones slide up out of the way (only the newest 3 per slot show)
  const pst = {}; for (let i = G.pops.length - 1; i >= 0; i--) { const p = G.pops[i], k = (p.y || 0) + (p.small ? 's' : 'b'), o = pst[k] || { y: 0, n: 0 }; p.so = o.y; p.sn = o.n; const h = p.small ? p.size * 1.25 : p.size * (p.sub ? 1.5 : 1.2); o.y += h * Math.min(1, p.t / 0.15); o.n++; pst[k] = o; p.sy = lerp(p.sy == null ? p.so : p.sy, p.so, Math.min(1, dt * 14)); }
  G.pops.forEach((p, i) => { if (p.sn >= 3) return;
    const f = p.t / p.life, s = f < 0.12 ? 0.3 + f / 0.12 * 0.9 : f < 0.2 ? 1.2 - (f - 0.12) / 0.08 * 0.2 : 1;
    g.save(); g.globalAlpha = (f > 0.75 ? 1 - (f - 0.75) / 0.25 : 1) * (p.sn ? 0.85 : 1); g.translate(VW / 2, VH * (p.y || (p.small ? 0.7 : 0.24)) - (p.sy || 0) - (f > 0.75 ? (f - 0.75) * 120 : 0)); g.scale(s, s); g.rotate(-0.05);
    if (p.small) otext(g, p.txt, 0, 0, p.size, p.c, 8); else { g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + p.t * 2; g.fillStyle = hexA(p.c, 0.12); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 170, a, a + 0.13); g.closePath(); g.fill(); } g.globalCompositeOperation = 'source-over'; hype(g, p.txt, p.size * 0.78, p.c, p.t); } if (p.sub) otext(g, p.sub, 0, p.size * 0.78, p.size * 0.4, '#ffffff', 6); g.restore();
  });
}
// a pilot rendered once into a small bitmap (3D renders cost a GPU readback, so never do them per frame)
const FIGS = new Map();
const FIGQ = []; let figEmpty = null;
function figSnap(d, skin, sc, now) {
  sc = sc || 1; skin = skin || 0; const k = d.id + '|' + skin + '|' + sc; let c = FIGS.get(k); if (c) return c;
  // mid-match: never stall a frame on a 3D render; hand back a blank and bake it between frames
  if (G.on && !now) { if (!FIGQ.some(q => q[3] === k)) { FIGQ.push([d, skin, sc, k]); if (FIGQ.length === 1) figPump(); } return figEmpty || (figEmpty = mkCanvas(2, 2)); }
  c = mkCanvas(132 * sc, 132 * sc); const q = c.getContext('2d'); q.scale(sc, sc); q.translate(66, 122); try { drawFigure(q, d, palOf(d, skin), -0.3, 0.4, 0, {}); } catch (e) { }
  FIGS.set(k, c); if (FIGS.size > 60) FIGS.delete(FIGS.keys().next().value); return c;
}
function figPump() { (window.requestIdleCallback || (f => setTimeout(f, 60)))(() => { const q = FIGQ.shift(); if (q) figSnap(q[0], q[1], q[2], 1); if (FIGQ.length) setTimeout(figPump, 120); }, { timeout: 500 }); }
// greyed copy for knocked-out faces (canvas filters are slow per frame, so bake them once)
function figGrey(d, skin) {
  skin = skin || 0;
  const k = d.id + '|' + skin + '|g'; let c = FIGS.get(k); if (c) return c;
  const src = figSnap(d, skin); if (src === figEmpty) return src; c = mkCanvas(src.width, src.height); const q = c.getContext('2d'); q.filter = 'grayscale(1) brightness(.75)'; q.drawImage(src, 0, 0); FIGS.set(k, c); return c;
}
// bake every pilot in the match while the loading card is still up, so the first takedown never stalls a frame
function warmFigs() { for (const e of G.ents) if (e.type === 'b' && e.def && !e.minion) { figSnap(e.def, e.skin || 0, 1, 1); figGrey(e.def, e.skin || 0); if (e === G.me || e.team === (G.me && G.me.team)) figSnap(e.def, e.skin || 0, 2, 1); } }
function cineBars(g) { if (!(G.barK > 0.004)) return; const h = Math.round(Math.min(VH * 0.09, 72) * G.barK); g.fillStyle = '#07021a'; g.fillRect(0, 0, VW, h); g.fillRect(0, VH - h, VW, h); g.fillStyle = 'rgba(255,210,58,0.4)'; g.fillRect(0, h, VW, 2); g.fillRect(0, VH - h - 2, VW, 2); }
function drawVS(g) {
  const me = G.me, el = 5.4 - G.cd, inF = clamp(el / 0.45, 0, 1), ease = 1 - Math.pow(1 - inF, 3), out = clamp((3.5 - G.cd) / 0.3, 0, 1);
  g.save(); g.globalAlpha = 1 - out;
  g.fillStyle = 'rgba(3,0,12,0.16)'; g.fillRect(0, 0, VW, VH);
  const teams = [me.team, 1 - me.team].map(t => G.ents.filter(e => e.type === 'b' && e.team === t));
  const cols = [['#3aa0ff', '#0a2a7a'], ['#ff3d6e', '#7a0a2a']];
  for (let side = 0; side < 2; side++) {
    const dir = side ? 1 : -1, off = (1 - ease) * VW * 0.7 * dir;
    g.save(); g.translate(off, 0);
    const gr = g.createLinearGradient(side ? VW : 0, 0, VW / 2, 0); gr.addColorStop(0, cols[side][1]); gr.addColorStop(1, cols[side][0]);
    g.fillStyle = gr; g.beginPath();
    if (!side) { g.moveTo(0, 0); g.lineTo(VW * 0.4, 0); g.lineTo(VW * 0.28, VH); g.lineTo(0, VH); } else { g.moveTo(VW, 0); g.lineTo(VW * 0.72, 0); g.lineTo(VW * 0.6, VH); g.lineTo(VW, VH); }
    g.closePath(); g.fill(); g.strokeStyle = '#0b0420'; g.lineWidth = 8; g.stroke();
    g.save(); g.clip(); g.globalAlpha = 0.12; g.fillStyle = '#fff'; for (let i = -20; i < 40; i++) { g.fillRect(i * 40 + (G.t * 60 % 40), 0, 14, VH); } g.restore();
    const list = teams[side], n = list.length, sz = Math.min(VH * 0.0042, VW * 0.0022) * 0.78;
    list.forEach((e, i) => {
      const x = side ? VW * (0.735 + i * 0.1) : VW * (0.265 - i * 0.1), y = VH * 0.62 + (i === 1 ? -VH * 0.05 : 0) + Math.sin(G.t * 3 + i) * 4;
      g.save(); g.translate(x, y); g.scale(sz * 1.4, sz * 1.4);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(0, 2, 30, 9, 0, 0, TAU); g.fill();
      g.scale(side ? -1 : 1, 1); g.drawImage(figSnap(e.def, e.skin), -66, -122); g.restore();
      g.font = `${Math.round(15 + sz * 4)}px "Russo One"`; g.textAlign = 'center'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#0b0420';
      g.strokeText(e.name, x, y + 34); g.fillStyle = e === me ? '#7dffef' : '#fff'; g.fillText(e.name, x, y + 34);
      g.font = '13px "Russo One"'; g.lineWidth = 4; g.strokeText(e.def.name + ' · P' + e.lvl, x, y + 54); g.fillStyle = palOf(e.def, e.skin).c1; g.fillText(e.def.name + ' · P' + e.lvl, x, y + 54);
    });
    g.restore();
  }
  // VS emblem
  const vs = clamp((el - 0.35) / 0.25, 0, 1), sc = vs < 1 ? 2.5 - vs * 1.5 : 1 + Math.sin(G.t * 10) * 0.03;
  if (vs > 0) {
    g.save(); g.translate(VW / 2 + (Math.random() - 0.5) * (1 - vs) * 20, VH * 0.42); g.scale(sc, sc); g.rotate(-0.08);
    g.globalCompositeOperation = 'lighter'; drawGlow(g, '#ffd23a', 0, 0, 160, 0.8); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#ffd23a'; g.strokeStyle = '#0b0420'; g.lineWidth = 6; g.beginPath(); g.moveTo(-20, -120); g.lineTo(30, -20); g.lineTo(0, -14); g.lineTo(26, 110); g.lineTo(-30, 0); g.lineTo(0, -6); g.closePath(); g.stroke(); g.fill();
    otext(g, 'VS', 0, 0, 110, '#ffffff', 16); g.restore();
  }
  cineBars(g); const bh = Math.min(VH * 0.09, 72);
  otext(g, `${MODES[G.mode].n.toUpperCase()} · ${G.mapName.toUpperCase()}`, VW / 2, bh / 2 + (1 - ease) * -80, Math.min(26, bh * 0.4), MODES[G.mode].c, 6); if (G.tod) otext(g, G.tod === 1 ? '☀ GOLDEN HOUR' : '☾ NEON NIGHT', VW / 2, VH - bh / 2, 16, G.tod === 1 ? '#ffb07a' : '#9ab0ff', 5);
  g.restore();
}
const BTN = {}; // screen-space button rects for touch/click
function drawHUD(g, dt) {
  const me = G.me; g.setTransform(DPR, 0, 0, DPR, 0, 0);
  // cinema letterbox: full during the intro and the finale, half-height while a super plays
  { const want = G.over ? 1 : G.cd > 0 ? Math.min(1, G.cd / 0.5) : G.supCine ? 0.6 : DIR.fk > 0.3 ? 0.5 : 0; G.barK = G.t < 0.05 && G.cd > 0 ? 1 : lerp(G.barK || 0, want, 1 - Math.exp(-dt * 8));
    cineBars(g); }
  // low hp vignette & damage flash
  G.dmgFlash = Math.max(0, (G.dmgFlash || 0) - dt * 1.5); G.ammoShk = Math.max(0, (G.ammoShk || 0) - dt * 2);
  // damage direction arcs around your pilot, pointing at whoever is hitting you
  if (G.dmgDirs && G.dmgDirs.length && me.alive) { const c = R3.ok ? R3.proj(me.x, 0.9, me.y) : { x: VW / 2, y: VH / 2 }, R = Math.min(VW, VH) * 0.17;
    g.save(); g.lineCap = 'round';
    for (const q of G.dmgDirs) { q.t += dt; if (q.src.alive && (q.src.type !== 'b' || visibleTo(q.src, me.team))) { q.x = q.src.x; q.y = q.src.y; }
      const s = R3.ok ? R3.proj(q.x, 0.9, q.y) : { x: VW / 2 + (q.x - me.x) * (G.flip ? -1 : 1), y: VH / 2 + (q.y - me.y) * (G.flip ? -1 : 1) }, a = Math.atan2(s.y - c.y, s.x - c.x), al = clamp(1 - q.t / 1.1, 0, 1) * Math.min(1, q.k), w = 0.34 + 0.12 * q.k;
      if (al <= 0) continue; const pr = R + (1 - Math.min(1, q.t * 6)) * 14;
      g.globalAlpha = al * 0.55; g.strokeStyle = '#ff1f4f'; g.lineWidth = 16; g.beginPath(); g.arc(c.x, c.y, pr, a - w, a + w); g.stroke();
      g.globalAlpha = al; g.strokeStyle = '#ffd0da'; g.lineWidth = 4; g.beginPath(); g.arc(c.x, c.y, pr, a - w * 0.8, a + w * 0.8); g.stroke();
      g.fillStyle = '#ff3d6e'; g.beginPath(); g.moveTo(c.x + Math.cos(a) * (pr + 16), c.y + Math.sin(a) * (pr + 16)); g.lineTo(c.x + Math.cos(a + 0.09) * (pr + 4), c.y + Math.sin(a + 0.09) * (pr + 4)); g.lineTo(c.x + Math.cos(a - 0.09) * (pr + 4), c.y + Math.sin(a - 0.09) * (pr + 4)); g.fill(); }
    g.restore(); G.dmgDirs = G.dmgDirs.filter(q => q.t < 1.1); }
  const low = me.alive ? clamp(1 - me.hp / me.maxHp / 0.35, 0, 1) : 0;
  if (low > 0 || G.dmgFlash > 0) { const a = Math.max(low * (0.35 + Math.sin(G.t * 6) * 0.12), G.dmgFlash); const gr = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.3, VW / 2, VH / 2, Math.max(VW, VH) * 0.75); gr.addColorStop(0, 'rgba(255,0,60,0)'); gr.addColorStop(1, `rgba(255,0,60,${a})`); g.fillStyle = gr; g.fillRect(0, 0, VW, VH); }
  if (!drawHUD.vg || drawHUD.vk !== VW * 9999 + VH) { drawHUD.vk = VW * 9999 + VH; const vg = drawHUD.vg = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.45, VW / 2, VH / 2, Math.max(VW, VH) * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(3,0,12,0.28)'); } g.fillStyle = drawHUD.vg; g.fillRect(0, 0, VW, VH);
  const sc = Math.min(1, VW / 900) * 0.25 + 0.75;
  warVig(g); drawTopBar(g, sc); warChip(g, sc);
  if (G.mode === 'raid') drawBossBar(g, sc);
  if (G.net) drawNetHud(g, sc);
  // ---- kill feed (top right) ----
  g.textBaseline = 'middle';
  G.feed.forEach((f, i) => {
    f.t -= dt / Math.max(1, G.feed.length); if (f.t <= 0 || i > 3) return; const a = Math.min(1, f.t), slide = Math.max(0, 1 - (4.2 - f.t) * 6);
    // [killer face] killer ✦ victim [victim face, greyed]; your own takedowns and KOs get a gold rim
    const y = 28 + i * 34, x = VW - 16 + slide * 60, R = 12; g.globalAlpha = a; g.font = '800 13px "Russo One"'; g.textAlign = 'right';
    const vw = g.measureText(f.v).width, kw = g.measureText(f.k).width, w = vw + kw + 50 + R * 4 + 8;
    glass(g, x - w, y - 15, w, 30, 11, f.me ? '#ffd23a' : f.kc);
    const face = (d, sk, cx, grey) => { g.save(); g.beginPath(); g.arc(cx, y, R, 0, TAU); g.fillStyle = '#140a30'; g.fill(); g.clip(); if (d) { g.drawImage(grey ? figGrey(d, sk) : figSnap(d, sk), cx - R * 1.45, y - R * 1.25, R * 2.9, R * 2.9); } g.restore(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(cx, y, R, 0, TAU); g.stroke(); };
    face(f.vd, f.vs, x - 8 - R, true); g.fillStyle = f.vc; g.fillText(f.v, x - 16 - R * 2, y + 1);
    g.fillStyle = '#ffffff'; g.font = '900 12px "Russo One"'; g.fillText('✦', x - vw - 24 - R * 2, y + 1); g.font = '800 13px "Russo One"'; g.fillStyle = f.kc; g.fillText(f.k, x - vw - 38 - R * 2, y + 1);
    face(f.kd, f.ks, x - vw - kw - 46 - R * 3, false); g.globalAlpha = 1;
  });
  G.feed = G.feed.filter(f => f.t > 0);
  g.textBaseline = 'alphabetic';
  drawMinimap(g, sc);
  // ---- exit ----
  BTN.exit = { x: 14, y: 14, w: 42, h: 42 };
  glass(g, 14, 14, 42, 42, 13); g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(28, 28); g.lineTo(42, 42); g.moveTo(42, 28); g.lineTo(28, 42); g.stroke(); g.lineCap = 'butt';
  drawPlayerCard(g, sc); augHud(g); augFusBanner(g, dt);
  drawButtons(g, sc);
  // ---- countdown ----
  if (G.cd > 3.2 && G.vs) { briefTick(); cineBars(g); } else if (G.briefOn === 1) briefTick(); // keep ticking until the briefing card has gone
  else if (G.cd > 0) {
    const n = Math.ceil(G.cd), f = G.cd % 1; g.textAlign = 'center'; g.textBaseline = 'middle';
    const s = 1 + (1 - f) * 0.4; g.save(); g.translate(VW / 2, VH * 0.42); g.scale(s, s);
    if (n <= 3) otext(g, String(n), 0, 0, 120, ['#ff3d6e', '#ffd23a', '#4dff9a'][n - 1] || '#fff', 14); g.restore();
    g.font = '700 18px "Russo One"'; g.fillStyle = '#fff'; g.fillText(`${MODES[G.mode].n.toUpperCase()}  ·  ${G.mapName.toUpperCase()}`, VW / 2, VH * 0.42 + 80);
    g.font = '500 15px "Baloo 2"'; g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillText(MODES[G.mode].d, VW / 2, VH * 0.42 + 108);
    void drawRes;
  } else if (G.t >= G.goT && G.t - G.goT < 0.9) { const f = (G.t - G.goT) / 0.9; g.save(); g.globalAlpha = 1 - Math.max(0, f - 0.6) / 0.4; g.translate(VW / 2, VH * 0.42); g.rotate(-0.05); g.scale(f < 0.12 ? 1.9 - f / 0.12 * 0.9 : 1, f < 0.12 ? 1.9 - f / 0.12 * 0.9 : 1); hype(g, 'FIGHT!', Math.min(100, VW * 0.09), '#ffd23a', f * 0.9); g.restore(); }
  drawThreats(g); drawCamUI(g); drawOcArrow(g); drawWrArrow(g); drawBallArrow(g); drawPings(g); drawPops(g, dt); drawScoreboard(g);
  // practice bay: live damage-per-second readout (resets after 4s without hitting anything)
  if (G.mode === 'practice' && !G.over) { const L = G.dps || []; while (L.length && G.t - L[0][0] > 3) L.shift(); if (!L.length && G.dpsTot && G.t - (G.dpsLast || 0) > 4) G.dpsTot = 0; if (L.length) G.dpsLast = G.t;
    const dps = L.reduce((a, x) => a + x[1], 0) / 3; g.save(); g.textAlign = 'center'; g.fillStyle = 'rgba(8,3,24,0.72)'; rr(g, VW / 2 - 110, 92, 220, 44, 12); g.fill();
    g.font = '800 11px "Russo One"'; g.fillStyle = '#7dffef'; g.fillText('DAMAGE / SEC', VW / 2 - 50, 108); g.fillText('TOTAL', VW / 2 + 55, 108);
    g.font = '400 18px Bungee'; g.fillStyle = '#fff'; g.fillText(fmt(Math.round(dps)), VW / 2 - 50, 128); g.fillText(fmt(Math.round(G.dpsTot || 0)), VW / 2 + 55, 128); g.restore(); }
  // last five seconds: huge ghosted numbers that punch in each second; OVERTIME tag under the timer
  if (!G.over && G.cd <= 0 && G.mode !== 'practice' && G.mode !== 'orbit' && G.mode !== 'raid' && G.time > 0 && G.time <= 5) {
    const s = Math.ceil(G.time), fr = 1 - (G.time - Math.floor(G.time)), sc = 1.5 - Math.min(1, fr * 5) * 0.5;
    g.save(); g.globalAlpha = 0.55 * (1 - Math.max(0, fr - 0.7) / 0.3); g.translate(VW / 2, VH * 0.21); g.scale(sc, sc); otext(g, String(s), 0, 0, 100, G.ot ? '#ff8a2a' : '#ff3d6e', 14); g.restore(); }
  if (G.ot && !G.over) { g.save(); g.globalAlpha = 0.75 + 0.25 * Math.sin(G.t * 8); otext(g, 'OVERTIME', VW / 2, 98, 18, '#ff8a2a', 5); g.restore(); }
  // mutator ribbon through the countdown and just after FIGHT
  if (G.mut && !G.over && (G.cd > 0 || G.t - (G.goT || 0) < 2.5)) { const mt = MUTATORS.find(m => m.id === G.mut); if (mt) {
    const a = G.cd > 0 ? 1 : Math.max(0, 1 - (G.t - G.goT - 1.8) / 0.7), y = VH * 0.85, w = Math.min(VW - 40, 440), pul = 0.5 + 0.5 * Math.sin(G.t * 6);
    g.save(); g.globalAlpha = a; g.textAlign = 'center';
    g.fillStyle = 'rgba(8,3,24,0.82)'; rr(g, VW / 2 - w / 2, y - 34, w, 70, 16); g.fill(); g.strokeStyle = mt.c; g.lineWidth = 3 + pul * 1.5; g.stroke();
    g.font = '800 13px "Russo One"'; g.fillStyle = hexA(mt.c, 0.9); g.fillText('DAILY MUTATOR', VW / 2, y - 15);
    g.font = '400 24px Bungee'; g.fillStyle = mt.c; g.fillText(mt.n.toUpperCase(), VW / 2, y + 9);
    g.font = '700 13px "Baloo 2"'; g.fillStyle = '#e8e0ff'; g.fillText(mt.d, VW / 2, y + 28); g.restore(); } }
  drawSupCine(g, dt);
  if (G.tip >= 0 && G.cd <= 0 && !G.over && !G.draft && !(R3.dcK > 0.2) && !(INP.keys.tab || G.sbOpen)) { G.tipT += dt; const T2 = INP.touchOn ? TIPS_T : TIPS; const L = 8; if (G.tipT > L) G.tip = -1; else { const a = Math.min(1, G.tipT * 3, (L - G.tipT) * 2), txt = T2[G.tip % T2.length], sm = INP.touchOn && VH < 520, fnt = sm ? '700 13px "Baloo 2"' : '700 16px "Baloo 2"'; g.save(); g.globalAlpha = a; g.font = fnt; const w = Math.min(INP.touchOn && VH < 520 ? VW - 330 : VW - 40, g.measureText(txt).width + 70), x = VW / 2 - w / 2, y = (INP.touchOn && VH < 520 ? 84 : VH - (INP.touchOn ? 260 : 150)) - (1 - a) * 20; g.fillStyle = '#0b0420'; rr(g, x - 3, y - 3, w + 6, 46, 16); g.fill(); g.fillStyle = '#2a1878'; rr(g, x, y, w, 40, 14); g.fill(); g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(x + 22, y + 20, 11, 0, TAU); g.fill(); g.fillStyle = '#0b0420'; g.font = '900 15px "Russo One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', x + 22, y + 21); g.fillStyle = '#fff'; g.font = fnt; g.textAlign = 'left'; g.fillText(txt, x + 42, y + 21, w - 52); g.restore(); } }
  if (G.net && me.pending) { g.textAlign = 'center'; g.fillStyle = 'rgba(8,3,24,0.8)'; rr(g, VW / 2 - 200, VH * 0.45 - 34, 400, 64, 14); g.fill(); g.font = '800 18px "Russo One"'; g.fillStyle = '#7dffef'; g.fillText(NET.hostCache && NET.hostCache.ph === 'end' ? 'Round ending, next one soon…' : 'Syncing with arena…', VW / 2, VH * 0.45); return; }
  DIR.draw(g, dt);
  // dead banner
  if (!me.alive && !G.over) {
    const dy0 = VH * (0.25 + 0.36 * smooth01(clamp(R3.dcK || 0, 0, 1))); // slide down while the death cam frames your killer
    g.textAlign = 'center'; g.fillStyle = 'rgba(8,3,24,0.7)'; rr(g, VW / 2 - 170, dy0 - 34, 340, 60, 14); g.fill();
    g.font = '900 22px "Russo One"'; g.fillStyle = '#ff3d6e';
    g.fillText(G.mode === 'orbit' ? 'ELIMINATED' : `RESPAWNING IN ${Math.ceil(me.rsp)}`, VW / 2, dy0);
    // who got you: their pilot, name and how much health they had left
    const kb = G.killedBy && G.ents.find(e => e.id === G.killedBy && e.type === 'b');
    if (kb) {
      G.kbT = (G.kbId === G.netDeath ? G.kbT : 0) + dt; G.kbId = G.netDeath; const f = Math.min(1, G.kbT * 4), ez = 1 - Math.pow(1 - f, 3);
      const w = 340, h = 96, x = VW / 2 - w / 2, y = Math.min(dy0 + 40, VH - h - 12) + (1 - ez) * 30, tc = kb.team === me.team ? '#3aa0ff' : '#ff3d6e';
      g.save(); g.globalAlpha = ez; g.fillStyle = 'rgba(8,3,24,0.82)'; rr(g, x, y, w, h, 16); g.fill(); g.strokeStyle = tc; g.lineWidth = 3; g.stroke();
      g.save(); rr(g, x + 8, y + 8, 80, 80, 12); g.clip(); const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, hexA(tc, 0.5)); gr.addColorStop(1, '#0a0420'); g.fillStyle = gr; g.fillRect(x + 8, y + 8, 80, 80);
      g.drawImage(figSnap(kb.def, kb.skin, 1), x + 8 - 10, y + 8 - 4, 100, 100); g.restore();
      g.textAlign = 'left'; g.font = '800 12px "Russo One"'; g.fillStyle = '#b9a8ff'; g.fillText('ELIMINATED BY', x + 100, y + 26);
      g.font = '400 20px Bungee'; g.fillStyle = '#fff'; g.fillText(String(kb.name).slice(0, 14), x + 100, y + 50);
      g.font = '700 12px "Baloo 2"'; g.fillStyle = palOf(kb.def, kb.skin).c2; g.fillText(kb.def.name.toUpperCase() + (kb.alive ? '' : ' · DOWN'), x + 100, y + 66);
      const hf = kb.alive ? clamp(kb.hp / kb.maxHp, 0, 1) : 0, bw = w - 112; g.fillStyle = '#ffffff18'; rr(g, x + 100, y + 74, bw, 10, 5); g.fill();
      g.fillStyle = hf > 0.5 ? '#4dff9a' : hf > 0.25 ? '#ffd23a' : '#ff3d6e'; if (hf > 0) { rr(g, x + 100, y + 74, Math.max(10, bw * hf), 10, 5); g.fill(); }
      g.textAlign = 'right'; g.font = '700 11px "Baloo 2"'; g.fillStyle = '#e8e0ff'; g.fillText(kb.alive ? Math.round(kb.hp) + ' HP left' : '', x + w - 12, y + 66);
      g.restore();
    }
  }
  // game over banner
  if (G.over && DIR.finActive()) { DIR.drawFin(g); G.overT = 0; }
  else if (G.over) {
    const f = Math.min(1, (G.overT = (G.overT || 0) + dt) * 2), r = G.result.res;
    g.fillStyle = `rgba(3,0,12,${0.28 * f})`; g.fillRect(0, 0, VW, VH);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(VW / 2, VH * 0.42); g.scale(0.6 + f * 0.4, 0.6 + f * 0.4);
    const txt = G.mode === 'orbit' ? `#${G.result.place}` : r === 'win' ? 'VICTORY' : r === 'lose' ? 'DEFEAT' : 'DRAW';
    const col = r === 'win' ? '#ffd23a' : r === 'lose' ? '#ff3d6e' : '#7dffef';
    g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 16; k++) { const a = k / 16 * TAU + G.overT * 0.6; g.fillStyle = hexA(col, 0.1); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, Math.max(VW, VH), a, a + 0.12); g.closePath(); g.fill(); } drawGlow(g, col, 0, 0, 260, 0.5); g.globalCompositeOperation = 'source-over';
    g.rotate(-0.05); hype(g, txt, Math.min(96, VW * 0.085), col, G.overT); g.restore();
  }
  g.textBaseline = 'alphabetic';
  drawCross(g, dt);
}
// mouse crosshair: ammo pips around a ring that kicks out when you fire and tints when over a foe
function drawCross(g, dt) {
  const me = G.me, on = INP.hasMouse && !INP.touchOn && me && !G.over && UI.scr === 'game' && !G.paused;
  document.body.classList.toggle('xhair', !!on); if (!on) return;
  const x = INP.mouse.x, y = INP.mouse.y, kick = (me.fire || 0) * 5, r = 12 + kick;
  let foe = false; if (INP.mouse.wx != null) for (const e of G.ents) if (e.alive && e.team !== me.team && e.type !== 'crate' && !e.ghost && (e.type !== 'b' || visibleTo(e, me.team)) && Math.hypot(e.x - INP.mouse.wx, e.y - 24 - INP.mouse.wy) < (e.r || 24) + 14) { foe = true; break; }
  const col = foe ? '#ff5a7e' : '#ffffff', n = me.maxAmmo, gap = 0.34, seg = (TAU - gap * n) / n;
  g.save(); g.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    g.strokeStyle = pass ? col : 'rgba(10,4,30,0.75)'; g.lineWidth = pass ? 2.6 : 5.2;
    for (let i = 0; i < n; i++) { const a0 = -Math.PI / 2 + gap / 2 + i * (seg + gap), full = i < Math.floor(me.ammo), part = i === Math.floor(me.ammo) ? (me.rl || 0) : 0; if (!full && !part && pass) { g.globalAlpha = 0.28; } g.beginPath(); g.arc(x, y, r, a0, a0 + seg * (full || !pass ? 1 : part || 1)); g.stroke(); g.globalAlpha = 1; }
    g.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + dx * (r + 4), y + dy * (r + 4)); g.lineTo(x + dx * (r + 9), y + dy * (r + 9)); } g.stroke();
    g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(x, y, pass ? 2 : 3.4, 0, TAU); g.fill();
  }
  // hit marker: a quick X that pops when your damage lands (gold on crits, red on takedowns)
  const hm = G.hitMk; if (hm && hm.t < 0.28) { hm.t += dt; const f = hm.t / 0.28, kill = G.t - (G.myKoT || -9) < 0.3, s = (kill ? 15 : 10) + f * 6 + (hm.big ? 3 : 0);
    const hc = kill ? '#ff3d6e' : hm.crit ? '#ffd23a' : '#ffffff';
    for (let pass = 0; pass < 2; pass++) { g.globalAlpha = 1 - f * f; g.strokeStyle = pass ? hc : 'rgba(10,4,30,0.8)'; g.lineWidth = (pass ? 2.6 : 5) + (kill ? 1 : 0); g.beginPath();
      for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.moveTo(x + dx * (s - 6), y + dy * (s - 6)); g.lineTo(x + dx * s, y + dy * s); } g.stroke(); } }
  g.restore();
}
// ---------- HUD widgets ----------
// frosted glass panel with a thin light edge and an optional accent glow along the bottom
function glass(g, x, y, w, h, r, acc) {
  g.save(); g.shadowColor = 'rgba(0,0,10,0.45)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(38,24,96,0.86)'); gr.addColorStop(1, 'rgba(14,7,40,0.86)');
  g.fillStyle = gr; rr(g, x, y, w, h, r); g.fill(); g.restore();
  g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1.2; rr(g, x + 0.5, y + 0.5, w - 1, h - 1, r); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.07)'; rr(g, x + 3, y + 2, w - 6, Math.min(h * 0.42, 14), Math.max(2, r - 3)); g.fill();
  if (acc) { g.fillStyle = hexA(acc, 0.9); rr(g, x + r * 0.6, y + h - 2.5, w - r * 1.2, 2.5, 1.25); g.fill(); }
}
function keyChip(g, x, y, k) { g.font = '800 10px "Russo One"'; const w = Math.max(16, g.measureText(k).width + 8); g.fillStyle = 'rgba(8,3,24,0.85)'; rr(g, x - w / 2, y - 8, w, 16, 5); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k, x, y + 0.5); }
// one pilot in the team roster: hp ring, initial, respawn count when down
function rosterDot(g, e, x, y, r) {
  const pal = palOf(e.def, e.skin), col = teamCol(e), dead = !e.alive;
  g.save(); g.globalAlpha = dead ? 0.55 : 1;
  const gr = g.createLinearGradient(0, y - r, 0, y + r); gr.addColorStop(0, mixHex(pal.c1, '#ffffff', 0.15)); gr.addColorStop(1, mixHex(pal.c1, '#0b0420', 0.45));
  g.fillStyle = dead ? '#251a40' : gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(x, y, r + 1, 0, TAU); g.stroke();
  if (!dead) { g.strokeStyle = col; g.beginPath(); g.arc(x, y, r + 1, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(e.hp / e.maxHp, 0, 1)); g.stroke(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${Math.round(r * 0.95)}px "Russo One"`; g.fillStyle = '#fff';
  g.fillText(dead && e.rsp > 0 && G.mode !== 'orbit' ? String(Math.ceil(e.rsp)) : dead ? '✕' : (e.def.name || '?')[0], x, y + 1);
  g.restore();
  if (e === G.me) { g.fillStyle = '#7dffef'; g.beginPath(); g.moveTo(x - 4, y + r + 4); g.lineTo(x + 4, y + r + 4); g.lineTo(x, y + r + 9); g.fill(); }
}
function drawTopBar(g, sc) {
  const me = G.me, myT = me.team, mode = MODES[G.mode], cx = VW / 2, y = 12, ph = 52 * sc, pw = 132 * sc;
  const timeTxt = G.mode === 'practice' ? '∞' : `${Math.max(0, Math.floor(G.time / 60))}:${String(Math.max(0, Math.floor(G.time % 60))).padStart(2, '0')}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // centre: clock + mode
  glass(g, cx - pw / 2, y, pw, ph, 16, mode.c);
  if (G.mode === 'orbit') { const alive = G.ents.filter(e => e.type === 'b' && e.alive && !e.decoy).length; otext(g, String(alive), cx, y + ph * 0.42, 24 * sc, '#ff3d6e', 5); g.font = `800 ${9.5 * sc}px "Russo One"`; g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillText('PILOTS LEFT', cx, y + ph * 0.8); }
  else { const hurry = G.time < 20 && G.mode !== 'practice'; const pulse = hurry ? 1 + Math.max(0, Math.sin(G.t * 8)) * 0.08 : 1; g.save(); g.translate(cx, y + ph * 0.4); g.scale(pulse, pulse); otext(g, timeTxt, 0, 0, 22 * sc, hurry ? '#ff3d6e' : '#ffffff', 5); g.restore(); g.font = `800 ${9.5 * sc}px "Russo One"`; g.fillStyle = hexA(mode.c, 0.95); if (G.surge && !G.over) g.fillStyle = `hsl(${20 + Math.sin(G.t * 6) * 12},100%,62%)`; g.fillText(G.surge && !G.over ? (G.ot ? 'OVERTIME SURGE' : 'FINAL SURGE') : (G.mode === 'practice' ? 'PRACTICE BAY' : G.cfg && G.cfg.gaunt ? 'GAUNTLET · R' + G.cfg.gaunt.round : mode.n).toUpperCase(), cx, y + ph * 0.8); }
  // scores + rosters
  const roster = t => G.ents.filter(e => e.type === 'b' && e.team === t && !e.decoy && !e.minion && !e.pending).slice(0, 5);
  const wide = VW >= 620, R = 13 * sc;
  if (G.mode !== 'orbit' && G.mode !== 'practice') {
    const sides = G.mode === 'raid' ? [[myT, -1]] : [[myT, -1], [1 - myT, 1]];
    for (const [t, s] of sides) {
      const mine = t === myT, col = mine ? '#3aa0ff' : '#ff3d6e', bw = 62 * sc, bx = cx + s * (pw / 2 + 8) + (s < 0 ? -bw : 0);
      if (G.mode !== 'raid') {
        const gr = g.createLinearGradient(0, y, 0, y + ph); gr.addColorStop(0, mixHex(col, '#ffffff', 0.15)); gr.addColorStop(1, mixHex(col, '#0b0420', 0.5));
        g.save(); g.shadowColor = hexA(col, 0.5); g.shadowBlur = 12; g.fillStyle = gr; rr(g, bx, y + 4, bw, ph - 8, 13); g.fill(); g.restore();
        g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.5; rr(g, bx + 0.5, y + 4.5, bw - 1, ph - 9, 13); g.stroke();
        const sv = G.score[t] | 0; otext(g, sv + (G.mode === 'uplink' ? '%' : ''), bx + bw / 2, y + ph / 2 + 1, (sv >= 100 ? 20 : 25) * sc, '#ffffff', 5);
      }
      if (wide || G.mode === 'raid') { const list = roster(t), x0 = G.mode === 'raid' ? cx - pw / 2 - 10 - R : s < 0 ? bx - 10 - R : bx + bw + 10 + R; list.forEach((e, i) => rosterDot(g, e, x0 + s * i * (R * 2 + 7), y + ph / 2, R)); }
    }
    if (G.mode === 'uplink') { const bw = pw - 24, sA = G.score[myT] | 0, sB = G.score[1 - myT] | 0, by = y + ph + 6; g.fillStyle = 'rgba(8,3,24,0.75)'; rr(g, cx - bw / 2 - 2, by - 2, bw + 4, 9, 4); g.fill(); g.fillStyle = '#3aa0ff'; rr(g, cx - bw / 2, by, bw / 2 * sA / 100, 5, 2.5); g.fill(); g.fillStyle = '#ff3d6e'; rr(g, cx + bw / 2 - bw / 2 * sB / 100, by, bw / 2 * sB / 100, 5, 2.5); g.fill(); }
    if (G.mode === 'swarm') { g.font = `800 ${10 * sc}px "Russo One"`; g.fillStyle = 'rgba(214,255,200,0.9)'; g.fillText(`WAVE ${G.wave || 0}/${SWARM_WAVES}  ·  ${G.lives} LIVES`, cx, y + ph + 12 * sc); }
    if (G.mode === 'skirmish' || G.mode === 'duel' || G.mode === 'ball') { g.font = `800 ${10 * sc}px "Russo One"`; g.fillStyle = 'rgba(214,206,255,0.9)'; g.fillText(`FIRST TO ${G.mode === 'duel' ? (G.cfg && G.cfg.gaunt ? 2 : 3) : G.mode === 'ball' ? BALL_GOALS + ' GOALS' : SKIRM_GOAL}`, cx, y + ph + 12 * sc); }
    if (G.mode === 'rush' && G.hold) { const mine = G.hold.team === myT; otext(g, `${mine ? 'HOLD ON' : 'STOP THEM'}  ${Math.ceil(G.hold.t)}`, cx, y + ph + 22 * sc, 19 * sc, mine ? '#3aa0ff' : '#ff3d6e', 5); }
  }
  g.textBaseline = 'alphabetic';
}
// bottom-left card: portrait, name, big hp bar, ammo cells, super charge
function drawPlayerCard(g, sc) {
  const me = G.me; if (INP.touchOn || VW < 700) return;
  const x = 16, w = 250, h = 64, y = VH - h - 16;
  if (!G.cardP || G.cardP.d !== me.def || G.cardP.s !== me.skin) { const c = mkCanvas(132, 132), q = c.getContext('2d'); q.translate(66, 122); q.scale(1.05, 1.05); try { drawFigure(q, me.def, palOf(me.def, me.skin), -0.35, 0.4, 0, {}); } catch (e) { } G.cardP = { d: me.def, s: me.skin, c }; }
  glass(g, x, y, w, h, 16, me.alive ? null : '#ff3d6e');
  g.save(); g.beginPath(); g.arc(x + 34, y + h / 2, 27, 0, TAU); const pg = g.createRadialGradient(x + 34, y + 18, 4, x + 34, y + h / 2, 30); pg.addColorStop(0, mixHex(palOf(me.def, me.skin).c2, '#ffffff', 0.2)); pg.addColorStop(1, '#170a40'); g.fillStyle = pg; g.fill(); g.clip(); g.drawImage(G.cardP.c, x + 34 - 40, y + h / 2 - 50, 80, 80); g.restore();
  g.strokeStyle = '#7dffef'; g.lineWidth = 2.5; g.beginPath(); g.arc(x + 34, y + h / 2, 27, 0, TAU); g.stroke();
  const lx = x + 70, bw = w - 84;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = '800 13px "Russo One"'; g.fillStyle = '#ffffff'; g.fillText(me.def.name, lx, y + 19);
  g.font = '800 10px "Russo One"'; g.fillStyle = '#ffd23a'; g.textAlign = 'right'; g.fillText('PWR ' + me.lvl, x + w - 14, y + 19);
  // hp
  const f = clamp(me.hp / me.maxHp, 0, 1); me.dispHp = me.dispHp == null ? f : Math.max(f, me.dispHp - 0.01);
  g.fillStyle = 'rgba(5,1,16,0.8)'; rr(g, lx, y + 25, bw, 15, 6); g.fill(); g.fillStyle = 'rgba(255,255,255,0.85)'; rr(g, lx, y + 25, bw * me.dispHp, 15, 6); g.fill();
  const hc = f > 0.5 ? '#4dff9a' : f > 0.25 ? '#ffd23a' : '#ff3d6e', hg = g.createLinearGradient(0, y + 25, 0, y + 40); hg.addColorStop(0, mixHex(hc, '#ffffff', 0.3)); hg.addColorStop(1, hc); g.fillStyle = hg; rr(g, lx, y + 25, Math.max(6, bw * f), 15, 6); g.fill();
  g.textAlign = 'center'; g.font = '900 10.5px "Russo One"'; g.lineWidth = 3; g.strokeStyle = '#0b0420'; g.strokeText(Math.ceil(me.hp) + ' / ' + me.maxHp, lx + bw / 2, y + 36.5); g.fillStyle = '#fff'; g.fillText(Math.ceil(me.hp) + ' / ' + me.maxHp, lx + bw / 2, y + 36.5);
  // ammo + super
  const n = me.maxAmmo, aw = (bw * 0.62 - (n - 1) * 4) / n;
  for (let i = 0; i < n; i++) { const fx = lx + i * (aw + 4), fy = y + 46, fill = i < Math.floor(me.ammo) ? 1 : i === Math.floor(me.ammo) ? me.rl : 0; g.fillStyle = 'rgba(5,1,16,0.8)'; rr(g, fx, fy, aw, 8, 3); g.fill(); g.fillStyle = fill >= 1 ? '#ffb020' : '#8a6420'; rr(g, fx, fy, aw * fill, 8, 3); g.fill(); }
  const sx = lx + bw * 0.66, sw = bw * 0.34; g.fillStyle = 'rgba(5,1,16,0.8)'; rr(g, sx, y + 46, sw, 8, 3); g.fill(); g.fillStyle = me.sup >= 1 ? '#ffd23a' : '#b8901a'; rr(g, sx, y + 46, sw * clamp(me.sup, 0, 1), 8, 3); g.fill();
  if (me.sup >= 1) { g.globalAlpha = 0.5 + Math.sin(G.t * 8) * 0.5; g.strokeStyle = '#fff'; g.lineWidth = 1.5; rr(g, sx, y + 46, sw, 8, 3); g.stroke(); g.globalAlpha = 1; }
}
// live link status: seats filled, host role and connection quality
function drawNetHud(g, sc) {
  const h = NET.hud(), x = 62, y = 14, w = 128, H2 = 42;
  const col = h.q === 'good' ? '#4dff9a' : h.q === 'weak' ? '#ffd23a' : '#ff3d6e';
  glass(g, x, y, w, H2, 13, col);
  const lit = h.q === 'good' ? 3 : h.q === 'weak' ? 2 : 1;
  for (let i = 0; i < 3; i++) { g.fillStyle = i < lit ? col : 'rgba(255,255,255,0.18)'; const bh = 6 + i * 5; rr(g, x + 10 + i * 7, y + 29 - bh, 5, bh, 2); g.fill(); }
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = '800 12px "Russo One"'; g.fillStyle = '#ffffff'; g.fillText(h.q === 'lost' ? 'Reconnecting…' : `${h.n}/${h.cap} pilots`, x + 36, y + 14);
  g.font = '600 11px "Baloo 2"'; g.fillStyle = h.host ? '#7dffef' : 'rgba(255,255,255,0.65)'; g.fillText(h.host ? 'You are hosting' : h.q === 'weak' ? 'Unstable link' : 'Live arena', x + 36, y + 29);
  if (h.q === 'lost') { g.globalAlpha = 0.5 + Math.sin(G.t * 8) * 0.5; g.fillStyle = col; g.beginPath(); g.arc(x + w - 12, y + 12, 4, 0, TAU); g.fill(); g.globalAlpha = 1; }
  g.textBaseline = 'alphabetic';
}
function drawMinimap(g, sc) {
  const m = G.map; if (VW < 520) return;
  const s = Math.min(138 * sc / Math.max(m.W, m.H), 6, INP.touchOn ? Math.max(60, VH - 70 - 205) / m.H : 99), w = m.W * s, h = m.H * s, x0 = 18, y0 = 70; G.miniR = { x0, y0, w, h };
  if (!G.miniC || G.mapDirty) {
    const c = G.miniC || mkCanvas(m.W * 4, m.H * 4); const mg = c.getContext('2d'); mg.clearRect(0, 0, c.width, c.height); const th = MG.th || {};
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { const v = m.t[y * m.W + x]; mg.fillStyle = v === 1 ? mixHex(th.top || '#9a8aff', '#ffffff', 0.1) : v === 2 ? (th.bush ? th.bush[0] : '#3fe6b4') : v === 3 ? 'rgba(0,0,0,0)' : v === 4 ? (th.crys || '#62f6ff') : v === 5 ? '#7dffef' : mixHex(th.a || '#1a1040', '#0b0420', 0.3); mg.fillRect(x * 4, y * 4, 4, 4); }
    G.miniC = c; G.mapDirty = false;
  }
  glass(g, x0 - 5, y0 - 5, w + 10, h + 10, 10);
  g.save(); rr(g, x0, y0, w, h, 6); g.clip(); g.globalAlpha = 0.9;
  if (G.flip) { g.translate(x0 + w, y0 + h); g.rotate(Math.PI); g.translate(-x0, -y0); }
  g.drawImage(G.miniC, x0, y0, w, h); g.globalAlpha = 1;
  if (m.warps && m.warps.length === 2) { const [a, b] = m.warps, ax = x0 + a.x / T * s, ay = y0 + a.y / T * s, bx = x0 + b.x / T * s, by = y0 + b.y / T * s; g.strokeStyle = 'rgba(192,77,255,0.55)'; g.lineWidth = 1.5; g.setLineDash([3, 4]); g.lineDashOffset = -G.t * 8; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.setLineDash([]); for (const [px, py] of [[ax, ay], [bx, by]]) { g.fillStyle = '#c04dff'; g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.arc(px, py, 3.2, 0, TAU); g.fill(); g.stroke(); } }
  // what the camera sees
  if (R3.ok && R3.cam) { const q = [[0, 0], [VW, 0], [VW, VH], [0, VH]].map(([a, b]) => R3.s2w(a, b)); g.fillStyle = 'rgba(255,255,255,0.08)'; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1; g.beginPath(); q.forEach((p, i) => { const px = x0 + p.x / T * s, py = y0 + (p.y + PZ) / T * s; i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.closePath(); g.fill(); g.stroke(); }
  else { const tanH = Math.tan(R3.ok ? R3.cam.fov * Math.PI / 360 : 0.35), cd = R3.cd || 14, hw = R3.ok ? cd * tanH * VW / VH : VW / CAM.z / T / 2, hh = R3.ok ? cd * tanH / Math.sin(R3.PITCH) : VH / CAM.z / T / 2; g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1; g.strokeRect(x0 + (CAM.x / T - hw) * s, y0 + (CAM.y / T - hh) * s, hw * 2 * s, hh * 2 * s); }
  for (const e of G.ents) { if (!e.alive || e.type !== 'b' || !visibleTo(e, G.me.team) || e === G.me) continue; g.fillStyle = teamCol(e); g.strokeStyle = '#0b0420'; g.lineWidth = 1.5; g.beginPath(); g.arc(x0 + e.x / T * s, y0 + e.y / T * s, 2.8, 0, TAU); g.fill(); g.stroke(); }
  for (const p of G.picks) if (p.k === 'orb') { const oc = ORBS[p.pw].c, ox = x0 + p.x / T * s, oy = y0 + p.y / T * s, pu = 4 + Math.sin(G.t * 6 + p.id) * 1.5; g.fillStyle = hexA(oc, 0.35); g.beginPath(); g.arc(ox, oy, pu + 3, 0, TAU); g.fill(); g.fillStyle = oc; g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.beginPath(); g.arc(ox, oy, 3.5, 0, TAU); g.fill(); g.stroke(); }
  if (G.ball && !G.ball.gone) { const b = G.ball, bx = x0 + b.x / T * s, by = y0 + b.y / T * s; g.fillStyle = '#ffd23a'; g.strokeStyle = '#0b0420'; g.lineWidth = 1.5; g.beginPath(); g.arc(bx, by, 4 + Math.sin(G.t * 8), 0, TAU); g.fill(); g.stroke(); }
  if (G.oc && G.oc.ph <= 1) { const c = G.oc, ox = x0 + c.x / T * s, oy = y0 + c.y / T * s, pu = 5 + Math.sin(G.t * 7) * 2; g.fillStyle = hexA('#ffd23a', c.ph ? 0.4 : 0.2); g.beginPath(); g.arc(ox, oy, pu + 4, 0, TAU); g.fill(); g.fillStyle = '#ffd23a'; g.strokeStyle = '#0b0420'; g.lineWidth = 1.5; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU - Math.PI / 2, r = k % 2 ? 2.4 : 5.5; g.lineTo(ox + Math.cos(a) * r, oy + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); }
  if (G.pings) for (const p of G.pings) { const f = (G.t - p.t) / PING_LIFE; if (f >= 1 || p.team !== G.me.team) continue; const px = x0 + p.x / T * s, py = y0 + p.y / T * s, col = PING_K[p.k][0]; g.strokeStyle = col; g.lineWidth = 2; g.globalAlpha = 1 - f; g.beginPath(); g.arc(px, py, 3 + ((G.t - p.t) * 14) % 9, 0, TAU); g.stroke(); g.fillStyle = col; g.beginPath(); g.arc(px, py, 2.5, 0, TAU); g.fill(); g.globalAlpha = 1; }
  if (G.boss && G.boss.alive) { g.fillStyle = G.boss.c1; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(x0 + G.boss.x / T * s, y0 + G.boss.y / T * s, 6, 0, TAU); g.fill(); g.stroke(); }
  { const W = G.wr && G.wr.alive ? G.wr : null, S = !W && G.wrS && !G.wrBless && G.t < (G.wrSt || 0) + 9 ? G.wrS : null; if (W || S) { const q = W || S, wx = x0 + q.x / T * s, wy = y0 + q.y / T * s, pu = 5 + Math.sin(G.t * 6) * 1.5; g.fillStyle = hexA('#b46aff', 0.35); g.beginPath(); g.arc(wx, wy, pu + 4, 0, TAU); g.fill(); g.fillStyle = W ? '#b46aff' : '#2a0a4a'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(wx, wy, 4.5, 0, TAU); g.fill(); g.stroke(); } }
  if (G.ring) { g.strokeStyle = '#ff3d6e'; g.lineWidth = 1.5; g.beginPath(); g.arc(x0 + G.ring.x / T * s, y0 + G.ring.y / T * s, G.ring.r / T * s, 0, TAU); g.stroke(); }
  if (G.me.alive) { const mx = x0 + G.me.x / T * s, my = y0 + G.me.y / T * s; g.fillStyle = hexA('#7dffef', 0.3); g.beginPath(); g.arc(mx, my, 5 + Math.sin(G.t * 5) * 1.5, 0, TAU); g.fill(); g.save(); g.translate(mx, my); g.rotate(G.me.aim); g.fillStyle = '#7dffef'; g.strokeStyle = '#0b0420'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(5, 0); g.lineTo(-3.5, 3.5); g.lineTo(-2, 0); g.lineTo(-3.5, -3.5); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  g.restore();
}
// round action button: glassy core, charge ring, icon, optional key hint
function actBtn(g, x, y, r, col, frac, ready, icon, key) {
  g.save(); g.shadowColor = 'rgba(0,0,10,0.5)'; g.shadowBlur = 12; g.shadowOffsetY = 4; g.fillStyle = '#0b0420'; g.beginPath(); g.arc(x, y, r + 4, 0, TAU); g.fill(); g.restore();
  const gr = g.createRadialGradient(x, y - r * 0.5, r * 0.1, x, y, r); gr.addColorStop(0, ready ? mixHex(col, '#ffffff', 0.35) : '#3a2a78'); gr.addColorStop(1, ready ? mixHex(col, '#0b0420', 0.35) : '#140a38');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, r - 2.5, 0, TAU); g.stroke();
  if (frac > 0) { g.strokeStyle = ready ? '#ffffff' : col; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r - 2.5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, frac)); g.stroke(); g.lineCap = 'butt'; }
  if (ready) { g.globalCompositeOperation = 'lighter'; drawGlow(g, col, x, y, r * 1.6 + Math.sin(G.t * 6) * 5, 0.55); g.globalCompositeOperation = 'source-over'; }
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(x, y - r * 0.45, r * 0.55, r * 0.25, 0, 0, TAU); g.fill();
  icon(x, y);
  if (key) keyChip(g, x + r * 0.72, y + r * 0.72, key);
}
function drawButtons(g, sc) {
  const me = G.me, touch = INP.touchOn, port = VH > VW;
  const R = touch ? 64 : 40, bx = VW - (touch ? 110 : 70), by = VH - (touch ? 120 : 70);
  if (touch) {
    // attack stick
    BTN.atk = { cx: bx, cy: by, r: R };
    const t = INP.touch && INP.touch.atk; const kx = t ? bx + t.dx : bx, ky = t ? by + t.dy : by;
    g.fillStyle = 'rgba(255,176,32,0.1)'; g.beginPath(); g.arc(bx, by, R, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,176,32,0.55)'; g.lineWidth = 3; g.stroke();
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; g.fillStyle = 'rgba(255,176,32,0.5)'; g.beginPath(); g.arc(bx + Math.cos(a) * (R - 10), by + Math.sin(a) * (R - 10), 2.5, 0, TAU); g.fill(); }
    actBtn(g, kx, ky, R * 0.45, '#ffb020', me.ammo / me.maxAmmo, me.ammo >= 1, (x, y) => { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.moveTo(x - 15, y); g.lineTo(x - 5, y); g.moveTo(x + 5, y); g.lineTo(x + 15, y); g.moveTo(x, y - 15); g.lineTo(x, y - 5); g.moveTo(x, y + 5); g.lineTo(x, y + 15); g.stroke(); });
    // move stick
    const mv = INP.touch && INP.touch.mv, ox = mv ? mv.ox : 110, oy = mv ? mv.oy : VH - 120;
    g.fillStyle = 'rgba(48,240,255,0.08)'; g.beginPath(); g.arc(ox, oy, 64, 0, TAU); g.fill(); g.strokeStyle = mv ? 'rgba(48,240,255,0.6)' : 'rgba(255,255,255,0.2)'; g.lineWidth = 3; g.stroke();
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.fillStyle = mv ? 'rgba(48,240,255,0.7)' : 'rgba(255,255,255,0.25)'; g.save(); g.translate(ox + Math.cos(a) * 50, oy + Math.sin(a) * 50); g.rotate(a); g.beginPath(); g.moveTo(5, 0); g.lineTo(-3, -5); g.lineTo(-3, 5); g.fill(); g.restore(); }
    const kg = g.createRadialGradient(ox + (mv ? mv.dx : 0), oy + (mv ? mv.dy : 0) - 8, 2, ox + (mv ? mv.dx : 0), oy + (mv ? mv.dy : 0), 28); kg.addColorStop(0, mv ? '#c8fbff' : 'rgba(255,255,255,0.5)'); kg.addColorStop(1, mv ? '#1aa0c0' : 'rgba(255,255,255,0.12)');
    g.fillStyle = kg; g.beginPath(); g.arc(ox + (mv ? mv.dx : 0), oy + (mv ? mv.dy : 0), 28, 0, TAU); g.fill();
  }
  // super
  const sx = touch ? (port ? bx - 10 : bx - 130) : VW - 84, sy = touch ? (port ? by - 150 : by - 20) : VH - 84, sr = touch ? 48 : 40;
  BTN.sup = { cx: sx, cy: sy, r: sr };
  actBtn(g, sx, sy, sr, '#ffd23a', me.sup, me.sup >= 1, (x, y) => drawStar(g, x, y, sr * 0.42, me.sup >= 1 ? '#ffffff' : 'rgba(255,255,255,0.4)'), touch ? '' : 'E');
  if (me.sup < 1) { g.font = '900 11px "Russo One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd23a'; g.fillText(Math.floor(me.sup * 100) + '%', sx, sy + sr * 0.62); }
  // tech gadget
  const tx = touch ? (port ? bx - 115 : bx - 60) : VW - 176, ty = touch ? (port ? by - 100 : by - 120) : VH - 62, tr = touch ? 34 : 28;
  if (me.tech) {
    BTN.tech = { cx: tx, cy: ty, r: tr };
    const ok = me.techN > 0 && me.techCD <= 0;
    actBtn(g, tx, ty, tr, '#4dff9a', me.techCD > 0 ? 1 - me.techCD / 6 : me.techN > 0 ? 1 : 0, ok, (x, y) => { g.font = '900 10px "Russo One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText({ heal: 'HEAL', blink: 'BLINK', shield: 'GUARD', pulse: 'PULSE', haste: 'BOOST', reload: 'AMMO', mine: 'MINE', emp: 'EMP', barrier: 'WALL', surge: 'SURGE' }[me.tech], x, y - 3); g.font = '900 10px "Russo One"'; g.fillStyle = '#4dff9a'; g.fillText('×' + me.techN, x, y + 10); }, touch ? '' : 'Q');
  } else BTN.tech = null;
  // overdrive
  if (me.hasOD) {
    const ox = touch ? (port ? bx - 95 : bx - 150) : VW - 250, oy = touch ? (port ? by - 205 : by - 110) : VH - 62, orr = touch ? 30 : 26;
    BTN.od = { cx: ox, cy: oy, r: orr };
    actBtn(g, ox, oy, orr, '#ff3df2', me.odT > 0 ? me.odT / 5.5 : me.od, me.od >= 1 || me.odT > 0, (x, y) => { g.font = '900 11px "Russo One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('OVR', x, y + 1); }, touch ? '' : 'F');
  } else BTN.od = null;
  BTN.dash = null;
  if (0) { const dx = touch ? (port ? bx + 40 : bx + 30) : VW - 150, dy = touch ? (port ? by - 215 : by - 122) : VH - 140, dr = touch ? 28 : 22, left = Math.max(0, (me.rdT || 0) - G.t), cd = rdCd(me);
    BTN.dash = { cx: dx, cy: dy, r: dr };
    actBtn(g, dx, dy, dr, '#7dffef', left > 0 ? 1 - left / cd : 1, left <= 0, (x, y) => { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 9, y - 6); g.lineTo(x - 2, y); g.lineTo(x - 9, y + 6); g.moveTo(x - 1, y - 6); g.lineTo(x + 6, y); g.lineTo(x - 1, y + 6); g.stroke(); }, touch ? '' : 'SHIFT'); }
  g.textBaseline = 'alphabetic';
  if (!touch && lookWant() && !INP.look && G.cd <= 0 && !G.over && G.me && G.me.alive) { const pu = 0.75 + Math.sin(G.t * 4) * 0.25; g.save(); g.globalAlpha = pu; g.textAlign = 'center'; g.font = '700 15px "Russo One"'; g.fillStyle = 'rgba(8,12,24,0.7)'; const tw = 330; g.beginPath(); g.roundRect(VW / 2 - tw / 2, VH * 0.6 - 18, tw, 34, 10); g.fill(); g.fillStyle = '#9dfcff'; g.fillText('CLICK TO LOCK CAMERA · C TO TOGGLE', VW / 2, VH * 0.6 + 5); g.restore(); }
  if (!touch && G.t < 25) { g.globalAlpha = clamp((25 - G.t) / 3, 0, 1) * 0.7; g.font = '600 12px "Baloo 2"'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText((INP.look ? 'Mouse turns view · C free cursor · ' : '') + 'WASD move · Mouse aim · Click attack · Space auto-aim · Wheel zoom · 1-6 quick chat · G ping · Two-finger swipe or middle-drag to orbit · Tab scores', VW / 2, VH - 14); g.globalAlpha = 1; }
  // quick chat
  const cx = VW - 36, cy = port ? 170 : 160; BTN.chat = { cx, cy, r: 22 };
  actBtn(g, cx, cy, 20, '#7dffef', 0, INP.chatOpen, (x, y) => { g.fillStyle = '#ffffff'; rr(g, x - 10, y - 8, 20, 14, 5); g.fill(); g.beginPath(); g.moveTo(x - 4, y + 5); g.lineTo(x - 7, y + 10); g.lineTo(x + 2, y + 5); g.fill(); });
  BTN.chatOpts = [];
  if (INP.chatOpen) QC.forEach((q, i) => { const bx2 = cx - 70, by2 = cy + 36 + i * 44; BTN.chatOpts.push({ cx: bx2, cy: by2, r: 22, i, w: 110 });
    g.fillStyle = '#0b0420'; rr(g, bx2 - 63, by2 - 19, 126, 40, 16); g.fill(); g.fillStyle = '#ffffff'; rr(g, bx2 - 60, by2 - 18, 120, 34, 14); g.fill();
    g.font = '16px Bungee, "Russo One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = mixHex(q[1], '#000000', 0.25); g.fillText(q[0], bx2, by2); g.textBaseline = 'alphabetic'; });
}

// ===================== INPUT =====================
function autoTarget(me, rng) {
  let best = null, bd = (rng * 1.05) ** 2;
  for (const t of G.ents) { if (!t.alive || t.team === me.team || t.ghost) continue; if (t.type === 'b' && !visibleTo(t, me.team)) continue; const d = dist2(t.x, t.y, me.x, me.y); if (d < bd && (me.def.atk.k === 'lob' || los(me.x, me.y, t.x, t.y))) { bd = d; best = t; } }
  return best;
}
function autoFire(isSuper) {
  const me = G.me; if (!me || !me.alive) return;
  if (!isSuper && G.ball && G.ball.h === me) { const g = ballGoalPt(me.team), a = Math.atan2(g.y - me.y, g.x - me.x); me.aim = a; doAttack(me, a, Math.hypot(g.x - me.x, g.y - me.y)); return; } // carrying the comet: auto-kick at the goal
  const t = autoTarget(me, isSuper ? supRange(me) : atkRange(me));
  let a = me.aim, d = null;
  if (t) { const tt = Math.hypot(t.x - me.x, t.y - me.y) / (me.def.atk.v || 1500); a = Math.atan2(t.y + (t.vy || 0) * tt * 0.6 - me.y, t.x + (t.vx || 0) * tt * 0.6 - me.x); d = Math.hypot(t.x - me.x, t.y - me.y); }
  else if (Math.hypot(INP.mx, INP.my) > 0.1) a = Math.atan2(INP.my, INP.mx);
  me.aim = a;
  isSuper ? doSuper(me, a, d) : doAttack(me, a, d);
}
function setupInput() {
  const key = (e, v) => {
    if (!G.on) { if (v && UI.homeKey) UI.homeKey(e); return; } const k = e.key.toLowerCase();
    if (v && G.vs && G.cd > 3.2 && (k === ' ' || k === 'enter' || k === 'escape')) { briefSkip(); e.preventDefault(); return; } INP.keys[k] = v; if (k === 'tab') e.preventDefault();
    if (v && !e.repeat) {
      if (k === ' ') { autoFire(false); e.preventDefault(); }
      if (k === 'q') doTech(G.me, INP.aimAng);
      if (k === 'f') doOD(G.me);
      if (k === 'shift') rDashMe();
      if (k === 'e') INP.aimMode = 'super';
      if (k === 'escape') { if (INP.soft) lookRelease(); else UI.confirmExit(); }
      if (G.draft && k === 'r') augReroll();
      if (G.draft && k >= '1' && k <= '3') augPick(+k - 1); else if (k >= '1' && k <= '6' && G.cd <= 0) quickChat(G.me, +k - 1);
      if (k === 'g' && G.cd <= 0 && G.me && G.me.alive) doPing(INP.mouse.wx, INP.mouse.wy, G.me);
      if (k === 'l' && G.mode === 'practice') augLab();
      if (k === 'c') lookToggle();
      if (k === 'v') { INP.camU = 0; INP.camP = 0; G.pops.push({ txt: 'CAMERA RESET', c: '#9dfcff', t: 0, life: 0.9, size: 20, y: 0.3 }); }
    }
    if (!v && k === 'e' && INP.aimMode === 'super') { INP.aimMode = null; doSuper(G.me, INP.aimAng, INP.aimDist); }
  };
  addEventListener('keydown', e => key(e, true)); addEventListener('keyup', e => key(e, false));
  CV.addEventListener('contextmenu', e => e.preventDefault());
  const hitBtn = (b, x, y) => b && Math.hypot(x - b.cx, y - b.cy) < b.r + 8;
  CV.addEventListener('pointerdown', e => {
    if (!G.on) { AU.init(); UI.canvasTap(e.clientX, e.clientY); return; } AU.init();
    const x = e.clientX, y = e.clientY;
    if (e.pointerType === 'mouse' && lookWant() && !INP.look && G.cd <= 0 && !G.over && !(BTN.exit && x < 64 && y < 64)) { lookLock(); return; } // first click grabs the mouse
    if (INP.look && e.pointerType === 'mouse') { if (e.button === 2) { INP.aimMode = 'super'; return; } if (e.button === 0) { INP.mouse.down = true; doAttack(G.me, INP.aimAng, INP.aimDist); } return; }
    if (BTN.exit && x < 64 && y < 64) { UI.confirmExit(); return; }
    if (G.sbOpen) { G.sbOpen = false; return; } if (y < 64 && Math.abs(x - VW / 2) < 170) { G.sbOpen = true; AU.play('hover'); return; }
    { const r = G.miniR; if (r && G.cd <= 0 && G.me && x > r.x0 && y > r.y0 && x < r.x0 + r.w && y < r.y0 + r.h) { let u = (x - r.x0) / r.w, v = (y - r.y0) / r.h; if (G.flip) { u = 1 - u; v = 1 - v; } doPing(u * G.map.W * T, v * G.map.H * T, G.me); return; } }
    if (INP.chatOpen) { const o = (BTN.chatOpts || []).find(b => Math.abs(x - b.cx) < 64 && Math.abs(y - b.cy) < 21); INP.chatOpen = false; if (o) { quickChat(G.me, o.i); return; } if (hitBtn(BTN.chat, x, y)) return; }
    else if (hitBtn(BTN.chat, x, y)) { INP.chatOpen = true; AU.play('hover'); return; }
    if (e.pointerType === 'touch') {
      INP.touchOn = true; INP.touch = INP.touch || {};
      // the strip along the top of the screen orbits the camera: drag sideways to look all the way round
      if (hitBtn(BTN.rec, x, y)) { INP.camU = Math.round((INP.camU || 0) / TAU) * TAU; INP.camP = 0; return; }
      if (y < VH * 0.2 && y > 70) { INP.touch.cam = { id: e.pointerId, lx: x, ly: y }; return; }
      if (hitBtn(BTN.sup, x, y)) { INP.touch.sup = { id: e.pointerId, ox: BTN.sup.cx, oy: BTN.sup.cy, dx: 0, dy: 0 }; INP.aimMode = 'super'; return; }
      if (hitBtn(BTN.dash, x, y)) { rDashMe(); return; }
      if (hitBtn(BTN.tech, x, y)) { doTech(G.me, G.me.aim); return; }
      if (hitBtn(BTN.od, x, y)) { doOD(G.me); return; }
      if (x > VW * 0.5) { INP.touch.atk = { id: e.pointerId, ox: x, oy: y, dx: 0, dy: 0, t: performance.now() }; INP.aimMode = 'atk'; }
      else INP.touch.mv = { id: e.pointerId, ox: x, oy: y, dx: 0, dy: 0 };
      return;
    }
    INP.hasMouse = true; INP.touchOn = false;
    if (hitBtn(BTN.rec, x, y)) { INP.camU = Math.round((INP.camU || 0) / TAU) * TAU; INP.camP = 0; AU.play('click'); return; }
    if (hitBtn(BTN.dash, x, y)) { rDashMe(); return; }
    if (hitBtn(BTN.sup, x, y)) { INP.aimMode = 'super'; INP.btnSup = true; return; }
    if (hitBtn(BTN.tech, x, y)) { doTech(G.me, INP.aimAng); return; }
    if (hitBtn(BTN.od, x, y)) { doOD(G.me); return; }
    if (e.button === 1) { const nw = performance.now(); if (nw - (INP.midT || 0) < 320) { INP.camU = Math.round((INP.camU || 0) / TAU) * TAU; INP.camP = 0; INP.camV = 0; } INP.midT = nw; INP.camDrag = { lx: x, ly: y, t: nw, v: 0 }; INP.camV = 0; e.preventDefault(); return; }
    if (e.button === 2) { INP.aimMode = 'super'; return; }
    if (e.button === 0) { INP.mouse.down = true; doAttack(G.me, INP.aimAng, INP.aimDist); }
  });
  CV.addEventListener('pointermove', e => {
    INP.mouse.x = e.clientX; INP.mouse.y = e.clientY; INP.rawX = e.clientX; INP.rawY = e.clientY;
    { const cd = INP.camDrag || (e.pointerType === 'touch' && INP.touch && INP.touch.cam && INP.touch.cam.id === e.pointerId ? INP.touch.cam : null); if (cd) { const du = -(e.clientX - cd.lx) * 0.0075 * (SAVE.d.camSens || 1) * (SAVE.d.camInv ? -1 : 1), nw = performance.now(), dtm = Math.max(8, nw - (cd.t || nw - 16)); cd.v = (cd.v || 0) * 0.5 + du / dtm * 1000 * 0.5; cd.t = nw; INP.camT = nw; INP.camU = (INP.camU || 0) + du; INP.camP = clamp((INP.camP || 0) + (e.clientY - cd.ly) * 0.003, -0.32, 0.42); cd.lx = e.clientX; cd.ly = e.clientY; if (e.pointerType === 'touch') return; } }
    if (e.pointerType === 'touch' && INP.touch) {
      for (const k of ['mv', 'atk', 'sup']) { const t = INP.touch[k]; if (t && t.id === e.pointerId) { let dx = e.clientX - t.ox, dy = e.clientY - t.oy; const l = Math.hypot(dx, dy), mx = 64; if (l > mx) { dx = dx / l * mx; dy = dy / l * mx; } t.dx = dx; t.dy = dy; } }
    } else if (e.pointerType === 'mouse') INP.hasMouse = true;
  });
  const up = e => {
    if (!G.on) return;
    if (e.pointerType === 'touch' && INP.touch) {
      const T2 = INP.touch;
      if (T2.mv && T2.mv.id === e.pointerId) T2.mv = null;
      if (T2.cam && T2.cam.id === e.pointerId) T2.cam = null;
      if (T2.atk && T2.atk.id === e.pointerId) { const t = T2.atk; T2.atk = null; INP.aimMode = null; if (Math.hypot(t.dx, t.dy) < 14) autoFire(false); else doAttack(G.me, INP.aimAng, INP.aimDist); }
      if (T2.sup && T2.sup.id === e.pointerId) { const t = T2.sup; T2.sup = null; INP.aimMode = null; if (Math.hypot(t.dx, t.dy) < 14) autoFire(true); else doSuper(G.me, INP.aimAng, INP.aimDist); }
      return;
    }
    if (e.button === 0) INP.mouse.down = false;
    if (e.button === 1) { if (INP.camDrag && performance.now() - INP.camDrag.t < 80) INP.camV = clamp(INP.camDrag.v || 0, -9, 9); INP.camDrag = null; }
    if ((e.button === 2 || INP.btnSup) && INP.aimMode === 'super') { INP.aimMode = null; INP.btnSup = false; doSuper(G.me, INP.aimAng, INP.aimDist); }
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
function updInput() {
  const me = G.me; if (!me) return;
  let mx = 0, my = 0; const k = INP.keys;
  if (k['w'] || k['arrowup']) my -= 1; if (k['s'] || k['arrowdown']) my += 1; if (k['a'] || k['arrowleft']) mx -= 1; if (k['d'] || k['arrowright']) mx += 1;
  if (INP.touch && INP.touch.mv) { mx = INP.touch.mv.dx / 64; my = INP.touch.mv.dy / 64; }
  // stick and keys are screen-relative: rotate them into the world by the camera's current turn
  // movement basis latch: while you hold a direction and the view orbits, your path stays straight and eases onto the new view
  { const r0 = R3.ok ? (R3.inRot || 0) : (G.flip ? Math.PI : 0); let r = r0;
    if (INP.look) { INP.mvRot = null; } else if (mx || my) { if (INP.mvRot == null) INP.mvRot = r0; else INP.mvRot += Math.atan2(Math.sin(r0 - INP.mvRot), Math.cos(r0 - INP.mvRot)) * 0.035; r = INP.mvRot; } else INP.mvRot = null;
    const c = Math.cos(r), s = Math.sin(r), x = mx * c - my * s; my = mx * s + my * c; mx = x; }
  INP.mx = mx; INP.my = my;
  // aim
  if (INP.touchOn && INP.touch) {
    const t = INP.touch.sup || INP.touch.atk;
    if (t && Math.hypot(t.dx, t.dy) > 10) { let a = Math.atan2(t.dy, t.dx) + (R3.ok ? (R3.inRot || 0) : (G.flip ? Math.PI : 0)); INP.aimAng = a; const rng = INP.touch.sup ? supRange(me) : atkRange(me); INP.aimDist = Math.hypot(t.dx, t.dy) / 64 * rng; me.aim = a; }
    else if (Math.hypot(mx, my) > 0.1) { me.aim = Math.atan2(my, mx); INP.aimAng = me.aim; INP.aimDist = null; }
  } else if (INP.look && R3.ok) { // mouse-look: you shoot where the camera faces; mouse Y sets how far (for lobs and aimed supers)
    if (INP.soft) { const nw = performance.now(), dt = Math.min(0.05, (nw - (INP.edT || nw)) / 1000), b = VW * 0.09, x = INP.rawX == null ? VW / 2 : INP.rawX, e = x < b ? -(1 - x / b) : x > VW - b ? (x - (VW - b)) / b : 0; INP.edT = nw;
      if (e) { INP.camU = (INP.camU || 0) + e * 2.4 * dt * ((SAVE.d && SAVE.d.camSens) || 1) * (SAVE.d && SAVE.d.camInv ? -1 : 1); INP.camT = nw; INP.camV = 0; } }
    const r = R3.inRot || 0, fa = Math.atan2(-Math.cos(r), Math.sin(r)), rng = INP.aimMode === 'super' ? supRange(me) : atkRange(me);
    INP.lookD = clamp(INP.lookD == null ? 0.8 : INP.lookD, 0.2, 1); const d = rng * INP.lookD;
    INP.mouse.wx = me.x + Math.cos(fa) * d; INP.mouse.wy = me.y - 24 + Math.sin(fa) * d;
    const sp = R3.proj(INP.mouse.wx / T, 0.3, INP.mouse.wy / T); if (sp && sp.ok) { INP.mouse.x = sp.x; INP.mouse.y = sp.y; }
    INP.aimAng = fa; INP.aimDist = d; if (me.alive) me.aim = fa;
    if (INP.mouse.down && canAttack(me) && G.t - (me.lastAtk || 0) > 0.42) doAttack(me, INP.aimAng, INP.aimDist);
  } else {
    let w = R3.ok ? R3.s2w(INP.mouse.x, INP.mouse.y) : s2w(INP.mouse.x, INP.mouse.y);
    if (G.flip && !R3.ok) w = { x: 2 * CAM.x - w.x, y: 2 * CAM.y - w.y };
    INP.mouse.wx = w.x; INP.mouse.wy = w.y;
    INP.aimAng = Math.atan2(w.y - (me.y - 24), w.x - me.x); INP.aimDist = Math.hypot(w.x - me.x, w.y - me.y);
    if (me.alive) me.aim = INP.aimAng;
    if (INP.mouse.down && canAttack(me) && G.t - (me.lastAtk || 0) > 0.42) doAttack(me, INP.aimAng, INP.aimDist);
  }
}

// ===================== MAIN LOOP =====================
let lastT = 0;
// match soundscape: intensity for the music, muffle while KO'd, heartbeat on low health, footsteps,
// rustling through bushes and a ticking clock in the final ten seconds
function matchAudio(dt) {
  const me = G.me, A = G.aud; if (!me || !A || !AU.on) return; AU.ambTick(dt);
  let hot = 0;
  if (G.mode !== 'practice' && G.mode !== 'orbit' && G.time < 30) hot = 1;
  if (G.mode === 'skirmish' && Math.max(G.score[0], G.score[1]) >= SKIRM_GOAL - 3) hot = 1;
  if (G.mode === 'hunt' && Math.abs(G.score[0] - G.score[1]) <= 2 && G.time < 60) hot = 1;
  if (G.mode === 'duel' && Math.max(G.score[0], G.score[1]) >= 2) hot = 1;
  if (G.mode === 'uplink' && Math.max(G.prog[0], G.prog[1]) > 75) hot = 1;
  if (G.mode === 'rush' && G.hold) hot = 1;
  if (G.mode === 'orbit' && G.ents.filter(e => e.type === 'b' && e.alive && !e.decoy).length <= 4) hot = 1;
  if (G.boss && G.boss.alive && G.boss.hp < G.boss.maxHp * 0.3) hot = 1;
  AU.int = G.over ? 0 : hot; AU.muffle(!me.alive && !G.over);
  if (me.alive && !G.over) {
    const low = me.hp < me.maxHp * 0.3; A.heart -= dt; if (low && A.heart <= 0) { A.heart = 0.55 + me.hp / me.maxHp * 2; AU.play('heart'); }
    const sp = Math.hypot(me.vx, me.vy); if (sp > 90 && !me.leap && !me.dash) { A.step -= dt * sp / 300; if (A.step <= 0) { A.step = 0.95; AU.play('step', 1, 0.8); } }
    const inB = tileAt(me.x, me.y) === 2; if (inB && sp > 60) { A.bush -= dt; if (A.bush <= 0) { A.bush = 0.45; AU.play('rustle', 1, 0.9); } } else A.bush = 0;
  }
  if (G.mode !== 'practice' && G.mode !== 'orbit' && !G.over) { const s = Math.ceil(G.time); if (s !== A.sec) { A.sec = s; if (s <= 10 && s > 0) AU.play('tick', s <= 3 ? 1.5 : 1); } }
}
// FINAL SURGE: the last 30 seconds of a timed match. The light turns to sunset fire, embers rise off the turf, the
// edges of the screen pulse with the kick drum, and every pilot's Super charges 50% faster to force a big finish
function surgeOn() { return G.mode !== 'practice' && G.mode !== 'orbit' && G.mode !== 'raid' && G.mode !== 'swarm'; }
function surgeTick(dt) {
  if (!G.surge && surgeOn() && !G.over && G.time > 0 && G.time <= 30.05 && (MODES[G.mode] ? MODES[G.mode].t : 0) >= 60) {
    G.surge = 1; if (G.ot) return; (G.pops = G.pops || []).push({ txt: 'FINAL SURGE', sub: 'Supers charge 50% faster', c: '#ff8a2a', t: 0, life: 2.6, size: 46 });
    AU.play('go'); AU.play('od'); G.shake = Math.max(G.shake || 0, 7); const me = G.me; if (me) { R3.wave(me.x, me.y, 1, 0.75, 1.1); ring(me.x, me.y, '#ff8a2a', 420, 0.8, 10); }
  }
  if (!Number.isFinite(G.surgeV)) G.surgeV = 0;
  G.surgeV += ((G.surge && !G.over ? 1 : 0) - G.surgeV) * Math.min(1, dt * 1.6);
}
function shakeK() { const o = SAVE.d && SAVE.d.gfx; return o && o.shake != null ? o.shake : 1; }
const FPSC = { t: 0, n: 0 };
// lightweight profiler (enable with NC.PROF.on = true): splits each frame into sim / scene build / GPU submit / HUD
const PROF = { on: false, n: 0, upd: 0, scene: 0, gpu: 0, hud: 0, max: 0, slow: 0 };
// a hidden tab gets no animation frames; in an online match a background ticker keeps the simulation (and, on the
// host, every bot) running so the match does not freeze for everyone else. Only one animation frame is ever queued.
let rafQ = false;
const BGT = { w: null, iv: 0, on: false,
  start() { if (this.on) return; this.on = true;
    try { if (!this.w) { const u = URL.createObjectURL(new Blob(['let i=0;onmessage=e=>{clearInterval(i);if(e.data)i=setInterval(()=>postMessage(0),50)}'], { type: 'text/javascript' })); this.w = new Worker(u); this.w.onmessage = () => BGT.tick(); } this.w.postMessage(1); }
    catch (e) { this.w = null; this.iv = setInterval(() => BGT.tick(), 50); } },
  stop() { if (!this.on) return; this.on = false; if (this.w) this.w.postMessage(0); clearInterval(this.iv); this.iv = 0; },
  tick() { if (!document.hidden || !G.on || !G.net) return this.stop(); const now = performance.now(); let left = Math.min(1, (now - lastT) / 1000); while (left > 0.001) { const st = Math.min(0.05, left); frame(lastT + st * 1000, true); left -= st; } },
};
document.addEventListener('visibilitychange', () => { if (document.hidden && G.on && G.net) BGT.start(); else BGT.stop(); });
function frame(now, bg) {
  if (!bg) rafQ = false;
  if (!rafQ) { rafQ = true; requestAnimationFrame(frame); }
  let dt = Math.min(0.05, (now - lastT) / 1000 || 0.016); lastT = now;
  if (document.body.classList.contains('showfps')) { FPSC.t += (now - (FPSC.l || now)) / 1000; FPSC.l = now; FPSC.n++; if (FPSC.t > 0.5) { const el = document.getElementById('fps'); if (el) el.textContent = Math.round(FPSC.n / FPSC.t) + ' FPS' + (R3.ok ? ` · ${['low', 'med', 'high'][R3.q]} ${Math.round(R3.r.getPixelRatio() * 100)}%` : ''); FPSC.t = 0; FPSC.n = 0; } }
  if (G.on && typeof DIR !== 'undefined') DIR.tick(dt);
  if (G.on && G.hitstop > 0) { G.hitstop -= dt; dt *= 0.08; } else if (G.on && G.slowT > 0) { G.slowT -= dt; dt *= 0.3; }
  const pf0 = PROF.on ? performance.now() : 0;
  if (G.on) {
    if (!G.paused) {
      G.t += dt;
      if (G.cd > 0) { const before = Math.ceil(G.cd); if (G.net && G.me) G.me.st.spawnProt = Math.max(G.me.st.spawnProt || 0, G.cd + 0.5); if (!(G.vs && G.cd > 3.2 && !G.briefOn)) G.cd -= dt; if (Math.ceil(G.cd) !== before && G.cd > 0 && before <= 4) AU.play('beep'); if (G.cd <= 0) { AU.play('go'); G.goT = G.t; for (const e of G.ents) if (e.type === 'b' && e.alive && visibleTo(e, G.me.team)) spawnBeam(e); } }
      if (G.cd <= 0) updInput();
      if (G.cd <= 0) {
        for (let i = G.ents.length - 1; i >= 0; i--) { const e = G.ents[i]; updEnt(e, dt); if (!e.alive && (e.type === 'd' || e.decoy || e.minion)) G.ents.splice(i, 1); }
        updTele(dt);
        for (let i = G.ents.length - 1; i >= 0; i--) if (G.ents[i].type === 'crate' && !G.ents[i].alive) G.ents.splice(i, 1);
        updProjs(dt); updAreas(dt); updPicks(dt); updMode(dt); augTick(dt); rdTick(dt); matchAudio(dt); surgeTick(dt); cacheTick(dt);
      } else { for (const e of G.ents) if (e.type === 'b') { e.st.spawnProt = Math.max(e.st.spawnProt || 0, 0.5); } }
      if (G.net) NET.tick(dt);
    }
    updParts(dt);
    if (bg) return;
    if (PROF.on) PROF.t1 = performance.now();
    renderGame(CX, dt);
    if (PROF.on) { const t2 = performance.now(), f = t2 - pf0; PROF.n++; PROF.upd += PROF.t1 - pf0; if (f > PROF.max) { PROF.max = f; PROF.worst = [PROF.t1 - pf0, (PROF.tg || t2) - PROF.t1, t2 - (PROF.tg || t2), G.t].map(v => +v.toFixed(1)); } if (f > 16.7) PROF.slow++; if (PROF.tg) PROF.hud += t2 - PROF.tg; PROF.tg = 0; }
  } else { if (document.body.classList.contains('xhair')) document.body.classList.remove('xhair'); if (UI.menuFrame) UI.menuFrame(dt, now / 1000); }
}

// ---------- mouse-look camera: the mouse turns the view (pointer lock). C unlocks for a free cursor and relocks ----------
function lookWant() { return !!(SAVE.d && SAVE.d.mlook === 1 && !INP.touchOn && R3.ok); } // mouse-look is opt-in (C): the default is a free cursor
// Real pointer lock where the browser allows it; where it is refused (embedded frames, a too-quick relock after Esc)
// a soft lock takes over: the cursor hides, mouse motion still turns the view, and holding it at a screen edge keeps turning.
function lookLock() {
  if (INP.plFail || !CV.requestPointerLock) { softLock(); return; }
  const t0 = performance.now(); INP.plWait = t0;
  // a refusal can arrive for the first (unadjusted) request while the plain fallback request succeeds: only give up if nothing locked
  const fail = () => setTimeout(() => { if (INP.plWait !== t0 || document.pointerLockElement === CV) return; INP.plWait = 0; if (!INP.plOK) INP.plFail = true; softLock(); }, 160);
  try { const r = CV.requestPointerLock({ unadjustedMovement: true }); if (r && r.catch) r.catch(() => { try { const r2 = CV.requestPointerLock(); if (r2 && r2.catch) r2.catch(fail); } catch (e) { fail(); } }); }
  catch (e) { try { CV.requestPointerLock(); } catch (e2) { fail(); return; } }
  setTimeout(() => { if (INP.plWait === t0 && document.pointerLockElement !== CV) fail(); }, 450);
  document.addEventListener('pointerlockerror', fail, { once: true });
}
function softLock() { INP.look = true; INP.soft = true; INP.edT = 0; CV.style.cursor = 'none'; }
function lookRelease() { INP.plWait = 0; if (document.pointerLockElement) document.exitPointerLock(); if (INP.soft) { INP.soft = false; CV.style.cursor = ''; } INP.look = false; INP.mouse.down = false; }
function lookToggle() {
  if (!SAVE.d || INP.touchOn) return; SAVE.d.mlook = SAVE.d.mlook === 1 ? 0 : 1; SAVE.save();
  if (SAVE.d.mlook) { lookLock(); G.pops.push({ txt: 'MOUSE-LOOK ON · C TO FREE CURSOR', c: '#9dfcff', t: 0, life: 1.4, size: 18, y: 0.3 }); }
  else { lookRelease(); G.pops.push({ txt: 'FREE CURSOR · C FOR MOUSE-LOOK', c: '#ffd23a', t: 0, life: 1.4, size: 18, y: 0.3 }); }
}
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === CV) { INP.plOK = true; INP.plFail = false; INP.plWait = 0; INP.soft = false; CV.style.cursor = ''; INP.look = true; } else if (!INP.soft) { INP.look = false; INP.mouse.down = false; } });
document.addEventListener('mousemove', e => { if (!INP.look) return; const sens = (SAVE.d && SAVE.d.camSens) || 1;
  // the cursor re-entering the window (or the browser re-centring it) reports one huge jump: that is not a turn
  if (Math.abs(e.movementX) > (INP.soft ? 220 : 420) || Math.abs(e.movementY) > (INP.soft ? 220 : 420)) return;
  INP.camU = (INP.camU || 0) + e.movementX * 0.0026 * sens * (SAVE.d && SAVE.d.camInv ? -1 : 1); INP.camT = performance.now(); INP.camV = 0;
  INP.lookD = clamp((INP.lookD == null ? 0.8 : INP.lookD) - e.movementY * 0.0022 * sens, 0.2, 1); });
document.addEventListener('mouseleave', () => { INP.rawX = null; });
window.addEventListener('blur', () => { if (INP.soft) lookRelease(); });
// never keep the mouse captured outside a live match
setInterval(() => { if (INP.look && (!G.on || G.over || (UI.el && UI.el.className !== 'scr-game') || !SAVE.d || SAVE.d.mlook !== 1)) lookRelease(); }, 250);
