// ===================== REALISTIC PILOTS =====================
// Armoured soldiers with human proportions: thighs, knees, shins and boots; a plated chest over a fabric undersuit;
// helmets with glass visors; real-looking weapons. PBR metal and fabric (per-vertex metalness and roughness),
// lit by a studio environment map, with no cartoon outline. Built facing +X, feet at y = 0, about 0.95 rig units tall.
// Keeps the interface animPilot expects (legs, tor, head, eyes, arms, wpn, muz, spin, wave, orbit, jets...).
const RGEO = new Map();
function rg(k, mk) { let g = RGEO.get(k); if (!g) { g = mk(); RGEO.set(k, g); } return g; }
// RSEG > 0 builds every round part with that many sides (the low-poly styles); 0 keeps the smooth geometry
let RSEG = 0;
const rN = n => RSEG ? Math.min(n, RSEG) : n;
const rCap = (r, l) => rg('c' + r + '_' + l + '_' + RSEG, () => new TH3.CapsuleGeometry(r, l, RSEG ? Math.max(1, RSEG / 4 | 0) : 4, rN(12)));
const rCyl = (rt, rb, h, n) => rg('y' + rt + '_' + rb + '_' + h + '_' + rN(n || 14), () => new TH3.CylinderGeometry(rt, rb, h, rN(n || 14)));
const rCylX = (rt, rb, h, n) => rg('x' + rt + '_' + rb + '_' + h + '_' + rN(n || 14), () => new TH3.CylinderGeometry(rt, rb, h, rN(n || 14)).rotateZ(-Math.PI / 2));
const rBox = (w, h, d, r) => rg('b' + w + '_' + h + '_' + d + '_' + r + '_' + (RSEG ? 1 : 2), () => new TH3.RoundedBoxGeometry(w, h, d, RSEG ? 1 : 2, Math.min(r == null ? 0.012 : r, w / 2.2, h / 2.2, d / 2.2)));
const rSph = (n) => rg('s' + rN(n || 16), () => { const k = rN(n || 16); return new TH3.SphereGeometry(1, k, Math.max(RSEG ? 3 : 8, k * 0.75 | 0)); });
const rHemi = () => rg('h' + RSEG, () => new TH3.SphereGeometry(1, rN(18), RSEG ? Math.max(2, RSEG / 2 | 0) : 10, 0, Math.PI * 2, 0, Math.PI / 2));
const rTor = (r, t) => rg('t' + r + '_' + t + '_' + RSEG, () => new TH3.TorusGeometry(r, t, RSEG ? Math.max(3, RSEG / 2 | 0) : 8, RSEG ? RSEG * 2 : 28));
// a material the baker understands: colour, glow, and its own metalness/roughness carried per vertex
function vmR(c, e, metal, rough) { const m = e ? mNeon(c, e / 0.72) : new TH3.MeshStandardMaterial({ color: new TH3.Color(c), metalness: metal, roughness: rough }); m.userData.vc = 1; m.userData.ve = e || 0; if (e) { m.metalness = 0; m.roughness = 0.4; } return m; }
function pilotMatR(pal) {
  const m = new TH3.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, envMapIntensity: 1 });
  m.userData.uRim = { value: new TH3.Color(pal.c2) }; m.userData.uPulse = { value: 0 }; m.userData.uTeam = { value: new TH3.Color('#7dffef') }; m.userData.uStat = { value: new TH3.Vector4(1, 1, 1, 0) };
  m.onBeforeCompile = s => {
    s.uniforms.uRim = m.userData.uRim; s.uniforms.uPulse = m.userData.uPulse; s.uniforms.uTeam = m.userData.uTeam; s.uniforms.uStat = m.userData.uStat;
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aE, aM, aR;\nvarying float vE, vM, vR;\nvoid main() {\n\tvE = aE; vM = aM; vR = aR;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uRim, uTeam; uniform float uPulse; uniform vec4 uStat;\nvarying float vE, vM, vR;\nvoid main() {')
      .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, uStat.rgb * (0.55 + 0.45 * dot(diffuseColor.rgb, vec3(0.33))), uStat.w);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor = vR;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n\tmetalnessFactor = vM;')
      // glow strips pulse when firing; a thin fresnel edge in the team colour keeps sides readable without a cartoon outline
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\t{ float fr = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0); totalEmissiveRadiance += uStat.rgb * uStat.w * 0.35 + vColor.rgb * vE * (1.0 + uPulse) + mix(uRim, uTeam, 0.7) * pow(fr, 4.0) * 0.32; }');
  };
  m.customProgramCacheKey = () => 'pilotR2';
  if (pal.holo) { m.transparent = true; m.opacity = 0.78; m.emissive = new TH3.Color(pal.c1); m.emissiveIntensity = 0.35; }
  return m;
}
const BODYR = {
  mech: { leg: 0.47, sh: 0.76, hb: 0.8, w: 1, ty: 0.62 },
  slim: { leg: 0.49, sh: 0.78, hb: 0.82, w: 0.86, ty: 0.64 },
  heavy: { leg: 0.47, sh: 0.78, hb: 0.82, w: 1.28, ty: 0.63 },
  beast: { leg: 0.45, sh: 0.74, hb: 0.76, w: 1.12, ty: 0.6 },
  orb: { hover: 1, leg: 0.4, sh: 0.76, hb: 0.8, w: 0.95, ty: 0.62 },
  crystal: { hover: 1, leg: 0.4, sh: 0.78, hb: 0.82, w: 0.9, ty: 0.64 },
  drone: { hover: 1, leg: 0.4, sh: 0.76, hb: 0.8, w: 1, ty: 0.62 },
};
function buildPilot(d, pal, rs, lk) {
  const LK = lk != null ? lk : ((typeof SAVE !== 'undefined' && SAVE.d && SAVE.d.plook) | 0), L = LOOKS[LK] || LOOKS[0]; // whole-character art style
  RSEG = L.seg || 0;
  const RS = rs != null ? rs : L.suit ? L.suit(d) : ((typeof SAVE !== 'undefined' && SAVE.d && SAVE.d.ranger) | 0); // elite ranger suit, 0 = the pilot's own helmet and gear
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
  const P = { real: 1, bk: 'R' + d.id + '|' + RS + '|' + LK + '|' + c1 + c2 + c3 + (pal.holo ? 'h' : ''), bi: 0, root, rig, M, legs: [], knees: [], spin: [], wave: [], orbit: [], jets: [], hover: !!B.hover, B, skip: new Set(), baked: [], mat: L.mat ? L.mat(pal) : pilotMat(pal.c2, pal), ink: L.ink ? L.ink(pal) : inkMat(), noInk: !!L.noInk, facet: L.jit || 0 };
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
  if (!RS) switch (d.head) {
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
  if (!RS) switch (d.acc) {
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
    if (!RS) switch (D.prop) {
      case 'pods': for (const s of [1, -1]) { pr(rig, rBox(0.07, 0.045, 0.045, 0.008), M.k, -0.01, B.sh + 0.07, s * (cd * 0.5 + 0.03)); pr(rig, rBox(0.004, 0.03, 0.03, 0.002), M.n, 0.026, B.sh + 0.07, s * (cd * 0.5 + 0.03)); } break;
      case 'dish': { const dg = limbGroup(rig, -0.02, B.sh + 0.08, -(cd * 0.5)); pr(dg, rCyl(0.004, 0.004, 0.06, 6), M.k, 0, 0, 0); const h = pr(dg, rHemi(), M.w, 0, 0.035, 0, 0.04, 0.012, 0.04, false); h.rotation.z = 0.6; P.spin.push([dg, 'y', 0.9]); break; }
      case 'crest': case 'plume': pr(hd, rBox(0.12, 0.025, 0.01, 0.004), M.n, -0.01, 0.16, 0); break;
      case 'ears': for (const s of [1, -1]) { const c = pr(hd, rBox(0.04, 0.05, 0.008, 0.003), M.t, -0.03, 0.12, s * 0.075); c.rotation.x = -s * 0.4; } break;
      case 'spikes': case 'fin': case 'gear': { const f = pr(rig, rBox(0.1, 0.1, 0.01, 0.004), M.t, bx - 0.05, by + 0.07, 0); f.rotation.z = 0.5; break; }
    }
  }
  // ---- arms: shoulder pivots aimed every frame ----
  const shz = cd * 0.5 + 0.035, armL = 0.29;
  if (!RS) for (const s of [1, -1]) { const pd = pr(rig, rBox(0.1 * Math.sqrt(W), 0.045, 0.085 * Math.sqrt(W), 0.018), M.a, 0, B.sh + 0.03, s * (shz + 0.005)); pd.rotation.x = s * 0.35;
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
  if (RS) rangerKit(P, RS, { pr, M, rig, tor, hd, eyes, B, W, cw, cd, shz, bx, by, S3, c1, c2, d });
  // cartoon proportions: a big expressive head, chunky limbs and an oversized weapon
  const pp = L.pr || [1.32, 1.28, 1.3, 1.25];
  P.head.scale.setScalar(pp[0]); for (const l of P.legs) l.scale.set(pp[1], 1, pp[1]); for (const a of [P.armR, P.armL]) if (a) a.scale.set(pp[2], 1, pp[2]); P.wpn.scale.setScalar(pp[3]); P.muz = muz * pp[3];
  if (L.col) { const seen = new Set(), role = new Map(Object.entries(M).map(([k, v]) => [v, k])); root.traverse(o => { const m = o.material; if (!o.isMesh || !m || seen.has(m) || !m.userData || !m.userData.vc) return; seen.add(m); if (!m.userData.ve) m.color.set(L.col('#' + m.color.getHexString(), pal, role.get(m))); }); }
  const groups = []; root.traverse(o => { if (!o.isMesh) groups.push(o); }); for (const g of groups) bake(P, g);
  P.flash = [P.mat, M.a, M.k, M.w, M.t]; RSEG = 0;
  return P;
}
// ---- elite ranger suits: five full kits (helmet, shoulders, chest, back, bracers) over the same rig ----
const RANGERS = ['Classic', 'Vanguard', 'Pathfinder', 'Starguard', 'Void Operative', 'Comet Ace'];
function rangerKit(P, RS, C) {
  const { pr, M, rig, tor, hd, eyes, B, W, cw, cd, shz, bx, by, S3, c1, c2 } = C, sw = Math.sqrt(W);
  const fab = (c, k) => vmR(mixHex(c1, c, k), 0, 0.03, 0.85);
  const jet = (x, y, z, r) => { const f = pr(rig, G3c().cone, mAdd(c2, { opacity: 0.7 }), x, y, z, r || 0.022, 0.11, r || 0.022, false); f.rotation.x = Math.PI; P.jets.push(f); };
  const bracer = (m, w, h, trim) => { for (const a of [P.armR, P.armL]) { pr(a, rBox(w, h, w, 0.014), m, 0, -0.205, 0); if (trim) pr(a, rBox(w + 0.006, 0.012, w + 0.006, 0.004), trim, 0, -0.205 + h / 2, 0); } };
  const shoulders = f => { for (const s of [1, -1]) f(s, B.sh, s * shz); };
  // two-tone ranger livery: crisp plates over a dark undersuit, so the armour reads from the arena camera
  const tone = (a, b, t) => { M.a.color.set(a); M.b.color.set(b); M.t.color.set(t); };
  const dk = mixHex(c1, '#161b28', 0.78);
  tone(...[null, [c1, dk, mixHex(c1, '#2a3040', 0.5)], [mixHex(c1, '#ffffff', 0.62), dk, c1], [mixHex(c1, '#f4f6ff', 0.72), mixHex(c2, '#141022', 0.8), c1],
    [mixHex(c1, '#262a36', 0.62), '#14161e', mixHex(c1, '#3a4050', 0.4)], [mixHex(c1, '#ffffff', 0.45), mixHex(c1, '#2a2f3c', 0.7), c1]][RS]);
  switch (RS) {
    case 1: { // VANGUARD: heavy marine, layered pauldrons, a wraparound visor band and a twin-thruster pack
      pr(hd, S3, M.a, -0.006, 0.075, 0, 0.093, 0.09, 0.092);
      pr(hd, rBox(0.13, 0.02, 0.034, 0.008), M.t, -0.012, 0.158, 0);                                   // crown ridge
      { const v = pr(hd, rBox(0.034, 0.042, 0.17, 0.014), M.gl, 0.07, 0.068, 0); P.skip.add(v); }
      pr(eyes, rBox(0.006, 0.012, 0.15, 0.003), M.e, 0.006, -0.002, 0);
      pr(hd, rBox(0.05, 0.034, 0.1, 0.012), M.t, 0.062, 0.022, 0);                                     // jaw guard
      for (const s of [1, -1]) { pr(hd, rCyl(0.032, 0.032, 0.02, 16), M.t, -0.005, 0.07, s * 0.09).rotation.x = Math.PI / 2; pr(hd, rCyl(0.012, 0.012, 0.024, 10), M.n, -0.005, 0.07, s * 0.09).rotation.x = Math.PI / 2; }
      shoulders((s, y, z) => { pr(rig, rBox(0.14 * sw, 0.06, 0.12 * sw, 0.024), M.a, 0, y + 0.04, z + s * 0.012).rotation.x = s * 0.32;
        pr(rig, rBox(0.13 * sw, 0.04, 0.1 * sw, 0.016), M.t, 0, y - 0.005, z + s * 0.045).rotation.x = s * 0.6;
        pr(rig, rBox(0.14 * sw, 0.01, 0.02, 0.003), M.n, 0, y + 0.025, z + s * 0.07).rotation.x = s * 0.32; });
      pr(tor, rBox(0.034, 0.12, cd * 0.82, 0.02), M.a, cw * 0.5 + 0.008, 0.06, 0);                      // breastplate
      { const e = pr(tor, rBox(0.008, 0.04, 0.04, 0.004), M.n, cw * 0.5 + 0.027, 0.07, 0); e.rotation.x = Math.PI / 4; }
      pr(tor, rBox(0.03, 0.03, cd * 0.55, 0.008), M.t, cw * 0.5 + 0.01, -0.02, 0);
      pr(rig, rBox(0.075, 0.18, 0.16 * W, 0.02), M.k, bx - 0.02, by + 0.01, 0);                          // thruster pack
      pr(rig, rBox(0.01, 0.12, 0.012, 0.003), M.n, bx - 0.058, by + 0.01, 0);
      for (const s of [1, -1]) { pr(rig, rCyl(0.03, 0.024, 0.13, 14), M.w, bx - 0.05, by - 0.02, s * 0.055); pr(rig, rCyl(0.026, 0.032, 0.03, 14), M.t, bx - 0.05, by - 0.095, s * 0.055); jet(bx - 0.05, by - 0.17, s * 0.055, 0.025); }
      bracer(M.a, 0.075, 0.09, M.n); break;
    }
    case 2: { // PATHFINDER: sleek scout helmet with a dorsal fin, slanted lenses, a long scarf and a shoulder lamp
      const sc = vmR(mixHex(c2, '#ffffff', 0.15), 0, 0.02, 0.8);
      pr(hd, S3, M.a, -0.008, 0.072, 0, 0.098, 0.08, 0.076);
      { const f = pr(hd, rBox(0.13, 0.055, 0.01, 0.004), M.t, -0.03, 0.142, 0); f.rotation.z = -0.25; pr(hd, rBox(0.1, 0.006, 0.012, 0.002), M.n, -0.03, 0.168, 0).rotation.z = -0.25; }
      { const v = pr(hd, rBox(0.03, 0.046, 0.12, 0.012), M.gl, 0.074, 0.07, 0); P.skip.add(v); }
      for (const s of [1, -1]) { pr(eyes, rBox(0.005, 0.009, 0.048, 0.003), M.e, 0.008, 0.002, s * 0.028).rotation.x = s * 0.32;
        const ch = pr(hd, rBox(0.06, 0.03, 0.008, 0.003), M.t, 0.02, 0.04, s * 0.074); ch.rotation.y = s * 0.3; }
      pr(rig, rTor(0.066, 0.026), sc, 0, B.sh + 0.035, 0).rotation.x = Math.PI / 2;                     // scarf
      for (const [z, k] of [[0.03, 0], [-0.03, 1]]) { const r = limbGroup(rig, -0.06, B.sh + 0.03, z); pr(r, rBox(0.22 - k * 0.05, 0.018, 0.045, 0.006), sc, -0.1 + k * 0.025, 0, 0); r.rotation.z = 1.05 + k * 0.15; P.wave.push([r, 'rz', 1.05 + k * 0.15, 0.16, 5 + k]); }
      shoulders((s, y, z) => pr(rig, rBox(0.085, 0.032, 0.07, 0.012), M.a, 0.005, y + 0.035, z).rotation.x = s * 0.4);
      pr(rig, rCylX(0.02, 0.02, 0.045, 12), M.k, 0.03, B.sh + 0.075, -shz); pr(rig, rCylX(0.016, 0.016, 0.006, 12), M.e, 0.054, B.sh + 0.075, -shz); // shoulder lamp
      { const st = pr(tor, rBox(0.014, 0.23, 0.032, 0.005), M.k, cw * 0.52, 0.03, 0); st.rotation.x = 0.75; }  // bandolier
      for (const z of [-0.04, 0, 0.04]) pr(tor, rBox(0.02, 0.026, 0.02, 0.005), M.t, cw * 0.55, 0.03 + z * 0.75, z);
      pr(rig, rBox(0.045, 0.13, 0.1 * W, 0.014), M.k, bx, by, 0); pr(rig, rCyl(0.003, 0.004, 0.22, 6), M.k, bx - 0.01, by + 0.15, 0.04); pr(rig, S3, M.n, bx - 0.01, by + 0.26, 0.04, 0.008);
      bracer(M.t, 0.058, 0.07, M.n); break;
    }
    case 3: { // STARGUARD: a crested paladin with a gold-trimmed faceplate, a star core in the chest and a long cape
      const G = vmR('#f2c450', 0, 0.85, 0.28), cp = vmR(mixHex(c1, '#1a1030', 0.55), 0, 0.02, 0.8);
      pr(hd, S3, M.a, -0.004, 0.074, 0, 0.088, 0.09, 0.085);
      pr(hd, rBox(0.03, 0.085, 0.11, 0.014), M.w, 0.068, 0.062, 0);                                    // faceplate
      for (const s of [1, -1]) pr(eyes, rBox(0.006, 0.009, 0.05, 0.003), M.e, 0.006, 0.006, s * 0.024).rotation.x = -s * 0.38;
      pr(hd, rBox(0.02, 0.016, 0.16, 0.006), G, 0.072, 0.108, 0);                                      // gold brow
      for (let i = 0; i < 11; i++) { const a = 0.5 + i * 0.21, h = 0.02 + 0.045 * Math.sin((i + 0.5) / 11 * Math.PI) ** 1.4, r = 0.086 + h / 2;  // one sweeping crest fin, gold-edged
        pr(hd, rBox(0.034, h, 0.016, 0.006), M.a, Math.cos(a) * r - 0.004, 0.074 + Math.sin(a) * r, 0).rotation.z = a - Math.PI / 2;
        pr(hd, rBox(0.034, 0.01, 0.02, 0.004), G, Math.cos(a) * (r + h / 2) - 0.004, 0.074 + Math.sin(a) * (r + h / 2), 0).rotation.z = a - Math.PI / 2; }
      shoulders((s, y, z) => { pr(rig, rHemi(), M.a, 0, y + 0.02, z + s * 0.01, 0.085 * sw, 0.065, 0.085 * sw); const t = pr(rig, rTor(0.084 * sw, 0.008), G, 0, y + 0.02, z + s * 0.01); t.rotation.x = Math.PI / 2; });
      pr(tor, rBox(0.03, 0.13, cd * 0.85, 0.02), M.a, cw * 0.5 + 0.006, 0.055, 0);
      { const t = pr(tor, rTor(0.036, 0.008), G, cw * 0.5 + 0.024, 0.065, 0); t.rotation.y = Math.PI / 2; pr(tor, S3, M.e, cw * 0.5 + 0.022, 0.065, 0, 0.024); }
      for (const s of [1, -1]) { const r = pr(tor, rBox(0.01, 0.012, 0.07, 0.003), G, cw * 0.5 + 0.024, 0.065, s * 0.05); r.rotation.x = 0; }
      { const c = limbGroup(rig, bx + 0.01, B.sh + 0.03, 0); pr(c, rBox(0.01, 0.44, cd * 1.0, 0.004), cp, -0.012, -0.22, 0); for (const s of [1, -1]) pr(c, rBox(0.012, 0.44, 0.012, 0.004), G, -0.012, -0.22, s * cd * 0.5); pr(c, rBox(0.012, 0.016, cd * 1.01, 0.004), G, -0.012, -0.44, 0); P.wave.push([c, 'rz', -0.1, 0.08, 2.2]); }
      if (!B.hover) pr(rig, rBox(0.03, 0.04, 0.05, 0.008), G, 0.08 * W, B.leg + 0.065, 0);
      bracer(M.a, 0.08, 0.1, G); break;
    }
    case 4: { // VOID OPERATIVE: a deep hood over a twin-lens mask, a loaded tactical vest and a shoulder mantle
      const H = fab('#14161e', 0.72);
      pr(hd, S3, H, -0.026, 0.084, 0, 0.098, 0.104, 0.1);                                             // hood
      { const c = pr(hd, G3c().cone, H, -0.1, 0.11, 0, 0.045, 0.1, 0.05); c.rotation.z = 1.25; }
      pr(hd, S3, H, 0.03, 0.118, 0, 0.078, 0.042, 0.094);                                              // rounded brow of the hood
      for (const s of [1, -1]) pr(hd, S3, H, 0.022, 0.066, s * 0.07, 0.07, 0.075, 0.032);
      pr(hd, S3, M.k, 0.05, 0.066, 0, 0.052, 0.066, 0.068);                                            // mask
      for (const s of [1, -1]) { pr(eyes, rCylX(0.016, 0.016, 0.012, 16), M.e, 0.017, 0.004, s * 0.026); pr(hd, rCylX(0.021, 0.021, 0.01, 16), M.w, 0.094, 0.072, s * 0.026); }
      pr(hd, rBox(0.026, 0.03, 0.05, 0.008), M.t, 0.095, 0.03, 0); for (const y of [0.024, 0.034]) pr(hd, rBox(0.004, 0.003, 0.04, 0.001), M.n, 0.109, y, 0);
      pr(rig, rBox(0.15, 0.03, cd + 0.1, 0.014), H, -0.01, B.sh + 0.05, 0);                            // mantle
      { const c = limbGroup(rig, bx + 0.02, B.sh + 0.04, 0); pr(c, rBox(0.008, 0.2, cd * 0.9, 0.004), H, -0.01, -0.1, 0); pr(c, rBox(0.01, 0.012, cd * 0.91, 0.004), M.n, -0.01, -0.2, 0); P.wave.push([c, 'rz', -0.08, 0.06, 2.4]); }
      pr(tor, rBox(cw + 0.022, 0.15, cd + 0.02, 0.03), M.t, 0.004, 0.05, 0);                          // vest
      for (const z of [-0.06, -0.02, 0.02, 0.06]) pr(tor, rBox(0.026, 0.042, 0.034, 0.006), M.k, cw * 0.5 + 0.02, 0.02, z * W);
      pr(tor, rBox(0.004, 0.006, 0.05, 0.002), M.n, cw * 0.5 + 0.022, 0.1, 0);
      pr(rig, rBox(0.05, 0.12, 0.11 * W, 0.014), M.k, bx - 0.01, by, 0); pr(rig, rCyl(0.003, 0.004, 0.3, 6), M.k, bx - 0.02, by + 0.2, -0.04); pr(rig, S3, M.n, bx - 0.02, by + 0.35, -0.04, 0.009);
      for (const a of [P.armR, P.armL]) for (const y of [-0.17, -0.2, -0.23]) pr(a, rBox(0.054, 0.012, 0.054, 0.004), M.k, 0, y, 0);
      break;
    }
    case 5: { // COMET ACE: a white flight helmet with the visor flipped up, goggle lenses, a breather, a collared jacket and a finned jetpack
      const J = vmR(mixHex(c1, '#ffffff', 0.6), 0, 0.25, 0.4), K = vmR(mixHex(c1, '#5a3f2a', 0.5), 0, 0.04, 0.75), st = vmR(c2, 0, 0.3, 0.4);
      pr(hd, S3, J, -0.006, 0.074, 0, 0.09, 0.09, 0.088);
      pr(hd, rBox(0.16, 0.014, 0.024, 0.005), st, -0.01, 0.16, 0);                                     // racing stripe
      { const v = pr(hd, rHemi(), M.gl, 0.0, 0.11, 0, 0.096, 0.05, 0.094, false); v.rotation.z = -0.35; P.skip.add(v); }
      pr(hd, S3, M.k, 0.042, 0.06, 0, 0.052, 0.05, 0.072);                                             // face shell
      for (const s of [1, -1]) { pr(hd, rCylX(0.021, 0.021, 0.014, 16), M.w, 0.083, 0.072, s * 0.027); pr(eyes, rCylX(0.016, 0.016, 0.01, 16), M.e, 0.006, 0.004, s * 0.027); }
      pr(hd, rCylX(0.022, 0.026, 0.03, 14), M.t, 0.088, 0.028, 0);                                     // breather
      for (const s of [1, -1]) { const h = pr(hd, rCap(0.007, 0.06), M.k, 0.07, -0.005, s * 0.03); h.rotation.x = s * 0.5; }
      pr(tor, rBox(cw + 0.014, 0.15, cd + 0.014, 0.035), K, 0.004, 0.055, 0);                          // flight jacket
      pr(tor, rBox(0.03, 0.06, cd * 0.62, 0.01), K, -0.05, 0.16, 0);                                   // collar
      for (const s of [1, -1]) { const c = pr(tor, rBox(0.05, 0.05, 0.012, 0.004), K, 0.02, 0.16, s * cd * 0.3); c.rotation.y = s * 0.5; }
      for (const s of [1, -1]) { const h = pr(tor, rBox(0.012, 0.2, 0.026, 0.004), M.k, cw * 0.52 + 0.004, 0.05, 0); h.rotation.x = s * 0.55; }
      pr(tor, S3, M.w, cw * 0.52 + 0.012, 0.05, 0, 0.016);
      pr(tor, rBox(0.004, 0.03, 0.03, 0.002), st, cw * 0.5 + 0.008, 0.09, -cd * 0.28);                 // squadron patch
      shoulders((s, y, z) => pr(rig, rBox(0.08, 0.026, 0.06, 0.01), K, 0.005, y + 0.03, z).rotation.x = s * 0.35);
      pr(rig, rBox(0.04, 0.12, 0.08, 0.012), M.k, bx, by, 0);
      for (const s of [1, -1]) { pr(rig, rCyl(0.034, 0.03, 0.17, 16), J, bx - 0.045, by + 0.01, s * 0.06); pr(rig, S3, J, bx - 0.045, by + 0.095, s * 0.06, 0.034); pr(rig, rCyl(0.028, 0.034, 0.03, 14), M.k, bx - 0.045, by - 0.09, s * 0.06);
        const f = pr(rig, rBox(0.06, 0.07, 0.008, 0.003), st, bx - 0.07, by - 0.05, s * 0.095); f.rotation.z = 0.4; jet(bx - 0.045, by - 0.17, s * 0.06, 0.026); }
      bracer(K, 0.06, 0.06, st); break;
    }
  }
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
const SUIT_OF = { heavy: 1, slim: 2, mech: 3, beast: 4, drone: 5, orb: 5, crystal: 3 };
const LOOKS = [
  // the default: a collector-toy hero built to read from the tactical camera. A big helmet (what the camera sees most),
  // bright armour in the pilot's colour over a dark undersuit for value contrast, a glossy lacquer pip and a medium ink line
  { name: 'Hero Toy', pr: [1.66, 1.42, 1.38, 1.28], leg: 0.78, w: 1.06,
    mat: p => lookMat('herotoy', p, { grad: [95, 160, 225, 255], rim: 'smoothstep(0.6, 0.66, fr) * 0.75 + fr * fr * fr * 0.2', spec: 'smoothstep(0.962, 0.974, sd) * 1.1 + smoothstep(0.62, 1.0, sd) * 0.14' }),
    ink: () => lookInk(0.022, '#0a0520'),
    col: (c, p, r) => r === 'a' ? hslMod(p.c1, 1.2, 1, 0.55, 0.25) : r === 'b' ? mixHex(p.c1, '#171a28', 0.74) : r === 't' ? hslMod(p.c1, 1.1, 1, 0.36, 0.5) : r === 'k' ? '#1c1a24' : hslMod(c, 1.15) },
  { name: 'Toybox', sub: 'Chibi vinyl figures · huge heads · glossy candy plastic', pr: [1.78, 1.5, 1.42, 1.3], leg: 0.7, w: 1.1,
    mat: p => lookMat('toy', p), ink: () => lookInk(0.034, '#1a0f3a'), col: c => hslMod(c, 1.2, 1, 0.6, 0.3) },
  { name: 'Hero Anime', sub: 'Tall heroic build · hard two-tone cel · bright rim light', pr: [1.02, 1.0, 1.02, 1.12], leg: 1.24, w: 0.95,
    mat: p => lookMat('hero', p), ink: () => lookInk(0.013, '#05030c'), col: c => hslMod(c, 1.1) },
  { name: 'Elite Armour', sub: 'Polished sci-fi armour · metal and glass · a ranger suit per class', pr: [1.14, 1.16, 1.16, 1.15], leg: 1.06, w: 1.06,
    mat: p => pilotMatR(p), noInk: 1, suit: d => SUIT_OF[d.body] || 1, col: c => hslMod(c, 0.82) },
  { name: 'Low-Poly', sub: 'Faceted paper-craft shapes · flat light · muted earthy tones', pr: [1.4, 1.3, 1.3, 1.25], leg: 0.94,
    mat: p => lookMat('facet', p), noInk: 1, jit: 0.1, col: c => hslMod(mixHex(c, '#b8a68a', 0.25), 0.8) },
  { name: 'Neon Noir', sub: 'Matte black shells · glowing edges and lights · bright ink outline', pr: [1.22, 1.12, 1.12, 1.2], leg: 1.1,
    mat: p => lookMat('neon', p), ink: p => lookInk(0.016, mixHex(p.c1, '#ffffff', 0.2)), col: c => mixHex(c, '#0b0d18', 0.82) },
  // ---- Toybox x Low-Poly hybrids: chibi toy proportions built from faceted, low-sided shapes ----
  { name: 'Candy Gem', sub: 'Cut-gem toys · 6-sided facets · glossy candy colours · thick ink', seg: 6, jit: 0.06, pr: [1.75, 1.5, 1.42, 1.3], leg: 0.7, w: 1.1,
    mat: p => lookMat('gem', p, { flat: 1, grad: [125, 195, 240, 255], rim: 'smoothstep(0.6, 0.66, fr) * 0.5', spec: 'smoothstep(0.86, 0.9, sd) * 0.85' }), ink: () => lookInk(0.032, '#1a0f3a'), col: c => hslMod(c, 1.25, 1, 0.58, 0.3) },
  { name: 'Clay Figure', sub: 'Hand-made clay look · 8-sided soft facets · pastel matte · thin ink', seg: 8, jit: 0.14, pr: [1.7, 1.45, 1.4, 1.25], leg: 0.74, w: 1.12,
    mat: p => lookMat('clay', p, { flat: 1, grad: [150, 205, 240, 255], rim: 'fr * fr * 0.2', spec: '0.0' }), ink: () => lookInk(0.014, '#2a1e3a'), col: c => hslMod(mixHex(c, '#fff4e6', 0.28), 0.85) },
  { name: 'Origami Pop', sub: 'Folded-paper toys · 5-sided shapes · bold colours · no outline', seg: 5, jit: 0.2, pr: [1.62, 1.4, 1.36, 1.25], leg: 0.78, w: 1.06, noInk: 1,
    mat: p => lookMat('paper', p, { flat: 1, grad: [140, 200, 245, 255], rim: 'smoothstep(0.55, 0.6, fr) * 0.35', spec: '0.0' }), col: c => hslMod(c, 1.15, 1, 0.56, 0.2) },
  { name: 'Block Hero', sub: 'Chunky retro action figure · 4-sided boxy parts · two-tone shade · heavy ink', seg: 4, jit: 0.05, pr: [1.8, 1.6, 1.5, 1.35], leg: 0.66, w: 1.16,
    mat: p => lookMat('block', p, { flat: 1, grad: [120, 120, 255, 255], rim: 'smoothstep(0.62, 0.66, fr) * 0.4', spec: '0.0' }), ink: () => lookInk(0.038, '#120a24'), col: c => hslMod(c, 1.2) },
  { name: 'Crystal Vinyl', sub: 'Smooth vinyl toy cut like crystal · 7-sided · glowing edge light', seg: 7, jit: 0.04, pr: [1.72, 1.45, 1.4, 1.3], leg: 0.72, w: 1.08,
    mat: p => lookMat('crys', p, { flat: 1, grad: [110, 170, 225, 255], rim: 'smoothstep(0.45, 0.75, fr) * 0.9', spec: 'smoothstep(0.9, 0.93, sd) * 0.7' }), ink: p => lookInk(0.022, mixHex(p.c1, '#140a2a', 0.7)), col: c => hslMod(c, 1.1, 1, 0.62, 0.25) },  // ---- Toybox family: five takes on the chibi vinyl-toy look ----
  { name: 'Vinyl Classic', sub: 'Glossy vinyl figure · big head · candy colours · thick ink', pr: [1.78, 1.5, 1.42, 1.3], leg: 0.7, w: 1.1,
    mat: p => lookMat('toy', p), ink: () => lookInk(0.034, '#1a0f3a'), col: c => hslMod(c, 1.2, 1, 0.6, 0.3) },
  { name: 'Bobblehead', sub: 'Super-deformed · giant head · tiny body · soft pastel plastic', pr: [2.15, 1.55, 1.45, 1.2], leg: 0.58, w: 1.0,
    mat: p => lookMat('bob', p, { grad: [150, 205, 240, 255], rim: 'smoothstep(0.64, 0.7, fr) * 0.35', spec: 'smoothstep(0.95, 0.96, sd) * 0.5' }), ink: () => lookInk(0.026, '#2a1840'), col: c => hslMod(mixHex(c, '#ffffff', 0.25), 0.95) },
  { name: 'Designer Toy', sub: 'Collector figure · high-gloss lacquer · deep rich colours · fine ink', pr: [1.6, 1.4, 1.36, 1.25], leg: 0.8, w: 1.04,
    mat: p => lookMat('lacq', p, { grad: [80, 150, 220, 255], rim: 'smoothstep(0.58, 0.64, fr) * 0.8', spec: 'smoothstep(0.965, 0.975, sd) * 1.3 + smoothstep(0.6, 1.0, sd) * 0.18' }), ink: () => lookInk(0.016, '#07040f'), col: c => hslMod(c, 1.25, 1, 0.42, 0.35) },
  { name: 'Squishy', sub: 'Soft rubber squeeze toy · extra chunky · matte · no outline', pr: [1.75, 1.7, 1.62, 1.3], leg: 0.68, w: 1.24, noInk: 1,
    mat: p => lookMat('squish', p, { grad: [105, 160, 215, 240], rim: 'fr * fr * 0.3', spec: 'smoothstep(0.5, 1.0, sd) * 0.1' }), col: c => hslMod(mixHex(c, '#ffd9c0', 0.1), 1.25, 1, 0.5, 0.35) },
  { name: 'Die-Cast', sub: 'Painted metal toy robot · real reflections · bold colours · thin ink', pr: [1.6, 1.42, 1.38, 1.28], leg: 0.76, w: 1.08,
    mat: p => pilotMatR(p), ink: () => lookInk(0.018, '#0c0818'), col: c => hslMod(c, 1.15) },  // ---- Designer Toy family: one collector-figure build, five editions ----
  { name: 'Lacquer', sub: 'The original · high-gloss lacquer · deep rich colours · fine ink', pr: [1.6, 1.4, 1.36, 1.25], leg: 0.8, w: 1.04,
    mat: p => lookMat('lacq', p, { grad: [80, 150, 220, 255], rim: 'smoothstep(0.58, 0.64, fr) * 0.8', spec: 'smoothstep(0.965, 0.975, sd) * 1.3 + smoothstep(0.6, 1.0, sd) * 0.18' }), ink: () => lookInk(0.016, '#07040f'), col: c => hslMod(c, 1.25, 1, 0.42, 0.35) },
  { name: 'Pearl Edition', sub: 'Pearl-white shells · colour on the suit and trim · rainbow sheen', pr: [1.6, 1.4, 1.36, 1.25], leg: 0.8, w: 1.04,
    mat: p => lookMat('pearl', p, { grad: [120, 185, 235, 255], rim: 'smoothstep(0.35, 0.8, fr) * 0.75', rimC: 'vec3(0.75 + 0.25 * sin(fr * 11.0), 0.75 + 0.25 * sin(fr * 11.0 + 2.1), 0.75 + 0.25 * sin(fr * 11.0 + 4.2))', spec: 'smoothstep(0.96, 0.972, sd) * 1.1 + smoothstep(0.55, 1.0, sd) * 0.15' }),
    ink: p => lookInk(0.016, mixHex(p.c1, '#100820', 0.75)), col: (c, p, r) => r === 'a' ? mixHex(p.c1, '#f6f2ff', 0.82) : r === 't' ? hslMod(p.c1, 1.2, 1, 0.5, 0.3) : hslMod(c, 1.2, 1, 0.42, 0.3) },
  { name: 'Duotone', sub: 'Bold two-colour livery · pilot colour on cream · black details', pr: [1.6, 1.4, 1.36, 1.25], leg: 0.8, w: 1.04,
    mat: p => lookMat('duo', p, { grad: [80, 150, 220, 255], rim: 'smoothstep(0.58, 0.64, fr) * 0.8', spec: 'smoothstep(0.965, 0.975, sd) * 1.3 + smoothstep(0.6, 1.0, sd) * 0.18' }), ink: () => lookInk(0.018, '#07040f'),
    col: (c, p, r) => r === 'a' ? hslMod(p.c1, 1.25, 1, 0.5, 0.3) : r === 'b' ? '#efe6d6' : r === 'k' ? '#17141c' : r === 't' ? '#efe6d6' : r === 'w' ? '#3a3640' : hslMod(c, 1.2) },
  { name: 'Gold Edition', sub: 'Limited run · deep midnight paint · polished gold trim', pr: [1.6, 1.4, 1.36, 1.25], leg: 0.8, w: 1.04,
    mat: p => lookMat('gold', p, { grad: [70, 140, 215, 255], rim: 'smoothstep(0.58, 0.64, fr) * 0.6', rimC: 'vec3(1.0, 0.78, 0.4)', spec: 'smoothstep(0.96, 0.972, sd) * 1.4 + smoothstep(0.6, 1.0, sd) * 0.2' }), ink: () => lookInk(0.016, '#07040f'),
    col: (c, p, r) => r === 't' || r === 'w' ? '#f0c25a' : r === 'a' ? mixHex(hslMod(p.c1, 1.1), '#0e1024', 0.55) : r === 'b' ? '#181a2a' : hslMod(mixHex(c, '#0e1024', 0.4), 1.1) },
  { name: 'Glow Edition', sub: 'Glow-in-the-dark vinyl · pale luminous shells · soft inner light', pr: [1.6, 1.4, 1.36, 1.25], leg: 0.8, w: 1.04,
    mat: p => lookMat('glow', p, { grad: [120, 175, 225, 255], rim: 'smoothstep(0.4, 0.9, fr) * 0.9', spec: 'smoothstep(0.965, 0.975, sd) * 0.9', glow: '0.28' }), ink: p => lookInk(0.016, mixHex(p.c1, '#0a1a20', 0.8)),
    col: (c, p, r) => r === 'a' || r === 't' ? mixHex(hslMod(p.c1, 1.2), '#eafff4', 0.45) : hslMod(mixHex(c, '#1a2a30', 0.35), 1.1) },
];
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
