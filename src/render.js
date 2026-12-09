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
  const sx = (Math.random() - 0.5) * G.shake, sy = (Math.random() - 0.5) * G.shake;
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
        const nm = e.name + (e.decoy ? '' : ''); g.strokeText(nm, e.x, y0 - 8); g.fillStyle = col; g.fillText(nm, e.x, y0 - 8);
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
  const lobLike = ['lob', 'mine', 'leap', 'heal', 'blackhole', 'freeze', 'orbital', 'storm', 'blink'].includes(k);
  const area = { lob: me.def.atk.aoe, mine: 80, leap: 120, heal: 150, blackhole: 160, freeze: 150, orbital: 150, storm: 160, blink: 100 }[k];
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
function quickChat(e, i) { if (!e || (e.chat && G.t - e.chat.t < 1.2)) return; e.chat = { i, t: G.t, n: ((e.chat && e.chat.n) || 0) + 1 }; if (e.local) AU.play('click'); }
function spawnBeam(e) { addP({ k: 'pillar', x: e.x, y: e.y, life: 0.55, c: e.local ? '#7dffef' : teamCol(e) }); ring(e.x, e.y, '#ffffff', 80, 0.35, 5); }
function drawChats(g) {
  for (const e of G.ents) {
    if (!e.chat || e.type !== 'b' || !e.alive) continue; const el = G.t - e.chat.t; if (el > 2.2 || el < 0) continue; if (!visibleTo(e, G.me.team)) continue;
    const q = QC[e.chat.i] || QC[0], s = el < 0.15 ? el / 0.15 * 1.15 : el < 0.25 ? 1.15 - (el - 0.15) * 1.5 : 1, a = el > 1.9 ? (2.2 - el) / 0.3 : 1;
    upright(g, e.x, e.y, () => { g.save(); g.translate(e.x, e.y - 150 - (e.z || 0)); g.scale(s, s); g.globalAlpha = a;
      g.font = '22px Bungee, "Russo One"'; const w = g.measureText(q[0]).width + 30;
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
function koPopup(big) {
  G.streak = (G.t - (G.lastKo || -99) < 7) ? (G.streak || 0) + 1 : 1; G.lastKo = G.t;
  const txt = ['KO!', 'DOUBLE KO!', 'TRIPLE KO!', 'RAMPAGE!', 'UNSTOPPABLE!'][Math.min(4, G.streak - 1)];
  G.pops.push({ txt, c: ['#ffd23a', '#30f0ff', '#ff3df2', '#ff8a1f', '#ff3d6e'][Math.min(4, G.streak - 1)], t: 0, life: 1.6, size: 64 + Math.min(4, G.streak - 1) * 8 });
  if (G.streak > 1) AU.play('reveal', G.streak);
}
const TIPS = ['WASD to move · mouse to aim · click to fire · SPACE auto-aims at the nearest foe', 'Hits charge your SUPER: press E or right-click to unleash it', 'Duck into bushes to vanish from sight, and use walls as cover', 'Upgrade pilots to Power 7 to unlock Tech gadgets (press Q)'];
const TIPS_T = ['Left stick moves · drag the right stick to aim · tap it to auto-fire', 'Hits charge your SUPER: drag the gold button to aim it, tap to auto-cast', 'Duck into bushes to vanish from sight, and use walls as cover', 'Upgrade pilots to Power 7 to unlock a Tech gadget button'];
function drawSupCine(g, dt) {
  const c = G.supCine; if (!c) return; c.t += dt; const L = 1.05; if (c.t > L) { G.supCine = null; return; }
  const inn = Math.min(1, c.t / 0.16), out = c.t > L - 0.22 ? (c.t - (L - 0.22)) / 0.22 : 0, e = 1 - Math.pow(1 - inn, 3), h = Math.min(70, VH * 0.1);
  g.save();
  if (c.t < 0.12) { g.fillStyle = hexA(c.c, 0.22 * (1 - c.t / 0.12)); g.fillRect(0, 0, VW, VH); }
  g.translate(VW / 2 + (1 - e) * -VW * 1.2 + out * VW * 1.2, VH * 0.3); g.rotate(-0.07);
  g.fillStyle = '#0b0420'; g.fillRect(-VW, -h / 2 - 6, VW * 2, h + 12);
  const gr = g.createLinearGradient(-VW / 2, 0, VW / 2, 0); gr.addColorStop(0, hexA(c.c1, 0)); gr.addColorStop(0.25, c.c1); gr.addColorStop(0.75, c.c); gr.addColorStop(1, hexA(c.c, 0)); g.fillStyle = gr; g.fillRect(-VW, -h / 2, VW * 2, h);
  g.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 9; i++) { const x = ((i * 173 + c.t * 1600) % (VW * 1.6)) - VW * 0.8, y = -h / 2 + 6 + (i * 37) % (h - 12); g.fillRect(x, y, 60 + (i % 3) * 40, 3); }
  g.font = `${Math.round(h * 0.22)}px "Russo One"`; g.textAlign = 'center'; g.fillStyle = '#0b0420'; g.fillText(`${c.p.toUpperCase()} · SUPER`, 0, -h * 0.27);
  otext(g, c.n.toUpperCase() + '!', 0, h * 0.1, Math.round(h * 0.52), '#ffffff', 8);
  g.restore();
}
function drawPops(g, dt) {
  G.pops = (G.pops || []).filter(p => (p.t += dt) < p.life);
  G.pops.forEach((p, i) => {
    const f = p.t / p.life, s = f < 0.12 ? 0.3 + f / 0.12 * 0.9 : f < 0.2 ? 1.2 - (f - 0.12) / 0.08 * 0.2 : 1;
    g.save(); g.globalAlpha = f > 0.75 ? 1 - (f - 0.75) / 0.25 : 1; g.translate(VW / 2, VH * (p.small ? 0.7 : 0.24) - i * 10 - (f > 0.75 ? (f - 0.75) * 120 : 0)); g.scale(s, s); g.rotate(-0.05);
    if (!p.small) { g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + p.t * 2; g.fillStyle = hexA(p.c, 0.18); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 160, a, a + 0.13); g.closePath(); g.fill(); } g.globalCompositeOperation = 'source-over'; }
    otext(g, p.txt, 0, 0, p.size, p.c, p.small ? 8 : 12); g.restore();
  });
}
function drawVS(g) {
  const me = G.me, el = 5.4 - G.cd, inF = clamp(el / 0.45, 0, 1), ease = 1 - Math.pow(1 - inF, 3), out = clamp((3.5 - G.cd) / 0.3, 0, 1);
  g.save(); g.globalAlpha = 1 - out;
  g.fillStyle = 'rgba(3,0,12,0.6)'; g.fillRect(0, 0, VW, VH);
  const teams = [me.team, 1 - me.team].map(t => G.ents.filter(e => e.type === 'b' && e.team === t));
  const cols = [['#3aa0ff', '#0a2a7a'], ['#ff3d6e', '#7a0a2a']];
  for (let side = 0; side < 2; side++) {
    const dir = side ? 1 : -1, off = (1 - ease) * VW * 0.7 * dir;
    g.save(); g.translate(off, 0);
    const gr = g.createLinearGradient(side ? VW : 0, 0, VW / 2, 0); gr.addColorStop(0, cols[side][1]); gr.addColorStop(1, cols[side][0]);
    g.fillStyle = gr; g.beginPath();
    if (!side) { g.moveTo(0, 0); g.lineTo(VW * 0.56, 0); g.lineTo(VW * 0.44, VH); g.lineTo(0, VH); } else { g.moveTo(VW, 0); g.lineTo(VW * 0.56, 0); g.lineTo(VW * 0.44, VH); g.lineTo(VW, VH); }
    g.closePath(); g.fill(); g.strokeStyle = '#0b0420'; g.lineWidth = 8; g.stroke();
    g.save(); g.clip(); g.globalAlpha = 0.12; g.fillStyle = '#fff'; for (let i = -20; i < 40; i++) { g.fillRect(i * 40 + (G.t * 60 % 40), 0, 14, VH); } g.restore();
    const list = teams[side], n = list.length, sz = Math.min(VH * 0.0042, VW * 0.0022);
    list.forEach((e, i) => {
      const x = side ? VW * (0.66 + i * 0.12) : VW * (0.34 - i * 0.12), y = VH * 0.62 + (i === 1 ? -VH * 0.05 : 0) + Math.sin(G.t * 3 + i) * 4;
      g.save(); g.translate(x, y); g.scale(sz * 1.4, sz * 1.4);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(0, 2, 30, 9, 0, 0, TAU); g.fill();
      drawFigure(g, e.def, palOf(e.def, e.skin), side ? Math.PI + 0.3 : -0.3, G.t + i, 0, {}); g.restore();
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
  otext(g, `${MODES[G.mode].n.toUpperCase()} · ${G.mapName.toUpperCase()}`, VW / 2, VH * 0.1 + (1 - ease) * -80, 26, MODES[G.mode].c, 7);
  g.restore();
}
const BTN = {}; // screen-space button rects for touch/click
function drawHUD(g, dt) {
  const me = G.me; g.setTransform(DPR, 0, 0, DPR, 0, 0);
  // low hp vignette & damage flash
  G.dmgFlash = Math.max(0, (G.dmgFlash || 0) - dt * 1.5);
  const low = me.alive ? clamp(1 - me.hp / me.maxHp / 0.35, 0, 1) : 0;
  if (low > 0 || G.dmgFlash > 0) { const a = Math.max(low * (0.35 + Math.sin(G.t * 6) * 0.12), G.dmgFlash); const gr = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.3, VW / 2, VH / 2, Math.max(VW, VH) * 0.75); gr.addColorStop(0, 'rgba(255,0,60,0)'); gr.addColorStop(1, `rgba(255,0,60,${a})`); g.fillStyle = gr; g.fillRect(0, 0, VW, VH); }
  const vg = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.45, VW / 2, VH / 2, Math.max(VW, VH) * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(3,0,12,0.28)'); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
  const sc = Math.min(1, VW / 900) * 0.25 + 0.75;
  // ---- top score panel ----
  g.save(); g.translate(VW / 2, 12);
  const pw = Math.min(360 * sc, VW - 150), ph = 62 * sc;
  g.fillStyle = '#0b0420'; rr(g, -pw / 2 - 3, -3, pw + 6, ph + 9, 17); g.fill(); { const pg = g.createLinearGradient(0, 0, 0, ph); pg.addColorStop(0, '#2e1870'); pg.addColorStop(1, '#170a40'); g.fillStyle = pg; } rr(g, -pw / 2, 0, pw, ph, 14); g.fill(); g.strokeStyle = hexA(MODES[G.mode].c, 0.9); g.lineWidth = 2.5; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.12)'; rr(g, -pw / 2 + 6, 4, pw - 12, ph * 0.3, 8); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const tm = G.mode === 'practice' ? '∞' : `${Math.max(0, Math.floor(G.time / 60))}:${String(Math.max(0, Math.floor(G.time % 60))).padStart(2, '0')}`;
  g.font = `800 ${16 * sc}px "Russo One"`; g.fillStyle = G.time < 20 && G.mode !== 'practice' && G.mode !== 'orbit' ? '#ff3d6e' : '#ffffff';
  if (G.mode !== 'orbit') g.fillText(tm, 0, ph * 0.32);
  const myT = me.team, sA = G.score[myT] | 0, sB = G.score[1 - myT] | 0;
  if (G.mode === 'orbit') {
    const alive = G.ents.filter(e => e.type === 'b' && e.alive && !e.decoy).length;
    g.font = `900 ${22 * sc}px "Russo One"`; g.fillStyle = '#ff3d6e'; g.fillText(`${alive} PILOTS LEFT`, 0, ph / 2);
  } else if (G.mode === 'raid') {
    g.font = `700 ${11 * sc}px "Russo One"`; g.fillStyle = hexA(MODES.raid.c, 0.95); g.fillText('TITAN RAID', 0, ph * 0.72);
  } else if (G.mode === 'practice') {
    g.font = `700 ${13 * sc}px "Russo One"`; g.fillStyle = '#4dff9a'; g.fillText('PRACTICE BAY', 0, ph * 0.72);
  } else {
    otext(g, sA + (G.mode === 'uplink' ? '%' : ''), -pw * 0.3, ph * 0.5, 28 * sc, '#3aa0ff', 6);
    otext(g, sB + (G.mode === 'uplink' ? '%' : ''), pw * 0.3, ph * 0.5, 28 * sc, '#ff3d6e', 6);
    if (G.mode === 'uplink') { const bw = pw * 0.36; g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(-bw / 2, ph * 0.62, bw, 6); g.fillStyle = '#3aa0ff'; g.fillRect(-bw / 2, ph * 0.62, bw / 2 * sA / 100, 6); g.fillStyle = '#ff3d6e'; g.fillRect(bw / 2 - bw / 2 * sB / 100, ph * 0.62, bw / 2 * sB / 100, 6); }
    else { g.font = `700 ${11 * sc}px "Russo One"`; g.fillStyle = hexA(MODES[G.mode].c, 0.95); g.fillText(MODES[G.mode].n.toUpperCase(), 0, ph * 0.72); }
    if (G.mode === 'rush' && G.hold) { const mine = G.hold.team === myT; g.font = `900 ${20 * sc}px "Russo One"`; g.fillStyle = mine ? '#3aa0ff' : '#ff3d6e'; g.fillText(`${mine ? 'HOLD' : 'STOP THEM'}  ${Math.ceil(G.hold.t)}`, 0, ph + 24 * sc); }
  }
  g.restore();
  if (G.mode === 'raid') drawBossBar(g, sc);
  if (G.net) drawNetHud(g, sc);
  // ---- kill feed ----
  g.textBaseline = 'alphabetic';
  G.feed.forEach((f, i) => {
    f.t -= dt / Math.max(1, G.feed.length); if (f.t <= 0) return; const a = Math.min(1, f.t);
    const y = 96 * sc + i * 26, x = VW - 16; g.globalAlpha = a; g.font = '700 13px "Russo One"'; g.textAlign = 'right';
    const vw = g.measureText(f.v).width; g.fillStyle = 'rgba(8,3,24,0.7)'; const kw = g.measureText(f.k).width; rr(g, x - vw - kw - 44, y - 16, vw + kw + 52, 22, 8); g.fill();
    g.fillStyle = f.vc; g.fillText(f.v, x, y); g.fillStyle = '#ffffff'; g.fillText('✕', x - vw - 10, y); g.fillStyle = f.kc; g.fillText(f.k, x - vw - 28, y); g.globalAlpha = 1;
  });
  G.feed = G.feed.filter(f => f.t > 0);
  // ---- minimap ----
  drawMinimap(g, sc);
  // ---- exit button ----
  BTN.exit = { x: 14, y: 14, w: 44, h: 44 };
  g.fillStyle = 'rgba(8,3,24,0.7)'; rr(g, 14, 14, 44, 44, 12); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.3)'; g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(28, 28); g.lineTo(44, 44); g.moveTo(44, 28); g.lineTo(28, 44); g.stroke();
  // ---- ability buttons ----
  drawButtons(g, sc);
  // ---- countdown ----
  if (G.cd > 3.2 && G.vs) drawVS(g);
  else if (G.cd > 0) {
    const n = Math.ceil(G.cd), f = G.cd % 1; g.textAlign = 'center'; g.textBaseline = 'middle';
    const s = 1 + (1 - f) * 0.4; g.save(); g.translate(VW / 2, VH * 0.42); g.scale(s, s);
    if (n <= 3) otext(g, String(n), 0, 0, 120, ['#ff3d6e', '#ffd23a', '#4dff9a'][n - 1] || '#fff', 14); g.restore();
    g.font = '700 18px "Russo One"'; g.fillStyle = '#fff'; g.fillText(`${MODES[G.mode].n.toUpperCase()}  ·  ${G.mapName.toUpperCase()}`, VW / 2, VH * 0.42 + 80);
    g.font = '500 15px "Baloo 2"'; g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillText(MODES[G.mode].d, VW / 2, VH * 0.42 + 108);
  } else if (G.t - G.goT < 0.9) { const f = (G.t - G.goT) / 0.9; g.save(); g.globalAlpha = 1 - Math.max(0, f - 0.6) / 0.4; g.translate(VW / 2, VH * 0.42); g.rotate(-0.06); g.scale(f < 0.15 ? 2.4 - f / 0.15 * 1.4 : 1, f < 0.15 ? 2.4 - f / 0.15 * 1.4 : 1); otext(g, 'FIGHT!', 0, 0, 110, '#ffd23a', 16); g.restore(); }
  drawPops(g, dt);
  drawSupCine(g, dt);
  if (G.tip >= 0 && G.cd <= 0 && !G.over) { G.tipT += dt; const T2 = INP.touchOn ? TIPS_T : TIPS; const L = 8; if (G.tipT > L) G.tip = -1; else { const a = Math.min(1, G.tipT * 3, (L - G.tipT) * 2), txt = T2[G.tip % T2.length]; g.save(); g.globalAlpha = a; g.font = '700 16px "Baloo 2"'; const w = Math.min(VW - 40, g.measureText(txt).width + 70), x = VW / 2 - w / 2, y = VH - (INP.touchOn ? 260 : 150) - (1 - a) * 20; g.fillStyle = '#0b0420'; rr(g, x - 3, y - 3, w + 6, 46, 16); g.fill(); g.fillStyle = '#2a1878'; rr(g, x, y, w, 40, 14); g.fill(); g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(x + 22, y + 20, 11, 0, TAU); g.fill(); g.fillStyle = '#0b0420'; g.font = '900 15px "Russo One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', x + 22, y + 21); g.fillStyle = '#fff'; g.font = '700 16px "Baloo 2"'; g.textAlign = 'left'; g.fillText(txt, x + 42, y + 21, w - 52); g.restore(); } }
  if (G.net && me.pending) { g.textAlign = 'center'; g.fillStyle = 'rgba(8,3,24,0.8)'; rr(g, VW / 2 - 200, VH * 0.45 - 34, 400, 64, 14); g.fill(); g.font = '800 18px "Russo One"'; g.fillStyle = '#7dffef'; g.fillText(NET.hostCache && NET.hostCache.ph === 'end' ? 'Round ending, next one soon…' : 'Syncing with arena…', VW / 2, VH * 0.45); return; }
  // dead banner
  if (!me.alive && !G.over) {
    g.textAlign = 'center'; g.fillStyle = 'rgba(8,3,24,0.7)'; rr(g, VW / 2 - 170, VH * 0.25 - 34, 340, 60, 14); g.fill();
    g.font = '900 22px "Russo One"'; g.fillStyle = '#ff3d6e';
    g.fillText(G.mode === 'orbit' ? 'ELIMINATED' : `RESPAWNING IN ${Math.ceil(me.rsp)}`, VW / 2, VH * 0.25);
  }
  // game over banner
  if (G.over) {
    const f = Math.min(1, (G.overT = (G.overT || 0) + dt) * 2), r = G.result.res;
    g.fillStyle = `rgba(3,0,12,${0.5 * f})`; g.fillRect(0, 0, VW, VH);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(VW / 2, VH * 0.42); g.scale(0.6 + f * 0.4, 0.6 + f * 0.4);
    const txt = G.mode === 'orbit' ? `#${G.result.place}` : r === 'win' ? 'VICTORY' : r === 'lose' ? 'DEFEAT' : 'DRAW';
    const col = r === 'win' ? '#ffd23a' : r === 'lose' ? '#ff3d6e' : '#7dffef';
    g.rotate(-0.05); otext(g, txt, 0, 0, 100, col, 16); g.restore();
  }
  g.textBaseline = 'alphabetic';
}
// live link status: seats filled, host role and connection quality
function drawNetHud(g, sc) {
  const h = NET.hud(), x = 66, y = 14, w = 132 * sc + 18, H2 = 44;
  const col = h.q === 'good' ? '#4dff9a' : h.q === 'weak' ? '#ffd23a' : '#ff3d6e';
  g.save(); g.fillStyle = 'rgba(8,3,24,0.7)'; rr(g, x, y, w, H2, 12); g.fill(); g.strokeStyle = hexA(col, 0.5); g.lineWidth = 1.5; g.stroke();
  // signal bars
  const lit = h.q === 'good' ? 3 : h.q === 'weak' ? 2 : 1;
  for (let i = 0; i < 3; i++) { g.fillStyle = i < lit ? col : 'rgba(255,255,255,0.18)'; const bh = 6 + i * 5; rr(g, x + 10 + i * 7, y + 30 - bh, 5, bh, 2); g.fill(); }
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = `800 ${12 * sc}px "Russo One"`; g.fillStyle = '#ffffff';
  g.fillText(h.q === 'lost' ? 'Reconnecting…' : `${h.n}/${h.cap} pilots`, x + 36, y + 15);
  g.font = `600 ${11 * sc}px "Baloo 2"`; g.fillStyle = h.host ? '#7dffef' : 'rgba(255,255,255,0.65)';
  g.fillText(h.host ? 'You are hosting' : h.q === 'weak' ? 'Unstable link' : 'Live arena', x + 36, y + 31);
  if (h.q === 'lost') { g.globalAlpha = 0.5 + Math.sin(G.t * 8) * 0.5; g.fillStyle = col; g.beginPath(); g.arc(x + w - 12, y + 12, 4, 0, TAU); g.fill(); }
  g.restore();
}
function drawMinimap(g, sc) {
  const m = G.map; const s = Math.min(150 * sc / Math.max(m.W, m.H), 6), w = m.W * s, h = m.H * s, x0 = 14, y0 = 70;
  if (VW < 520) return;
  if (!G.miniC || G.mapDirty) {
    const c = G.miniC || mkCanvas(m.W * 4, m.H * 4); const mg = c.getContext('2d'); mg.clearRect(0, 0, c.width, c.height);
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { const v = m.t[y * m.W + x]; const th = MG.th || {}; mg.fillStyle = v === 1 ? (th.front || '#5a4aa8') : v === 2 ? (th.bush ? th.bush[1] : '#5a1a7a') : v === 3 ? 'rgba(0,0,0,0)' : v === 4 ? '#62f6ff' : v === 5 ? '#7dffef' : (th.a || '#1a1040'); mg.fillRect(x * 4, y * 4, 4, 4); }
    G.miniC = c; G.mapDirty = false;
  }
  g.save(); g.globalAlpha = 0.92; g.fillStyle = '#0b0420'; rr(g, x0 - 4, y0 - 4, w + 8, h + 8, 8); g.fill(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
  if (G.flip) { g.translate(x0 + w, y0 + h); g.rotate(Math.PI); g.translate(-x0, -y0); }
  g.drawImage(G.miniC, x0, y0, w, h);
  for (const e of G.ents) { if (!e.alive || e.type !== 'b' || !visibleTo(e, G.me.team)) continue; g.fillStyle = teamCol(e); g.beginPath(); g.arc(x0 + e.x / T * s, y0 + e.y / T * s, e === G.me ? 3.5 : 2.5, 0, TAU); g.fill(); }
  if (G.boss && G.boss.alive) { g.fillStyle = G.boss.c1; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(x0 + G.boss.x / T * s, y0 + G.boss.y / T * s, 6, 0, TAU); g.fill(); g.stroke(); }
  if (G.ring) { g.strokeStyle = '#ff3d6e'; g.lineWidth = 1.5; g.beginPath(); g.arc(x0 + G.ring.x / T * s, y0 + G.ring.y / T * s, G.ring.r / T * s, 0, TAU); g.stroke(); }
  g.restore();
}
function drawButtons(g, sc) {
  const me = G.me, touch = INP.touchOn;
  const R = touch ? 64 : 40, bx = VW - (touch ? 110 : 70), by = VH - (touch ? 120 : 70);
  // attack (touch only shows stick)
  if (touch) {
    BTN.atk = { cx: bx, cy: by, r: R };
    g.fillStyle = 'rgba(255,176,32,0.12)'; g.beginPath(); g.arc(bx, by, R, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,176,32,0.6)'; g.lineWidth = 3; g.stroke();
    const t = INP.touch && INP.touch.atk; const kx = t ? bx + t.dx : bx, ky = t ? by + t.dy : by;
    g.fillStyle = '#ffb020'; g.beginPath(); g.arc(kx, ky, R * 0.45, 0, TAU); g.fill();
    // move stick
    const mv = INP.touch && INP.touch.mv; if (mv) { g.fillStyle = 'rgba(48,240,255,0.1)'; g.beginPath(); g.arc(mv.ox, mv.oy, 64, 0, TAU); g.fill(); g.strokeStyle = 'rgba(48,240,255,0.5)'; g.stroke(); g.fillStyle = 'rgba(48,240,255,0.8)'; g.beginPath(); g.arc(mv.ox + mv.dx, mv.oy + mv.dy, 28, 0, TAU); g.fill(); }
    else { g.fillStyle = 'rgba(255,255,255,0.06)'; g.beginPath(); g.arc(110, VH - 120, 64, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.18)'; g.stroke(); }
  }
  // super
  const port = VH > VW;
  const sx = touch ? (port ? bx - 10 : bx - 130) : VW - 80, sy = touch ? (port ? by - 150 : by - 20) : VH - 80, sr = touch ? 48 : 38;
  BTN.sup = { cx: sx, cy: sy, r: sr };
  const ready = me.sup >= 1;
  g.fillStyle = '#0b0420'; g.beginPath(); g.arc(sx, sy + 3, sr + 4, 0, TAU); g.fill();
  g.fillStyle = ready ? 'rgba(255,210,58,0.25)' : 'rgba(8,3,24,0.7)'; g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.15)'; g.lineWidth = 6; g.beginPath(); g.arc(sx, sy, sr - 3, 0, TAU); g.stroke();
  g.strokeStyle = ready ? '#ffd23a' : '#d0a020'; g.beginPath(); g.arc(sx, sy, sr - 3, -Math.PI / 2, -Math.PI / 2 + TAU * me.sup); g.stroke();
  if (ready) { g.globalCompositeOperation = 'lighter'; drawGlow(g, '#ffd23a', sx, sy, sr * 1.6 + Math.sin(G.t * 6) * 6, 0.6); g.globalCompositeOperation = 'source-over'; }
  drawStar(g, sx, sy, sr * 0.42, ready ? '#ffffff' : 'rgba(255,255,255,0.35)');
  if (!touch) { g.font = '700 11px "Russo One"'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('E / RMB', sx, sy + sr + 15); }
  // tech
  const tx = touch ? (port ? bx - 115 : bx - 60) : VW - 170, ty = touch ? (port ? by - 100 : by - 120) : VH - 66, tr = touch ? 34 : 28;
  if (me.tech) {
    BTN.tech = { cx: tx, cy: ty, r: tr };
    const ok = me.techN > 0 && me.techCD <= 0;
    g.fillStyle = ok ? 'rgba(77,255,154,0.25)' : 'rgba(8,3,24,0.7)'; g.beginPath(); g.arc(tx, ty, tr, 0, TAU); g.fill(); g.strokeStyle = ok ? '#4dff9a' : '#335'; g.lineWidth = 3; g.stroke();
    if (me.techCD > 0) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.moveTo(tx, ty); g.arc(tx, ty, tr, -Math.PI / 2, -Math.PI / 2 + TAU * me.techCD / 6); g.fill(); }
    g.font = '900 11px "Russo One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText({ heal: 'HEAL', blink: 'BLINK', shield: 'GUARD', pulse: 'PULSE', haste: 'BOOST', reload: 'AMMO', mine: 'MINE', emp: 'EMP', barrier: 'WALL', surge: 'SURGE' }[me.tech], tx, ty - 2);
    g.font = '900 10px "Russo One"'; g.fillStyle = '#4dff9a'; g.fillText('×' + me.techN, tx, ty + 12); g.textBaseline = 'alphabetic';
    if (!touch) { g.font = '700 11px "Russo One"'; g.fillStyle = '#fff'; g.fillText('Q', tx, ty + tr + 15); }
  } else BTN.tech = null;
  // overdrive
  if (me.hasOD) {
    const ox = touch ? (port ? bx - 95 : bx - 150) : VW - 250, oy = touch ? (port ? by - 205 : by - 110) : VH - 66, orr = touch ? 30 : 26;
    BTN.od = { cx: ox, cy: oy, r: orr };
    const ok = me.od >= 1;
    g.fillStyle = me.odT > 0 ? 'rgba(255,61,242,0.4)' : ok ? 'rgba(255,61,242,0.25)' : 'rgba(8,3,24,0.7)'; g.beginPath(); g.arc(ox, oy, orr, 0, TAU); g.fill();
    g.strokeStyle = '#ff3df2'; g.lineWidth = 4; g.beginPath(); g.arc(ox, oy, orr - 2, -Math.PI / 2, -Math.PI / 2 + TAU * (me.odT > 0 ? me.odT / 5.5 : me.od)); g.stroke();
    if (ok) { g.globalCompositeOperation = 'lighter'; drawGlow(g, '#ff3df2', ox, oy, orr * 1.7, 0.5 + Math.sin(G.t * 8) * 0.3); g.globalCompositeOperation = 'source-over'; }
    g.font = '900 11px "Russo One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('OVR', ox, oy); g.textBaseline = 'alphabetic';
    if (!touch) { g.font = '700 11px "Russo One"'; g.fillText('F', ox, oy + orr + 15); }
  } else BTN.od = null;
  if (!touch) { g.font = '600 12px "Baloo 2"'; g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillText('WASD move · Mouse aim · Click attack · Space auto-aim · 1-6 quick chat', 16, VH - 16); }
  // quick chat
  const cx = VW - 36, cy = port ? 150 : 110; BTN.chat = { cx, cy, r: 22 };
  g.fillStyle = '#0b0420'; g.beginPath(); g.arc(cx, cy + 3, 25, 0, TAU); g.fill(); g.fillStyle = INP.chatOpen ? '#ffd23a' : '#2e1870'; g.beginPath(); g.arc(cx, cy, 22, 0, TAU); g.fill(); g.strokeStyle = '#7dffef'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#ffffff'; rr(g, cx - 11, cy - 9, 22, 15, 5); g.fill(); g.beginPath(); g.moveTo(cx - 4, cy + 5); g.lineTo(cx - 7, cy + 11); g.lineTo(cx + 2, cy + 5); g.fill();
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
  const t = autoTarget(me, isSuper ? supRange(me) : atkRange(me));
  let a = me.aim, d = null;
  if (t) { const tt = Math.hypot(t.x - me.x, t.y - me.y) / (me.def.atk.v || 1500); a = Math.atan2(t.y + (t.vy || 0) * tt * 0.6 - me.y, t.x + (t.vx || 0) * tt * 0.6 - me.x); d = Math.hypot(t.x - me.x, t.y - me.y); }
  else if (Math.hypot(INP.mx, INP.my) > 0.1) a = Math.atan2(INP.my, INP.mx);
  me.aim = a;
  isSuper ? doSuper(me, a, d) : doAttack(me, a, d);
}
function setupInput() {
  const key = (e, v) => {
    if (!G.on) return; const k = e.key.toLowerCase(); INP.keys[k] = v;
    if (v && !e.repeat) {
      if (k === ' ') { autoFire(false); e.preventDefault(); }
      if (k === 'q') doTech(G.me, INP.aimAng);
      if (k === 'f') doOD(G.me);
      if (k === 'e') INP.aimMode = 'super';
      if (k === 'escape') UI.confirmExit();
      if (k >= '1' && k <= '6' && G.cd <= 0) quickChat(G.me, +k - 1);
    }
    if (!v && k === 'e' && INP.aimMode === 'super') { INP.aimMode = null; doSuper(G.me, INP.aimAng, INP.aimDist); }
  };
  addEventListener('keydown', e => key(e, true)); addEventListener('keyup', e => key(e, false));
  CV.addEventListener('contextmenu', e => e.preventDefault());
  const hitBtn = (b, x, y) => b && Math.hypot(x - b.cx, y - b.cy) < b.r + 8;
  CV.addEventListener('pointerdown', e => {
    if (!G.on) { AU.init(); UI.canvasTap(e.clientX, e.clientY); return; } AU.init();
    const x = e.clientX, y = e.clientY;
    if (BTN.exit && x < 64 && y < 64) { UI.confirmExit(); return; }
    if (INP.chatOpen) { const o = (BTN.chatOpts || []).find(b => Math.abs(x - b.cx) < 64 && Math.abs(y - b.cy) < 21); INP.chatOpen = false; if (o) { quickChat(G.me, o.i); return; } if (hitBtn(BTN.chat, x, y)) return; }
    else if (hitBtn(BTN.chat, x, y)) { INP.chatOpen = true; AU.play('hover'); return; }
    if (e.pointerType === 'touch') {
      INP.touchOn = true; INP.touch = INP.touch || {};
      if (hitBtn(BTN.sup, x, y)) { INP.touch.sup = { id: e.pointerId, ox: BTN.sup.cx, oy: BTN.sup.cy, dx: 0, dy: 0 }; INP.aimMode = 'super'; return; }
      if (hitBtn(BTN.tech, x, y)) { doTech(G.me, G.me.aim); return; }
      if (hitBtn(BTN.od, x, y)) { doOD(G.me); return; }
      if (x > VW * 0.5) { INP.touch.atk = { id: e.pointerId, ox: x, oy: y, dx: 0, dy: 0, t: performance.now() }; INP.aimMode = 'atk'; }
      else INP.touch.mv = { id: e.pointerId, ox: x, oy: y, dx: 0, dy: 0 };
      return;
    }
    INP.hasMouse = true; INP.touchOn = false;
    if (hitBtn(BTN.sup, x, y)) { INP.aimMode = 'super'; INP.btnSup = true; return; }
    if (hitBtn(BTN.tech, x, y)) { doTech(G.me, INP.aimAng); return; }
    if (hitBtn(BTN.od, x, y)) { doOD(G.me); return; }
    if (e.button === 2) { INP.aimMode = 'super'; return; }
    if (e.button === 0) { INP.mouse.down = true; doAttack(G.me, INP.aimAng, INP.aimDist); }
  });
  CV.addEventListener('pointermove', e => {
    INP.mouse.x = e.clientX; INP.mouse.y = e.clientY;
    if (e.pointerType === 'touch' && INP.touch) {
      for (const k of ['mv', 'atk', 'sup']) { const t = INP.touch[k]; if (t && t.id === e.pointerId) { let dx = e.clientX - t.ox, dy = e.clientY - t.oy; const l = Math.hypot(dx, dy), mx = 64; if (l > mx) { dx = dx / l * mx; dy = dy / l * mx; } t.dx = dx; t.dy = dy; } }
    } else if (e.pointerType === 'mouse') INP.hasMouse = true;
  });
  const up = e => {
    if (!G.on) return;
    if (e.pointerType === 'touch' && INP.touch) {
      const T2 = INP.touch;
      if (T2.mv && T2.mv.id === e.pointerId) T2.mv = null;
      if (T2.atk && T2.atk.id === e.pointerId) { const t = T2.atk; T2.atk = null; INP.aimMode = null; if (Math.hypot(t.dx, t.dy) < 14) autoFire(false); else doAttack(G.me, INP.aimAng, INP.aimDist); }
      if (T2.sup && T2.sup.id === e.pointerId) { const t = T2.sup; T2.sup = null; INP.aimMode = null; if (Math.hypot(t.dx, t.dy) < 14) autoFire(true); else doSuper(G.me, INP.aimAng, INP.aimDist); }
      return;
    }
    if (e.button === 0) INP.mouse.down = false;
    if ((e.button === 2 || INP.btnSup) && INP.aimMode === 'super') { INP.aimMode = null; INP.btnSup = false; doSuper(G.me, INP.aimAng, INP.aimDist); }
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
function updInput() {
  const me = G.me; if (!me) return;
  let mx = 0, my = 0; const k = INP.keys;
  if (k['w'] || k['arrowup']) my -= 1; if (k['s'] || k['arrowdown']) my += 1; if (k['a'] || k['arrowleft']) mx -= 1; if (k['d'] || k['arrowright']) mx += 1;
  if (INP.touch && INP.touch.mv) { mx = INP.touch.mv.dx / 64; my = INP.touch.mv.dy / 64; }
  if (G.flip) { mx = -mx; my = -my; }
  INP.mx = mx; INP.my = my;
  // aim
  if (INP.touchOn && INP.touch) {
    const t = INP.touch.sup || INP.touch.atk;
    if (t && Math.hypot(t.dx, t.dy) > 10) { let a = Math.atan2(t.dy, t.dx); if (G.flip) a += Math.PI; INP.aimAng = a; const rng = INP.touch.sup ? supRange(me) : atkRange(me); INP.aimDist = Math.hypot(t.dx, t.dy) / 64 * rng; me.aim = a; }
    else if (Math.hypot(mx, my) > 0.1) { me.aim = Math.atan2(my, mx); INP.aimAng = me.aim; INP.aimDist = null; }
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
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastT) / 1000 || 0.016); lastT = now;
  if (G.on && G.hitstop > 0) { G.hitstop -= dt; dt *= 0.08; } else if (G.on && G.slowT > 0) { G.slowT -= dt; dt *= 0.3; }
  if (G.on) {
    if (!G.paused) {
      G.t += dt;
      if (G.cd > 0) { const before = Math.ceil(G.cd); G.cd -= dt; if (Math.ceil(G.cd) !== before && G.cd > 0 && before <= 4) AU.play('beep'); if (G.cd <= 0) { AU.play('go'); G.goT = G.t; for (const e of G.ents) if (e.type === 'b' && e.alive && visibleTo(e, G.me.team)) spawnBeam(e); } }
      if (G.cd <= 0) updInput();
      if (G.cd <= 0) {
        for (let i = G.ents.length - 1; i >= 0; i--) { const e = G.ents[i]; updEnt(e, dt); if (!e.alive && (e.type === 'd' || e.decoy || e.minion)) G.ents.splice(i, 1); }
        updTele(dt);
        for (let i = G.ents.length - 1; i >= 0; i--) if (G.ents[i].type === 'crate' && !G.ents[i].alive) G.ents.splice(i, 1);
        updProjs(dt); updAreas(dt); updPicks(dt); updMode(dt);
      } else { for (const e of G.ents) if (e.type === 'b') { e.st.spawnProt = Math.max(e.st.spawnProt || 0, 0.5); } }
      if (G.net) NET.tick(dt);
    }
    updParts(dt);
    renderGame(CX, dt);
  } else if (UI.menuFrame) { UI.menuFrame(dt, now / 1000); }
}
