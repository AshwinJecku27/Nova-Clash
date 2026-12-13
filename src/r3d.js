// ===================== 3D ENGINE (three.js) =====================
// The match is simulated on a flat 2D plane (world px, T px per tile). This renders it as a real
// 3D scene: 1 unit = 1 tile, X = east, Z = south, Y = up. Pilots, the Titan, walls, foliage and the
// floating arena are lit meshes with shadows and bloom; particles and shots are instanced billboards;
// flat telegraphs (aim, zones, warning circles) are painted into a ground decal layer.
const R3 = { ok: false, q: 2, ents: new Map(), world: null, fpsT: 0, fpsN: 0, slow: 0 };
const TH3 = window.THREE;
const LIN = {}; // hex -> linear rgb
const MIXC = [0, 0, 0];
function lin(hex) { let c = LIN[hex]; if (!c) { const k = new TH3.Color(hex || '#ffffff'); c = LIN[hex] = [k.r, k.g, k.b]; } return c; }

// ---------- shared geometry / materials ----------
const GEO = {};
function geo() {
  if (GEO.box) return GEO;
  Object.assign(GEO, {
    box: new TH3.RoundedBoxGeometry(1, 1, 1, 3, 0.16), cube: new TH3.BoxGeometry(1, 1, 1), sph: new TH3.SphereGeometry(1, 22, 16), hemi: new TH3.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    cyl: new TH3.CylinderGeometry(1, 1, 1, 18), cylX: new TH3.CylinderGeometry(1, 1, 1, 16).rotateZ(Math.PI / 2), cone: new TH3.ConeGeometry(1, 1, 16), cap: new TH3.CapsuleGeometry(1, 1, 6, 14),
    tor: new TH3.TorusGeometry(1, 0.1, 10, 40), torT: new TH3.TorusGeometry(1, 0.05, 8, 48), oct: new TH3.OctahedronGeometry(1, 0), ico: new TH3.IcosahedronGeometry(1, 1), dod: new TH3.DodecahedronGeometry(1, 0),
    hex: new TH3.CylinderGeometry(1, 1, 1, 6, 1, true), beam: new TH3.CylinderGeometry(1, 1, 1, 12, 1, true), ring: new TH3.RingGeometry(0.4, 0.5, 48).rotateX(-Math.PI / 2),
    arc: new TH3.RingGeometry(0.52, 0.6, 16, 1, 0, 1.25).rotateX(-Math.PI / 2), disc: new TH3.CircleGeometry(1, 40).rotateX(-Math.PI / 2), plane: new TH3.PlaneGeometry(1, 1),
  });
  return GEO;
}
function mStd(c, o) { return new TH3.MeshStandardMaterial(Object.assign({ color: new TH3.Color(c), metalness: 0.5, roughness: 0.36 }, o || {})); }
function mNeon(c, k) { return new TH3.MeshStandardMaterial({ color: new TH3.Color(c), emissive: new TH3.Color(c), emissiveIntensity: (k || 2.2) * 0.72, metalness: 0, roughness: 0.5 }); }
function mAdd(c, o) { return new TH3.MeshBasicMaterial(Object.assign({ color: new TH3.Color(c), transparent: true, blending: TH3.AdditiveBlending, depthWrite: false, toneMapped: false }, o || {})); }
function part(parent, g, m, sx, sy, sz, x, y, z, shadow = true) {
  const o = new TH3.Mesh(g, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = shadow; parent.add(o); return o;
}

// ---------- pilots ----------
// Chibi sci-fi toys: big heads with LED eyes that blink and squint, chunky boots, and arms that
// really hold the weapon. Facing +X, right hand on +Z, feet at y = 0, about 1.2 tiles tall.
// Static parts are baked per limb into ONE vertex-coloured mesh (one draw call) that uses a shared
// rim-lit shader, plus an inverted-hull ink outline for that crisp cartoon silhouette.
const BODY = {
  mech: { leg: 0.24, ty: 0.42, tw: [0.38, 0.32, 0.46], hb: 0.6, sh: 0.5 },
  slim: { leg: 0.28, ty: 0.46, tw: [0.3, 0.3, 0.36], hb: 0.62, sh: 0.53 },
  heavy: { leg: 0.22, ty: 0.42, tw: [0.5, 0.4, 0.62], hb: 0.64, sh: 0.54 },
  beast: { leg: 0.22, ty: 0.38, tw: [0.6, 0.28, 0.42], hb: 0.46, sh: 0.44, hx: 0.26 },
  orb: { hover: 1, ty: 0.46, tw: [0.24], hb: 0.66, sh: 0.48 },
  crystal: { hover: 1, ty: 0.5, tw: [0.26], hb: 0.76, sh: 0.5 },
  drone: { hover: 1, ty: 0.44, tw: [0.3], hb: 0.58, sh: 0.46 },
};
const TWO_HAND = { rifle: 1, launcher: 1, cannon: 1 };
const BGU = TH3.BufferGeometryUtils;
// pilots get their own punchier ramp: deeper shade band, so they pop off the floor
let TOONP = null;
function toonGradP() { if (TOONP) return TOONP; const d = new Uint8Array([86, 86, 96, 255, 160, 160, 168, 255, 232, 232, 236, 255, 255, 255, 255, 255]); TOONP = new TH3.DataTexture(d, 4, 1, TH3.RGBAFormat); TOONP.minFilter = TOONP.magFilter = TH3.NearestFilter; TOONP.generateMipmaps = false; TOONP.needsUpdate = true; return TOONP; }
function pilotMat(rim, pal) {
  const m = new TH3.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradP() });
  m.userData.uRim = { value: new TH3.Color(rim).multiplyScalar(0.95) }; m.userData.uPulse = { value: 0 }; m.userData.uTeam = { value: new TH3.Color('#7dffef') }; m.userData.uStat = { value: new TH3.Vector4(1, 1, 1, 0) };
  m.onBeforeCompile = s => {
    s.uniforms.uRim = m.userData.uRim; s.uniforms.uPulse = m.userData.uPulse; s.uniforms.uTeam = m.userData.uTeam; s.uniforms.uStat = m.userData.uStat;
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aE;\nvarying float vE;\nvoid main() {\n\tvE = aE;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uRim, uTeam; uniform float uPulse; uniform vec4 uStat;\nvarying float vE;\nvoid main() {')
      .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, uStat.rgb * (0.55 + 0.45 * dot(diffuseColor.rgb, vec3(0.33))), uStat.w);')
      // glow parts pulse when firing; a hard cel rim band in the pilot's accent, blended with their team colour so sides read at a glance
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\t{ float fr = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0); totalEmissiveRadiance += uStat.rgb * uStat.w * 0.35 + vColor.rgb * vE * (1.0 + uPulse) + mix(uRim, uTeam, 0.45) * (smoothstep(0.6, 0.67, fr) * 0.7 + fr * fr * fr * 0.35); }')
      // a crisp toon specular pip from the sun, and a soft violet bounce so shade is never dead grey
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n\t{ vec3 hv = normalize(directionalLights[0].direction + normalize(vViewPosition)); float spc = smoothstep(0.955, 0.972, dot(normal, hv)); reflectedLight.directDiffuse += directionalLights[0].color * spc * 0.42 * (1.0 - vE * 0.3); }\n#endif\n\treflectedLight.indirectDiffuse += vec3(0.06, 0.025, 0.12) * diffuseColor.rgb;');
  };
  m.customProgramCacheKey = () => 'pilot4';
  if (pal.holo) { m.transparent = true; m.opacity = 0.74; m.emissive = new TH3.Color(pal.c1); m.emissiveIntensity = 0.4; }
  return m;
}
function inkMat() {
  const m = new TH3.MeshBasicMaterial({ color: 0x0a0520, side: TH3.BackSide });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aK;\nvoid main() {').replace('#include <begin_vertex>', 'vec3 transformed = position + normal * (0.022 * aK);'); };
  m.customProgramCacheKey = () => 'ink3';
  return m;
}
// a material the baker understands: real (for animated parts) and tagged with colour + glow
function vm(c, e, o) { const m = e ? mNeon(c, e / 0.72) : mToon(c); m.userData.vc = 1; m.userData.ve = e || 0; return m; }
// merge every static mesh directly under `grp` into one coloured mesh + outline
// merged pilot geometry is identical for every copy of the same pilot + palette, so it's built once and shared
// (respawns, decoys, swarm/raid minions used to re-merge ~2k vertices per part mid-match: 70-200 ms hitches)
const BAKE = new Map();
function bake(P, grp) {
  const list = [];
  for (const o of grp.children) if (o.isMesh && !o.children.length && o.material.userData.vc && !P.skip.has(o)) list.push(o);
  if (list.length < 1) return;
  const ck = P.bk ? P.bk + '#' + (P.bi++) : null, hit = ck && BAKE.get(ck);
  if (hit) {
    BAKE.delete(ck); BAKE.set(ck, hit);
    for (const o of list) grp.remove(o);
    const mesh = new TH3.Mesh(hit, P.mat); mesh.castShadow = true; grp.add(mesh);
    if (!P.noInk) { const ink = new TH3.Mesh(hit, P.ink); ink.userData.ink = 1; grp.add(ink); }
    P.baked.push(mesh); return;
  }
  const geos = []; let ws = 1; for (let q = grp; q && q !== P.root; q = q.parent) ws *= q.scale.x; const kk = 1 / ws; // even ink width on scaled limbs
  for (const o of list) {
    o.updateMatrix(); let g = o.geometry.index ? o.geometry.clone() : BGU.mergeVertices(o.geometry.clone());
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(o.matrix);
    const n = g.attributes.position.count, col = new Float32Array(n * 3), em = new Float32Array(n), ik = new Float32Array(n), am = new Float32Array(n), ar = new Float32Array(n), c = o.material.color, e = o.material.userData.ve, mt = o.material.metalness ?? 0.5, ro = o.material.roughness ?? 0.5;
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; em[i] = e; ik[i] = kk; am[i] = mt; ar[i] = ro; }
    g.setAttribute('color', new TH3.BufferAttribute(col, 3)); g.setAttribute('aE', new TH3.BufferAttribute(em, 1)); g.setAttribute('aK', new TH3.BufferAttribute(ik, 1)); g.setAttribute('aM', new TH3.BufferAttribute(am, 1)); g.setAttribute('aR', new TH3.BufferAttribute(ar, 1));
    geos.push(g); grp.remove(o);
  }
  let mg = BGU.mergeGeometries(geos); for (const g of geos) g.dispose();
  if (P.facet) { const ng = mg.toNonIndexed(); mg.dispose(); mg = ng; const c = mg.attributes.color.array, e = mg.attributes.aE.array; // paper-craft: every face a slightly different shade
    for (let t = 0; t < c.length / 9; t++) { if (e[t * 3]) continue; const k = 1 - P.facet + hash3(t, t * 0.37, 3.1) * P.facet * 2; for (let v = 0; v < 9; v++) c[t * 9 + v] *= k; } }
  if (ck) { BAKE.set(ck, mg); if (BAKE.size > 900) { const k0 = BAKE.keys().next().value; BAKE.get(k0).dispose(); BAKE.delete(k0); } }
  const mesh = new TH3.Mesh(mg, P.mat); mesh.castShadow = true; mesh.userData.own = ck ? 0 : 1; grp.add(mesh);
  if (!P.noInk) { const ink = new TH3.Mesh(mg, P.ink); ink.userData.ink = 1; grp.add(ink); }
  P.baked.push(mesh);
}
function limbGroup(parent, x, y, z) { const g = new TH3.Group(); g.position.set(x, y, z); parent.add(g); return g; }
function pgeo() { const G = geo(); return GEO.pil || (GEO.pil = Object.assign({}, G, { box: new TH3.RoundedBoxGeometry(1, 1, 1, 2, 0.16), sph: new TH3.SphereGeometry(1, 16, 12), cyl: new TH3.CylinderGeometry(1, 1, 1, 12), cylX: new TH3.CylinderGeometry(1, 1, 1, 12).rotateZ(Math.PI / 2), cap: new TH3.CapsuleGeometry(1, 1, 4, 12), tor: new TH3.TorusGeometry(1, 0.1, 8, 28) })); }
function buildPilotToon(d, pal) {
  const G3 = pgeo(), c1 = pal.c1, c2 = pal.c2, c3 = pal.c3 || mixHex(c1, '#05010f', 0.72);
  const M = { a: vm(c1, 0, { metalness: 0.3, roughness: 0.34 }), b: vm(c3, 0, { metalness: 0.6, roughness: 0.4 }), n: vm(c2, 1.75), w: vm('#f2f4ff', 0, { metalness: 0.2, roughness: 0.3 }), k: vm('#140f2a', 0, { metalness: 0.5, roughness: 0.25 }), e: vm(mixHex(c2, '#ffffff', 0.38), 2.1),
    gl: new TH3.MeshStandardMaterial({ color: new TH3.Color(c2), emissive: new TH3.Color(c2), emissiveIntensity: 0.3, transparent: true, opacity: 0.34, roughness: 0.05, metalness: 0.2, depthWrite: false }) };
  if (pal.holo) for (const k of ['a', 'b', 'w', 'k']) { M[k].transparent = true; M[k].opacity = 0.72; M[k].emissive = new TH3.Color(c1); M[k].emissiveIntensity = 0.45; }
  const root = new TH3.Group(), rig = new TH3.Group(); root.add(rig);
  const B = BODY[d.body] || BODY.mech, P = { bk: d.id + '|' + c1 + c2 + c3 + (pal.holo ? 'h' : ''), bi: 0, root, rig, M, legs: [], spin: [], wave: [], orbit: [], jets: [], hover: !!B.hover, B, skip: new Set(), baked: [], mat: pilotMat(mixHex(c2, '#ffffff', 0.25), pal), ink: inkMat() };
  M.o = P.ink; M.p = P.mat;
  const [tw, th, td] = B.tw, half = (td || tw) / 2;
  // legs: stubby with big boots / hover base
  if (!B.hover) {
    const lz = d.body === 'heavy' ? 0.16 : d.body === 'beast' ? 0.14 : 0.11, pairs = d.body === 'beast' ? [[0.18, lz], [0.18, -lz], [-0.18, lz], [-0.18, -lz]] : [[0, lz], [0, -lz]];
    const w = d.body === 'heavy' ? 0.13 : 0.1;
    for (const [lx, z] of pairs) {
      const hip = limbGroup(rig, lx, B.leg, z); hip.userData.y0 = B.leg;
      part(hip, G3.cyl, M.b, w * 0.55, B.leg * 0.8, w * 0.55, 0, -B.leg * 0.45, 0);
      part(hip, G3.box, M.a, w * 1.9, 0.12, w * 1.5, 0.035, -B.leg + 0.06, 0);
      part(hip, G3.box, M.n, w * 1.95, 0.03, w * 1.55, 0.035, -B.leg + 0.012, 0);
      part(hip, G3.box, M.w, w * 0.9, 0.05, w * 1.2, 0.09, -B.leg + 0.11, 0);
      P.legs.push(hip);
    }
    part(rig, G3.box, M.b, tw * 0.8, 0.08, (td || tw) * 0.8, 0, B.leg + 0.02, 0);
  } else {
    const ring = part(rig, G3.torT, M.n, 0.24, 0.24, 0.24, 0, 0.16, 0, false); ring.rotation.x = Math.PI / 2; P.spin.push([ring, 'z', 2.2]); P.skip.add(ring);
    P.jets.push(part(rig, G3.cone, mAdd(c2, { opacity: 0.3 }), 0.1, 0.26, 0.1, 0, 0.05, 0, false)); P.jets[0].rotation.x = Math.PI;
  }
  // torso
  const tor = limbGroup(rig, 0, B.ty, 0); P.tor = tor;
  switch (d.body) {
    case 'orb': part(tor, G3.sph, M.a, tw, tw, tw, 0, 0, 0); part(tor, G3.tor, M.n, tw * 1.02, tw * 1.02, tw * 1.02, 0, 0, 0).rotation.x = Math.PI / 2; part(tor, G3.sph, M.w, tw * 0.45, tw * 0.45, tw * 0.45, tw * 0.62, -0.02, 0); break;
    case 'crystal': { const c = part(tor, G3.oct, M.a, tw, tw * 1.35, tw, 0, 0, 0); part(tor, G3.oct, M.n, tw * 0.45, tw * 0.62, tw * 0.45, 0, 0, 0); P.spin.push([c, 'y', 0.8]); P.skip.add(c); break; }
    case 'drone': part(tor, G3.cyl, M.a, tw, 0.14, tw, 0, 0, 0); part(tor, G3.torT, M.n, tw, tw, tw, 0, 0, 0).rotation.x = Math.PI / 2; part(tor, G3.hemi, M.b, tw * 0.6, tw * 0.45, tw * 0.6, 0, 0.06, 0);
      for (const s of [-1, 1]) { part(tor, G3.cyl, M.b, 0.08, 0.1, 0.08, 0, 0, s * (tw + 0.06)); const rot = part(tor, G3.torT, M.n, 0.11, 0.11, 0.11, 0, 0.07, s * (tw + 0.06), false); rot.rotation.x = Math.PI / 2; P.spin.push([rot, 'z', 9]); P.skip.add(rot); } break;
    case 'beast': part(tor, G3.sph, M.a, tw / 2, th / 2, td / 2, 0, 0, 0); part(tor, G3.box, M.b, tw * 0.55, 0.07, td * 0.6, -0.04, th * 0.42, 0); for (let i = 0; i < 3; i++) part(tor, G3.cone, M.n, 0.035, 0.12, 0.035, -0.18 + i * 0.12, th / 2 + 0.05, 0); break;
    case 'slim': part(tor, G3.cap, M.a, tw / 2, th * 0.3, td / 2, 0, 0, 0); part(tor, G3.box, M.b, tw * 0.7, 0.06, td * 1.04, 0, -th * 0.28, 0); part(tor, G3.box, M.n, 0.03, 0.12, 0.07, tw / 2 + 0.005, 0.04, 0); break;
    default: part(tor, G3.box, M.a, tw, th, td, 0, 0, 0); part(tor, G3.box, M.b, tw * 1.04, th * 0.3, td * 1.04, 0, -th * 0.36, 0); part(tor, G3.box, M.w, 0.04, th * 0.42, td * 0.46, tw / 2, 0.04, 0); part(tor, G3.sph, M.n, 0.05, 0.05, 0.05, tw / 2 + 0.03, 0.05, 0);
      if (d.body === 'heavy') for (const s of [-1, 1]) part(tor, G3.sph, M.a, 0.15, 0.12, 0.15, 0, th * 0.42, s * (td / 2 + 0.04));
  }
  // head: big and expressive
  const hd = limbGroup(rig, B.hx || 0, B.hb, 0); P.head = hd; P.hy0 = B.hb;
  const hs = (d.body === 'heavy' ? 1.06 : d.body === 'orb' || d.body === 'drone' ? 0.95 : 1) * 1.5; hd.scale.setScalar(hs);
  let fx = 0.165, fy = 0.17, sp = 0.07, mono = false;
  switch (d.head) {
    case 'mono': part(hd, G3.sph, M.a, 0.18, 0.17, 0.18, 0, 0.16, 0); part(hd, G3.tor, M.b, 0.095, 0.095, 0.095, 0.155, 0.17, 0).rotation.y = Math.PI / 2; part(hd, G3.sph, M.k, 0.075, 0.075, 0.03, 0.155, 0.17, 0); fx = 0.172; mono = true; break;
    case 'twin': part(hd, G3.box, M.a, 0.3, 0.28, 0.32, 0, 0.16, 0); part(hd, G3.box, M.k, 0.04, 0.15, 0.27, 0.14, 0.17, 0); part(hd, G3.box, M.b, 0.04, 0.03, 0.2, 0.15, 0.07, 0); fx = 0.162; for (const s of [-1, 1]) part(hd, G3.cyl, M.b, 0.03, 0.12, 0.03, 0, 0.33, s * 0.1); break;
    case 'dome': part(hd, G3.cyl, M.b, 0.17, 0.07, 0.17, 0, 0.04, 0); part(hd, G3.sph, M.w, 0.11, 0.11, 0.11, 0.02, 0.15, 0); { const gl = part(hd, G3.hemi, M.gl, 0.19, 0.22, 0.19, 0, 0.07, 0, false); P.skip.add(gl); } fx = 0.12; fy = 0.16; sp = 0.045; break;
    case 'hood': part(hd, G3.sph, M.b, 0.19, 0.2, 0.19, -0.02, 0.17, 0); part(hd, G3.cone, M.b, 0.11, 0.2, 0.11, -0.09, 0.37, 0).rotation.z = 0.6; part(hd, G3.sph, M.k, 0.14, 0.13, 0.14, 0.07, 0.15, 0); part(hd, G3.tor, M.n, 0.16, 0.16, 0.16, 0.06, 0.16, 0).rotation.y = Math.PI / 2; fx = 0.19; fy = 0.16; sp = 0.06; break;
    case 'horns': part(hd, G3.box, M.a, 0.3, 0.27, 0.32, 0, 0.15, 0); part(hd, G3.box, M.k, 0.04, 0.13, 0.27, 0.14, 0.16, 0); for (const s of [-1, 1]) { const h = part(hd, G3.cone, M.w, 0.05, 0.24, 0.05, -0.02, 0.34, s * 0.14); h.rotation.x = -s * 0.55; } fx = 0.162; fy = 0.16; break;
    case 'crown': part(hd, G3.sph, M.a, 0.18, 0.17, 0.18, 0, 0.16, 0); part(hd, G3.sph, M.k, 0.1, 0.09, 0.15, 0.1, 0.16, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; part(hd, G3.cone, M.n, 0.035, 0.12, 0.035, Math.cos(a) * 0.12, 0.36, Math.sin(a) * 0.12); } part(hd, G3.cyl, M.w, 0.15, 0.04, 0.15, 0, 0.3, 0); fx = 0.19; sp = 0.06; break;
    default: part(hd, G3.box, M.a, 0.32, 0.3, 0.34, 0, 0.16, 0); part(hd, G3.box, M.k, 0.04, 0.15, 0.29, 0.15, 0.18, 0); part(hd, G3.box, M.b, 0.34, 0.06, 0.36, 0, 0.03, 0); part(hd, G3.box, M.n, 0.2, 0.025, 0.36, -0.04, 0.315, 0); fx = 0.172; fy = 0.18;
  }
  // LED eyes (their own little group so they can blink and squint)
  const eyes = limbGroup(hd, fx, fy, 0); P.eyes = eyes;
  if (mono) { part(eyes, G3.sph, M.e, 0.03, 0.05, 0.05, 0, 0, 0); part(eyes, G3.sph, M.w, 0.012, 0.016, 0.016, 0.022, 0.018, 0.016); }
  else for (const s of [-1, 1]) { part(eyes, G3.sph, M.e, 0.022, 0.048, 0.03, 0, 0, s * sp); part(eyes, G3.sph, M.w, 0.01, 0.013, 0.012, 0.016, 0.02, s * sp + 0.01); }
  // accessory
  const sy = B.ty + (th || tw) * 0.25, bx = -(tw / 2 + 0.03);
  switch (d.acc) {
    case 'antenna': part(hd, G3.cyl, M.b, 0.012, 0.26, 0.012, -0.05, 0.42, 0.08); part(hd, G3.sph, M.n, 0.045, 0.045, 0.045, -0.05, 0.56, 0.08); break;
    case 'jets': for (const s of [-1, 1]) { part(rig, G3.cyl, M.b, 0.06, 0.26, 0.06, bx - 0.04, sy, s * 0.1); part(rig, G3.cyl, M.n, 0.05, 0.03, 0.05, bx - 0.04, sy - 0.14, s * 0.1); const f = part(rig, G3.cone, mAdd(c2, { opacity: 0.7 }), 0.05, 0.22, 0.05, bx - 0.04, sy - 0.26, s * 0.1, false); f.rotation.x = Math.PI; P.jets.push(f); } break;
    case 'fins': for (const s of [-1, 1]) { const f = part(rig, G3.box, M.a, 0.24, 0.28, 0.03, bx - 0.06, sy + 0.04, s * 0.12); f.rotation.x = s * 0.5; f.rotation.z = 0.3; } break;
    case 'halo': { const h = part(hd, G3.tor, M.n, 0.2, 0.2, 0.2, 0, 0.5, 0, false); h.rotation.x = Math.PI / 2; P.spin.push([h, 'z', 1.4]); P.wave.push([h, 'y', 0.5, 0.03, 2]); P.skip.add(h); break; }
    case 'scarf': { part(rig, G3.tor, M.n, 0.2, 0.2, 0.3, 0, B.hb - 0.02, 0).rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const r = part(rig, G3.box, M.a, 0.28, 0.06, 0.08, bx - 0.12, B.hb - 0.06, s * 0.06); P.wave.push([r, 'rz', 0.2 * s, 0.25, 6]); P.skip.add(r); } break; }
    case 'shards': for (let i = 0; i < 3; i++) { const o = part(rig, G3.oct, M.n, 0.06, 0.09, 0.06, 0, sy, 0, false); P.orbit.push([o, i / 3 * TAU, 0.44, sy]); P.skip.add(o); } break;
    case 'wings': for (const s of [-1, 1]) { const w = limbGroup(rig, bx - 0.05, sy + 0.16, s * 0.18); w.rotation.x = s * 0.75; part(w, G3.box, M.a, 0.08, 0.46, 0.05, 0, 0, 0); part(w, G3.box, M.n, 0.1, 0.4, 0.025, 0.02, 0, 0); P.wave.push([w, 'rx', s * 0.75, 0.12, 4]); } break;
    case 'tail': { const x = bx - 0.02, y = B.ty - 0.05; for (let i = 0; i < 4; i++) { const r = 0.065 - i * 0.011; const s = part(rig, G3.sph, i === 3 ? M.n : M.a, r, r, r, x - i * 0.1, y - i * 0.035, 0); P.wave.push([s, 'z', 0, 0.04 * (i + 1), 5]); P.skip.add(s); } break; }
    case 'cape': { const c = limbGroup(rig, bx - 0.02, B.hb - 0.04, 0); part(c, G3.box, M.a, 0.025, 0.46, 0.4, -0.02, -0.22, 0); part(c, G3.box, M.n, 0.03, 0.04, 0.4, -0.02, -0.44, 0); P.wave.push([c, 'rz', -0.15, 0.12, 3]); break; }
    default: break;
  }
  // armour kit: pauldrons with a neon trim, and a glowing power pack on any back that's free
  if (!B.hover) {
    const ps = d.body === 'heavy' ? 1.3 : d.body === 'slim' ? 0.85 : 1, pz = half + 0.06;
    if (d.body !== 'beast') for (const s of [-1, 1]) { const pd = part(rig, G3.box, M.a, 0.17 * ps, 0.07 * ps, 0.15 * ps, 0, B.sh + 0.075 * ps, s * pz); pd.rotation.x = s * 0.32; const tr = part(rig, G3.box, M.n, 0.175 * ps, 0.018, 0.04, 0, B.sh + 0.05 * ps, s * (pz + 0.06 * ps)); tr.rotation.x = s * 0.32; }
    if (!['jets', 'wings', 'cape', 'fins', 'tail'].includes(d.acc)) { const pk = d.body === 'beast' ? B.ty + 0.12 : B.ty + 0.03, ph = d.body === 'heavy' ? 0.26 : 0.2, pw = (td || tw) * 0.62;
      part(rig, G3.box, M.b, 0.12, ph, pw, bx - 0.035, pk, 0); part(rig, G3.box, M.a, 0.05, ph * 1.08, pw * 1.06, bx - 0.1, pk, 0);
      for (const yy of [-0.05, 0.03]) part(rig, G3.box, M.n, 0.02, 0.025, pw * 0.7, bx - 0.13, pk + yy * ph * 4, 0);
      part(rig, G3.cyl, M.b, 0.015, 0.14, 0.015, bx - 0.06, pk + ph / 2 + 0.06, -pw * 0.3); part(rig, G3.sph, M.n, 0.025, 0.025, 0.025, bx - 0.06, pk + ph / 2 + 0.14, -pw * 0.3); }
  }
  // rare pilots carry an aura: a slow ground halo, and for the very rarest, orbiting motes
  if ((d.rar | 0) >= 4) { const h = part(root, G3.torT, mAdd(c2, { opacity: 0.55 }), 0.48, 0.48, 0.48, 0, 0.04, 0, false); h.rotation.x = Math.PI / 2; P.spin.push([h, 'z', 0.9]); P.skip.add(h);
    if (d.rar >= 5) for (let i = 0; i < 3; i++) { const o = part(rig, G3.oct, M.e, 0.035, 0.05, 0.035, 0, 0.3, 0, false); P.orbit.push([o, i / 3 * TAU, 0.52, 0.25 + i * 0.12]); P.skip.add(o); } }
  // per-pilot design (kit.js): chest emblem, extra prop, eye style, head proportions and an element glow.
  // Everything but the element glow is built from the skin palette, so skins re-tint it automatically.
  if (typeof kitOf === 'function') { const K = kitOf(d), D = K.ds, EE = (typeof EL !== 'undefined' && EL[K.el]) || { c: '#ffffff' }, gm = vm(EE.c, 2.3);
    hd.scale.multiplyScalar(D.hs);
    // eyes: wide, slit, round, bar or tall
    const es = { wide: [1, 0.8, 1.35], slit: [1, 0.45, 1.25], round: [1, 1.05, 1.05], bar: [1, 0.5, 1.9], tall: [1, 1.4, 0.85] }[D.eyes]; if (es) { eyes.scale.set(es[0], es[1], es[2]); P.es = es; }
    // chest emblem on bodies with a flat-ish front; hover bodies wear it on a floating badge instead
    const hov = !!B.hover, th2 = th || tw, fx0 = hov ? 0 : d.body === 'slim' ? tw / 2 + 0.01 : d.body === 'beast' ? tw / 2 - 0.01 : tw / 2 + 0.012;
    const em = hov ? limbGroup(rig, -(tw + 0.12), B.ty + 0.1, 0) : limbGroup(tor, fx0, th2 * 0.12, 0); if (hov) P.wave.push([em, 'y', B.ty + 0.1, 0.025, 2.4]);
    const eh = d.body === 'heavy' ? 1.25 : d.body === 'slim' ? 0.85 : 1; em.scale.setScalar(eh);
    part(em, G3.box, M.k, 0.02, 0.15, 0.15, 0, 0, 0);
    const bar = (y, z, h, w, r) => { const b = part(em, G3.box, M.n, 0.022, h, w, 0.012, y, z); b.rotation.x = r || 0; return b; };
    switch (D.decal) {
      case 'chev': bar(0.01, -0.03, 0.025, 0.08, 0.7); bar(0.01, 0.03, 0.025, 0.08, -0.7); bar(-0.035, -0.03, 0.02, 0.07, 0.7); bar(-0.035, 0.03, 0.02, 0.07, -0.7); break;
      case 'stripe': for (const y of [-0.04, 0, 0.04]) bar(y, 0, 0.018, 0.11); break;
      case 'ring': { const r = part(em, G3.tor, M.n, 0.05, 0.05, 0.05, 0.012, 0, 0); r.rotation.y = Math.PI / 2; part(em, G3.sph, gm, 0.018, 0.018, 0.018, 0.014, 0, 0); break; }
      case 'bolt': bar(0.035, -0.012, 0.05, 0.022, 0.5); bar(0, 0.004, 0.02, 0.06); bar(-0.035, 0.016, 0.05, 0.022, 0.5); break;
      case 'dots': for (const z of [-0.04, 0, 0.04]) part(em, G3.sph, M.n, 0.016, 0.016, 0.016, 0.014, 0, z); break;
      case 'cross': bar(0, 0, 0.1, 0.024); bar(0, 0, 0.024, 0.1); break;
      case 'star': bar(0, 0, 0.11, 0.02, 0.785); bar(0, 0, 0.11, 0.02, -0.785); bar(0, 0, 0.09, 0.02); bar(0, 0, 0.02, 0.09); break;
      case 'wing': bar(0.01, -0.035, 0.022, 0.07, -0.4); bar(0.01, 0.035, 0.022, 0.07, 0.4); part(em, G3.sph, M.n, 0.018, 0.018, 0.018, 0.014, -0.01, 0); break;
    }
    // extra prop
    switch (D.prop) {
      case 'crest': part(hd, G3.box, M.n, 0.2, 0.06, 0.02, -0.02, 0.35, 0); part(hd, G3.box, M.a, 0.16, 0.035, 0.026, -0.03, 0.39, 0); break;
      case 'ears': for (const s of [-1, 1]) { const c = part(hd, G3.cone, M.a, 0.045, 0.13, 0.045, -0.02, 0.33, s * 0.12); c.rotation.x = -s * 0.35; part(hd, G3.cone, M.n, 0.022, 0.07, 0.022, -0.01, 0.33, s * 0.12).rotation.x = -s * 0.35; } break;
      case 'pods': for (const s of [-1, 1]) { part(rig, G3.cyl, M.b, 0.05, 0.12, 0.05, -0.04, B.sh + 0.14, s * (half + 0.08)); part(rig, G3.sph, M.n, 0.03, 0.03, 0.03, -0.04, B.sh + 0.21, s * (half + 0.08)); } break;
      case 'spikes': for (let i = 0; i < 3; i++) { const c = part(hd, G3.cone, M.w, 0.03, 0.12, 0.03, -0.12 - i * 0.03, 0.3 - i * 0.05, 0); c.rotation.z = 0.9 + i * 0.15; } break;
      case 'dish': { const dg = limbGroup(rig, -0.02, B.sh + 0.16, -(half + 0.04)); part(dg, G3.cyl, M.b, 0.012, 0.1, 0.012, 0, -0.03, 0); const h = part(dg, G3.hemi, M.a, 0.09, 0.03, 0.09, 0, 0.03, 0, false); h.rotation.z = 0.6; part(dg, G3.sph, M.n, 0.015, 0.015, 0.015, 0.02, 0.06, 0, false); P.spin.push([dg, 'y', 0.9]); break; }
      case 'horn': { const c = part(hd, G3.cone, M.w, 0.04, 0.16, 0.04, 0.08, 0.34, 0); c.rotation.z = -0.7; break; }
      case 'plume': { const pl = limbGroup(hd, -0.08, 0.34, 0); part(pl, G3.sph, M.n, 0.12, 0.035, 0.03, -0.06, 0.03, 0, false); P.wave.push([pl, 'rz', 0.4, 0.15, 3]); break; }
      case 'gear': { const g2 = part(rig, G3.tor, M.n, 0.15, 0.15, 0.15, -(tw / 2 + 0.16), B.ty + 0.12, 0, false); g2.rotation.y = Math.PI / 2; P.spin.push([g2, 'z', 1.2]); P.skip.add(g2); break; }
      case 'fin': { const f = part(rig, G3.box, M.a, 0.18, 0.2, 0.025, -(tw / 2 + 0.04), B.ty + 0.18, 0); f.rotation.z = 0.5; part(rig, G3.box, M.n, 0.16, 0.025, 0.03, -(tw / 2 + 0.05), B.ty + 0.25, 0).rotation.z = 0.5; break; }
    }
    // element glow, in the element's own colour (pulses with the pilot via the shared neon material)
    switch (D.glow) {
      case 'core': if (!hov) part(tor, G3.sph, gm, 0.035, 0.035, 0.035, fx0 + 0.02, -th2 * 0.18, 0); else part(tor, G3.sph, gm, tw * 0.3, tw * 0.3, tw * 0.3, 0, 0, 0, false); break;
      case 'belt': if (!hov) part(rig, G3.box, gm, (td || tw) * 0.5 + tw * 0.5, 0.018, (td || tw) * 1.06, 0, B.ty - th2 * 0.42, 0, false); else { const r = part(rig, G3.tor, gm, tw * 1.25, tw * 1.25, tw * 1.25, 0, B.ty - 0.08, 0, false); r.rotation.x = Math.PI / 2; } break;
      case 'knees': if (P.legs.length) for (const h of P.legs) part(h, G3.sph, gm, 0.03, 0.03, 0.03, 0.05, -B.leg * 0.45, 0, false); else { const r = part(rig, G3.tor, gm, 0.2, 0.2, 0.2, 0, 0.1, 0, false); r.rotation.x = Math.PI / 2; } break;
      case 'back': part(rig, G3.sph, gm, 0.05, 0.05, 0.05, -(tw / 2 + 0.12), B.ty + 0.06, 0, false); break;
      case 'crown': { const r = part(hd, G3.tor, gm, 0.13, 0.13, 0.13, 0, 0.42, 0, false); r.rotation.x = Math.PI / 2; P.spin.push([r, 'z', 2]); P.skip.add(r); break; }
    }
  }
  // arms: shoulder pivots aimed every frame; hover bodies get floating gloves
  const shz = half + 0.05, armL = B.hover ? 0.24 : 0.2;
  const mkArm = s => {
    const g = limbGroup(rig, 0.01, B.sh, s * shz); g.userData.s0 = g.position.clone();
    if (!B.hover) { part(g, G3.sph, M.a, 0.075, 0.07, 0.075, 0, 0, 0); part(g, G3.cyl, M.b, 0.04, armL * 0.8, 0.04, 0, -armL * 0.48, 0); }
    part(g, G3.box, M.w, 0.11, 0.1, 0.1, 0, -armL, 0); part(g, G3.box, M.n, 0.112, 0.025, 0.104, 0, -armL + 0.04, 0);
    return g;
  };
  P.armR = mkArm(1); P.armL = mkArm(-1); P.armLen = armL; P.two = !!TWO_HAND[d.wep]; P.gk = d.body; P.ak = d.atk.k; P.wep = d.wep;
  const wp = limbGroup(rig, 0.2, B.sh - 0.08, shz); P.wpn = wp; wp.scale.setScalar(1.15);
  let muz = 0.4;
  switch (d.wep) {
    case 'rifle': part(wp, G3.box, M.b, 0.5, 0.08, 0.08, 0.18, 0.02, 0); part(wp, G3.cylX, M.a, 0.18, 0.035, 0.035, 0.14, 0.09, 0); part(wp, G3.box, M.n, 0.06, 0.05, 0.09, 0.42, 0.02, 0); part(wp, G3.box, M.a, 0.08, 0.12, 0.05, -0.04, -0.05, 0); muz = 0.48; break;
    case 'gauntlet': part(wp, G3.box, M.a, 0.24, 0.22, 0.22, 0.04, 0, 0); part(wp, G3.box, M.n, 0.04, 0.12, 0.2, 0.16, 0, 0); for (const z of [-0.06, 0, 0.06]) part(wp, G3.box, M.b, 0.06, 0.05, 0.04, 0.18, 0.08, z); muz = 0.22; break;
    case 'staff': part(wp, G3.cyl, M.b, 0.022, 0.95, 0.022, 0.02, 0.2, 0); part(wp, G3.sph, M.n, 0.075, 0.075, 0.075, 0.02, 0.7, 0); { const r = part(wp, G3.tor, M.a, 0.11, 0.11, 0.11, 0.02, 0.7, 0, false); P.spin.push([r, 'y', 3]); P.skip.add(r); } muz = 0.2; break;
    case 'launcher': part(wp, G3.cylX, M.a, 0.56, 0.09, 0.09, 0.12, 0.12, 0); part(wp, G3.cylX, M.n, 0.04, 0.095, 0.095, 0.4, 0.12, 0); part(wp, G3.box, M.b, 0.12, 0.14, 0.08, 0, 0.03, 0); muz = 0.46; break;
    case 'cannon': part(wp, G3.cylX, M.b, 0.34, 0.11, 0.11, 0.14, 0, 0); part(wp, G3.cylX, M.n, 0.05, 0.115, 0.115, 0.28, 0, 0); part(wp, G3.box, M.a, 0.16, 0.12, 0.16, 0, 0.02, 0); muz = 0.36; break;
    case 'blade': part(wp, G3.box, M.b, 0.12, 0.06, 0.06, 0.02, 0, 0); part(wp, G3.box, M.w, 0.04, 0.14, 0.08, 0.08, 0, 0); part(wp, G3.box, M.n, 0.6, 0.11, 0.025, 0.38, 0, 0); muz = 0.6; break;
    case 'orb': { const o = part(wp, G3.sph, M.n, 0.09, 0.09, 0.09, 0.2, 0.05, 0, false); const r = part(wp, G3.tor, M.a, 0.15, 0.15, 0.15, 0.2, 0.05, 0, false); P.spin.push([r, 'x', 4]); P.wave.push([o, 'y', 0.05, 0.03, 4]); P.skip.add(o); P.skip.add(r); muz = 0.26; break; }
    default: part(wp, G3.box, M.b, 0.26, 0.12, 0.1, 0.06, 0.01, 0); part(wp, G3.cylX, M.a, 0.18, 0.04, 0.04, 0.25, 0.03, 0); part(wp, G3.box, M.n, 0.1, 0.04, 0.11, 0.03, 0.08, 0); part(wp, G3.box, M.a, 0.06, 0.1, 0.05, -0.02, -0.06, 0); muz = 0.37;
  }
  P.muz = muz;
  // bake every static limb into one mesh each
  const groups = []; root.traverse(o => { if (!o.isMesh) groups.push(o); }); for (const g of groups) bake(P, g);
  P.flash = [P.mat, M.a, M.b, M.w, M.k];
  return P;
}
const _v1 = new TH3.Vector3(), _v2 = new TH3.Vector3(), _dn = new TH3.Vector3(0, -1, 0);
function aimLimb(g, dx, dy, dz) { _v1.set(dx, dy, dz).normalize(); g.quaternion.setFromUnitVectors(_dn, _v1); return _v1; }
// per-body gait: cadence, bob, stride, idle style
const GAIT = { heavy: [8.6, 0.08, 0.6], slim: [12.6, 0.085, 0.85], beast: [13.2, 0.035, 0.95], mech: [11, 0.05, 0.75] };
const ease3 = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
// st: { die 0..1, spawn 0..1 }; an: { a: seconds since the last attack, s: since the last super }
// returns true on a footfall so the caller can kick up dust
function animPilot(P, t, mv, fire, hit, vf, vs, st, an) {
  const S = P.rigS || 1, bk = P.gk, Gt = GAIT[bk] || GAIT.mech, ph = t * Gt[0], m = Math.min(1, mv || 0);
  let step = false, lean = 0, sway = 0, crouch = 0, hop = 0, rx = 0;
  if (P.hover) {
    // floaty pilots drift in a lazy figure-eight and bank into turns
    P.rig.position.y = 0.12 + Math.sin(t * 3.2) * 0.05 + Math.sin(t * 1.1) * 0.02;
    P.rig.position.z = Math.sin(t * 1.6) * 0.03 * (1 - m);
    sway = Math.sin(t * 1.6) * 0.06 * (1 - m);
    for (const j of P.jets) j.scale.y = 0.3 + m * 0.25 + Math.random() * 0.1;
  } else {
    const c = Math.cos(ph);
    if (m) {
      const fall = Math.abs(c);
      P.rig.position.y = (bk === 'heavy' ? Math.pow(fall, 0.6) : fall) * Gt[1] * m * (P.real ? 0.45 : 1);
      if (bk === 'heavy') crouch = Math.pow(1 - fall, 6) * 0.06 * m; // stomp: squash on each footfall
      if (bk === 'beast') lean = -0.16 * m; // prowl low
      if (bk === 'slim') hop = Math.pow(fall, 3) * 0.03 * m;
    } else {
      P.rig.position.y = Math.sin(t * 2.4) * 0.006;
      if (bk === 'slim') hop = Math.pow(Math.max(0, Math.sin(t * 3.4)), 12) * 0.035; // toe bounce
      if (bk === 'heavy') crouch = (Math.sin(t * 1.5) * 0.5 + 0.5) * 0.025; // slow heavy breathing
      if (bk === 'beast') lean = -0.07;
    }
    const sg = c > 0 ? 1 : -1; if (m > 0.3 && P._cs && sg !== P._cs) step = true; P._cs = sg;
    P.legs.forEach((l, i) => { const o = (i % 2) * Math.PI + (i > 1 ? Math.PI : 0); l.rotation.z = m ? Math.sin(ph + o) * Gt[2] * m : 0; l.position.y = l.userData.y0 + (m ? Math.max(0, -Math.cos(ph + o)) * 0.05 * m : 0); });
    for (const j of P.jets) j.scale.y = 0.18 + m * 0.12 + Math.random() * 0.06;
    if (P.knees) kneesR(P, t, m);
  }
  // torso counter-twist, head bob with a little lag, idle glances
  P.tor.rotation.y = m ? Math.sin(ph) * (bk === 'heavy' ? 0.2 : 0.14) * m : Math.sin(t * 1.3) * 0.04;
  P.head.position.y = P.hy0 + (m ? Math.cos(ph * 2 - 0.6) * 0.014 * m : Math.sin(t * 2.4 - 0.5) * 0.008) - fire * 0.012;
  P.head.rotation.y = m ? Math.sin(ph) * -0.06 : Math.sin(t * 0.55) * Math.sin(t * 0.21) * 0.35;
  P.head.rotation.z = fire * 0.06 - hit * 0.12 + (m ? 0 : Math.sin(t * 1.7) * 0.03) + (bk === 'beast' ? (m ? 0.12 : 0.05 + Math.max(0, Math.sin(t * 0.9)) * Math.sin(t * 14) * 0.04) : 0);
  // eyes: blink every few seconds, squint while shooting, pop wide when hit
  const bt = (t * 0.27 + (P.seed || 0)) % 1, blink = bt < 0.035 ? 0.12 : 1;
  { const es = P.es; P.eyes.scale.set(1, blink * (fire > 0.25 ? 0.5 : 1) * (hit > 0.15 ? 1.3 : 1) * (es ? es[1] : 1), (hit > 0.15 ? 1.2 : 1) * (es ? es[2] : 1)); }
  // weapon arm aims forward; recoil kicks it back and up
  const rec = fire * fire, L = P.armLen, sR = P.armR.userData.s0, sL = P.armL.userData.s0;
  let dx = 0.85 - rec * 0.38, dy = -0.5 + rec * 0.5 + (P.hover ? -0.1 : 0), dz = 0.05, wx = -rec * 0.11, wry = 0, wrz = 0, twist = 0, spinY = 0, push = -rec * 0.07, both = null, pitch = rec * 0.06;
  // attack-specific motion
  const aa = an ? an.a : 9, ak = P.ak;
  if (aa < 0.5) {
    if (ak === 'cone' && aa < 0.34) { // wind-up then a wide sweeping swing
      const f = aa / 0.34, w = f < 0.25 ? -f / 0.25 : -1 + ease3((f - 0.25) / 0.6) * 2.2, th = w * 1.25;
      dx = Math.cos(th) * 0.9; dz = Math.sin(-th) * 0.9; dy = -0.15; wry = th * 0.8; twist = -th * 0.45; push = Math.sin(Math.min(1, f * 1.4) * Math.PI) * 0.12; crouch += 0.04 * (1 - f);
    } else if ((ak === 'lob' || ak === 'mine') && aa < 0.42) { // overhead throw
      const f = aa / 0.42, u = f < 0.3 ? f / 0.3 : 1 - ease3((f - 0.3) / 0.5);
      dx = 0.85 - u * 1.1; dy = -0.4 + u * 1.4; wrz = u * 0.9; pitch = (f < 0.3 ? 0.12 * u : -0.18 * Math.sin((f - 0.3) / 0.7 * Math.PI)); hop += f > 0.25 ? Math.sin((f - 0.25) / 0.75 * Math.PI) * 0.05 : 0;
    } else if (ak === 'beam' && aa < 0.4) { // brace: low stance, arm locked, tremble
      const f = aa / 0.4, k = Math.sin(f * Math.PI); crouch += 0.1 * k; dx = 1; dy = -0.1; dz = 0; wx = Math.sin(aa * 90) * 0.012; pitch = 0.06 * k; both = 1;
    } else if ((ak === 'burst' || ak === 'flame') && aa < 0.34) { // rapid rattling
      const k = 1 - aa / 0.34; wx = -Math.abs(Math.sin(aa * 70)) * 0.06 * k; dy += Math.sin(aa * 70) * 0.06 * k; rx = Math.sin(aa * 55) * 0.015 * k; pitch = 0.05 * k;
    } else if (ak === 'spread' && aa < 0.36) { // big kick
      const f = aa / 0.36, k = f < 0.15 ? f / 0.15 : 1 - ease3((f - 0.15) / 0.85); pitch = 0.2 * k; dy += 0.45 * k; dx -= 0.2 * k; push = -0.1 * k; crouch += 0.03 * k;
    } else if (ak === 'boom' && aa < 0.4) { // spin throw
      const f = aa / 0.4; spinY = ease3(f) * TAU; dx = 0.2; dz = 1; dy = -0.05;
    } else if ((ak === 'homing' || ak === 'chain' || ak === 'split') && aa < 0.42) { // cast: both hands up, then flick
      const f = aa / 0.42, u = Math.sin(Math.min(1, f * 1.5) * Math.PI); dy = -0.2 + u * 0.9; dx = 0.7; both = 2; hop += u * 0.03;
    } else if (ak === 'wave' && aa < 0.4) { // two-handed shove
      const f = aa / 0.4, u = f < 0.25 ? -f / 0.25 : -1 + ease3((f - 0.25) / 0.4) * 2; dx = 1; dy = -0.05; push = u * 0.12; both = 1; crouch += 0.04 * Math.max(0, -u);
    } else if ((ak === 'bolt' || ak === 'pierce' || ak === 'ricochet') && aa < 0.32) { // sharp recoil step
      const f = aa / 0.32, k = f < 0.12 ? f / 0.12 : 1 - ease3((f - 0.12) / 0.88); push = -0.12 * k; pitch = 0.1 * k; dy += 0.25 * k;
    }
  }
  // super: crouch, then burst into a spinning power pose
  const sa = an ? an.s : 9, spose = P.real ? SPOSE[P.sk] : null;
  if (spose && sa < 0.95) { const S = animState(P), f = sa / 0.95, k = clamp(Math.min(f / 0.12, (1 - f) / 0.22), 0, 1);
    if (spose === 'jump') { if (f < 0.22) { const c = f / 0.22; crouch += 0.2 * c; dy = -0.9; dx = -0.25; S.bT = 0.9 * c; } else if (f < 0.68) { const g = (f - 0.22) / 0.46; dy = 1.25; dx = 0.3; both = 3; hop += Math.sin(g * Math.PI) * 0.25; S.bT = 0.6; } else { const g = (f - 0.68) / 0.32; dy = -1; dx = 0.95; crouch += 0.18 * (1 - g); pitch -= 0.3 * (1 - g); S.bT = 0.8 * (1 - g); } }
    else if (spose === 'rush') { lean -= 0.36 * k; dx = -0.45; dy = -0.55; crouch += 0.07 * k; S.bT = 0.35 * k; }
    else if (spose === 'brace') { crouch += 0.12 * k; dx = 1; dy = 0; dz = 0; both = 1; wx = Math.sin(sa * 80) * 0.016 * k; pitch += 0.05 * k; S.wT = 0.3 * k; S.bT = 0.3 * k; }
    else if (spose === 'raise') { dy = 1.25 * k - 0.4 * (1 - k); dx = 0.1; both = 3; hop += 0.07 * k; P.head.rotation.z += 0.28 * k; }
    else if (spose === 'sky') { dy = 1.1 * k; dx = 0.35; pitch += 0.15 * k; wx -= Math.abs(Math.sin(sa * 28)) * 0.05 * k; S.wT = 0.24 * k; S.bT = 0.2 * k; }
    else if (spose === 'kneel') { crouch += 0.22 * k; dx = 0.65; dy = -0.95; S.kT = k; }
    else if (spose === 'throw') { if (f < 0.38) { const u = f / 0.38; dx = 0.85 - u * 1.1; dy = -0.4 + u * 1.4; wrz = u * 0.9; lean += 0.12 * u; S.bT = 0.3 * u; } else { const g = (f - 0.38) / 0.62; dx = 1; dy = -0.2 + (1 - g) * 0.3; lean -= 0.3 * Math.sin(Math.min(1, g * 1.4) * Math.PI); hop += Math.sin(Math.min(1, g * 2) * Math.PI) * 0.04; } }
  } else if (sa < 0.75) {
    const f = sa / 0.75;
    if (f < 0.18) { crouch += 0.18 * (f / 0.18); dy = -0.7; }
    else { const g = (f - 0.18) / 0.82, k = Math.sin(Math.min(1, g * 1.3) * Math.PI * 0.5) * (1 - ease3((g - 0.6) / 0.4)); hop += k * 0.22; crouch -= k * 0.14; spinY += ease3(g / 0.6) * TAU; dx = 0.3; dy = 0.2 + k * 0.7; dz = 0.4; both = 3; }
  }
  // emotes (quick chat): a 1.6s gesture layered over idle or running, skipped while attacking
  let emL = null; const em = an && an.em != null && an.et < 1.6 && aa >= 0.5 && sa >= 0.75 && !an.ov ? an.em : -1;
  if (em >= 0) {
    const e = an.et, k = Math.min(1, e / 0.15, (1.6 - e) / 0.25);
    if (em === 0) { emL = [0.15 + Math.sin(e * 14) * 0.45 * k, 0.2 + 0.9 * k, -0.35]; P.head.rotation.z += Math.sin(e * 7) * 0.1 * k; } // wave
    else if (em === 1) { const b = Math.max(0, Math.sin(e * 9)); dy = lerp(dy, 1.1, k); dx = lerp(dx, 0.25, k); hop += b * 0.06 * k; P.head.rotation.z -= 0.15 * k; } // fist pump
    else if (em === 2) { const w = Math.sin(e * 18); emL = [w * 0.55, 1, -0.2]; dy = lerp(dy, 1, k); dx = lerp(dx, -w * 0.5, k); hop += Math.abs(Math.sin(e * 9)) * 0.04 * k; } // frantic arms
    else if (em === 3) { emL = [0.5, -0.6, 0.5]; crouch += Math.abs(Math.sin(e * 16)) * 0.05 * k; P.head.rotation.z += (0.3 + Math.sin(e * 30) * 0.06) * k; P.head.position.y += Math.abs(Math.sin(e * 16)) * 0.02 * k; } // belly laugh
    else if (em === 4) { emL = [0.15, 1.1, 0.35]; P.head.rotation.x = Math.sin(e * 5) * 0.18 * k; P.head.rotation.z -= 0.12 * k; crouch += 0.04 * k; } // oops: hand on head
    else if (em === 5) { const f = Math.min(1, e / 0.7); spinY += ease3(f) * TAU; hop += Math.sin(f * Math.PI) * 0.22; dy = lerp(dy, 1.2, k); dx = lerp(dx, 0.2, k); emL = [0.2, 1.1, -0.2]; } // spin jump
  } else if (P.head.rotation.x) P.head.rotation.x = 0;
  // match over: winners keep bouncing with their weapon pumped skyward, losers slump (after the 1.6 s emote)
  const ov = an && an.ov ? an.ov : 0;
  if (ov > 0) { const u = Math.max(0, Math.sin(t * 6.5 + (P.seed || 0) * 9)); hop += u * u * 0.2; dx = 0.25; dy = 1; dz = 0.1 + Math.sin(t * 6.5) * 0.15; emL = [0.15, 0.95, -0.4]; P.head.rotation.z += 0.18; spinY += Math.sin(t * 2.2) * 0.35; crouch -= u * 0.04; }
  else if (ov < 0) { dx = 0.35; dy = -1; dz = 0.05; emL = [0.25, -1, -0.2]; P.head.rotation.z -= 0.38; crouch += 0.06; lean -= 0.1; P.eyes.scale.y *= 0.55; }
  if (P.real && st && st.die > 0) { const f = Math.min(1, st.die / 0.42); dx = 0.35 - f * 0.3; dy = -0.3 + f * 1.2; dz = 0.15; both = 3; wrz = f * 0.8; }
  const d = aimLimb(P.armR, dx, dy, dz);
  P.wpn.position.set(sR.x + d.x * L + wx, sR.y + d.y * L + 0.01, sR.z + d.z * L);
  P.armR.position.copy(sR);
  if (wry || wrz || P._wr) { P.wpn.rotation.y = wry; P.wpn.rotation.z = wrz; P._wr = !!(wry || wrz); }
  // off hand: steadies two-handed guns, joins casts, otherwise swings with the stride
  if (emL) aimLimb(P.armL, emL[0], emL[1], emL[2]);
  else if (both === 3) aimLimb(P.armL, 0.3, 0.2 + hop * 3, -0.6);
  else if (both === 2) aimLimb(P.armL, dx, dy, -0.25);
  else if (both === 1 && !P.two) aimLimb(P.armL, 1, -0.1, -0.2);
  else if (P.two) { _v2.set(P.wpn.position.x + 0.2 - sL.x, P.wpn.position.y + 0.02 - sL.y, P.wpn.position.z - 0.05 - sL.z); aimLimb(P.armL, _v2.x, _v2.y, _v2.z); }
  else aimLimb(P.armL, m ? Math.sin(ph + Math.PI) * 0.6 * m : 0.12 + Math.sin(t * 2.4) * 0.05, -1, -0.25 - (P.hover ? 0.2 : 0));
  P.tor.rotation.y += twist;
  // badly hurt (under 30% health): a limping, uneven gait, a slumped head and laboured breathing
  const hu = P.hurt || 0;
  if (hu > 0 && !(st && st.die > 0) && ov === 0) {
    if (m && !P.hover) { const lp = Math.max(0, Math.sin(ph)); lean += (lp * 0.09 - 0.03) * hu * m; P.rig.position.y *= 1 - 0.35 * hu * (1 - lp); sway += Math.sin(ph) * 0.05 * hu * m; }
    else { crouch += (Math.sin(t * 4.2) * 0.5 + 0.5) * 0.03 * hu; sway += Math.sin(t * 1.3) * 0.03 * hu; }
    P.head.rotation.z -= 0.1 * hu; P.head.position.y -= 0.01 * hu;
  }
  // squash & stretch, lean into motion
  let sq = ((m ? Math.sin(ph * 2) * 0.03 : Math.sin(t * 2.6) * 0.018) + fire * 0.05 - hit * 0.12) * (P.real ? 0.2 : 1) + crouch * (P.real ? 0.5 : 1), sc = S;
  if (st) {
    if (st.spawn > 0) { const k = 1 - st.spawn; sc *= k < 0.6 ? easeOutBack(k / 0.6) : 1; }
    if (st.die > 0 && P.real) { const k = st.die, f = Math.min(1, k / 0.42), fall = f * f, S = animState(P); lean += fall * 1.45; P.rig.position.y += -Math.sin(f * Math.PI) * 0.14 + fall * 0.06 - Math.max(0, (k - 0.75) / 0.25) * 0.5; S.bT = (1 - f) * 1.1; spinY = 0; P.head.rotation.z += fall * 0.5; }
    else if (st.die > 0) { const k = st.die; sc *= k < 0.25 ? 1 + k * 0.8 : Math.max(0, 1.2 * (1 - (k - 0.25) / 0.75)); spinY = k * 9; P.rig.position.y += k * 0.6; }
  }
  P.rig.rotation.y = spinY;
  P.rig.position.x = rx + push;
  P.rig.position.y += hop;
  P.rig.scale.set(sc * (1 + sq), sc * (1 - sq), sc * (1 + sq));
  P.rig.rotation.z = -clamp(vf / 900, -1, 1) * (P.hover ? 0.32 : bk === 'slim' ? 0.24 : 0.2) + lean + pitch * 1;
  P.rig.rotation.x = clamp(vs / 900, -1, 1) * (P.hover ? 0.32 : 0.15) + sway;
  for (const [o, ax, sp] of P.spin) o.rotation[ax] += sp * 0.016;
  for (const w of P.wave) { const [o, k, base, amp, f] = w; const v = base + Math.sin(t * f + amp * 9) * amp; if (k === 'y') o.position.y = base + Math.sin(t * f) * amp; else if (k === 'z') o.position.z = Math.sin(t * f - amp * 20) * amp; else if (k === 'rz') o.rotation.z = v; else if (k === 'rx') o.rotation.x = v; }
  for (const o of P.orbit) { const a = o[1] + t * 2.2; o[0].position.set(Math.cos(a) * o[2], o[3] + Math.sin(t * 3 + o[1]) * 0.05, Math.sin(a) * o[2]); o[0].rotation.y += 0.05; }
  if (P.real) animRealPost(P, t, m, vf, vs, fire, hit, st, an);
  return step;
}
function easeOutBack(x) { const c1 = 1.9, c3 = c1 + 1; x = clamp(x, 0, 1); return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }
function flashPilot(P, k) { for (const m of P.flash) { if (!m.userData.e0) m.userData.e0 = m.emissive.clone(), m.userData.i0 = m.emissiveIntensity; if (k > 0.01) { m.emissive.setRGB(k, k * 0.93, k * 0.8); m.emissiveIntensity = 1; } else if (m.userData.fl) { m.emissive.copy(m.userData.e0); m.emissiveIntensity = m.userData.i0; } m.userData.fl = k > 0.01; } }
function fadePilot(P, a) {
  if (P.alpha === a) return; P.alpha = a;
  for (const k in P.M) { const m = P.M[k]; if (m.userData.o0 == null) { m.userData.o0 = m.opacity; m.userData.t0 = m.transparent; } m.transparent = a < 1 || m.userData.t0; m.opacity = m.userData.o0 * a; m.needsUpdate = true; }
  P.ink.visible = a > 0.5;
}
function disposeView(root) { root.traverse(o => { if (o.isMesh && o.userData.own) o.geometry.dispose(); }); }

// ---------- the Titan ----------
function buildTitan(b) {
  const G3 = geo(), root = new TH3.Group(), rig = new TH3.Group(); root.add(rig);
  const M = { a: mStd(b.c1, { metalness: 0.6, roughness: 0.3 }), b: mStd(mixHex(b.c3, '#3a3a5a', 0.3), { metalness: 0.75, roughness: 0.35, flatShading: true }), n: mNeon(b.c2, 1.8), n1: mNeon(b.c1, 1.4), w: mStd('#e8ecff', { metalness: 0.4, roughness: 0.25 }) };
  const P = { root, rig, M, spin: [], flash: [M.a, M.b, M.w] };
  const base = part(rig, G3.tor, M.n1, 1.15, 1.15, 1.15, 0, 0.3, 0, false); base.rotation.x = Math.PI / 2; P.spin.push([base, 'z', 1.5]);
  for (const s of [-1, 1]) for (const z of [-1, 1]) { const j = part(rig, G3.cone, mAdd(b.c2, { opacity: 0.6 }), 0.16, 0.7, 0.16, s * 0.5, 0.35, z * 0.5, false); j.rotation.x = Math.PI; }
  const core = part(rig, G3.ico, M.b, 1.05, 0.95, 1.05, 0, 2.0, 0); P.core = core;
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; const p = part(rig, G3.box, M.a, 0.55, 0.75, 0.16, Math.cos(a) * 1.02, 2.0, Math.sin(a) * 1.02); p.rotation.y = -a; p.rotation.z = 0.1; }
  const eye = part(rig, G3.sph, M.n, 0.36, 0.36, 0.36, 0.92, 2.12, 0, false); P.eye = eye;
  part(rig, G3.tor, M.a, 0.42, 0.42, 0.6, 0.96, 2.12, 0).rotation.y = Math.PI / 2;
  for (const s of [-1, 1]) { part(rig, G3.sph, M.a, 0.4, 0.4, 0.4, 0, 2.45, s * 1.15); part(rig, G3.cylX, M.b, 0.9, 0.17, 0.17, 0.45, 2.4, s * 1.25); part(rig, G3.cylX, M.n1, 0.08, 0.18, 0.18, 0.9, 2.4, s * 1.25, false); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; part(rig, G3.cone, M.n1, 0.1, 0.5, 0.1, Math.cos(a) * 0.5, 3.0, Math.sin(a) * 0.5, false); }
  const halo = part(rig, G3.torT, M.n, 1.7, 1.7, 1.7, 0, 2.0, 0, false); halo.rotation.x = 1.2; P.halo = halo;
  return P;
}

// ---------- billboard particle batches ----------
const FP_O = null, WARP_C = '#c04dff', FOOT = { uplink: '#4a5c9a', orbit: '#7a4424' };
// a pilot just came out of a warp gate (spotted from the jump in position, so it works the same for remote pilots)
function warpFx(e, fx, fy) {
  const ws = G.map.warps, near = (x, y) => ws.find(w => Math.abs(x - w.x) < 60 && Math.abs(y - w.y) < 60), a = near(fx, fy), b = near(e.x, e.y); if (!a || !b || a === b) return;
  a.hitT = b.hitT = G.t; { const v = R3.ents.get(e); if (v && v.st) v.st.spawn = 0.75; } const loud = e.local ? 1 : 0.55 * soundFalloff(e); AU.play('warp', 1, loud);
  for (const [x, y, k] of [[a.x, a.y, 0.7], [b.x, b.y, 1]]) { flash(x, y - 40, WARP_C, 130 * k, 0.45); ring(x, y, WARP_C, 110 * k, 0.45, 6); burst(x, y - 40, '#e8c8ff', 12, 300 * k, 0.5); if (R3.ok) R3.chunks(x, y, 1, [WARP_C, '#ffffff', '#7a2ad0'], 8, 2.6, 0.12, 1); }
  if (e.local) { G.shake = Math.max(G.shake || 0, 3); if (R3.out) R3.out.uniforms.uPunch.value = Math.max(R3.out.uniforms.uPunch.value, 0.3); }
}
function mkAtlas() {
  const S = 128, c = mkCanvas(S * 4, S * 4), g = c.getContext('2d');
  const cell = (i, fn) => { g.save(); g.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); fn(g, S / 2); g.restore(); };
  const rad = (r, stops) => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([o, a]) => gr.addColorStop(o, `rgba(255,255,255,${a})`)); return gr; };
  cell(0, (g, r) => { g.fillStyle = rad(r, [[0, 1], [0.2, 0.75], [0.5, 0.22], [1, 0]]); g.fillRect(-r, -r, r * 2, r * 2); });
  cell(1, (g, r) => { g.fillStyle = rad(r, [[0, 1], [0.55, 1], [0.8, 0.5], [1, 0]]); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); });
  cell(2, (g, r) => { g.fillStyle = rad(r * 0.4, [[0, 1], [1, 0]]); g.fillRect(-r, -r, r * 2, r * 2); g.fillStyle = '#fff'; for (const a of [0, Math.PI / 2]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * 0.08, r, 0); g.quadraticCurveTo(0, r * 0.08, -r, 0); g.fill(); g.restore(); } });
  cell(3, (g, r) => { g.strokeStyle = '#fff'; g.lineWidth = r * 0.14; g.beginPath(); g.arc(0, 0, r * 0.82, 0, TAU); g.stroke(); });
  cell(4, (g, r) => { g.fillStyle = rad(r, [[0, 1], [0.6, 0.9], [0.85, 0.35], [1, 0]]); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); });
  cell(5, (g, r) => { g.fillStyle = '#fff'; g.fillRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6); });
  cell(6, (g, r) => { const gr = g.createLinearGradient(-r, 0, r, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, r, r * 0.3, 0, 0, TAU); g.fill(); });
  cell(7, (g, r) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, rr2 = i % 2 ? r * 0.38 : r * 0.92; i ? g.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2) : g.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } g.closePath(); g.fillStyle = '#fff'; g.fill(); });
  cell(8, (g, r) => { g.scale(r / 24, r / 24); g.beginPath(); g.moveTo(-18, 16); g.lineTo(-18, -4); g.arc(0, -4, 18, Math.PI, 0); g.lineTo(18, 16); for (let i = 0; i < 4; i++) g.quadraticCurveTo(13.5 - i * 9 + 2, 8 + (i % 2) * 2, 9 - i * 9, 16); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.fillStyle = '#000'; for (const ex of [-7, 7]) { g.beginPath(); g.arc(ex, -5, 3, 0, TAU); g.fill(); } });
  cell(9, (g, r) => { g.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, rr2 = (i % 2 ? 0.35 : 1) * r * (i === 0 ? 1 : 0.7); i ? g.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2) : g.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } g.closePath(); g.fillStyle = '#fff'; g.fill(); });
  cell(10, (g, r) => { g.fillStyle = rad(r, [[0, 0.8], [0.5, 0.45], [1, 0]]); g.fillRect(-r, -r, r * 2, r * 2); });
  cell(11, (g, r) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(r * 0.92, 0); g.lineTo(0, -r * 0.52); g.lineTo(-r * 0.92, 0); g.lineTo(0, r * 0.52); g.closePath(); g.fill(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.moveTo(r * 0.5, 0); g.lineTo(0, -r * 0.26); g.lineTo(-r * 0.5, 0); g.lineTo(0, r * 0.26); g.closePath(); g.fill(); });
  cell(12, (g, r) => { g.strokeStyle = '#fff'; g.lineWidth = r * 0.2; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; i ? g.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72) : g.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72); } g.closePath(); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.55)'; g.fill(); });
  cell(13, (g, r) => { g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = r * 0.22; g.beginPath(); g.arc(-r * 0.45, 0, r * 0.85, -0.9, 0.9); g.stroke(); });
  cell(14, (g, r) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(r * 0.8, 0); g.lineTo(-r * 0.6, -r * 0.55); g.lineTo(-r * 0.25, 0); g.lineTo(-r * 0.6, r * 0.55); g.closePath(); g.fill(); });
  cell(15, (g, r) => { g.fillStyle = '#fff'; g.fillRect(-r * 0.18, -r * 0.7, r * 0.36, r * 1.4); g.fillRect(-r * 0.7, -r * 0.18, r * 1.4, r * 0.36); });
  const tx = new TH3.CanvasTexture(c); tx.anisotropy = 4; return tx;
}
// floor decals are drawn pulled toward the camera along the view ray: they ride over grass blades and floor bumps,
// while anything really standing in front of them (walls, pilots) still hides them
function liftMat(m, d) { const pc = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { if (pc) pc(s, r); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n\tgl_Position = projectionMatrix * vec4(mvPosition.xyz + normalize(-mvPosition.xyz) * ' + d.toFixed(2) + ', 1.0);'); }; const k0 = m.customProgramCacheKey && m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => (k0 ? k0() : '') + 'lift' + d; return m; }
class SBatch {
  constructor(max, add, atlas) {
    const base = new TH3.PlaneGeometry(1, 1), g = new TH3.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
    this.max = max; this.n = 0;
    const A = (k, n) => { const arr = new Float32Array(max * n), at = new TH3.InstancedBufferAttribute(arr, n); at.setUsage(TH3.DynamicDrawUsage); g.setAttribute(k, at); return arr; };
    this.p = A('iPos', 3); this.s = A('iSz', 3); this.c = A('iCol', 4); this.g = g;
    const mat = new TH3.ShaderMaterial({
      uniforms: { map: { value: atlas } }, transparent: true, depthWrite: false, blending: add ? TH3.AdditiveBlending : TH3.NormalBlending,
      vertexShader: `attribute vec3 iPos; attribute vec3 iSz; attribute vec4 iCol; varying vec2 vUv; varying vec4 vCol;
        void main(){ float tex = floor(iSz.z / 8.0); float rot = (iSz.z - tex * 8.0) / 8.0 * 6.2831853 - 3.14159265; vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
        float c = cos(rot), s = sin(rot); vec2 p = position.xy * iSz.xy; mv.xy += vec2(c * p.x - s * p.y, s * p.x + c * p.y);
        { float hh = max(abs(iSz.x), abs(iSz.y)) * 0.5, pull = max(0.0, hh * 0.95 - iPos.y * 1.2) + 0.55 * (1.0 - smoothstep(0.4, 0.9, iPos.y)); mv.xyz += normalize(-mv.xyz) * min(pull, 3.0); }
        gl_Position = projectionMatrix * mv;
        float cx = mod(tex, 4.0), cy = floor(tex / 4.0); vUv = vec2((uv.x + cx) / 4.0, (uv.y + 3.0 - cy) / 4.0); vCol = iCol; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vCol; void main(){ vec4 t = texture2D(map, vUv); gl_FragColor = vec4(vCol.rgb * t.rgb, vCol.a * t.a); if (gl_FragColor.a < 0.004) discard; }`,
    });
    this.mesh = new TH3.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = add ? 20 : 10;
  }
  // x,y,z tiles; w,h tiles; rot radians; hex colour; k brightness; a alpha; tex atlas cell
  // same, blending two colours (in linear space) without building a new hex string every frame
  addMix(x, y, z, w, h, rot, h1, h2, u, k, a, tex) { const c1 = lin(h1), c2 = lin(h2), q = MIXC; q[0] = c1[0] + (c2[0] - c1[0]) * u; q[1] = c1[1] + (c2[1] - c1[1]) * u; q[2] = c1[2] + (c2[2] - c1[2]) * u; this.addC(x, y, z, w, h, rot, q, k, a, tex); }
  add(x, y, z, w, h, rot, hex, k, a, tex) { this.addC(x, y, z, w, h, rot, lin(hex), k, a, tex); }
  addC(x, y, z, w, h, rot, c, k, a, tex) {
    if (this.n >= this.max || a <= 0.003) return; const i = this.n++;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    const r = ((rot % TAU) + TAU + Math.PI) % TAU; this.s[i * 3] = w; this.s[i * 3 + 1] = h; this.s[i * 3 + 2] = tex * 8 + Math.min(7.999, r / TAU * 8);
    this.c[i * 4] = c[0] * k; this.c[i * 4 + 1] = c[1] * k; this.c[i * 4 + 2] = c[2] * k; this.c[i * 4 + 3] = a;
  }
  flush() { this.g.instanceCount = this.n; if (this.n) for (const k of ['iPos', 'iSz', 'iCol']) { const at = this.g.attributes[k]; at.clearUpdateRanges(); at.addUpdateRange(0, this.n * at.itemSize); at.needsUpdate = true; } this.n = 0; }
}
// Ground shapes: discs, rings, arcs, dashed rings and lines drawn flat on the floor with a signed-distance
// shader, so every edge stays razor-sharp at any zoom and nothing is uploaded as a texture.
// Units are tiles. kind 0 circle/ring/sector, 1 rect/line, 2 everything outside a circle.
class GBatch {
  constructor(max, add) {
    const base = new TH3.PlaneGeometry(1, 1), g = new TH3.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position);
    this.max = max; this.n = 0;
    const A = (k) => { const arr = new Float32Array(max * 4), at = new TH3.InstancedBufferAttribute(arr, 4); at.setUsage(TH3.DynamicDrawUsage); g.setAttribute(k, at); return arr; };
    this.P = A('gP'); this.S = A('gS'); this.Q = A('gA'); this.C = A('gC'); this.g = g;
    const mat = new TH3.ShaderMaterial({
      transparent: true, depthWrite: false, side: TH3.DoubleSide, blending: add ? TH3.AdditiveBlending : TH3.NormalBlending,
      vertexShader: `attribute vec4 gP; attribute vec4 gS; attribute vec4 gA; attribute vec4 gC; varying vec2 vL; varying vec4 vS; varying vec4 vA; varying vec4 vC; varying float vK;
        void main(){ float k = gP.w; vec2 ext = k > 0.5 && k < 1.5 ? gS.xy + vec2(gA.z * 4.0 + 0.05) : vec2(gS.x + gS.y * 0.5 + gA.z * 4.0 + 0.05); if (k > 1.5) ext = vec2(gS.x + 60.0);
          vec2 l = position.xy * 2.0 * ext; float c = cos(gP.z), s = sin(gP.z); vec2 r = vec2(c * l.x - s * l.y, s * l.x + c * l.y);
          vL = l; vS = gS; vA = gA; vC = gC; vK = k; vec4 mv = modelViewMatrix * vec4(gP.x + r.x, 0.0, gP.y + r.y, 1.0); mv.xyz += normalize(-mv.xyz) * 0.6; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec2 vL; varying vec4 vS; varying vec4 vA; varying vec4 vC; varying float vK;
        void main(){ vec2 p = vL; float sd, d = length(p);
          if (vK < 0.5) {
            sd = vS.y > 0.0 ? abs(d - vS.x) - vS.y * 0.5 : d - vS.x;
            float ang = atan(p.y, p.x);
            if (vA.y < 3.14) { float da = abs(mod(ang - vA.x + 3.14159265, 6.2831853) - 3.14159265); sd = max(sd, (da - vA.y) * max(d, 0.05)); }
            if (vS.z > 0.0) { float u = fract(ang / 6.2831853 * vS.z + vS.w); sd = max(sd, (abs(u - 0.5) - 0.25) * 6.2831853 * d / vS.z); }
          } else if (vK < 1.5) {
            float rr = min(vA.x, min(vS.x, vS.y)); vec2 q = abs(p) - vS.xy + rr; sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rr;
            if (vS.z > 0.0) { float per = 2.0 * vS.x / vS.z, u = fract((p.x + vS.x) / per + vS.w); sd = max(sd, (abs(u - 0.5) - 0.25) * per); }
            if (vA.y < 3.0) sd = abs(sd) - vA.y * 0.5;
          } else sd = vS.x - d;
          float aa = max(fwidth(sd), 0.002), a = 1.0 - smoothstep(-aa, aa, sd);
          if (vA.w > 0.0 && vK < 0.5) a *= mix(1.0 - vA.w, 1.0, smoothstep(0.0, vS.x, d));
          if (vA.z > 0.0) a = max(a, exp(-max(sd, 0.0) / vA.z) * 0.55);
          a *= vC.a; if (a < 0.003) discard; gl_FragColor = vec4(vC.rgb, a); }`,
    });
    this.mesh = new TH3.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = add ? 6 : 5; this.mesh.position.y = 0.025;
  }
  put(k, x, z, rot, s0, s1, s2, s3, a0, a1, a2, a3, hex, kk, al) {
    if (this.n >= this.max || al <= 0.003) return; const i = this.n++ * 4, c = lin(hex);
    this.P[i] = x; this.P[i + 1] = z; this.P[i + 2] = rot; this.P[i + 3] = k;
    this.S[i] = s0; this.S[i + 1] = s1; this.S[i + 2] = s2; this.S[i + 3] = s3;
    this.Q[i] = a0; this.Q[i + 1] = a1; this.Q[i + 2] = a2; this.Q[i + 3] = a3;
    this.C[i] = c[0] * kk; this.C[i + 1] = c[1] * kk; this.C[i + 2] = c[2] * kk; this.C[i + 3] = al;
  }
  // world pixels in, tiles out. o: { w ring width px, arc [centre, half], dash n, off, glow px, grad 0..1, k brightness }
  circle(x, y, r, hex, al, o) { o = o || NOO; const iT = 1 / T; this.put(0, x * iT, y * iT, 0, r * iT, (o.w || 0) * iT, o.dash || 0, o.off || 0, o.arc ? o.arc[0] : 0, o.arc ? o.arc[1] : 4, (o.glow || 0) * iT, o.grad || 0, hex, o.k || 1, al); }
  line(x1, y1, x2, y2, w, hex, al, o) { o = o || NOO; const iT = 1 / T, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1; this.put(1, (x1 + x2) / 2 * iT, (y1 + y2) / 2 * iT, Math.atan2(dy, dx), L / 2 * iT, w / 2 * iT, o.dash || 0, o.off || 0, (o.round || 0) * iT, o.w ? o.w * iT : 4, (o.glow || 0) * iT, 0, hex, o.k || 1, al); }
  outside(x, y, r, hex, al) { const iT = 1 / T; this.put(2, x * iT, y * iT, 0, r * iT, 0, 0, 0, 0, 4, 0, 0, hex, 1, al); }
  flush() { this.g.instanceCount = this.n; if (this.n) for (const k of ['gP', 'gS', 'gA', 'gC']) { const at = this.g.attributes[k]; at.clearUpdateRanges(); at.addUpdateRange(0, this.n * 4); at.needsUpdate = true; } this.n = 0; }
}
const NOO = {};
// The rotation is packed in 8 steps above; for streaks we need it smooth, so encode tex*8 + fraction.

// ---------- init ----------
R3.init = function () {
  try {
    if (!TH3 || !TH3.WebGLRenderer || /[?&]gfx=2d\b/.test(location.search)) return false;
    const cv = document.createElement('canvas'); cv.id = 'gl'; document.body.insertBefore(cv, document.body.firstChild);
    const r = new TH3.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', stencil: false }); r.debug.checkShaderErrors = /[?&]debug\b/.test(location.search);
    if (!r.getContext()) throw new Error('no gl');
    R3.r = r; R3.cv = cv;
    r.info.autoReset = false; r.toneMapping = TH3.NeutralToneMapping || TH3.ACESFilmicToneMapping; r.toneMappingExposure = 1.06; r.shadowMap.enabled = true; r.shadowMap.type = TH3.PCFShadowMap;
    R3.q = (matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 600) ? 1 : 2;
    const sc = R3.scene = new TH3.Scene(); sc.fog = new TH3.FogExp2(0x0a0420, 0.0035); try { sc.environment = envR(r); sc.environmentIntensity = 0.6; } catch (e) {}
    R3.cam = new TH3.PerspectiveCamera(40, 1, 0.3, 1400);
    // lights
    R3.hemi = new TH3.HemisphereLight(0x9fb8ff, 0x2a1050, 0.5); sc.add(R3.hemi);
    const key = R3.key = new TH3.DirectionalLight(0xfff1e0, 1.2); key.castShadow = true; if ('intensity' in key.shadow) key.shadow.intensity = 0.88; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
    Object.assign(key.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 80 }); sc.add(key); sc.add(key.target);
    R3.rim = new TH3.DirectionalLight(0x8ad8ff, 0.85); sc.add(R3.rim); sc.add(R3.rim.target);
    R3.fill = new TH3.DirectionalLight(0xff6ad8, 0.5); sc.add(R3.fill); sc.add(R3.fill.target);
    // post
    // the scene renders into a multisampled target (real anti-aliasing through the post chain); bloom works at half resolution
    R3.gl2 = r.capabilities.isWebGL2 && r.extensions.has('EXT_color_buffer_float');
    const rt = new TH3.WebGLRenderTarget(16, 16, { type: TH3.HalfFloatType, samples: R3.gl2 ? 4 : 0 });
    R3.comp = new TH3.EffectComposer(r, rt); R3.rp = new TH3.RenderPass(sc, R3.cam); R3.comp.addPass(R3.rp);
    R3.bloom = new TH3.UnrealBloomPass(new TH3.Vector2(512, 512), 0.38, 0.55, 1.08); { const ss = R3.bloom.setSize.bind(R3.bloom); R3.bloom.setSize = (w, h) => ss(Math.max(64, Math.round(w * 0.5)), Math.max(64, Math.round(h * 0.5))); }
    { const hp = R3.bloom.materialHighPassFilter; if (hp && hp.fragmentShader.includes('vec4 texel = texture2D( tDiffuse, vUv );')) { // one NaN/Inf pixel in the HDR scene would be smeared over the whole screen by the bloom blur: zero it here
      hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv );\n#if __VERSION__ >= 300\n if (any(isnan(texel)) || any(isinf(texel))) texel = vec4(0.0);\n#endif\n texel = min(texel, vec4(64.0));'); hp.needsUpdate = true; } }
    R3.comp.addPass(R3.bloom); R3.out = new TH3.OutputPass(); gradePass(R3.out); R3.comp.addPass(R3.out);
    // pooled point lights so explosions and supers light up the floor and walls (count never changes: no shader recompiles)
    R3.pl = []; for (let i = 0; i < 3; i++) { const l = new TH3.PointLight(0xffffff, 0, 7, 1.6); l.position.set(0, -50, 0); sc.add(l); R3.pl.push(l); }
    // projectile lights: the hottest shots near the action carry their own light across floor and walls
    R3.pp = []; for (let i = 0; i < 4; i++) { const l = new TH3.PointLight(0xffffff, 0, 3.6, 1.4); l.position.set(0, -50, 0); sc.add(l); R3.pp.push(l); }
    R3.rs = 1; // dynamic resolution scale
    // sprites
    const atlas = R3.atlas = mkAtlas(); R3.sa = new SBatch(2600, true, atlas); R3.sn = new SBatch(1600, false, atlas); sc.add(R3.sa.mesh); sc.add(R3.sn.mesh);
    R3.space = buildSky3(); sc.add(R3.space);
    R3.beams = []; R3.uTime = { value: 0 }; R3.uCloud = { value: 0.3 };
    R3._v = new TH3.Vector3(); R3._up = new TH3.Vector3(0, 1, 0); R3._m = new TH3.Matrix4(); R3._q = new TH3.Quaternion(); R3._s = new TH3.Vector3(); R3._p = new TH3.Vector3(); R3._e = new TH3.Euler();
    // ground shapes (sharp SDF discs, rings, arcs and lines)
    R3.ga = new GBatch(700, true); R3.gn = new GBatch(480, false); sc.add(R3.ga.mesh); sc.add(R3.gn.mesh);
    R3.ok = true; R3.resize(); R3.quality(R3.q);
    // portrait renderer for menus (separate context, keeps its pixels so 2D canvases can copy them)
    try { R3.pr = mkPortrait(); } catch (e) { R3.pr = null; }
    return true;
  } catch (e) { console.warn('3D unavailable, using 2D renderer', e); R3.ok = false; if (R3.cv) R3.cv.remove(); return false; }
};
// Colour grade folded into the final output pass (no extra full-screen pass): edge chromatic aberration,
// gentle contrast and saturation, vignette, a red edge pulse on damage, desaturation while KO'd,
// a white punch on Supers, and a touch of dither to stop gradient banding in the sky.
function gradePass(P) {
  const U = P.uniforms; Object.assign(U, { uSat: { value: 1.1 }, uCon: { value: 1.05 }, uVig: { value: 0.32 }, uAb: { value: 0.0012 }, uDmg: { value: 0 }, uDead: { value: 0 }, uPunch: { value: 0 }, uRes: { value: new TH3.Vector2(1, 1) }, uT: { value: 0 }, uTilt: { value: 0 }, uImp: { value: 0 }, uSurge: { value: 0 }, uTint: { value: new TH3.Vector3(1, 1, 1) }, uW: { value: [0, 1, 2, 3].map(() => new TH3.Vector4(0, 0, 0, 0)) }, uAsp: { value: 1 }, uStreak: { value: 0 }, uGrain: { value: 0 }, uLift: { value: new TH3.Vector3(0.95, 0.97, 1.07) }, uGain: { value: new TH3.Vector3(1.02, 1.01, 0.98) }, uClar: { value: 0 } });
  let fs = P.material.fragmentShader;
  fs = fs.replace('void main() {', `uniform float uSat, uCon, uVig, uAb, uDmg, uDead, uPunch, uT, uTilt, uImp, uSurge, uStreak, uGrain, uClar; uniform vec2 uRes; uniform vec3 uTint, uLift, uGain;
float h12(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
uniform vec4 uW[4]; uniform float uAsp; float wBand = 0.0;
// expanding shockwave rings (supers, big blasts, shattered walls) bend the image as they pass
vec2 waveOff(vec2 p) { vec2 o = vec2(0.0); for (int i = 0; i < 4; i++) { vec4 w = uW[i]; if (w.w < 0.002) continue;
  vec2 d = (p - w.xy) * vec2(uAsp, 1.0); float L = length(d); float b = (L - w.z) / (0.03 + w.z * 0.12); float band = exp(-b * b) * w.w;
  wBand += band; o += d / max(L, 1e-4) * vec2(1.0 / uAsp, 1.0) * band * 0.028 * sign(-b + 0.0001); } return o; }
void main() {`);
  fs = fs.replace('gl_FragColor = texture2D( tDiffuse, vUv );', `vec2 wo = waveOff(vUv); vec2 uv = vUv + wo; vec2 dc = vUv - 0.5; float r2 = dot(dc, dc); vec2 off = dc * (uAb + uDmg * 0.006) * (0.4 + r2 * 4.0) + wo * 0.35;
      vec4 base = texture2D( tDiffuse, uv ); gl_FragColor = vec4(texture2D( tDiffuse, uv + off ).r, base.g, texture2D( tDiffuse, uv - off ).b, base.a);
      gl_FragColor.rgb += vec3(0.9, 0.95, 1.0) * wBand * 0.07;
      // anamorphic lens streaks: the hottest highlights smear into thin horizontal flares
      if (uStreak > 0.01) { vec3 st = vec3(0.0); for (int i = 1; i <= 6; i++) { float fi = float(i), o = fi * fi * 3.6 / uRes.x, w = 1.0 - fi / 7.0;
          st += (max(texture2D(tDiffuse, uv + vec2(o, 0.0)).rgb - 1.3, 0.0) + max(texture2D(tDiffuse, uv - vec2(o, 0.0)).rgb - 1.3, 0.0)) * w; }
        float sl = dot(st, vec3(0.33)); gl_FragColor.rgb += mix(st, vec3(sl) * vec3(0.45, 0.75, 1.0), 0.6) * 0.09 * uStreak; }
      // tilt-shift: the far and near edges of the view go soft, so the arena reads like a toy diorama
      float tb = uTilt * smoothstep(0.3, 0.5, abs(vUv.y - 0.5));
      if (tb > 0.02) { vec2 px = tb * 2.4 / uRes; vec4 acc = gl_FragColor * 2.0;
        acc += texture2D(tDiffuse, vUv + px * vec2(2.0, 0.0)); acc += texture2D(tDiffuse, vUv - px * vec2(2.0, 0.0));
        acc += texture2D(tDiffuse, vUv + px * vec2(0.0, 2.0)); acc += texture2D(tDiffuse, vUv - px * vec2(0.0, 2.0));
        acc += texture2D(tDiffuse, vUv + px * vec2(1.4, 1.4)); acc += texture2D(tDiffuse, vUv - px * vec2(1.4, 1.4));
        acc += texture2D(tDiffuse, vUv + px * vec2(1.4, -1.4)); acc += texture2D(tDiffuse, vUv - px * vec2(1.4, -1.4));
        gl_FragColor = acc / 10.0; }
      // clarity: a light luminance-only unsharp mask so silhouettes, ink lines and floor detail read crisply
      if (uClar > 0.01 && tb < 0.3) { vec2 px = 1.25 / uRes; vec3 bl = (texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb) * 0.25;
        float dl = clamp(dot(min(gl_FragColor.rgb, vec3(2.0)) - min(bl, vec3(2.0)), vec3(0.2126, 0.7152, 0.0722)), -0.18, 0.18); gl_FragColor.rgb += dl * uClar; }`);
  fs = fs.replace('// color space', `{ vec3 c = clamp(gl_FragColor.rgb, 0.0, 1.0); float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, uSat * (1.0 - uDead * 0.75)); c = (c - 0.5) * uCon + 0.5; c *= mix(uLift, uGain, smoothstep(0.08, 0.75, l));
        float v = smoothstep(0.85, 0.18, r2 * (1.0 + uDmg * 0.6)); c *= mix(1.0 - uVig, 1.0, v);
        c *= uTint; c = mix(c, vec3(0.75, 0.04, 0.12), uDmg * 0.45 * (1.0 - v)); c += vec3(1.0, 0.3, 0.1) * uSurge * (1.0 - v) * 0.55; c = mix(c, c * vec3(1.1, 0.94, 0.84), uSurge * 0.6); c = mix(c, vec3(1.0), uPunch * 0.35);
        if (uImp > 0.01) { float l2 = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(c, l2 > 0.13 ? vec3(1.0, 0.96, 0.88) : vec3(0.06, 0.0, 0.14), uImp); } // impact frame
        c += (h12(vUv * uRes + uT) - 0.5) / 255.0 + (h12(vUv * uRes * 0.5 + uT * 3.1) - 0.5) * uGrain * (1.0 - l * 0.6); gl_FragColor.rgb = clamp(c, 0.0, 1.0); }
      // color space`);
  P.material.fragmentShader = fs; P.material.needsUpdate = true;
}
R3.grade = function (dt) {
  const U = R3.out && R3.out.uniforms; if (!U) return; const me = G.on && G.me;
  U.uT.value = (U.uT.value + 1.37) % 97; U.uRes.value.set(VW, VH);
  const dead = me && !me.alive && !G.over ? 1 : 0; U.uDead.value += (dead - U.uDead.value) * Math.min(1, dt * 3);
  const low = me && me.alive ? clamp(1 - me.hp / me.maxHp / 0.3, 0, 1) * (0.25 + Math.sin(G.t * 6) * 0.08) : 0;
  U.uDmg.value = me ? Math.min(1, Math.max(G.dmgFlash || 0, low)) : 0;
  U.uPunch.value = G.supCine && G.supCine.t < 0.25 ? (1 - G.supCine.t / 0.25) * 0.8 : Math.max(0, U.uPunch.value - dt * 4);
  G.impact = Math.max(0, (G.impact || 0) - (R3.rdt || dt) * 7); U.uImp.value = G.on && shakeK() > 0 ? clamp(G.impact * 1.7 - 0.25, 0, 1) : 0;
  U.uAb.value = R3.q > 0 ? 0.0012 : 0; U.uStreak.value = R3.q > 1 ? 1 : 0; U.uGrain.value = R3.q > 0 ? 0.018 : 0; U.uTilt.value = R3.q > 1 ? 1 : 0; U.uClar.value = R3.q > 1 ? 0.55 : R3.q > 0 ? 0.35 : 0;
  U.uAsp.value = VW / Math.max(1, VH); { const sv = G.on ? G.surgeV || 0 : 0; U.uSurge.value = sv * (0.6 + 0.4 * Math.max(R3.beatV || 0, 0.5 + 0.5 * Math.sin(G.t * 7.2)) ); }
  for (let i = 0; i < 4; i++) { const w = R3.waves[i], u = U.uW.value[i]; if (!w || w.t >= w.life) { u.w = 0; continue; }
    w.t += dt; const f = Math.min(1, w.t / w.life); u.set(w.u, w.v, w.r0 + (w.r1 - w.r0) * (1 - (1 - f) * (1 - f)), w.s * (1 - f) * (1 - f)); if (!(Number.isFinite(u.x) && Number.isFinite(u.y) && Number.isFinite(u.z) && Number.isFinite(u.w))) { u.set(0, 0, 0, 0); w.t = w.life; } }
  // a single NaN in a post-processing uniform turns the whole frame black: never let one through
  for (const k of ['uSat', 'uCon', 'uVig', 'uAb', 'uDmg', 'uDead', 'uPunch', 'uTilt', 'uImp', 'uSurge']) if (U[k] && !Number.isFinite(U[k].value)) U[k].value = k === 'uSat' ? 1.03 : k === 'uCon' ? 1.07 : 0;
};
// a screen-space shockwave from world point (x, y): strength s (~0.3 small blast .. 1 super), radius r1 in screen heights
R3.waves = [];
// paint a lasting mark on the battle-scar layer: 'blast' scorch, 'rubble' from a shattered wall, 'ko' small burn
R3.scar = function (x, y, r, kind, col) {
  const g = R3.scarG; if (!g || !G.on) return; const k = R3.scarK, X = x * k, Y = y * k, Rr = Math.max(2, r * k);
  if (kind === 'rubble') {
    const gr = g.createRadialGradient(X, Y, 0, X, Y, Rr); gr.addColorStop(0, 'rgba(40,24,52,0.62)'); gr.addColorStop(1, 'rgba(40,24,52,0)'); g.fillStyle = gr; g.beginPath(); g.arc(X, Y, Rr, 0, TAU); g.fill();
    const cs = Array.isArray(col) ? col : [col || '#a48ad8']; for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, d = Math.random() * Rr * 0.8, s = 0.6 + Math.random() * 1.6; g.fillStyle = hexA(cs[i % cs.length], 0.85); g.beginPath(); g.ellipse(X + Math.cos(a) * d, Y + Math.sin(a) * d, s * 1.3, s, a, 0, TAU); g.fill(); }
  } else {
    const dark = kind === 'ko' ? 0.55 : 0.78, gr = g.createRadialGradient(X, Y, 0, X, Y, Rr); gr.addColorStop(0, `rgba(18,6,30,${dark})`); gr.addColorStop(0.5, `rgba(26,10,34,${dark * 0.75})`); gr.addColorStop(1, 'rgba(18,6,30,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(X, Y, Rr, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(14,4,24,0.5)'; g.lineWidth = 1; g.beginPath(); const n = kind === 'ko' ? 5 : 10;
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, a0 = Rr * (0.35 + Math.random() * 0.2), a1 = Rr * (0.9 + Math.random() * 0.6); g.moveTo(X + Math.cos(a) * a0, Y + Math.sin(a) * a0); g.lineTo(X + Math.cos(a) * a1, Y + Math.sin(a) * a1); } g.stroke();
    if (col) { g.fillStyle = hexA(col, 0.55); for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, d = Math.random() * Rr * 0.7; g.fillRect(X + Math.cos(a) * d, Y + Math.sin(a) * d, 1, 1); } }
  }
  R3.scarD = true;
};
R3.wave = function (x, y, s, r1, life) {
  if (!R3.ok || !R3.out || R3.q < 1 || !G.on || !(shakeK() > 0) || !Number.isFinite(x) || !Number.isFinite(y)) return; const p = R3.proj(x, 0.5, y); if (!p.ok || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
  let k = 0; for (let i = 0; i < 4; i++) { const w = R3.waves[i]; if (!w || w.t >= w.life) { k = i; break; } if (w.s * (1 - w.t / w.life) < R3.waves[k].s * (1 - R3.waves[k].t / R3.waves[k].life)) k = i; }
  R3.waves[k] = { u: p.x / VW, v: 1 - p.y / VH, t: 0, life: life || 0.7, s: Math.min(1.2, s), r0: 0.01, r1: r1 || 0.35 };
};
// blast ripple through the turf: a ring that flattens the tufts as it rolls outward
R3.gblast = function (x, y, r, s) {
  if (!R3.grass || !R3.gbL || !Number.isFinite(x) || !Number.isFinite(y)) return; const L = R3.gbL; if (L.length >= 4) { let k = 0; for (let i = 1; i < 4; i++) if (L[i].t / L[i].life > L[k].t / L[k].life) k = i; L.splice(k, 1); }
  L.push({ x: x / T, z: y / T, r: clamp(r / T * 2.6, 1.6, 7), s: clamp(s || 0.7, 0.2, 1.1), t: 0, life: clamp(0.45 + r / 400, 0.5, 1.1) });
};
// borrow the dimmest pooled light for a flash at (x, y) world px
R3.flash = function (x, y, hex, r, k) {
  if (!R3.ok || !R3.pl || R3.q < 2) return; let l = R3.pl[0]; for (const o of R3.pl) if (o.intensity < l.intensity) l = o;
  l.position.set(x / T, 1.3, y / T); l.color.set(hex); l.intensity = (k || 1) * clamp(r / 60, 0.6, 3) * 7; l.distance = clamp(r / T * 3.2, 3, 9);
};
// ---------- toy chunks: real 3D bits that tumble, bounce and settle (knockouts, crystals, crates) ----------
function mkChunks(W) {
  const mk = (g, N) => { const im = new TH3.InstancedMesh(g, mToon('#ffffff', { flatShading: true }), N); im.instanceMatrix.setUsage(TH3.DynamicDrawUsage); im.instanceColor = new TH3.InstancedBufferAttribute(new Float32Array(N * 3), 3); im.count = 0; im.castShadow = true; im.frustumCulled = false; W.add(im); return { im, L: [], N }; };
  R3.ck = [mk((() => { const g = new TH3.IcosahedronGeometry(0.62, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.7 + hash3(p.getX(i) * 4, p.getY(i) * 4, p.getZ(i) * 4) * 0.6; p.setXYZ(i, p.getX(i) * k * 1.2, p.getY(i) * k * 0.75, p.getZ(i) * k); } g.computeVertexNormals(); return g; })(), 140), mk(new TH3.OctahedronGeometry(0.7, 0).scale(0.8, 1.5, 0.8), 90)]; R3.ckC = new TH3.Color();
}
// x, y world px; h height in tiles; cols palette; kind 0 = blocks, 1 = gems
R3.wallDmg = function (i, d) { const w = R3.wIdx && R3.wIdx.get(i); if (!w) return; w.aD.array[w.k] = d; w.aD.needsUpdate = true; w.aJ.array[w.k] = 1; w.aJ.needsUpdate = true; R3.wJ.add(w); };
R3.wTick = function (dt) { if (!R3.wJ || !R3.wJ.size) return; for (const w of R3.wJ) { const v = w.aJ.array[w.k] = Math.max(0, w.aJ.array[w.k] - dt * 7); w.aJ.needsUpdate = true; if (v <= 0) R3.wJ.delete(w); } };
R3.chunks = function (x, y, h, cols, n, pow, sz, kind) {
  const C = R3.ck && R3.ck[kind || 0]; if (!C || !R3.ok) return; if (R3.q < 1) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) { if (C.L.length >= C.N) C.L.shift(); const a = Math.random() * TAU, sp = (0.35 + Math.random() * 0.9) * pow;
    C.L.push({ x: x / T, y: h + Math.random() * 0.3, z: y / T, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 2.5 + Math.random() * pow * 1.4, rx: Math.random() * 6, rz: Math.random() * 6, wx: rnd(-14, 14), wz: rnd(-14, 14), s: sz * (0.55 + Math.random() * 0.8), c: cols[i % cols.length], t: 0, life: 1.5 + Math.random() * 0.9, b: 0 }); }
};
R3.confetti = function (x, y) {
  const C = R3.ck && R3.ck[0]; if (!C || !R3.ok) return; const cols = ['#ffd23a', '#30f0ff', '#ff3df2', '#ffffff', '#4dff9a'];
  for (let i = 0; i < 34; i++) { if (C.L.length >= C.N) C.L.shift(); const a = Math.random() * TAU, sp = 0.6 + Math.random() * 2.4;
    C.L.push({ x: x / T, y: 0.3, z: y / T, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 9 + Math.random() * 6, rx: Math.random() * 6, rz: Math.random() * 6, wx: rnd(-18, 18), wz: rnd(-18, 18), s: 0.07 + Math.random() * 0.07, c: cols[i % cols.length], t: 0, life: 2.4 + Math.random(), b: 0 }); }
};
R3.updChunks = function (dt) {
  if (!R3.ck) return; const m = G.map, mx = R3._m, q = R3._q, col = R3.ckC;
  for (const C of R3.ck) { const L = C.L, im = C.im; let k = 0;
    for (let i = 0; i < L.length; i++) { const c = L[i]; c.t += dt; if (c.t > c.life || c.y < -12) continue;
      c.vy -= 24 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.wx * dt; c.rz += c.wz * dt;
      const tx = Math.floor(c.x), tz = Math.floor(c.z), ground = tx >= 0 && tz >= 0 && tx < m.W && tz < m.H && m.t[tz * m.W + tx] !== 3, fl = c.s * 0.45;
      if (ground && c.y < fl && c.y > -0.4) { c.y = fl; if (c.vy < -2) { c.vy *= -0.36; c.vx *= 0.62; c.vz *= 0.62; c.wx *= 0.55; c.wz *= 0.55; } else { c.vy = 0; const f = Math.exp(-dt * 9); c.vx *= f; c.vz *= f; c.wx *= f; c.wz *= f; c.rx = lerp(c.rx, Math.round(c.rx / 1.5708) * 1.5708, 1 - f); c.rz = lerp(c.rz, Math.round(c.rz / 1.5708) * 1.5708, 1 - f); } }
      const sc = c.s * Math.min(1, (c.life - c.t) / 0.35, c.t / 0.05 + 0.4);
      q.setFromEuler(R3._e.set(c.rx, c.t * 0.5, c.rz)); mx.compose(R3._p.set(c.x, c.y, c.z), q, R3._s.setScalar(sc)); im.setMatrixAt(k, mx); const lc = lin(c.c); col.setRGB(lc[0], lc[1], lc[2]); im.setColorAt(k, col); L[k++] = c; }
    L.length = k; if (im.count || k) { im.count = k; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; } }
};
R3.quality = function (q) {
  R3.q = q; const r = R3.r; if (!r) return;
  r.shadowMap.enabled = q > 0; R3.key.castShadow = q > 0; R3.key.shadow.mapSize.set(q > 1 ? 2048 : 1024, q > 1 ? 2048 : 1024); R3.key.shadow.radius = q > 1 ? 2.6 : 1.6; if (R3.key.shadow.map) { R3.key.shadow.map.dispose(); R3.key.shadow.map = null; }
  const ms = R3.gl2 ? (q > 1 ? 4 : q > 0 ? 2 : 0) : 0;
  for (const t of [R3.comp.renderTarget1, R3.comp.renderTarget2]) if (t.samples !== ms) { t.samples = ms; t.dispose(); }
  if (R3.grass) R3.grass.visible = q > 0; R3.bloom.enabled = q > 0; if (R3.pl) for (const l of R3.pl) l.visible = q > 1; if (R3.pp) for (const l of R3.pp) l.visible = q > 1; R3.resize();
};
// warm shaders for the variant the game really draws: the scene renders into the composer's target (linear, no tone
// mapping), so compiling against the canvas would build different programs and leave the real ones to compile mid-play
R3.compileA = function () { const r = R3.r, prev = r.getRenderTarget(); try { if (R3.comp) r.setRenderTarget(R3.comp.readBuffer); return r.compileAsync ? r.compileAsync(R3.scene, R3.cam) : (r.compile(R3.scene, R3.cam), null); } finally { r.setRenderTarget(prev); } };
// stepping down mid-match: turning shadows off changes every lit material's shader, which used to freeze the game
// while ~15 programs recompiled. Compile the shadowless variants in the background first, then flip once they are ready.
R3.qDown = function (q) {
  const r = R3.r; if (R3.qBusy) return; const fin = () => { R3.qBusy = 0; if (R3.q !== q + 1 && R3.q !== q) return; R3.quality(q); R3.rs = 0.85; R3.resize(); };
  if (!(q === 0 && r.shadowMap.enabled && r.compileAsync && G.on)) return fin();
  R3.qBusy = 1; R3.bloom.enabled = false; if (R3.pl) for (const l of R3.pl) l.visible = false; if (R3.pp) for (const l of R3.pp) l.visible = false; // the cheap savings start right away
  let pr = null; try { r.shadowMap.enabled = false; R3.key.castShadow = false; pr = R3.compileA(); } catch (e) { pr = null; } finally { r.shadowMap.enabled = true; R3.key.castShadow = true; }
  if (pr) { pr.then(fin, fin); setTimeout(() => { if (R3.qBusy) fin(); }, 6000); } else fin();
};
// pixel ratio: capped by quality, then scaled down/up on the fly to hold the frame rate
R3.pr0 = function () { return Math.min(window.devicePixelRatio || 1, R3.q > 1 ? 1.5 : R3.q > 0 ? 1.25 : 1); };
R3.resize = function () {
  if (!R3.ok) return; const w = window.innerWidth, h = window.innerHeight;
  R3.r.setPixelRatio(Math.max(0.5, R3.pr0() * (R3.rs || 1)));
  R3.r.setSize(w, h, false); R3.cv.style.width = w + 'px'; R3.cv.style.height = h + 'px';
  R3.comp.setPixelRatio(R3.r.getPixelRatio()); R3.comp.setSize(w, h); R3.cam.aspect = w / h; R3.cam.updateProjectionMatrix();
};
// Frame-rate governor: first trims resolution in small steps (invisible at high DPI), then drops a
// quality tier (shadows / MSAA / bloom) if that isn't enough; climbs back when there's headroom.
R3.adapt = function (dt) {
  if (R3.noAuto) return;
  R3.fpsT += dt; R3.fpsN++; if (R3.fpsT < 1.2) return;
  const fps = R3.fpsN / R3.fpsT; R3.fpsT = 0; R3.fpsN = 0; R3.fps = fps;
  if (document.hidden || R3.warm-- > 0) return;
  if (fps < 50) {
    R3.good = 0; if (performance.now() - (R3.raiseT || -1e9) < 8000) R3.osc = Math.min(5, (R3.osc || 0) + 1); // we just stepped up and it didn't hold: wait longer next time
    if (R3.rs > 0.62) { R3.rs = Math.max(0.6, R3.rs * (fps < 35 ? 0.8 : 0.9)); R3.resize(); }
    else if (R3.q > 0) R3.qDown(R3.q - 1);
  } else if (fps > 57) {
    if (++R3.good >= 3 + (R3.osc || 0) * 3 && R3.rs < 1) { R3.rs = Math.min(1, R3.rs * 1.08); R3.resize(); R3.good = 0; R3.raiseT = performance.now(); }
  } else R3.good = 0;
};
R3.warm = 2; R3.good = 0;
R3.show = function (on) { if (R3.cv) R3.cv.style.display = on ? 'block' : 'none'; document.body.classList.toggle('in3d', !!on); };

// ---------- space backdrop (follows the camera so it reads as infinitely far) ----------
function buildSpace3() {
  const grp = new TH3.Group(), R = mulberry(77);
  // nebula sky
  const c = mkCanvas(1024, 512), g = c.getContext('2d'); const bg = g.createLinearGradient(0, 0, 0, 512); bg.addColorStop(0, '#120634'); bg.addColorStop(0.5, '#1c0b4a'); bg.addColorStop(1, '#07021a'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 512);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) { const x = R() * 1024, y = 120 + R() * 280, r = 60 + R() * 200, col = ['#7a2cff', '#ff3df2', '#2ad8ff', '#4a6bff', '#ff6a4a'][i % 5]; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, hexA(col, 0.22)); gr.addColorStop(1, hexA(col, 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); if (x < r) { g.save(); g.translate(1024, 0); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); } }
  for (let i = 0; i < 900; i++) { const x = R() * 1024, y = R() * 512, a = R(); g.fillStyle = `rgba(255,255,255,${a * a * 0.9})`; g.fillRect(x, y, R() < 0.06 ? 2 : 1, 1); }
  const tx = new TH3.CanvasTexture(c); tx.colorSpace = TH3.SRGBColorSpace; tx.mapping = TH3.EquirectangularReflectionMapping;
  const sky = new TH3.Mesh(new TH3.SphereGeometry(600, 48, 24), new TH3.MeshBasicMaterial({ map: tx, side: TH3.BackSide, depthWrite: false, fog: false, toneMapped: false })); sky.renderOrder = -10; grp.add(sky);
  // bright stars
  const n = 1400, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = R() * 2 - 1, a = R() * TAU, s = Math.sqrt(1 - u * u), rr2 = 500; pos[i * 3] = Math.cos(a) * s * rr2; pos[i * 3 + 1] = u * rr2; pos[i * 3 + 2] = Math.sin(a) * s * rr2; const cc = lin(['#ffffff', '#bfe6ff', '#ffd6f4', '#fff3c4'][i % 4]); const k = 0.6 + R() * 1.6; col[i * 3] = cc[0] * k; col[i * 3 + 1] = cc[1] * k; col[i * 3 + 2] = cc[2] * k; }
  const sg = new TH3.BufferGeometry(); sg.setAttribute('position', new TH3.BufferAttribute(pos, 3)); sg.setAttribute('color', new TH3.BufferAttribute(col, 3));
  { const ph = new Float32Array(n); for (let i = 0; i < n; i++) ph[i] = R(); sg.setAttribute('ph', new TH3.BufferAttribute(ph, 1)); }
  // twinkling soft stars: each one pulses on its own beat
  const stU = { uT: { value: 0 }, uPR: { value: Math.min(2, window.devicePixelRatio || 1) } };
  grp.add(new TH3.Points(sg, new TH3.ShaderMaterial({ uniforms: stU, transparent: true, depthWrite: false, blending: TH3.AdditiveBlending, fog: false,
    vertexShader: `attribute vec3 color; attribute float ph; varying vec3 vC; varying float vA; uniform float uT, uPR;
      void main() { vC = color; float tw = 0.55 + 0.45 * sin(uT * (1.2 + ph * 2.8) + ph * 40.0); vA = tw; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = (1.5 + ph * ph * 4.0) * (0.75 + tw * 0.45) * uPR; }`,
    fragmentShader: `varying vec3 vC; varying float vA; void main() { float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, r); a *= a; gl_FragColor = vec4(vC * (0.6 + vA), a * vA); }` })));
  // drifting nebula veil in front of the painted sky
  const nc = mkCanvas(1024, 512), ng = nc.getContext('2d'); ng.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 34; i++) { const x = R() * 1024, y = 150 + R() * 230, r = 40 + R() * 150, col = ['#b04dff', '#ff4fc8', '#30d8ff', '#6a7bff'][i % 4]; for (const dx of [-1024, 0, 1024]) { const gr = ng.createRadialGradient(x + dx, y, 0, x + dx, y, r); gr.addColorStop(0, hexA(col, 0.16)); gr.addColorStop(0.6, hexA(col, 0.05)); gr.addColorStop(1, hexA(col, 0)); ng.fillStyle = gr; ng.fillRect(x + dx - r, y - r, r * 2, r * 2); } }
  const ntx = new TH3.CanvasTexture(nc); ntx.colorSpace = TH3.SRGBColorSpace;
  const neb = new TH3.Mesh(new TH3.SphereGeometry(560, 48, 24), new TH3.MeshBasicMaterial({ map: ntx, side: TH3.BackSide, transparent: true, blending: TH3.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); neb.renderOrder = -9; neb.rotation.z = 0.12; grp.add(neb);
  // ringed planet
  const pc = mkCanvas(512, 256), pg = pc.getContext('2d'); for (let y = 0; y < 256; y++) { const v = Math.sin(y * 0.09) * 0.5 + Math.sin(y * 0.031 + 1) * 0.5; pg.fillStyle = mixHex('#3a1a8a', '#ff7ad8', clamp(0.5 + v * 0.45, 0, 1)); pg.fillRect(0, y, 512, 1); }
  const pt = new TH3.CanvasTexture(pc); pt.colorSpace = TH3.SRGBColorSpace;
  const planet = new TH3.Mesh(new TH3.SphereGeometry(70, 48, 32), new TH3.MeshStandardMaterial({ map: pt, roughness: 0.9, metalness: 0, fog: false, emissive: new TH3.Color('#1a0838'), emissiveIntensity: 0.6 }));
  planet.position.set(-230, -120, -330); planet.rotation.z = 0.35; grp.add(planet);
  const pr = new TH3.Mesh(new TH3.RingGeometry(92, 140, 96), new TH3.MeshBasicMaterial({ color: new TH3.Color('#ffb8f0'), transparent: true, opacity: 0.35, side: TH3.DoubleSide, fog: false, depthWrite: false })); pr.rotation.x = -1.2; pr.rotation.y = 0.3; planet.add(pr);
  const atm = new TH3.Sprite(new TH3.SpriteMaterial({ map: glowTex(), color: new TH3.Color('#b06bff'), blending: TH3.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0.8 })); atm.scale.set(200, 200, 1); planet.add(atm);
  const sun = new TH3.Sprite(new TH3.SpriteMaterial({ map: glowTex(), color: new TH3.Color('#ffd6a0'), blending: TH3.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); sun.position.set(260, 260, -420); sun.scale.set(180, 180, 1); grp.add(sun);
  // a little moon circling the ringed planet
  const moon = new TH3.Mesh(new TH3.IcosahedronGeometry(13, 2), new TH3.MeshStandardMaterial({ color: new TH3.Color('#bfc8ff'), roughness: 1, flatShading: true, fog: false, emissive: new TH3.Color('#2a2060'), emissiveIntensity: 0.7 })); grp.add(moon);
  // a ring megastructure hanging in the far sky: dark hull, a ring of running lights, spokes and a blazing hub
  const st = new TH3.Group(); st.position.set(200, 70, -400); st.rotation.set(1.05, -0.45, 0.2); grp.add(st);
  const hullM = new TH3.MeshStandardMaterial({ color: new TH3.Color('#3a2a6a'), metalness: 0.6, roughness: 0.5, fog: false, emissive: new TH3.Color('#1a0c44'), emissiveIntensity: 1 });
  st.add(new TH3.Mesh(new TH3.TorusGeometry(120, 4.5, 10, 160), hullM)); st.add(new TH3.Mesh(new TH3.TorusGeometry(112, 1.6, 6, 160), hullM));
  for (let i = 0; i < 4; i++) { const sp = new TH3.Mesh(new TH3.CylinderGeometry(1.2, 1.2, 230, 6), hullM); sp.rotation.z = i * Math.PI / 4; st.add(sp); }
  st.add(new TH3.Mesh(new TH3.IcosahedronGeometry(10, 1), hullM));
  const nL = 64, lights = new TH3.InstancedMesh(new TH3.BoxGeometry(3.2, 3.2, 10), new TH3.MeshBasicMaterial({ color: new TH3.Color('#30f0ff').multiplyScalar(2.5), fog: false, toneMapped: false }), nL), lm = new TH3.Matrix4(), lq = new TH3.Quaternion(), lz = new TH3.Vector3(0, 0, 1);
  for (let i = 0; i < nL; i++) { const a = i / nL * TAU; lq.setFromAxisAngle(lz, a); lm.compose(new TH3.Vector3(Math.cos(a) * 124, Math.sin(a) * 124, 0), lq, new TH3.Vector3(1, 1, 1)); lights.setMatrixAt(i, lm); lights.setColorAt(i, new TH3.Color(i % 8 === 0 ? '#ff3df2' : '#ffffff')); }
  st.add(lights);
  const hg = new TH3.Sprite(new TH3.SpriteMaterial({ map: glowTex(), color: new TH3.Color('#ff7ad8'), blending: TH3.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); hg.scale.set(80, 80, 1); st.add(hg);
  // slow convoys of light streaking across the far sky
  const lanes = []; for (let i = 0; i < 5; i++) { const m = new TH3.Sprite(new TH3.SpriteMaterial({ map: glowTex(), color: new TH3.Color(i % 2 ? '#ff7ad8' : '#7df6ff'), blending: TH3.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); m.scale.set(14, 3, 1); grp.add(m); lanes.push([m, R(), 0.3 + R() * 0.5, -60 + R() * 160, -360 - R() * 80]); }
  grp.userData.tick = t => { stU.uT.value = t; st.rotation.z = 0.2 + t * 0.01; hg.material.opacity = 0.5 + Math.sin(t * 1.7) * 0.15; for (const [m, ph, sp, y, z] of lanes) { const u = ((t * sp * 0.02 + ph) % 1); m.position.set(-420 + u * 840, y + u * 30, z); m.material.opacity = Math.sin(u * Math.PI); } neb.rotation.y = t * 0.006; planet.rotation.y = t * 0.03; const a = t * 0.09; moon.position.set(planet.position.x + Math.cos(a) * 150, planet.position.y + Math.sin(a) * 40, planet.position.z + Math.sin(a) * 150); moon.rotation.y = t * 0.2; };
  return grp;
}
let GLOWTX = null;
function glowTex() { if (GLOWTX) return GLOWTX; const c = mkCanvas(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return (GLOWTX = new TH3.CanvasTexture(c)); }

// ---------- arena ----------
// ---------- cartoon look shared by everything: toon bands + ink outlines ----------
let TOONG = null;
function toonGrad() {
  if (TOONG) return TOONG;
  const d = new Uint8Array([105, 105, 105, 255, 175, 175, 175, 255, 228, 228, 228, 255, 255, 255, 255, 255]);
  TOONG = new TH3.DataTexture(d, 4, 1, TH3.RGBAFormat); TOONG.minFilter = TOONG.magFilter = TH3.NearestFilter; TOONG.generateMipmaps = false; TOONG.needsUpdate = true; return TOONG;
}
// drifting cloud shadows: two octaves of value noise in world space, scrolled by the wind (floor and grass)
const CLOUD_FS = `varying vec2 vCW; uniform float uTime; uniform float uCloud;
float cH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cH(i), cH(i + vec2(1.0, 0.0)), f.x), mix(cH(i + vec2(0.0, 1.0)), cH(i + vec2(1.0, 1.0)), f.x), f.y); }
float cloudK() { vec2 p = vCW * 0.085 + vec2(uTime * 0.04, uTime * 0.022); float n = cN(p) * 0.65 + cN(p * 2.3 + 7.1) * 0.35; return smoothstep(0.42, 0.72, n); }
`;
function cloudify(m, key) {
  const prev = m.onBeforeCompile; m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); sh.uniforms.uTime = R3.uTime; sh.uniforms.uCloud = R3.uCloud;
    sh.vertexShader = 'varying vec2 vCW;\n' + sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
  { vec4 cw = vec4(position, 1.0);
#ifdef USE_INSTANCING
    cw = instanceMatrix * cw;
#endif
    vCW = (modelMatrix * cw).xz; }`);
    sh.fragmentShader = CLOUD_FS + sh.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor.rgb *= 1.0 - cloudK() * uCloud;\n#include <dithering_fragment>'); };
  return m;
}
// x-ray: world meshes standing between the camera and a pilot you can see dissolve into an ordered dither,
// so a low camera can hug the walls and bushes without ever losing sight of the fight
R3.uXP = { value: [0, 1, 2, 3, 4].map(() => new TH3.Vector4()) }; R3.uCP = { value: new TH3.Vector3() };
const XRAY_FS = `uniform vec4 uXP[5]; uniform vec3 uCP; varying vec3 vXW;
float xB2(vec2 p) { return mod(2.0 * p.x + 3.0 * p.y, 4.0); }
float xBayer(vec2 f) { vec2 p = mod(floor(f), 4.0); return (4.0 * xB2(mod(p, 2.0)) + xB2(floor(p * 0.5))) / 16.0; }
float xrayK() { float k = 0.0;
  for (int i = 0; i < 5; i++) { vec4 p = uXP[i]; if (p.w <= 0.0) continue; vec3 d = p.xyz - uCP; float L = length(d); vec3 n = d / L; float t = dot(vXW - uCP, n);
    if (t > L - 0.45) continue; float r = length(vXW - uCP - n * t), rad = 0.05 + 1.05 * t / L;
    k = max(k, (1.0 - smoothstep(rad * 0.55, rad, r)) * p.w * smoothstep(0.25, 0.6, t / L)); }
  return k; }
`;
function xray(m, key) {
  const prev = m.onBeforeCompile, pk = m.customProgramCacheKey && m.customProgramCacheKey !== TH3.Material.prototype.customProgramCacheKey ? m.customProgramCacheKey() : '';
  m.customProgramCacheKey = () => pk + key;
  m.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); sh.uniforms.uXP = R3.uXP; sh.uniforms.uCP = R3.uCP;
    sh.vertexShader = 'varying vec3 vXW;\n' + sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
  { vec4 xw = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
    xw = instanceMatrix * xw;
#endif
    vXW = (modelMatrix * xw).xyz; }`);
    sh.fragmentShader = XRAY_FS + sh.fragmentShader.replace('void main() {', 'void main() {\n\t{ float xk = xrayK(); if (xk * 0.97 > xBayer(gl_FragCoord.xy) + 0.02) discard; }'); };
  return m;
}
// realistic shading for the whole world: physically based, rough and non-metallic unless told otherwise
function mToon(c, o) { const q = Object.assign({ color: new TH3.Color(c) }, o || {}); for (const k of ['roughness', 'metalness', 'envMapIntensity', 'roughnessMap', 'metalnessMap', 'envMap']) delete q[k]; if (!q.gradientMap) q.gradientMap = toonGrad(); return new TH3.MeshToonMaterial(q); }
const SWAY = '\n\t{ float sw = sin(uTime * 1.7 + instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 1.3) + iW * sin(uTime * 24.0 + instanceMatrix[3].z * 3.0) * 2.4; transformed.x += sw * 0.05 * max(0.0, position.y - 0.1); transformed.z += cos(uTime * 1.3 + instanceMatrix[3].x) * 0.035 * max(0.0, position.y - 0.1); }';
// inverted-hull ink for world meshes; the foliage version sways and vanishes while a bush is see-through
function inkW(w, sway) {
  const m = new TH3.MeshBasicMaterial({ color: 0x1a0f3a, side: TH3.BackSide }); // cartoon ink outline
  m.onBeforeCompile = s => {
    if (sway) s.uniforms.uTime = R3.uTime;
    s.vertexShader = (sway ? 'uniform float uTime;\nattribute float iA;\nattribute float iW;\n' : '') + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * ' + w.toFixed(3) + ';' + (sway ? SWAY + '\n\tif (iA < 0.9) transformed *= 0.0;' : ''));
  };
  m.customProgramCacheKey = () => 'inkw' + w + (sway ? 's' : ''); return m;
}
function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function stripGeo(g) { for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); return TH3.BufferGeometryUtils.mergeVertices(g); }
function colorBy(g, fn) { const p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const c = lin(fn(p.getX(i), p.getY(i), p.getZ(i), n ? n.getY(i) : 0)); col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; } g.setAttribute('color', new TH3.BufferAttribute(col, 3)); return g; }
function paintGeo(g, c, e) { // flat vertex colour (+ optional brightness boost for glowing bits)
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.index) g = TH3.BufferGeometryUtils.mergeVertices(g);
  const n = g.attributes.position.count, col = new Float32Array(n * 3), l = lin(c), k = e || 1; for (let i = 0; i < n; i++) { col[i * 3] = l[0] * k; col[i * 3 + 1] = l[1] * k; col[i * 3 + 2] = l[2] * k; }
  g.setAttribute('color', new TH3.BufferAttribute(col, 3)); return g;
}
function mergeP(list) { return TH3.BufferGeometryUtils.mergeGeometries(list, false); }
// lumpy faceted boulder block with a mossy cap
function rockGeo(th, seed) {
  let g = stripGeo(new TH3.BoxGeometry(0.94, 0.84, 0.94, 2, 2, 2)); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = (a) => (hash3(x * 3 + seed, y * 3 + a, z * 3) - 0.5);
    const top = y > 0.4, bot = y < -0.4, edge = (Math.abs(x) > 0.4) + (Math.abs(z) > 0.4) + (top || bot);
    const k = edge >= 2 ? 0.86 : 1; p.setXYZ(i, x * k + h(1) * 0.1, bot ? y : y + h(2) * 0.09 - (edge >= 3 ? 0.05 : 0), z * k + h(3) * 0.1); }
  g.translate(0, 0.42, 0); g.computeVertexNormals();
  const cap = th.top, a = th.front, b = th.side;
  return colorBy(g, (x, y, z, ny) => ny > 0.55 && y > 0.6 ? cap : mixHex(b, a, clamp(y / 0.8, 0, 1)));
}
// three wall styles: rock runs, supply crates breaking them up, and lone giant mushrooms
function wallGeos(th) {
  const acc = '#9a7448', dark = '#4a3a2a';
  const RB = (w, h, d, r, y) => new TH3.RoundedBoxGeometry(w, h, d, 1, r).translate(0, y, 0), BX = (w, h, d, x, y, z) => new TH3.BoxGeometry(w, h, d).translate(x, y, z);
  const posts = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) posts.push(paintGeo(BX(0.14, 0.86, 0.14, sx * 0.42, 0.43, sz * 0.42), dark));
  const crate = mergeP([paintGeo(RB(0.88, 0.8, 0.88, 0.05, 0.4), mixHex(acc, '#ffffff', 0.12)), ...posts, paintGeo(BX(0.9, 0.12, 0.9, 0, 0.82, 0), dark), paintGeo(RB(0.7, 0.06, 0.7, 0.02, 0.89), mixHex(acc, '#ffffff', 0.45)), paintGeo(BX(0.9, 0.1, 0.9, 0, 0.36, 0), mixHex(acc, '#5a2a10', 0.35))]);
  const stem = paintGeo(new TH3.CylinderGeometry(0.2, 0.27, 0.74, 10).translate(0, 0.37, 0), '#fff0d8');
  const capG = new TH3.SphereGeometry(0.5, 14, 7, 0, TAU, 0, Math.PI / 2); capG.scale(1, 0.62, 1); capG.translate(0, 0.62, 0);
  const capC = paintGeo(capG, th.bush[1]); const rimC = paintGeo(new TH3.CylinderGeometry(0.5, 0.42, 0.08, 14).translate(0, 0.6, 0), mixHex(th.bush[1], '#1b1035', 0.35));
  const dots = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3, r = i % 2 ? 0.3 : 0.2, d = new TH3.SphereGeometry(0.07, 8, 5); d.scale(1, 0.45, 1); d.translate(Math.cos(a) * r, 0.62 + Math.sqrt(Math.max(0, 0.25 - r * r)) * 0.62 + 0.01, Math.sin(a) * r); dots.push(paintGeo(d, '#ffffff')); }
  const conc = mixHex(th.front, '#9a968c', 0.5), concD = mixHex(th.side, '#55524b', 0.4);
  const mush = mergeP([paintGeo(RB(0.8, 0.86, 0.8, 0.04, 0.43), conc), paintGeo(BX(0.84, 0.07, 0.84, 0, 0.14, 0), concD), paintGeo(BX(0.82, 0.05, 0.82, 0, 0.62, 0), '#6b6e73'), paintGeo(RB(0.86, 0.06, 0.86, 0.02, 0.88), mixHex(conc, '#ffffff', 0.12))]); void stem; void capC; void rimC; void dots;
  return [[rockGeo(th, 1), rockGeo(th, 7), rockGeo(th, 13)], crate, mush];
}
// floating island chunk: grassy top, lumpy rock underside (menus + background scenery)
function islandGeo(th, r, depth, seed) {
  let top = stripGeo(new TH3.CylinderGeometry(r, r * 0.97, 0.3, 22, 1)); top.translate(0, -0.15, 0); top.computeVertexNormals();
  colorBy(top, (x, y) => y > -0.02 ? th.a : th.line);
  let un = stripGeo(new TH3.ConeGeometry(r * 0.96, depth, 16, 4)); un.rotateX(Math.PI); un.translate(0, -0.3 - depth / 2, 0);
  const p = un.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y > -0.31) continue; const k = 1 + (hash3(x + seed, y, z) - 0.5) * 0.45; p.setXYZ(i, x * k, y + (hash3(z, x + seed, y) - 0.5) * 0.25, z * k); }
  un.computeVertexNormals(); colorBy(un, (x, y) => mixHex(th.dirt[0], th.dirt[1], clamp((-y - 0.3) / depth, 0, 1)));
  return mergeP([top, un]);
}
// bushes: alien puffball flora with glowing bulbs
// one grass tuft: a few tapered blades fanned around the centre, tinted dark at the root and bright at the tip
function tuftGeo(th) {
  const frost = (c => c[2] >= c[0] && c[0] + c[1] + c[2] > 1.6)(lin(th.a)), P = [], C = [], N = [], I = [], lo = lin(frost ? mixHex(th.side, '#5a7088', 0.5) : mixHex(mixHex(th.line, th.dirt[1], 0.35), th.a, 0.1)), mid = lin(frost ? mixHex(th.line, '#9fb4c8', 0.4) : th.a), hi = lin(frost ? '#f4f8ff' : mixHex(th.a, '#e4ff9c', 0.42)), R = mulberry(5);
  for (let b = 0; b < 7; b++) {
    const a = b / 7 * TAU + R() * 0.9, h = 0.18 + R() * 0.2, w = 0.03 + R() * 0.018, lean = 0.06 + R() * 0.1, ca = Math.cos(a), sa = Math.sin(a), rr = R() * 0.07, ox = ca * rr, oz = sa * rr, v0 = P.length / 3, tip = 0.75 + R() * 0.35;
    const pt = (u, t) => { const ww = w * (1 - t * t * 0.95) * (t < 0.15 ? 0.85 + t : 1), y = h * t, l = lean * t * t; P.push(ox + ca * l - sa * ww * u, y, oz + sa * l + ca * ww * u); N.push(ca * 0.3, 1, sa * 0.3);
      const c = t < 0.45 ? lo.map((x, i) => x + (mid[i] - x) * t / 0.45) : mid.map((x, i) => x + (hi[i] - x) * Math.min(1, (t - 0.45) / 0.55 * tip)); C.push(...c); };
    for (const t of [0, 0.33, 0.66]) { pt(-1, t); pt(1, t); } pt(0, 1);
    for (let k = 0; k < 2; k++) { const q = v0 + k * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } I.push(v0 + 4, v0 + 5, v0 + 6);
  }
  const g = new TH3.BufferGeometry(); g.setAttribute('position', new TH3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new TH3.Float32BufferAttribute(N, 3)); g.setAttribute('color', new TH3.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
function fernGeo(th) {
  const parts = [], R = mulberry(9), lo = lin(th.bush[1]), mid = lin(th.bush[0]), hi = lin(th.bush[2]);
  const puffs = []; for (let i = 0; i < 14; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 0.3, y = 0.14 + R() * 0.42 * (1 - d * 1.4); puffs.push([Math.cos(a) * d, y, Math.sin(a) * d, 0.13 + R() * 0.09]); }
  for (const [x, y, z, r] of puffs) {
    const g = new TH3.IcosahedronGeometry(r, 1); { const q = g.attributes.position; for (let j = 0; j < q.count; j++) { const k = 0.82 + hash3(q.getX(j) * 9 + x, q.getY(j) * 9 + y, q.getZ(j) * 9 + z) * 0.36; q.setXYZ(j, q.getX(j) * k, q.getY(j) * k, q.getZ(j) * k); } } g.computeVertexNormals(); g.scale(1, 0.85, 1); g.translate(x, y, z);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let j = 0; j < p.count; j++) { const f = clamp((p.getY(j) - 0.05) / 0.62, 0, 1), c = f < 0.5 ? [0, 1, 2].map(k => lo[k] + (mid[k] - lo[k]) * f * 2) : [0, 1, 2].map(k => mid[k] + (hi[k] - mid[k]) * (f - 0.5) * 2); col[j * 3] = c[0]; col[j * 3 + 1] = c[1]; col[j * 3 + 2] = c[2]; }
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.setAttribute('color', new TH3.BufferAttribute(col, 3)); parts.push(TH3.BufferGeometryUtils.mergeVertices(g));
  }
  return mergeP(parts);
}
// breakable crystal clusters
function crystalGeo(th) {
  const parts = []; [[0, 0, 0.18, 0.72, 0], [0.2, 0.1, 0.12, 0.48, 0.38], [-0.18, -0.08, 0.13, 0.52, -0.42], [0.05, -0.22, 0.1, 0.38, 0.22]].forEach(([x, z, r, h, tilt]) => {
    const c = new TH3.CylinderGeometry(r * 0.8, r, h, 6); c.translate(0, h / 2, 0); const tip = new TH3.ConeGeometry(r * 0.8, r * 1.7, 6); tip.translate(0, h + r * 0.85, 0);
    const m = mergeP([stripGeo(c), stripGeo(tip)]); m.rotateZ(tilt); m.translate(x, 0, z); parts.push(m); });
  const g = mergeP(parts); g.computeVertexNormals();
  return colorBy(g, (x, y) => mixHex(mixHex(th.crys, '#1b1035', 0.35), mixHex(th.crys, '#ffffff', 0.55), clamp(y / 0.9, 0, 1)));
}
// painted turf: two-tone mown checker, grass blades, flowers, pebbles, a stone plaza in the middle
function paintFloor(m, th, px) {
  const fc = mkCanvas(m.W * px, m.H * px), fg = fc.getContext('2d'), ec = mkCanvas(m.W * px, m.H * px), eg = ec.getContext('2d'), R = mulberry(m.seed * 7 + 3);
  eg.fillStyle = '#000'; eg.fillRect(0, 0, ec.width, ec.height);
  const cx = m.W / 2, cy = m.H / 2;
  // one continuous painted ground (no tile checker): base colour, then soft patches of lusher, drier and darker turf and bare earth
  fg.fillStyle = th.a; fg.fillRect(0, 0, fc.width, fc.height);
  const blob = (x, y, r, c, a) => { const gr = fg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, hexA(c, a)); gr.addColorStop(0.6, hexA(c, a * 0.55)); gr.addColorStop(1, hexA(c, 0)); fg.fillStyle = gr; fg.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const pal = [th.b, mixHex(th.a, th.line, 0.6), mixHex(th.a, '#f0eaa0', 0.28), mixHex(th.a, '#3a5a20', 0.25), mixHex(th.dirt[0], th.a, 0.35)];
  for (let i = 0; i < m.W * m.H * 0.9; i++) { const k = R() < 0.1 ? 4 : (R() * 4) | 0; blob(R() * fc.width, R() * fc.height, (0.5 + R() * 1.8) * px * (k === 4 ? 0.8 : 1), pal[k], k === 4 ? 0.5 : 0.38); }
  // worn trails: earth paths running from each base through the middle, where pilots always walk
  fg.save(); fg.lineCap = 'round'; fg.lineJoin = 'round';
  for (const [w, a] of [[0.95, 0.22], [0.5, 0.3]]) { fg.strokeStyle = hexA(mixHex(th.dirt[0], th.a, 0.25), a); fg.lineWidth = w * px; fg.beginPath();
    for (let y = 0; y <= m.H; y += 0.5) { const x = cx + Math.sin(y * 0.55 + m.seed) * 1.6 + Math.sin(y * 1.3) * 0.4; y ? fg.lineTo(x * px, y * px) : fg.moveTo(x * px, y * px); } fg.stroke(); }
  fg.restore();
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
    const v = m.t[y * m.W + x]; if (v === 3) continue;
    const X = x * px, Y = y * px, alt = ((x >> 1) + (y >> 1)) & 1, d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    const plaza = d < 2.3;
    void alt; if (plaza) continue;
    // blades
    for (let i = 0; i < 7; i++) { const bx = X + R() * px, by = Y + R() * px, h = 4 + R() * 5; fg.strokeStyle = R() < 0.5 ? hexA(th.line, 0.55) : hexA(mixHex(th.a, '#ffffff', 0.45), 0.55); fg.lineWidth = 2; fg.lineCap = 'round'; fg.beginPath(); fg.moveTo(bx, by); fg.lineTo(bx + (R() - 0.5) * 3, by - h); fg.stroke(); }
    const r = R();
    if (r < 0.07) { const fx = X + 10 + R() * (px - 20), fy = Y + 10 + R() * (px - 20), c = [th.bush[0], th.spore, '#ffffff', th.crys][(R() * 4) | 0]; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; fg.fillStyle = c; fg.beginPath(); fg.arc(fx + Math.cos(a) * 3.5, fy + Math.sin(a) * 3.5, 3, 0, TAU); fg.fill(); } fg.fillStyle = '#fff6b0'; fg.beginPath(); fg.arc(fx, fy, 2.4, 0, TAU); fg.fill(); }
    else if (r < 0.12) { const fx = X + 8 + R() * (px - 16), fy = Y + 8 + R() * (px - 16); fg.fillStyle = hexA(th.side, 0.55); fg.beginPath(); fg.ellipse(fx, fy + 1.5, 6, 3.5, 0, 0, TAU); fg.fill(); fg.fillStyle = mixHex(th.front, '#ffffff', 0.35); fg.beginPath(); fg.ellipse(fx, fy, 5.5, 3.5, 0, 0, TAU); fg.fill(); }
  }
  // broad soft colour drift so the turf reads as painted, not a flat checker
  fg.save(); fg.globalCompositeOperation = 'soft-light';
  for (let i = 0; i < m.W * m.H / 18; i++) { const x = R() * m.W * px, y = R() * m.H * px, r = (1.6 + R() * 3.4) * px, c = R() < 0.55 ? '#ffffff' : th.side, gr = fg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, hexA(c, 0.4)); gr.addColorStop(1, hexA(c, 0)); fg.fillStyle = gr; fg.fillRect(x - r, y - r, 2 * r, 2 * r); }
  fg.restore();
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (m.t[y * m.W + x] === 3) fg.clearRect(x * px, y * px, px, px);
  // the plaza: a round court of worn flagstones, grass creeping in at the joints
  { const pr = 2.3 * px, X = cx * px, Y = cy * px, st = mixHex(th.front, '#e8e0cc', 0.35); fg.save(); fg.beginPath(); fg.arc(X, Y, pr, 0, TAU); fg.clip();
    fg.fillStyle = mixHex(st, th.side, 0.35); fg.fillRect(X - pr, Y - pr, pr * 2, pr * 2);
    for (let ri = 0; ri < 3; ri++) { const r0 = ri * pr / 3, r1 = (ri + 1) * pr / 3, n = ri === 0 ? 1 : 6 + ri * 5;
      for (let k = 0; k < n; k++) { const a0 = k / n * TAU + ri, a1 = (k + 1) / n * TAU + ri, g = 3; fg.fillStyle = mixHex(st, R() < 0.5 ? '#ffffff' : th.side, R() * 0.25);
        fg.beginPath(); if (ri === 0) fg.arc(X, Y, r1 - g, 0, TAU); else { fg.arc(X, Y, r1 - g, a0 + 0.02, a1 - 0.02); fg.arc(X, Y, r0 + g, a1 - 0.02, a0 + 0.02, true); } fg.closePath(); fg.fill(); } }
    for (let i = 0; i < 60; i++) blob(X + (R() - 0.5) * pr * 2, Y + (R() - 0.5) * pr * 2, px * (0.15 + R() * 0.35), R() < 0.5 ? th.side : th.a, 0.3);
    fg.restore(); }
  // plaza ring
  for (const g2 of [fg, eg]) { g2.strokeStyle = g2 === eg ? hexA(th.neon, 0.7) : hexA('#ffffff', 0.55); g2.lineWidth = 4; g2.beginPath(); g2.arc(cx * px, cy * px, 2.3 * px, 0, TAU); g2.stroke(); g2.lineWidth = 2; g2.beginPath(); g2.arc(cx * px, cy * px, 1.2 * px, 0, TAU); g2.stroke(); }
  // lava cracks on the forge moon
  if (th.glow) { eg.strokeStyle = th.glow; fg.strokeStyle = mixHex(th.glow, '#ffffff', 0.2); for (let i = 0; i < m.W * m.H / 14; i++) { const x = R() * m.W * px, y = R() * m.H * px; if (m.t[((y / px) | 0) * m.W + ((x / px) | 0)] !== 0) continue; for (const g2 of [fg, eg]) { g2.lineWidth = 2.5; g2.beginPath(); g2.moveTo(x, y); let a = R() * TAU, xx = x, yy = y; for (let k = 0; k < 4; k++) { a += (R() - 0.5) * 1.4; xx += Math.cos(a) * 9; yy += Math.sin(a) * 9; g2.lineTo(xx, yy); } g2.stroke(); } } }
  // baked contact shade around walls, crystals and flora
  fg.save(); fg.shadowColor = 'rgba(20,6,40,0.7)'; fg.shadowBlur = px * 0.45;
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { const v = m.t[y * m.W + x]; if (v === 1) { fg.fillStyle = 'rgba(20,6,40,0.45)'; fg.beginPath(); fg.roundRect(x * px + 6, y * px + 6, px - 12, px - 12, px * 0.3); fg.fill(); } else if (v === 4) { fg.fillStyle = 'rgba(20,6,40,0.3)'; fg.beginPath(); fg.ellipse(x * px + px / 2, y * px + px * 0.58, px * 0.38, px * 0.3, 0, 0, TAU); fg.fill(); } else if (v === 2) { fg.fillStyle = 'rgba(20,6,40,0.28)'; fg.beginPath(); fg.arc(x * px + px / 2, y * px + px / 2, px * 0.42, 0, TAU); fg.fill(); } }
  fg.restore();
  return [fc, ec];
}
R3.buildWorld = function () {
  if (!R3.ok) return;
  const sc = R3.scene, G3 = geo();
  if (R3.world) { sc.remove(R3.world); const keep = new Set([...Object.values(GEO), ...Object.values(GEO.pil || {})]); R3.world.traverse(o => { if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); if (o.material && o.material.map && o.material.map !== GLOWTX) o.material.map.dispose(); }); }
  for (const v of R3.ents.values()) { v.root.parent && v.root.parent.remove(v.root); disposeView(v.root); } R3.ents.clear();
  const W = R3.world = new TH3.Group(); sc.add(W); mkChunks(W);
  const m = G.map, th = MG.th || THEMES.hunt, R = mulberry(m.seed * 7 + 3), mx = new TH3.Matrix4();
  // turf
  const [fc, ec] = paintFloor(m, th, 48);
  // team spawn zones: a glowing bay under each side's start, chevrons pointing into the fight
  if (G.mode !== 'orbit' && G.mode !== 'practice' && typeof spawnPts === 'function') { const SP = spawnPts(G.mode), px = 48, fg = fc.getContext('2d'), eg = ec.getContext('2d'), myT = G.me ? G.me.team : 0;
    for (const tm of [0, 1]) { const L = SP[tm]; if (!L || !L.length) continue; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of L) { x0 = Math.min(x0, q.x / T); x1 = Math.max(x1, q.x / T); y0 = Math.min(y0, q.y / T); y1 = Math.max(y1, q.y / T); }
      x0 -= 1.3; x1 += 1.3; y0 -= 1.1; y1 += 1.1; x0 = Math.max(0.1, x0); y0 = Math.max(0.1, y0); x1 = Math.min(m.W - 0.1, x1); y1 = Math.min(m.H - 0.1, y1);
      const col = tm === myT ? '#3aa0ff' : '#ff3d6e', X = x0 * px, Y = y0 * px, Wd = (x1 - x0) * px, Hd = (y1 - y0) * px, dir = (y0 + y1) / 2 > m.H / 2 ? -1 : 1;
      fg.save(); fg.fillStyle = hexA(col, 0.2); fg.beginPath(); fg.roundRect(X, Y, Wd, Hd, px * 0.4); fg.fill(); fg.setLineDash([px * 0.35, px * 0.2]); fg.lineWidth = 5; fg.strokeStyle = hexA(mixHex(col, '#ffffff', 0.4), 0.9); fg.stroke(); fg.restore();
      eg.save(); eg.lineWidth = 6; eg.strokeStyle = hexA(col, 0.85); eg.beginPath(); eg.roundRect(X, Y, Wd, Hd, px * 0.4); eg.stroke();
      for (let k = 0; k < 3; k++) { const cxp = X + Wd / 2, cyp = (dir < 0 ? Y : Y + Hd) + dir * (0.45 + k * 0.5) * px, w = px * 0.55; for (const g2 of [fg, eg]) { g2.fillStyle = hexA(g2 === eg ? col : mixHex(col, '#ffffff', 0.5), 0.75 - k * 0.2); g2.beginPath(); g2.moveTo(cxp - w, cyp - dir * w * 0.3); g2.lineTo(cxp, cyp + dir * w * 0.45); g2.lineTo(cxp + w, cyp - dir * w * 0.3); g2.lineTo(cxp + w, cyp - dir * w * 0.05); g2.lineTo(cxp, cyp + dir * w * 0.7); g2.lineTo(cxp - w, cyp - dir * w * 0.05); g2.closePath(); g2.fill(); } }
      eg.restore(); } }
  const ftx = new TH3.CanvasTexture(fc); ftx.colorSpace = TH3.SRGBColorSpace; ftx.anisotropy = 8; const etx = new TH3.CanvasTexture(ec); etx.colorSpace = TH3.SRGBColorSpace;
  const floor = new TH3.Mesh(new TH3.PlaneGeometry(m.W, m.H).rotateX(-Math.PI / 2), mToon('#ffffff', { map: ftx, emissiveMap: etx, emissive: new TH3.Color('#ffffff'), emissiveIntensity: 1.2, alphaTest: 0.5 }));
  floor.position.set(m.W / 2, 0, m.H / 2); floor.receiveShadow = true; R3.floorMat = floor.material; cloudify(floor.material, 'floorC'); stylize(floor.material, 'fl', { macro: 0.75, ao: 0, rim: 0, scale: 0.9 }); W.add(floor);
  // battle scars: a low-res transparent layer over the turf that keeps every scorch and rubble pile for the whole match
  { const SP = 16, c = mkCanvas(m.W * SP, m.H * SP); R3.scarC = c; R3.scarG = c.getContext('2d'); R3.scarK = SP / T; R3.scarD = false;
    R3.scarTx = new TH3.CanvasTexture(c); R3.scarTx.colorSpace = TH3.SRGBColorSpace;
    const sm = liftMat(new TH3.MeshBasicMaterial({ map: R3.scarTx, transparent: true, depthWrite: false }), 0.45);
    const sp = new TH3.Mesh(new TH3.PlaneGeometry(m.W, m.H).rotateX(-Math.PI / 2), sm); sp.position.set(m.W / 2, 0.004, m.H / 2); sp.renderOrder = 1; W.add(sp); }
  // the island underneath: earthy columns per tile, a grassy lip on the rim, rocks dangling below
  const cells = []; for (let i = 0; i < m.W * m.H; i++) if (m.t[i] !== 3) cells.push(i);
  const solid = (x, y) => x >= 0 && y >= 0 && x < m.W && y < m.H && m.t[y * m.W + x] !== 3;
  const slabG = colorBy(stripGeo(new TH3.BoxGeometry(1, 1, 1)).translate(0, -0.5, 0), (x, y) => mixHex(th.dirt[0], th.dirt[1], clamp(-y, 0, 1))); slabG.computeVertexNormals();
  const slabM = stylize(mToon('#ffffff', { vertexColors: true, flatShading: true }), 'sl', { macro: 0.6, ao: 0, rim: 0.3 });
  const slab = new TH3.InstancedMesh(slabG, slabM, cells.length);
  cells.forEach((i, k) => { const x = i % m.W, y = (i / m.W) | 0; let edge = !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1); const deep = edge ? 0.7 + hash3(x, y, 1) * 0.9 : 1.6 + hash3(x, y, 2) * 1.6; mx.makeScale(1, deep, 1).setPosition(x + 0.5, -0.045, y + 0.5); slab.setMatrixAt(k, mx); }); W.add(slab);
  const lips = [], hang = [];
  for (const i of cells) { const x = i % m.W, y = (i / m.W) | 0;
    if (!solid(x, y + 1)) lips.push([x + 0.5, y + 1, 1.04, 0.1]); if (!solid(x, y - 1)) lips.push([x + 0.5, y, 1.04, 0.1]); if (!solid(x + 1, y)) lips.push([x + 1, y + 0.5, 0.1, 1.04]); if (!solid(x - 1, y)) lips.push([x, y + 0.5, 0.1, 1.04]);
    if ((!solid(x, y + 1) || !solid(x + 1, y) || !solid(x - 1, y) || !solid(x, y - 1)) && hash3(x, y, 5) < 0.35) hang.push([x + 0.5, y + 0.5, 0.3 + hash3(x, y, 6) * 0.45]); }
  const lipM = new TH3.InstancedMesh(G3.cube, mToon(th.line), lips.length); lips.forEach(([x, z, w, d], k) => { mx.makeScale(w, 0.16, d).setPosition(x, -0.07, z); lipM.setMatrixAt(k, mx); }); W.add(lipM);
  const rockM = mToon('#ffffff', { vertexColors: true, flatShading: true }), hangG = colorBy(stripGeo(new TH3.DodecahedronGeometry(1, 0)), (x, y) => mixHex(th.dirt[1], th.dirt[0], clamp(y * 0.5 + 0.5, 0, 1))); hangG.computeVertexNormals();
  if (hang.length) { const hm = new TH3.InstancedMesh(hangG, rockM, hang.length); hang.forEach(([x, z, s], k) => { const sl = 1.3 + s * 3; R3._q.setFromEuler(R3._e.set(s * 7, s * 13, 0)); mx.compose(R3._p.set(x, -sl - 0.4, z), R3._q, R3._s.set(s, s * 1.6, s)); hm.setMatrixAt(k, mx); }); W.add(hm); }
  // floating scenery: little islands and tumbling rocks around the arena
  R3.floaters = []; worldR(W, m, th, R); R3.visInit(W, m);
  const isl = islandGeo(th, 1, 1.8, 3), nI = 9, im = new TH3.InstancedMesh(isl, mToon('#ffffff', { vertexColors: true, flatShading: true }), nI), ii = new TH3.InstancedMesh(isl, inkW(0.035), nI); ii.instanceMatrix = im.instanceMatrix;
  const iList = []; for (let i = 0; i < nI; i++) { const a = i / nI * TAU + R() * 0.4, d = Math.max(m.W, m.H) * 0.58 + 5 + R() * 18; iList.push({ x: m.W / 2 + Math.cos(a) * d, y: -3 - R() * 9, z: m.H / 2 + Math.sin(a) * d * 0.9, s: 1 + R() * 2.4, r: R() * 6, v: (R() - 0.5) * 0.06, bob: 0.4 }); }
  
  const rocks = new TH3.InstancedMesh(hangG, rockM, 26), rList = [];
  for (let i = 0; i < 26; i++) { const a = R() * TAU, d = Math.max(m.W, m.H) * 0.6 + 6 + R() * 28; rList.push({ x: m.W / 2 + Math.cos(a) * d, y: -4 - R() * 18 + (R() < 0.3 ? 8 : 0), z: m.H / 2 + Math.sin(a) * d * 0.9, s: 0.3 + R() * R() * 2.2, r: R() * 6, v: (R() - 0.5) * 0.5, bob: 0.3 }); }

  // dynamic tile meshes
  R3.wallG = wallGeos(th);
  R3.wallMat = mToon('#ffffff', { vertexColors: true, flatShading: true }); R3.inkW = inkW(0.045); R3.inkF = inkW(0.04, true);
  R3.crysGeo = crystalGeo(th); R3.crysMat = mToon('#ffffff', { vertexColors: true, flatShading: true, emissive: new TH3.Color(th.crys), emissiveIntensity: 0.3 });
  R3.tempMat = new TH3.MeshStandardMaterial({ color: new TH3.Color('#7dffef'), emissive: new TH3.Color('#30f0ff'), emissiveIntensity: 1.1, transparent: true, opacity: 0.55, roughness: 0.1 });
  R3.fernG = fernGeo(th);
  R3.fernMat = mToon('#ffffff', { vertexColors: true, emissive: new TH3.Color(th.bush[0]), emissiveIntensity: 0.08, transparent: true });
  R3.fernMat.onBeforeCompile = sh => { sh.uniforms.uTime = R3.uTime;
    sh.vertexShader = 'uniform float uTime; attribute float iA; attribute float iW; varying float vIA;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vIA = iA;' + SWAY);
    sh.fragmentShader = 'varying float vIA;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a *= vIA;'); };
  R3.fernMat.customProgramCacheKey = () => 'fern2';
  for (const [mt, k] of [[R3.wallMat, 'xw'], [R3.crysMat, 'xc'], [R3.inkW, 'xi'], [R3.fernMat, 'xf'], [R3.inkF, 'xif']]) xray(mt, k); wallCrackMat(R3.wallMat, 'cw'); wallCrackMat(R3.crysMat, 'cc');
  { const [cc, ck] = styCover(G.mode, th); stylize(R3.wallMat, 'w', { cover: cc, coverK: ck, ao: 0.42, macro: 0.75, rim: 0.4 }); stylize(R3.crysMat, 'c', { macro: 0.3, ao: 0.3, rim: 0.7 }); stylize(R3.fernMat, 'f', { cover: mixHex(th.bush[2], '#eef08a', 0.3), coverK: 0.5, ao: 0.5, macro: 0.7, rim: 0.55, scale: 1.4 }); }
  R3.tiles = new TH3.Group(); W.add(R3.tiles); R3.buildTiles();
  // god rays: soft slanted shafts of light drifting across the arena (faked with additive cards)
  R3.shafts = [];
  if (R3.q > 0) { const c = mkCanvas(64, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.35, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    const hg = g.createLinearGradient(0, 0, 64, 0); hg.addColorStop(0, 'rgba(0,0,0,1)'); hg.addColorStop(0.5, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = hg; g.fillRect(0, 0, 64, 256);
    const tx = new TH3.CanvasTexture(c); tx.colorSpace = TH3.SRGBColorSpace;
    for (let i = 0; i < 6; i++) { const mat = mAdd('#fff1c8', { map: tx, opacity: 0.045, side: TH3.DoubleSide, fog: false }); const sh = new TH3.Mesh(new TH3.PlaneGeometry(1, 1), mat);
      const w = 1.6 + R() * 2.4; sh.scale.set(w, 16, 1); sh.rotation.set(-0.35, 0.2, 0.5); const b = { m: sh, x: R() * m.W, z: R() * m.H, v: 0.15 + R() * 0.25, ph: R() * 9 }; sh.position.set(b.x, 6, b.z); sh.renderOrder = 25; W.add(sh); R3.shafts.push(b); } }
  // stadium floodlights: a light tower off each corner of the arena, its beam slowly sweeping the turf
  R3.towers = [];
  { const c = mkCanvas(8, 128), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = gr; g.fillRect(0, 0, 8, 128);
    const btx = new TH3.CanvasTexture(c), coneG = GEO.cone1 || (GEO.cone1 = new TH3.ConeGeometry(1, 1, 24, 1, true).translate(0, -0.5, 0)), pyM = mToon('#5d6168', { metalness: 0.6, roughness: 0.45 }), trM = mToon('#44474d', { metalness: 0.6, roughness: 0.5 }), hdM = mNeon('#fff6d8', 2.6);
    const cols = ['#fff1c8', '#fff1c8', '#fff1c8', '#fff1c8'];
    [[-1.6, -1.6], [m.W + 1.6, -1.6], [-1.6, m.H + 1.6], [m.W + 1.6, m.H + 1.6]].forEach(([x, z], i) => {
      const t = new TH3.Group(); t.position.set(x, 0, z); W.add(t); const hgt = 6.5;
      part(t, G3.cyl, pyM, 0.5, 0.5, 0.5, 0, -0.25, 0); part(t, G3.box, pyM, 0.26, hgt, 0.26, 0, hgt / 2, 0); for (let k = 1; k < 5; k++) part(t, G3.box, trM, 0.28, 0.06, 0.28, 0, k * hgt / 5, 0, false);
      const hd = new TH3.Group(); hd.position.set(0, hgt + 0.2, 0); t.add(hd); hd.lookAt(m.W / 2, 0, m.H / 2); part(hd, G3.box, pyM, 0.9, 0.5, 0.3, 0, 0, 0); for (const sx of [-0.22, 0.22]) part(hd, G3.cyl, hdM, 0.16, 0.06, 0.16, sx, 0, 0.16, false).rotation.x = Math.PI / 2;
      const bm = new TH3.Mesh(coneG, mAdd(cols[i], { map: btx, opacity: 0.07, side: TH3.DoubleSide, fog: false })); bm.renderOrder = 24; W.add(bm);
      R3.towers.push({ bm, hx: x, hy: hgt + 0.2, hz: z, ph: i * 1.7, sp: 0.18 + i * 0.03 }); });
  }
  // falls: the island's edge spills over into space in the biome's own liquid (water, lava, frost, slime or starlight)
  R3.falls = null;
  if (0) { const FALL = { hunt: ['#6ae4ff', 0], rush: ['#9affe8', 0], uplink: ['#e6f8ff', 0], orbit: ['#ffd28c', 0], raid: ['#ff7a2a', 1], skirmish: ['#b8a8ff', 1], duel: ['#ffb0e0', 0], swarm: ['#b6ff5a', 0], ball: ['#6ae4ff', 0], practice: ['#8affd0', 0] }[G.mode] || ['#6ae4ff', 0];
    const c = mkCanvas(64, 256), g = c.getContext('2d'); g.fillStyle = FALL[0]; g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 40; i++) { const x = Math.random() * 64, w = 2 + Math.random() * 5, y = Math.random() * 256, h = 30 + Math.random() * 90; g.fillStyle = i % 3 ? 'rgba(255,255,255,0.55)' : hexA(mixHex(FALL[0], '#1a0f3a', 0.35), 0.6); g.fillRect(x, y, w, h); g.fillRect(x, y - 256, w, h); }
    const tx = new TH3.CanvasTexture(c); tx.wrapS = tx.wrapT = TH3.RepeatWrapping; tx.colorSpace = TH3.SRGBColorSpace;
    const ac = mkCanvas(8, 128), ag = ac.getContext('2d'), agr = ag.createLinearGradient(0, 0, 0, 128); agr.addColorStop(0, '#ffffff'); agr.addColorStop(0.55, '#bbbbbb'); agr.addColorStop(1, '#000000'); ag.fillStyle = agr; ag.fillRect(0, 0, 8, 128); const atx = new TH3.CanvasTexture(ac);
    const fm = new TH3.MeshBasicMaterial({ map: tx, alphaMap: atx, transparent: true, depthWrite: false, side: TH3.DoubleSide, fog: false, toneMapped: !FALL[1], blending: FALL[1] ? TH3.AdditiveBlending : TH3.NormalBlending, opacity: FALL[1] ? 0.8 : 0.92 });
    const lipM2 = mAdd(mixHex(FALL[0], '#ffffff', 0.6), { opacity: 0.55 }), list = [], segs = [];
    const solid2 = (x, y) => x >= 0 && y >= 0 && x < m.W && y < m.H && m.t[y * m.W + x] !== 3;
    // runs along the four outer edges, with gaps
    const edge = (n, at, side) => { let i = 0; while (i < n) { if (at(i) && R() < 0.34) { const len = 1 + ((R() * 3) | 0); let j = i; while (j < n && j - i < len && at(j)) j++; segs.push([side, i, j - i]); i = j + 2; } else i++; } };
    edge(m.W, x => solid2(x, m.H - 1), 'S'); edge(m.W, x => solid2(x, 0), 'N'); edge(m.H, y => solid2(0, y), 'W'); edge(m.H, y => solid2(m.W - 1, y), 'E');
    for (const [side, i, n] of segs) { const hgt = 6 + R() * 5, pv = new TH3.Group(), pl = new TH3.Mesh(new TH3.PlaneGeometry(n - 0.1, hgt), fm); pl.renderOrder = 3; pl.position.y = -hgt / 2; pv.add(pl);
      // pivot on the lip and arc outward, so the cascade reads from the high gameplay camera too
      if (side === 'S') pv.position.set(i + n / 2, -0.02, m.H + 0.06); else if (side === 'N') pv.position.set(i + n / 2, -0.02, -0.06); else if (side === 'W') pv.position.set(-0.06, -0.02, i + n / 2); else pv.position.set(m.W + 0.06, -0.02, i + n / 2);
      pv.rotation.set(-0.55, { S: 0, N: Math.PI, W: -Math.PI / 2, E: Math.PI / 2 }[side], 0, 'YXZ');
      pl.geometry.attributes.uv.array.forEach((v, k, a) => { if (k % 2 === 0) a[k] = v * n * 0.5; }); W.add(pv);
      const lip = new TH3.Mesh(G3.box, lipM2); lip.scale.set(side === 'S' || side === 'N' ? n : 0.14, 0.07, side === 'S' || side === 'N' ? 0.14 : n); lip.position.set(pv.position.x, 0.01, pv.position.z); W.add(lip); list.push(pl); }
    R3.falls = { tx, list };
  }
  // the rim: light posts ring the arena edge every few tiles
  { const pts = []; for (let x = 1; x < m.W; x += 3) { if (m.t[(m.H - 1) * m.W + x] !== 3) pts.push([x, m.H + 0.25]); if (m.t[x] !== 3) pts.push([x, -0.25]); } for (let y = 2; y < m.H; y += 3) { if (m.t[y * m.W] !== 3) pts.push([-0.25, y]); if (m.t[y * m.W + m.W - 1] !== 3) pts.push([m.W + 0.25, y]); }
    if (0 && pts.length) { const pm = new TH3.InstancedMesh(GEO.post || (GEO.post = new TH3.CylinderGeometry(0.62, 0.7, 1, 8)), mToon('#2a2050'), pts.length), cm = new TH3.InstancedMesh(GEO.bulb || (GEO.bulb = new TH3.IcosahedronGeometry(1, 2)), mNeon(th.neon, 2), pts.length); pts.forEach(([x, z], k) => { mx.makeScale(0.16, 0.5, 0.16).setPosition(x, 0.2, z); pm.setMatrixAt(k, mx); mx.makeScale(0.11, 0.11, 0.11).setPosition(x, 0.5, z); cm.setMatrixAt(k, mx); }); pm.castShadow = true; W.add(pm); W.add(cm); } }
  // landmarks: giant crystal spires drifting out in the void, glowing in the biome's crystal colour
  R3.marks = [];
  if (0) { const cm = mToon('#ffffff', { vertexColors: true, flatShading: true, emissive: new TH3.Color(th.crys), emissiveIntensity: 0.45 }), ink = inkW(0.02);
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.6 + R() * 0.5, d = Math.max(m.W, m.H) * 0.75 + 10 + R() * 10, s = 4 + R() * 4, grp = new TH3.Group(); grp.position.set(m.W / 2 + Math.cos(a) * d, -6 - R() * 6, m.H / 2 + Math.sin(a) * d * 0.85);
      const msh = new TH3.Mesh(R3.crysGeo || crystalGeo(th), cm); msh.scale.setScalar(s); grp.add(msh); const o = new TH3.Mesh(msh.geometry, ink); o.scale.setScalar(s); grp.add(o);
      const rock = new TH3.Mesh(isl, mToon('#ffffff', { vertexColors: true, flatShading: true })); rock.scale.set(s * 0.55, s * 0.5, s * 0.55); grp.add(rock);
      const gl = new TH3.Sprite(new TH3.SpriteMaterial({ map: glowTex(), color: new TH3.Color(th.crys), blending: TH3.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.35, fog: false })); gl.scale.setScalar(s * 3.2); gl.position.y = s * 0.5; grp.add(gl);
      grp.rotation.y = R() * TAU; W.add(grp); R3.marks.push({ grp, y0: grp.position.y, ph: R() * 9 }); } }
  // big screens: a holo scoreboard hangs over each end of the arena
  R3.jumbo = null;
  if (0) { const c = mkCanvas(512, 256), tx = new TH3.CanvasTexture(c); tx.colorSpace = TH3.SRGBColorSpace; const sm = new TH3.MeshBasicMaterial({ map: tx, toneMapped: false, transparent: true, opacity: 0.94 }), list = [];
    for (const end of [0, 1]) { const grp = new TH3.Group(), sd = end ? 1 : -1, fz = G.flip ? Math.PI : 0; grp.position.set(end ? m.W + 4.6 : -4.6, 2.2, m.H * (end ? 0.62 : 0.38)); grp.rotation.set(-0.42, fz - sd * 0.55 * (G.flip ? -1 : 1), 0, 'YXZ'); grp.scale.setScalar(0.8); const scr = new TH3.Mesh(new TH3.PlaneGeometry(7, 3.5), sm); scr.position.z = 0.09; grp.add(scr);
      part(grp, G3.box, mToon('#241a48'), 7.5, 3.95, 0.16, 0, 0, 0); for (const sy of [-1, 1]) part(grp, G3.box, mNeon(th.neon, 1.6), 7.6, 0.07, 0.2, 0, sy * 2, 0, false); part(grp, G3.box, mToon('#241a48'), 0.24, 5, 0.24, 0, -4.2, -0.1);
      W.add(grp); list.push(grp); }
    R3.jumbo = { c, g: c.getContext('2d'), tx, list, key: '' }; }
  // living turf: thousands of instanced tufts that sway in the wind and part around pilots (all bending on the GPU)
  R3.grass = null;
  if (R3.q > 0 && !th.glow) {
    const spots = [], cx = m.W / 2, cy = m.H / 2, pads = m.pads || [], dens = R3.q > 1 ? 4 : 2;
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { if (m.t[y * m.W + x] !== 0 || Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < 2.5) continue;
      if (pads.some(p => Math.abs(p.x / T - x - 0.5) < 1 && Math.abs(p.y / T - y - 0.5) < 1)) continue;
      for (let k = 0; k < dens; k++) { const u = hash3(x, y, 20 + k), v = hash3(x, y, 40 + k); spots.push([x + 0.08 + u * 0.84, y + 0.08 + v * 0.84, 0.7 + hash3(x, y, 60 + k) * 0.75, hash3(x, y, 80 + k) * TAU]); } }
    if (spots.length) {
      const gm = mToon('#ffffff', { vertexColors: true, side: TH3.DoubleSide });
      const uP = R3.grassP = Array.from({ length: 8 }, () => new TH3.Vector4(0, 0, -99, 0)); const uB = R3.grassB = Array.from({ length: 4 }, () => new TH3.Vector4(0, 0, -99, 0)); R3.gbL = [];
      gm.onBeforeCompile = sh => { sh.uniforms.uTime = R3.uTime; sh.uniforms.uP = { value: uP }; sh.uniforms.uB = { value: uB }; sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', TH3.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
        sh.vertexShader = 'uniform float uTime; uniform vec4 uP[8]; uniform vec4 uB[4];\n' + sh.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
  { float hh = clamp(position.y / 0.3, 0.0, 1.2); hh *= hh;
    float gust = 0.6 + 0.4 * sin(uTime * 0.35 + mvPosition.x * 0.08);
    vec2 bend = vec2(sin(uTime * 1.9 + mvPosition.x * 0.7 + mvPosition.z * 0.45) * 0.6 + sin(uTime * 3.4 + mvPosition.z * 1.3) * 0.22, cos(uTime * 1.4 + mvPosition.x * 0.5) * 0.3) * 0.075 * gust;
    for (int i = 0; i < 8; i++) { vec2 d = mvPosition.xz - uP[i].xy; float l = length(d); bend += d / max(l, 0.05) * uP[i].w * smoothstep(0.8, 0.12, l) * 0.26; }
    for (int i = 0; i < 4; i++) { vec2 d = mvPosition.xz - uB[i].xy; float l = length(d); bend += d / max(l, 0.05) * uB[i].w * smoothstep(0.85, 0.0, abs(l - uB[i].z)); }
    mvPosition.xz += bend * hh; mvPosition.y -= dot(bend, bend) * hh * 1.6; }
  mvPosition = modelViewMatrix * mvPosition;
  gl_Position = projectionMatrix * mvPosition;`); };
      cloudify(gm, 'grass2c'); stylize(gm, 'g', { macro: 0.9, ao: 0, rim: 0.3, scale: 0.8 });
      const im = new TH3.InstancedMesh(tuftGeo(th), gm, spots.length); im.receiveShadow = true; im.castShadow = false;
      spots.forEach(([x, z, s, r], k) => { R3._q.setFromAxisAngle(R3._up, r); mx.compose(R3._p.set(x, 0, z), R3._q, R3._s.set(s, s * (0.85 + hash3(k, 3, 3) * 0.4), s)); im.setMatrixAt(k, mx); });
      W.add(im); R3.grass = im;
    }
  }
  // mode props
  R3.props = {};
  if (G.mode === 'uplink') { const p = new TH3.Group(); p.position.set(m.W / 2, 0, m.H / 2); part(p, G3.cyl, mToon('#3a3270'), 0.32, 1.2, 0.32, 0, 0.6, 0); const ring = part(p, G3.tor, mNeon('#30f0ff', 2.4), 0.5, 0.5, 0.5, 0, 1.5, 0, false); ring.rotation.x = Math.PI / 2; const core = part(p, G3.oct, mNeon('#30f0ff', 3), 0.22, 0.3, 0.22, 0, 1.55, 0, false); const beam = part(p, G3.beam, mAdd('#30f0ff', { opacity: 0.22, side: TH3.DoubleSide }), 0.16, 40, 0.16, 0, 20, 0, false); W.add(p); R3.props.up = { ring, core, beam }; }
  if (G.mode === 'rush') { const p = new TH3.Group(); p.position.set(m.W / 2, 0, m.H / 2); part(p, G3.cyl, mToon('#4a2a7a'), 0.75, 0.12, 0.75, 0, 0.06, 0); const ring = part(p, G3.tor, mNeon('#d06bff', 2), 0.75, 0.75, 0.75, 0, 0.13, 0, false); ring.rotation.x = Math.PI / 2; W.add(p); R3.props.rush = { ring }; }
  if (G.mode === 'orbit') { R3.props.storm = part(W, G3.beam, mAdd('#ff3d6e', { opacity: 0.16, side: TH3.DoubleSide }), 1, 7, 1, m.W / 2, 3.5, m.H / 2, false); }
  // jump pads: dark plate, glowing rim, bright core
  R3.props.pads = (m.pads || []).map(pd => { const p = new TH3.Group(); p.position.set(pd.x / T, 0, pd.y / T); part(p, G3.cyl, mToon('#2a2050'), 0.82, 0.1, 0.82, 0, 0.05, 0); const ring = part(p, G3.tor, mNeon('#7dffef', 1.3), 0.62, 0.62, 0.62, 0, 0.11, 0, false); ring.rotation.x = Math.PI / 2; const core = part(p, G3.cyl, mNeon('#3ab8b0', 0.55), 0.44, 0.04, 0.44, 0, 0.11, 0, false); W.add(p); return { ring, core, pd }; });
  // warp gates: a plinth, a standing neon ring on two pylons, and a glowing portal membrane
  R3.props.warps = (m.warps || []).map(w => { const p = new TH3.Group(); p.position.set(w.x / T, 0, w.y / T); part(p, G3.cyl, mToon('#241a48'), 0.9, 0.12, 0.9, 0, 0.06, 0); const base = part(p, G3.tor, mNeon(WARP_C, 1.2), 0.74, 0.74, 0.74, 0, 0.13, 0, false); base.rotation.x = Math.PI / 2;
    const gt = new TH3.Group(); p.add(gt); for (const sx of [-1, 1]) { part(gt, G3.box, mToon('#3a2a6a'), 0.18, 1.5, 0.24, sx * 0.66, 0.75, 0); part(gt, G3.box, mNeon(WARP_C, 0.9), 0.07, 1.1, 0.26, sx * 0.66, 0.78, 0, false); part(gt, G3.oct, mNeon('#ffffff', 1.4), 0.11, 0.16, 0.11, sx * 0.66, 1.62, 0, false); }
    const arch = part(gt, G3.tor, mNeon(WARP_C, 1.7), 0.56, 0.7, 1.6, 0, 1.12, 0); const mem = part(gt, G3.disc, mAdd(WARP_C, { opacity: 0.32, side: TH3.DoubleSide }), 0.52, 1, 0.66, 0, 1.12, 0, false); mem.rotation.x = Math.PI / 2;
    W.add(p); return { p, gt, base, arch, mem, w }; });
  // Comet Ball goals: a neon crossbar over each mouth, net strings behind it, glowing post caps
  R3.props.goals = G.mode === 'ball' ? [0, 1].map(gi => { const p = new TH3.Group(), z = gi === 0 ? 0.22 : m.H - 0.22, col = gi === 0 ? '#ff3d6e' : '#3aa0ff'; p.position.set(m.W / 2, 0, z);
    const bar = part(p, G3.box, mNeon(col, 1.5), 6.1, 0.16, 0.2, 0, 1.45, 0); for (const sx of [-3, 3]) { part(p, G3.box, mToon('#2a2050'), 0.22, 1.5, 0.22, sx, 0.75, 0); part(p, G3.sph, mNeon('#ffffff', 1.6), 0.16, 0.16, 0.16, sx, 1.55, 0, false); }
    const netM = mAdd(col, { opacity: 0.22 }); for (let i = -2.5; i <= 2.51; i += 0.5) part(p, G3.box, netM, 0.03, 1.4, 0.03, i, 0.7, 0, false); for (let k = 0; k < 4; k++) part(p, G3.box, netM, 6, 0.03, 0.03, 0, 0.25 + k * 0.33, 0, false);
    W.add(p); return { p, bar, gi }; }) : null; if (R3.ballM && R3.ballM.parent) R3.ballM.parent.remove(R3.ballM); R3.ballM = null; R3.ballTr = []; if (G.mode === 'ball') { R3.mkBall(); W.add(R3.ballM); }
  // pickups pool + light tint per biome
  R3.picks = new Map(); R3.ocM = null; R3.dcK = 0; R3.dcT = 0; R3.dcE = null; R3.dcX = null; R3.stT = null; R3.stK = null; if (ocOn()) R3.mkCache().visible = false; if (R3.beams && !R3.beams.length && R3._up) { R3.beam(0, 0, 0, 0, 1, 0, 0.1, '#ffffff', 1); R3.bi = 0; R3.beams[0].visible = false; } R3.hemi.color = new TH3.Color(mixHex('#dfe8ff', th.a, 0.15)); R3.hemi.groundColor = new TH3.Color(mixHex(th.dirt[1], '#2a1a5a', 0.4));
  if (R3.lb) { R3.key.color.copy(R3.lb.k); R3.fill.intensity = R3.lb.fi; } R3.lb = null; R3.lbOn = false; R3.fill.color = new TH3.Color('#ffffff'); G.mapDirty = false; const SK = R3.space.userData.paint ? R3.space.userData.paint(G.mode) : null;
  // biome white balance: pull a monochrome theme (all-blue moon, all-green garden) gently back toward neutral, so pilots and effects keep their own colours
  { const c = lin(th.a), mm = (c[0] + c[1] + c[2]) / 3; R3.wb = c.map(v => clamp(Math.pow(mm / Math.max(0.02, v), 0.17), 0.88, 1.1)); }
  // depth fog in the biome's own dusk colour instead of flat navy
  if (SK) { R3.scene.fog.color.set(mixHex(SK.h, SK.z, 0.2)); R3.scene.fog.density = 0.0105; } else R3.scene.fog.color.set(mixHex(th.dirt[1], '#0a0420', 0.55));
  // time of day: some matches play at golden hour or under a neon night instead of the usual bright noon
  if (SK) { const ni = !!SK.stars; R3.key.color.set(mixHex(SK.s, '#ffffff', 0.25)); R3.key.intensity = ni ? 0.55 : 1.4 + SK.e * 0.9; R3.key.color.set(mixHex(SK.s, '#fffaf0', 0.6)); R3.hemi.color.set(mixHex(SK.z, SK.h, 0.32)); R3.hemi.groundColor.set(mixHex(SK.g, '#3a2c1c', 0.45)); R3.hemi.intensity = ni ? 0.45 : 1.1;
    R3.styRim.value.set(mixHex(SK.h, '#ffffff', 0.35)); R3.styWarm.value.set(G.mode === 'uplink' ? '#dfe9ff' : ni ? '#c8d4ff' : mixHex(SK.s, '#fff0dc', 0.6));
    if (ni) { R3.key.color.set('#b4c8ff'); R3.key.intensity = 0.9; R3.hemi.color.set('#5a78b4'); R3.hemi.groundColor.set('#1c2232'); R3.hemi.intensity = 0.8; R3.styRim.value.set('#7a9ae0'); }
    R3.rim.color.set(mixHex(SK.h, '#ffffff', 0.4)); R3.rim.intensity = ni ? 0.5 : 0.4; R3.fill.color.set(SK.z); R3.fill.intensity = ni ? 0.25 : 0.18; if (R3.scene.environmentIntensity != null) R3.scene.environmentIntensity = ni ? 0.25 : 0.55; }
  // compile every shader the arena needs now, rather than hitching on the first frame something new appears
  if (R3.fx3Init() && !R3.f3.warm) { const F = R3.f3, wm = new TH3.Mesh(F.geo.dome, new TH3.ShaderMaterial({ vertexShader: FX3_VS, fragmentShader: FX3_SHELL, uniforms: { uC: { value: new TH3.Color() }, uA: { value: 0 }, uT: { value: 0 }, uM: { value: 0 } }, transparent: true, depthWrite: false, blending: TH3.AdditiveBlending, side: TH3.DoubleSide, toneMapped: false })); wm.position.y = -40; wm.frustumCulled = false; R3.scene.add(wm); F.warm = wm; } // the energy shader compiles with the map, not on the first super
  try { R3.cam.position.set(m.W / 2, 14, m.H / 2 + 8); R3.cam.lookAt(m.W / 2, 0, m.H / 2); R3.warming = (R3.compileA() || Promise.resolve()).catch(() => { }); } catch (e) { R3.warming = null; }
};
// the arena's big screens: live score, clock and a pulse when it changes
R3.jumboDraw = function () {
  const J = R3.jumbo, me = G.me; if (!J || !me) return; const md = MODES[G.mode] || { n: G.mode, c: '#ffd23a' };
  const sc = G.mode === 'orbit' ? 'PILOTS ' + G.ents.filter(e => e.type === 'b' && e.alive && !e.minion).length : G.mode === 'raid' ? (G.boss ? 'TITAN ' + Math.ceil(100 * G.boss.hp / G.boss.maxHp) + '%' : 'TITAN RAID') : (G.score[me.team] | 0) + ' : ' + (G.score[1 - me.team] | 0);
  const tm = Math.max(0, Math.ceil(G.time || 0)), clock = (tm / 60 | 0) + ':' + String(tm % 60).padStart(2, '0'), key = sc + clock + (G.over ? 'o' : '') + (G.cd > 0 ? 'c' : '');
  if (key === J.key && !(J.flash > 0)) return; if (J.sc != null && J.sc !== sc) J.flash = 1; J.sc = sc; J.key = key; J.flash = Math.max(0, (J.flash || 0) - 0.08);
  const g = J.g, W = 512, H = 256, gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2a1878'); gr.addColorStop(1, '#0d0628'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = hexA(md.c, 0.9); g.fillRect(0, 0, W, 46); g.fillStyle = '#0b0420'; g.font = '26px Bungee, "Russo One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(md.n.toUpperCase(), W / 2, 25);
  const big = G.over ? (G.result && G.result.res === 'win' ? 'VICTORY' : G.result && G.result.res === 'lose' ? 'DEFEAT' : 'DRAW') : G.cd > 0 ? 'GET READY' : sc;
  g.font = `${big.length > 9 ? 52 : 76}px Bungee, "Russo One", sans-serif`; g.lineWidth = 10; g.lineJoin = 'round'; g.strokeStyle = '#0b0420';
  if (!G.over && G.cd <= 0 && G.mode !== 'orbit' && G.mode !== 'raid') { const [a, b] = sc.split(' : '); g.strokeText(a, W / 2 - 90, 132); g.fillStyle = '#5ab8ff'; g.fillText(a, W / 2 - 90, 132); g.strokeText(b, W / 2 + 90, 132); g.fillStyle = '#ff5a80'; g.fillText(b, W / 2 + 90, 132); g.fillStyle = '#ffffff'; g.font = '50px Bungee, sans-serif'; g.fillText(':', W / 2, 128); }
  else { g.strokeText(big, W / 2, 132); g.fillStyle = '#ffd23a'; g.fillText(big, W / 2, 132); }
  if (G.mode !== 'orbit') { g.font = '30px "Russo One", sans-serif'; g.fillStyle = '#ffffff'; g.fillText(clock, W / 2, 210); }
  g.fillStyle = 'rgba(255,255,255,0.05)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
  if (J.flash > 0) { g.fillStyle = `rgba(255,255,255,${J.flash * 0.5})`; g.fillRect(0, 0, W, H); }
  J.tx.needsUpdate = true;
};
const WALL_H = 1.7; // cover stands well over a pilot's head
R3.buildTiles = function () {
  const grp = R3.tiles, m = G.map; while (grp.children.length) { const c = grp.children[0]; grp.remove(c); if (c.isInstancedMesh) c.dispose(); if (c.userData.ownG) c.geometry.dispose(); }
  R3.wIdx = new Map(); R3.wJ = new Set(); const dmgOf = i => (G.whp && G.whpM === m ? G.whp[i] : 0);
  const L = { 1: [], 2: [], 4: [], 5: [] }; for (let i = 0; i < m.W * m.H; i++) { const v = m.t[i]; if (L[v]) L[v].push(i); }
  const mx = new TH3.Matrix4(), q = new TH3.Quaternion(), sv = new TH3.Vector3(), pv = new TH3.Vector3(), up = new TH3.Vector3(0, 1, 0);
  // every solid thing gets an ink twin drawn from the same instance matrices
  const inst = (g, mat, list, fn, shadow, ink) => { if (!list.length) return null; const brk = mat === R3.wallMat || mat === R3.crysMat;
    if (brk) { g = g.clone(); const aD = new TH3.InstancedBufferAttribute(new Float32Array(list.length), 1), aJ = new TH3.InstancedBufferAttribute(new Float32Array(list.length), 1); g.setAttribute('iD', aD); g.setAttribute('iJ', aJ); list.forEach((i, k) => { aD.array[k] = dmgOf(i); R3.wIdx.set(i, { aD, aJ, k }); }); }
    const im = new TH3.InstancedMesh(g, mat, list.length); if (brk) im.userData.ownG = 1; list.forEach((i, k) => { fn(i % m.W, (i / m.W) | 0, k); im.setMatrixAt(k, mx); }); im.castShadow = shadow; im.receiveShadow = true; grp.add(im);
    if (ink) { const o = new TH3.InstancedMesh(g, ink, list.length); o.instanceMatrix = im.instanceMatrix; grp.add(o); } return im; };
  // pick a wall style per tile: lone blocks become giant mushrooms, some run tiles become crates
  const isW = (x, y) => x >= 0 && y >= 0 && x < m.W && y < m.H && m.t[y * m.W + x] === 1, V = [[], [], [], [], []];
  // styles are fixed when the map is first built, so a shattered wall never reshapes the walls around it
  if (R3.wsMap !== m) { R3.wsMap = m; R3.wStyle = new Uint8Array(m.W * m.H);
    for (const i of L[1]) { const x = i % m.W, y = (i / m.W) | 0, cnt = [isW(x, y - 1), isW(x + 1, y), isW(x, y + 1), isW(x - 1, y)].filter(Boolean).length, h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
      R3.wStyle[i] = cnt === 0 ? 4 : (h % 13 < 2 && cnt < 3) ? 3 : h % 3; } }
  for (const i of L[1]) V[R3.wStyle[i]].push(i);
  [0, 1, 2].forEach(k => inst(R3.wallG[0][k], R3.wallMat, V[k], (x, y) => { q.setFromAxisAngle(up, (((x * 7 + y * 3) & 3)) * Math.PI / 2); pv.set(x + 0.5, 0, y + 0.5); sv.set(1, (0.92 + hash3(x, y, 9) * 0.16) * WALL_H, 1); mx.compose(pv, q, sv); }, true, R3.inkW));
  inst(R3.wallG[1], R3.wallMat, V[3], (x, y) => { q.setFromAxisAngle(up, ((x + y) & 1) * Math.PI / 2); pv.set(x + 0.5, 0, y + 0.5); sv.set(1, WALL_H, 1); mx.compose(pv, q, sv); }, true, R3.inkW);
  inst(R3.wallG[2], R3.wallMat, V[4], (x, y) => { q.setFromAxisAngle(up, hash3(x, y, 4) * TAU); pv.set(x + 0.5, 0, y + 0.5); sv.setScalar(1.05 + hash3(x, y, 3) * 0.15); sv.y *= WALL_H; mx.compose(pv, q, sv); }, true, R3.inkW);
  R3.crysL = L[4].slice();
  inst(R3.crysGeo, R3.crysMat, L[4], (x, y) => { q.setFromAxisAngle(up, (x * 7 + y * 3) % 6); sv.setScalar(0.95 + ((x + y) % 3) * 0.08); sv.y *= 1.35; pv.set(x + 0.5, 0, y + 0.5); mx.compose(pv, q, sv); }, true, R3.inkW);
  inst(geo().box, R3.tempMat, L[5], (x, y) => mx.makeScale(0.94, 0.9 * WALL_H, 0.94).setPosition(x + 0.5, 0.45 * WALL_H, y + 0.5), false);
  R3.fern = null; R3.fernIdx = new Map();
  if (L[2].length) {
    const g2 = R3.fernG.clone(), ia = new Float32Array(L[2].length).fill(1); g2.setAttribute('iA', new TH3.InstancedBufferAttribute(ia, 1)); const iw = new Float32Array(L[2].length); g2.setAttribute('iW', new TH3.InstancedBufferAttribute(iw, 1)); R3.fernW = iw;
    R3.fern = inst(g2, R3.fernMat, L[2], (x, y, k) => { q.setFromAxisAngle(up, ((x * 13 + y * 7) % 10) * 0.6); sv.set(1.05, 0.9 + ((x * 3 + y) % 4) * 0.08, 1.05); pv.set(x + 0.5, 0, y + 0.5); mx.compose(pv, q, sv); R3.fernIdx.set(y * m.W + x, k); }, true, R3.inkF);
    R3.fernA = ia;
  }
};

// ---------- per-entity views ----------
function teamHex(e) { return e === G.me ? '#7dffef' : e.team === G.me.team ? '#3aa0ff' : '#ff3d6e'; }
function mkView(e) {
  const G3 = geo(), v = { root: new TH3.Group(), e };
  if (e.type === 'b') {
    const pal = palOf(e.def, e.skin); v.P = buildPilot(e.def, pal); v.P.rigS = 1.5; if (e.type === 'b' && v.P.mat.userData.uRim) v.P.mat.userData.uRim.value.set(mixHex(mixHex(pal.c2, '#ffffff', 0.25), teamCol(e), e === G.me ? 0.35 : 0.65)).multiplyScalar(0.8); v.P.seed = Math.random(); v.st = { die: 0, spawn: 0.001 }; v.root.add(v.P.root); v.pal = pal;
    v.ring = new TH3.Mesh(G3.ring, liftMat(new TH3.MeshBasicMaterial({ color: new TH3.Color(teamHex(e)), transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }), 0.45)); v.ring.position.y = 0.03; v.ring.scale.setScalar(1.25); v.ring.renderOrder = 6; v.root.add(v.ring);
    if (e === G.me) { const r2 = new TH3.Mesh(G3.ring, mAdd('#7dffef', { opacity: 0.35 })); r2.scale.setScalar(1.6); r2.position.y = 0.025; v.root.add(r2); }
    v.sup = new TH3.Group(); for (let i = 0; i < 3; i++) { const a = new TH3.Mesh(G3.arc, mAdd('#ffd23a', { opacity: 0.95 })); a.rotation.y = i * TAU / 3; a.scale.setScalar(1.5); v.sup.add(a); } v.sup.position.y = 0.04; v.root.add(v.sup);
    v.shield = new TH3.Mesh(G3.hex, mAdd('#ffd23a', { opacity: 0.22, side: TH3.DoubleSide })); v.shield.scale.set(0.75, 2.2, 0.75); v.shield.position.y = 1.05; v.root.add(v.shield);
    v.bubble = new TH3.Mesh(G3.sph, mAdd('#3ad7ff', { opacity: 0.16 })); v.bubble.scale.setScalar(1.15); v.bubble.position.y = 0.95; v.root.add(v.bubble);
    v.od = new TH3.Mesh(G3.torT, mAdd(pal.c2, { opacity: 0.9 })); v.od.scale.setScalar(0.8); v.od.position.y = 1.0; v.root.add(v.od);
  } else if (e.type === 'boss') { v.P = buildTitan(e); v.root.add(v.P.root); v.ring = new TH3.Mesh(G3.ring, mAdd(e.c1, { opacity: 0.7 })); v.ring.scale.setScalar(3.2); v.ring.position.y = 0.03; v.root.add(v.ring); }
  else if (e.type === 'crate') {
    const M = { a: mStd('#3fc28a', { metalness: 0.4, roughness: 0.35 }), b: mStd('#b8ffd8', { metalness: 0.3, roughness: 0.3 }), n: mNeon('#4dff9a', 2) };
    part(v.root, G3.box, M.a, 0.86, 0.5, 0.86, 0, 0.25, 0); part(v.root, G3.box, M.b, 0.9, 0.34, 0.9, 0, 0.62, 0); part(v.root, G3.box, M.n, 0.92, 0.06, 0.92, 0, 0.46, 0, false);
    v.gem = part(v.root, G3.oct, mNeon('#ffd23a', 2.4), 0.12, 0.18, 0.12, 0, 0.92, 0, false); v.flash = [M.a, M.b];
  } else if (e.type === 'd') {
    const c = e.col || '#30f0ff'; v.head = new TH3.Group(); v.head.position.y = 0.62; v.root.add(v.head);
    part(v.root, G3.cyl, mStd('#1a1040', { metalness: 0.8 }), 0.36, 0.14, 0.36, 0, 0.07, 0); part(v.root, G3.tor, mNeon(c, 2), 0.36, 0.36, 0.36, 0, 0.14, 0, false).rotation.x = Math.PI / 2;
    part(v.root, G3.cyl, mStd('#2a1f5a', { metalness: 0.6 }), 0.12, 0.5, 0.12, 0, 0.36, 0); part(v.head, G3.box, mStd('#3a2a7a', { metalness: 0.6 }), 0.42, 0.2, 0.24, 0.12, 0, 0); part(v.head, G3.sph, mNeon(c, 3), 0.09, 0.09, 0.09, 0, 0.04, 0, false);
  }
  R3.world.add(v.root); return v;
}
R3._bp = buildPilot; R3._ap = animPilot;
// ---------- weapon FX: everything starts at the weapon in the pilot's hand ----------
// muzzle blasts and shell casings for guns, sweeping 3D slash ribbons for blades and fists, an overhead
// throw arc for lobbers, glowing sigils for casters, a charging core for beams
const SLASH_VS = `uniform float uA0, uA1, uR0, uR1, uV; varying vec2 vU;
void main() { float a = mix(uA0, uA1, uv.x), r = mix(uR0, uR1, uv.y); vec3 p = uV > 0.5 ? vec3(cos(a) * r, sin(a) * r, 0.0) : vec3(cos(a) * r, 0.0, sin(a) * r); vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
const SLASH_FS = `uniform vec3 uC; uniform float uK, uS; varying vec2 vU;
void main() { float u = uS > 0.5 ? 1.0 - abs(vU.x * 2.0 - 1.0) : vU.x, lead = pow(u, 1.5), edge = smoothstep(0.0, 0.4, vU.y) * smoothstep(1.0, 0.8, vU.y);
  float core = smoothstep(0.55, 0.82, vU.y) * smoothstep(1.0, 0.86, vU.y) * smoothstep(0.55, 1.0, u), streak = 0.75 + 0.25 * sin(vU.y * 40.0 + u * 6.0);
  vec3 c = mix(uC * (0.75 + 0.35 * u), vec3(1.0), clamp(core * 0.95 + pow(u, 6.0) * 0.5, 0.0, 1.0)); float a = clamp((lead * edge * 0.95 * streak + core * 1.2) * uK, 0.0, 0.95); if (a < 0.01) discard; gl_FragColor = vec4(c, a); }`;
R3.slash = function (x, y, z, yaw, vert, a0, a1, r0, r1, col, k, sym) {
  const L = R3.slashes || (R3.slashes = []); let m = L[R3.sli];
  if (!m) { m = new TH3.Mesh(R3.slashG || (R3.slashG = new TH3.PlaneGeometry(1, 1, 28, 1)), new TH3.ShaderMaterial({ uniforms: { uA0: { value: 0 }, uA1: { value: 1 }, uR0: { value: 0 }, uR1: { value: 1 }, uV: { value: 0 }, uC: { value: new TH3.Color() }, uK: { value: 1 }, uS: { value: 0 } }, vertexShader: SLASH_VS, fragmentShader: SLASH_FS, transparent: true, depthWrite: false, side: TH3.DoubleSide }));
    m.frustumCulled = false; m.renderOrder = 6; m.rotation.order = 'YXZ'; L.push(m); R3.scene.add(m); }
  R3.sli++; const u = m.material.uniforms; m.visible = true; m.position.set(x, y, z); m.rotation.set(0, yaw, 0);
  u.uA0.value = a0; u.uA1.value = a1; u.uR0.value = r0; u.uR1.value = r1; u.uV.value = vert ? 1 : 0; u.uC.value.set(col); u.uK.value = k; u.uS.value = sym ? 1 : 0;
};
const _wt = new TH3.Vector3();
function wpnTip(P) { P.wpn.updateWorldMatrix(true, false); return P.wpn.localToWorld(_wt.set(P.wep === 'staff' ? 0.02 : P.muz || 0.4, P.wep === 'staff' ? 0.7 : 0.03, 0)); }
const GUNS = { spread: 1, burst: 1, bolt: 1, pierce: 1, ricochet: 1, flame: 1, split: 1, homing: 1, chain: 1, lob: 1, mine: 1, beam: 1 };
R3.wpnFx = function (e, v, P, an, t) {
  const aa = an.a; if (aa > 0.5 || !e.alive || R3.q < 0 || v.st.die > 0) return;
  const ak = P.ak, c2 = v.pal.c2, c1 = v.pal.c1, A = R3.sa, N = R3.sn, X = e.x / T, Z = e.y / T, hz = (e.z || 0) / T, S = (P.rigS || 1) * (v.gs || 1), yaw = P.root.rotation.y;
  const ax = Math.cos(e.aim), az = Math.sin(e.aim), ro = vrot(ax, az), fresh = v.fxA !== e.atkT; v.fxA = e.atkT;
  const near = e === G.me || Math.hypot(e.x - CAM.x, e.y - CAM.y) < 14 * T;
  if (!near) return;
  // the shot leaves the barrel: star, glow and a flame tongue along the aim, in the pilot's colours
  if (GUNS[ak] && aa < 0.12 && ak !== 'lob' && ak !== 'mine' && ak !== 'beam') {
    const p = wpnTip(P), f = aa / 0.12, k = 1 - f, big = ak === 'spread' || ak === 'bolt' || ak === 'pierce' ? 1.35 : 1;
    const ms = 1.7 * big * (0.6 + k * 0.6); N.add(p.x, p.y, p.z, ms * 1.25, ms * 1.25, ro + 0.4, c2, 1, k * 0.95, 9); A.add(p.x, p.y, p.z, ms, ms, ro + t * 9, '#ffffff', 2.4, k, 9);
    A.add(p.x, p.y, p.z, 3 * big, 3 * big, 0, c2, 1.6, k * 0.9, 0);
    const len = (ak === 'bolt' || ak === 'pierce' || ak === 'ricochet' ? 2.6 : ak === 'flame' ? 1.8 : 1.4) * (0.7 + f * 0.6);
    const fan = ak === 'spread' ? [-0.32, 0, 0.32] : [0];
    for (const d of fan) { const ca = Math.cos(e.aim + d), sa2 = Math.sin(e.aim + d); N.add(p.x + ca * len * 0.45, p.y, p.z + sa2 * len * 0.45, len * 1.05, 0.62 * big, vrot(ca, sa2), c2, 1, k * 0.9, 6); A.add(p.x + ca * len * 0.45, p.y, p.z + sa2 * len * 0.45, len, 0.5 * big, vrot(ca, sa2), c2, 1.8, k, 6); A.add(p.x + ca * len * 0.4, p.y, p.z + sa2 * len * 0.4, len * 0.7, 0.2 * big, vrot(ca, sa2), '#ffffff', 2, k, 6); }
    if (ak === 'bolt' || ak === 'pierce' || ak === 'ricochet') A.add(p.x + ax * 0.25, p.y, p.z + az * 0.25, 0.4 + f * 1.6, (0.4 + f * 1.6) * 0.75, ro, c2, 1.6, k * 0.9, 3);
    if (fresh) { if (ak === 'spread' || ak === 'burst' || ak === 'bolt' || ak === 'pierce' || ak === 'ricochet') R3.chunks(p.x * T, p.z * T, p.y, ['#ffd23a', '#ffb43a', '#fff2a0'], ak === 'spread' ? 3 : 1, 1.3, 0.055, 0);
      if (e === G.me || ak === 'spread' || ak === 'bolt') R3.flash(p.x * T, p.z * T, c2, ak === 'spread' || ak === 'bolt' ? 70 : 40, 0.6); }
  }
  // burst / flame: the barrel keeps spitting for the whole volley
  if ((ak === 'burst' || ak === 'flame') && aa >= 0.12 && aa < 0.34) { const p = wpnTip(P), on = ((aa * 28) | 0) % 2 === 0, k = 1 - aa / 0.34;
    if (on || ak === 'flame') { A.add(p.x, p.y, p.z, 0.9 * k + 0.3, 0.9 * k + 0.3, t * 13, ak === 'flame' ? '#ffd07a' : '#ffffff', 2, 0.9 * k, ak === 'flame' ? 4 : 9); A.add(p.x + ax * 0.5, p.y, p.z + az * 0.5, 1.2, 0.36, ro, c2, 1.6, k * 0.8, 6); } }
  // melee swing: a ribbon of light follows the weapon around the body
  if (ak === 'cone' && aa < 0.34) { const sw = g => { const f = clamp(g, 0, 1), w = f < 0.25 ? -f / 0.25 : -1 + ease3((f - 0.25) / 0.6) * 2.2; return -w * 1.25; }, f = aa / 0.34;
    if (f > 0.22) { const h = sw(f), tl = sw(Math.max(0.25, f - 0.22)), k = f < 0.85 ? 1 : 1 - (f - 0.85) / 0.15, fist = P.wep === 'gauntlet';
      R3.slash(X, hz + 0.62 * S, Z, yaw, 0, tl, h, 0.3 * S, (fist ? 1.7 : 2.4) * S, c2, k);
      R3.slash(X, hz + 0.66 * S, Z, yaw, 0, (tl + h) / 2, h, 1.1 * S, (fist ? 1.55 : 2.2) * S, '#ffffff', k * 0.7);
      if (fist && f > 0.5 && f < 0.7) { const p = wpnTip(P), q = (f - 0.5) / 0.2; A.add(p.x, p.y, p.z, 0.6 + q * 1.8, 0.6 + q * 1.8, 0, c2, 2, 1 - q, 3); A.add(p.x, p.y, p.z, 1.4, 1.4, t * 7, '#ffffff', 2, (1 - q) * 0.8, 7); }
      if (fresh || (f > 0.45 && !v.fxS)) { v.fxS = 1; if (e === G.me) R3.flash(e.x + ax * 60, e.y + az * 60, c2, 60, 0.5); } } else v.fxS = 0; }
  // spin throw: a full circle of light trails the spin
  if (ak === 'boom' && aa < 0.42) { const f = aa / 0.42, sp = ease3(f) * TAU, h = 1.37 - sp, k = f < 0.8 ? 1 : (1 - f) / 0.2;
    R3.slash(X, hz + 0.6 * S, Z, yaw, 0, h + Math.min(2.4, sp), h, 0.4 * S, 1.35 * S, c2, k); R3.slash(X, hz + 0.62 * S, Z, yaw, 0, h + Math.min(1, sp), h, 0.95 * S, 1.3 * S, '#ffffff', k * 0.6); }
  // two-handed shove: a crescent shockwave rolls forward off the palms
  if (ak === 'wave' && aa > 0.08 && aa < 0.46) { const f = (aa - 0.08) / 0.38, r = (0.5 + ease3(f) * 2.6) * S, k = 1 - f;
    R3.slash(X, hz + 0.5 * S, Z, yaw, 0, -0.85, 0.85, r, r + 0.55 * S, c2, k, 1); R3.slash(X, hz + 0.5 * S, Z, yaw, 0, -0.6, 0.6, r + 0.2 * S, r + 0.45 * S, '#ffffff', k * 0.7, 1); }
  // overhead throw: the arm draws an arc of light over the shoulder
  if ((ak === 'lob' || ak === 'mine') && aa < 0.42) { const f = aa / 0.42; if (f > 0.25) { const g = ease3((f - 0.3) / 0.5), h = 2.3 - g * 2.2, k = f < 0.8 ? 1 : (1 - f) / 0.2;
      R3.slash(X, hz + 0.5 * S, Z, yaw, 1, Math.min(2.7, h + 1.4), h, 0.5 * S, 1.45 * S, c2, k); R3.slash(X, hz + 0.5 * S, Z, yaw, 1, Math.min(2.7, h + 0.6), h, 1.1 * S, 1.4 * S, '#ffffff', k * 0.7); if (f < 0.55) { const p = wpnTip(P); A.add(p.x, p.y, p.z, 1, 1, 0, c2, 1.6, 0.8, 0); } } }
  // casters: a spinning sigil blooms between the hands, a rune lights the floor
  if ((ak === 'homing' || ak === 'chain' || ak === 'split') && aa < 0.42) { const p = wpnTip(P), f = aa / 0.42, k = Math.sin(Math.min(1, f * 1.4) * Math.PI), sz = 0.9 + f * 0.9;
    A.add(p.x, p.y, p.z, sz, sz, t * 4, c2, 2, k, 12); A.add(p.x, p.y, p.z, sz * 0.7, sz * 0.7, -t * 6, '#ffffff', 2, k * 0.8, 3); A.add(p.x, p.y, p.z, sz * 1.8, sz * 1.8, 0, c2, 1.3, k * 0.6, 0);
    for (let i = 0; i < 4; i++) { const q = t * 7 + i * TAU / 4, rr = 0.55 * (1 - f * 0.5); N.add(p.x + Math.cos(q) * rr, p.y + Math.sin(q * 1.3) * 0.15, p.z + Math.sin(q) * rr, 0.22, 0.22, q, i % 2 ? '#ffffff' : c1, 1.2, k, 11); }
    A.add(X, 0.06 + hz, Z, 2.2 * S, 2.2 * S, t * 2, c2, 1.8, k * 0.7, 7); A.add(X, 0.07 + hz, Z, 2.6 * S, 2.6 * S, -t * 1.5, c2, 1.6, k * 0.5, 3); }
  // beams: a core charges at the muzzle with crackling arcs
  if (ak === 'beam' && aa < 0.4) { const p = wpnTip(P), f = aa / 0.4, k = Math.sin(f * Math.PI);
    A.add(p.x, p.y, p.z, 0.9 + k * 0.5, 0.9 + k * 0.5, t * 10, '#ffffff', 2.2, k, 9); A.add(p.x, p.y, p.z, 2.4, 2.4, 0, c2, 1.6, k * 0.8, 0);
    for (let i = 0; i < 3; i++) A.add(p.x, p.y, p.z, 0.9 + Math.random() * 0.6, 0.12, Math.random() * TAU, i ? c2 : '#ffffff', 2, k, 6); }
};
R3.syncEnts = function (dt) {
  const t = G.t, fno = R3.fno = (R3.fno || 0) + 1;
  for (const e of G.ents) {
    if (e.type !== 'b' && e.type !== 'boss' && e.type !== 'crate' && e.type !== 'd') continue;
    let v = R3.ents.get(e);
    if (!v) { if (!e.alive) continue; v = mkView(e); R3.ents.set(e, v); v.was = true; }
    v.fno = fno;
    if (e.type === 'b' && G.map.warps && G.map.warps.length) { if (v.wx != null && e.alive && Math.abs(e.x - v.wx) + Math.abs(e.y - v.wy) > 4 * T) warpFx(e, v.wx, v.wy); v.wx = e.x; v.wy = e.y; }
    // pilots pop out of existence when they fall and spring back in on respawn
    if (v.st) { if (v.was && !e.alive && !e.pending) { v.st.die = 0.001; if (e.type === 'b' && v.pal) { const pc = [v.pal.c1, v.pal.c2, mixHex(v.pal.c1, '#ffffff', 0.5), mixHex(v.pal.c2, '#2a2050', 0.45)]; R3.chunks(e.x, e.y, 0.9 + (e.z || 0) / T, pc, 14, 3.4, 0.2, 0); R3.chunks(e.x, e.y, 1.1, ['#ffd23a', '#ffffff'], 4, 2.6, 0.16, 1); } } else if (!v.was && e.alive) { v.st.spawn = 1; v.st.die = 0; if (e.type === 'b' && G.on && G.cd <= 0) v.dropF = 0; if (e.type === 'b' && v.pal && G.on && G.cd <= 0) { R3.chunks(e.x, e.y, 0.15, [v.pal.c1, v.pal.c2, '#ffffff'], 12, 3, 0.11, 1); R3.flash(e.x, e.y, v.pal.c2, 150, 1.1); ring(e.x, e.y, v.pal.c2, 130, 0.5, 8); ring(e.x, e.y, '#ffffff', 80, 0.35, 5); } } v.was = e.alive; if (v.st.die > 0) v.st.die += dt / (v.P && v.P.real ? 1.3 : 0.55); if (v.st.die >= 1) v.st.die = 0; v.st.spawn = Math.max(0, v.st.spawn - dt / 0.45); }
    const vis = (e.alive || (v.st && v.st.die > 0)) && (e.type !== 'b' || visibleTo(e, G.me.team) || !e.alive) && !(e.type === 'b' && e.pending);
    const dz = vis && typeof DIR !== 'undefined' ? DIR.dropZ(e, v, dt) : 0;
    v.root.visible = vis && dz >= 0; if (!vis || dz < 0) continue;
    v.root.position.set(e.x / T, (e.z || 0) / T + dz, e.y / T);
    if (e.hkx || e.hky) { v.root.position.x += e.hkx * 0.16; v.root.position.z += e.hky * 0.16; const hd = Math.exp(-dt * 13); e.hkx *= hd; e.hky *= hd; if (Math.abs(e.hkx) + Math.abs(e.hky) < 0.01) e.hkx = e.hky = 0; }
    if (e.type === 'b') { const gt = e.st && e.st.giant > 0 ? (e.st.giant < 0.6 ? 1 + 0.55 * e.st.giant / 0.6 : 1.55) : e.aug && e.aug.colossus ? 1.35 : 1; v.gs = lerp(v.gs || 1, gt, 0.15); v.root.scale.setScalar(v.gs);
      if (v.gs > 1.05 && e.alive) { R3.sa.add(e.x / T, 0.15, e.y / T, 2.6 * v.gs, 2.6 * v.gs, t, '#ffb43a', 1.4, 0.35 + 0.15 * Math.sin(t * 8), 3); if (Math.random() < 0.4) R3.sn.add(e.x / T + rnd(-0.7, 0.7), 0.4 + Math.random() * 2.2, e.y / T + rnd(-0.7, 0.7), 0.2, 0.2, t, '#ffd23a', 1, 0.9, 11); } }
    if (e.type === 'b') {
      const P = v.P, yaw = -e.aim; let dy = Math.atan2(Math.sin(yaw - P.root.rotation.y), Math.cos(yaw - P.root.rotation.y)); P.root.rotation.y += dy * (1 - Math.exp(-dt * (e.local ? 24 : 16)));
      const ca = Math.cos(e.aim), sa = Math.sin(e.aim), vf = (e.vx || 0) * ca + (e.vy || 0) * sa, vs = -(e.vx || 0) * sa + (e.vy || 0) * ca;
      const an = v.an || (v.an = { a: 9, s: 9 }); an.z = (e.z || 0) / T; an.a = G.t - (e.atkT != null ? e.atkT : -9); an.s = G.t - (e.supT != null ? e.supT : -9); if (e.chat) { an.em = e.chat.i; an.et = G.t - e.chat.t; } else an.em = null; an.ov = G.over && e.alive && G.result ? ((G.mode === 'orbit' ? e === G.me && G.result.res === 'win' : e.team === G.result.winTeam) ? 1 : G.result.res === 'draw' ? 0 : -1) : 0;
      if (e.alive && e.hp < e.maxHp * 0.3 && Math.random() < dt * 4) { const a0 = Math.random() * TAU; for (let i = 0; i < 3; i++) addP({ k: 'spark', x: e.x + rnd(-14, 14), y: e.y - 40 - (e.z || 0) + rnd(-12, 12), vx: Math.cos(a0 + i * 0.5) * rnd(160, 320), vy: Math.sin(a0 + i * 0.5) * rnd(160, 320) - 80, life: 0.28, c: i ? '#ffe066' : '#7dffef', s: 5, drag: 3 }); } // shorting out
      if (e.alive && e.hp < e.maxHp * 0.15 && Math.random() < dt * 2.5) { const sa = Math.random() * TAU; for (let i = 0; i < 4; i++) { const a = sa + rnd(-0.6, 0.6), sp = rnd(120, 260); addP({ k: 'spark', x: e.x + rnd(-8, 8), y: e.y - 40 - (e.z || 0), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, life: rnd(0.2, 0.4), c: i % 2 ? '#ffd23a' : '#9ff6ff', s: rnd(2, 3.5), g: 500 }); } } // critical: shorting-out sparks
      if (e.alive && e.hp < e.maxHp * 0.3 && Math.random() < dt * 7) addP({ k: 'smoke', x: e.x + rnd(-10, 10), y: e.y - 50 - (e.z || 0), vx: rnd(-20, 20), vy: rnd(-70, -40), life: rnd(0.6, 1), c: '#3a3050', s: rnd(9, 14) }); // battle damage
      P.hurt = e.alive && e.maxHp ? clamp(1 - e.hp / (e.maxHp * 0.3), 0, 1) : 0;
      const stepped = animPilot(P, t + (e.idn || (e.idn = Math.random() * 10)), e.alive ? e.mv : 0, e.fire || 0, Math.max(0, e.flashT || 0) * 6, vf, vs, v.st, an);
      R3.wpnFx(e, v, P, an, t); elemVis(e, v, t); kitTrace(e, R3.fdt || 0.016);
      { const U = P.mat.userData; U.uPulse.value = an.a < 0.25 ? (1 - an.a / 0.25) * 1.6 : e.sup >= 1 ? 0.35 + 0.35 * Math.sin(t * 6) : 0; if (v.utc !== teamHex(e)) { v.utc = teamHex(e); U.uTeam.value.set(v.utc); } }
      // contact shadow: a soft dark blob that shrinks and fades as the pilot leaves the ground
      if (e.alive) { const hz = Math.min(1, (e.z || 0) / (2 * T)); const bs = (P.gk === 'heavy' ? 1.25 : 1) * (1 - hz * 0.5) * (v.gs || 1); R3.gn.circle(e.x, e.y + 4, 13 * bs, '#0a0420', (R3.q > 0 ? 0.2 : 0.38) * (1 - hz * 0.7), { glow: 15 * bs }); }
      if (stepped && e.alive && !e.z && FOOT[G.mode] && (e.mv || 0) > 0.3) { const fp = G.fp || (G.fp = []), sp = Math.hypot(e.vx || 0, e.vy || 0) || 1, ux = (e.vx || 0) / sp, uy = (e.vy || 0) / sp, sd = (v.fs = -(v.fs || 1)) * (P.bk === 'heavy' ? 10 : 7); fp.push({ x: e.x - uy * sd, y: e.y + 4 + ux * sd, ux, uy, t: G.t, w: P.bk === 'heavy' ? 13 : 9 }); if (fp.length > 150) fp.shift(); }
      if (stepped && e.alive && !e.z) warStep(e, P);
      if (stepped && e.alive && !e.z) { const hv = P.gk === 'heavy'; for (let i = 0; i < (hv ? 3 : 1); i++) addP({ k: 'puff', x: e.x + rnd(-14, 14), y: e.y + rnd(-2, 6), vx: rnd(-40, 40), vy: rnd(-30, -5), life: hv ? 0.5 : 0.35, c: v.pal.c1, s: hv ? rnd(7, 10) : rnd(4, 6) }); if (hv && e.local) G.shake = Math.max(G.shake, 0.6); }
      if (an.s < 0.6 && e.alive) { const k = 1 - an.s / 0.6; R3.sa.add(e.x / T, 1, e.y / T, 3.2 * (1.2 - k * 0.5), 3.2 * (1.2 - k * 0.5), 0, v.pal.c2, 1.4, k * 0.7, 0); R3.sa.add(e.x / T, 0.06, e.y / T, 3 * (1.4 - k), 3 * (1.4 - k), t * 3, v.pal.c1, 2, k, 7); }
      flashPilot(P, v.st.die > 0 ? 0.8 * (1 - v.st.die) : e.flashT > 0 ? Math.min(0.9, e.flashT * 9) : 0);
      v.ring.visible = e.alive; if (e.alive && R3.q > 0 && !e.dummy) R3.ga.circle(e.x, e.y, 46 + Math.sin(t * 3 + e.id) * 3, v.tc || teamHex(e), e.st.cloak > 0 ? 0.04 : 0.17, { grad: 0.9 });
      let a = 1; if (e.st.cloak > 0) a = e.team === G.me.team ? 0.4 : 0.15; if (e.decoy && e.team === G.me.team) a = 0.75; if (e.st.spawnProt > 0) a *= 0.65 + Math.sin(t * 20) * 0.25;
      fadePilot(P, Math.round(a * 20) / 20);
      const tc = teamHex(e); if (v.tc !== tc) { v.ring.material.color.set(tc); v.tc = tc; }
      v.sup.visible = e.alive && e.sup >= 1 && !e.dummy; if (v.sup.visible) { v.sup.rotation.y = t * 3; // super ready: gold sparks orbit the pilot
        for (let i = 0; i < 4; i++) { const an = t * 2.6 + i * TAU / 4, hy = 0.7 + Math.sin(t * 3 + i * 1.7) * 0.35 + (e.z || 0) / T; R3.sn.add(e.x / T + Math.cos(an) * 0.66, hy, e.y / T + Math.sin(an) * 0.52, 0.42, 0.42, t * 5 + i, '#ffd23a', 1.15, 1, 11); R3.sa.add(e.x / T + Math.cos(an) * 0.62, hy, e.y / T + Math.sin(an) * 0.5, 0.7, 0.7, 0, '#ffb020', 1.2, 0.4, 0); } }
      v.shield.visible = e.alive && e.st.shield > 0; if (v.shield.visible) v.shield.rotation.y = t;
      v.bubble.visible = e.alive && e.st.bubble > 0; v.od.visible = e.alive && e.odT > 0; if (v.od.visible) { v.od.rotation.x = t * 6; v.od.rotation.y = t * 4; }
      if (e.mv && !e.z && P.hover && Math.random() < 0.12) addP({ k: 'smoke', x: e.x + rnd(-10, 10), y: e.y + 2, vx: rnd(-25, 25), vy: rnd(-25, -5), life: 0.45, c: '#8a7ad8', s: rnd(5, 9) });
      if (e.st.burn > 0 && Math.random() < 0.4) addP({ k: 'dot', x: e.x + rnd(-12, 12), y: e.y - rnd(10, 50), vx: 0, vy: -100, life: 0.35, c: '#ff8a2a', s: 12 });
      if (e.st.stun > 0) for (let i = 0; i < 3; i++) { const an = t * 6 + i * 2.1; R3.sa.add(e.x / T + Math.cos(an) * 0.35, 2.2 + (e.z || 0) / T, e.y / T + Math.sin(an) * 0.3, 0.3, 0.3, 0, '#ffd23a', 2, 1, 2); }
      if (e.st.buff > 0) R3.sa.add(e.x / T, 0.7, e.y / T, 1.5, 1.5, 0, '#ff3df2', 1, 0.35, 0);
      // completed Augment Sets: each set adds its own ground sigil and orbiting motes in the set colour
      if (e.setB && e.alive && typeof AUG_SETS !== 'undefined') { let j = 0; const hz = (e.z || 0) / T; for (const k in e.setB) { const S = AUG_SETS[k]; if (!S) continue; const rr = 1.5 + j * 0.35, dir = j & 1 ? -1 : 1;
        R3.sa.add(e.x / T, 0.05 + j * 0.01, e.y / T, rr, rr, t * 1.4 * dir, S.c, 1.3, 0.28, 3);
        for (let i = 0; i < 2; i++) { const an = t * 2.2 * dir + i * Math.PI + j * 1.3, hy = 0.5 + j * 0.35 + Math.sin(t * 2.5 + i) * 0.15 + hz; R3.sa.add(e.x / T + Math.cos(an) * (0.55 + j * 0.08), hy, e.y / T + Math.sin(an) * (0.45 + j * 0.06), 0.34, 0.34, 0, S.c, 1.6, 0.85, 0); }
        j++; } }
      if (e.st.mark > 0 && e.alive) { const hy = 2.45 + (e.z || 0) / T, pu = 1 + Math.sin(t * 9) * 0.08; R3.sa.add(e.x / T, hy, e.y / T, 0.55 * pu, 0.55 * pu, t * 2, '#ff3d6e', 2, 0.95, 3); R3.sa.add(e.x / T, hy, e.y / T, 0.32, 0.32, t * 2, '#ff3d6e', 2, 0.9, 15); }
      if (e.st.slow > 0 && e.alive) { R3.sa.add(e.x / T, 0.1, e.y / T, 1.4, 1.4, t, '#7ad8ff', 1.4, 0.5, 3); if (Math.random() < 0.15) addP({ k: 'dot', x: e.x + rnd(-16, 16), y: e.y - rnd(0, 40), vx: 0, vy: 40, life: 0.5, c: '#bff4ff', s: 6 }); }
      if (e.odT > 0) R3.sa.add(e.x / T, 0.7, e.y / T, 2.2, 2.2, 0, v.pal.c2, 1, 0.45, 0);
      // OVERCHARGED from the Orbital Cache: a golden halo, a spinning ground sigil and sparks streaming upward
      if (e.st.ocT > 0 && e.alive) { const k = Math.min(1, e.st.ocT / 1.5), hz = (e.z || 0) / T, pu = 0.5 + 0.5 * Math.sin(t * 8);
        R3.sa.add(e.x / T, 0.9 + hz, e.y / T, 2.4 + pu * 0.4, 2.4 + pu * 0.4, 0, '#ffd23a', 1, 0.4 * k, 0); R3.sa.add(e.x / T, 0.06, e.y / T, 2.1, 2.1, t * 2, '#ffd23a', 1.6, 0.7 * k, 3);
        for (let i = 0; i < 3; i++) { const hy = (t * 1.3 + i / 3) % 1, an = t * 3 + i * 2.1; R3.sa.add(e.x / T + Math.cos(an) * 0.4, 0.2 + hy * 2.2 + hz, e.y / T + Math.sin(an) * 0.32, 0.3 * (1 - hy), 0.3 * (1 - hy), 0, i ? '#ffd23a' : '#ffffff', 2, k * (1 - hy), 0); } }
      // jump-pad flight leaves a glowing comet tail
      { const lt = v.lt || (v.lt = []); if (e.leap && e.leap.pad && e.alive) { lt.unshift([e.x / T, 0.9 + (e.z || 0) / T, e.y / T]); if (lt.length > 14) lt.pop(); } else if (lt.length) lt.pop();
        for (let i = 0; i < lt.length; i++) { const f = 1 - i / 14, q = lt[i]; R3.sa.add(q[0], q[1], q[2], 1.1 * f, 1.1 * f, 0, i % 2 ? '#30f0ff' : v.pal.c2, 1.6, f * 0.75, 0); if (i % 3 === 0) R3.sa.add(q[0], q[1], q[2], 0.35 * f, 0.35 * f, t * 4 + i, '#ffffff', 2, f, 11); } }
      // on a spree: a crown of flame that grows with every takedown (pink-hot from 4)
      if ((e.spree || 0) >= 2 && e.alive) { const lv = Math.min(3, e.spree - 1), n = 5 + lv * 3, hz = (e.z || 0) / T, fc = lv >= 3 ? '#ff3df2' : '#ff7a2a';
        for (let i = 0; i < n; i++) { const ph = (t * 1.5 + i / n) % 1, an = i * 2.4 + t * 0.8, k = 0.8 + lv * 0.15;
          const rr = 0.55 - ph * 0.3, fx = e.x / T + Math.cos(an) * rr, fy = 0.15 + ph * (1.9 + lv * 0.35) + hz, fz = e.y / T + Math.sin(an) * rr * 0.8;
          R3.sn.add(fx, fy, fz, (0.6 - ph * 0.35) * k, (0.95 - ph * 0.5) * k, 0, ph < 0.25 ? '#fff0b0' : ph < 0.55 ? (lv >= 3 ? '#ff7ae8' : '#ffb03a') : fc, 1, Math.min(1, (1 - ph) * 1.6), 4);
          R3.sa.add(fx, fy, fz, (0.3 - ph * 0.2) * k, (0.4 - ph * 0.25) * k, 0, '#fff6d0', 1.2, (1 - ph) * 0.6, 0); }
        R3.sa.add(e.x / T, 0.9 + hz, e.y / T, 2.2 + lv * 0.4, 2.2 + lv * 0.4, 0, fc, 1, 0.22 + Math.sin(t * 8) * 0.05, 0); }
    } else if (e.type === 'boss') {
      const P = v.P, yaw = -(e.aim || 0); P.root.rotation.y += Math.atan2(Math.sin(yaw - P.root.rotation.y), Math.cos(yaw - P.root.rotation.y)) * Math.min(1, dt * 6);
      P.rig.position.y = 0.25 + Math.sin(t * 2.2) * 0.12; const sq = e.roar > 0 ? 1 + Math.sin(e.roar * 30) * 0.05 : 1; P.rig.scale.set(sq, 1 / sq, sq);
      for (const [o, ax, sp] of P.spin) o.rotation[ax] += sp * dt * (0.6 + e.phase * 0.4);
      P.halo.rotation.z += dt * (0.6 + e.phase * 0.7); P.core.rotation.y += dt * 0.3; P.eye.scale.setScalar(0.36 * (1 + Math.sin(t * 6) * 0.06 + (e.phase - 1) * 0.08));
      flashPilot(P, e.flashT > 0 ? Math.min(0.8, e.flashT * 8) : 0);
      R3.sa.add(e.x / T, 1.0, e.y / T, 5 + e.phase, 5 + e.phase, 0, e.c1, 0.6, 0.1 + (e.phase - 1) * 0.05, 0);
    } else if (e.type === 'crate') { const wob = e.flashT > 0 ? Math.sin(G.t * 70) * 0.05 : 0; v.root.position.x += wob; flashPilot({ flash: v.flash }, e.flashT > 0 ? 0.7 : 0); if (e.flashT > 0) e.flashT -= dt; v.gem.rotation.y = t * 2; }
    else if (e.type === 'd') { v.head.rotation.y = -(e.aim || 0); }
  }
  if (R3.ents.size > 0) R3.ents.forEach(syncGone);
}
function syncGone(v, e) { if (v.fno !== R3.fno) { if (e.type === 'crate' && !e.alive && G.on) R3.chunks(e.x, e.y, 0.5, ['#4dff9a', '#2a2050', '#ffd23a', '#c8fff0'], 12, 3, 0.22, 0); v.root.parent && v.root.parent.remove(v.root); disposeView(v.root); R3.ents.delete(e); }
};

// ---------- pickups / projectiles / particles / beams ----------
R3.syncPicks = function () {
  const G3 = geo(), seen = new Set();
  for (const p of G.picks) {
    let o = R3.picks.get(p);
    if (!o) { o = new TH3.Group(); if (p.k === 'core') part(o, G3.oct, mNeon('#d06bff', 1.8), 0.17, 0.26, 0.17, 0, 0, 0);
      else if (p.k === 'shard') { const cr = part(o, G3.oct, mNeon('#ff7af0', 2.8), 0.26, 0.5, 0.26, 0, 0.3, 0); o.userData.cr = cr; part(o, G3.oct, mNeon('#ffffff', 2.4), 0.12, 0.26, 0.12, 0, 0.3, 0, false); for (let k = 0; k < 3; k++) { const s2 = part(o, G3.oct, mNeon(['#9dfcff', '#ffd23a', '#b98aff'][k], 2.4), 0.08, 0.16, 0.08, Math.cos(k / 3 * TAU) * 0.55, 0.3, Math.sin(k / 3 * TAU) * 0.55, false); s2.userData.k = k; } }
      else if (p.k === 'orb') { const oc = ORBS[p.pw].c; part(o, G3.ico, mNeon(oc, 2.6), 0.3, 0.3, 0.3, 0, 0.1, 0); part(o, G3.sph, mNeon('#ffffff', 2), 0.13, 0.13, 0.13, 0, 0.1, 0, false);
        const rg = part(o, G3.tor, mNeon(mixHex(oc, '#ffffff', 0.5), 2), 0.5, 0.5, 0.5, 0, 0.1, 0, false); rg.rotation.x = Math.PI / 2; o.userData.rg = rg;
        const gr = part(o, G3.tor, mNeon(oc, 1.8), 0.62, 0.62, 0.3, 0, -0.5, 0, false); gr.rotation.x = Math.PI / 2; o.userData.gr = gr; }
      else { part(o, G3.box, mStd('#0d2a1c', { metalness: 0.6 }), 0.24, 0.36, 0.24, 0, 0, 0); part(o, G3.box, mNeon('#4dff9a', 2.4), 0.14, 0.26, 0.26, 0, 0, 0, false); } R3.world.add(o); R3.picks.set(p, o); }
    seen.add(p); o.position.set(p.x / T, 0.45 + Math.sin(G.t * 4 + p.id) * 0.08, p.y / T); o.rotation.y = G.t * 2 + p.id;
    if (p.k === 'orb') { const oc = ORBS[p.pw].c, pu = 0.5 + 0.5 * Math.sin(G.t * 5 + p.id); o.position.y = 0.55 + Math.sin(G.t * 3 + p.id) * 0.1; if (o.userData.rg) { o.userData.rg.rotation.y = G.t * 3; o.userData.rg.rotation.x = Math.PI / 2 + Math.sin(G.t * 2) * 0.5; }
      const sp = Math.min(1, p.t * 2); o.scale.setScalar(sp * (1 + pu * 0.08));
      if (o.userData.gr) { o.userData.gr.position.y = 0.05 - o.position.y; o.userData.gr.scale.set(0.62 + pu * 0.08, 0.62 + pu * 0.08, 0.3); }
      R3.sn.add(p.x / T, 0.65, p.y / T, 1.9 * sp, 1.9 * sp, G.t, oc, 1, 0.4 + pu * 0.2, 0); R3.sa.add(p.x / T, 0.65, p.y / T, 1.2, 1.2, 0, '#ffffff', 1, 0.5, 0);
      for (let k = 0; k < 3; k++) { const hy = ((G.t * 0.9 + k / 3 + p.id * 0.37) % 1); R3.sn.add(p.x / T, 0.2 + hy * 2.2, p.y / T, 0.7 * (1 - hy * 0.5), 0.7 * (1 - hy * 0.5), hy * 3, oc, 1, 0.45 * (1 - hy), 4); }
      if (Math.random() < 0.5) R3.sn.add(p.x / T + rnd(-0.4, 0.4), 0.3 + Math.random() * 1.1, p.y / T + rnd(-0.4, 0.4), 0.16, 0.16, G.t, oc, 1, 0.9, 11); }
    else if (p.k === 'shard') { const pu = 0.5 + 0.5 * Math.sin(G.t * 6), sp = Math.min(1, p.t * 1.5); o.position.y = 0.6 + Math.sin(G.t * 2.4) * 0.12; o.scale.setScalar(sp * (1 + pu * 0.1)); o.rotation.y = G.t * 1.6;
      R3.sa.add(p.x / T, 0.8, p.y / T, 2.6 * sp, 2.6 * sp, 0, '#ff7af0', 1, 0.35 + pu * 0.2, 0); R3.sa.add(p.x / T, 0.8, p.y / T, 1.2, 1.2, G.t, '#ffffff', 1.4, 0.5, 7);
      R3.gn.circle(p.x, p.y, 70 + pu * 10, '#ff7af0', 0.5, { w: 3, dash: 10, off: G.t * 0.3, glow: 8 }); R3.ga.circle(p.x, p.y, 110, '#ff7af0', 0.22, { grad: 0.8 });
      for (let k = 0; k < 4; k++) { const hy = ((G.t * 0.7 + k / 4) % 1); R3.sa.add(p.x / T, 0.2 + hy * 3.2, p.y / T, 0.5 * (1 - hy), 0.5 * (1 - hy), 0, k % 2 ? '#9dfcff' : '#ff7af0', 1.4, 0.7 * (1 - hy), 0); } }
    else R3.sa.add(p.x / T, 0.45, p.y / T, 1.1, 1.1, 0, p.k === 'core' ? '#c04dff' : '#4dff9a', 1, 0.6, 0);
  }
  for (const [p, o] of R3.picks) if (!seen.has(p)) { R3.world.remove(o); R3.picks.delete(p); }
};
const PH = 0.62, PZ = 22; // planar effects float at chest height, nudged south to undo the 2D height offset
function vrot(vx, vy) { const k = Math.sin(R3.PITCH + (R3.upit || 0)) + 0.03, r = R3.inRot || 0, c = Math.cos(r), s = Math.sin(r), sx = vx * c + vy * s, sy = -vx * s + vy * c; return Math.atan2(-sy * k, sx); }
R3.syncProjs = function () {
  const A = R3.sa, N = R3.sn, GA = R3.ga, iT = 1 / T, LC = R3.lc || (R3.lc = []), me = G.me, mx = me ? me.x : 0, my = me ? me.y : 0; LC.length = 0;
  for (const p of G.projs) {
    if (p.kind === 'mineArmed') continue;
    const x = p.x * iT;
    // a pool of light on the ground under every shot, and the closest ones get a real light
    if (p.kind !== 'hook') { const gy = p.kind === 'lob' ? p.y : p.y + PZ, pr = Math.min(70, Math.max(26, (p.r || 8) * 3.2)) * (p.emp ? 1.3 : 1); GA.circle(p.x, gy, pr, p.col, p.kind === 'flame' ? 0.16 : 0.3, { grad: 0.85 }); if (LC.length < 24) LC.push(p, Math.abs(p.x - mx) + Math.abs(p.y - my) - (p.r || 8) * 4); }
    if (p.kind !== 'hook' && p.kind !== 'flame' && R3.q > 0) R3.gn.circle(p.x, p.kind === 'lob' ? p.y : p.y + PZ * 1.6, Math.max(6, (p.r || 8) * 0.9) * (p.kind === 'lob' ? 1 + Math.min(1.5, (p.z || 0) / 160) : 1), '#0a0420', p.kind === 'lob' ? 0.28 : 0.16, { glow: 8 });
    const el = p.el || (p.el = elemOf(p.owner && p.owner.def)); if (p.kind !== 'hook') { elemTrail(p, el, p.x, p.kind === 'lob' ? p.y - (p.z || 0) : p.y, p.r || 8); kitTrail(p, p.x, p.kind === 'lob' ? p.y - (p.z || 0) : p.y); if (p.od && Math.random() < 0.6) addP({ k: 'dot', x: p.x + rnd(-4, 4), y: (p.kind === 'lob' ? p.y - (p.z || 0) : p.y) - 24 + rnd(-4, 4), vx: rnd(-30, 30), vy: rnd(-30, 30), life: 0.28, c: Math.random() < 0.5 ? '#ff3df2' : '#ffffff', s: (p.r || 8) * 0.9 }); }
    if (p.kind === 'lob') { const h = (p.z || 0) * iT + 0.3, z = p.y * iT, V = p.vs; R3.core3(p, x, h, z, 0); A.add(x, h, z, 0.9, 0.9, 0, p.col, 1.4, 1, 0); if (V && V.sh) { const s = 0.62 * (V.s || 1) * (p.sub ? 0.6 : 1), rr = p.t * (V.sp || 4); N.add(x, h, z, s * 1.28, s * 1.28, rr, '#1a0b33', 1, 0.95, V.sh); N.add(x, h + 0.01, z, s, s, rr, p.col, 1.15, 1, V.sh); A.add(x, h, z, s * 0.4, s * 0.4, 0, '#ffffff', 2, 1, 1); } else A.add(x, h, z, 0.22, 0.22, 0, '#ffffff', 2, 1, 1); if (Math.random() < 0.6) addP({ k: 'trail', x: p.x, y: p.y - (p.z || 0), life: 0.3, c: p.col, s: 14 }); continue; }
    const z = (p.y + PZ) * iT, a = vrot(p.vx, p.vy), sp = Math.hypot(p.vx, p.vy);
    R3.core3(p, x, PH, z, sp);
    // light trail: the last few positions, drawn as shrinking additive puffs (no extra meshes or draw calls)
    if (sp > 150 && p.kind !== 'flame' && p.kind !== 'drone' && !p.boss) {
      const tr = p.tr || (p.tr = []); if (!tr.length || Math.abs(tr[0] - x) + Math.abs(tr[1] - z) > 0.04) { tr.unshift(x, z); if (tr.length > 28) tr.length = 28; }
      const w0 = Math.max(0.16, Math.min(0.5, (p.r || 8) * 2.4 * iT)), n = tr.length >> 1;
      for (let k = 1; k < n; k++) { const u = 1 - k / n, x0 = tr[k * 2 - 2], z0 = tr[k * 2 - 1], x1 = tr[k * 2], z1 = tr[k * 2 + 1], sl = Math.hypot(x1 - x0, z1 - z0);
        A.add(tr[k * 2], PH, tr[k * 2 + 1], w0 * (0.35 + u * 0.75), w0 * (0.35 + u * 0.75), 0, p.col, 1.8, 0.45 * u * u, 0);
        if (sl > 0.01) { const ra = Math.atan2(-(z1 - z0) * (Math.sin((R3.PITCH || 0.9) + (R3.upit || 0)) + 0.03), x1 - x0) - (R3.inRot || 0); A.add((x0 + x1) / 2, PH, (z0 + z1) / 2, sl * 2.4 + w0 * 0.5, w0 * (0.25 + u * 0.55), ra, k < 3 ? '#ffffff' : p.col, k < 3 ? 2.4 : 1.9, 0.75 * u, 6); } }
    }
    // elemental aura around the core
    if (p.kind !== 'hook' && p.kind !== 'flame') { const w1 = Math.max(0.2, Math.min(0.6, (p.r || 8) * 2.6 * iT)), fl = 0.85 + Math.random() * 0.3;
      switch (el) {
        case 'fire': A.add(x, PH, z, w1 * 3.2 * fl, w1 * 3.2 * fl, 0, '#ff6a1a', 1.3, 0.45, 0); A.add(x, PH + 0.01, z, w1 * 2.2, w1 * 1.3, a, '#ffb43a', 1.8, 0.7, 6); break;
        case 'ice': A.add(x, PH + 0.04, z, w1 * 2.4, w1 * 2.4, p.t * 4, '#d8f8ff', 1.4, 0.75, 12); break;
        case 'shock': A.add(x, PH + 0.04, z, w1 * (2 + Math.random() * 1.6), w1 * (2 + Math.random() * 1.6), Math.random() * 3, '#ffffff', 2.2, 0.9, 2); break;
        case 'void': A.add(x, PH + 0.03, z, w1 * 3, w1 * 3, p.t * 10, p.col, 1.6, 0.85, 13); A.add(x, PH + 0.03, z, w1 * 3, w1 * 3, p.t * 10 + Math.PI, '#e0a8ff', 1.6, 0.85, 13); break;
        case 'light': A.add(x, PH + 0.04, z, w1 * 3.6, w1 * 3.6, p.t * 2, '#ffffff', 2, 0.8, 2); A.add(x, PH, z, w1 * 6, w1 * 0.5, 0, '#fff6c8', 1.6, 0.5, 6); break;
        case 'toxic': A.add(x, PH + 0.03, z, w1 * 2.2 * (1 + Math.sin(p.t * 14) * 0.18), w1 * 2.2 * (1 + Math.sin(p.t * 14) * 0.18), 0, '#c6ff6a', 1.4, 0.55, 3); break;
        default: if (sp > 300) A.add(x, PH, z, w1 * 4.5, w1 * 0.45, a, '#ffffff', 2, 0.55, 6);
      } }
    switch (p.kind) {
      case 'flame': A.add(x, PH, z, p.r * (1.2 + p.t * 3) * 2 * iT, p.r * (1.2 + p.t * 3) * 2 * iT, 0, p.c1 || p.col, 1.2, 0.7, 4); A.add(x, PH, z, p.r * 1.6 * iT, p.r * 1.6 * iT, 0, p.col, 1.6, 0.8, 0); break;
      case 'wave': A.add(x, PH, z, (p.r + 6) * 2.6 * iT, (p.r + 6) * 2.6 * iT, a, p.col, 2, 0.95, 13); A.add(x, PH, z, p.r * 2.8 * iT, p.r * 2.8 * iT, 0, p.col, 1, 0.4, 0); break;
      case 'boom': A.add(x, PH, z, p.r * 2.6 * iT, p.r * 2.6 * iT, p.spin || 0, p.col, 2, 1, 7); A.add(x, PH, z, 1, 1, 0, p.col, 1, 0.7, 0); break;
      case 'missile': A.add(x, PH, z, 0.7, 0.26, a, '#ffffff', 1.6, 1, 6); A.add(x - Math.cos(Math.atan2(p.vy, p.vx)) * 0.38, PH, z - Math.sin(Math.atan2(p.vy, p.vx)) * 0.38, 0.8, 0.8, 0, '#ff9d2e', 1.6, 1, 0); if (Math.random() < 0.5) smoke(p.x - p.vx * 0.03, p.y - p.vy * 0.03, 1, '#3a2a55'); break;
      case 'hook': break; // drawn with its chain in R3.hooks
      case 'drone': A.add(x, PH, z, 0.6, 0.6, 0, p.col, 1.2, 0.9, 0); A.add(x, PH, z, 0.32, 0.32, a, '#ffffff', 1.5, 1, 14); break;
      default: {
        const V = p.vs;
        if (V && V.sh) {
          const s = (V.s || 1) * Math.max(9, p.r) * (p.emp ? 1.35 : 1) * 3.4 * iT, rot = V.sp ? p.t * V.sp + (p.ph || 0) : a;
          A.add(x, PH, z, s * 2.1, s * 2.1, 0, p.col, 1, p.emp ? 0.8 : 0.55, 0);
          if (sp > 200) A.add(x, PH, z, Math.min(1.6, sp * 0.0009 + s), s * 0.55, a, p.col, 1.6, 0.6, 6);
          N.add(x, PH + 0.01, z, s * 1.28, s * 1.28, rot, '#1a0b33', 1, 0.95, V.sh); N.add(x, PH + 0.02, z, s, s, rot, p.col, 1.15, 1, V.sh);
          A.add(x, PH + 0.03, z, s * 0.55, s * 0.55, rot, '#ffffff', 2.8, 1, V.sh === 3 || V.sh === 12 || V.sh === 13 ? 1 : V.sh);
          if (Math.random() < 0.22) addP({ k: V.sh === 2 || V.sh === 7 ? 'hstar' : 'trail', x: p.x - p.vx * 0.015, y: p.y - p.vy * 0.015, vx: 0, vy: 0, life: 0.3, c: p.col, s: s * T * 0.45, drag: 0, rot: rot });
          break;
        }
        const len = (Math.min(40, sp * 0.026) + p.r) * 2.2 * iT, w = Math.max(5, p.r * 1.9) * 1.3 * iT;
        A.add(x, PH, z, p.r * 6 * iT, p.r * 6 * iT, 0, p.col, 1, 0.55, 0);
        A.add(x, PH, z, len * 1.25, w * 1.15, a, p.col, 2.6, 1, 6); A.add(x, PH, z, len * 0.6, w * 0.5, a, '#ffffff', 3.4, 1, 6); A.add(x, PH, z, w * 1.6, w * 1.6, 0, '#ffffff', 2.4, 0.8, 0);
        if (Math.random() < 0.14) addP({ k: 'trail', x: p.x - p.vx * 0.02, y: p.y - p.vy * 0.02, life: 0.25, c: p.col, s: w * T * 1.2 });
      }
    }
    if (p.boss) N.add(x, 0.05, z - PZ * iT * 0.2, p.r * 2 * iT, p.r * 0.9 * iT, 0, '#05010f', 1, 0.3, 4);
  }
  R3.halo3(); R3.core3Flush(); R3.projLights();
};
R3.projLights = function () {
  const L = R3.pp, C = R3.lc; if (!L || !L[0].visible) return; const used = R3.lcU || (R3.lcU = [0, 0, 0, 0]);
  for (let i = 0; i < L.length; i++) { let b = -1, bs = 1e9; for (let j = 0; j < C.length; j += 2) if (C[j] && C[j + 1] < bs) { bs = C[j + 1]; b = j; }
    const l = L[i]; if (b < 0 || bs > 1400) { l.intensity = 0; continue; } const p = C[b]; C[b] = null;
    const fl = p.kind === 'flame', big = !fl && (p.kind === 'lob' || p.kind === 'missile' || p.emp || (p.r || 8) > 14); l.color.set(p.col); l.intensity = fl ? 1.6 : big ? 5 : 3.2; l.distance = fl ? 2.8 : big ? 4.6 : 3.4;
    l.position.set(p.x / T, p.kind === 'lob' ? ((p.z || 0) / T + 0.5) : 0.75, (p.kind === 'lob' ? p.y : p.y + PZ) / T); }
};
R3.syncParts = function () {
  const A = R3.sa, N = R3.sn, iT = 1 / T;
  for (const p of PARTS) {
    const f = p.t / p.life, a = 1 - f;
    if (p.y0 !== p.y0) p.y0 = p.y;
    const x = p.x * iT, z = (p.y + PZ) * iT, rise = Math.max(0, p.y0 - p.y) * iT, zr = (p.y0 + PZ) * iT;
    switch (p.k) {
      case 'spark': { const sp = Math.hypot(p.vx, p.vy), ra = vrot(p.vx, p.vy), L = Math.max(p.s * 3, sp * 0.05) * iT; A.add(x, PH, z, L * 1.3, (p.s * a + 0.6) * 3 * iT, ra, p.c, 1.6, a * 0.55, 6); A.add(x, PH, z, L, (p.s * a + 0.6) * 1.1 * iT, ra, f < 0.4 ? '#ffffff' : p.c, 3.2, a, 6); break; }
      case 'dot': A.add(x, PH + rise * 0.9, zr, p.s * (1 - f * 0.5) * 3 * iT, p.s * (1 - f * 0.5) * 3 * iT, 0, p.c, 1.8, a, 0); break;
      case 'flash': A.add(x, PH, z, p.r * (0.6 + f * 0.6) * 2.2 * iT, p.r * (0.6 + f * 0.6) * 2.2 * iT, 0, p.c, 1.8, a, 0); if (f < 0.5) A.add(x, PH, z, p.r * 3.4 * iT, p.r * 0.22 * iT, 0, p.c, 2.2, (1 - f * 2) * 0.8, 6);
        { const e2 = 1 - (1 - f) * (1 - f) * (1 - f); A.add(x, PH, z, p.r * (0.5 + e2 * 2.2) * 2 * iT, p.r * (0.5 + e2 * 2.2) * 2 * iT, 0, p.c, 2, a * a * 0.9, 3); if (f < 0.35) A.add(x, PH + 0.02, z, p.r * 2.2 * iT * (1 - f), p.r * 2.2 * iT * (1 - f), (p.rot || (p.rot = Math.random() * 6)), '#ffffff', 2.4, 1 - f / 0.35, 7); } break;
      case 'trail': A.add(x, PH, z, p.s * a * 2 * iT, p.s * a * 2 * iT, 0, p.c, 1.2, a * 0.7, 0); break;
      case 'debris': N.add(x, 0.05, z, p.s * 2 * iT, p.s * 1.2 * iT, 0, '#0a0420', 1, a * 0.35, 4); N.add(x, 0.08 + (p.z || 0) * iT, z, p.s * 1.8 * iT, p.s * 1.8 * iT, (p.rot || 0) + p.t * 7, p.c, 1, a, 5); A.add(x, 0.09 + (p.z || 0) * iT, z, p.s * 0.8 * iT, p.s * 0.8 * iT, (p.rot || 0) + p.t * 7, '#ffffff', 1.2, a * 0.5, 5); break;
      case 'conf': N.add(x, 0.9 + rise * 0.6, zr, p.s * iT, p.s * 0.5 * Math.abs(Math.cos(p.t * 6 + p.s)) * iT + 0.01, p.rot, p.c, 1, Math.min(1, a * 3), 5); break;
      case 'puff': { const r = p.s * (0.5 + f * 0.9); N.addMix(x, 0.25 + rise, z, r * 2.4 * iT, r * 2.4 * iT, 0, '#ffffff', p.c, f < 0.3 ? 0 : 0.5, 1, Math.min(1, a * 2), 4); break; }
      case 'cloud': { const r = p.s * (0.6 + Math.sqrt(f) * 0.7); if (f < 0.15) N.add(x, PH + f * 0.4, z, r * 2.3 * iT, r * 2.3 * iT, 0, '#fff6c8', 1, Math.min(1, a * 1.8), 4); else N.addMix(x, PH + f * 0.4, z, r * 2.3 * iT, r * 2.3 * iT, 0, p.cw || (p.cw = mixHex(p.c, '#ffffff', 0.45)), '#8a7ab8', clamp((f - 0.15) * 1.6, 0, 1), 1, Math.min(1, a * 1.8), 4); if (f < 0.3) A.add(x, PH, z, r * 2.6 * iT, r * 2.6 * iT, 0, p.c, 0.9, 0.5 * (1 - f / 0.3), 0); break; }
      case 'smoke': { const sr = p.s * (0.6 + f) * 2.2 * iT; N.addMix(x, 0.15 + rise * 0.8, zr, sr, sr, (p.rr || (p.rr = Math.random() * 6)) + p.t * 0.8, p.c, '#140c26', f * 0.6, 1, a * 0.55, 10); if (f < 0.25) N.add(x, 0.17 + rise * 0.8, zr, sr * 0.7, sr * 0.7, p.rr, mixHex(p.c, '#ffffff', 0.35), 1, (1 - f / 0.25) * 0.4, 4); break; }
      case 'mflash': { const s = p.s * (1 - f * 0.4) * 2.4 * iT, ra = vrot(Math.cos(p.a), Math.sin(p.a)); A.add(x, PH, z, s, s * 0.8, ra, '#ffffff', 1.6, 1, 9); A.add(x, PH, z, s * 0.7, s * 0.7, 0, p.c, 1.8, 0.9, 0); A.add(x, PH, z, s * 1.8, s * 0.3, ra, p.c, 2.2, a, 6); A.add(x, PH, z, s * 0.9, s * 0.18, ra + 1.2, p.c, 2, a * 0.8, 6); A.add(x, PH, z, s * 0.9, s * 0.18, ra - 1.2, p.c, 2, a * 0.8, 6); break; }
      case 'shard': { const s2 = p.s * (1 - f * 0.7) * iT; A.add(x, PH + 0.1, z, s2 * 2.4, s2, vrot(p.vx, p.vy) + p.t * 9, p.c, 2, a, 11); break; }
      case 'hstar': { const r = p.s * (f < 0.2 ? f / 0.2 : 1 - (f - 0.2) * 0.8); N.add(x, PH + 0.2, z, r * 2.4 * iT, r * 2.4 * iT, p.rot + p.t * 8, p.c, 1.2, 1, 7); break; }
      case 'ghost': { const sc2 = f < 0.15 ? f / 0.15 : 1; N.add(x + Math.sin(p.t * 7) * 0.12, 1.1 + rise, zr, 0.75 * sc2, 0.75 * sc2, 0, '#f4f0ff', 1, Math.min(1, a * 1.6), 8); break; }
      case 'pillar': { const w = (46 * (1 - f) + 6) * iT; R3.beam(x, 0, z - PZ * iT, x, 14, z - PZ * iT, w * 0.5, p.c, a * 0.5); R3.beam(x, 0, z - PZ * iT, x, 14, z - PZ * iT, w * 0.16, '#ffffff', a * 0.8); A.add(x, 0.3, z - PZ * iT, (90 * a + 20) * 2 * iT, (90 * a + 20) * 2 * iT, 0, p.c, 1, a, 0); break; }
      case 'beam': {
        const vert = Math.abs(p.x2 - p.x) < 4 && p.y2 - p.y > 300;
        if (vert) { R3.beam(p.x2 * iT, 0, p.y2 * iT, p.x2 * iT, 16, p.y2 * iT, p.w * 0.9 * iT * (1 - f * 0.5), p.c, a * 0.6); R3.beam(p.x2 * iT, 0, p.y2 * iT, p.x2 * iT, 16, p.y2 * iT, p.w * 0.3 * iT * (1 - f), '#ffffff', a); }
        else { const fl = 0.85 + Math.random() * 0.3; R3.beam(x, PH, z, p.x2 * iT, PH, (p.y2 + PZ) * iT, p.w * 1.1 * iT * (1 - f * 0.5) * fl, p.c, a * 0.5); R3.beam(x, PH, z, p.x2 * iT, PH, (p.y2 + PZ) * iT, p.w * 0.3 * iT * (1 - f), '#ffffff', a);
          A.add(p.x2 * iT, PH, (p.y2 + PZ) * iT, p.w * 3.2 * iT * fl, p.w * 3.2 * iT * fl, 0, p.c, 1.8, a * 0.8, 0); A.add(p.x2 * iT, PH + 0.02, (p.y2 + PZ) * iT, p.w * 2 * iT, p.w * 2 * iT, G.t * 9, '#ffffff', 2.2, a, 7); A.add(x, PH, z, p.w * 2.2 * iT, p.w * 2.2 * iT, 0, '#ffffff', 2, a * 0.8, 0); }
        break; }
      case 'zap': { const n = 6; let px = x, pz = z; for (let i = 1; i <= n; i++) { const tt = i / n, nx = i === n ? p.x2 * iT : lerp(p.x, p.x2, tt) * iT + rnd(-0.18, 0.18), nz = i === n ? (p.y2 + PZ) * iT : (lerp(p.y, p.y2, tt) + PZ) * iT + rnd(-0.18, 0.18); const ny = PH + rnd(-0.1, 0.1); R3.beam(px, PH, pz, nx, ny, nz, 0.11, p.c, a * 0.45); R3.beam(px, PH, pz, nx, ny, nz, 0.03, '#ffffff', a); if (i === 3 && Math.random() < 0.6) R3.beam(nx, ny, nz, nx + rnd(-0.5, 0.5), ny, nz + rnd(-0.5, 0.5), 0.025, p.c, a * 0.8); px = nx; pz = nz; } A.add(p.x2 * iT, PH, (p.y2 + PZ) * iT, 0.6, 0.6, Math.random() * 6, '#ffffff', 2, a, 2); break; }
    }
  }
};
// ---------- weather: a cheap procedural layer of drifting motes around the camera, one look per biome ----------
// [count, colour(s), size, fall speed (y/s), drift x, drift z, additive, sway, kind]
const WX = {
  hunt: [22, ['#fff27a', '#d6ff8a'], 0.08, 0.08, 0.25, 0.1, 1, 0.5, 'fly'],
  practice: [14, ['#ffffff', '#fff2b0'], 0.07, -0.05, 0.3, 0.1, 1, 0.4, 'fly'],
  rush: [60, ['#e0b0ff', '#ffe14d'], 0.1, 0.35, 0.05, -0.1, 1, 0.3, 'spark'],
  uplink: [140, ['#ffffff', '#dff4ff'], 0.09, -0.9, 0.35, 0.15, 0, 0.6, 'snow'],
  orbit: [90, ['#ffb04d', '#ff6a3d'], 0.09, 0.6, 0.5, -0.2, 1, 0.4, 'ember'],
  raid: [100, ['#ff9a3c', '#8a7aa0'], 0.08, 0.45, 0.2, 0.1, 1, 0.3, 'ember'],
  skirmish: [24, ['#cfc8ff', '#9dffef'], 0.08, 0.05, 0.12, 0.05, 1, 0.5, 'fly'],
};
function fract(v) { return v - Math.floor(v); }
// time-of-day layer: blinking fireflies under a neon night, slow golden motes at golden hour
R3.todFx = function (cx, cz) {
  const o = SAVE.d && SAVE.d.gfx; if ((o && o.wx === 0) || !G.tod || !G.on) return; const night = G.tod === 2, n = night ? (R3.q > 0 ? 40 : 20) : (R3.q > 0 ? 18 : 9), t = G.t, BX = 24, BZ = 18;
  for (let i = 0; i < n; i++) { const h1 = fract(Math.sin(i * 91.7) * 43758.5453), h2 = fract(Math.sin(i * 17.3) * 24634.6345), h3 = fract(Math.sin(i * 53.1) * 11975.137);
    const x = cx - BX / 2 + fract(h1 + (Math.sin(t * 0.3 + i) * 0.6 + t * (night ? 0.05 : 0.12) * (h3 - 0.3)) / BX - cx / BX) * BX, z = cz - BZ / 2 + fract(h2 + Math.cos(t * 0.27 + i * 1.7) * 0.6 / BZ - cz / BZ) * BZ;
    const y = 0.35 + h3 * (night ? 2 : 3.4) + Math.sin(t * (0.9 + h2) + i * 2) * 0.3, a = night ? Math.max(0, Math.sin(t * (1.1 + h1 * 1.4) + i * 3)) ** 3 : 0.35 + 0.35 * Math.sin(t * 0.8 + i);
    const c = night ? (i % 3 ? '#b6ff6a' : '#6af0ff') : (i % 2 ? '#ffd88a' : '#ffb07a'), s = night ? 0.06 + h2 * 0.05 : 0.05 + h2 * 0.06;
    R3.sa.add(x, y, z, s * 3.4, s * 3.4, 0, c, 1.3, a * 0.4, 0); R3.sa.add(x, y, z, s * 1.4, s * 1.4, 0, '#ffffff', 1.8, a, 0); }
};
R3.weather = function (cx, cz, opt) {
  const o = SAVE.d && SAVE.d.gfx; if (o && o.wx === 0) return;
  const mode = opt ? opt.mode : G.mode, W = WX[mode]; if (!W) return; const [n0, cols, sz, vy, vx, vz, add, sw, kind] = W, n = Math.round((R3.q > 0 ? n0 : n0 >> 1) * (opt ? 0.6 : 1)), t = opt ? opt.t : G.t, B = opt ? (add ? opt.sa : opt.sn) : add ? R3.sa : R3.sn, BX = opt ? 14 : 24, BZ = opt ? 10 : 18, BY = 5.5, y0 = opt ? -1 : 0;
  for (let i = 0; i < n; i++) {
    const h1 = fract(Math.sin(i * 12.9898) * 43758.5453), h2 = fract(Math.sin(i * 78.233) * 24634.6345), h3 = fract(Math.sin(i * 39.425) * 11975.137), sp = 0.6 + h3 * 0.8;
    const x = cx - BX / 2 + fract(h1 + (vx * t * sp + Math.sin(t * sw + i) * 0.3) / BX - cx / BX) * BX;
    const z = cz - BZ / 2 + fract(h2 + (vz * t * sp) / BZ - cz / BZ) * BZ;
    let y = fract(h3 + vy * t * sp / BY) * BY + 0.15, a = Math.min(1, y * 2, (BY - y) * 1.5);
    if (kind === 'fly') { y = 0.4 + h3 * 2.2 + Math.sin(t * 1.3 + i * 2) * 0.25; a = Math.max(0, Math.sin(t * (1.2 + h2) + i * 3)) ** 2; }
    if (kind === 'spark') a *= 0.5 + 0.5 * Math.sin(t * 6 + i);
    y += y0; const s = sz * (0.7 + h2 * 0.7) * (opt ? 0.5 : 1), c = cols[i & 1];
    if (add) { B.add(x, y, z, s * 3, s * 3, 0, c, 1.2, a * 0.5, 0); B.add(x, y, z, s, s, 0, '#ffffff', 1.6, a, 0); }
    else B.add(x, y, z, s * 1.6, s * 1.6, t * (h1 - 0.5) * 3, c, 1, a * 0.9, kind === 'snow' ? 11 : 0);
  }
  // Twilight Moon: the occasional shooting star high over the arena
  if (mode === 'skirmish' && !opt) for (let k = 0; k < 2; k++) { const ph = (t * 0.23 + k * 0.5) % 1; if (ph > 0.18) continue; const u = ph / 0.18, sx = cx - 10 + fract(Math.floor(t * 0.23 + k * 0.5) * 0.618 + k * 0.3) * 20 + u * 9, sy = 7 - u * 2.5, sz2 = cz - 6 - u * 2; for (let j = 0; j < 6; j++) R3.sa.add(sx - j * 0.35, sy + j * 0.1, sz2 - j * 0.08, 0.35 - j * 0.04, 0.35 - j * 0.04, 0, j ? '#b4a8ff' : '#ffffff', 1.5, (1 - u) * (1 - j / 6), 0); }
};
// ORBITAL CACHE: the supply pod streaks down on a targeting laser, then stands open with its core floating on a beacon
R3.cache = function () {
  const c = G.oc; let o = R3.ocM;
  if (!c || c.ph >= 2 && c.t > 0.35 || c.ph === 3) { if (o) o.visible = false; if (!c || c.ph === 3) return; }
  if (!o) o = R3.mkCache();
  o.visible = true; const iT = 1 / T, x = c.x * iT, z = c.y * iT, t = G.t, b = o.userData.b, core = o.userData.core, nose = o.userData.nose;
  R3.cacheUpd(c, o, x, z, t, b, core, nose);
};
// TESSERACT GATE portals: two standing rings of light, swirling, with a dashed warp path between them for allies
R3.mkBall = function () { const g = new TH3.Group(), G3 = geo(); g.add(part(g, G3.sph, mNeon('#ffd23a', 1.8), 0.3, 0.3, 0.3, 0, 0, 0)); const sh = part(g, G3.sph, mAdd('#ffb43a', { opacity: 0.3 }), 0.42, 0.42, 0.42, 0, 0, 0, false); const r1 = part(g, G3.tor, mNeon('#ffffff', 1.4), 0.45, 0.45, 0.45, 0, 0, 0, false), r2 = part(g, G3.tor, mNeon('#ff7a2a', 1.4), 0.39, 0.39, 0.39, 0, 0, 0, false); g.userData = { r1, r2, sh }; R3.ballM = g; };
// Comet Ball: the comet itself (a glowing core in a spinning ring), its trail, shadow and the goal mouths on the ground
R3.ballFx = function (dt) {
  const b = G.ball, P3 = R3.props || {}; if (!b || !R3.ok) { if (R3.ballM) R3.ballM.visible = false; return; }
  if (!R3.ballM) return;
  const M = R3.ballM, A = R3.ga, N = R3.gn, t = G.t, X = b.x / T, Z = b.y / T, Y = 0.36 + b.z / T, held = !!b.h, col = held ? (b.h.team === G.me.team ? '#3aa0ff' : '#ff3d6e') : '#ffb43a';
  M.visible = !b.gone; M.position.set(X, Y + (held ? Math.sin(t * 8) * 0.04 + 0.2 : 0), Z); const u = M.userData; u.r1.rotation.set(t * 3.1, t * 2.3, 0); u.r2.rotation.set(-t * 2.2, 0, t * 3.4); u.sh.scale.setScalar(0.42 + Math.sin(t * 9) * 0.04);
  const m = G.map;
  for (const gi of [0, 1]) { const y = gi === 0 ? 0.8 * T : (m.H - 0.8) * T, c = gi === 0 ? '#ff3d6e' : '#3aa0ff', near = b.gone ? 0 : clamp(1 - Math.abs(b.y - y) / (5 * T), 0, 1); A.line(8 * T, y, 13 * T, y, 1.6 * T, c, 0.12 + near * 0.18); A.line(8 * T, gi === 0 ? 1.6 * T : (m.H - 1.6) * T, 13 * T, gi === 0 ? 1.6 * T : (m.H - 1.6) * T, 4, c, 0.7, { dash: 14, off: -t * 0.6 }); }
  if (P3.goals) for (const q of P3.goals) { const mt = q.bar.material; if (mt.userData.e0 == null) mt.userData.e0 = mt.emissiveIntensity; const pulse = G.ballP > 0 && ((q.gi === 0 && b.y < m.H * T / 2) || (q.gi === 1 && b.y > m.H * T / 2)) ? 1 + Math.abs(Math.sin(t * 14)) * 2 : 1; mt.emissiveIntensity = mt.userData.e0 * pulse; }
  if (b.gone) { R3.ballTr.length = 0; return; }
  N.circle(b.x, b.y, 16 * Math.max(0.4, 1 - b.z / 200), '#000014', 0.35); A.circle(b.x, b.y, 30 + Math.sin(t * 6) * 3, col, held ? 0.7 : 0.45, { w: 3 }); if (!held) A.circle(b.x, b.y, 44, '#ffb43a', 0.2, { grad: 0.6 });
  const sp = Math.hypot(b.vx, b.vy), tr = R3.ballTr; if (sp > 160 && !held) { tr.unshift([X, Y, Z]); if (tr.length > 14) tr.length = 14; } else if (tr.length) tr.pop();
  for (let k = 1; k < tr.length; k++) { const w = 1 - k / tr.length; R3.sa.add(tr[k][0], tr[k][1], tr[k][2], 0.55 * w + 0.1, 0.55 * w + 0.1, 0, k < 3 ? '#fff2c0' : '#ffb43a', 1.5, 0.7 * w, 0); }
  R3.sa.add(X, M.position.y, Z, 1.1, 1.1, 0, '#ffb43a', 1.3, 0.45, 0);
};
R3.rifts = function () {
  if (!G.areas.length) return; const t = G.t, iT = 1 / T, me = G.me;
  for (const a of G.areas) { if (a.k !== 'rift') continue; const k = clamp(Math.min(a.t * 4, (a.life - a.t) * 3), 0, 1), ally = me && a.team === me.team;
    for (const [px, py, ph] of [[a.x, a.y, 0], [a.x2, a.y2, 1]]) { const x = px * iT, z = py * iT;
      R3.ga.circle(px, py, a.r * k, a.col, 0.3 * k, { grad: 0.6 }); R3.ga.circle(px, py, a.r + 4, a.col, 0.85 * k, { w: 3, dash: 8, off: (ph ? -t : t) * 2 });
      const N = R3.q > 0 ? 18 : 10; for (let i = 0; i < N; i++) { const q = i / N * TAU + t * (ph ? -3 : 3); R3.sa.add(x + Math.cos(q) * 0.72 * k, 1.05 + Math.sin(q) * 0.95 * k, z, 0.42, 0.42, 0, i & 1 ? a.col : a.c1, 2, k, 0); }
      R3.sa.add(x, 1.05, z, 1.7 * k, 2.3 * k, 0, a.col, 1.3, 0.6 * k, 0); R3.sa.add(x, 1.05, z, 0.8 * k, 1.2 * k, t * 2, '#ffffff', 1.7, 0.75 * k, 0); R3.sa.add(x, 1.05, z, 1.1 * k, 1.5 * k, -t * 3, a.c1, 1.5, 0.5 * k, 3); }
    if (ally) { const L = Math.hypot(a.x2 - a.x, a.y2 - a.y), n = Math.floor(L / 44), off = (t * 1.5) % 1; for (let i = 1; i < n; i++) { const f = (i + off) / n; R3.ga.circle(a.x + (a.x2 - a.x) * f, a.y + (a.y2 - a.y) * f, 5, a.col, 0.45 * k, {}); } } }
};
// team pings: a pulsing ground target, a light pillar and a hovering diamond in the ping's colour
R3.pings = function () {
  if (!G.pings || !G.pings.length || !G.me) return; const t = G.t, iT = 1 / T;
  for (const p of G.pings) { const age = t - p.t, f = age / PING_LIFE; if (f >= 1 || p.team !== G.me.team) continue; const col = PING_K[p.k][0], a = f > 0.8 ? (1 - f) / 0.2 : 1, pop = Math.min(1, age * 5), x = p.x * iT, z = p.y * iT;
    R3.ga.circle(p.x, p.y, 34 * pop, col, 0.25 * a, { grad: 0.6 }); R3.ga.circle(p.x, p.y, 38, col, 0.9 * a, { w: 3, dash: 10, off: -t });
    const rp = (age * 1.4) % 1; R3.ga.circle(p.x, p.y, 30 + rp * 60, col, (1 - rp) * 0.8 * a, { w: 2.5 });
    R3.beam(x, 0, z, x, 3.2 * pop, z, 0.05, col, 0.55 * a); const hy = 2.1 + Math.sin(t * 4) * 0.12;
    R3.sa.add(x, hy, z, 0.75 * pop, 0.75 * pop, Math.PI / 4, col, 2, a, 2); R3.sa.add(x, hy, z, 1.6 * pop, 1.6 * pop, 0, col, 1, 0.35 * a, 0); }
};
// NEON NIGHT storm: now and then a lightning bolt forks down somewhere in the arena, lights it up and rolls thunder (cosmetic only)
R3.storm = function (dt) {
  if (G.tod !== 2 || !G.on || G.cd > 0 || G.over || !R3.ok) { R3.stK = null; return; } const o = SAVE.d && SAVE.d.gfx; if (o && o.wx === 0) return;
  R3.stT = (R3.stT == null ? 7 : R3.stT) - dt;
  if (R3.stT <= 0) { const m = G.map, me = G.me; R3.stT = 9 + Math.random() * 11; let x = 0, y = 0;
    for (let i = 0; i < 8; i++) { const a = Math.random() * TAU, r = (3.5 + Math.random() * 4.5) * T; x = clamp(CAM.x + Math.cos(a) * r, 1.5 * T, (m.W - 1.5) * T); y = clamp(CAM.y + Math.sin(a) * r * 0.7, 1.5 * T, (m.H - 1.5) * T); if (!me || Math.hypot(x - me.x, y - me.y) > 3 * T) break; }
    const pts = [], n = 7; for (let i = 0; i <= n; i++) { const f = i / n, j = i === 0 || i === n ? 0 : 0.9 * (1 - f * 0.5); pts.push([x / T + (Math.random() - 0.5) * j * 2, 16 * (1 - f), y / T + (Math.random() - 0.5) * j * 2]); }
    const fk = i0 => { const a = pts[i0], q = [a]; for (let i = 1; i <= 3; i++) q.push([a[0] + (Math.random() - 0.5) * 1.6 * i, a[1] - i * 1.3, a[2] + (Math.random() - 0.5) * 1.6 * i]); return q; };
    R3.stK = { x, y, t: 0, pts, fork: fk(3 + (Math.random() * 2 | 0)) }; const mid = G.mid, dd = me ? Math.hypot(x - me.x, y - me.y) / T : 8;
    AU.play('thunder', dd < 6 ? 0 : 1, clamp(0.75 - dd * 0.03, 0.3, 0.7));
    if (R3.scar) R3.scar(x, y, 34, 'ko', '#9fd0ff'); }
  const k = R3.stK; if (!k) return; k.t += dt; if (k.t > 0.55) { R3.stK = null; return; }
  const fl = k.t < 0.07 ? 1 : k.t > 0.12 && k.t < 0.19 ? 0.85 : k.t > 0.26 && k.t < 0.3 ? 0.5 : 0.12 * (1 - k.t / 0.55);
  const seg = (P, w) => { for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; R3.beam(a[0], a[1], a[2], b[0], b[1], b[2], w * 2.6, '#6fb0ff', 0.5 * fl); R3.beam(a[0], a[1], a[2], b[0], b[1], b[2], w, '#ffffff', fl); } };
  seg(k.pts, 0.07); seg(k.fork, 0.045);
  R3.ga.circle(k.x, k.y, 60 + k.t * 120, '#bfe0ff', 0.5 * fl, { grad: 0.5 }); R3.sa.add(k.x / T, 0.4, k.y / T, 3.2, 3.2, 0, '#bfe0ff', 1.4, 0.6 * fl, 0);
  if (fl > 0.4) { R3.flash(k.x, k.y, '#cfe4ff', 260, 1.6 * fl); if (R3.out) R3.out.uniforms.uPunch.value = Math.max(R3.out.uniforms.uPunch.value, 0.28 * fl); }
};
// COMET GRAPPLE: a glowing chain from the caster to the flying hook, then to the pilot being reeled in
R3.hooks = function (dt) {
  const iT = 1 / T, chain = (a, b, col, k) => { const ax = a.x * iT, az = (a.y + PZ) * iT, bx = b.x * iT, bz = (b.y + PZ) * iT, L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.min(28, L / 0.34 | 0));
    R3.beam(ax, PH, az, bx, PH, bz, 0.05, col, 0.5 * k);
    for (let i = 1; i < n; i++) { const f = i / n, sag = Math.sin(f * Math.PI) * 0.12 * (1 - k * 0.5); R3.sa.add(ax + (bx - ax) * f, PH - sag, az + (bz - az) * f, 0.15, 0.1, Math.atan2(bz - az, bx - ax) + (i % 2) * 1.57, i % 2 ? '#ffffff' : col, 1.4, k, 0); } };
  for (const p of G.projs) if (p.kind === 'hook' && p.owner && p.owner.alive) { chain({ x: p.owner.x, y: p.owner.y - 24 }, p, p.col, 1); const x = p.x * iT, z = (p.y + PZ) * iT; R3.sa.add(x, PH, z, 0.75, 0.75, vrot(p.vx, p.vy), p.col, 1.6, 1, 14); R3.sa.add(x, PH, z, 1.3, 1.3, 0, p.col, 1, 0.45, 0); }
  const H = G.hooks; if (!H || !H.length) return;
  for (let i = H.length - 1; i >= 0; i--) { const h = H[i]; h.t += dt; if (h.t > 0.45 || !h.a.alive || !h.b.alive) { H.splice(i, 1); continue; } chain({ x: h.a.x, y: h.a.y - 24 }, { x: h.b.x, y: h.b.y - 24 }, h.col, 1 - h.t / 0.45); }
};
// death cam target: a crimson lock-on ring and chevrons over the pilot who took you down
R3.dcMark = function () {
  const e = R3.dcE, k = R3.dcK || 0; if (!e || k < 0.05 || !e.alive) return; const t = G.t, a = Math.min(1, k * 1.4), col = '#ff3d6e';
  R3.ga.circle(e.x, e.y, 52, col, 0.22 * a, { grad: 0.5 }); R3.ga.circle(e.x, e.y, 60 - k * 8, col, 0.95 * a, { w: 3.5, dash: 14, off: t * 30 });
  const rp = (t * 0.9) % 1; R3.ga.circle(e.x, e.y, 40 + rp * 70, col, (1 - rp) * 0.6 * a, { w: 2 });
  const x = e.x / T, z = e.y / T, hy = 2.6 + Math.sin(t * 5) * 0.1; R3.sa.add(x, hy, z, 0.55, 0.55, Math.PI / 4, col, 2, a, 2); R3.sa.add(x, hy, z, 1.3, 1.3, 0, col, 1, 0.3 * a, 0);
};
R3.mkCache = function () {
  { let o; const G3 = geo(), hull = mToon('#ece6f8'), trim = mToon('#ff8a2a'), dark = mToon('#3a2a52');
    o = R3.ocM = new TH3.Group(); const b = new TH3.Group(); o.add(b); o.userData.b = b;
    part(b, G3.cyl, hull, 0.4, 0.95, 0.4, 0, 0.48, 0); part(b, G3.cyl, dark, 0.43, 0.12, 0.43, 0, 0.06, 0);
    part(b, G3.cyl, mNeon('#ffd23a', 2.6), 0.415, 0.07, 0.415, 0, 0.7, 0, false); part(b, G3.cyl, mNeon('#ffd23a', 2.6), 0.415, 0.05, 0.415, 0, 0.34, 0, false);
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4, f = part(b, G3.box, trim, 0.07, 0.42, 0.3, Math.cos(a) * 0.42, 0.24, Math.sin(a) * 0.42); f.rotation.y = -a; }
    const nose = new TH3.Group(); nose.position.y = 0.95; b.add(nose); o.userData.nose = nose; part(nose, G3.cone, hull, 0.4, 0.5, 0.4, 0, 0.25, 0); part(nose, G3.cyl, trim, 0.12, 0.08, 0.12, 0, 0.52, 0);
    const core = new TH3.Group(); o.add(core); o.userData.core = core; part(core, G3.ico, mNeon('#ffd23a', 3.2), 0.24, 0.24, 0.24, 0, 0, 0, false); part(core, G3.sph, mNeon('#ffffff', 2.4), 0.11, 0.11, 0.11, 0, 0, 0, false);
    const rg = part(core, G3.tor, mNeon('#ffb43a', 2.2), 0.42, 0.42, 0.42, 0, 0, 0, false); o.userData.rg = rg;
    o.scale.setScalar(1.4); R3.world.add(o); return (R3.ocM = o); }
};
R3.cacheUpd = function (c, o, x, z, t, b, core, nose) {
  if (c.ph === 0) {
    const f = clamp(c.t / OC_FALL, 0, 1), u = 1 - f, h = u * u * 24;
    o.position.set(x + u * u * 3, h, z - u * u * 2); b.rotation.set(-u * 0.25, t * 6, u * 0.18); nose.visible = true; nose.position.y = 0.95; nose.rotation.set(0, 0, 0); core.visible = false;
    R3.beam(x, 0, z, x, 16, z, 0.05 + f * 0.03, '#ffb43a', 0.35 + f * 0.45);
    for (let k = 0; k < 9; k++) { const q = k / 9; R3.sa.add(o.position.x + u * q * 1.2, h + 1.1 + q * (2 + u * 3), o.position.z - u * q * 0.8, (1.6 - q * 1.1) * (0.6 + u * 0.6), (1.6 - q * 1.1) * (0.6 + u * 0.6), 0, k < 3 ? '#fff2c8' : k < 6 ? '#ffb43a' : '#ff5a2a', 1.4, (1 - q) * 0.85, 0); }
    R3.sn.add(x, 0.03, z, 1.2 + f * 1.8, 1.2 + f * 1.8, 0, '#140a20', 1, 0.15 + f * 0.35, 0);
  } else {
    const k = c.ph === 1 ? Math.min(1, c.t * 3) : 1; o.position.set(x, 0, z); b.rotation.set(0.1, 0.5, -0.08);
    nose.position.y = 0.95 + k * 0.8 + (c.ph === 1 ? c.t * 0.05 : 0); nose.rotation.set(k * 0.9, t * 1.5, k * 0.5); nose.visible = c.ph === 1 && c.t < 1.2; if (nose.visible) nose.scale.setScalar(1 - Math.max(0, c.t - 0.8) / 0.4);
    core.visible = true; const pu = 0.5 + 0.5 * Math.sin(t * 5); core.position.set(0, 1.25 + Math.sin(t * 2.4) * 0.12, 0); core.rotation.set(t * 0.8, t * 2, 0); core.scale.setScalar(k * (c.ph === 2 ? 1 + c.t * 5 : 1));
    o.userData.rg.rotation.set(Math.PI / 2 + Math.sin(t * 1.7) * 0.6, t * 3, 0);
    if (c.ph === 1) { R3.beam(x, 1.2, z, x, 10, z, 0.11 + pu * 0.03, '#ffd23a', 0.55 + pu * 0.2); R3.beam(x, 1.2, z, x, 10, z, 0.035, '#ffffff', 0.9);
      R3.sa.add(x, 1.25, z, 2.4 + pu * 0.6, 2.4 + pu * 0.6, 0, '#ffd23a', 1.2, 0.55, 0); R3.sa.add(x, 1.25, z, 1, 1, 0, '#ffffff', 1.6, 0.8, 0);
      for (let j = 0; j < 4; j++) { const hy = (t * 0.8 + j / 4) % 1; R3.sn.add(x, 0.1 + hy * 2.6, z, 1.1 * (1 - hy * 0.5), 1.1 * (1 - hy * 0.5), hy * 3, '#ffd23a', 1, 0.5 * (1 - hy), 4); }
      R3.ga.circle(c.x, c.y, OC_R, '#ffd23a', 0.22 + pu * 0.08, { grad: 0.7 }); R3.ga.circle(c.x, c.y, OC_R + 6, '#ffd23a', 0.9, { w: 3, dash: 14, off: -t * 0.8 }); }
  }
};
// FINAL SURGE: hot embers boil up off the turf and swirl around the camera
R3.embers = function (cx, cz, k) {
  const n = R3.q > 0 ? 110 : 45, t = G.t, B = R3.sa, BX = 24, BZ = 18, BY = 6;
  for (let i = 0; i < n; i++) {
    const h1 = fract(Math.sin(i * 91.17) * 43758.5453), h2 = fract(Math.sin(i * 17.31) * 24634.6345), h3 = fract(Math.sin(i * 53.9) * 11975.137), sp = 0.7 + h3 * 0.9;
    const x = cx - BX / 2 + fract(h1 + (Math.sin(t * 0.9 + i) * 0.6 + t * 0.2 * sp) / BX - cx / BX) * BX, z = cz - BZ / 2 + fract(h2 - cz / BZ + Math.cos(t * 0.7 + i * 1.3) * 0.02) * BZ;
    const y = fract(h3 + t * 0.55 * sp / BY) * BY, a = Math.min(1, y * 1.5, (BY - y) * 0.6) * k * (0.6 + 0.4 * Math.sin(t * 9 + i * 2.3)), s = 0.09 + h2 * 0.1;
    B.add(x, y, z, s * 3.2, s * 3.2, 0, i & 1 ? '#ff6a2a' : '#ffb03a', 1.3, a * 0.55, 0); B.add(x, y, z, s, s, 0, '#fff2c8', 1.8, a, 0);
  }
};
R3.beam = function (x1, y1, z1, x2, y2, z2, r, hex, a) {
  if (a <= 0.01) return; let b = R3.beams[R3.bi];
  if (!b) { b = new TH3.Mesh(geo().beam, mAdd('#ffffff', { side: TH3.DoubleSide })); b.renderOrder = 21; b.frustumCulled = false; R3.scene.add(b); R3.beams.push(b); }
  R3.bi++; const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, len = Math.hypot(dx, dy, dz) || 0.001;
  b.visible = true; b.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); b.scale.set(r, len, r);
  R3._v.set(dx / len, dy / len, dz / len); b.quaternion.setFromUnitVectors(R3._up, R3._v);
  const c = lin(hex); b.material.color.setRGB(c[0] * 1.8, c[1] * 1.8, c[2] * 1.8); b.material.opacity = Math.min(1, a);
};
R3._v = null; R3._up = null;
R3.lasers = function () {
  const b = G.boss; if (!b || !b.alive || !b.lasers.length) return; const iT = 1 / T;
  for (const L of b.lasers) {
    if (L.t < L.warm) continue;
    const sx = b.x * iT, sz = (b.y + PZ) * iT, ex = sx + Math.cos(L.a) * L.len * iT, ez = sz + Math.sin(L.a) * L.len * iT, w = (44 + Math.sin(G.t * 40) * 6) * iT;
    R3.beam(sx, 0.7, sz, ex, 0.7, ez, w * 0.9, b.c1, 0.35); R3.beam(sx, 0.7, sz, ex, 0.7, ez, w * 0.4, b.c2, 0.85); R3.beam(sx, 0.7, sz, ex, 0.7, ez, w * 0.14, '#ffffff', 1);
    R3.sa.add(ex, 0.7, ez, 2.2, 2.2, 0, b.c2, 1.5, 0.9, 0);
  }
};

// ---------- ground decal layer (aim, zones, warnings, shockwave rings) ----------
// Ground decals (zones, telegraphs, shock rings, mortar targets) are drawn into a canvas texture.
// Uploading it is the costly part, so it refreshes at ~30 Hz and not at all while there's nothing to show.
// Everything flat on the floor: mode zones, areas, mines, storm ring, Titan telegraphs, swings, shock
// rings and mortar targets. Rebuilt every frame from crisp SDF shapes; no canvas, no texture upload.
// super sigils: each super kind stamps its own glyph on the floor in the caster's colours, so a glance at the
// ground tells you what was just cast (and by whom) even through the particle storm
const SIGO = {};
function sigilDraw(A, s, t) {
  const f = s.t / s.life, ein = Math.min(1, s.t / 0.16), e2 = 1 - Math.pow(1 - ein, 3), al = Math.min(1, (1 - f) * 2.2) * 0.95, c = s.c, w = s.c1;
  const R = 70 * (0.55 + e2 * 0.45), spin = s.t * 1.4, ca = Math.cos(s.a), sa = Math.sin(s.a);
  const o = (k, v) => { SIGO.w = 0; SIGO.dash = 0; SIGO.off = 0; SIGO.arc = null; SIGO.glow = 0; SIGO.grad = 0; for (let i = 0; i < k.length; i++) SIGO[k[i]] = v[i]; return SIGO; };
  const poly = (x, y, n, r, rot, lw, col, a) => { for (let i = 0; i < n; i++) { const a0 = rot + i / n * TAU, a1 = rot + (i + 1) / n * TAU; A.line(x + Math.cos(a0) * r, y + Math.sin(a0) * r, x + Math.cos(a1) * r, y + Math.sin(a1) * r, lw, col, a); } };
  const rays = (x, y, n, r0, r1, rot, lw, col, a) => { for (let i = 0; i < n; i++) { const q = rot + i / n * TAU; A.line(x + Math.cos(q) * r0, y + Math.sin(q) * r0, x + Math.cos(q) * r1, y + Math.sin(q) * r1, lw, col, a); } };
  const x = s.x, y = s.y;
  switch (s.k) {
    case 'barrage': A.circle(x, y, R, c, al, o(['w', 'dash', 'off'], [4, 14, -spin * 0.3])); A.circle(x, y, R * 0.62, w, al * 0.8, o(['w', 'dash', 'off'], [3, 9, spin * 0.4])); rays(x, y, 4, R * 0.2, R * 1.15, s.a, 3, '#ffffff', al * 0.8); break;
    case 'dash': for (let i = 0; i < 4; i++) { const d = 40 + i * 46 * e2, px = x + ca * d, py = y + sa * d, b = 26; A.line(px - ca * b - sa * b, py - sa * b + ca * b, px, py, 5, i % 2 ? w : c, al * (1 - i * 0.15)); A.line(px - ca * b + sa * b, py - sa * b - ca * b, px, py, 5, i % 2 ? w : c, al * (1 - i * 0.15)); } break;
    case 'leap': case 'orbital': case 'missile': { const X = s.tx, Y = s.ty; A.circle(X, Y, R, c, al, o(['w', 'glow'], [4, 8])); A.circle(X, Y, R * 0.3, '#ffffff', al, o(['w'], [3])); rays(X, Y, 4, R * 0.45, R * 1.25, spin * 0.5 + Math.PI / 4, 4, w, al); break; }
    case 'heal': A.circle(x, y, R * 1.2, c, al * 0.18, o(['grad'], [0.7])); A.line(x - R * 0.5, y, x + R * 0.5, y, 14, '#ffffff', al * 0.85); A.line(x, y - R * 0.5, x, y + R * 0.5, 14, '#ffffff', al * 0.85); A.circle(x, y, R * 1.2, c, al, o(['w', 'dash', 'off'], [3, 22, spin * 0.2])); break;
    case 'turret': poly(s.tx, s.ty, 6, R * 0.8, spin * 0.3, 4, c, al); poly(s.tx, s.ty, 6, R * 0.45, -spin * 0.5, 3, w, al); break;
    case 'laser': case 'hook': { const L = 560 * e2; A.line(x, y, x + ca * L, y + sa * L, 26, c, al * 0.35); A.line(x, y, x + ca * L, y + sa * L, 6, '#ffffff', al); for (let i = 1; i < 6; i++) { const d = L * i / 6; A.line(x + ca * d - sa * 22, y + sa * d + ca * 22, x + ca * d + sa * 22, y + sa * d - ca * 22, 3, w, al * 0.7); } break; }
    case 'blackhole': { const X = s.tx, Y = s.ty; for (let i = 0; i < 4; i++) A.circle(X, Y, R * (0.35 + i * 0.25), i % 2 ? w : c, al * (1 - i * 0.18), o(['w', 'arc'], [4, [-spin * (2 + i) + i, 1.1]])); A.circle(X, Y, R * 0.25, '#05010c', al * 0.8, NOO); break; }
    case 'shield': poly(x, y, 6, R * 0.95, spin * 0.2, 5, c, al); poly(x, y, 6, R * 1.15, -spin * 0.2 + Math.PI / 6, 2, w, al * 0.7); break;
    case 'decoy': A.circle(x - 26, y, R * 0.6, c, al, o(['w', 'dash'], [3, 10])); A.circle(x + 26, y, R * 0.6, w, al, o(['w', 'dash'], [3, 10])); break;
    case 'buff': rays(x, y, 8, R * 0.4, R * 1.3, spin * 0.25, 5, c, al); A.circle(x, y, R * 1.3, w, al * 0.8, o(['w'], [3])); break;
    case 'stun': A.circle(x, y, R * 2.3, c, al * 0.28, o(['grad', 'arc'], [0.6, [s.a, 0.55]])); A.circle(x, y, R * 2.3, '#fffbe0', al, o(['w', 'arc'], [4, [s.a, 0.55]])); for (let i = -1; i <= 1; i++) { const q = s.a + i * 0.3; A.line(x + Math.cos(q) * R * 0.6, y + Math.sin(q) * R * 0.6, x + Math.cos(q) * R * 2.1, y + Math.sin(q) * R * 2.1, 3, w, al * 0.7); } break;
    case 'blink': case 'rift': A.circle(x, y, R * 0.8, c, al, o(['w', 'dash'], [3, 8])); A.circle(s.tx, s.ty, R * 0.9, w, al, o(['w', 'glow'], [5, 10])); A.line(x, y, s.tx, s.ty, 3, '#ffffff', al * 0.5, o(['dash'], [18])); break;
    case 'drones': for (let i = 0; i < 6; i++) { const q = spin * 2 + i / 6 * TAU; A.circle(x + Math.cos(q) * R, y + Math.sin(q) * R, 10, i % 2 ? c : w, al, NOO); } A.circle(x, y, R, c, al * 0.6, o(['w', 'dash'], [2, 6])); break;
    case 'cloak': A.circle(x, y, R * (1 + f * 0.6), c, al * 0.7, o(['w', 'dash', 'off'], [2, 5, spin])); A.circle(x, y, R * (0.6 + f * 0.6), w, al * 0.5, o(['w', 'dash'], [2, 5])); break;
    case 'wall': { const X = s.tx, Y = s.ty, px = -sa, py = ca, L = 120 * e2; A.line(X - px * L, Y - py * L, X + px * L, Y + py * L, 16, c, al * 0.4); A.line(X - px * L, Y - py * L, X + px * L, Y + py * L, 4, '#ffffff', al); break; }
    case 'freeze': { const X = s.tx, Y = s.ty; rays(X, Y, 6, 0, R * 1.1, spin * 0.15, 4, '#e8fbff', al); for (let i = 0; i < 6; i++) { const q = spin * 0.15 + i / 6 * TAU, bx = X + Math.cos(q) * R * 0.65, by = Y + Math.sin(q) * R * 0.65; A.line(bx, by, bx + Math.cos(q + 0.7) * R * 0.3, by + Math.sin(q + 0.7) * R * 0.3, 3, c, al); A.line(bx, by, bx + Math.cos(q - 0.7) * R * 0.3, by + Math.sin(q - 0.7) * R * 0.3, 3, c, al); } break; }
    case 'nova': rays(x, y, 12, R * 0.5, R * (1.1 + e2 * 0.6), spin * 0.2, 4, c, al); A.circle(x, y, R * 1.7 * e2, w, al, o(['w', 'glow'], [4, 10])); break;
    default: A.circle(x, y, R, c, al, o(['w'], [4]));
  }
}
R3.sigils = function () {
  const L = G.sigils; if (!L || !L.length) return; const dt = R3.dt || 0.016, A = R3.ga;
  for (let i = L.length - 1; i >= 0; i--) { const s = L[i]; s.t += dt; if (s.t >= s.life) { L.splice(i, 1); continue; } sigilDraw(A, s, s.t); }
};
R3.decals = function () {
  R3.sigils();
  const A = R3.ga, N = R3.gn, t = G.t, m = G.map, me = G.me, cx = m.W * T / 2, cy = m.H * T / 2;
  if (G.mode === 'uplink' && me) {
    const st = G.zoneState, col = st === 0 ? (me.team === 0 ? '#3aa0ff' : '#ff3d6e') : st === 1 ? (me.team === 1 ? '#3aa0ff' : '#ff3d6e') : st === 2 ? '#ffd23a' : '#30f0ff', R = 2.4 * T;
    A.circle(cx, cy, R, col, 0.2 + Math.sin(t * 4) * 0.05, { grad: 0.75 }); A.circle(cx, cy, R, col, 1, { w: 5, dash: 20, off: -t * 0.5 }); A.circle(cx, cy, R + 8, col, 0.35, { w: 1.5, glow: 10 });
  }
  if (G.mode === 'rush') {
    A.circle(cx, cy, 46, '#c04dff', 0.28, { grad: 0.6 });
    for (let i = 0; i < 3; i++) { const u = ((t * 30 + i * 20) % 60) / 60; A.circle(cx, cy, 40 + u * 60, '#d06bff', 0.65 * (1 - u), { w: 3 }); }
    const f = 1 - clamp(G.coreT / 7, 0, 1); if (f > 0.01) A.circle(cx, cy, 54, '#ffffff', 0.95, { w: 5, arc: [-Math.PI / 2 + f * Math.PI, f * Math.PI] });
  }
  for (const a of G.areas) {
    const f = a.t / a.life, al = Math.min(1, (1 - f) * 3) * Math.min(1, a.t * 5);
    if (a.k === 'orbital') {
      A.circle(a.x, a.y, a.r, '#ff3d6e', 0.95, { w: 4, glow: 8 }); A.circle(a.x, a.y, a.r * f, a.col, 0.18 + f * 0.3, { grad: 0.5 });
      A.circle(a.x, a.y, a.r * 0.62, '#ff3d6e', 0.6, { w: 2, dash: 10, off: t * 0.4 });
      A.line(a.x - 22, a.y, a.x + 22, a.y, 4, '#ff3d6e', 0.95); A.line(a.x, a.y - 22, a.x, a.y + 22, 4, '#ff3d6e', 0.95);
      continue;
    }
    const col = a.k === 'heal' ? '#4dff9a' : a.col;
    A.circle(a.x, a.y, a.r, col, 0.2 * al, { grad: 0.65 }); A.circle(a.x, a.y, a.r, col, 0.85 * al, { w: 3, glow: 5 });
    if (a.k === 'hole') { for (let i = 0; i < 4; i++) { const u = (t * 0.8 + i / 4) % 1; A.circle(a.x, a.y, a.r * (1 - u), col, 0.55 * al * u, { w: 3 }); } N.circle(a.x, a.y, 26 + Math.sin(t * 10) * 3, '#05010f', 0.95 * al); A.circle(a.x, a.y, 28 + Math.sin(t * 10) * 3, col, al, { w: 3, glow: 6 }); }
    else if (a.k === 'heal') for (let i = 0; i < 3; i++) { const an = t * 2 + i * 2.1, px = a.x + Math.cos(an) * a.r * 0.6, py = a.y + Math.sin(an) * a.r * 0.6; A.line(px - 8, py, px + 8, py, 4, col, 0.85 * al); A.line(px, py - 8, px, py + 8, 4, col, 0.85 * al); }
    else if (a.k === 'freeze') for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + t * 0.5; A.line(a.x, a.y, a.x + Math.cos(an) * a.r * 0.9, a.y + Math.sin(an) * a.r * 0.9, 2, '#ffffff', 0.45 * al); }
    else if (a.k === 'storm' || a.k === 'patch') A.circle(a.x, a.y, a.r * 0.7, col, 0.4 * al, { w: 2, dash: 9, off: t * (a.k === 'storm' ? 0.5 : -0.3) });
  }
  // mines: dark plate, team-coloured rim, blinking light
  for (const p of G.projs) if (p.kind === 'mineArmed' && me) {
    if (!(p.team === me.team || p.t < 0.6 || Math.hypot(me.x - p.x, me.y - p.y) < 2.5 * T)) continue;
    N.circle(p.x, p.y, 14, '#140a2a', 0.95); A.circle(p.x, p.y, 14, p.team === me.team ? '#3aa0ff' : '#ff3d6e', 0.95, { w: 2.5 });
    if (Math.sin(t * 10 + p.x) > 0) A.circle(p.x, p.y, 5, p.col, 1, { glow: 8 });
  }
  // Last Orbit storm: dim everything outside, bright rim, dashed inner ring
  if (G.ring) { const R2 = G.ring; N.outside(R2.x, R2.y, R2.r, '#4a0026', 0.34); A.circle(R2.x, R2.y, R2.r, '#ff3d6e', 0.95, { w: 6, glow: 14 }); A.circle(R2.x, R2.y, R2.r - 14, '#ff9de0', 0.5, { w: 2, dash: Math.max(12, Math.round(R2.r / 50)), off: t * 0.2 }); }
  // footprints in snow and sand, fading over a few seconds
  if (G.fp && G.fp.length && FOOT[G.mode]) { const fc = FOOT[G.mode]; let k = 0; for (const f of G.fp) { const a = 1 - (t - f.t) / 7; if (a <= 0) { k++; continue; } const al = 0.5 * Math.min(1, a * 2.5); N.circle(f.x + f.ux * 3, f.y + f.uy * 3, f.w * 0.5, fc, al, FP_O); N.circle(f.x - f.ux * 5, f.y - f.uy * 5, f.w * 0.36, fc, al, FP_O); } if (k) G.fp.splice(0, k); }
  // warp gates: a soft pool of light and a slowly turning dashed ring
  if (m.warps) for (const w of m.warps) { A.circle(w.x, w.y, 46, WARP_C, 0.2, { grad: 0.6 }); A.circle(w.x, w.y, 36, WARP_C, 0.55, { w: 2, dash: 7, off: -t * 0.5 }); }
  // jump pads: chevrons streaming toward the landing spot, and a faint landing marker
  if (m.pads) for (const p of m.pads) {
    const c = Math.cos(p.a), s = Math.sin(p.a);
    A.circle(p.x, p.y, 34, '#7dffef', 0.22, { grad: 0.6 });
    for (let k = 0; k < 3; k++) { const u = (t * 1.3 + k / 3) % 1, d = 8 + u * 58, x = p.x + c * d, y = p.y + s * d, al = Math.sin(u * Math.PI) * 0.95;
      A.line(x - c * 9 - s * 11, y - s * 9 + c * 11, x, y, 4, '#bfffe8', al, { round: 1 }); A.line(x - c * 9 + s * 11, y - s * 9 - c * 11, x, y, 4, '#bfffe8', al, { round: 1 }); }
    A.circle(p.tx, p.ty, 22, '#7dffef', 0.35, { w: 2, dash: 8, off: t * 0.4 });
  }
  // Singularity black holes: dark swirling disc with spinning dashed rings
  if (G.holes) for (const h of G.holes) { const k = Math.min(1, h.t * 3) * Math.min(1, (h.life - h.t) * 3), r = h.r * k;
    A.circle(h.x, h.y, r, '#2a0a5a', 0.45 * k, { grad: 0.2 }); N.circle(h.x, h.y, r * 0.32, '#000008', 0.8 * k);
    for (let j = 0; j < 3; j++) A.circle(h.x, h.y, r * (0.45 + j * 0.2), j === 1 ? '#c08aff' : '#9a5aff', 0.6 * k, { w: 3 - j * 0.6, dash: 14 + j * 6, off: t * (2.4 - j * 0.6) });
    R3.sa.add(h.x / T, 0.6, h.y / T, 1.4 * k, 1.4 * k, t * 4, '#c08aff', 1.6, 0.9 * k, 7); }
  // Titan telegraphs
  if (G.tele) for (const q of G.tele) {
    const f = clamp(q.t / q.dur, 0, 1), pulse = 0.5 + Math.sin(t * 18) * 0.5;
    A.circle(q.x, q.y, q.r, q.c, 0.14 + f * 0.12, { grad: 0.5 }); A.circle(q.x, q.y, q.r * f, q.c, 0.3 + 0.2 * pulse * f);
    A.circle(q.x, q.y, q.r, '#ffffff', 0.8, { w: 3, dash: 16, off: -t * 0.5 });
    if (q.met) { // a falling star: glowing core and tail dropping onto its marker, shadow growing beneath
      const u = 1 - f, iT = 1 / T, hx = (q.x + u * 260) * iT, hy = u * u * 13 + 0.4, hz = (q.y - u * 120) * iT;
      N.circle(q.x, q.y, q.r * 0.5 * f, '#000014', 0.35 * f);
      for (let k = 1; k <= 5; k++) { const v = Math.min(1, u + k * 0.05); R3.sa.add((q.x + v * 260) * iT, v * v * 13 + 0.4, (q.y - v * 120) * iT, 1.3 - k * 0.18, 1.3 - k * 0.18, 0, k < 3 ? '#ffd23a' : '#9a8cff', 1.4, 0.9 - k * 0.15, 0); }
      R3.sa.add(hx, hy, hz, 2.2, 2.2, 0, '#b4a8ff', 1.2, 0.8, 0); R3.sa.add(hx, hy, hz, 0.9, 0.9, t * 6, '#ffffff', 2, 1, 7);
    }
    for (let i = 0; i < 4; i++) { const an = i * Math.PI / 2 + t; A.line(q.x + Math.cos(an) * q.r * 0.3, q.y + Math.sin(an) * q.r * 0.3, q.x + Math.cos(an) * q.r * 0.55, q.y + Math.sin(an) * q.r * 0.55, 3, q.c, 0.9); }
  }
  // shock rings, melee swings, and scorch marks left by explosions
  for (const p of PARTS) {
    if (p.k === 'scorch') { const f = p.t / p.life, a = Math.min(1, (1 - f) * 2.5) * Math.min(1, p.t * 8); N.circle(p.x, p.y, p.r, '#120626', 0.42 * a, { grad: 0.55 }); if (f < 0.35) A.circle(p.x, p.y, p.r * 0.55, p.c, (0.35 - f) * 1.4 * a, { grad: 0.4 }); continue; }
    if (p.k === 'glow') { const f = p.t / p.life, a = 1 - f; A.circle(p.x, p.y + PZ, p.r * (0.55 + Math.sqrt(f) * 0.6), p.c, a * a * (p.w || 0.6), { grad: 0.8 }); continue; }
    if (p.k !== 'ring' && p.k !== 'arc') continue; const f = p.t / p.life, a = 1 - f;
    if (p.k === 'ring') A.circle(p.x, p.y + PZ, p.r * (0.2 + Math.sqrt(f) * 0.8), p.c, a * 0.9, { w: p.w * a + 1.5 });
    else { const r = p.r * (0.6 + f * 0.4), arc = [p.a, Math.min(Math.PI, p.arc / 2)]; A.circle(p.x, p.y + PZ, r, p.c, a * 0.4, { arc, grad: 0.7 }); A.circle(p.x, p.y + PZ, r, '#ffffff', a, { w: 4 * a + 1, arc }); }
  }
  // mortar shadows and enemy impact markers
  for (const p of G.projs) if (p.kind === 'lob') {
    N.circle(p.x, p.y, 11, '#000014', 0.32);
    if (me && p.team !== me.team && (p.dmg || p.onLand) && p.aoe) { const f = clamp(p.t / p.dur, 0, 1); A.circle(p.tx, p.ty, p.aoe, '#ff3d6e', 0.12 + f * 0.12, { grad: 0.6 }); A.circle(p.tx, p.ty, p.aoe, '#ff3d6e', 0.8, { w: 3 }); A.circle(p.tx, p.ty, p.aoe * f, '#ff3d6e', 0.5, { w: 2 }); }
  }
  // Titan laser wind-up
  const b = G.boss; if (b && b.alive) for (const L of b.lasers) if (L.t < L.warm) { const f = L.t / L.warm, sx = b.x, sy = b.y + PZ; A.line(sx, sy, sx + Math.cos(L.a) * L.len, sy + Math.sin(L.a) * L.len, 4 + f * 12, b.c1, 0.3 + 0.5 * f * (0.5 + Math.sin(t * 30) * 0.5), { dash: Math.round(L.len / 36), off: -t * 2 }); }
};

// ---------- aim indicator: flat 3D shapes on the floor (no texture uploads) ----------
R3.aim3 = function (dt) {
  const me = G.me, A = R3.ga;
  const live = me && me.alive && !G.over && G.cd <= 0, sup = INP.aimMode === 'super', show = live && (sup || INP.aimMode === 'atk' || (INP.hasMouse && !INP.touchOn));
  R3.aimF = clamp((R3.aimF || 0) + (show ? dt * 10 : -dt * 8), 0, 1); if (!live || R3.aimF <= 0.01) return;
  // touch sticks are noisy: ease the drawn angle a little (the shot itself uses the raw angle)
  let ang = INP.aimAng; if (INP.touchOn) { const c = R3.aimS != null ? R3.aimS : ang; R3.aimS = c + Math.atan2(Math.sin(ang - c), Math.cos(ang - c)) * (1 - Math.exp(-dt * 28)); ang = R3.aimS; } else R3.aimS = ang;
  const al = (INP.aimMode ? 0.34 : 0.16) * R3.aimF, col = sup ? '#ffd23a' : '#ffffff', k = sup ? me.def.sup.k : me.def.atk.k, rng = sup ? supRange(me) : atkRange(me);
  const dist = INP.aimDist != null ? clamp(INP.aimDist, T, rng) : rng, x = me.x, y = me.y, ca = Math.cos(ang), sa = Math.sin(ang), t = G.t;
  const lobLike = ['lob', 'mine', 'leap', 'heal', 'blackhole', 'freeze', 'orbital', 'storm', 'blink', 'rift'].includes(k);
  if (lobLike) {
    const area = { lob: me.def.atk.aoe, mine: 80, leap: 120, heal: 150, blackhole: 160, freeze: 150, orbital: 150, storm: 160, blink: 100, rift: 115 }[k] || 80, tx = x + ca * dist, ty = y + sa * dist;
    A.circle(tx, ty, area, col, al * 0.9, { grad: 0.65 }); A.circle(tx, ty, area, col, Math.min(1, al * 2.8), { w: 3 }); A.circle(tx, ty, area * 0.55, col, al * 1.4, { w: 2, dash: 8, off: t * 0.4 }); A.circle(tx, ty, 5, col, Math.min(1, al * 3));
    const n = 12, L = dist / T; for (let i = 1; i < n; i++) { const f = i / n, px = x / T + ca * L * f, pz = y / T + sa * L * f, py = 0.3 + Math.sin(f * Math.PI) * Math.min(2.6, 0.6 + L * 0.22); R3.sa.add(px, py, pz, 0.2, 0.2, 0, col, 1.2, al * 2.2, 0); }
    return;
  }
  const SX = sup && SIG[me.def.id] ? SIG[me.def.id].x : {};
  const disc = (r) => { A.circle(x, y, r, col, al * 0.85, { grad: 0.65 }); A.circle(x, y, r, col, Math.min(1, al * 2.6), { w: 3 }); };
  if (k === 'stun' && SX.ring) disc(4 * T);
  else if (k === 'cone' || (k === 'stun' && !SX.line) || k === 'flame' || (k === 'spread' && me.def.atk.sp > 0.5) || k === 'barrage') {
    const arc = k === 'cone' ? me.def.atk.arc : k === 'stun' ? 0.9 : k === 'barrage' ? 1.1 : k === 'flame' ? 0.35 : me.def.atk.sp, r = k === 'stun' ? 6 * T : k === 'barrage' ? 7.5 * T : rng, h = Math.min(Math.PI, arc / 2);
    A.circle(x, y, r, col, al * 0.9, { arc: [ang, h], grad: 0.7 }); A.circle(x, y, r, col, Math.min(1, al * 2.6), { w: 3, arc: [ang, h] });
    for (const s2 of [-h, h]) A.line(x, y, x + Math.cos(ang + s2) * r, y + Math.sin(ang + s2) * r, 2, col, al * 1.8);
  } else if (['nova', 'shield', 'buff', 'bubble', 'rewind', 'cloak'].includes(k)) disc({ nova: 180, shield: 140, buff: 220, bubble: 240, rewind: 130, cloak: 40 }[k]);
  else {
    const w = k === 'laser' ? 36 : k === 'wave' ? 30 : k === 'wall' ? 20 : k === 'stun' ? 22 : 12, r = k === 'dash' ? 4.4 * T : k === 'laser' ? 11.5 * T : k === 'stun' ? 10 * T : rng, ex = x + ca * r, ey = y + sa * r;
    A.line(x, y, ex, ey, w * 2, col, al * 0.85, { round: w }); A.line(x, y, ex, ey, w * 2, col, Math.min(1, al * 2.6), { round: w, w: 3 });
    A.line(x + ca * w, y + sa * w, ex - ca * w, ey - sa * w, 2.5, col, al * 1.6, { dash: Math.max(3, Math.round(r / 44)), off: -t * 1.6 });
  }
};

// ---------- camera / frame ----------
// wide tactical view: about 21 tiles across in landscape (the whole arena width), 12 on phones held
// upright, and always enough depth to see what's coming. Mouse wheel / pinch nudges it.
// Action cam (default): a low, close chase view. The walls rise up around you, bushes tower, and the view
// stretches far ahead toward the fight. Classic keeps the old high tactical view.
R3.PITCH = 0.96;
R3.act = () => true; // one camera: the adaptive chase cam
R3.camSet = function () {
  const fov = 36; R3.PITCH = 0.82; R3.fov0 = fov; // the original tactical cam: tilted top-down over a fixed arena
  if (R3.cam.fov !== fov) { R3.cam.fov = fov; R3.cam.updateProjectionMatrix(); }
};
function smooth01(x) { return x * x * (3 - 2 * x); }
R3.camDist = function () {
  const asp = VW / Math.max(1, VH), tanH = Math.tan(R3.cam.fov * Math.PI / 360), port = asp < 1, a = R3.act();
  const wantW = port ? 9 : 14.5, wantH = port ? 13 : 9.65;
  // long-range pilots get a wider view so they can actually use their reach
  const rk = G.me && G.me.def ? clamp((G.me.def.atk.rng - 6.5) / 4, 0, 1) * 0.12 : 0;
  const z = clamp((SAVE.d && SAVE.d.zoom) || 1, 0.75, 1.3);
  return Math.max(wantW / (2 * tanH * asp), wantH * Math.sin(R3.PITCH) / (2 * tanH)) * (G.mode === 'raid' ? 1.12 : 1) * z * (1 + rk) * (R3.cz || 1) / (1 + (G.zoomP || 0));
};
// wheel / trackpad: a sideways two-finger swipe orbits the camera, a pinch (ctrl+wheel) or vertical scroll zooms
addEventListener('wheel', ev => { if (!G.on || !R3.ok || !SAVE.d) return; if (ev.ctrlKey) ev.preventDefault();
  const dx = ev.deltaMode === 1 ? ev.deltaX * 16 : ev.deltaX, dy = ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaY;
  if (Math.abs(dx) > Math.abs(dy) * 0.8 && !ev.ctrlKey) { INP.camU = (INP.camU || 0) + dx * 0.0042 * (SAVE.d.camSens || 1) * (SAVE.d.camInv ? -1 : 1); INP.camT = performance.now(); INP.camV = 0; return; }
  const k = ev.ctrlKey ? Math.exp(dy * 0.012) : Math.exp(clamp(dy, -60, 60) * 0.0016); SAVE.d.zoom = clamp((SAVE.d.zoom || 1) * k, 0.72, 1.35); }, { passive: false });
R3.s2w = function (sx, sy) {
  const cam = R3.cam, v = R3._v.set(sx / VW * 2 - 1, -(sy / VH) * 2 + 1, 0.5).unproject(cam).sub(cam.position).normalize(), h = PH;
  const t = (h - cam.position.y) / v.y; if (!(t > 0)) return { x: CAM.x, y: CAM.y };
  return { x: (cam.position.x + v.x * t) * T, y: (cam.position.z + v.z * t) * T - PZ };
};
R3.proj = function (xpx, h, ypx) {
  const v = R3._v.set(xpx / T, h, ypx / T); const d = v.distanceTo(R3.cam.position); v.project(R3.cam);
  return { x: (v.x + 1) / 2 * VW, y: (1 - v.y) / 2 * VH, ok: v.z < 1 && v.z > -1, s: VH / (2 * d * Math.tan(R3.cam.fov * Math.PI / 360)) / T };
};
R3.frame = function (g, dt) {
  R3.fdt = dt;
  R3.dt = dt; R3.camSet();
  const me = G.me, m = G.map, act = R3.act();
  if (G.mapDirty && R3.tiles) { R3.buildTiles(); G.mapDirty = false; }
  G.zoomP = G.over ? lerp(G.zoomP || 0, 0.42, 1 - Math.exp(-dt * 1.6)) : Math.max(0, (G.zoomP || 0) - dt * 0.4); // push in on the finish
  let fx = me ? me.x : m.W * T / 2, fy = me ? me.y : m.H * T / 2;
  if (me && !me.alive && G.mode === 'orbit' && G.spec && G.spec.alive) { fx = G.spec.x; fy = G.spec.y; }
  // death cam: a beat after you drop, the camera drifts over to whoever took you down, then swings home before you respawn
  R3.dcT = me && !me.alive && !G.over && G.mode !== 'orbit' ? (R3.dcT || 0) + dt : 0; R3.dcK = R3.dcK || 0;
  { const kb = R3.dcT > 0.7 && me.rsp > 1.1 && G.killedBy ? G.ents.find(e => e.id === G.killedBy && e.type === 'b' && e.alive) : null;
    R3.dcK += ((kb ? 1 : 0) - R3.dcK) * (1 - Math.exp(-dt * 3.2)); if (kb) { R3.dcX = kb.x; R3.dcY = kb.y; R3.dcE = kb; } else if (R3.dcK < 0.02) R3.dcE = null;
    if (R3.dcK > 0.001 && R3.dcX != null) { const k = smooth01(clamp(R3.dcK, 0, 1)); fx = lerp(fx, R3.dcX, k); fy = lerp(fy, R3.dcY, k); } }
  // look-ahead toward the cursor, measured on screen so the camera never chases its own aim point; a dead zone means fine aim near your pilot never moves the view
  { const fl = me && me.team === 1 && G.mode !== 'orbit' ? -1 : 1; let lx = 0, ly = 0;
    if (me && me.alive && INP.hasMouse && !INP.touchOn) { const la = me.def ? clamp(me.def.atk.rng * 0.26, 1.2, 2.8) : 1.4, ux = clamp(INP.mouse.x / VW * 2 - 1, -1, 1), uy = clamp(INP.mouse.y / VH * 2 - 1, -1, 1), um = Math.hypot(ux, uy), dz = um > 0.28 ? smooth01(clamp((um - 0.28) / 0.62, 0, 1)) / um : 0, sx = ux * dz * la * T, sy = uy * dz * la * 0.75 * T, r = R3.inRot || 0; lx = sx * Math.cos(r) - sy * Math.sin(r); ly = sx * Math.sin(r) + sy * Math.cos(r); }
    else if (me && me.alive) { lx = clamp(me.vx || 0, -400, 400) * 0.0028 * T; ly = clamp(me.vy || 0, -400, 400) * 0.0022 * T; }
    const kl = 1 - Math.exp(-dt * 2.6); R3.lx = (R3.lx || 0) + (lx - (R3.lx || 0)) * kl; R3.ly = (R3.ly || 0) + (ly - (R3.ly || 0)) * kl; fx += R3.lx; fy += R3.ly; }
  // combat framing: lean toward your nearest visible foe so the two of you share the screen
  { let tg = null, nd = 10 * T; if (me && me.alive && G.on && !G.over) for (const e of G.ents) if (e.type === 'b' && e.alive && e.team !== me.team && visibleTo(e, me.team)) { const d = Math.hypot(e.x - me.x, e.y - me.y); if (d < nd) { nd = d; tg = e; } }
    const w = 0, kx = 0, ky = 0, kf = 1 - Math.exp(-dt * 2.2);
    R3.fx2 = (R3.fx2 || 0) + (kx - (R3.fx2 || 0)) * kf; R3.fy2 = (R3.fy2 || 0) + (ky - (R3.fy2 || 0)) * kf; fx += R3.fx2; fy += R3.fy2; R3.frameD = tg ? nd : 0; }
  if (G.boss && G.boss.alive && me) { const d = Math.hypot(G.boss.x - fx, G.boss.y - fy); if (d < 17 * T) { const k = G.mode === 'raid' ? 0.5 : 0.4 * clamp(1.3 - d / (14 * T), 0, 1); fx = lerp(fx, G.boss.x, k); fy = lerp(fy, G.boss.y, k); } }
  if (typeof DIR !== 'undefined') [fx, fy] = DIR.focus(fx, fy);
  { // keep the arena framed: centre it when it fits, otherwise stop ~1.5 tiles past the rim
    const tanH = Math.tan(R3.cam.fov * Math.PI / 360), cd = R3.cd || R3.camDist(), hw = cd * tanH * (VW / Math.max(1, VH)), hh = cd * tanH / Math.sin(R3.PITCH);
    if (act) { // low camera: the near side shows only a few tiles, the far side a lot, so frame each edge by what it really shows
      const xm = Math.min(hw * 0.45, 3.5), ym = 1.5;
      fx = clamp(fx, Math.min(m.W / 2, xm) * T, Math.max(m.W / 2, m.W - xm) * T); fy = clamp(fy, Math.min(m.H / 2, ym) * T, Math.max(m.H / 2, m.H - ym) * T);
    } else { fx = clamp(fx, Math.min(m.W / 2, hw - 1.5) * T, Math.max(m.W / 2, m.W - hw + 1.5) * T); fy = clamp(fy, Math.min(m.H / 2, hh - 3.2) * T, Math.max(m.H / 2, m.H - hh + 3.2) * T); } }
  G.flip = !!(me && me.team === 1 && G.mode !== 'orbit');
  // critically damped follow: eases in and out with no overshoot, same feel at any frame rate
  { const st = 0.13, om = 2 / st, xx = om * dt, ex = 1 / (1 + xx + 0.48 * xx * xx + 0.235 * xx * xx * xx);
    for (let ci = 0; ci < 2; ci++) { const k = ci ? 'y' : 'x', v = ci ? 'cvy' : 'cvx', tgt = ci ? fy : fx, ch = CAM[k] - tgt, tmp = ((R3[v] || 0) + om * ch) * dt; R3[v] = ((R3[v] || 0) - om * tmp) * ex; CAM[k] = tgt + (ch + tmp) * ex; }
    if (Math.abs(CAM.x - fx) > 30 * T || Math.abs(CAM.y - fy) > 30 * T) { CAM.x = fx; CAM.y = fy; R3.cvx = R3.cvy = 0; } }
  G.shake = Math.max(0, G.shake - dt * 30);
  // finale: when the match is decided the camera sweeps low around your pilot and dollies in during the slow-mo
  if (G.over && G.on) { if (R3.ovS == null) R3.ovS = performance.now(); } else R3.ovS = null; const oT = R3.ovS != null ? (performance.now() - R3.ovS) / 1000 : 0, outro = smooth01(clamp(oT / 1.3, 0, 1));
  // Action cam turns gently toward where your pilot looks: at most ~23 degrees, eased over about two thirds of a second.
  // Gain under 1 keeps it stable with mouse aim (the turn can never chase the cursor round in circles),
  // and looking straight back leaves the view put, so a quick shot behind you doesn't whip the camera.
  { const base = G.flip ? Math.PI / 2 : -Math.PI / 2, tgt = 0; // no auto-yaw: the view only turns when you turn it
    R3.yaw = (R3.yaw || 0) + (tgt - (R3.yaw || 0)) * (1 - Math.exp(-dt * 1.5));
    // free orbit: Z / X (or middle-drag, or the top strip on touch) swing the view a full 360 around your pilot; V resets
    { const K = INP.keys || {}, live = G.on && !G.over && G.cd <= 0 && me && me.alive; if (live) INP.camU = (INP.camU || 0) + ((K['x'] ? 1 : 0) - (K['z'] ? 1 : 0)) * dt * 2.2;
      // edge orbit: the cursor resting in the outer band of the screen turns the view, faster the deeper it sits (eased in so a passing flick does nothing)
      if (live && !INP.look && INP.hasMouse && !INP.touchOn && SAVE.d.camEdge === 1 && document.hasFocus()) { const band = Math.min(110, VW * 0.075), x = INP.mouse.x, y = INP.mouse.y; let e = 0;
        if (y > 70 && y < VH - 60) { if (x < band) e = -(1 - x / band); else if (x > VW - band) e = (x - (VW - band)) / band; }
        R3.edgeK = (R3.edgeK || 0) + (e - (R3.edgeK || 0)) * (1 - Math.exp(-dt * (e ? 3.5 : 9))); if (Math.abs(R3.edgeK) > 0.02) { INP.camU = (INP.camU || 0) + Math.sign(R3.edgeK) * Math.pow(Math.abs(R3.edgeK), 1.6) * dt * 2.6 * (SAVE.d.camSens || 1); INP.camT = performance.now(); } } else R3.edgeK = 0;
      // drag inertia: a flicked orbit glides to a stop instead of halting dead
      if (INP.camV && !INP.camDrag) { INP.camU = (INP.camU || 0) + INP.camV * dt; INP.camV *= Math.exp(-dt * 5); if (Math.abs(INP.camV) < 0.02) INP.camV = 0; INP.camT = performance.now(); }
      // magnetic angles: left alone near a clean 45-degree view, the orbit settles onto it
      if (live && !INP.look && !INP.camDrag && !INP.camV && Math.abs(R3.edgeK || 0) < 0.02 && performance.now() - (INP.camT || 0) > 1200) { const q = Math.PI / 4, u = INP.camU || 0, sn = Math.round(u / q) * q; if (Math.abs(u - sn) < 0.13 && Math.abs(u - sn) > 0.0005) INP.camU = u + (sn - u) * (1 - Math.exp(-dt * 3)); }
      // respawn: the view swings back to its home angle so you come back facing the arena
      { const al = !!(me && me.alive); if (al && R3.wasDead) { INP.camU = Math.round((INP.camU || 0) / TAU) * TAU; INP.camP = 0; INP.camV = 0; } R3.wasDead = !!(me && !me.alive && G.on); }
      // threat turn: hit from off screen and the view swings partway toward the attacker (never while you're steering it yourself)
      if (live && !INP.look && SAVE.d.camTurn === 1 && G.lastHitBy && G.lastHitT > (R3.thrT || 0) && performance.now() - (INP.camT || 0) > 1500) { R3.thrT = G.lastHitT; const src = G.ents.find(q => q.id === G.lastHitBy && q.alive);
        if (src) { const p = R3.proj(src.x, 1, src.y); if (p && (p.x < 0 || p.x > VW || p.y < 0 || p.y > VH)) { const base = G.flip ? Math.PI / 2 : -Math.PI / 2, ang = Math.atan2(src.y - me.y, src.x - me.x) - base - R3.yaw - (INP.camU || 0); const d = Math.atan2(Math.sin(ang), Math.cos(ang)); INP.camU = (INP.camU || 0) + d * 0.6; } } }
      const want = INP.camU || 0, wp = INP.camP || 0;
      R3.uyaw = (R3.uyaw || 0) + (want - (R3.uyaw || 0)) * (1 - Math.exp(-dt * (INP.look ? 32 : 10))); R3.upit = (R3.upit || 0) + (wp - (R3.upit || 0)) * (1 - Math.exp(-dt * 10)); }
    R3.inRot = (G.flip ? Math.PI : 0) + R3.yaw + R3.uyaw; }
    // adaptive framing: pull back a touch when a fight is on (nearest foe in view) or you're moving fast; tilt a little lower and closer when it's calm
  { let near = 99; if (me && me.alive && G.on) for (const e of G.ents) if (e.type === 'b' && e.alive && e.team !== me.team && visibleTo(e, me.team)) near = Math.min(near, Math.hypot(e.x - me.x, e.y - me.y) / T);
    const fight = me && me.alive ? clamp((10 - near) / 5, 0, 1) : 0, spd = me ? clamp(Math.hypot(me.vx || 0, me.vy || 0) / 420, 0, 1) : 0, k = 1 - Math.exp(-dt * 1.6);
    const air = me ? Math.min(0.16, (me.z || 0) / T * 0.06) : 0, low = me && me.alive && me.hp < me.maxHp * 0.35 ? fight * 0.05 : 0;
    const fit = R3.frameD > 6 * T ? Math.min(0.12, (R3.frameD / T - 6) * 0.03) : 0; R3.cz = (R3.cz || 1) + ((1 + fit + air) - (R3.cz || 1)) * k * 0.6;
    // speed FOV: a slight widen at speed (dashes, pads) for a sense of rush
    { const want = (R3.fov0 || 42) * (1 + air * 0.25); if (Math.abs(R3.cam.fov - want) > 0.02) { R3.cam.fov += (want - R3.cam.fov) * k * 2; R3.cam.updateProjectionMatrix(); } } R3.cp = (R3.cp || 0) * (1 - k); } // steady tilt: no bobbing between calm and combat
  // super swing: your own Super gets a quick cinematic arc around the pilot and a lower tilt, then eases home
  const sst = me && me.local && me.supT != null && G.on ? G.t - me.supT : 9, ssw = sst >= 0 && sst < 1.1 ? Math.sin(sst / 1.1 * Math.PI) : 0;
  const cam = R3.cam, D = R3.camDist(), pitch = clamp(R3.PITCH + (R3.upit || 0) + (R3.cp || 0) - ssw * 0.07, 0.5, 1.4) - outro * 0.2, sgn = G.flip ? -1 : 1;
  const tx = CAM.x / T, tz = CAM.y / T, sh = Math.min(G.shake, 14) * 0.01 * shakeK();
  const intro = G.cd > 0 && !G.over ? smooth01(clamp(G.cd / 3.6, 0, 1)) : 0, ia = intro * 0.75 * sgn + outro * (0.25 + Math.min(oT, 6) * 0.12) * sgn - sgn * (R3.yaw + (R3.uyaw || 0));
  R3.cd = lerp(R3.cd || D, D * (1 + intro * 1.1 - outro * 0.36 - ssw * 0.06), 1 - Math.exp(-dt * 4));
  const nt = performance.now() / 1000, n1 = Math.sin(nt * 53) * 0.6 + Math.sin(nt * 97 + 1.7) * 0.4, n2 = Math.sin(nt * 61 + 0.6) * 0.6 + Math.sin(nt * 89 + 2.9) * 0.4; // smooth shake, no white-noise jitter
  const bk = 0; void intro; // centred on the pilot
  cam.position.set(tx + n1 * sh * 0.5 + Math.sin(ia) * (Math.cos(pitch) * R3.cd + bk), 0.4 + Math.sin(pitch) * R3.cd + n2 * sh * 0.5, tz + sgn * Math.cos(ia) * (Math.cos(pitch) * R3.cd + bk));
  { const la = -bk; R3.la = la; cam.lookAt(tx - Math.sin(ia) * la, 0.55, tz - sgn * Math.cos(ia) * la); }
  // match intro: a wide crane shot sweeping over the whole arena, then a dolly down onto your pilot
  { const fly = G.cd > 0 && !G.over && G.on && G.map ? smooth01(clamp((G.cd - 1.25) / 1.75, 0, 1)) : 0;
    if (fly > 0.001) { const mp = G.map, mx = mp.W / 2, mz = mp.H / 2, sz = Math.max(mp.W, mp.H), a = (G.cd - 1.25) * 0.3 * sgn, Rr = sz * 0.74, hy = sz * 0.66;
      cam.position.set(lerp(cam.position.x, mx + Math.sin(a) * Rr, fly), lerp(cam.position.y, hy, fly), lerp(cam.position.z, mz + sgn * Math.cos(a) * Rr, fly));
      cam.lookAt(lerp(tx, mx, fly), 0.4, lerp(tz, mz - sgn * sz * 0.05, fly)); } }
  // recoil kick: the view jolts back against your shot and settles in ~0.15 s
  if (G.kick) { const kd = Math.exp(-dt * 16); G.kick.x *= kd; G.kick.y *= kd; const ks = 0.16 * shakeK(); cam.position.x += G.kick.x * ks * sgn; cam.position.z += G.kick.y * ks * sgn; if (Math.abs(G.kick.x) + Math.abs(G.kick.y) < 0.01) G.kick = null; }
  if (typeof DIR !== 'undefined') { const rl = DIR.rollNow(); if (Math.abs(rl) > 0.0005) cam.rotateZ(rl); }
  { // x-ray: you, plus the nearest pilots you can see, punch see-through holes in anything blocking the view
    const xp = R3.uXP.value; R3.uCP.value.copy(cam.position); let n = 0;
    if (me && me.alive) xp[n++].set(me.x / T, 0.55 + (me.z || 0) / T, me.y / T, 1);
    if (me) { const L = R3._xl || (R3._xl = []); L.length = 0;
      for (const e of G.ents) { if (e === me || !e.alive || (e.type !== 'b' && e.type !== 'boss' && !e.boss) || (e.team !== me.team && !visibleTo(e, me.team))) continue; const d = Math.hypot(e.x - me.x, e.y - me.y); if (d < 16 * T) L.push([d, e]); }
      L.sort((a, b) => a[0] - b[0]); for (let i = 0; i < L.length && n < 5; i++) { const e = L[i][1]; xp[n++].set(e.x / T, 0.55 + (e.z || 0) / T, e.y / T, e.team === me.team ? 0.75 : 0.95); } }
    for (; n < 5; n++) xp[n].w = 0; }
  if (G.tod === 1) R3.key.position.set(tx - 13, 8.5, tz + 7 * sgn); else R3.key.position.set(tx - 7, 16, tz + 6 * sgn); R3.key.target.position.set(tx, 0, tz); R3.rim.position.set(tx + 6, 7, tz - 12 * sgn); R3.rim.target.position.set(tx, 0.5, tz); R3.fill.position.set(tx - 8, 4, tz + 8 * sgn); R3.fill.target.position.set(tx, 0.5, tz); // golden hour: a low sun throws long shadows
  R3.space.position.copy(cam.position); R3.space.rotation.y = Math.PI / 2 - (G.tod === 1 ? Math.atan2(7 * sgn, -13) : Math.atan2(6 * sgn, -7)); if (R3.space.userData.tick) R3.space.userData.tick(G.t);
  R3.uTime.value = G.t; R3.uCloud.value = R3.q > 0 ? 0.3 : 0;
  // asteroids drift
  if (R3.floaters) for (const F of R3.floaters) { const mx = R3._m, q = R3._q, sv = R3._s; F.list.forEach((a, i) => { a.r += a.v * dt; q.setFromEuler(R3._e.set(F.spin ? a.r : 0, F.spin ? a.r * 0.7 : a.r, 0)); sv.setScalar(a.s); R3._p.set(a.x, a.y + Math.sin(G.t * 0.3 + i) * a.bob, a.z); mx.compose(R3._p, q, sv); F.meshes[0].setMatrixAt(i, mx); }); F.meshes[0].instanceMatrix.needsUpdate = true; }
  // bushes fade when one of yours is inside
  if (R3.fern && me) { const ia = R3.fernA; let dirty = false; if (!R3.fernL || R3.fernL.src !== R3.fernIdx) { R3.fernL = [...R3.fernIdx]; R3.fernL.src = R3.fernIdx; } for (let fi = 0; fi < R3.fernL.length; fi++) { const idx = R3.fernL[fi][0], k = R3.fernL[fi][1]; const bx = (idx % m.W + 0.5) * T, by = ((idx / m.W) | 0) * T + T / 2; let near = false; for (const e of G.ents) if (e.type === 'b' && e.alive && e.team === me.team && Math.abs(e.x - bx) < T * 1.6 && Math.abs(e.y - by) < T * 1.6) { near = true; break; } const tgt = near ? 0.4 : 1, nv = ia[k] + (tgt - ia[k]) * Math.min(1, dt * 8); if (Math.abs(nv - ia[k]) > 0.002) { ia[k] = nv; dirty = true; } } if (dirty) R3.fern.geometry.attributes.iA.needsUpdate = true;
    // bushes jiggle as a pilot pushes through (only for pilots you can see, so it never gives away a hidden foe)
    const iw = R3.fernW; let wd = false; const kw = Math.exp(-dt * 3.5);
    for (const e of G.ents) if (e.type === 'b' && e.alive && (e.mv || 0) > 0.25 && (e.team === me.team || visibleTo(e, me.team))) { const k = R3.fernIdx.get(Math.floor(e.y / T) * m.W + Math.floor(e.x / T)); if (k != null) { iw[k] = 1; wd = true; if (Math.random() < dt * 5) { const th = MG.th || THEMES.hunt; R3.chunks(e.x, e.y, 0.7, [th.bush[0], th.bush[2], th.bush[1]], 2, 1.3, 0.08, 1); } } }
    for (let k = 0; k < iw.length; k++) if (iw[k] > 0.004) { iw[k] *= kw; wd = true; } else if (iw[k]) { iw[k] = 0; wd = true; }
    if (wd) R3.fern.geometry.attributes.iW.needsUpdate = true; }
  // mode props
  const P3 = R3.props || {};
  if (P3.up) { const st = G.zoneState, col = st === 0 ? (me.team === 0 ? '#3aa0ff' : '#ff3d6e') : st === 1 ? (me.team === 1 ? '#3aa0ff' : '#ff3d6e') : st === 2 ? '#ffd23a' : '#30f0ff'; P3.up.ring.rotation.z += dt * 2; P3.up.core.rotation.y += dt * 3; for (const o of [P3.up.ring, P3.up.core]) { o.material.color.set(col); o.material.emissive.set(col); } P3.up.beam.material.color.set(col); }
  if (P3.rush) P3.rush.ring.scale.setScalar(0.75 + Math.sin(G.t * 3) * 0.05);
  if (P3.pads) for (const q of P3.pads) { const b = Math.max(0, 1 - (G.t - (q.pd.hitT || -9)) * 3); q.ring.scale.setScalar(0.62 + Math.sin(G.t * 4 + q.pd.x) * 0.03 + b * 0.25); q.ring.position.y = 0.11 + b * 0.25; q.core.position.y = 0.11 + b * 0.12; }
  if (P3.warps) for (const q of P3.warps) { const w = q.w, b = Math.max(0, 1 - (G.t - (w.hitT || -9)) * 2.2), X = w.x / T, Z = w.y / T, ready = !(G.me && G.me.wpT > 0);
    q.gt.rotation.y = Math.atan2(R3.cam.position.x - X, R3.cam.position.z - Z); q.arch.scale.set(0.56 + b * 0.1, 0.7 + b * 0.1 + Math.sin(G.t * 3 + w.id) * 0.015, 1.6); q.mem.material.opacity = (ready ? 0.55 : 0.22) + b * 0.4; q.base.scale.setScalar(0.74 + b * 0.25);
    for (let k = 0; k < 3; k++) R3.sa.add(X, 1.12, Z, 0.98 - k * 0.2, 1.2 - k * 0.24, -G.t * (2.4 + k) + k * 2.1, k === 2 ? '#ffffff' : WARP_C, 1.8, (ready ? 0.85 : 0.35) + b * 0.3, 13);
    R3.sa.add(X, 1.12, Z, 1.7 + b, 2 + b, 0, WARP_C, 1.4, 0.45 + b * 0.5, 0); R3.sa.add(X, 1.12, Z, 0.7, 0.9, 0, '#f0d8ff', 1.6, ready ? 0.5 : 0.2, 0);
    if (Math.random() < dt * 5) addP({ k: 'spark', x: w.x + rnd(-26, 26), y: w.y - rnd(0, 20), vx: rnd(-10, 10), vy: rnd(-90, -50), life: rnd(0.5, 0.9), c: Math.random() < 0.3 ? '#ffffff' : WARP_C, s: rnd(2, 3.5) }); }
  if (P3.storm && G.ring) { const r = G.ring.r / T; P3.storm.scale.set(r, 7, r); P3.storm.position.set(G.ring.x / T, 3.5, G.ring.y / T); }
  R3.bi = 0; R3.sli = 0;
  R3.fx3Init(); R3.fx3Upd(dt);
  R3.syncEnts(dt); R3.syncPicks(); R3.syncProjs(); R3.syncParts(); R3.lasers(); R3.cache(); R3.pings(); R3.rifts(); R3.dcMark(); R3.storm(dt); R3.hooks(dt); R3.ballFx(dt);
  for (let i = R3.bi; i < R3.beams.length; i++) R3.beams[i].visible = false;
  if (R3.slashes) for (let i = R3.sli; i < R3.slashes.length; i++) R3.slashes[i].visible = false;
  if (R3.grass && R3.grassP) { let n = 0; for (const e of G.ents) { if (n >= 8) break; if (e.type !== 'b' || !e.alive || (e.z || 0) > 30 || Math.abs(e.x / T - tx) > 14 || Math.abs(e.y / T - tz) > 11) continue; if (me && e.team !== me.team && !visibleTo(e, me.team)) continue; R3.grassP[n++].set(e.x / T, e.y / T, 0, 1); } for (; n < 8; n++) R3.grassP[n].set(0, 0, 0, 0); }
  if (R3.grass && R3.grassB) { const L = R3.gbL; for (let i = L.length - 1; i >= 0; i--) { const b = L[i]; b.t += dt; if (b.t >= b.life) L.splice(i, 1); }
    for (let i = 0; i < 4; i++) { const b = L[i]; if (!b) { R3.grassB[i].set(0, 0, -99, 0); continue; } const f = b.t / b.life, e = 1 - Math.pow(1 - f, 2.2); R3.grassB[i].set(b.x, b.z, 0.2 + e * b.r, b.s * (1 - f) * (1 - f)); } }
  if (R3.falls) { R3.falls.tx.offset.y += dt * 0.9; const v = R3.q > 0; if (R3.falls.list[0] && R3.falls.list[0].visible !== v) for (const f of R3.falls.list) f.visible = v; }
  if (R3.marks) for (const k of R3.marks) { k.grp.visible = R3.q > 0; k.grp.position.y = k.y0 + Math.sin(G.t * 0.4 + k.ph) * 0.6; k.grp.rotation.y += dt * 0.05; }
  if (R3.jumbo) { const v = R3.q > 0; for (const g of R3.jumbo.list) g.visible = v; if (v) R3.jumboDraw(); }
  if (R3.towers) for (const tw of R3.towers) { const a = G.t * tw.sp + tw.ph, tx2 = m.W / 2 + Math.cos(a) * m.W * 0.3, tz2 = m.H / 2 + Math.sin(a * 1.3) * m.H * 0.3; R3._p.set(tx2 - tw.hx, -tw.hy, tz2 - tw.hz); const L = R3._p.length(); R3._p.divideScalar(L);
    tw.bm.position.set(tw.hx, tw.hy, tw.hz); tw.bm.quaternion.setFromUnitVectors(_dn, R3._p); tw.bm.scale.set(L * 0.12, L, L * 0.12); tw.bm.visible = R3.q > 0; tw.bm.material.opacity = 0.032 + (R3.beatV || 0) * 0.02; }
  if (R3.shafts) for (const b of R3.shafts) { b.x += b.v * dt; if (b.x > m.W + 4) b.x = -4; b.m.position.set(b.x, 6, b.z); b.m.material.opacity = (0.035 + Math.sin(G.t * 0.5 + b.ph) * 0.018) * (1 + (R3.beatV || 0) * 0.4); b.m.visible = R3.q > 0; }
  R3.updChunks(dt); R3.wTick(dt); R3.visTick(dt); R3.weather(tx, tz); R3.todFx(tx, tz);
  // the arena's neon breathes with the kick drum
  const bt = AU.beat ? AU.beat() : 0; R3.beatV = bt;
  if (R3.floorMat) { R3.floorMat.emissiveIntensity = 1.2 + bt * 0.7; const fs = G.surgeV || 0; if (fs > 0.001 || R3.fmOn) { R3.fmOn = fs > 0.001; R3.floorMat.emissive.setRGB(1, 1 - fs * 0.14, 1 - fs * 0.3); } }
  const sv = G.surgeV || 0;
  if (R3.bloom) R3.bloom.strength = 0.38 + bt * 0.07 + sv * 0.1;
  if (R3.fill && R3.key) { if (!R3.lb) R3.lb = { f: R3.fill.color.clone(), fi: R3.fill.intensity, k: R3.key.color.clone(), sc: new TH3.Color('#ff6a1a'), sk: new TH3.Color('#ffc49a') };
    if (sv > 0.001 || R3.lbOn) { R3.lbOn = sv > 0.001; R3.fill.color.copy(R3.lb.f).lerp(R3.lb.sc, sv); R3.fill.intensity = R3.lb.fi + sv * (0.75 + bt * 0.35); R3.key.color.copy(R3.lb.k).lerp(R3.lb.sk, sv * 0.7); } }
  if (sv > 0.02) R3.embers(tx, tz, sv);
  if (P3.pads) for (const q of P3.pads) { const mt = q.ring.material; if (mt.userData.e0 == null) mt.userData.e0 = mt.emissiveIntensity; mt.emissiveIntensity = mt.userData.e0 * (1 + bt * 0.6); }
  if (R3.crysMat) { R3.crysMat.emissiveIntensity = 0.32 + 0.16 * (0.5 + 0.5 * Math.sin(G.t * 2.1)) + bt * 0.18; // crystals breathe and glint
    if (R3.crysL) for (const i of R3.crysL) { if (m.t[i] !== 4) continue; const x = i % m.W + 0.5, z = ((i / m.W) | 0) + 0.5; if (Math.abs(x - tx) > 13 || Math.abs(z - tz) > 10) continue;
      const ph = fract(G.t * 0.32 + hash3(i, 7, 3)); if (ph > 0.09) continue; const u = ph / 0.09, k = Math.sin(u * Math.PI), ox = (hash3(i, 1, 2) - 0.5) * 0.5, oy = 0.55 + hash3(i, 2, 5) * 0.45;
      R3.sa.add(x + ox, oy, z, 0.9 * k, 0.9 * k, u * 1.5, '#ffffff', 2.2, k, 11); R3.sa.add(x + ox, oy, z, 1.2 * k, 1.2 * k, 0, MG.th ? MG.th.crys : '#9ff', 1.2, k * 0.6, 0); } }
  R3.sa.flush(); R3.sn.flush();
  R3.decals(); R3.aim3(dt); R3.ga.flush(); R3.gn.flush();
  if (R3.scarD && R3.scarTx && performance.now() - (R3.scarT || 0) > 250) { R3.scarD = false; R3.scarT = performance.now(); R3.scarTx.needsUpdate = true; }
  R3.grade(dt); { const tv = G.tod === 1 ? [1.08, 0.95, 0.8] : G.tod === 2 ? [0.7, 0.76, 1.06] : null; const wb = R3.wb || [1, 1, 1]; R3.out.uniforms.uTint.value.set((tv ? tv[0] : 1) * wb[0], (tv ? tv[1] : 1) * wb[1], (tv ? tv[2] : 1) * wb[2]); } for (const l of R3.pl) if (l.intensity > 0.01) l.intensity *= Math.exp(-dt * 9); else l.intensity = 0;
  const pg0 = PROF.on ? performance.now() : 0; R3.r.info.reset(); R3.comp.render(dt); if (PROF.on) { const pg1 = performance.now(); PROF.gpu += pg1 - pg0; PROF.scene += pg0 - PROF.t1; PROF.tg = pg1; PROF.calls = R3.r.info.render.calls; PROF.tris = R3.r.info.render.triangles; }
  // adaptive quality: step down if the device can't keep up
  R3.adapt(dt);
  // 2D overlay: names, bars, chat, damage numbers, then the HUD
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, VW, VH);
  R3.overlay(g);
  drawHUD(g, dt);
};
R3.overlay = function (g) {
  for (const e of G.ents) {
    if (!e.alive || e.type === 'boss' || e.pending) continue; if (e.type === 'b' && !visibleTo(e, G.me.team)) continue;
    const h = (e.z || 0) / T + (e.type === 'b' ? 2.15 : e.type === 'd' ? 1.15 : 1.3), p = R3.proj(e.x, h, e.y); if (!p.ok) continue;
    const k = clamp(p.s, 0.6, 1.5); g.save(); g.translate(p.x, p.y); g.scale(k, k); overheadAt(g, e); g.restore();
  }
  for (const e of G.ents) {
    if (!e.chat || e.type !== 'b' || !e.alive) continue; const el = G.t - e.chat.t; if (el > (e.chat.d || 2.2) || el < 0 || !visibleTo(e, G.me.team)) continue;
    const CD = e.chat.d || 2.2, q = e.chat.txt ? [e.chat.txt, e.chat.c || '#ff3d6e'] : QC[e.chat.i] || QC[0], s = el < 0.15 ? el / 0.15 * 1.15 : el < 0.25 ? 1.15 - (el - 0.15) * 1.5 : 1, a = el > CD - 0.3 ? (CD - el) / 0.3 : 1, p = R3.proj(e.x, 2.15 + (e.z || 0) / T, e.y), kk = clamp(p.s, 0.6, 1.5);
    if (!p.ok) continue; g.save(); g.translate(p.x, p.y - 62 * kk); g.scale(s * kk, s * kk); g.globalAlpha = a; g.font = e.chat.txt ? '16px Bungee, "Russo One"' : '22px Bungee, "Russo One"'; const w = g.measureText(q[0]).width + 30;
    g.fillStyle = '#0b0420'; rr(g, -w / 2 - 3, -22, w + 6, 44, 18); g.fill(); g.beginPath(); g.moveTo(-10, 18); g.lineTo(0, 34); g.lineTo(12, 18); g.fill();
    g.fillStyle = '#ffffff'; rr(g, -w / 2, -19, w, 38, 15); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = mixHex(q[1], '#000000', 0.25); g.fillText(q[0], 0, 1); g.textBaseline = 'alphabetic'; g.restore();
  }
  for (const p of PARTS) {
    if (p.k !== 'text') continue; const f = p.t / p.life, a = 1 - f; if (p.y0 !== p.y0) p.y0 = p.y;
    const q = R3.proj(p.x, 1.4 + Math.max(0, p.y0 - p.y) / T, p.y0 + PZ); const sc = (f < 0.15 ? 0.6 + f / 0.15 * 0.7 : 1.3 - Math.min(0.3, (f - 0.15) * 2)) * clamp(q.s, 0.7, 1.4);
    g.save(); g.translate(q.x, q.y); g.rotate(-0.08); g.font = `${Math.round(p.s * sc * 1.05)}px Bungee, "Russo One", sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.globalAlpha = Math.min(1, a * 2);
    g.lineWidth = 7; g.strokeStyle = '#0b0420'; g.strokeText(p.txt, 0, 3); g.strokeText(p.txt, 0, 0);
    if (p.rx) { const gg = g.createLinearGradient(0, -p.s, 0, 2); gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.45, p.c); gg.addColorStop(1, p.rx); g.fillStyle = gg; g.shadowColor = p.c; g.shadowBlur = 14; } else g.fillStyle = p.c; g.fillText(p.txt, 0, 0); g.restore();
  }
  if (!G.me.alive && G.me.rsp > 0 && G.me.spawn) { const p = R3.proj(G.me.spawn.x, 0.6, G.me.spawn.y); g.font = '900 30px "Russo One"'; g.textAlign = 'center'; g.fillStyle = hexA('#7dffef', 0.85); g.fillText(Math.ceil(G.me.rsp), p.x, p.y); }
};
const HPG = new Map();
function overheadAt(g, e) {
  const w = e.type === 'b' ? 78 : 56, x0 = -w / 2, y0 = 0, col = e.type === 'crate' ? '#4dff9a' : teamCol(e);
  if (e.type === 'b') { g.font = '15px "Russo One", sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#0b0420'; const nm = e.mate ? '♦ ' + e.name : e.name; g.strokeText(nm, 0, y0 - 8); g.fillStyle = e.mate ? '#ffd23a' : col; g.fillText(nm, 0, y0 - 8); }
  g.fillStyle = '#0b0420'; rr(g, x0 - 3, y0 - 3, w + 6, 16, 6); g.fill();
  // the bar eases to its value; lost health lingers as a pale chip that drains after a beat
  const f = clamp(e.hp / e.maxHp, 0, 1), dt = R3.dt || 0.016;
  if (e.hpF == null || e.hpF > 1.0001) { e.hpF = e.hpC = f; e.hpT = 0; }
  e.hpF += (f - e.hpF) * (1 - Math.exp(-dt * (f > e.hpF ? 8 : 30)));
  if (f < e.hpC - 0.002) { e.hpT += dt; if (e.hpT > 0.35) e.hpC += (f - e.hpC) * (1 - Math.exp(-dt * 5)); } else { e.hpC = Math.max(f, e.hpF); e.hpT = 0; }
  if (f < (e.hpL == null ? f : e.hpL) - 0.002) e.hpT = 0; e.hpL = f;
  const gk = col + w; let gr = HPG.get(gk); if (!gr) { gr = g.createLinearGradient(x0, 0, x0 + w, 0); gr.addColorStop(0, mixHex(col, '#ffffff', 0.2)); gr.addColorStop(1, col); HPG.set(gk, gr); }
  if (e.hpC > e.hpF + 0.004) { g.fillStyle = '#fff3d6'; g.globalAlpha *= 0.85; rr(g, x0, y0, Math.max(4, w * e.hpC), 10, 4); g.fill(); g.globalAlpha /= 0.85; }
  g.fillStyle = gr; rr(g, x0, y0, Math.max(4, w * e.hpF), 10, 4); g.fill();
  if (e.type !== 'b') return;
  g.textAlign = 'center'; g.font = '800 10px "Russo One", sans-serif'; g.fillStyle = '#fff'; g.fillText(Math.ceil(e.hp), 0, y0 + 9);
  if (e.augL && e !== G.me) augPlate(g, e, y0 + 14);
  if (e === G.me) { const n = e.maxAmmo, sw = (w - (n - 1) * 3) / n, ash = G.ammoShk > 0 ? Math.sin(G.t * 80) * G.ammoShk * 12 : 0; for (let i = 0; i < n; i++) { const fx = x0 + ash + i * (sw + 3), fy = y0 + 15; g.fillStyle = 'rgba(5,1,12,0.85)'; g.fillRect(fx, fy, sw, 6); const fill = i < Math.floor(e.ammo) ? 1 : i === Math.floor(e.ammo) ? e.rl : 0; g.fillStyle = fill >= 1 ? '#ffb020' : '#7a5a20'; g.fillRect(fx, fy, sw * fill, 6); } }
  const bx = w / 2 + 12; g.strokeStyle = '#0b0420'; g.lineWidth = 4;
  if (G.mode === 'hunt') { drawStar(g, bx, y0 + 4, 9, '#ffd23a'); g.fillStyle = '#05010c'; g.font = '900 10px "Russo One"'; g.fillText(e.bounty, bx, y0 + 8); }
  if (G.mode === 'rush' && e.cores) { g.fillStyle = '#d06bff'; g.font = '900 13px "Russo One"'; g.strokeText(e.cores, bx, y0 + 9); g.fillText(e.cores, bx, y0 + 9); }
  if (e.cells) { g.fillStyle = '#4dff9a'; g.font = '900 12px "Russo One"'; g.strokeText('+' + e.cells, -w / 2 - 14, y0 + 9); g.fillText('+' + e.cells, -w / 2 - 14, y0 + 9); }
}

// ---------- menu portraits: real 3D renders copied into the 2D UI canvases ----------
function mkPortrait() {
  const cv = mkCanvas(288, 288), r = new TH3.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.toneMapping = TH3.NeutralToneMapping || TH3.ACESFilmicToneMapping; r.toneMappingExposure = 1.02; r.setClearColor(0x000000, 0);
  const sc = new TH3.Scene(); try { sc.environment = envR(r); sc.environmentIntensity = 0.8; } catch (e) {} sc.add(new TH3.HemisphereLight(0xc8d8ff, 0x3a1a60, 1.3));
  const k = new TH3.DirectionalLight(0xfff0e0, 2.8); k.position.set(2, 4, 5); sc.add(k); const rl = new TH3.DirectionalLight(0x5ad8ff, 1.8); rl.position.set(-3, 2, -3); sc.add(rl); const pl = new TH3.DirectionalLight(0xff6ad8, 0.9); pl.position.set(-3, -1, 3); sc.add(pl);
  // ortho frame: x in [-1.15, 1.15] tiles, y in [-0.25, 2.05] → matches the 2D figure box (feet at 0, ~56 units per tile)
  const cam = new TH3.OrthographicCamera(-1.15, 1.15, 2.05, -0.25, 0.1, 50); cam.position.set(0, 0, 10);
  const piv = new TH3.Group(); piv.rotation.x = 0.26; sc.add(piv);
  return { r, cv, sc, cam, piv, cache: new Map(), cur: null };
}
R3.fig = function (g, d, p, a, t, mv, opt) {
  const PR = R3.pr; if (!PR) return false;
  const key = d.id + '|' + p.c1 + p.c2 + (p.c3 || '') + (p.holo ? 'h' : '');
  let P = PR.cache.get(key); if (!P) { P = buildPilot(d, p); P.rigS = 1.22; PR.cache.set(key, P); if (PR.cache.size > 40) { const k0 = PR.cache.keys().next().value; const old = PR.cache.get(k0); if (old !== PR.cur) disposeView(old.root); PR.cache.delete(k0); } }
  if (PR.cur !== P) { if (PR.cur) PR.piv.remove(PR.cur.root); PR.piv.add(P.root); PR.cur = P; }
  const right = Math.cos(a) >= 0; P.root.rotation.y = right ? -0.62 : -(Math.PI - 0.62);
  P.wpn.rotation.z = clamp(-Math.sin(a) * (right ? 1 : -1) * 0.7, -0.6, 0.6);
  animPilot(P, t, mv || 0, opt.fire || 0, opt.hit || 0, 0, 0); flashPilot(P, opt.hit ? 0.6 : 0);
  PR.r.render(PR.sc, PR.cam);
  g.drawImage(PR.cv, -64.4, -114.8, 128.8, 128.8);
  return true;
};

// ---------- menu showcase: your pilot on a floating planetoid, the same world the matches use ----------
// ===================== 3D NOVA POD =====================
// a chunky toon capsule with an ink outline, hex plating, an armour band with glowing studs, a gem cap and thruster
// feet. Cracks are painted into an emissive texture so they glow through the shell; a tap meter rings the pad.
function mkPod3() {
  const P = { g: new TH3.Group() }, ink = inkW(0.035);
  // shell livery: eight armour gores with bevelled seams, a star badge front and back, rivets, a hazard band
  const hx = document.createElement('canvas'); hx.width = 1024; hx.height = 512; { const c = hx.getContext('2d'), W = 1024, H = 512, n = 8, pw = W / n;
    const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, '#f2eeff'); gr.addColorStop(1, '#a89ad0'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    for (let i = 0; i < n; i++) { const x0 = i * pw - pw / 2; // each panel: lighter in the middle, darker toward its seams
      const pg = c.createLinearGradient(x0, 0, x0 + pw, 0); pg.addColorStop(0, 'rgba(40,20,100,0.5)'); pg.addColorStop(0.2, 'rgba(255,255,255,0.0)'); pg.addColorStop(0.5, 'rgba(255,255,255,0.35)'); pg.addColorStop(0.8, 'rgba(255,255,255,0.0)'); pg.addColorStop(1, 'rgba(40,20,100,0.5)');
      for (const o of [0, W]) { c.fillStyle = pg; c.fillRect(x0 + o, 0, pw, H); } }
    const seam = (x0, y0, x1, y1) => { c.lineCap = 'round'; c.strokeStyle = 'rgba(25,10,60,0.8)'; c.lineWidth = 10; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x0 + 4, y0 + 2); c.lineTo(x1 + 4, y1 + 2); c.stroke(); };
    for (let i = 0; i <= n; i++) { const x = i * pw - pw / 2; seam(x, 30, x, 230); seam(x, 290, x, 470); }
    for (const y of [118, 400]) { seam(0, y, W, y); for (let i = 0; i < n * 2; i++) { const x = i * pw / 2 + pw / 4; c.fillStyle = 'rgba(25,10,60,0.5)'; c.beginPath(); c.arc(x, y + 14, 5, 0, TAU); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x - 1.5, y + 12.5, 2.2, 0, TAU); c.fill(); } }
    c.save(); c.beginPath(); c.rect(0, 430, W, 40); c.clip(); c.fillStyle = 'rgba(25,10,60,0.42)'; for (let x = -60; x < W + 60; x += 36) { c.beginPath(); c.moveTo(x, 430); c.lineTo(x + 18, 430); c.lineTo(x + 58, 470); c.lineTo(x + 40, 470); c.closePath(); c.fill(); } c.restore();
    const star = (cx, cy, r, ri) => { c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? ri : r; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } c.closePath(); };
    for (const cx of [0, W / 2, W]) { const cy = 140 - 70; // badge sits in the upper hemisphere, facing the camera
      c.fillStyle = 'rgba(20,8,55,0.6)'; c.beginPath(); c.arc(cx, cy + 40, 58, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 5; c.stroke();
      star(cx, cy + 42, 44, 19); c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = 'rgba(25,10,60,0.7)'; c.lineWidth = 4; c.stroke(); } }
  const map = new TH3.CanvasTexture(hx); map.colorSpace = TH3.SRGBColorSpace; map.wrapS = TH3.RepeatWrapping;
  P.cc = document.createElement('canvas'); P.cc.width = 1024; P.cc.height = 512; P.cx = P.cc.getContext('2d'); P.cx.fillStyle = '#000'; P.cx.fillRect(0, 0, 1024, 512);
  P.em = new TH3.CanvasTexture(P.cc); P.em.colorSpace = TH3.SRGBColorSpace; P.em.wrapS = TH3.RepeatWrapping;
  P.bm = new TH3.MeshToonMaterial({ color: new TH3.Color('#c04dff'), map, gradientMap: toonGrad(), emissive: new TH3.Color('#ffffff'), emissiveMap: P.em, emissiveIntensity: 1.6 });
  P.uRim = { value: new TH3.Color('#ffffff') }; P.uT = { value: 0 };
  // a hard-edged cartoon gloss spot that glides over the shell, plus the coloured rim
  P.bm.onBeforeCompile = s => { s.uniforms.uRim = P.uRim; s.uniforms.uT = P.uT; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uRim; uniform float uT;\nvoid main() {').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\t{ float fr = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0); totalEmissiveRadiance += uRim * pow(fr, 2.5) * 0.9;\n\t  vec3 gd = normalize(vec3(-0.55 + sin(uT * 0.9) * 0.35, 0.55 + sin(uT * 0.6) * 0.12, 0.75)); float gl = dot(normal, gd); totalEmissiveRadiance += vec3(1.0) * (smoothstep(0.955, 0.965, gl) * 0.85 + smoothstep(0.86, 0.99, gl) * 0.12); }'); };
  P.bm.customProgramCacheKey = () => 'pod3b';
  const body = new TH3.Mesh(new TH3.CapsuleGeometry(0.6, 0.45, 12, 32), P.bm); body.position.y = 1.0; body.castShadow = true; body.add(new TH3.Mesh(body.geometry, ink));
  P.spin = new TH3.Group(); P.g.add(P.spin); P.spin.add(body); P.body = body;
  const dark = mToon('#2a1878'), band = new TH3.Mesh(new TH3.CylinderGeometry(0.66, 0.66, 0.24, 40), dark); band.position.y = 1.0; band.castShadow = true; band.add(new TH3.Mesh(band.geometry, ink)); P.spin.add(band);
  const lip = new TH3.Mesh(new TH3.CylinderGeometry(0.672, 0.672, 0.05, 40), mToon('#5a44c0')); lip.position.y = 1.1; P.spin.add(lip);
  P.neon = mNeon('#c04dff', 2.4); const sg = new TH3.SphereGeometry(0.075, 14, 10);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, s = new TH3.Mesh(sg, P.neon); s.position.set(Math.sin(a) * 0.68, 1.0, Math.cos(a) * 0.68); P.spin.add(s); }
  const cap = new TH3.Mesh(new TH3.CylinderGeometry(0.2, 0.26, 0.16, 20), dark); cap.position.y = 1.86; cap.add(new TH3.Mesh(cap.geometry, ink)); P.spin.add(cap);
  P.gem = new TH3.Mesh(new TH3.OctahedronGeometry(0.15, 0), P.neon); P.gem.scale.y = 1.35; P.gem.position.y = 2.06; P.gem.add(new TH3.Mesh(P.gem.geometry, inkW(0.02))); P.spin.add(P.gem);
  const fg = new TH3.CylinderGeometry(0.13, 0.16, 0.2, 16); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + Math.PI / 3, f = new TH3.Mesh(fg, dark); f.position.set(Math.sin(a) * 0.36, 0.17, Math.cos(a) * 0.36); f.castShadow = true; f.add(new TH3.Mesh(fg, ink)); const j = new TH3.Mesh(new TH3.CircleGeometry(0.1, 16).rotateX(Math.PI / 2), P.neon); j.position.y = -0.105; f.add(j); P.spin.add(f); }
  P.light = new TH3.PointLight(0xc04dff, 0, 7, 1.6); P.light.position.y = 1.1; P.g.add(P.light);
  // tap meter: one arc per tap, lit as the shell cracks
  { const base = new TH3.Mesh(new TH3.RingGeometry(0.96, 1.17, 64).rotateX(-Math.PI / 2), new TH3.MeshBasicMaterial({ color: 0x140a30, transparent: true, opacity: 0.85, depthWrite: false })); base.position.y = 0.1; P.g.add(base); P.base = base; }
  P.segs = []; for (let i = 0; i < 4; i++) { const a0 = i / 4 * Math.PI * 2 + 0.12, m = new TH3.Mesh(new TH3.RingGeometry(1.0, 1.13, 24, 1, a0, Math.PI / 2 - 0.24).rotateX(-Math.PI / 2), mAdd('#ffffff', { opacity: 0.25, side: TH3.DoubleSide })); m.position.y = 0.115; m.renderOrder = 2; P.g.add(m); P.segs.push(m); }
  P.key = '';
  return P;
}
// paint the cracks (2D pod coords, ±80 × ±104) onto the front of the emissive shell texture
function pod3Cracks(P, cracks, col) {
  const c = P.cx, W = 1024, H = 512; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.lineCap = 'round'; c.lineJoin = 'round';
  { // the seams and badge glow faintly in the pod's colour; the badge star burns brighter
    c.strokeStyle = hexA(col, 0.5); c.lineWidth = 2.5; for (let i = 0; i <= 8; i++) { const x = i * W / 8 - W / 16; c.beginPath(); c.moveTo(x, 34); c.lineTo(x, 226); c.moveTo(x, 294); c.lineTo(x, 466); c.stroke(); }
    for (const y of [118, 400]) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    for (const cx of [0, W / 2, W]) { c.strokeStyle = hexA(col, 0.8); c.lineWidth = 6; c.beginPath(); c.arc(cx, 110, 58, 0, TAU); c.stroke(); c.fillStyle = hexA(mixHex(col, '#ffffff', 0.5), 0.28); c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 19 : 44; c.lineTo(cx + Math.cos(a) * rr, 112 + Math.sin(a) * rr); } c.closePath(); c.fill(); } }
  const U = x => (x / 80 * 0.2) * W, V = y => (y + 104) / 208 * H;
  for (const off of [0, W, -W]) for (const k of cracks) for (const L of [k.pts, k.br]) {
    for (const [w, st] of [[32, hexA(col, 0.35)], [16, mixHex(col, '#ffffff', 0.4)], [6, '#ffffff']]) { c.strokeStyle = st; c.lineWidth = L === k.pts ? w : w * 0.65; c.beginPath(); L.forEach(([x, y], i) => i ? c.lineTo(U(x) + off, V(y)) : c.moveTo(U(x) + off, V(y))); c.stroke(); } }
  P.em.needsUpdate = true;
}
R3.pod3 = function (M, o, t) {
  if (!M.pod) { M.pod = mkPod3(); M.slot.add(M.pod.g); }
  const P = M.pod, q = o.pod, show = !!(q && q.vis); P.g.visible = !!q; P.spin.visible = show; if (!q) { P.light.intensity = 0; return; }
  const col = q.col, ch = q.charge || 0, key = col + '|' + q.cracks.length;
  if (P.key !== key) { P.key = key; P.bm.color.set(mixHex(col, '#ffffff', 0.12)); P.neon.color.set(col); P.neon.emissive.set(col); P.light.color.set(col); P.uRim.value.set(mixHex(col, '#ffffff', 0.55)); pod3Cracks(P, q.cracks, col); }
  const pxu = o.h / 2.3;
  P.g.position.set((q.sx || 0) / pxu, -(q.dy || 0) / pxu, 0);
  P.spin.rotation.set(0, Math.sin(t * 0.7) * 0.3 + (q.ry || 0), q.rz || 0); P.spin.scale.set(q.kx || 1, q.ky || 1, q.kx || 1);
  P.uT.value = t; P.bm.emissiveIntensity = 1.4 + ch * 2.5 + (q.hot || 0) * 4; P.neon.emissiveIntensity = 1.7 + ch * 2 + (q.hot || 0) * 3; P.gem.rotation.y = t * 1.8;
  P.light.intensity = show ? 1.2 + q.cracks.length * 0.5 + ch * 3 + (q.hot || 0) * 8 : 0;
  P.base.visible = !!q.meter && show; P.segs.forEach((m, i) => { const on = i < q.taps; m.visible = q.taps != null && q.meter && show; m.material.color.set(on ? mixHex(col, '#ffffff', 0.25) : '#5a4aa8'); m.material.opacity = on ? 1 : 0.5; });
  // motes orbiting the pod, pulled in tighter as it charges
  if (show) { const w = q.mw || 1.2, rk = q.mr || 1; for (let i = 0; i < 9; i++) { const a = t * w + i / 9 * Math.PI * 2, x = Math.cos(a) * 1.05 * rk + P.g.position.x, z = Math.sin(a) * 1.05 * rk, y = 1.0 + Math.sin(a * 2 + i) * 0.25 + P.g.position.y;
    M.sa.add(x, y, z, 0.32, 0.32, 0, col, 1.4, 0.9, 0); M.sa.add(x, y, z, 0.1, 0.1, 0, '#ffffff', 1.8, 1, 0); } }
};
function mkMenuScene(th) {
  const sc = new TH3.Scene(), M = { sc, th, cache: new Map() }; try { if (R3.r) { sc.environment = envR(R3.r); sc.environmentIntensity = 0.6; } } catch (e) {}
  sc.fog = new TH3.FogExp2(0x0a0420, 0.006);
  M.space = buildSky3(); sc.add(M.space);
  // the menu always shows the island at a clear midday, lit like the Overgrown Plaza
  let S0 = SKYS.hunt; if (M.space.userData.paint) { const t0 = G.tod; G.tod = 0; S0 = M.space.userData.paint('hunt') || S0; G.tod = t0; }
  sc.fog.color.set(mixHex(S0.h, S0.z, 0.2));
  sc.add(new TH3.HemisphereLight(mixHex(S0.z, S0.h, 0.32), mixHex(S0.g, '#3a2c1c', 0.45), 1.1));
  const key = new TH3.DirectionalLight(0xfff1d8, 1.7); key.position.set(-4, 9, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 30 }); sc.add(key);
  const rim = new TH3.DirectionalLight(0xbcd6ff, 0.55); rim.position.set(4, 3, -6); sc.add(rim);
  const pink = new TH3.DirectionalLight(0xffd0b0, 0.2); pink.position.set(-5, 1, 3); sc.add(pink);
  const SC0 = styCover('hunt', th), toon = stylize(mToon('#ffffff', { vertexColors: true, flatShading: true }), 'mt', { cover: SC0[0], coverK: SC0[1], ao: 0.3, macro: 0.75, rim: 0.4, scale: 1.4 }), ink = inkW(0.035);
  const add = (g, mat, x, y, z, s, ry, shadow) => { const o = new TH3.Mesh(g, mat); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = ry || 0; o.castShadow = shadow !== false; o.receiveShadow = true; const k = new TH3.Mesh(g, ink); o.add(k); return o; };
  // hero island
  const isl = new TH3.Group(); sc.add(isl); M.isl = isl;
  const ig = islandGeo(th, 2.5, 3.4, 11), top = add(ig, toon, 0, 0, 0, 1); top.receiveShadow = true; isl.add(top);
  const pad = new TH3.Mesh(new TH3.CylinderGeometry(0.85, 0.9, 0.08, 28), mToon(mixHex(th.line, '#ffffff', 0.35))); pad.position.y = 0.04; pad.receiveShadow = true; isl.add(pad);
  M.lights = [0, 1].map(i => { const g = new TH3.CylinderGeometry(0.15, 2.6, 22, 24, 1, true).translate(0, 11, 0), b = new TH3.Mesh(g, mAdd(i ? '#fff1c8' : '#dff2ff', { opacity: 0.03, side: TH3.DoubleSide })); b.position.set(i ? 2.6 : -2.6, -3, -5); sc.add(b); return b; });
  const ringM = new TH3.Mesh(new TH3.TorusGeometry(0.88, 0.035, 8, 48), mNeon(th.neon, 1.6)); ringM.rotation.x = Math.PI / 2; ringM.position.y = 0.09; isl.add(ringM); M.ring = ringM;
  // element aura: the pad ring takes the pilot's element colour and three element motes orbit them
  M.aura = new TH3.Mesh(new TH3.RingGeometry(0.2, 1.0, 48).rotateX(-Math.PI / 2), mAdd('#ffffff', { opacity: 0.16 })); M.aura.position.y = 0.095; isl.add(M.aura);
  M.motes = [0, 1, 2].map(() => { const m = new TH3.Mesh(geo().oct, mAdd('#ffffff', { opacity: 0.9 })); m.scale.setScalar(0.07); isl.add(m); return m; });
  const fern = fernGeo(th), fm = stylize(mToon('#ffffff', { vertexColors: true, emissive: new TH3.Color(th.bush[0]), emissiveIntensity: 0.08 }), 'mf', { cover: mixHex(th.bush[2], '#eef08a', 0.3), coverK: 0.5, ao: 0.5, macro: 0.7, rim: 0.55, scale: 1.4 });
  [[-1.95, 0.8, 0.6], [-0.75, -1.8, 0.66], [2.05, -1.25, 0.62], [2.0, 0.8, 0.55]].forEach(([x, z, s], i) => isl.add(add(fern, fm, x, 0, z, s, i)));
  const cg = crystalGeo(th), cm = mToon('#ffffff', { vertexColors: true, flatShading: true, emissive: new TH3.Color(th.crys), emissiveIntensity: 0.35 });
  isl.add(add(cg, cm, 0.95, 0, -1.95, 0.85, 0.5)); isl.add(add(cg, cm, -1.1, 0, -2.0, 0.65, 2));
  const wg = wallGeos(th); isl.add(add(wg[2], toon, -2.0, 0, -1.35, 0.95, 0.4)); isl.add(add(wg[0][1], toon, -0.05, 0, -2.25, 0.7, 0.3));
  // mini islands drifting behind
  M.minis = [];
  [[-9, -1.5, -10, 1.3], [8.5, -3, -12, 1.6], [-6, 3.5, -18, 1.1], [12, 2.5, -20, 1.4], [-14, -4, -8, 1.0], [5, -6, -6, 0.8]].forEach(([x, y, z, s], i) => { const o = add(islandGeo(th, 1, 1.6, i + 20), toon, x, y, z, s, i, false); sc.add(o); M.minis.push([o, y, i]); });
  M.slot = new TH3.Group(); M.slot.position.y = 0.08; isl.add(M.slot);
  // party slots either side of the hero
  const padG = new TH3.CylinderGeometry(0.5, 0.55, 0.07, 24), padM = mToon(mixHex(th.line, '#ffffff', 0.25)), rg = new TH3.TorusGeometry(0.52, 0.028, 6, 40), rm = mNeon(th.neon, 1.1);
  M.mslots = [-1, 1].map(sx => { const g = new TH3.Group(); g.position.set(sx * 1.5, 0.035, -0.5); g.rotation.y = -sx * 0.3; isl.add(g); const pad = new TH3.Mesh(padG, padM); pad.receiveShadow = true; g.add(pad); const r = new TH3.Mesh(rg, rm); r.rotation.x = Math.PI / 2; r.position.y = 0.045; g.add(r); const slot = new TH3.Group(); slot.position.y = 0.04; slot.scale.setScalar(0.9); g.add(slot); g.visible = false; return { g, slot, ring: r, cur: null }; });
  M.cam = new TH3.PerspectiveCamera(32, 1, 0.3, 1400);
  // the biome's weather drifts around the lobby island too
  M.sa = new SBatch(300, true, R3.atlas); M.sn = new SBatch(300, false, R3.atlas); sc.add(M.sa.mesh); sc.add(M.sn.mesh);
  return M;
}
R3.menu = function (o) {
  if (!R3.ok) return false;
  const th = THEMES[o.biome] || THEMES.hunt;
  if (!R3.ms || R3.ms.th !== th) { if (R3.ms) R3.ms.sc.traverse(x => { if (x.geometry && !Object.values(GEO).includes(x.geometry)) x.geometry.dispose(); }); R3.ms = mkMenuScene(th); }
  const M = R3.ms, t = o.t;
  // pilots are cached per slot; the cache never evicts one that's on stage
  const get = (tag, d, pal) => {
    const key = tag + '|' + d.id + '|' + pal.c1 + pal.c2 + (pal.holo ? 'h' : '');
    let P = M.cache.get(key); if (P) { M.cache.delete(key); M.cache.set(key, P); return P; }
    P = buildPilot(d, pal); P.rigS = 1.25; P.seed = 0.3; P.root.traverse(x => { if (x.isMesh && !x.userData.ink) x.castShadow = true; }); M.cache.set(key, P);
    const live = new Set([M.cur, ...M.mslots.map(S => S.cur), P]);
    for (const [k, v] of M.cache) { if (M.cache.size <= 9) break; if (!live.has(v)) { disposeView(v.root); M.cache.delete(k); } }
    return P;
  };
  let P = null;
  if (o.d) {
    P = get('h', o.d, o.pal);
    if (M.cur !== P) { if (M.cur) M.slot.remove(M.cur.root); M.slot.add(P.root); M.cur = P; }
    P.root.position.y = o.jump || 0; P.root.rotation.y = -Math.PI / 2 + 0.55 + Math.sin(t * 0.5) * 0.25 + (o.spin || 0);
    const mA = M.an || (M.an = { a: 9, s: 9 }); if (o.em != null) { mA.em = o.em; mA.et = o.et; } else mA.em = null;
    animPilot(P, t, 0, o.fire || 0, 0, 0, 0, null, mA);
  } else if (M.cur) { M.slot.remove(M.cur.root); M.cur = null; }
  M.mslots.forEach((S, i) => {
    S.g.visible = !!o.slots; const m = o.slots && o.mates && o.mates[i]; const Q = m ? get('m' + i, m.d, m.pal) : null;
    if (S.cur !== Q) { if (S.cur) S.slot.remove(S.cur.root); if (Q) S.slot.add(Q.root); S.cur = Q; }
    S.ring.scale.setScalar(Q ? 1 : 0.85 + Math.sin(t * 3 + i) * 0.06);
    if (Q) { Q.root.rotation.y = -Math.PI / 2 + 0.55 + Math.sin(t * 0.45 + i * 2) * 0.2; animPilot(Q, t + 1.7 * (i + 1), 0, 0, 0, 0, 0, null); }
  });
  if (o.d && M.elK !== o.d.id) { M.elK = o.d.id; const E = typeof EL !== 'undefined' && EL[elemOf(o.d)], c = new TH3.Color(E ? E.c : th.neon); M.ring.material.color.copy(c); M.ring.material.emissive.copy(c); M.aura.material.color.copy(c); for (const m of M.motes) m.material.color.set(E ? E.c2 : th.neon); }
  M.aura.visible = !!o.d; M.aura.material.opacity = 0.12 + Math.sin(t * 2.2) * 0.05 + (AU.beat ? AU.beat() * 0.08 : 0);
  M.motes.forEach((m, i) => { m.visible = !!o.d && !o.pod; const a = t * 0.9 + i * 2.094; m.position.set(Math.cos(a) * 0.95, 0.35 + Math.sin(t * 1.7 + i * 2) * 0.28 + i * 0.25, Math.sin(a) * 0.95); m.rotation.y = t * 3; m.rotation.x = t * 2; });
  // world motion
  M.isl.position.y = Math.sin(t * 0.8) * 0.08; M.isl.rotation.y = Math.sin(t * 0.2) * 0.08; M.ring.rotation.z = t * 0.5;
  if (M.lights) M.lights.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.45 + i * 2.6) * 0.55 + (i ? 0.35 : -0.35); b.material.opacity = 0.026 + Math.sin(t * 1.3 + i) * 0.01 + (AU.beat ? AU.beat() * 0.04 : 0); });
  for (const [m, y, i] of M.minis) { m.position.y = y + Math.sin(t * 0.6 + i * 1.7) * 0.35; m.rotation.y += 0.002; }
  R3.uTime.value = t;
  M.sa.n = 0; M.sn.n = 0; R3.weather(0, -1, { mode: o.biome, t, sa: M.sa, sn: M.sn }); if (o.pod || M.pod) R3.pod3(M, o, t); M.sa.flush(); M.sn.flush();
  // frame the pilot's feet at (cx, cy) on screen, `h` px tall
  const cam = M.cam, w = VW, hgt = VH; cam.aspect = w / hgt; cam.fov = 32;
  const ph = o.pod ? 2.3 : 1.75, tanH = Math.tan(cam.fov * Math.PI / 360), D = o.d || o.pod ? hgt * ph / (2 * tanH * o.h) : 13, pitch = 0.2;
  const fx = 0, fy = o.pod ? 1.1 : 0.95;
  cam.position.set(fx + Math.sin(t * 0.13) * 0.4, fy + Math.sin(pitch) * D, Math.cos(pitch) * D); cam.lookAt(fx, fy, 0);
  cam.clearViewOffset(); cam.setViewOffset(w, hgt, w / 2 - o.cx, hgt / 2 - (o.cy - o.h * 0.5), w, hgt); cam.updateProjectionMatrix();
  M.space.position.copy(cam.position); if (M.space.userData.tick) M.space.userData.tick(t);
  { const dt = clamp(t - (R3._mt == null ? t : R3._mt), 0, 0.1); R3._mt = t; R3.adapt(o.half ? dt / 2 : dt); }
  R3.grade(0.05); R3.out.uniforms.uTint.value.set(1, 1, 1); const rp = R3.rp, s0 = rp.scene, c0 = rp.camera; rp.scene = M.sc; rp.camera = cam; R3.comp.render(); rp.scene = s0; rp.camera = c0;
  // screen spots above each party slot, for the name tags
  if (o.slots) { const v = R3._v || (R3._v = new TH3.Vector3()); o.out = M.mslots.map(S => { S.g.getWorldPosition(v); v.y += S.cur ? 1.4 : 0.75; v.project(cam); return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * hgt }; }); }
  return true;
};
// ---------- 3D energy layer: solid glowing cores for every shot, and real volumetric shapes for supers and blasts ----------
// Cores are instanced (one draw per shape); domes, light columns, rising rings, sweeping blades and crystal spikes are
// pooled meshes with a fresnel energy shader, so a super reads as a thing in the world rather than a decal on it.
const FX3_VS = `varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vP;
void main(){ mat4 im = mat4(1.0);
#ifdef USE_INSTANCING
  im = instanceMatrix;
#endif
  vec4 wp = modelMatrix * im * vec4(position, 1.0); vN = normalize(mat3(modelMatrix * im) * normal); vV = normalize(cameraPosition - wp.xyz); vP = position; vC = vec3(1.0);
#ifdef USE_INSTANCING_COLOR
  vC = instanceColor;
#endif
  gl_Position = projectionMatrix * viewMatrix * wp; }`;
const FX3_CORE = `varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vP;
void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); vec3 c = mix(vec3(1.0, 0.97, 0.92) * 1.7, vC * 2.3, smoothstep(0.12, 0.7, f)); gl_FragColor = vec4(c, 1.0); }`;
const FX3_SHELL = `uniform vec3 uC; uniform float uA, uT, uM; varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec3 vP;
void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))), rim = f * f, b = 0.0, fy = 1.0, base = 0.1;
  if (uM < 0.5) { b = smoothstep(0.86, 1.0, sin(vP.y * 22.0 - uT * 12.0) * 0.5 + 0.5) * 0.35 * (1.0 - vP.y); fy = smoothstep(0.0, 0.08, vP.y + 0.02); base = 0.0; rim = pow(f, 3.0) * 1.3; }
  else if (uM < 1.5) { b = smoothstep(0.55, 1.0, sin(atan(vP.z, vP.x) * 6.0 + vP.y * 4.0 - uT * 16.0) * 0.5 + 0.5) * 0.9; fy = 1.0 - smoothstep(0.35, 1.0, vP.y); base = 0.04; b *= 0.6; rim *= 0.8; }
  else if (uM < 2.5) { base = 0.55; rim *= 1.4; }
  else { base = 0.9; }
  vec3 c = uC * (rim * 1.8 + b + base) + vec3(1.0) * rim * rim * 0.6; gl_FragColor = vec4(c, uA * fy); }`;
R3.fx3Init = function () {
  if (R3.f3 || !R3.scene) return R3.f3; const sc = R3.scene;
  const core = new TH3.ShaderMaterial({ vertexShader: FX3_VS, fragmentShader: FX3_CORE, toneMapped: false });
  const mk = (g, N) => { const im = new TH3.InstancedMesh(g, core, N); im.instanceMatrix.setUsage(TH3.DynamicDrawUsage); im.instanceColor = new TH3.InstancedBufferAttribute(new Float32Array(N * 3), 3); im.instanceColor.setUsage(TH3.DynamicDrawUsage); im.count = 0; im.frustumCulled = false; im.renderOrder = 15; sc.add(im); return { im, n: 0, N }; };
  const blade = mergeP([0, 1, 2].map(i => new TH3.ConeGeometry(0.34, 1.3, 3).rotateZ(-Math.PI / 2).translate(0.62, 0, 0).rotateY(i / 3 * TAU))); blade.computeVertexNormals();
  const spk = mergeP(Array.from({ length: 10 }, (_, i) => new TH3.ConeGeometry(0.11, 1, 4).translate(0, 0.5, 0).rotateZ(0.32 + (i % 2) * 0.22).rotateY(-i / 10 * TAU).translate(Math.cos(i / 10 * TAU), 0, Math.sin(i / 10 * TAU)).scale(1, 0.8 + (i % 3) * 0.25, 1)));
  R3.f3 = {
    bolt: mk(new TH3.OctahedronGeometry(1, 0).scale(1, 0.32, 0.32), 260), orb: mk(new TH3.IcosahedronGeometry(1, 1), 160), shell: mk(new TH3.DodecahedronGeometry(1, 0), 60),
    blade: mk(blade, 40), cone: mk(new TH3.ConeGeometry(0.32, 1, 6).rotateZ(-Math.PI / 2), 40),
    geo: { dome: new TH3.SphereGeometry(1, 28, 12, 0, TAU, 0, Math.PI / 2), col: new TH3.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0), tor: new TH3.TorusGeometry(1, 0.05, 6, 48).rotateX(Math.PI / 2), rv: new TH3.TorusGeometry(1, 0.07, 6, 40), arc: new TH3.TorusGeometry(1, 0.1, 6, 28, 2.4).rotateX(Math.PI / 2).rotateY(1.2), spk },
    pool: [], L: [], c: new TH3.Color(), mx: new TH3.Matrix4(), q: new TH3.Quaternion(), e: new TH3.Euler(), p: new TH3.Vector3(), s: new TH3.Vector3(),
  };
  return R3.f3;
};
const FX3_M = { dome: 0, col: 1, tor: 2, rv: 2, arc: 2, spk: 3 };
// k: dome | col | tor | arc | spk; x, y world px; o: { r tiles, r0, h, rise, y0, c, life, delay, a alpha, rot, sweep }
R3.fx3 = function (k, x, y, o) {
  if (!R3.ok || !G.on || !Number.isFinite(x) || !Number.isFinite(y)) return; const F = R3.fx3Init(); if (!F) return;
  if (F.L.length >= (R3.q > 1 ? 40 : R3.q > 0 ? 24 : 10)) { const old = F.L.shift(); old.m.visible = false; F.pool.push(old.m); }
  let m = null; for (let i = 0; i < F.pool.length; i++) if (F.pool[i].userData.k === k) { m = F.pool.splice(i, 1)[0]; break; }
  if (!m) { m = new TH3.Mesh(F.geo[k], new TH3.ShaderMaterial({ vertexShader: FX3_VS, fragmentShader: FX3_SHELL, uniforms: { uC: { value: new TH3.Color() }, uA: { value: 0 }, uT: { value: 0 }, uM: { value: FX3_M[k] } }, transparent: true, depthWrite: false, blending: TH3.AdditiveBlending, side: TH3.DoubleSide, toneMapped: false })); m.userData.k = k; m.frustumCulled = false; m.renderOrder = 22; R3.scene.add(m); }
  const lc = lin(o.c || '#ffffff'); m.material.uniforms.uC.value.setRGB(lc[0], lc[1], lc[2]); m.visible = false;
  F.L.push({ m, k, x: x / T, z: y / T, t: -(o.delay || 0), life: o.life || 0.6, r: o.r || 1, r0: o.r0 == null ? (o.r || 1) * 0.15 : o.r0, h: o.h || 1, rise: o.rise || 0, y0: o.y0 || 0, a: o.a == null ? 1 : o.a, rot: o.rot || 0, sweep: o.sweep || 0 });
};
R3.fx3Upd = function (dt) {
  const F = R3.f3; if (!F) return; let j = 0;
  for (const f of F.L) { f.t += dt; const m = f.m; if (f.t >= f.life) { m.visible = false; F.pool.push(m); continue; } F.L[j++] = f; if (f.t < 0) continue;
    const u = f.t / f.life, eo = 1 - Math.pow(1 - u, 3), U = m.material.uniforms; U.uT.value = G.t; m.visible = true; m.rotation.set(0, 0, 0); m.position.set(f.x, f.y0, f.z);
    switch (f.k) {
      case 'dome': { const r = f.r0 + (f.r - f.r0) * eo; m.scale.set(r, r * 0.72, r); U.uA.value = f.a * Math.pow(1 - u, 1.6); break; }
      case 'col': { const r = f.r * (0.55 + eo * 0.6) * (1 - u * 0.5); m.scale.set(r, f.h * (0.3 + eo * 0.7), r); U.uA.value = f.a * (u < 0.1 ? u / 0.1 : 1 - (u - 0.1) / 0.9); m.rotation.y = G.t * 3; break; }
      case 'tor': { const r = f.r0 + (f.r - f.r0) * eo; m.scale.set(r, 1 + u, r); m.position.y = f.y0 + f.rise * eo; U.uA.value = f.a * (1 - u) * (1 - u); break; }
      case 'rv': { const r = f.r0 + (f.r - f.r0) * eo; m.scale.set(r, r, 1 + u * 2); m.rotation.y = Math.PI / 2 - f.rot; m.rotation.z = G.t * 4; U.uA.value = f.a * (1 - u) * (1 - u); break; }
      case 'arc': { const r = f.r * (0.8 + eo * 0.25); m.scale.set(r, 1, r); m.rotation.y = -(f.rot + f.sweep * (eo - 0.5)); U.uA.value = f.a * (1 - u * u); break; }
      case 'spk': { const up = Math.min(1, f.t / 0.09), dn = clamp((f.life - f.t) / 0.25, 0, 1), sy = f.h * easeOutBack(up) * dn; m.scale.set(f.r, Math.max(0.01, sy), f.r); U.uA.value = f.a * Math.min(1, dn * 1.5); break; }
    } }
  F.L.length = j;
};
// shot cores: called from syncProjs for every projectile, flushed once per frame
R3.core3 = function (p, x, h, z, sp) {
  const F = R3.f3; if (!F || R3.q < 1) return; let P, sx, sy, sz, yaw = 0, roll = 0, pitch = 0; const r = Math.max(6, p.r || 8) / T, k = p.kind;
  if (k === 'flame' || k === 'hook' || k === 'wave' || k === 'mineArmed') return;
  if (k === 'lob') { P = F.shell; sx = sy = sz = Math.max(0.16, r * 1.5) * (p.sub ? 0.6 : 1); yaw = p.t * 5; roll = p.t * 7; }
  else if (k === 'boom') { P = F.blade; sx = sz = Math.max(0.22, r * 1.6); sy = sx * 0.45; yaw = -(p.spin || p.t * 18); }
  else if (k === 'missile') { P = F.cone; sx = 0.5; sy = sz = 0.38; yaw = -Math.atan2(p.vy, p.vx); }
  else if (k === 'drone') { P = F.orb; sx = sy = sz = 0.17; }
  else if (p.vs && p.vs.sh) { P = F.orb; sx = sy = sz = Math.max(0.09, r * 0.62) * (p.emp ? 1.3 : 1); yaw = p.t * 6; }
  else if (sp > 120) { P = F.bolt; const L = Math.max(0.2, r * 2.3 + Math.min(0.5, sp * 0.00028)); sx = L; sy = sz = Math.max(0.24, r * 2.2) * (p.emp ? 1.3 : 1); yaw = -Math.atan2(p.vy, p.vx); roll = p.t * 26; }
  else { P = F.orb; sx = sy = sz = Math.max(0.09, r * 0.8); }
  if (P.n >= P.N) return; const i = P.n++;
  F.q.setFromEuler(F.e.set(roll, yaw, pitch, 'YXZ')); F.mx.compose(F.p.set(x, h, z), F.q, F.s.set(sx, sy, sz)); P.im.setMatrixAt(i, F.mx);
  const c = lin(p.od ? OD_COL : p.col || '#ffffff'); F.c.setRGB(c[0], c[1], c[2]); P.im.setColorAt(i, F.c);
};
R3.core3Flush = function () {
  const F = R3.f3; if (!F) return;
  for (const K of ['bolt', 'orb', 'shell', 'blade', 'cone']) { const P = F[K], im = P.im; if (im.count || P.n) { im.count = P.n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; } P.n = 0; }
};
// a super going off: a light column punches up through the caster, rings climb it, a dome blows out and crystals erupt
R3.super3 = function (e, col, c1, od, k, tx, ty, ang) {
  if (!R3.ok) return; const x = e.x, y = e.y, el = typeof elemOf === 'function' ? elemOf(e.def) : null, ec = (typeof ELEM !== 'undefined' && el && ELEM[el] && ELEM[el].c2) || c1 || col, s = e.local ? 1 : 0.8;
  R3.fx3('col', x, y, { r: 0.75 * s, h: 8, c: col, life: 0.75, a: 0.75 });
  R3.fx3('col', x, y, { r: 0.12 * s, h: 9, c: '#ffffff', life: 0.4, a: 0.6 });
  for (let i = 0; i < 3; i++) R3.fx3('tor', x, y, { r0: 0.35, r: 1.4 + i * 0.45, y0: 0.1, rise: 2.4 + i * 0.6, c: i === 1 ? c1 || col : col, life: 0.6, delay: i * 0.07 });
  R3.fx3('dome', x, y, { r0: 0.8, r: 2.6 * s, c: col, life: 0.5, a: 0.7, delay: 0.05 });
  R3.fx3('spk', x, y, { r: 1.05 * s, h: 0.9, c: ec, life: 0.85, delay: 0.04 });
  R3.fx3('tor', x, y, { r0: 0.5, r: 3.4 * s, y0: 0.06, c: '#ffffff', life: 0.45, a: 0.7 });
  if (k && Number.isFinite(tx)) R3.superK3(k, e, x, y, tx, ty, ang, col, c1 || col, ec);
  if (od) { R3.fx3('dome', x, y, { r0: 0.6, r: 3.6, c: OD_COL, life: 0.65, delay: 0.06 }); R3.fx3('tor', x, y, { r0: 1, r: 4.2, y0: 0.4, rise: 1.2, c: OD_COL, life: 0.7, delay: 0.1 }); }
};
// blasts get a real shockwave dome (and big ones a ground ring and crystal crown)
R3.blast3 = function (x, y, col, r) {
  if (!R3.ok || r < 55) return; const R = r / T;
  R3.fx3('dome', x, y, { r0: R * 0.2, r: R * 1.05, c: col, life: clamp(0.3 + R * 0.06, 0.32, 0.6), a: 0.6 });
  if (r >= 100) { R3.fx3('tor', x, y, { r0: R * 0.4, r: R * 1.5, y0: 0.05, c: '#ffffff', life: 0.4, a: 0.6 }); if (r >= 130) R3.fx3('spk', x, y, { r: R * 0.55, h: Math.min(1.1, R * 0.32), c: col, life: 0.7 }); }
};
// melee/cone swings: a solid energy blade sweeps through the arc
R3.swing3 = function (x, y, ang, rng, arc, col, big) {
  if (!R3.ok || R3.q < 1) return; R3.fx3('arc', x, y, { r: rng / T * 0.85, rot: ang, sweep: Math.min(2.6, arc * 1.1), c: col, life: big ? 0.3 : 0.2, y0: 0.55, a: big ? 1 : 0.75 });
};
// each super family gets its own 3D signature on top of the shared cast burst
R3.superK3 = function (k, e, x, y, tx, ty, a, col, c1, ec) {
  const d = Math.hypot(tx - x, ty - y), ca = Math.cos(a), sa = Math.sin(a), along = (n, len, fn) => { for (let i = 0; i < n; i++) { const u = (i + 1) / n; fn(x + ca * len * u, y + sa * len * u, u, i); } };
  switch (k) {
    case 'laser': along(6, 11.5 * T, (px, py, u, i) => R3.fx3('rv', px, py + PZ, { r0: 0.2, r: 1.05 + (i % 2) * 0.35, rot: a, y0: PH, c: i % 2 ? c1 : col, life: 0.5, delay: u * 0.16 })); break;
    case 'dash': case 'blink': along(4, Math.min(d, 5 * T), (px, py, u, i) => R3.fx3('rv', px, py + PZ, { r0: 0.3, r: 0.9, rot: a, y0: PH, c: col, life: 0.35, delay: u * 0.12 })); break;
    case 'leap': R3.fx3('spk', tx, ty, { r: 1.6, h: 1.3, c: ec, life: 0.9, delay: 0.62 }); R3.fx3('dome', tx, ty, { r0: 0.5, r: 2.6, c: col, life: 0.45, delay: 0.62, a: 0.8 }); R3.fx3('tor', tx, ty, { r0: 0.6, r: 3.6, y0: 0.05, c: '#ffffff', life: 0.5, delay: 0.62, a: 0.7 }); break;
    case 'blackhole': case 'rift': R3.fx3('dome', tx, ty, { r0: 3.4, r: 0.4, c: '#8a3aff', life: 0.7, delay: 0.3, a: 0.8 }); for (let i = 0; i < 3; i++) R3.fx3('tor', tx, ty, { r0: 3.6 - i * 0.6, r: 0.3, y0: 0.2 + i * 0.5, c: i === 1 ? '#e0a8ff' : col, life: 0.65, delay: 0.3 + i * 0.08 }); break;
    case 'orbital': case 'storm': R3.fx3('col', tx, ty, { r: 1.1, h: 14, c: col, life: 0.9, delay: 0.2 }); R3.fx3('col', tx, ty, { r: 0.3, h: 14, c: '#ffffff', life: 0.6, delay: 0.25, a: 0.8 }); R3.fx3('spk', tx, ty, { r: 1.3, h: 1, c: ec, life: 0.8, delay: 0.35 }); break;
    case 'nova': R3.fx3('dome', x, y, { r0: 0.6, r: 4, c: col, life: 0.6, delay: 0.08, a: 0.8 }); R3.fx3('spk', x, y, { r: 2.3, h: 1.4, c: ec, life: 0.9, delay: 0.1 }); R3.fx3('spk', x, y, { r: 1.5, h: 1, c: c1, life: 0.8, delay: 0.16 }); break;
    case 'shield': case 'bubble': R3.fx3('dome', x, y, { r0: 1.4, r: 1.7, c: col, life: 1.4, a: 0.7 }); R3.fx3('tor', x, y, { r0: 1.6, r: 1.8, y0: 0.05, rise: 1.2, c: '#ffffff', life: 1.2, a: 0.6 }); break;
    case 'freeze': R3.fx3('spk', tx, ty, { r: 1.5, h: 1.4, c: '#d8f8ff', life: 1.1, delay: 0.25 }); R3.fx3('spk', tx, ty, { r: 0.8, h: 1.8, c: '#5ad0ff', life: 1.1, delay: 0.3 }); R3.fx3('dome', tx, ty, { r0: 0.4, r: 2.4, c: '#9fe8ff', life: 0.5, delay: 0.25 }); break;
    case 'heal': case 'buff': R3.fx3('col', tx, ty, { r: 1.4, h: 5, c: '#4dff9a', life: 1, delay: 0.45, a: 0.6 }); for (let i = 0; i < 3; i++) R3.fx3('tor', tx, ty, { r0: 1.8, r: 1.2, y0: 0.1, rise: 3, c: i % 2 ? '#ffffff' : '#4dff9a', life: 0.9, delay: 0.5 + i * 0.15, a: 0.8 }); break;
    case 'stun': case 'cloak': case 'decoy': case 'rewind': R3.fx3('rv', x, y + PZ, { r0: 0.3, r: 1.6, rot: a + Math.PI / 2, y0: PH, c: col, life: 0.4 }); break;
    case 'wall': case 'turret': case 'drones': R3.fx3('spk', tx, ty, { r: 1, h: 0.9, c: ec, life: 0.7, delay: 0.1 }); break;
    case 'hook': along(5, Math.min(d, 7 * T), (px, py, u) => R3.fx3('rv', px, py + PZ, { r0: 0.2, r: 0.55, rot: a, y0: PH, c: col, life: 0.3, delay: u * 0.1 })); break;
  }
};
// Star Halo: three solid stars spinning around their pilot, each with a hot glow and a short comet tail
R3.halo3 = function () {
  const F = R3.f3; if (!F || typeof haloPos !== 'function') return; const iT = 1 / T, P = F.orb, A = R3.sa;
  for (const e of G.ents) { if (e.type !== 'b' || !e.alive || !e.aug) continue; const ex = e.x * iT, ez = (e.y + PZ) * iT;
    // Thunderhead: a little storm cloud rides above the pilot, flickering before each strike
    if (e.aug.storm) { const ch = clamp(((e.stormT || 0) - 1.6) / 0.8, 0, 1), bob = Math.sin(G.t * 2 + e.x) * 0.05; for (let k = 0; k < 4; k++) R3.sn.add(ex + (k - 1.5) * 0.36, 3.05 + bob + (k === 1 || k === 2 ? 0.16 : 0), ez - 0.55, 0.95, 0.7, 0, k === 1 ? '#9a9ad0' : k === 2 ? '#8282b8' : '#6a6aa0', 1, 0.95, 4);
      R3.sa.add(ex, 2.95 + bob, ez - 0.55, 1.8, 0.9, 0, '#7ab8ff', 1, 0.25 + ch * 0.5, 0);
      if (Math.random() < 0.05 + ch * 0.35) { A.add(ex + rnd(-0.4, 0.4), 3 + bob, ez - 0.55, 1.6, 1, 0, '#e8f8ff', 2.2, 0.7 + ch * 0.3, 0); A.add(ex + rnd(-0.3, 0.3), 2.4 + bob, ez - 0.5, 0.12, 0.7, rnd(-0.4, 0.4), '#ffffff', 2.4, 0.9, 6); } }
    // Phoenix not yet spent: embers lift off the pilot
    if (e.aug.phoenix && !e.phx) { if (Math.random() < 0.6) addP({ k: 'dot', x: e.x + rnd(-18, 18), y: e.y - rnd(0, 30), vx: rnd(-12, 12), vy: -rnd(60, 110), life: rnd(0.45, 0.8), c: Math.random() < 0.5 ? '#ff9a3c' : '#ffd23a', s: rnd(3, 5) }); R3.gn && R3.gn.circle && 0; A.add(ex, 0.3, ez - PZ * iT, 1.6, 1.6, 0, '#ff7a2a', 1, 0.18 + Math.sin(G.t * 6) * 0.06, 0); }
    if (!e.aug.halo) continue;
    for (let i = 0, hn = haloN(e); i < hn; i++) { const [hx, hy] = haloPos(e, i), x = hx * iT, z = (hy + PZ) * iT, y = 0.75 + Math.sin(G.t * 5 + i) * 0.08;
      A.add(x, y, z, 0.9, 0.9, 0, '#ffb43a', 1.4, 0.55, 0); A.add(x, y + 0.01, z, 0.55, 0.55, G.t * 6 + i, '#ffffff', 2, 0.9, 7);
      for (let k = 1; k < 5; k++) { const [tx, ty] = haloPos(e, i, k * 0.11); A.add(tx * iT, y, (ty + PZ) * iT, 0.42 - k * 0.07, 0.42 - k * 0.07, 0, '#ffe14d', 1.6, 0.5 - k * 0.1, 0); }
      if (P.n < P.N && R3.q > 0) { const j = P.n++; F.q.setFromEuler(F.e.set(G.t * 4, G.t * 7 + i, 0)); F.mx.compose(F.p.set(x, y, z), F.q, F.s.setScalar(0.16)); P.im.setMatrixAt(j, F.mx); const c = lin('#ffd23a'); F.c.setRGB(c[0], c[1], c[2]); P.im.setColorAt(j, F.c); } } }
};
