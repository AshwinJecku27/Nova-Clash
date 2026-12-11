// ===================== NEON ART DIRECTION =====================
// Dark armoured arenas lit by their own circuitry: glossy metal floors with pulsing traces, walls
// with glowing trims, bioluminescent reeds for cover, and a hull of plating under the deck. Every
// biome has its own palette; reflections come from a generated neon "studio" environment map.
const NEO = {
  hunt:     { n: 'Neon Foundry',  fl: '#1b2030', fl2: '#222a3e', glow: '#2ee6ff', acc: '#ff3df2', wall: '#262d42', wall2: '#363f5c', trim: '#2ee6ff', leaf: ['#04121a', '#0c3a48'], tip: '#4dffd8', crys: '#5ee8ff', hull: ['#1a1f30', '#030409'], fog: '#060914', rim: '#2ee6ff', fill: '#ff3df2', key: '#e6ecff' },
  rush:     { n: 'Plasma Core',   fl: '#1e1828', fl2: '#271f35', glow: '#c04dff', acc: '#ff7ad8', wall: '#2c2242', wall2: '#3e2f5c', trim: '#d06bff', leaf: ['#12061c', '#3a1352'], tip: '#ff7ad8', crys: '#ff7ad8', hull: ['#1f1730', '#050308'], fog: '#0b0614', rim: '#c04dff', fill: '#ff7ad8', key: '#f3e6ff' },
  uplink:   { n: 'Cryo Relay',    fl: '#202a38', fl2: '#283546', glow: '#7df4ff', acc: '#ffffff', wall: '#2c394c', wall2: '#40526c', trim: '#9ff8ff', leaf: ['#061820', '#16465a'], tip: '#bffcff', crys: '#8ff8ff', hull: ['#1f2938', '#04070b'], fog: '#08101a', rim: '#9ff8ff', fill: '#4a7bff', key: '#eef8ff' },
  orbit:    { n: 'Solar Furnace', fl: '#1e1714', fl2: '#271d18', glow: '#ff6a2a', acc: '#ffd23a', wall: '#2c211c', wall2: '#3e2e26', trim: '#ff7a3a', leaf: ['#160804', '#4a1a0a'], tip: '#ffb43a', crys: '#ff6a3a', hull: ['#241a16', '#060302'], fog: '#0e0705', rim: '#ff6a2a', fill: '#ffd23a', key: '#fff0e0' },
  raid:     { n: 'Titan Forge',   fl: '#1c1518', fl2: '#251b1f', glow: '#ff8a2a', acc: '#ff3d3d', wall: '#2a1f24', wall2: '#3b2a31', trim: '#ff8a2a', leaf: ['#160606', '#4a160c'], tip: '#ffb43a', crys: '#ff9a3c', hull: ['#221719', '#050203'], fog: '#0d0607', rim: '#ff8a2a', fill: '#ff3d3d', key: '#ffe8dc' },
  skirmish: { n: 'Void Rift',     fl: '#17162c', fl2: '#1e1c38', glow: '#8a7aff', acc: '#9dff3d', wall: '#24213e', wall2: '#342f58', trim: '#9a8aff', leaf: ['#0a0818', '#22184a'], tip: '#9dff3d', crys: '#b9a8ff', hull: ['#1b1932', '#040309'], fog: '#080716', rim: '#8a7aff', fill: '#9dff3d', key: '#ecebff' },
  duel:     { n: 'Crimson Arena', fl: '#1c1418', fl2: '#261a20', glow: '#ff3d6e', acc: '#ffd6e0', wall: '#2c1d24', wall2: '#3e2932', trim: '#ff4f7e', leaf: ['#16060a', '#4a1022'], tip: '#ff8ab0', crys: '#ff7aa0', hull: ['#231619', '#050203'], fog: '#0e0609', rim: '#ff3d6e', fill: '#ffd6e0', key: '#fff0f4' },
  swarm:    { n: 'Bio Hive',      fl: '#141c15', fl2: '#1a251b', glow: '#9dff3d', acc: '#c86ad8', wall: '#1f2a21', wall2: '#2d3c2f', trim: '#a8ff4a', leaf: ['#061206', '#174a14'], tip: '#d8ff6a', crys: '#c86ad8', hull: ['#18211a', '#030503'], fog: '#060c06', rim: '#9dff3d', fill: '#c86ad8', key: '#f0ffe6' },
  ball:     { n: 'Hyper Pitch',   fl: '#162028', fl2: '#1c2832', glow: '#eaf6ff', acc: '#ffb43a', wall: '#232e3a', wall2: '#334352', trim: '#ffb43a', leaf: ['#04141c', '#0c3a50'], tip: '#5ad8ff', crys: '#ffb43a', hull: ['#1a2530', '#030508'], fog: '#060b10', rim: '#5ad8ff', fill: '#ffb43a', key: '#f2f8ff' },
  practice: { n: 'Sim Grid',      fl: '#0f1a2c', fl2: '#142238', glow: '#3a9cff', acc: '#4dff9a', wall: '#1a2a44', wall2: '#263c60', trim: '#4ab0ff', leaf: ['#041020', '#0c2e52'], tip: '#4dff9a', crys: '#4ab0ff', hull: ['#14203a', '#02040a'], fog: '#050a16', rim: '#3a9cff', fill: '#4dff9a', key: '#e8f2ff' },
};
function neo(mode) { return NEO[mode || G.mode] || NEO.hunt; }
// standard material whose vertices carry their own glow (aE): trims, lights and tips shine without extra meshes
function mVE(key, o) {
  const m = new TH3.MeshStandardMaterial(Object.assign({ vertexColors: true, metalness: 0.62, roughness: 0.36 }, o || {}));
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aE;\nvarying float vE;\nvoid main() {\n\tvE = aE;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vE;\nvoid main() {').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vColor.rgb * vE;');
  };
  m.customProgramCacheKey = () => 'mve-' + key; return m;
}
// flat colour + glow per vertex; e = glow strength (0 = none)
function paintE(g, c, e) { g = paintGeo(g, c); const n = g.attributes.position.count; g.setAttribute('aE', new TH3.BufferAttribute(new Float32Array(n).fill(e || 0), 1)); return g; }
function withE(g, fn) { const p = g.attributes.position, n = p.count, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = typeof fn === 'function' ? fn(p.getX(i), p.getY(i), p.getZ(i)) : (fn || 0); g.setAttribute('aE', new TH3.BufferAttribute(a, 1)); return g; }
// a dark studio lined with coloured light panels, prefiltered into reflections for every metal surface
const NEOENV = new Map();
function neoEnv(r, nt) {
  const k = nt.glow + nt.acc + nt.rim; if (NEOENV.has(k)) return NEOENV.get(k);
  const s = new TH3.Scene(); s.background = new TH3.Color('#05060c');
  const room = new TH3.Mesh(new TH3.BoxGeometry(24, 12, 24), new TH3.MeshBasicMaterial({ color: new TH3.Color('#0b0d18'), side: TH3.BackSide })); room.position.y = 4; s.add(room);
  const panel = (c, k2, w, h, x, y, z, rx, ry) => { const m = new TH3.Mesh(new TH3.PlaneGeometry(w, h), new TH3.MeshBasicMaterial({ color: new TH3.Color(c).multiplyScalar(k2), side: TH3.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); s.add(m); };
  panel('#ffffff', 2.2, 10, 3, 0, 9.9, 0, Math.PI / 2);                       // overhead softbox
  panel(nt.glow, 3.2, 14, 0.5, 0, 5, -11.9); panel(nt.glow, 3.2, 14, 0.5, 0, 1.5, -11.9);
  panel(nt.acc, 2.8, 0.6, 9, -11.9, 4, 0, 0, Math.PI / 2); panel(nt.rim, 2.6, 0.6, 9, 11.9, 4, 3, 0, Math.PI / 2);
  panel(nt.fill, 2.4, 12, 0.5, 0, 3, 11.9); panel('#ffffff', 1.2, 4, 4, 8, 6, -11.8);
  panel(nt.fl, 1, 24, 24, 0, -1.9, 0, -Math.PI / 2);
  const pm = new TH3.PMREMGenerator(r), rt = pm.fromScene(s, 0.035); pm.dispose();
  s.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  NEOENV.set(k, rt.texture); return rt.texture;
}
// ---------- floor ----------
// armoured deck plates: 2x2 panels with bevels, rivets, vents and grime in the colour map; circuit
// traces, panel seams, the centre ring and the light spilling from wall trims in the glow map
function paintFloorNeo(m, nt, px) {
  const W = m.W * px, H = m.H * px, fc = mkCanvas(W, H), fg = fc.getContext('2d'), ec = mkCanvas(W, H), eg = ec.getContext('2d'), R = mulberry(m.seed * 7 + 3);
  const at = (x, y) => (x < 0 || y < 0 || x >= m.W || y >= m.H) ? 3 : m.t[y * m.W + x], open = (x, y) => { const v = at(x, y); return v === 0 || v === 2; };
  eg.fillStyle = '#000'; eg.fillRect(0, 0, W, H);
  const cx = m.W / 2, cy = m.H / 2;
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
    if (at(x, y) === 3) continue; const X = x * px, Y = y * px, px2 = (x >> 1) + (y >> 1) * 97, k = hash3(x >> 1, y >> 1, 3);
    fg.fillStyle = mixHex(mixHex(nt.fl, '#8a96b8', 0.16), mixHex(nt.fl2, '#8a96b8', 0.2), k); fg.fillRect(X, Y, px, px);
    // fine brushed noise
    for (let i = 0; i < 10; i++) { fg.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)'; fg.fillRect(X + R() * px, Y + R() * px, 2 + R() * px * 0.5, 1); }
    // bevels on the 2x2 plate
    if (!(x & 1)) { fg.fillStyle = 'rgba(255,255,255,0.07)'; fg.fillRect(X, Y, 2, px); }
    if (!(y & 1)) { fg.fillStyle = 'rgba(255,255,255,0.09)'; fg.fillRect(X, Y, px, 2); }
    if (x & 1) { fg.fillStyle = 'rgba(0,0,0,0.45)'; fg.fillRect(X + px - 3, Y, 3, px); }
    if (y & 1) { fg.fillStyle = 'rgba(0,0,0,0.5)'; fg.fillRect(X, Y + px - 3, px, 3); }
    const r = hash3(x, y, 11);
    if (r < 0.07) { // vent grille
      fg.fillStyle = 'rgba(0,0,0,0.55)'; fg.fillRect(X + px * 0.18, Y + px * 0.3, px * 0.64, px * 0.4);
      for (let i = 0; i < 5; i++) { fg.fillStyle = 'rgba(255,255,255,0.06)'; fg.fillRect(X + px * 0.2, Y + px * (0.33 + i * 0.075), px * 0.6, 2); }
      eg.fillStyle = hexA(nt.glow, 0.18); eg.fillRect(X + px * 0.2, Y + px * 0.34, px * 0.6, px * 0.32);
    } else if (r < 0.13) { // access hatch
      fg.strokeStyle = 'rgba(0,0,0,0.6)'; fg.lineWidth = 2; fg.strokeRect(X + px * 0.22, Y + px * 0.22, px * 0.56, px * 0.56); fg.strokeStyle = 'rgba(255,255,255,0.06)'; fg.strokeRect(X + px * 0.22 + 2, Y + px * 0.22 + 2, px * 0.56, px * 0.56);
    }
    // rivets in the plate corners
    if (!(x & 1) && !(y & 1)) for (const [ox, oy] of [[6, 6], [px * 2 - 6, 6], [6, px * 2 - 6], [px * 2 - 6, px * 2 - 6]]) { fg.fillStyle = 'rgba(0,0,0,0.5)'; fg.beginPath(); fg.arc(X + ox + 0.5, Y + oy + 0.8, 2.4, 0, TAU); fg.fill(); fg.fillStyle = 'rgba(255,255,255,0.16)'; fg.beginPath(); fg.arc(X + ox, Y + oy, 1.8, 0, TAU); fg.fill(); }
  }
  // grime and wear
  fg.save(); fg.globalCompositeOperation = 'multiply';
  for (let i = 0; i < m.W * m.H / 6; i++) { const x = R() * W, y = R() * H, rr = (0.6 + R() * 2.2) * px, gr = fg.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(40,40,60,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); fg.fillStyle = gr; fg.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  fg.restore();
  // hazard chevrons along the outer rim
  fg.save(); for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { if (!open(x, y)) continue; const edge = at(x - 1, y) === 3 || at(x + 1, y) === 3 || at(x, y - 1) === 3 || at(x, y + 1) === 3; if (!edge) continue;
    const X = x * px, Y = y * px; fg.save(); fg.beginPath(); fg.rect(X, Y, px, px); fg.clip(); for (let s = -px; s < px * 2; s += 14) { fg.fillStyle = 'rgba(255,196,40,0.13)'; fg.beginPath(); fg.moveTo(X + s, Y); fg.lineTo(X + s + 7, Y); fg.lineTo(X + s + 7 - px, Y + px); fg.lineTo(X + s - px, Y + px); fg.fill(); } fg.restore(); } fg.restore();
  // seams that glow faintly every 4 tiles
  eg.lineWidth = 2; eg.strokeStyle = hexA(nt.glow, 0.22);
  for (let x = 0; x <= m.W; x += 4) { eg.beginPath(); eg.moveTo(x * px, 0); eg.lineTo(x * px, H); eg.stroke(); }
  for (let y = 0; y <= m.H; y += 4) { eg.beginPath(); eg.moveTo(0, y * px); eg.lineTo(W, y * px); eg.stroke(); }
  // circuit traces: wander in 45-degree turns across open floor and end in a node
  const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  for (let n = 0; n < m.W * m.H / 15; n++) {
    let x = Math.floor(R() * m.W * 2) + 0.5, y = Math.floor(R() * m.H * 2) + 0.5; if (!open(Math.floor(x / 2), Math.floor(y / 2))) continue;
    let d = Math.floor(R() * 4) * 2; const col = R() < 0.82 ? nt.glow : nt.acc, pts = [[x, y]];
    for (let s = 0; s < 3 + R() * 7; s++) { if (R() < 0.35) d = (d + (R() < 0.5 ? 1 : 7)) % 8; const nx = x + dirs[d][0], ny = y + dirs[d][1]; if (!open(Math.floor(nx / 2), Math.floor(ny / 2))) break; x = nx; y = ny; pts.push([x, y]); }
    if (pts.length < 3) continue; const h = px / 2;
    for (const [g2, a, lw] of [[eg, 0.62, 1.6], [fg, 0.35, 2.6]]) { g2.strokeStyle = hexA(g2 === fg ? '#000000' : col, a); g2.lineWidth = lw; g2.lineJoin = 'round'; g2.beginPath(); pts.forEach(([u, v], i) => i ? g2.lineTo(u * h, v * h) : g2.moveTo(u * h, v * h)); g2.stroke(); }
    for (const [u, v] of [pts[0], pts[pts.length - 1]]) { eg.fillStyle = hexA(col, 0.85); eg.beginPath(); eg.arc(u * h, v * h, 3, 0, TAU); eg.fill(); eg.fillStyle = '#000'; eg.beginPath(); eg.arc(u * h, v * h, 1.4, 0, TAU); eg.fill(); }
  }
  // light spilling onto the deck from the wall trims, and a soft contact shadow under each wall
  eg.save(); eg.shadowColor = nt.trim; eg.shadowBlur = px * 0.5; fg.save(); fg.shadowColor = 'rgba(0,0,0,0.9)'; fg.shadowBlur = px * 0.35;
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { const v = at(x, y); if (v !== 1 && v !== 4) continue; const X = x * px, Y = y * px;
    fg.fillStyle = 'rgba(0,0,0,0.6)'; fg.fillRect(X + 4, Y + 4, px - 8, px - 8);
    if (v === 1) { eg.strokeStyle = hexA(nt.trim, 0.32); eg.lineWidth = 3; eg.strokeRect(X + 2, Y + 2, px - 4, px - 4); } }
  eg.restore(); fg.restore();
  // centre plaza: a ringed landing pad
  const pr = 2.3 * px;
  fg.save(); fg.fillStyle = mixHex(nt.fl2, '#000000', 0.25); fg.beginPath(); fg.arc(cx * px, cy * px, pr, 0, TAU); fg.fill();
  fg.strokeStyle = 'rgba(255,255,255,0.08)'; fg.lineWidth = 2; for (let i = 1; i <= 4; i++) { fg.beginPath(); fg.arc(cx * px, cy * px, pr * i / 4.3, 0, TAU); fg.stroke(); } fg.restore();
  eg.save(); eg.shadowColor = nt.glow; eg.shadowBlur = 10;
  eg.strokeStyle = hexA(nt.glow, 0.95); eg.lineWidth = 4; eg.beginPath(); eg.arc(cx * px, cy * px, pr, 0, TAU); eg.stroke();
  eg.strokeStyle = hexA(nt.acc, 0.85); eg.lineWidth = 2.5; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; eg.beginPath(); eg.arc(cx * px, cy * px, pr * 0.82, a, a + 0.14); eg.stroke(); }
  eg.strokeStyle = hexA(nt.glow, 0.7); eg.lineWidth = 2; eg.beginPath(); eg.arc(cx * px, cy * px, pr * 0.5, 0, TAU); eg.stroke();
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.26; eg.beginPath(); eg.moveTo(cx * px + Math.cos(a) * pr * 0.55, cy * px + Math.sin(a) * pr * 0.55); eg.lineTo(cx * px + Math.cos(a) * pr * 0.95, cy * px + Math.sin(a) * pr * 0.95); eg.stroke(); }
  eg.restore();
  // outer rim light
  eg.strokeStyle = hexA(nt.trim, 0.9); eg.lineWidth = 3;
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { if (at(x, y) === 3) continue; const X = x * px, Y = y * px; eg.beginPath();
    if (at(x - 1, y) === 3) { eg.moveTo(X + 1.5, Y); eg.lineTo(X + 1.5, Y + px); } if (at(x + 1, y) === 3) { eg.moveTo(X + px - 1.5, Y); eg.lineTo(X + px - 1.5, Y + px); }
    if (at(x, y - 1) === 3) { eg.moveTo(X, Y + 1.5); eg.lineTo(X + px, Y + 1.5); } if (at(x, y + 1) === 3) { eg.moveTo(X, Y + px - 1.5); eg.lineTo(X + px, Y + px - 1.5); } eg.stroke(); }
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (at(x, y) === 3) { fg.clearRect(x * px, y * px, px, px); eg.clearRect(x * px, y * px, px, px); }
  return [fc, ec];
}
// ---------- walls: armoured blocks with glowing trims, cargo pods, and energy pylons for lone walls ----------
function wallGeosNeo(nt) {
  const RB = (w, h, d, r, x, y, z) => new TH3.RoundedBoxGeometry(w, h, d, 2, r).translate(x || 0, y, z || 0), BX = (w, h, d, x, y, z) => new TH3.BoxGeometry(w, h, d).translate(x, y, z);
  const P = (g, c, e) => paintE(g, c, e), dark = '#07080e', WB = mixHex(nt.wall, '#a8b4d0', 0.2), WT = mixHex(nt.wall2, '#c8d2ee', 0.3);
  const trimRing = (y, c, e, s) => { s = s || 0.955; const t = 0.035; return [P(BX(s, t, t, 0, y, s / 2), c, e), P(BX(s, t, t, 0, y, -s / 2), c, e), P(BX(t, t, s, s / 2, y, 0), c, e), P(BX(t, t, s, -s / 2, y, 0), c, e)]; };
  const body = () => [P(RB(0.94, 0.8, 0.94, 0.05, 0, 0.4), WB, 0), P(RB(0.84, 0.1, 0.84, 0.03, 0, 0.85), WT, 0), P(BX(0.5, 0.012, 0.04, 0, 0.903, 0), nt.trim, 1.2), P(BX(0.04, 0.012, 0.5, 0, 0.903, 0), nt.trim, 1.2), ...trimRing(0.8, nt.trim, 1.7)];
  const a = mergeP([...body(), ...[-1, 1].map(s => P(BX(0.025, 0.44, 0.08, s * 0.473, 0.38, 0), nt.trim, 1.4)), ...[-1, 1].map(s => P(BX(0.08, 0.44, 0.025, 0, 0.38, s * 0.473), nt.trim, 1.4))]);
  const slats = []; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) slats.push(P(BX(0.62, 0.045, 0.03, 0, 0.18 + i * 0.12, s * 0.474), dark, 0)); const b = mergeP([...body(), ...slats, ...[-1, 1].map(s => P(BX(0.07, 0.07, 0.03, 0.34, 0.68, s * 0.474), nt.acc, 3))]);
  const plates = []; for (const s of [-1, 1]) { plates.push(P(BX(0.72, 0.52, 0.035, 0, 0.38, s * 0.475), WT, 0), P(BX(0.035, 0.52, 0.72, s * 0.475, 0.38, 0), WT, 0), P(BX(0.6, 0.02, 0.04, 0, 0.66, s * 0.48), nt.trim, 1.6)); } const c = mergeP([...body(), ...plates]);
  const podC = mixHex(nt.acc, '#101018', 0.72);
  const crate = mergeP([P(RB(0.88, 0.74, 0.88, 0.06, 0, 0.37), podC, 0), P(BX(0.9, 0.08, 0.9, 0, 0.12, 0), dark, 0), P(BX(0.9, 0.08, 0.9, 0, 0.62, 0), dark, 0), P(RB(0.7, 0.06, 0.7, 0.02, 0, 0.77), mixHex(nt.acc, '#000000', 0.35), 0), P(BX(0.62, 0.02, 0.05, 0, 0.81, 0), nt.acc, 2.2), P(BX(0.05, 0.02, 0.62, 0, 0.81, 0), nt.acc, 2.2),
    ...[-1, 1].flatMap(s => [P(BX(0.03, 0.36, 0.12, s * 0.45, 0.37, 0), nt.acc, 2.4), P(BX(0.12, 0.36, 0.03, 0, 0.37, s * 0.45), nt.acc, 2.4)])]);
  const cyl = (r1, r2, h, y, n) => new TH3.CylinderGeometry(r1, r2, h, n || 8).translate(0, y, 0);
  const pylon = mergeP([P(cyl(0.3, 0.38, 0.12, 0.06), WT, 0), P(cyl(0.26, 0.3, 0.82, 0.5), WB, 0), P(cyl(0.285, 0.285, 0.06, 0.32), nt.trim, 3), P(cyl(0.275, 0.275, 0.06, 0.66), nt.trim, 3), P(cyl(0.16, 0.26, 0.1, 0.96), nt.wall2, 0),
    P(new TH3.OctahedronGeometry(0.13, 0).scale(1, 1.5, 1).translate(0, 1.16, 0), nt.tip, 3.4)]);
  return [[a, b, c], crate, pylon];
}
// ---------- cover: clumps of bioluminescent reeds (dark at the root, burning at the tip) ----------
function reedGeo(nt) {
  const P = [], C = [], N = [], E = [], I = [], R = mulberry(9), lo = lin(nt.leaf[0]), mid = lin(nt.leaf[1]), hi = lin(nt.tip);
  const mixL = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let b = 0; b < 26; b++) {
    const a = R() * TAU, rr = Math.sqrt(R()) * 0.36, h = 0.42 + R() * 0.46 - rr * 0.35, w = 0.035 + R() * 0.02, lean = 0.08 + R() * 0.16, ca = Math.cos(a), sa = Math.sin(a), ox = ca * rr, oz = sa * rr, v0 = P.length / 3, fa = a + Math.PI / 2 + (R() - 0.5);
    const fx = Math.cos(fa), fz = Math.sin(fa);
    const pt = (u, t) => { const ww = w * (1 - t * 0.92); P.push(ox + ca * lean * t * t + fx * ww * u, h * t, oz + sa * lean * t * t + fz * ww * u); N.push(ca * 0.3, 0.9, sa * 0.3); const c = t < 0.6 ? mixL(lo, mid, t / 0.6) : mixL(mid, hi, (t - 0.6) / 0.4); C.push(...c); E.push(t > 0.62 ? Math.pow((t - 0.62) / 0.38, 2) * 2.6 : 0); };
    pt(-1, 0); pt(1, 0); pt(-1, 0.5); pt(1, 0.5); pt(-1, 0.8); pt(1, 0.8); pt(0, 1);
    I.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2, v0 + 2, v0 + 3, v0 + 4, v0 + 3, v0 + 5, v0 + 4, v0 + 4, v0 + 5, v0 + 6);
  }
  const g = new TH3.BufferGeometry(); g.setAttribute('position', new TH3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new TH3.Float32BufferAttribute(N, 3)); g.setAttribute('color', new TH3.Float32BufferAttribute(C, 3)); g.setAttribute('aE', new TH3.Float32BufferAttribute(E, 1)); g.setIndex(I);
  const bulbs = []; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + R(), d = 0.1 + R() * 0.22; const s = new TH3.SphereGeometry(0.035 + R() * 0.02, 8, 6).translate(Math.cos(a) * d, 0.3 + R() * 0.3, Math.sin(a) * d); bulbs.push(paintE(s, nt.tip, 3.2)); }
  return mergeP([g, ...bulbs]);
}
// ---------- floating hull fragments around the arena ----------
function platGeo(nt, depth) {
  const top = paintE(new TH3.CylinderGeometry(1, 1, 0.24, 6).translate(0, -0.12, 0), nt.wall2, 0);
  const rim = paintE(new TH3.CylinderGeometry(1.025, 1.025, 0.05, 6).translate(0, -0.03, 0), nt.trim, 2.4);
  const deck = paintE(new TH3.CylinderGeometry(0.62, 0.62, 0.02, 6).translate(0, 0.005, 0), nt.glow, 0.6);
  const ug = stripGeo(new TH3.ConeGeometry(0.92, depth, 6, 3)).rotateX(Math.PI).translate(0, -0.24 - depth / 2, 0); ug.computeVertexNormals();
  const un = withE(colorBy(ug, (x, y) => mixHex(nt.hull[0], nt.hull[1], clamp((-y - 0.24) / depth, 0, 1))), 0);
  const jet = paintE(new TH3.SphereGeometry(0.14, 10, 8).translate(0, -0.24 - depth + 0.05, 0), nt.glow, 3.5);
  return mergeP([top, rim, deck, un, jet]);
}
// ---------- the lobby: a neon hangar bay ----------
// a mirror-dark deck etched with light, a holo pedestal for the pilot, a halo gate behind, armoured
// light pylons in an arc and hull fragments drifting in the void; everything in the biome's palette
function deckTex(nt) {
  const S = 1024, c = mkCanvas(S, S), g = c.getContext('2d'), h = S / 2, R = mulberry(5);
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.translate(h, h);
  const fade = r => Math.max(0, 1 - r / (h * 0.98));
  // hex lattice fading out from the centre
  g.lineWidth = 1.4; const hs = 34;
  for (let y = -h; y < h; y += hs * 0.866) for (let x = -h; x < h; x += hs * 1.5) { const ox = ((y / (hs * 0.866)) & 1) ? hs * 0.75 : 0, cx = x + ox, r = Math.hypot(cx, y), a = fade(r) * 0.34; if (a <= 0.01 || r < 150) continue;
    g.strokeStyle = hexA(nt.glow, a); g.beginPath(); for (let i = 0; i <= 6; i++) { const an = i / 6 * TAU; i ? g.lineTo(cx + Math.cos(an) * hs * 0.48, y + Math.sin(an) * hs * 0.48) : g.moveTo(cx + Math.cos(an) * hs * 0.48, y + Math.sin(an) * hs * 0.48); } g.stroke(); }
  // concentric rings with ticks
  for (const [r, w, c, a] of [[128, 5, '#ffffff', 0.9], [150, 2, nt.glow, 0.9], [205, 3, nt.acc, 0.7], [290, 2, nt.glow, 0.55], [360, 6, nt.glow, 0.35], [440, 1.5, nt.acc, 0.3]]) { g.strokeStyle = hexA(c, a); g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
  g.strokeStyle = hexA(nt.glow, 0.8); g.lineWidth = 2; for (let i = 0; i < 72; i++) { const an = i / 72 * TAU, l = i % 6 ? 8 : 20; g.beginPath(); g.moveTo(Math.cos(an) * 205, Math.sin(an) * 205); g.lineTo(Math.cos(an) * (205 + l), Math.sin(an) * (205 + l)); g.stroke(); }
  // radial runways and dashed arcs
  for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + TAU / 16; for (let d = 300; d < 480; d += 26) { g.fillStyle = hexA(i & 1 ? nt.acc : nt.glow, 0.55 * fade(d)); g.save(); g.rotate(an); g.fillRect(d, -2.5, 14, 5); g.restore(); } }
  g.lineWidth = 3; for (let i = 0; i < 12; i++) { g.strokeStyle = hexA(nt.glow, 0.5); g.beginPath(); g.arc(0, 0, 320, i / 12 * TAU, i / 12 * TAU + 0.32); g.stroke(); }
  // circuit traces
  g.lineWidth = 1.6; for (let i = 0; i < 46; i++) { let an = R() * TAU, r = 160 + R() * 300; g.strokeStyle = hexA(R() < 0.7 ? nt.glow : nt.acc, 0.45 * fade(r)); g.beginPath(); g.moveTo(Math.cos(an) * r, Math.sin(an) * r); for (let k = 0; k < 4; k++) { if (k & 1) an += (R() - 0.5) * 0.5; else r += (R() - 0.3) * 70; g.lineTo(Math.cos(an) * r, Math.sin(an) * r); } g.stroke(); g.fillStyle = hexA(nt.acc, 0.8 * fade(r)); g.beginPath(); g.arc(Math.cos(an) * r, Math.sin(an) * r, 3, 0, TAU); g.fill(); }
  const t = new TH3.CanvasTexture(c); t.colorSpace = TH3.SRGBColorSpace; t.anisotropy = 8; return t;
}
function mkMenuNeo(nt) {
  const sc = new TH3.Scene(), M = { sc, th: nt, cache: new Map() };
  sc.fog = new TH3.FogExp2(new TH3.Color(nt.fog).getHex(), 0.022);
  sc.environment = neoEnv(R3.r, nt); sc.environmentIntensity = 0.7;
  sc.add(new TH3.HemisphereLight(mixHex('#dfe8ff', nt.glow, 0.2), nt.hull[1], 0.35));
  const key = new TH3.DirectionalLight(new TH3.Color(nt.key), 1.5); key.position.set(-4, 9, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 30 }); sc.add(key);
  const rim = new TH3.DirectionalLight(new TH3.Color(nt.rim), 2.2); rim.position.set(4, 3, -6); sc.add(rim);
  const fill = new TH3.DirectionalLight(new TH3.Color(nt.fill), 1.1); fill.position.set(-5, 1.5, -3); sc.add(fill);
  const under = new TH3.PointLight(new TH3.Color(nt.glow), 6, 5, 1.6); under.position.set(0, 0.5, 0.9); sc.add(under); M.under = under;
  M.space = buildSpace3(); sc.add(M.space);
  const metal = new TH3.MeshStandardMaterial({ color: new TH3.Color(mixHex(nt.wall2, '#8a96b8', 0.15)), metalness: 0.8, roughness: 0.32 });
  const darkM = new TH3.MeshStandardMaterial({ color: new TH3.Color(nt.hull[0]), metalness: 0.85, roughness: 0.4 });
  const mesh = (g, m, x, y, z, sh) => { const o = new TH3.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = sh !== false; o.receiveShadow = true; return o; };
  // the deck: glossy and dark, etched with glowing rings
  const dt = deckTex(nt), deck = mesh(new TH3.CylinderGeometry(11, 11, 0.3, 72), new TH3.MeshStandardMaterial({ color: new TH3.Color(mixHex(nt.fl, '#000000', 0.25)), metalness: 0.9, roughness: 0.22, emissive: new TH3.Color('#ffffff'), emissiveMap: dt, emissiveIntensity: 1.2 }), 0, -0.51, 0, false);
  deck.material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_EMISSIVEMAP\n vEmissiveMapUv = position.xz / 22.0 + 0.5;\n#endif'); };
  sc.add(deck); const lip = mesh(new TH3.TorusGeometry(11, 0.05, 6, 96), mNeon(nt.trim, 2.6), 0, -0.36, 0, false); lip.rotation.x = Math.PI / 2; sc.add(lip);
  // pedestal (the hero stands on its top)
  const isl = new TH3.Group(); sc.add(isl); M.isl = isl;
  const ped = new TH3.Group(); ped.position.y = -0.36; isl.add(ped);
  ped.add(mesh(new TH3.CylinderGeometry(1.25, 1.42, 0.22, 6), darkM, 0, 0.11, 0)); ped.add(mesh(new TH3.CylinderGeometry(1.06, 1.2, 0.2, 6), metal, 0, 0.32, 0));
  ped.add(mesh(new TH3.CylinderGeometry(1.29, 1.29, 0.035, 6), mNeon(nt.trim, 2.8), 0, 0.225, 0, false));
  const plate = mesh(new TH3.CylinderGeometry(0.92, 0.95, 0.06, 40), new TH3.MeshStandardMaterial({ color: new TH3.Color('#05060c'), metalness: 0.6, roughness: 0.2, emissive: new TH3.Color(nt.glow), emissiveIntensity: 0.35 }), 0, 0.42, 0); ped.add(plate); M.plate = plate;
  const ringM = mesh(new TH3.TorusGeometry(0.9, 0.03, 8, 64), mNeon(nt.glow, 3), 0, 0.46, 0, false); ringM.rotation.x = Math.PI / 2; ped.add(ringM); M.ring = ringM;
  // holo column rising off the plate
  const holoG = new TH3.CylinderGeometry(0.8, 0.92, 2.8, 40, 1, true).translate(0, 1.4, 0), ha = new Float32Array(holoG.attributes.position.count); for (let i = 0; i < ha.length; i++) ha[i] = holoG.attributes.position.getY(i) / 2.8;
  holoG.setAttribute('aY', new TH3.BufferAttribute(ha, 1));
  const holoM = new TH3.ShaderMaterial({ uniforms: { uC: { value: new TH3.Color(nt.glow).multiplyScalar(1.6) }, uT: R3.uTime }, vertexShader: 'attribute float aY; varying float vY; varying vec2 vU; void main(){ vY = aY; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uC; uniform float uT; varying float vY; varying vec2 vU; void main(){ float a = pow(1.0 - vY, 2.2) * 0.22; a *= 0.75 + 0.25 * sin(vU.y * 60.0 - uT * 5.0); a += smoothstep(0.985, 1.0, fract(vU.x * 24.0)) * (1.0 - vY) * 0.25; gl_FragColor = vec4(uC * a, a); }',
    transparent: true, depthWrite: false, blending: TH3.AdditiveBlending, side: TH3.DoubleSide });
  const holo = new TH3.Mesh(holoG, holoM); holo.position.y = 0.45; ped.add(holo);
  // three emitter fins around the pedestal
  const finG = mergeP([paintE(new TH3.BoxGeometry(0.16, 0.7, 0.3).translate(0, 0.35, 0), mixHex(nt.wall2, '#8a96b8', 0.2), 0), paintE(new TH3.BoxGeometry(0.04, 0.5, 0.32).translate(0.06, 0.38, 0), nt.trim, 2.6), paintE(new TH3.OctahedronGeometry(0.07, 0).translate(0, 0.78, 0), nt.acc, 3.4)]), finM = mVE('fin', { metalness: 0.6, roughness: 0.35 });
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + Math.PI / 2 + Math.PI / 3, f = mesh(finG, finM, Math.cos(a) * 1.55, -0.36, Math.sin(a) * 1.55); f.rotation.y = -a; sc.add(f); }
  // a halo gate turning behind the pilot, and a second one tilted inside it
  const halo = new TH3.Group(); halo.position.set(0, 2.2, -4.2); sc.add(halo); M.halo = halo;
  const hr = mesh(new TH3.TorusGeometry(2.9, 0.07, 8, 120), mNeon(nt.glow, 2.4), 0, 0, 0, false); halo.add(hr);
  const hr2 = mesh(new TH3.TorusGeometry(2.55, 0.025, 6, 120), mNeon(nt.acc, 2.6), 0, 0, 0, false); halo.add(hr2); M.hr2 = hr2;
  const segG = new TH3.BoxGeometry(0.5, 0.12, 0.18), segM = mVE('seg'); const segs = []; for (let i = 0; i < 16; i++) segs.push(paintE(segG.clone().translate(3.15, 0, 0).rotateZ(i / 16 * TAU), i % 4 ? mixHex(nt.wall2, '#8a96b8', 0.2) : nt.acc, i % 4 ? 0 : 3)); const segMesh = mesh(mergeP(segs), segM, 0, 0, 0, false); halo.add(segMesh); M.segs = segMesh;
  // armoured light pylons in an arc behind
  const pyG = mergeP([paintE(new TH3.BoxGeometry(0.7, 5, 0.5).translate(0, 2.5, 0), mixHex(nt.wall, '#8a96b8', 0.18), 0), paintE(new TH3.BoxGeometry(0.08, 4.2, 0.52).translate(-0.18, 2.4, 0), nt.trim, 1.8), paintE(new TH3.BoxGeometry(0.08, 4.2, 0.52).translate(0.18, 2.4, 0), nt.trim, 1.8), paintE(new TH3.BoxGeometry(0.8, 0.3, 0.6).translate(0, 5.1, 0), mixHex(nt.wall2, '#8a96b8', 0.2), 0), paintE(new TH3.BoxGeometry(0.5, 0.06, 0.62).translate(0, 4.9, 0), nt.acc, 3)]);
  const pyM = mVE('pylonM', { metalness: 0.7, roughness: 0.34 }), np = 11, pyl = new TH3.InstancedMesh(pyG, pyM, np), mx = new TH3.Matrix4(), q = new TH3.Quaternion(), up = new TH3.Vector3(0, 1, 0);
  for (let i = 0; i < np; i++) { const a = -Math.PI / 2 + (i / (np - 1) - 0.5) * 2.5, r = 8.5, x = Math.cos(a) * r, z = Math.sin(a) * r; q.setFromAxisAngle(up, -a - Math.PI / 2); mx.compose(new TH3.Vector3(x, -0.5, z), q, new TH3.Vector3(1, 0.75 + (i % 3 === 1 ? 0.35 : 0) + Math.abs(i - (np - 1) / 2) * 0.06, 1)); pyl.setMatrixAt(i, mx); }
  pyl.castShadow = false; pyl.receiveShadow = true; sc.add(pyl);
  // light beams sweeping up from behind
  M.lights = [0, 1].map(i => { const g = new TH3.CylinderGeometry(0.12, 2.4, 22, 24, 1, true).translate(0, 11, 0), b = new TH3.Mesh(g, mAdd(i ? nt.acc : nt.glow, { opacity: 0.07, side: TH3.DoubleSide })); b.position.set(i ? 3.4 : -3.4, -2, -6); sc.add(b); return b; });
  // hull fragments drifting in the void
  M.minis = []; const pg = platGeo(nt, 1.6), pm = mVE('plat', { flatShading: true });
  [[-9, -1.5, -10, 1.3], [8.5, -3, -12, 1.6], [-6, 3.5, -18, 1.1], [12, 2.5, -20, 1.4], [-14, -4, -8, 1.0], [5, 5, -16, 0.8]].forEach(([x, y, z, s], i) => { const o = mesh(pg, pm, x, y, z, false); o.scale.setScalar(s); o.rotation.y = i; sc.add(o); M.minis.push([o, y, i]); });
  M.slot = new TH3.Group(); M.slot.position.y = 0.08; isl.add(M.slot);
  // party slots either side of the hero: smaller holo pads
  const padG = new TH3.CylinderGeometry(0.52, 0.6, 0.12, 6), rg = new TH3.TorusGeometry(0.52, 0.026, 6, 40), rm = mNeon(nt.glow, 2.2);
  M.mslots = [-1, 1].map(sx => { const g = new TH3.Group(); g.position.set(sx * 1.75, -0.36, -0.6); g.rotation.y = -sx * 0.3; isl.add(g); const pad = mesh(padG, metal, 0, 0.06, 0); g.add(pad); const r = mesh(rg, rm, 0, 0.13, 0, false); r.rotation.x = Math.PI / 2; g.add(r); const slot = new TH3.Group(); slot.position.y = 0.13; slot.scale.setScalar(0.9); g.add(slot); g.visible = false; return { g, slot, ring: r, cur: null }; });
  M.cam = new TH3.PerspectiveCamera(32, 1, 0.3, 1400);
  M.sa = new SBatch(300, true, R3.atlas); M.sn = new SBatch(300, false, R3.atlas); sc.add(M.sa.mesh); sc.add(M.sn.mesh);
  M.tick = t => { halo.rotation.z = t * 0.12; hr2.rotation.x = Math.sin(t * 0.4) * 0.5; hr2.rotation.y = t * 0.3; segMesh.rotation.z = -t * 0.25; under.intensity = 2.6 + Math.sin(t * 2.2) * 0.6 + (AU.beat ? AU.beat() * 1.5 : 0); plate.material.emissiveIntensity = 0.3 + Math.sin(t * 2.2) * 0.08; };
  return M;
}
