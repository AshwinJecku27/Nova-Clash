// ===================== REALISTIC PILOTS =====================
// Armoured soldiers with human proportions: thighs, knees, shins and boots; a plated chest over a fabric undersuit;
// helmets with glass visors; real-looking weapons. PBR metal and fabric (per-vertex metalness and roughness),
// lit by a studio environment map, with no cartoon outline. Built facing +X, feet at y = 0, about 0.95 rig units tall.
// Keeps the interface animPilot expects (legs, tor, head, eyes, arms, wpn, muz, spin, wave, orbit, jets...).
const RGEO = new Map();
function rg(k, mk) { let g = RGEO.get(k); if (!g) { g = mk(); RGEO.set(k, g); } return g; }
const rCap = (r, l) => rg('c' + r + '_' + l, () => new TH3.CapsuleGeometry(r, l, 4, 12));
const rCyl = (rt, rb, h, n) => rg('y' + rt + '_' + rb + '_' + h + '_' + (n || 14), () => new TH3.CylinderGeometry(rt, rb, h, (n || 14)));
const rCylX = (rt, rb, h, n) => rg('x' + rt + '_' + rb + '_' + h + '_' + (n || 14), () => new TH3.CylinderGeometry(rt, rb, h, (n || 14)).rotateZ(-Math.PI / 2));
const rBox = (w, h, d, r) => rg('b' + w + '_' + h + '_' + d + '_' + r, () => new TH3.RoundedBoxGeometry(w, h, d, 2, Math.min(r == null ? 0.012 : r, w / 2.2, h / 2.2, d / 2.2)));
const rSph = (n) => rg('s' + (n || 16), () => { const k = n || 16; return new TH3.SphereGeometry(1, k, Math.max(8, k * 0.75 | 0)); });
const rHemi = () => rg('h', () => new TH3.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2));
const rTor = (r, t) => rg('t' + r + '_' + t, () => new TH3.TorusGeometry(r, t, 8, 28));
// a material the baker understands: colour, glow, and its own metalness/roughness carried per vertex
function vmR(c, e, metal, rough) { const m = e ? mNeon(c, e / 0.72) : new TH3.MeshStandardMaterial({ color: new TH3.Color(c), metalness: metal, roughness: rough }); m.userData.vc = 1; m.userData.ve = e || 0; if (e) { m.metalness = 0; m.roughness = 0.4; } return m; }
const BODYR = {
  mech: { leg: 0.47, sh: 0.76, hb: 0.8, w: 1, ty: 0.62 },
  slim: { leg: 0.49, sh: 0.78, hb: 0.82, w: 0.86, ty: 0.64 },
  heavy: { leg: 0.47, sh: 0.78, hb: 0.82, w: 1.28, ty: 0.63 },
  beast: { leg: 0.45, sh: 0.74, hb: 0.76, w: 1.12, ty: 0.6 },
  orb: { hover: 1, leg: 0.4, sh: 0.76, hb: 0.8, w: 0.95, ty: 0.62 },
  crystal: { hover: 1, leg: 0.4, sh: 0.78, hb: 0.82, w: 0.9, ty: 0.64 },
  drone: { hover: 1, leg: 0.4, sh: 0.76, hb: 0.8, w: 1, ty: 0.62 },
};
function buildPilot(d, pal) {
  const L = LOOK; // the whole-character art style
  const sat = (c, k) => mixHex(c, '#8a8f99', k); // tone the toy-bright palettes down toward painted armour
  const c1 = sat(pal.c1, pal.holo ? 0 : 0.12), c2 = pal.c2, c3 = mixHex(mixHex(pal.c1, '#3a3f49', 0.62), '#575d68', 0.25);
  const M = {
    a: vmR(c1, 0, 0.55, 0.36),                    // painted armour plate
    b: vmR(c3, 0, 0.04, 0.82),                    // undersuit fabric
    k: vmR('#2b2e35', 0, 0.4, 0.5),             // rubber, carbon, gun bodies
    w: vmR('#b9bec8', 0, 0.92, 0.26),             // bare steel
    t: vmR(mixHex(c1, '#2a2d34', 0.55), 0, 0.6, 0.45), // darker trim plates
    n: vmR(c2, 1.5),                              // light strips
    e: vmR(mixHex(c2, '#ffffff', 0.35), 2.0),     // visor and lens glow
    gl: new TH3.MeshStandardMaterial({ color: new TH3.Color(mixHex(c2, '#05070c', 0.75)), emissive: new TH3.Color(c2), emissiveIntensity: 0.12, metalness: 0.9, roughness: 0.08, transparent: true, opacity: 0.86 }),
  };
  if (pal.holo) for (const k of ['a', 'b', 'k', 'w', 't']) { M[k].transparent = true; M[k].opacity = 0.72; M[k].emissive = new TH3.Color(pal.c1); M[k].emissiveIntensity = 0.4; }
  const root = new TH3.Group(), rig = new TH3.Group(); root.add(rig);
  const B = Object.assign({}, BODYR[d.body] || BODYR.mech), W = B.w * (L.w || 1);
  if (L.leg && !B.hover) { const dl = B.leg * (L.leg - 1); B.leg += dl; B.sh += dl; B.hb += dl; B.ty += dl; }
  const P = { real: 1, bk: 'R' + d.id + '|' + c1 + c2 + c3 + (pal.holo ? 'h' : ''), bi: 0, root, rig, M, legs: [], knees: [], spin: [], wave: [], orbit: [], jets: [], hover: !!B.hover, B, skip: new Set(), baked: [], mat: L.mat ? L.mat(pal) : pilotMat(pal.c2, pal), ink: L.ink ? L.ink(pal) : inkMat() };
  M.o = P.ink; M.p = P.mat;
  const pr = (par, g, m, x, y, z, sx, sy, sz, sh = true) => part(par, g, m, sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz, x, y, z, sh);
  const S3 = rSph(16);
  // ---- legs: thigh, knee pivot, shin, armoured boot ----
  if (!B.hover) {
    const hz = 0.062 * W, tr = 0.043 * Math.sqrt(W), sr = 0.036 * Math.sqrt(W), up = B.leg * 0.5, lo = B.leg * 0.5 - 0.035;
    for (const s of [1, -1]) {
      const hip = limbGroup(rig, 0, B.leg, s * hz); hip.userData.y0 = B.leg;
      pr(hip, rCap(tr, up - tr), M.b, 0, -up / 2, 0);
      pr(hip, rBox(0.05, up * 0.62, tr * 2.1, 0.012), M.a, tr * 0.75, -up * 0.45, 0);            // thigh plate
      pr(hip, rBox(0.028, 0.05, tr * 2.2, 0.008), M.k, 0, -up * 0.2, s * tr * 0.95);               // holster strap
      const knee = limbGroup(hip, 0, -up, 0); P.knees.push(knee);
      pr(knee, S3, M.t, sr * 0.9, 0, 0, sr * 1.25);                                                 // knee joint
      pr(knee, rBox(0.034, 0.06, sr * 2.2, 0.01), M.a, sr * 1.05, -0.005, 0);                       // knee cop
      pr(knee, rCap(sr, lo - sr - 0.02), M.b, 0, -lo / 2, 0);
      pr(knee, rBox(0.03, lo * 0.6, sr * 1.9, 0.01), M.a, sr * 0.8, -lo * 0.48, 0);                 // shin guard
      pr(knee, rBox(0.13 * Math.sqrt(W), 0.055, 0.075 * Math.sqrt(W), 0.018), M.k, 0.025, -lo - 0.008, 0); // boot
      pr(knee, rBox(0.07, 0.03, 0.078 * Math.sqrt(W), 0.01), M.t, 0.05, -lo + 0.03, 0);             // boot cuff
      pr(knee, rBox(0.135 * Math.sqrt(W), 0.012, 0.08 * Math.sqrt(W), 0.004), M.k, 0.025, -lo - 0.035, 0);   // sole
      P.legs.push(hip);
    }
    pr(rig, rBox(0.13 * W, 0.08, 0.2 * W, 0.03), M.b, 0, B.leg + 0.02, 0);                          // pelvis
    pr(rig, rBox(0.15 * W, 0.035, 0.215 * W, 0.01), M.k, 0, B.leg + 0.065, 0);                      // belt
    pr(rig, rBox(0.025, 0.03, 0.04, 0.006), M.w, 0.077 * W, B.leg + 0.065, 0);                      // buckle
    for (const s of [1, -1]) pr(rig, rBox(0.05, 0.05, 0.035, 0.008), M.t, 0.02, B.leg + 0.035, s * 0.1 * W); // pouches
  } else {
    // hover frame: an armoured thruster skirt in place of legs
    pr(rig, rCyl(0.07 * W, 0.11 * W, 0.12, 16), M.a, 0, B.leg + 0.03, 0);
    pr(rig, rCyl(0.115 * W, 0.115 * W, 0.02, 20), M.k, 0, B.leg - 0.035, 0);
    const ring = pr(rig, rTor(0.1 * W, 0.008), M.n, 0, B.leg - 0.05, 0, 1, 1, 1, false); ring.rotation.x = Math.PI / 2; P.skip.add(ring); P.spin.push([ring, 'z', 1.6]);
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; pr(rig, rCyl(0.022, 0.03, 0.06, 10), M.w, Math.cos(a) * 0.07 * W, B.leg - 0.07, Math.sin(a) * 0.07 * W);
      const f = pr(rig, G3c().cone, mAdd(c2, { opacity: 0.45 }), Math.cos(a) * 0.07 * W, B.leg - 0.16, Math.sin(a) * 0.07 * W, 0.024, 0.14, 0.024, false); f.rotation.x = Math.PI; P.jets.push(f); }
  }
  // ---- torso: undersuit, plated chest, back plate, collar ----
  const tor = limbGroup(rig, 0, B.ty, 0); P.tor = tor;
  const cw = 0.15 * W, cd = 0.25 * W;
  pr(tor, rBox(cw * 0.85, 0.13, cd * 0.78, 0.035), M.b, 0, -0.06, 0);                                // abdomen
  for (const y of [-0.085, -0.05]) pr(tor, rBox(cw * 0.5, 0.026, cd * 0.55, 0.008), M.t, cw * 0.36, y, 0); // ab plates
  pr(tor, rBox(cw, 0.15, cd, 0.04), M.a, 0.004, 0.055, 0);                                           // chest plate
  pr(tor, rBox(cw * 0.35, 0.11, cd * 0.62, 0.02), M.t, cw * 0.42, 0.05, 0);                          // sternum armour
  pr(tor, rBox(0.006, 0.07, 0.012, 0.002), M.n, cw * 0.6 + 0.004, 0.05, 0);                          // chest light
  pr(tor, rBox(cw * 0.6, 0.14, cd * 0.86, 0.03), M.t, -cw * 0.38, 0.05, 0);                          // back plate
  pr(tor, rCyl(0.055, 0.07, 0.035, 14), M.k, 0, 0.14, 0);                                            // collar
  if (d.body === 'heavy') for (const s of [1, -1]) pr(tor, rBox(cw * 0.8, 0.09, 0.03, 0.012), M.a, 0, 0.02, s * cd * 0.52); // side plates
  if (d.body === 'beast') { tor.rotation.z = -0.12; for (let i = 0; i < 4; i++) { const c = pr(tor, G3c().cone, M.w, -cw * 0.6, 0.12 - i * 0.045, 0, 0.012, 0.07, 0.012); c.rotation.z = 1.2; } }
  // ---- head: neck and a helmet with a glass visor ----
  const hd = limbGroup(rig, d.body === 'beast' ? 0.03 : 0, B.hb, 0); P.head = hd; P.hy0 = B.hb;
  const hs = d.body === 'heavy' ? 1.08 : 1; hd.scale.setScalar(hs);
  pr(hd, rCyl(0.03, 0.036, 0.05, 10), M.b, 0, 0.0, 0);                                               // neck
  const eyes = limbGroup(hd, 0.083, 0.068, 0); P.eyes = eyes;
  const helm = (sx, sy, sz) => pr(hd, S3, M.a, 0, 0.07, 0, sx, sy, sz);
  switch (d.head) {
    case 'mono':
      helm(0.082, 0.085, 0.078); pr(hd, rCylX(0.034, 0.034, 0.03, 18), M.k, 0.07, 0.068, 0);
      pr(eyes, rCylX(0.024, 0.024, 0.012, 18), M.e, 0.004, 0, 0); pr(hd, rBox(0.05, 0.016, 0.15, 0.006), M.t, 0, 0.115, 0); break;
    case 'twin':
      helm(0.08, 0.084, 0.08); pr(hd, rBox(0.05, 0.04, 0.12, 0.012), M.k, 0.06, 0.066, 0);
      for (const s of [1, -1]) pr(eyes, rCylX(0.016, 0.016, 0.012, 14), M.e, 0.002, 0, s * 0.027);
      for (const s of [1, -1]) pr(hd, rCyl(0.004, 0.004, 0.09, 6), M.k, -0.02, 0.17, s * 0.045); break;
    case 'dome':
      pr(hd, S3, M.w, 0.006, 0.068, 0, 0.058, 0.064, 0.056); { const g = pr(hd, rHemi(), M.gl, 0, 0.03, 0, 0.09, 0.115, 0.09, false); P.skip.add(g); }
      pr(hd, rCyl(0.09, 0.092, 0.02, 20), M.a, 0, 0.03, 0); for (const s of [1, -1]) pr(eyes, S3, M.e, -0.02, 0.004, s * 0.022, 0.007); break;
    case 'hood':
      pr(hd, S3, M.b, -0.01, 0.074, 0, 0.09, 0.094, 0.088); { const c = pr(hd, G3c().cone, M.b, -0.06, 0.12, 0, 0.05, 0.1, 0.06); c.rotation.z = 0.9; }
      pr(hd, S3, M.k, 0.03, 0.06, 0, 0.06, 0.062, 0.066); pr(eyes, rBox(0.008, 0.008, 0.07, 0.003), M.e, 0.004, 0, 0); break;
    case 'horns':
      helm(0.082, 0.082, 0.08); pr(hd, rBox(0.03, 0.025, 0.11, 0.01), M.gl, 0.072, 0.07, 0);
      pr(eyes, rBox(0.006, 0.01, 0.09, 0.003), M.e, 0.004, 0, 0);
      for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const h = pr(hd, rCyl(0.012 - i * 0.003, 0.016 - i * 0.003, 0.05, 8), M.w, -0.01 - i * 0.025, 0.12 + i * 0.03, s * (0.07 + i * 0.012)); h.rotation.x = -s * (0.7 - i * 0.2); h.rotation.z = 0.5 + i * 0.25; } break;
    case 'crown':
      helm(0.08, 0.086, 0.078); pr(hd, rBox(0.03, 0.03, 0.12, 0.012), M.gl, 0.07, 0.068, 0); pr(eyes, rBox(0.006, 0.012, 0.09, 0.003), M.e, 0.004, 0, 0);
      pr(hd, rBox(0.13, 0.05, 0.012, 0.006), M.t, -0.01, 0.15, 0); pr(hd, rBox(0.11, 0.008, 0.016, 0.003), M.n, -0.01, 0.175, 0); break;
    default: // tactical helmet: brim, ear cans and a wraparound visor
      helm(0.084, 0.082, 0.082); pr(hd, rBox(0.1, 0.012, 0.17, 0.006), M.t, 0.01, 0.11, 0);
      pr(hd, rBox(0.035, 0.034, 0.15, 0.014), M.gl, 0.066, 0.07, 0); pr(eyes, rBox(0.004, 0.006, 0.12, 0.002), M.e, 0.006, -0.012, 0);
      for (const s of [1, -1]) pr(hd, rCyl(0.026, 0.026, 0.018, 14), M.t, 0, 0.06, s * 0.082).rotation.x = Math.PI / 2;
  }
  // ---- back gear ----
  const by = B.ty + 0.05, bx = -(cw * 0.5 + 0.03);
  switch (d.acc) {
    case 'jets': pr(rig, rBox(0.05, 0.13, 0.13 * W, 0.015), M.k, bx - 0.01, by, 0);
      for (const s of [1, -1]) { pr(rig, rCyl(0.026, 0.02, 0.12, 12), M.w, bx - 0.05, by - 0.01, s * 0.045); pr(rig, rCyl(0.022, 0.028, 0.025, 12), M.t, bx - 0.05, by - 0.075, s * 0.045);
        const f = pr(rig, G3c().cone, mAdd(c2, { opacity: 0.7 }), bx - 0.05, by - 0.14, s * 0.045, 0.022, 0.1, 0.022, false); f.rotation.x = Math.PI; P.jets.push(f); } break;
    case 'wings': for (const s of [1, -1]) { const w = limbGroup(rig, bx - 0.02, by + 0.06, s * 0.06); w.rotation.x = s * 0.85;
        pr(w, rBox(0.03, 0.26, 0.018, 0.006), M.a, 0, 0.11, 0); pr(w, rBox(0.012, 0.22, 0.022, 0.004), M.n, 0.012, 0.1, 0); pr(w, rBox(0.025, 0.18, 0.016, 0.006), M.t, -0.03, 0.08, 0); P.wave.push([w, 'rx', s * 0.85, 0.08, 3]); } break;
    case 'cape': { const c = limbGroup(rig, bx + 0.01, B.sh + 0.01, 0); pr(c, rBox(0.008, 0.42, cd * 1.05, 0.004), M.b, -0.01, -0.21, 0); pr(c, rBox(0.01, 0.015, cd * 1.06, 0.004), M.n, -0.01, -0.42, 0); P.wave.push([c, 'rz', -0.08, 0.07, 2.2]); break; }
    case 'scarf': { pr(rig, rTor(0.06, 0.022), M.b, 0, B.sh + 0.035, 0).rotation.x = Math.PI / 2; const r = limbGroup(rig, -0.05, B.sh + 0.02, 0.03); pr(r, rBox(0.2, 0.016, 0.04, 0.006), M.b, -0.1, 0, 0); P.wave.push([r, 'rz', 0.15, 0.2, 5]); break; }
    case 'antenna': pr(rig, rBox(0.05, 0.12, 0.11 * W, 0.014), M.k, bx - 0.01, by, 0); pr(rig, rCyl(0.003, 0.004, 0.32, 6), M.k, bx - 0.02, by + 0.2, -0.035); pr(rig, S3, M.n, bx - 0.02, by + 0.36, -0.035, 0.008); break;
    case 'halo': { const h = pr(hd, rTor(0.075, 0.004), M.n, -0.01, 0.2, 0, 1, 1, 1, false); h.rotation.x = Math.PI / 2; P.spin.push([h, 'z', 1.2]); P.skip.add(h); break; }
    case 'fins': for (const s of [1, -1]) { const f = pr(rig, rBox(0.13, 0.15, 0.012, 0.006), M.a, bx - 0.04, by + 0.05, s * 0.05); f.rotation.x = s * 0.4; f.rotation.z = 0.35; } break;
    case 'shards': for (let i = 0; i < 3; i++) { const o = pr(rig, G3c().oct, M.n, 0, by, 0, 0.022, 0.036, 0.022, false); P.orbit.push([o, i / 3 * TAU, 0.24, by]); P.skip.add(o); } break;
    case 'tail': { for (let i = 0; i < 5; i++) { const r = 0.026 - i * 0.004; const s = pr(rig, S3, i === 4 ? M.n : M.t, bx - 0.02 - i * 0.05, B.leg + 0.02 - i * 0.02, 0, r); P.wave.push([s, 'z', 0, 0.012 * (i + 1), 4]); P.skip.add(s); } break; }
    default: pr(rig, rBox(0.05, 0.11, 0.12 * W, 0.015), M.k, bx - 0.005, by, 0); pr(rig, rBox(0.008, 0.06, 0.06, 0.003), M.n, bx - 0.032, by, 0);
  }
  // ---- per-pilot detail from the kit (element glow placement and one prop), built from the skin palette ----
  if (typeof kitOf === 'function') { const K = kitOf(d), D = K.ds || {}, EE = (typeof EL !== 'undefined' && EL[K.el]) || { c: '#ffffff' }, gm = vmR(EE.c, 2.1);
    switch (D.glow) {
      case 'core': pr(tor, S3, gm, cw * 0.6, 0.0, 0, 0.012); break;
      case 'belt': if (!B.hover) pr(rig, rBox(0.004, 0.008, 0.2 * W, 0.002), gm, 0.077 * W, B.leg + 0.065, 0, 1, 1, 1, false); break;
      case 'knees': for (const k of P.knees) pr(k, S3, gm, 0.05, 0, 0, 0.008); break;
      case 'back': pr(rig, S3, gm, bx - 0.04, by + 0.02, 0, 0.016); break;
      case 'crown': pr(hd, rBox(0.004, 0.006, 0.1, 0.002), gm, 0.07, 0.125, 0); break;
    }
    switch (D.prop) {
      case 'pods': for (const s of [1, -1]) { pr(rig, rBox(0.07, 0.045, 0.045, 0.008), M.k, -0.01, B.sh + 0.07, s * (cd * 0.5 + 0.03)); pr(rig, rBox(0.004, 0.03, 0.03, 0.002), M.n, 0.026, B.sh + 0.07, s * (cd * 0.5 + 0.03)); } break;
      case 'dish': { const dg = limbGroup(rig, -0.02, B.sh + 0.08, -(cd * 0.5)); pr(dg, rCyl(0.004, 0.004, 0.06, 6), M.k, 0, 0, 0); const h = pr(dg, rHemi(), M.w, 0, 0.035, 0, 0.04, 0.012, 0.04, false); h.rotation.z = 0.6; P.spin.push([dg, 'y', 0.9]); break; }
      case 'crest': case 'plume': pr(hd, rBox(0.12, 0.025, 0.01, 0.004), M.n, -0.01, 0.16, 0); break;
      case 'ears': for (const s of [1, -1]) { const c = pr(hd, rBox(0.04, 0.05, 0.008, 0.003), M.t, -0.03, 0.12, s * 0.075); c.rotation.x = -s * 0.4; } break;
      case 'spikes': case 'fin': case 'gear': { const f = pr(rig, rBox(0.1, 0.1, 0.01, 0.004), M.t, bx - 0.05, by + 0.07, 0); f.rotation.z = 0.5; break; }
    }
  }
  // ---- arms: shoulder pivots aimed every frame ----
  const shz = cd * 0.5 + 0.035, armL = 0.29;
  for (const s of [1, -1]) { const pd = pr(rig, rBox(0.1 * Math.sqrt(W), 0.045, 0.085 * Math.sqrt(W), 0.018), M.a, 0, B.sh + 0.03, s * (shz + 0.005)); pd.rotation.x = s * 0.35;
    pr(rig, rBox(0.1 * Math.sqrt(W), 0.008, 0.02, 0.003), M.n, 0, B.sh + 0.015, s * (shz + 0.045)).rotation.x = s * 0.35; }
  const mkArm = s => {
    const g = limbGroup(rig, 0.005, B.sh, s * shz); g.userData.s0 = g.position.clone(); const ar = 0.032 * Math.sqrt(W);
    pr(g, S3, M.t, 0, 0, 0, ar * 1.25);
    pr(g, rCap(ar, 0.11), M.b, 0, -0.075, 0);
    pr(g, S3, M.t, 0, -0.15, 0, ar * 1.05);                                   // elbow
    pr(g, rCap(ar * 0.95, 0.09), M.a, 0, -0.21, 0);                           // armoured forearm
    pr(g, rBox(0.05, 0.05, 0.05, 0.012), M.k, 0, -armL + 0.015, 0);            // glove
    pr(g, rBox(0.052, 0.008, 0.052, 0.003), M.n, 0, -0.23, 0);                 // wrist light
    return g;
  };
  P.armR = mkArm(1); P.armL = mkArm(-1); P.armLen = armL; P.two = !!TWO_HAND[d.wep]; P.gk = d.body; P.ak = d.atk.k; P.wep = d.wep; P.sk = d.sup && d.sup.k;
  // ---- weapon ----
  const wp = limbGroup(rig, 0.15, B.sh - 0.06, shz); P.wpn = wp; let muz = 0.3;
  switch (d.wep) {
    case 'rifle': pr(wp, rBox(0.2, 0.05, 0.034, 0.008), M.k, 0.08, 0.01, 0); pr(wp, rBox(0.1, 0.04, 0.038, 0.008), M.a, 0.2, 0.012, 0);
      pr(wp, rCylX(0.009, 0.009, 0.1, 10), M.w, 0.29, 0.016, 0); pr(wp, rBox(0.035, 0.07, 0.024, 0.006), M.k, 0.06, -0.04, 0).rotation.z = -0.2;
      pr(wp, rBox(0.09, 0.04, 0.026, 0.008), M.k, -0.06, 0.0, 0); pr(wp, rCylX(0.013, 0.013, 0.08, 12), M.k, 0.1, 0.05, 0); pr(wp, rCylX(0.01, 0.01, 0.004, 12), M.e, 0.142, 0.05, 0);
      pr(wp, rBox(0.08, 0.006, 0.004, 0.002), M.n, 0.15, 0.01, 0.02); muz = 0.35; break;
    case 'cannon': pr(wp, rBox(0.16, 0.08, 0.08, 0.02), M.k, 0.05, 0, 0); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; pr(wp, rCylX(0.012, 0.012, 0.16, 10), M.w, 0.2, Math.cos(a) * 0.022, Math.sin(a) * 0.022); }
      pr(wp, rCylX(0.04, 0.04, 0.02, 16), M.t, 0.27, 0, 0); pr(wp, rCyl(0.04, 0.04, 0.05, 16), M.a, 0.02, -0.06, 0).rotation.x = Math.PI / 2; pr(wp, rBox(0.004, 0.05, 0.05, 0.002), M.n, 0.132, 0, 0); muz = 0.3; break;
    case 'launcher': pr(wp, rCylX(0.04, 0.04, 0.36, 16), M.a, 0.1, 0.05, 0); pr(wp, rCylX(0.044, 0.044, 0.03, 16), M.k, 0.27, 0.05, 0); pr(wp, rCylX(0.044, 0.044, 0.02, 16), M.n, 0.29, 0.05, 0);
      pr(wp, rBox(0.04, 0.07, 0.026, 0.006), M.k, 0.04, -0.01, 0); pr(wp, rBox(0.05, 0.03, 0.03, 0.006), M.k, 0.08, 0.1, 0); muz = 0.32; break;
    case 'gauntlet': pr(wp, rBox(0.11, 0.1, 0.1, 0.02), M.a, 0.03, 0, 0); for (const z of [-0.03, 0, 0.03]) pr(wp, rBox(0.03, 0.025, 0.022, 0.006), M.w, 0.09, 0.03, z);
      pr(wp, rBox(0.004, 0.06, 0.08, 0.002), M.n, 0.087, -0.01, 0); muz = 0.12; break;
    case 'blade': pr(wp, rBox(0.07, 0.028, 0.028, 0.006), M.k, 0, 0, 0); pr(wp, rBox(0.014, 0.07, 0.04, 0.004), M.w, 0.04, 0, 0);
      pr(wp, rBox(0.4, 0.045, 0.008, 0.003), M.w, 0.25, 0, 0); pr(wp, rBox(0.38, 0.006, 0.01, 0.002), M.n, 0.25, 0.024, 0); muz = 0.45; break;
    case 'staff': pr(wp, rCyl(0.01, 0.01, 0.62, 8), M.k, 0.01, 0.12, 0); pr(wp, rCyl(0.02, 0.012, 0.06, 10), M.w, 0.01, 0.45, 0); pr(wp, S3, M.n, 0.01, 0.5, 0, 0.03);
      { const r = pr(wp, rTor(0.05, 0.005), M.w, 0.01, 0.5, 0, 1, 1, 1, false); P.spin.push([r, 'y', 3]); P.skip.add(r); } muz = 0.15; break;
    case 'orb': { const o = pr(wp, S3, M.n, 0.13, 0.03, 0, 0.04, 0.04, 0.04, false); const r = pr(wp, rTor(0.065, 0.006), M.w, 0.13, 0.03, 0, 1, 1, 1, false); P.spin.push([r, 'x', 4]); P.wave.push([o, 'y', 0.03, 0.015, 4]); P.skip.add(o); P.skip.add(r); muz = 0.18; break; }
    default: pr(wp, rBox(0.14, 0.05, 0.032, 0.008), M.k, 0.05, 0.01, 0); pr(wp, rCylX(0.008, 0.008, 0.07, 10), M.w, 0.15, 0.018, 0); pr(wp, rBox(0.03, 0.06, 0.022, 0.006), M.k, 0.02, -0.035, 0).rotation.z = -0.25;
      pr(wp, rBox(0.05, 0.022, 0.034, 0.006), M.a, 0.07, 0.04, 0); pr(wp, rBox(0.06, 0.005, 0.004, 0.002), M.n, 0.06, 0.012, 0.018); muz = 0.22;
  }
  P.muz = muz;
  // cartoon proportions: a big expressive head, chunky limbs and an oversized weapon
  const pp = L.pr || [1.32, 1.28, 1.3, 1.25];
  P.head.scale.setScalar(pp[0]); for (const l of P.legs) l.scale.set(pp[1], 1, pp[1]); for (const a of [P.armR, P.armL]) if (a) a.scale.set(pp[2], 1, pp[2]); P.wpn.scale.setScalar(pp[3]); P.muz = muz * pp[3];
  if (L.col) { const seen = new Set(), role = new Map(Object.entries(M).map(([k, v]) => [v, k])); root.traverse(o => { const m = o.material; if (!o.isMesh || !m || seen.has(m) || !m.userData || !m.userData.vc) return; seen.add(m); if (!m.userData.ve) m.color.set(L.col('#' + m.color.getHexString(), pal, role.get(m))); }); }
  const groups = []; root.traverse(o => { if (!o.isMesh) groups.push(o); }); for (const g of groups) bake(P, g);
  P.flash = [P.mat, M.a, M.k, M.w, M.t];
  return P;
}
// ---- whole-character art styles: proportions, shading, outline and colour treatment ----
// every pilot keeps their own helmet, back gear, weapon and palette inside a style, so the roster stays varied
function hslMod(c, ds, dl, l0, lk) { const q = new TH3.Color(c), h = {}; q.getHSL(h); q.setHSL(h.h, Math.min(1, h.s * ds), dl != null ? h.l + (l0 - h.l) * lk : h.l); return '#' + q.getHexString(); }
function lookMat(kind, pal, o) {
  const flat = kind === 'facet' || (o && o.flat), m = kind === 'facet' ? new TH3.MeshLambertMaterial({ vertexColors: true, flatShading: true }) : new TH3.MeshToonMaterial({ vertexColors: true, flatShading: !!flat, gradientMap: lookGrad(kind, o && o.grad) });
  m.userData.uRim = { value: new TH3.Color(pal.c2).multiplyScalar(0.95) }; m.userData.uPulse = { value: 0 }; m.userData.uTeam = { value: new TH3.Color('#7dffef') }; m.userData.uStat = { value: new TH3.Vector4(1, 1, 1, 0) };
  const rim = o && o.rim || { toy: 'smoothstep(0.62, 0.7, fr) * 0.45 + fr * fr * fr * 0.25', hero: 'smoothstep(0.5, 0.54, fr) * 0.95', facet: 'fr * fr * 0.18', neon: 'smoothstep(0.62, 0.68, fr) * 1.1 + pow(fr, 4.0) * 0.8' }[kind];
  const spec = o && o.spec || { toy: 'smoothstep(0.93, 0.945, sd) * 0.95 + smoothstep(0.7, 1.0, sd) * 0.12', hero: 'smoothstep(0.975, 0.985, sd) * 0.5', facet: '0.0', neon: 'smoothstep(0.96, 0.975, sd) * 0.6' }[kind];
  m.onBeforeCompile = sh => {
    sh.uniforms.uRim = m.userData.uRim; sh.uniforms.uPulse = m.userData.uPulse; sh.uniforms.uTeam = m.userData.uTeam; sh.uniforms.uStat = m.userData.uStat;
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute float aE;\nvarying float vE;\nvoid main() {\n\tvE = aE;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 uRim, uTeam; uniform float uPulse; uniform vec4 uStat;\nvarying float vE;\nvoid main() {')
      .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, uStat.rgb * (0.55 + 0.45 * dot(diffuseColor.rgb, vec3(0.33))), uStat.w);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\t{ float fr = 1.0 - clamp(dot(normalize(vViewPosition), ' + (kind === 'facet' ? 'normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)))' : 'normal') + '), 0.0, 1.0); totalEmissiveRadiance += uStat.rgb * uStat.w * 0.35 + vColor.rgb * vE * (' + (kind === 'neon' ? '1.6' : '1.0') + ' + uPulse) + ' + (o && o.rimC || 'mix(uRim, uTeam, 0.45)') + ' * (' + rim + ') * (1.0 - vE)' + (o && o.glow ? ' + diffuseColor.rgb * ' + o.glow : '') + '; }')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n\t{ vec3 hv = normalize(directionalLights[0].direction + normalize(vViewPosition)); float sd = dot(normal, hv); reflectedLight.directDiffuse += directionalLights[0].color * (' + spec + ') * (1.0 - vE); }\n#endif');
  };
  m.customProgramCacheKey = () => 'look_' + kind;
  if (pal.holo) { m.transparent = true; m.opacity = 0.74; m.emissive = new TH3.Color(pal.c1); m.emissiveIntensity = 0.4; }
  return m;
}
const LGRAD = {};
function lookGrad(kind, gv) { if (LGRAD[kind]) return LGRAD[kind];
  const v = gv || { toy: [120, 190, 235, 255], hero: [110, 110, 255, 255], neon: [70, 110, 150, 190] }[kind] || [86, 160, 232, 255], d = new Uint8Array(16);
  v.forEach((x, i) => { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = x; d[i * 4 + 3] = 255; });
  const t = LGRAD[kind] = new TH3.DataTexture(d, 4, 1, TH3.RGBAFormat); t.minFilter = t.magFilter = TH3.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }
function lookInk(w, col) { const m = new TH3.MeshBasicMaterial({ color: new TH3.Color(col), side: TH3.BackSide });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aK;\nvoid main() {').replace('#include <begin_vertex>', 'vec3 transformed = position + normal * (' + w.toFixed(3) + ' * aK);'); };
  m.customProgramCacheKey = () => 'lookink' + w; return m; }
// the pilot look: a collector-toy hero built to read from the tactical camera. A big helmet (what the camera sees most),
  // bright armour in the pilot's colour over a dark undersuit for value contrast, a glossy lacquer pip and a medium ink line
const LOOK = { name: 'Hero Toy', pr: [1.66, 1.42, 1.38, 1.28], leg: 0.78, w: 1.06,
    mat: p => lookMat('herotoy', p, { grad: [95, 160, 225, 255], rim: 'smoothstep(0.6, 0.66, fr) * 0.75 + fr * fr * fr * 0.2', spec: 'smoothstep(0.962, 0.974, sd) * 1.1 + smoothstep(0.62, 1.0, sd) * 0.14' }),
    ink: () => lookInk(0.022, '#0a0520'),
    col: (c, p, r) => r === 'a' ? hslMod(p.c1, 1.2, 1, 0.55, 0.25) : r === 'b' ? mixHex(p.c1, '#171a28', 0.74) : r === 't' ? hslMod(p.c1, 1.1, 1, 0.36, 0.5) : r === 'k' ? '#1c1a24' : hslMod(c, 1.15) };
function G3c() { return geo(); }
// knees: the shin folds back as each leg swings through, so strides read as real steps
function kneesR(P, t, m) {
  if (!P.knees || !P.knees.length) return; const Gt = GAIT[P.gk] || GAIT.mech, ph = t * Gt[0];
  P.knees.forEach((k, i) => { const o = (i % 2) * Math.PI; k.rotation.z = m ? -(0.12 + Math.max(0, Math.cos(ph + o)) * 0.95) * m : -0.04; });
}
// studio environment for PBR: a soft gradient dome with a few bright panels, prefiltered once
const ENVR = new WeakMap();
function envR(r) {
  if (ENVR.has(r)) return ENVR.get(r); const sc = new TH3.Scene(), gm = new TH3.SphereGeometry(10, 32, 16), col = [];
  const p = gm.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10, c = new TH3.Color().setRGB(0.06, 0.07, 0.1).lerp(new TH3.Color().setRGB(0.55, 0.62, 0.78), clamp(y * 0.8 + 0.35, 0, 1)); col.push(c.r, c.g, c.b); }
  gm.setAttribute('color', new TH3.Float32BufferAttribute(col, 3)); sc.add(new TH3.Mesh(gm, new TH3.MeshBasicMaterial({ vertexColors: true, side: TH3.BackSide })));
  const panel = (x, y, z, w, h, c, k) => { const m = new TH3.Mesh(new TH3.PlaneGeometry(w, h), new TH3.MeshBasicMaterial({ color: new TH3.Color(c).multiplyScalar(k), side: TH3.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); };
  panel(0, 8, 2, 8, 4, '#ffffff', 2.2); panel(-7, 3, 5, 3, 5, '#ffe2c4', 1.6); panel(7, 2, -5, 3, 5, '#a8d4ff', 1.4); panel(0, 2, -8, 6, 2, '#ffffff', 0.9);
  const pm = new TH3.PMREMGenerator(r), tx = pm.fromScene(sc, 0.02).texture; pm.dispose(); ENVR.set(r, tx); return tx;
}

// ---------- motion layer for the soldier rigs: speed-matched strides, strafing and backpedal legs, air tuck,
// spring-driven recoil and hit reactions, breathing and idle fidgets, per-super stances, a real death collapse ----------
const RECOIL = { spread: 5, bolt: 4, pierce: 3.2, ricochet: 3.2, burst: 1.8, flame: 0.9, lob: 2.2, mine: 1.6, beam: 1.4, boom: 2.2, cone: -3.4, chain: 2.2, homing: 2, split: 2.6, wave: 3.4 };
const SPOSE = { leap: 'jump', dash: 'rush', hook: 'rush', blink: 'rush', laser: 'brace', heal: 'raise', buff: 'raise', bubble: 'raise', shield: 'raise', rewind: 'raise',
  barrage: 'sky', missile: 'sky', orbital: 'sky', storm: 'sky', drones: 'sky', turret: 'kneel', wall: 'kneel', decoy: 'kneel', blackhole: 'throw', stun: 'throw', nova: 'throw', freeze: 'throw', rift: 'throw' };
function animState(P) { return P.ast || (P.ast = { ph: 0, tv: 0, tx: 0, hv: 0, hx: 0, la: 9, hp: 0, fk: -1, ft: 3 + Math.random() * 3, f0: -99, wide: 0, kneel: 0, bend: 0, air: 0 }); }
function animRealPost(P, t, m, vf, vs, fire, hit, st, an) {
  const dt = Math.min(0.05, (typeof R3 !== 'undefined' && R3.fdt) || 0.016), Gt = GAIT[P.gk] || GAIT.mech, S = animState(P);
  const dying = st && st.die > 0, aa = an ? an.a : 9, sa = an ? an.s : 9;
  // stride phase runs with real speed, so feet plant instead of skating
  if (m > 0.02) S.ph += dt * Gt[0] * (0.45 + 0.55 * m);
  S.air += ((an && an.z > 0.12 && !dying ? 1 : 0) - S.air) * (1 - Math.exp(-dt * 12));
  if (!P.hover && P.legs.length) {
    const ma = Math.atan2(vs, vf), cf = Math.cos(ma), sf = Math.sin(ma), amp = Gt[2] * m * (P.gk === 'heavy' ? 0.85 : 1) * (1 - S.air);
    P.legs.forEach((l, i) => { const o = (i % 2) * Math.PI + (i > 1 ? Math.PI : 0), w = Math.sin(S.ph + o) * amp, sd = i % 2 ? 1 : -1;
      l.rotation.z = w * cf + S.air * (0.55 - (i % 2) * 0.35) + (dying ? S.bend * 0.6 : 0);
      l.rotation.x = w * sf * 0.7 + S.wide * sd;
      l.position.y = l.userData.y0 + (m > 0.02 ? Math.max(0, -Math.cos(S.ph + o)) * 0.04 * m * (1 - S.air) : 0); });
    if (P.knees) P.knees.forEach((k, i) => { const o = (i % 2) * Math.PI;
      k.rotation.z = -((m > 0.02 ? 0.1 + Math.max(0, Math.cos(S.ph + o)) * 1.05 * m : 0.06) * (1 - S.air) + S.air * 1.15 + S.kneel * (i % 2 ? 1.7 : 0.45) + S.bend); });
  }
  // spring-driven upper body: each shot kicks it, each hit knocks it, then it settles with a little overshoot
  if (aa < S.la - 0.01 && aa < 0.12) S.tv += RECOIL[P.ak] || 2.5; S.la = aa;
  if (hit > S.hp + 0.25 && !dying) { S.tv += 4 + Math.random() * 3; S.hv += (Math.random() - 0.5) * 16; } S.hp = hit;
  S.tv += (-S.tx * 240 - S.tv * 17) * dt; S.tx += S.tv * dt; S.hv += (-S.hx * 170 - S.hv * 13) * dt; S.hx += S.hv * dt;
  const kick = clamp(S.tx, -0.35, 0.35);
  P.rig.rotation.z += kick * 0.55; P.rig.position.x -= kick * 0.12; P.head.rotation.z += clamp(S.hx, -0.4, 0.4) * 0.6 + kick * 0.3; P.head.rotation.y += clamp(S.hx, -0.4, 0.4) * 0.5;
  // breathing: slow and deep at rest, quick when running or hurt
  const br = m > 0.05 ? Math.sin(t * 6.5) * 0.005 : Math.sin(t * (2 + (P.hurt || 0) * 2)) * (0.012 + (P.hurt || 0) * 0.01);
  P.tor.scale.set(1 + br * 0.6, 1 + br, 1 + br * 0.6);
  // idle fidgets: look around, check the weapon, roll the shoulders, shift weight (never mid-fight)
  let tx = 0, rz = 0;
  if (m < 0.05 && aa > 2.5 && sa > 2.5 && !dying && !(an && an.ov)) {
    S.ft -= dt; if (S.ft <= 0) { S.fk = (S.fk + 1 + (((P.seed || 0) * 7) | 0) % 2) % 4; S.ft = 4.5 + Math.random() * 3.5; S.f0 = t; }
    const e = t - S.f0, k = clamp(Math.min(e / 0.45, (2.4 - e) / 0.6), 0, 1);
    if (k > 0) {
      if (S.fk === 0) { P.head.rotation.y += Math.sin(e * 2.1) * 0.75 * k; P.tor.rotation.y += Math.sin(e * 2.1) * 0.12 * k; }
      else if (S.fk === 1) { P.wpn.rotation.x = Math.sin(e * 4.5) * 0.6 * k; P.head.rotation.z -= 0.18 * k; }
      else if (S.fk === 2) { tx = Math.sin(e * 3.6) * 0.07 * k; P.head.rotation.z += Math.sin(e * 3.6 + 1) * 0.1 * k; }
      else rz = Math.sin(e * 2.6) * 0.05 * k;
    }
  } else S.fk = S.fk < 0 ? -1 : S.fk;
  if (!(m < 0.05 && S.fk === 1 && t - S.f0 < 2.4)) P.wpn.rotation.x *= 0.85;
  P.tor.rotation.x = tx; if (!P.hover) P.rig.position.z = rz + Math.sin(t * 0.9 + (P.seed || 0) * 5) * 0.012 * (1 - m);
  // stance targets from the Super pose ease back to neutral
  const ease = 1 - Math.exp(-dt * 10); S.wide += ((S.wT || 0) - S.wide) * ease; S.kneel += ((S.kT || 0) - S.kneel) * ease; S.bend += ((S.bT || 0) - S.bend) * ease; S.wT = S.kT = S.bT = 0;
}
