'use strict';
// ---------- grounded world: a real sky over a real landscape, instead of a space void ----------
// sky palettes per arena: zenith, horizon, haze below the horizon, sun colour, sun height (0..1), cloud cover (0..1)
const SKYS = {
  day:      { z: '#3f72bd', h: '#c5d6e4', g: '#9aa69a', s: '#fff2d6', e: 0.62, c: 0.45 },
  hunt:     { z: '#3a78d0', h: '#d4e4ee', g: '#7f9a6a', s: '#fff2d6', e: 0.62, c: 0.5 },
  rush:     { z: '#4a7cc0', h: '#d8d4c8', g: '#a39a85', s: '#fff0d0', e: 0.6, c: 0.35 },
  uplink:   { z: '#5c8ccc', h: '#eaf2f8', g: '#d6dde4', s: '#ffffff', e: 0.45, c: 0.75 },
  orbit:    { z: '#3c78c6', h: '#ecdcc0', g: '#cdb48c', s: '#fff4dc', e: 0.72, c: 0.15 },
  raid:     { z: '#4d4a4c', h: '#b88e6c', g: '#5a5048', s: '#ffb070', e: 0.35, c: 0.85, smoke: 1 },
  skirmish: { z: '#33426e', h: '#f2a466', g: '#6a5a48', s: '#ffb46a', e: 0.16, c: 0.45 },
  duel:     { z: '#4a7ac0', h: '#dcd8cc', g: '#a39d90', s: '#fff2d6', e: 0.55, c: 0.4 },
  swarm:    { z: '#6e7c86', h: '#c0c6c0', g: '#6c7258', s: '#f4f0e0', e: 0.5, c: 0.9 },
  ball:     { z: '#3576cc', h: '#d6e6f0', g: '#70a066', s: '#fff4dc', e: 0.66, c: 0.3 },
  practice: { z: '#3e7ccc', h: '#d8e6ee', g: '#82a070', s: '#fff2d6', e: 0.6, c: 0.4 },
  gold:     { z: '#3a4a8a', h: '#ffbe86', g: '#6a5a68', s: '#ffbc7a', e: 0.14, c: 0.4 },
  night:    { z: '#060c1e', h: '#26354f', g: '#141a22', s: '#c8d8ff', e: 0.5, c: 0.3, stars: 1 },
};
function skyOf(mode) { const t = G && G.tod; return t === 1 ? SKYS.gold : t === 2 ? SKYS.night : SKYS[mode] || SKYS.day; }

function buildSky3() {
  const grp = new TH3.Group();
  const c = mkCanvas(1024, 512), tx = new TH3.CanvasTexture(c); tx.colorSpace = TH3.SRGBColorSpace;
  const sky = new TH3.Mesh(new TH3.SphereGeometry(600, 48, 24), new TH3.MeshBasicMaterial({ map: tx, side: TH3.BackSide, depthWrite: false, fog: false, toneMapped: false }));
  sky.renderOrder = -10; grp.add(sky);
  // a drifting cloud deck: a big soft-noise dome slowly turning above everything
  const cc = mkCanvas(1024, 256), ctx = new TH3.CanvasTexture(cc); ctx.colorSpace = TH3.SRGBColorSpace; ctx.wrapS = TH3.RepeatWrapping;
  const clouds = new TH3.Mesh(new TH3.SphereGeometry(560, 48, 16, 0, TAU, 0, Math.PI * 0.5), new TH3.MeshBasicMaterial({ map: ctx, side: TH3.BackSide, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  clouds.renderOrder = -9; grp.add(clouds);
  const sun = new TH3.Sprite(new TH3.SpriteMaterial({ map: glowTex(), blending: TH3.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false })); sun.scale.set(140, 140, 1); grp.add(sun);
  const core = new TH3.Sprite(new TH3.SpriteMaterial({ map: glowTex(), blending: TH3.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false })); core.scale.set(28, 28, 1); grp.add(core);
  let key = '';
  grp.userData.paint = mode => {
    const S = skyOf(mode), k = mode + '|' + (G && G.tod || 0); if (k === key) return S; key = k;
    const g = c.getContext('2d'), R = mulberry(31);
    const bg = g.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, S.z); bg.addColorStop(0.3, mixHex(S.z, S.h, 0.45)); bg.addColorStop(0.47, S.h); bg.addColorStop(0.5, mixHex(S.h, S.g, 0.4)); bg.addColorStop(0.62, S.g); bg.addColorStop(1, mixHex(S.g, '#000000', 0.4));
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 512);
    // sun halo painted into the sky itself (u = 0.25 faces the sun azimuth used below)
    const sy = 256 - S.e * 230, sx = 256, hg = g.createRadialGradient(sx, sy, 0, sx, sy, 300);
    hg.addColorStop(0, hexA(S.s, 0.55)); hg.addColorStop(0.25, hexA(S.s, 0.18)); hg.addColorStop(1, hexA(S.s, 0)); g.globalCompositeOperation = 'screen'; g.fillStyle = hg; g.fillRect(0, 0, 1024, 512);
    if (S.stars) for (let i = 0; i < 700; i++) { const a = R(); g.fillStyle = `rgba(255,255,255,${a * a * 0.85})`; g.fillRect(R() * 1024, R() * 240, 1, 1); }
    // distant ridge silhouettes along the horizon (two layers, the far one hazier)
    g.globalCompositeOperation = 'source-over';
    for (const [lay, col, amp, base] of [[0, mixHex(S.h, S.g, 0.45), 16, 244], [1, mixHex(S.g, S.z, 0.18), 10, 252]]) {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, 300);
      for (let x = 0; x <= 1024; x += 4) { const u = x / 1024 * TAU; const y = base - (Math.sin(u * 3 + lay * 2) * 0.5 + Math.sin(u * 7 + 1 + lay) * 0.3 + Math.sin(u * 17 + lay * 4) * 0.2 + 0.4) * amp; g.lineTo(x, y); }
      g.lineTo(1024, 300); g.closePath(); g.fill(); }
    tx.needsUpdate = true;
    // clouds: clusters of soft blobs, lit on top and greyer underneath
    const q = cc.getContext('2d'); q.clearRect(0, 0, 1024, 256);
    const n = Math.round(30 + S.c * 90), lit = mixHex('#ffffff', S.s, 0.35), shade = mixHex(S.h, S.z, S.smoke ? 0.6 : 0.3);
    for (let i = 0; i < n; i++) { const x = R() * 1024, y = 60 + Math.pow(R(), 0.7) * 180, w = 30 + R() * 90 * (0.5 + S.c), puffs = 4 + (R() * 6 | 0);
      for (let p = 0; p < puffs; p++) { const px = x + (R() - 0.5) * w * 1.6, py = y + (R() - 0.5) * w * 0.25, r = w * (0.25 + R() * 0.35);
        for (const dx of [-1024, 0, 1024]) { const gr = q.createRadialGradient(px + dx, py - r * 0.2, 0, px + dx, py, r);
          gr.addColorStop(0, hexA(lit, 0.5 * (0.5 + S.c * 0.5))); gr.addColorStop(0.55, hexA(shade, 0.28 * (0.5 + S.c * 0.5))); gr.addColorStop(1, hexA(shade, 0)); q.fillStyle = gr; q.fillRect(px + dx - r, py - r, r * 2, r * 2); } } }
    ctx.needsUpdate = true;
    // sun placement: azimuth matches the key light direction so shadows fall away from it
    const el = S.e * 1.41, az = Math.PI / 2;
    sun.position.set(Math.cos(az) * Math.cos(el) * 480, Math.sin(el) * 480, Math.sin(az) * Math.cos(el) * 480);
    core.position.copy(sun.position); sun.material.color.set(S.s).multiplyScalar(S.stars ? 0.25 : 0.7); core.material.color.set(S.s).multiplyScalar(S.stars ? 0.6 : 2.2);
    return S;
  };
  grp.userData.tick = t => { clouds.rotation.y = t * 0.004; };
  grp.userData.paint('day');
  return grp;
}

// ---------- the landscape around the arena: a flat apron, rolling hills, trees, boulders and a low perimeter wall ----------
function noiseTex() {
  if (noiseTex.t) return noiseTex.t;
  const c = mkCanvas(256, 256), g = c.getContext('2d'), R = mulberry(9); g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { const x = R() * 256, y = R() * 256, r = 2 + R() * 18, v = 150 + R() * 105 | 0;
    for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, `rgba(${v},${v},${v},0.35)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } }
  for (let i = 0; i < 4000; i++) { const v = 120 + R() * 135 | 0; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect(R() * 256, R() * 256, 1, 1); }
  const t = noiseTex.t = new TH3.CanvasTexture(c); t.wrapS = t.wrapT = TH3.RepeatWrapping; t.colorSpace = TH3.SRGBColorSpace; t.anisotropy = 4; return t;
}
function worldR(W, m, th, R) {
  const mode = G.mode, green = /hunt|skirmish|swarm|ball|practice/.test(mode), snow = mode === 'uplink', sand = mode === 'orbit', steel = mode === 'raid';
  const cx = m.W / 2, cz = m.H / 2, hd = Math.hypot(m.W, m.H) / 2, R0 = hd + 1.5;
  const gA = sand ? '#c4a374' : snow ? '#dfe5ea' : steel ? '#4a4846' : mode === 'rush' || mode === 'duel' ? mixHex(th.a, th.dirt[0], 0.35) : mixHex(th.a, '#4f6a38', 0.3);
  const gB = sand ? '#a8875c' : snow ? '#b9c3cc' : steel ? '#2e2b29' : mixHex(th.dirt[0], th.b, 0.4);
  const nt = noiseTex();
  // apron: flat ground from the arena edge out past the hill line, with the arena cut out of it
  { const E = R0 + 9, s = new TH3.Shape(); s.moveTo(cx - E, cz - E); s.lineTo(cx + E, cz - E); s.lineTo(cx + E, cz + E); s.lineTo(cx - E, cz + E); s.closePath();
    const h = new TH3.Path(); h.moveTo(-0.02, -0.02); h.lineTo(-0.02, m.H + 0.02); h.lineTo(m.W + 0.02, m.H + 0.02); h.lineTo(m.W + 0.02, -0.02); h.closePath(); s.holes.push(h);
    const g = new TH3.ShapeGeometry(s); g.rotateX(Math.PI / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 5, p.getZ(i) / 5);
    const nm = g.attributes.normal; for (let i = 0; i < nm.count; i++) nm.setXYZ(i, 0, 1, 0);
    { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t; } } // face up
    const mt = stylize(mToon(mixHex(gA, gB, 0.25), { map: nt }), 'ap', { macro: 0.85, ao: 0, rim: 0, scale: 0.7 }); const ap = new TH3.Mesh(g, mt); ap.name = 'apron'; ap.position.y = -0.03; ap.receiveShadow = true; W.add(ap); }
  // hills: a big displaced sheet, sunk deep under the arena (pits look down into the dark) and rising into ridges far out
  { const S = 340, N = 110, g = new TH3.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2); const p = g.attributes.position, col = new Float32Array(p.count * 3), uv = g.attributes.uv;
    const cA = lin(gA), cB = lin(gB), cR = lin(snow ? '#f4f7fa' : mixHex(th.dirt[0], '#8a8378', 0.4));
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z);
      const n = Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.05 - 0.4) * 0.5 + Math.sin(x * 0.11 + z * 0.07) * 0.3 + Math.sin(x * 0.23 - z * 0.19 + 2) * 0.12;
      const ramp = clamp((d - R0 - 6) / 30, 0, 1), y = d < R0 + 2 ? -6 : (d < R0 + 8 ? -0.2 : ramp * ramp * (8 + n * 9) + n * 0.6 - 0.2);
      p.setY(i, y); uv.setXY(i, (x + cx) / 5, (z + cz) / 5);
      const t = clamp(0.5 + n * 0.6, 0, 1), hi = clamp(y / 14, 0, 1), c = cA.map((v, k) => v + (cB[k] - v) * t).map((v, k) => v + (cR[k] - v) * hi * (snow ? 1 : 0.6));
      const dk = d < R0 + 2 ? 0.15 : 1; col[i * 3] = c[0] * dk; col[i * 3 + 1] = c[1] * dk; col[i * 3 + 2] = c[2] * dk; }
    g.setAttribute('color', new TH3.BufferAttribute(col, 3)); g.computeVertexNormals();
    const hl = new TH3.Mesh(g, stylize(mToon('#ffffff', { vertexColors: true, map: nt }), 'hl', { macro: 0.85, ao: 0, rim: 0.25, scale: 0.5 })); hl.position.set(cx, 0, cz); hl.receiveShadow = true; W.add(hl); }
  // perimeter: a low weathered stone/concrete wall hugging the arena, broken into blocks
  { const segs = []; const add = (x, z, l, rot) => segs.push([x, z, l, rot]);
    for (let x = 0; x < m.W; x += 2) { add(x + 1, -0.32, Math.min(2, m.W - x), 0); add(x + 1, m.H + 0.32, Math.min(2, m.W - x), 0); }
    for (let z = 0; z < m.H; z += 2) { add(-0.32, z + 1, Math.min(2, m.H - z), 1); add(m.W + 0.32, z + 1, Math.min(2, m.H - z), 1); }
    for (const [x, z] of [[-0.32, -0.32], [m.W + 0.32, -0.32], [-0.32, m.H + 0.32], [m.W + 0.32, m.H + 0.32]]) add(x, z, 0.64, 0);
    const bg = new TH3.BoxGeometry(1, 1, 1, 2, 1, 1); bg.translate(0, 0.5, 0);
    const wc = steel ? '#5c5f63' : snow ? '#9aa3ac' : sand ? '#b49a74' : mixHex(th.front, '#8c8880', 0.5);
    const SC = styCover(mode, th), im = new TH3.InstancedMesh(bg, stylize(mToon(wc, { map: nt, flatShading: true }), 'pm', { cover: SC[0], coverK: SC[1] * 0.8, ao: 0.4, macro: 0.75, rim: 0.4, base: -0.05, scale: 1.3 }), segs.length), mx = new TH3.Matrix4(), q = new TH3.Quaternion(), up = new TH3.Vector3(0, 1, 0);
    segs.forEach(([x, z, l, r], k) => { const hgt = 0.24 + hash3(x, z, 3) * 0.1; q.setFromAxisAngle(up, (r ? Math.PI / 2 : 0) + (hash3(x, z, 4) - 0.5) * 0.05); mx.compose(new TH3.Vector3(x, -0.05, z), q, new TH3.Vector3(l - 0.05, hgt, 0.42)); im.setMatrixAt(k, mx); });
    im.name = 'perim'; im.castShadow = im.receiveShadow = true; W.add(im); }
  // scatter: trees on green maps, snowy pines on the ice, boulders everywhere, scrap and tanks at the foundry
  const ring = (n, r0, r1, seed) => { const out = []; for (let i = 0; i < n * 3 && out.length < n; i++) { const a = R() * TAU, d = r0 + Math.pow(R(), 0.8) * (r1 - r0), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (x > -1.5 && x < m.W + 1.5 && z > -1.5 && z < m.H + 1.5) continue; out.push([x, z, 0.7 + R() * 0.7, R() * TAU]); } return out; };
  const mx = new TH3.Matrix4(), q = new TH3.Quaternion(), up = new TH3.Vector3(0, 1, 0), V = new TH3.Vector3(), Sv = new TH3.Vector3();
  const inst = (geo, mat, pts, fn) => { const im = new TH3.InstancedMesh(geo, mat, pts.length); pts.forEach((pt, k) => { fn(pt, k); im.setMatrixAt(k, mx); }); im.castShadow = true; im.receiveShadow = true; W.add(im); return im; };
  const rockG = (() => { const g = new TH3.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.75 + hash3(x * 3, y * 3, z * 3) * 0.45; p.setXYZ(i, x * k * 1.2, Math.max(y * k * 0.8, -0.3), z * k); } g.computeVertexNormals(); return g; })();
  const rockC = snow ? '#8a939c' : sand ? '#a8875e' : steel ? '#3c3a38' : mixHex(th.dirt[0], '#7d786e', 0.5);
  inst(rockG, stylize(mToon(rockC, { map: nt, flatShading: true }), 'rk', { cover: styCover(mode, th)[0], coverK: styCover(mode, th)[1], ao: 0.35, macro: 0.8, rim: 0.4, base: -0.1, scale: 0.9 }), ring(steel ? 26 : 34, R0 - 0.5, R0 + 30), ([x, z, s, r]) => { q.setFromAxisAngle(up, r); mx.compose(V.set(x, -0.1, z), q, Sv.set(s * 0.9, s * 0.8, s * 0.9)); });
  if (green || snow) {
    const pts = ring(green ? 90 : 70, R0 + 1.5, R0 + 46), pine = snow || mode === 'swarm';
    const trunkG = new TH3.CylinderGeometry(0.09, 0.15, 1, 6).translate(0, 0.5, 0);
    inst(trunkG, stylize(mToon('#5a4432'), 'tr', { macro: 0.6, ao: 0.4, rim: 0.3, scale: 2 }), pts, ([x, z, s]) => { mx.compose(V.set(x, -0.05, z), q.identity(), Sv.set(s * 1.4, s * (pine ? 1.6 : 2.0), s * 1.4)); });
    let cg;
    if (pine) { const parts = [0, 1, 2].map(i => new TH3.ConeGeometry(0.9 - i * 0.22, 1.3, 8).translate(0, 1.2 + i * 0.7, 0)); cg = TH3.BufferGeometryUtils.mergeGeometries(parts); }
    else { const parts = [[0, 2.1, 0, 1], [0.45, 1.75, 0.2, 0.72], [-0.4, 1.8, -0.25, 0.76], [0.1, 2.6, -0.1, 0.7]].map(([x, y, z, r]) => { const g = new TH3.IcosahedronGeometry(r, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.85 + hash3(p.getX(i) * 5, p.getY(i) * 5, p.getZ(i) * 5) * 0.3; p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k * 0.85 + y, p.getZ(i) * k + z); } return g; }); cg = TH3.BufferGeometryUtils.mergeGeometries(parts); }
    cg.computeVertexNormals();
    const leaf = snow ? '#3e5446' : mode === 'skirmish' ? '#5a6a34' : mode === 'swarm' ? '#3e4c2c' : '#3f6430';
    const cm = inst(cg, stylize(mToon(leaf, { flatShading: true }), 'lf', { cover: snow ? '#f4f8fc' : mixHex(leaf, '#e8e870', 0.45), coverK: snow ? 0.9 : 0.6, ao: 0.3, macro: 0.7, rim: 0.6, scale: 0.8 }), pts, ([x, z, s, r]) => { q.setFromAxisAngle(up, r); mx.compose(V.set(x, -0.05, z), q, Sv.set(s, s * (pine ? 1.25 : 1), s)); });
    pts.forEach(([x, z], k) => cm.setColorAt(k, new TH3.Color(snow ? '#ffffff' : '#ffffff').multiplyScalar(0.75 + hash3(x, z, 7) * 0.4)));
    if (snow) { const caps = TH3.BufferGeometryUtils.mergeGeometries([0, 1, 2].map(i => new TH3.ConeGeometry(0.62 - i * 0.16, 0.5, 8).translate(0, 1.62 + i * 0.7, 0)));
      inst(caps, mToon('#f2f6fa'), pts, ([x, z, s, r]) => { q.setFromAxisAngle(up, r); mx.compose(V.set(x, -0.05, z), q, Sv.set(s * 1.02, s * 1.25, s * 1.02)); }); }
  }
  if (steel || sand || mode === 'rush' || mode === 'duel') {
    // ruins: tumbled concrete blocks and, at the foundry, rusted tanks and chimneys on the skyline
    const pts = ring(24, R0 + 1, R0 + 26);
    inst(new TH3.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), mToon(steel ? '#5a524a' : sand ? '#c2a67e' : '#8e877a', { map: nt }), pts, ([x, z, s, r]) => { q.setFromEuler(new TH3.Euler((hash3(x, z, 1) - 0.5) * 0.4, r, (hash3(x, z, 2) - 0.5) * 0.4)); mx.compose(V.set(x, -0.15, z), q, Sv.set(s * 1.4, s * (0.5 + hash3(x, z, 3) * 1.5), s * 1.1)); });
    if (steel) { const tk = ring(9, R0 + 8, R0 + 40);
      inst(new TH3.CylinderGeometry(1, 1, 1, 16).translate(0, 0.5, 0), mToon('#6a4a36', { metalness: 0.55, roughness: 0.55, map: nt }), tk, ([x, z, s]) => mx.compose(V.set(x, -0.1, z), q.identity(), Sv.set(s * 2.2, s * 3.5, s * 2.2)));
      const ch = ring(5, R0 + 16, R0 + 50);
      inst(new TH3.CylinderGeometry(0.5, 0.7, 1, 12).translate(0, 0.5, 0), mToon('#55504c', { map: nt }), ch, ([x, z, s]) => mx.compose(V.set(x, -0.1, z), q.identity(), Sv.set(s * 1.4, 14 + s * 8, s * 1.4))); }
  }
}

// ---------- breakable walls: every wall and crystal has HP, every hit chips it, damage shows as cracks and sag, then it shatters ----------
const WALL_HP = { 1: 4500, 4: 1600 };
function wallHit(tx, ty, dmg, x, y) {
  const m = G.map; if (!m || !G.on || !(dmg > 0)) return; if (tx < 0 || ty < 0 || tx >= m.W || ty >= m.H) return;
  const i = ty * m.W + tx, v = m.t[i]; if (v !== 1 && v !== 4) return;
  if (!G.whp || G.whpM !== m) { G.whp = new Float32Array(m.W * m.H); G.whpM = m; }
  const guest = G.net && !G.host, was = G.whp[i], nd = Math.min(1, was + dmg / WALL_HP[v]);
  G.whp[i] = guest ? Math.min(nd, 0.97) : nd;
  const px = tx * T + T / 2, py = ty * T + T / 2, th = MG.th || {}, hx = x == null ? px : x, hy = y == null ? py : y;
  if (typeof R3 !== 'undefined' && R3.wallDmg) R3.wallDmg(i, G.whp[i]);
  // a puff of dust where it was struck
  addP({ k: 'puff', x: hx + rnd(-8, 8), y: hy + rnd(-8, 8), vx: rnd(-40, 40), vy: rnd(-50, -10), life: rnd(0.5, 0.8), c: v === 4 ? '#e8f6ff' : mixHex(th.front || '#9a968c', '#d8d0c0', 0.5), s: rnd(10, 16), drag: 3 });
  const s0 = (was * 3) | 0, s1 = (G.whp[i] * 3) | 0;
  if (s1 > s0 && nd < 1) { // a crack runs through it: a bigger spray of fragments and a sharp crack
    if (typeof R3 !== 'undefined' && R3.chunks) R3.chunks(hx, hy, 0.6, v === 4 ? [th.crys || '#9ff6ff', '#ffffff'] : [th.top || '#aaa', th.front || '#999', th.side || '#777'], 6, 2.4, 0.13, v === 4 ? 1 : 0);
    for (let k = 0; k < 3; k++) addP({ k: 'puff', x: px + rnd(-24, 24), y: py + rnd(-16, 16), vx: rnd(-70, 70), vy: rnd(-70, 0), life: rnd(0.6, 1), c: mixHex(th.side || '#888', '#e0d8c8', 0.55), s: rnd(14, 22), drag: 2.5 });
    AU.play('crack', 1.5 + s1 * 0.2, 0.45 * (G.me ? soundFalloff({ x: px, y: py }) : 0.6));
  }
  if (nd >= 1 && !guest) { G.whp[i] = 0; setTile(tx, ty, 0); }
}
// explosions hurt every wall in their radius, falling off with distance
function wallBlast(x, y, r, dmg) {
  const m = G.map; if (!m || !(dmg > 0)) return;
  for (let ty = Math.floor((y - r) / T); ty <= Math.floor((y + r) / T); ty++) for (let tx = Math.floor((x - r) / T); tx <= Math.floor((x + r) / T); tx++) {
    if (tx < 0 || ty < 0 || tx >= m.W || ty >= m.H) continue; const v = m.t[ty * m.W + tx]; if (v !== 1 && v !== 4) continue;
    const d = Math.hypot(tx * T + T / 2 - x, ty * T + T / 2 - y); if (d > r + T * 0.6) continue;
    wallHit(tx, ty, dmg * clamp(1.1 - d / (r + T * 0.6), 0.25, 1), tx * T + T / 2 + (x - tx * T - T / 2) * 0.4, ty * T + T / 2 + (y - ty * T - T / 2) * 0.4);
  }
}
// shader: per-instance damage (iD) draws procedural cracks over any wall shape, chips the surface and sags it; iJ jolts it on impact
function wallCrackMat(mt, key) {
  const prev = mt.onBeforeCompile, pk = mt.customProgramCacheKey && mt.customProgramCacheKey !== TH3.Material.prototype.customProgramCacheKey ? mt.customProgramCacheKey() : '';
  mt.customProgramCacheKey = () => pk + key;
  mt.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r);
    sh.vertexShader = 'attribute float iD; attribute float iJ; varying float vD; varying vec3 vCrW; varying vec3 vCrN;\nfloat crH(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.71))) * 43758.55); }\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vD = iD; vCrN = objectNormal;
  { float sag = iD * 0.07 + iJ * 0.05; transformed.y *= 1.0 - sag; transformed.xz *= 1.0 + iJ * 0.05;
    transformed += objectNormal * (crH(floor(position * 9.0)) - 0.6) * iD * 0.07; }
  { vec4 cw = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  cw = instanceMatrix * cw;
#endif
  vCrW = (modelMatrix * cw).xyz; }`);
    sh.fragmentShader = 'varying float vD; varying vec3 vCrW; varying vec3 vCrN;\nvec3 crH3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }\nfloat crV(vec3 x) { vec3 n = floor(x), f = fract(x); float d1 = 8.0, d2 = 8.0; for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec3 g = vec3(float(i), float(j), float(k)); vec3 rr = g + crH3(n + g) - f; float d = dot(rr, rr); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return sqrt(d2) - sqrt(d1); }\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  if (vD > 0.02) { float e = crV(vCrW * 3.4); float e2 = crV(vCrW * 8.0 + 3.1);
    float mask = smoothstep(vD * 1.25 + 0.05, vD * 1.25 - 0.25, crH3(floor(vCrW * 3.4)).x);
    float w = 0.03 + vD * 0.1, c = (1.0 - smoothstep(w * 0.35, w, e)) * mask;
    float c2 = (1.0 - smoothstep(0.015, 0.04, e2)) * smoothstep(0.45, 0.9, vD) * 0.8;
    diffuseColor.rgb *= (1.0 - vD * 0.28) * (1.0 - max(c, c2) * 0.85);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.15, 1.08, 1.0) + 0.05, (1.0 - smoothstep(w, w * 2.2, e)) * mask * 0.35); }`);
  };
  return mt;
}

// ---------- line of sight: walls block vision. A foe is seen only if a teammate has a clear line to them ----------
function losClear(x0, y0, x1, y1) { // tile walk (Amanda-Woo DDA) between two world points; true if no sight-blocking tile in between
  const m = G.map; if (!m) return true; let tx = Math.floor(x0 / T), ty = Math.floor(y0 / T); const ex = Math.floor(x1 / T), ey = Math.floor(y1 / T);
  const dx = x1 - x0, dy = y1 - y0, sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const tdx = dx !== 0 ? Math.abs(T / dx) : 1e9, tdy = dy !== 0 ? Math.abs(T / dy) : 1e9;
  let tmx = dx !== 0 ? ((sx > 0 ? (tx + 1) * T - x0 : x0 - tx * T) / Math.abs(dx)) : 1e9, tmy = dy !== 0 ? ((sy > 0 ? (ty + 1) * T - y0 : y0 - ty * T) / Math.abs(dy)) : 1e9;
  for (let n = 0; n < 200 && (tx !== ex || ty !== ey); n++) {
    if (tmx < tmy) { tmx += tdx; tx += sx; } else { tmy += tdy; ty += sy; }
    if (tx === ex && ty === ey) break;
    if (tx < 0 || ty < 0 || tx >= m.W || ty >= m.H) return true;
    if (BLOCK[m.t[ty * m.W + tx]]) return false;
  }
  return true;
}
const LOS_NEAR = T * 1.7;
function wallSeen(e, team) { // cached for 0.1s per (foe, team)
  if (e.type !== 'b' || !G.map || G.mode === 'practice') return true;
  const k = Math.floor(G.t * 10); if (!e.losC || e.losC.k !== k) e.losC = { k };
  const c = e.losC; if (c[team] !== undefined) return c[team];
  let ok = false;
  for (const o of G.ents) { if (!o.alive || o.team !== team || o.type !== 'b' || o.pending) continue;
    const d = Math.hypot(o.x - e.x, o.y - e.y); if (d < LOS_NEAR || losClear(o.x, o.y - 20, e.x, e.y - 20)) { ok = true; break; } }
  return (c[team] = ok);
}
// the local team's view: a per-tile visibility grid that eases in and out, drawn as shade over ground you cannot see
R3.visInit = function (W, m) {
  R3.vis = null; if (G.mode === 'practice') return;
  const N = m.W * m.H, data = new Uint8Array(N * 4), tx = new TH3.DataTexture(data, m.W, m.H, TH3.RGBAFormat); tx.magFilter = tx.minFilter = TH3.LinearFilter; tx.needsUpdate = true;
  const mat = new TH3.ShaderMaterial({ uniforms: { tVis: { value: tx }, uK: { value: 0.42 } }, transparent: true, depthWrite: false, fog: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tVis; uniform float uK; varying vec2 vUv; void main() { float v = texture2D(tVis, vUv).r; gl_FragColor = vec4(0.02, 0.03, 0.06, (1.0 - v) * uK); }' });
  const pl = new TH3.Mesh(new TH3.PlaneGeometry(m.W, m.H).rotateX(-Math.PI / 2), mat); pl.position.set(m.W / 2, 0.035, m.H / 2); pl.renderOrder = 2; W.add(pl);
  R3.vis = { tx, data, cur: new Float32Array(N).fill(1), tgt: new Float32Array(N).fill(1), t: 0, pl, m };
};
R3.visTick = function (dt) {
  const V = R3.vis, me = G.me; if (!V || !me || V.m !== G.map) return; const m = V.m, N = m.W * m.H;
  V.pl.visible = G.on && !G.over && G.cd <= 0;
  if ((V.t -= dt) <= 0) { V.t = 0.12; const eyes = G.ents.filter(o => o.alive && o.type === 'b' && o.team === me.team && !o.pending);
    if (!eyes.length) { V.tgt.fill(1); } else
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { const i = y * m.W + x, cx = x * T + T / 2, cy = y * T + T / 2; let v = 0;
      for (const o of eyes) { if (Math.hypot(o.x - cx, o.y - cy) < LOS_NEAR || losClear(o.x, o.y - 20, cx, cy)) { v = 1; break; } }
      V.tgt[i] = v; } }
  const k = 1 - Math.exp(-dt * 10), d = V.data;
  for (let i = 0; i < N; i++) { V.cur[i] += (V.tgt[i] - V.cur[i]) * k; const x = i % m.W, y = (i / m.W) | 0, j = ((m.H - 1 - y) * m.W + x) * 4; d[j] = V.cur[i] * 255 | 0; d[j + 3] = 255; }
  V.tx.needsUpdate = true;
};
