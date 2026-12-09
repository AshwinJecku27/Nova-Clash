// ===================== 3D ENGINE (three.js) =====================
// The match is simulated on a flat 2D plane (world px, T px per tile). This renders it as a real
// 3D scene: 1 unit = 1 tile, X = east, Z = south, Y = up. Pilots, the Titan, walls, foliage and the
// floating arena are lit meshes with shadows and bloom; particles and shots are instanced billboards;
// flat telegraphs (aim, zones, warning circles) are painted into a ground decal layer.
const R3 = { ok: false, q: 2, ents: new Map(), world: null, fpsT: 0, fpsN: 0, slow: 0 };
const TH3 = window.THREE;
const LIN = {}; // hex -> linear rgb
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
// facing +X, right hand on +Z, feet at y = 0, about 1.35 tiles tall
const BODY = {
  mech: { leg: 0.3, ty: 0.55, tw: [0.4, 0.4, 0.5], hb: 0.76, sh: 0.66 },
  slim: { leg: 0.36, ty: 0.6, tw: [0.32, 0.36, 0.38], hb: 0.8, sh: 0.7 },
  heavy: { leg: 0.28, ty: 0.56, tw: [0.54, 0.5, 0.68], hb: 0.8, sh: 0.7 },
  beast: { leg: 0.26, ty: 0.48, tw: [0.66, 0.34, 0.44], hb: 0.56, sh: 0.56, hx: 0.3 },
  orb: { hover: 1, ty: 0.62, tw: [0.27], hb: 0.86, sh: 0.62 },
  crystal: { hover: 1, ty: 0.66, tw: [0.3], hb: 0.98, sh: 0.66 },
  drone: { hover: 1, ty: 0.62, tw: [0.34], hb: 0.7, sh: 0.6 },
};
function buildPilot(d, pal) {
  const G3 = geo(), c1 = pal.c1, c2 = pal.c2, c3 = pal.c3 || mixHex(c1, '#05010f', 0.78);
  const M = { a: mStd(c1, { metalness: 0.45, roughness: 0.3 }), b: mStd(c3, { metalness: 0.7, roughness: 0.42 }), n: mNeon(c2, 2.4), w: mStd('#eef0ff', { metalness: 0.25, roughness: 0.22 }), k: mStd('#1a1430', { metalness: 0.6, roughness: 0.5 }), gl: new TH3.MeshStandardMaterial({ color: new TH3.Color(c2), emissive: new TH3.Color(c2), emissiveIntensity: 0.35, transparent: true, opacity: 0.38, roughness: 0.05, metalness: 0.2 }) };
  if (pal.holo) for (const k of ['a', 'b', 'w', 'k']) { M[k].transparent = true; M[k].opacity = 0.72; M[k].emissive = new TH3.Color(c1); M[k].emissiveIntensity = 0.45; }
  const root = new TH3.Group(), rig = new TH3.Group(); root.add(rig); 
  const B = BODY[d.body] || BODY.mech, P = { root, rig, M, legs: [], spin: [], wave: [], orbit: [], jets: [], hover: !!B.hover, B };
  // legs / hover base
  if (!B.hover) {
    const lz = d.body === 'heavy' ? 0.17 : d.body === 'beast' ? 0.15 : 0.12, pairs = d.body === 'beast' ? [[0.2, lz], [0.2, -lz], [-0.2, lz], [-0.2, -lz]] : [[0, lz], [0, -lz]];
    for (const [lx, z] of pairs) {
      const hip = new TH3.Group(); hip.position.set(lx, B.leg, z); rig.add(hip);
      const w = d.body === 'heavy' ? 0.15 : 0.11;
      part(hip, G3.box, M.b, w, B.leg * 0.95, w, 0, -B.leg / 2, 0);
      part(hip, G3.box, M.a, w * 1.5, 0.08, w * 1.25, 0.03, -B.leg + 0.04, 0);
      P.legs.push(hip);
    }
  } else {
    const ring = part(rig, G3.torT, M.n, 0.26, 0.26, 0.26, 0, 0.18, 0, false); ring.rotation.x = Math.PI / 2; P.spin.push([ring, 'z', 2.2]);
    P.jets.push(part(rig, G3.cone, mAdd(c2, { opacity: 0.3 }), 0.1, 0.26, 0.1, 0, 0.05, 0, false)); P.jets[0].rotation.x = Math.PI;
  }
  // torso
  const tor = new TH3.Group(); tor.position.y = B.ty; rig.add(tor); P.tor = tor;
  const [tw, th, td] = B.tw;
  switch (d.body) {
    case 'orb': part(tor, G3.sph, M.a, tw, tw, tw, 0, 0, 0); part(tor, G3.tor, M.n, tw * 1.02, tw * 1.02, tw * 1.02, 0, 0, 0).rotation.x = Math.PI / 2; part(tor, G3.sph, M.b, tw * 0.55, tw * 0.55, tw * 0.55, 0.12, -0.08, 0); break;
    case 'crystal': { const c = part(tor, G3.oct, M.a, tw, tw * 1.35, tw, 0, 0, 0); c.material = M.a; part(tor, G3.oct, M.n, tw * 0.45, tw * 0.62, tw * 0.45, 0, 0, 0); P.spin.push([c, 'y', 0.8]); break; }
    case 'drone': part(tor, G3.cyl, M.a, tw, 0.14, tw, 0, 0, 0); part(tor, G3.torT, M.n, tw, tw, tw, 0, 0, 0).rotation.x = Math.PI / 2; part(tor, G3.hemi, M.b, tw * 0.6, tw * 0.45, tw * 0.6, 0, 0.06, 0);
      for (const s of [-1, 1]) { const pod = part(tor, G3.cyl, M.b, 0.09, 0.1, 0.09, 0, 0, s * (tw + 0.08)); const rot = part(tor, G3.torT, M.n, 0.12, 0.12, 0.12, 0, 0.07, s * (tw + 0.08), false); rot.rotation.x = Math.PI / 2; P.spin.push([rot, 'z', 9]); void pod; } break;
    case 'beast': part(tor, G3.sph, M.a, tw / 2, th / 2, td / 2, 0, 0, 0); part(tor, G3.box, M.b, tw * 0.55, 0.08, td * 0.6, -0.04, th * 0.45, 0); for (let i = 0; i < 3; i++) part(tor, G3.cone, M.n, 0.035, 0.12, 0.035, -0.18 + i * 0.12, th / 2 + 0.06, 0); break;
    case 'slim': part(tor, G3.cap, M.a, tw / 2, th * 0.45, td / 2, 0, 0, 0); part(tor, G3.box, M.b, tw * 0.6, 0.06, td * 1.02, 0, -0.08, 0); part(tor, G3.box, M.n, 0.03, 0.14, 0.06, tw / 2 - 0.01, 0.04, 0); break;
    default: part(tor, G3.box, M.a, tw, th, td, 0, 0, 0); part(tor, G3.box, M.b, tw * 1.02, th * 0.28, td * 1.02, 0, -th * 0.32, 0); part(tor, G3.box, M.n, 0.03, th * 0.3, td * 0.36, tw / 2 + 0.004, 0.05, 0);
      if (d.body === 'heavy') for (const s of [-1, 1]) part(tor, G3.sph, M.a, 0.16, 0.13, 0.16, 0, th * 0.42, s * (td / 2 + 0.05));
  }
  // head
  const hd = new TH3.Group(); hd.position.set(B.hx || 0, B.hb, 0); rig.add(hd); P.head = hd;
  const hs = (d.body === 'heavy' ? 1.1 : d.body === 'orb' || d.body === 'drone' ? 0.9 : 1) * 1.16;
  hd.scale.setScalar(hs);
  switch (d.head) {
    case 'mono': part(hd, G3.sph, M.a, 0.18, 0.17, 0.18, 0, 0.16, 0); part(hd, G3.sph, M.n, 0.085, 0.085, 0.085, 0.14, 0.17, 0); part(hd, G3.tor, M.b, 0.1, 0.1, 0.1, 0.15, 0.17, 0).rotation.y = Math.PI / 2; break;
    case 'twin': part(hd, G3.box, M.a, 0.3, 0.28, 0.32, 0, 0.16, 0); for (const s of [-1, 1]) part(hd, G3.sph, M.n, 0.05, 0.05, 0.05, 0.15, 0.18, s * 0.075); part(hd, G3.box, M.b, 0.04, 0.03, 0.2, 0.15, 0.09, 0); break;
    case 'dome': part(hd, G3.cyl, M.b, 0.17, 0.07, 0.17, 0, 0.04, 0); part(hd, G3.sph, M.w, 0.09, 0.09, 0.09, 0.03, 0.14, 0); part(hd, G3.hemi, M.gl, 0.19, 0.22, 0.19, 0, 0.07, 0); break;
    case 'hood': part(hd, G3.sph, M.b, 0.19, 0.21, 0.19, -0.02, 0.17, 0); part(hd, G3.cone, M.b, 0.12, 0.2, 0.12, -0.08, 0.38, 0).rotation.z = 0.6; part(hd, G3.sph, M.k, 0.13, 0.13, 0.13, 0.08, 0.15, 0); for (const s of [-1, 1]) part(hd, G3.sph, M.n, 0.032, 0.032, 0.032, 0.2, 0.17, s * 0.055); break;
    case 'horns': part(hd, G3.box, M.a, 0.3, 0.27, 0.32, 0, 0.15, 0); part(hd, G3.box, M.n, 0.05, 0.07, 0.28, 0.15, 0.17, 0); for (const s of [-1, 1]) { const h = part(hd, G3.cone, M.w, 0.05, 0.24, 0.05, -0.02, 0.34, s * 0.14); h.rotation.x = -s * 0.55; } break;
    case 'crown': part(hd, G3.sph, M.a, 0.18, 0.17, 0.18, 0, 0.16, 0); part(hd, G3.box, M.n, 0.06, 0.06, 0.22, 0.15, 0.17, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; part(hd, G3.cone, M.n, 0.035, 0.12, 0.035, Math.cos(a) * 0.12, 0.36, Math.sin(a) * 0.12); } part(hd, G3.cyl, M.w, 0.15, 0.04, 0.15, 0, 0.3, 0); break;
    default: part(hd, G3.box, M.a, 0.32, 0.3, 0.34, 0, 0.16, 0); part(hd, G3.box, M.n, 0.06, 0.09, 0.3, 0.15, 0.18, 0); part(hd, G3.box, M.b, 0.34, 0.06, 0.36, 0, 0.04, 0);
  }
  // accessory
  const sy = B.ty + (th || tw) * 0.3, bx = -(tw / 2 + 0.03);
  switch (d.acc) {
    case 'antenna': part(hd, G3.cyl, M.b, 0.012, 0.3, 0.012, -0.05, 0.42, 0.08); part(hd, G3.sph, M.n, 0.045, 0.045, 0.045, -0.05, 0.58, 0.08); break;
    case 'jets': for (const s of [-1, 1]) { part(rig, G3.cyl, M.b, 0.06, 0.28, 0.06, bx - 0.04, sy, s * 0.1); part(rig, G3.cyl, M.n, 0.05, 0.03, 0.05, bx - 0.04, sy - 0.15, s * 0.1); const f = part(rig, G3.cone, mAdd(c2, { opacity: 0.7 }), 0.05, 0.22, 0.05, bx - 0.04, sy - 0.27, s * 0.1, false); f.rotation.x = Math.PI; P.jets.push(f); } break;
    case 'fins': for (const s of [-1, 1]) { const f = part(rig, G3.box, M.a, 0.26, 0.3, 0.03, bx - 0.06, sy + 0.04, s * 0.12); f.rotation.x = s * 0.5; f.rotation.z = 0.3; part(f, G3.box, M.n, 0.9, 0.12, 1.2, 0, 0.45, 0, false); } break;
    case 'halo': { const h = part(hd, G3.tor, M.n, 0.2, 0.2, 0.2, 0, 0.52, 0, false); h.rotation.x = Math.PI / 2; P.spin.push([h, 'z', 1.4]); P.wave.push([h, 'y', 0.52, 0.03, 2]); break; }
    case 'scarf': { part(rig, G3.tor, M.n, 0.2, 0.2, 0.32, 0, B.hb - 0.02, 0).rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const r = part(rig, G3.box, M.a, 0.3, 0.06, 0.08, bx - 0.12, B.hb - 0.06, s * 0.06); P.wave.push([r, 'rz', 0.2 * s, 0.25, 6]); } break; }
    case 'shards': for (let i = 0; i < 3; i++) { const o = part(rig, G3.oct, M.n, 0.06, 0.09, 0.06, 0, sy, 0, false); P.orbit.push([o, i / 3 * TAU, 0.42, sy]); } break;
    case 'wings': for (const s of [-1, 1]) { const w = part(rig, G3.box, M.a, 0.08, 0.5, 0.05, bx - 0.05, sy + 0.18, s * 0.2); w.rotation.x = s * 0.75; part(w, G3.box, M.n, 1.3, 0.9, 0.5, 0.2, 0, 0, false); P.wave.push([w, 'rx', s * 0.75, 0.12, 4]); } break;
    case 'tail': { let par = rig, x = bx - 0.02, y = B.ty - 0.05; for (let i = 0; i < 4; i++) { const r = 0.07 - i * 0.012; const s = part(rig, G3.sph, i === 3 ? M.n : M.a, r, r, r, x - i * 0.11, y - i * 0.04, 0); P.wave.push([s, 'z', 0, 0.04 * (i + 1), 5]); } void par; break; }
    case 'cape': { const c = new TH3.Group(); c.position.set(bx - 0.02, B.hb - 0.04, 0); rig.add(c); part(c, G3.box, M.a, 0.025, 0.55, 0.42, -0.02, -0.27, 0); part(c, G3.box, M.n, 0.03, 0.04, 0.42, -0.02, -0.53, 0, false); P.wave.push([c, 'rz', -0.15, 0.12, 3]); break; }
    case 'shards2': break;
    default: break;
  }
  // arms / weapon
  const off = new TH3.Group(); off.position.set(0.05, B.sh, -(td || tw) / 2 - 0.08); rig.add(off); part(off, G3.sph, M.b, 0.075, 0.075, 0.075, 0, 0, 0);
  const wp = new TH3.Group(); wp.position.set(0.12, B.sh, (td || tw) / 2 + 0.07); rig.add(wp); P.wpn = wp; P.wx = 0.12;
  part(wp, G3.sph, M.b, 0.075, 0.075, 0.075, -0.06, 0, 0);
  let muz = 0.4;
  switch (d.wep) {
    case 'rifle': part(wp, G3.box, M.b, 0.5, 0.08, 0.08, 0.2, 0.02, 0); part(wp, G3.cylX, M.a, 0.035, 0.18, 0.035, 0.16, 0.09, 0); part(wp, G3.box, M.n, 0.06, 0.05, 0.09, 0.42, 0.02, 0); muz = 0.48; break;
    case 'gauntlet': part(wp, G3.box, M.a, 0.24, 0.22, 0.22, 0.06, 0, 0); part(wp, G3.box, M.n, 0.04, 0.12, 0.2, 0.18, 0, 0); muz = 0.22; break;
    case 'staff': part(wp, G3.cyl, M.b, 0.022, 0.95, 0.022, 0.04, 0.2, 0); part(wp, G3.sph, M.n, 0.075, 0.075, 0.075, 0.04, 0.7, 0); { const r = part(wp, G3.tor, M.a, 0.11, 0.11, 0.11, 0.04, 0.7, 0, false); P.spin.push([r, 'y', 3]); } muz = 0.2; break;
    case 'launcher': part(wp, G3.cylX, M.a, 0.09, 0.56, 0.09, 0.14, 0.16, 0); part(wp, G3.cylX, M.n, 0.095, 0.04, 0.095, 0.42, 0.16, 0); part(wp, G3.box, M.b, 0.12, 0.14, 0.08, 0.02, 0.05, 0); muz = 0.46; break;
    case 'cannon': part(wp, G3.cylX, M.b, 0.11, 0.34, 0.11, 0.16, 0, 0); part(wp, G3.cylX, M.n, 0.115, 0.05, 0.115, 0.3, 0, 0); part(wp, G3.box, M.a, 0.16, 0.12, 0.16, 0.02, 0.02, 0); muz = 0.36; break;
    case 'blade': part(wp, G3.box, M.b, 0.12, 0.06, 0.06, 0.02, 0, 0); part(wp, G3.box, M.n, 0.6, 0.11, 0.025, 0.38, 0, 0); muz = 0.6; break;
    case 'orb': { const o = part(wp, G3.sph, M.n, 0.09, 0.09, 0.09, 0.2, 0.05, 0, false); const r = part(wp, G3.tor, M.a, 0.15, 0.15, 0.15, 0.2, 0.05, 0, false); P.spin.push([r, 'x', 4]); P.wave.push([o, 'y', 0.05, 0.03, 4]); muz = 0.26; break; }
    default: part(wp, G3.box, M.b, 0.26, 0.12, 0.1, 0.08, 0.01, 0); part(wp, G3.cylX, M.a, 0.04, 0.18, 0.04, 0.27, 0.03, 0); part(wp, G3.box, M.n, 0.1, 0.04, 0.11, 0.05, 0.08, 0); muz = 0.37;
  }
  P.muz = muz; P.flash = [M.a, M.b, M.w, M.k];
  return P;
}
function animPilot(P, t, mv, fire, hit, vf, vs) {
  const B = P.B;
  if (P.hover) { P.rig.position.y = 0.1 + Math.sin(t * 3.2) * 0.04; for (const j of P.jets) j.scale.y = 0.3 + Math.random() * 0.1; }
  else {
    P.rig.position.y = mv ? Math.abs(Math.sin(t * 13)) * 0.045 : Math.sin(t * 2.6) * 0.008;
    P.legs.forEach((l, i) => { l.rotation.z = mv ? Math.sin(t * 13 + (i % 2) * Math.PI) * 0.55 : 0; });
    for (const j of P.jets) j.scale.y = 0.18 + (mv ? 0.12 : 0) + Math.random() * 0.06;
  }
  const sq = (mv ? Math.sin(t * 26) * 0.035 : Math.sin(t * 2.6) * 0.02) + fire * 0.05 - hit * 0.1, S = P.rigS || 1;
  P.rig.scale.set(S * (1 + sq), S * (1 - sq), S * (1 + sq));
  P.rig.rotation.z = -clamp(vf / 900, -1, 1) * 0.22; P.rig.rotation.x = clamp(vs / 900, -1, 1) * 0.16;
  P.wpn.position.x = P.wx - fire * 0.09;
  for (const [o, ax, sp] of P.spin) o.rotation[ax] += sp * 0.016;
  for (const w of P.wave) { const [o, k, base, amp, f] = w; const v = base + Math.sin(t * f + amp * 9) * amp; if (k === 'y') o.position.y = base + Math.sin(t * f) * amp; else if (k === 'z') o.position.z = Math.sin(t * f - amp * 20) * amp; else if (k === 'rz') o.rotation.z = v; else if (k === 'rx') o.rotation.x = v; }
  for (const o of P.orbit) { const a = o[1] + t * 2.2; o[0].position.set(Math.cos(a) * o[2], o[3] + Math.sin(t * 3 + o[1]) * 0.05, Math.sin(a) * o[2]); o[0].rotation.y += 0.05; }
  void B;
}
function flashPilot(P, k) { for (const m of P.flash) { if (!m.userData.e0) m.userData.e0 = m.emissive.clone(), m.userData.i0 = m.emissiveIntensity; if (k > 0.01) { m.emissive.setRGB(k, k, k); m.emissiveIntensity = 1; } else if (m.userData.fl) { m.emissive.copy(m.userData.e0); m.emissiveIntensity = m.userData.i0; } m.userData.fl = k > 0.01; } }
function fadePilot(P, a) {
  if (P.alpha === a) return; P.alpha = a;
  for (const k in P.M) { const m = P.M[k]; if (m.userData.o0 == null) { m.userData.o0 = m.opacity; m.userData.t0 = m.transparent; } m.transparent = a < 1 || m.userData.t0; m.opacity = m.userData.o0 * a; m.needsUpdate = true; }
}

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
  for (const s of [-1, 1]) { part(rig, G3.sph, M.a, 0.4, 0.4, 0.4, 0, 2.45, s * 1.15); part(rig, G3.cylX, M.b, 0.17, 0.9, 0.17, 0.45, 2.4, s * 1.25); part(rig, G3.cylX, M.n1, 0.18, 0.08, 0.18, 0.9, 2.4, s * 1.25, false); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; part(rig, G3.cone, M.n1, 0.1, 0.5, 0.1, Math.cos(a) * 0.5, 3.0, Math.sin(a) * 0.5, false); }
  const halo = part(rig, G3.torT, M.n, 1.7, 1.7, 1.7, 0, 2.0, 0, false); halo.rotation.x = 1.2; P.halo = halo;
  return P;
}

// ---------- billboard particle batches ----------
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
  cell(13, (g, r) => { g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = r * 0.22; g.beginPath(); g.arc(-r * 0.45, 0, r * 0.85, -0.9, 0.9); g.stroke(); });
  cell(14, (g, r) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(r * 0.8, 0); g.lineTo(-r * 0.6, -r * 0.55); g.lineTo(-r * 0.25, 0); g.lineTo(-r * 0.6, r * 0.55); g.closePath(); g.fill(); });
  cell(15, (g, r) => { g.fillStyle = '#fff'; g.fillRect(-r * 0.18, -r * 0.7, r * 0.36, r * 1.4); g.fillRect(-r * 0.7, -r * 0.18, r * 1.4, r * 0.36); });
  const tx = new TH3.CanvasTexture(c); tx.anisotropy = 4; return tx;
}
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
        float c = cos(rot), s = sin(rot); vec2 p = position.xy * iSz.xy; mv.xy += vec2(c * p.x - s * p.y, s * p.x + c * p.y); gl_Position = projectionMatrix * mv;
        float cx = mod(tex, 4.0), cy = floor(tex / 4.0); vUv = vec2((uv.x + cx) / 4.0, (uv.y + 3.0 - cy) / 4.0); vCol = iCol; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vCol; void main(){ vec4 t = texture2D(map, vUv); gl_FragColor = vec4(vCol.rgb * t.rgb, vCol.a * t.a); if (gl_FragColor.a < 0.004) discard; }`,
    });
    this.mesh = new TH3.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = add ? 20 : 10;
  }
  // x,y,z tiles; w,h tiles; rot radians; hex colour; k brightness; a alpha; tex atlas cell
  add(x, y, z, w, h, rot, hex, k, a, tex) {
    if (this.n >= this.max || a <= 0.003) return; const i = this.n++, c = lin(hex);
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    const r = ((rot % TAU) + TAU + Math.PI) % TAU; this.s[i * 3] = w; this.s[i * 3 + 1] = h; this.s[i * 3 + 2] = tex * 8 + Math.min(7.999, r / TAU * 8);
    this.c[i * 4] = c[0] * k; this.c[i * 4 + 1] = c[1] * k; this.c[i * 4 + 2] = c[2] * k; this.c[i * 4 + 3] = a;
  }
  flush() { this.g.instanceCount = this.n; if (this.n) for (const k of ['iPos', 'iSz', 'iCol']) { const at = this.g.attributes[k]; at.clearUpdateRanges(); at.addUpdateRange(0, this.n * at.itemSize); at.needsUpdate = true; } this.n = 0; }
}
// The rotation is packed in 8 steps above; for streaks we need it smooth, so encode tex*8 + fraction.

// ---------- init ----------
R3.init = function () {
  try {
    if (!TH3 || !TH3.WebGLRenderer || /[?&]gfx=2d\b/.test(location.search)) return false;
    const cv = document.createElement('canvas'); cv.id = 'gl'; document.body.insertBefore(cv, document.body.firstChild);
    const r = new TH3.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    if (!r.getContext()) throw new Error('no gl');
    R3.r = r; R3.cv = cv;
    r.info.autoReset = false; r.toneMapping = TH3.ACESFilmicToneMapping; r.toneMappingExposure = 1.08; r.shadowMap.enabled = true; r.shadowMap.type = TH3.PCFSoftShadowMap;
    R3.q = (matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 600) ? 1 : 2;
    const sc = R3.scene = new TH3.Scene(); sc.fog = new TH3.FogExp2(0x0a0420, 0.0035);
    R3.cam = new TH3.PerspectiveCamera(36, 1, 0.3, 1400);
    // lights
    R3.hemi = new TH3.HemisphereLight(0x9fb8ff, 0x2a1050, 0.75); sc.add(R3.hemi);
    const key = R3.key = new TH3.DirectionalLight(0xfff1e0, 2.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
    Object.assign(key.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 70 }); sc.add(key); sc.add(key.target);
    R3.rim = new TH3.DirectionalLight(0x5ad8ff, 1.3); sc.add(R3.rim); sc.add(R3.rim.target);
    R3.fill = new TH3.DirectionalLight(0xff6ad8, 0.5); sc.add(R3.fill); sc.add(R3.fill.target);
    // post
    R3.comp = new TH3.EffectComposer(r); R3.rp = new TH3.RenderPass(sc, R3.cam); R3.comp.addPass(R3.rp);
    R3.bloom = new TH3.UnrealBloomPass(new TH3.Vector2(512, 512), 0.5, 0.4, 1.0); R3.comp.addPass(R3.bloom); R3.comp.addPass(new TH3.OutputPass());
    // sprites
    const atlas = mkAtlas(); R3.sa = new SBatch(2600, true, atlas); R3.sn = new SBatch(1600, false, atlas); sc.add(R3.sa.mesh); sc.add(R3.sn.mesh);
    R3.space = buildSpace3(); sc.add(R3.space);
    R3.beams = []; R3.uTime = { value: 0 };
    R3._v = new TH3.Vector3(); R3._up = new TH3.Vector3(0, 1, 0); R3._m = new TH3.Matrix4(); R3._q = new TH3.Quaternion(); R3._s = new TH3.Vector3(); R3._p = new TH3.Vector3(); R3._e = new TH3.Euler();
    // ground decal layer
    R3.gs = R3.q > 1 ? 1024 : 768; R3.gw = 26 * T; R3.gcv = mkCanvas(R3.gs, R3.gs); R3.gctx = R3.gcv.getContext('2d');
    R3.gtex = new TH3.CanvasTexture(R3.gcv); R3.gtex.colorSpace = TH3.SRGBColorSpace;
    R3.gmesh = new TH3.Mesh(new TH3.PlaneGeometry(R3.gw / T, R3.gw / T).rotateX(-Math.PI / 2), new TH3.MeshBasicMaterial({ map: R3.gtex, transparent: true, depthWrite: false, toneMapped: false }));
    R3.gmesh.renderOrder = 5; R3.gmesh.position.y = 0.02; sc.add(R3.gmesh);
    R3.ok = true; R3.resize(); R3.quality(R3.q);
    // portrait renderer for menus (separate context, keeps its pixels so 2D canvases can copy them)
    try { R3.pr = mkPortrait(); } catch (e) { R3.pr = null; }
    return true;
  } catch (e) { console.warn('3D unavailable, using 2D renderer', e); R3.ok = false; if (R3.cv) R3.cv.remove(); return false; }
};
R3.quality = function (q) {
  R3.q = q; const r = R3.r; if (!r) return;
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, q > 1 ? 2 : q > 0 ? 1.5 : 1));
  r.shadowMap.enabled = q > 0; R3.key.castShadow = q > 0; R3.key.shadow.mapSize.set(q > 1 ? 2048 : 1024, q > 1 ? 2048 : 1024); if (R3.key.shadow.map) { R3.key.shadow.map.dispose(); R3.key.shadow.map = null; }
  R3.bloom.enabled = q > 0; R3.resize();
};
R3.resize = function () {
  if (!R3.ok) return; const w = window.innerWidth, h = window.innerHeight;
  R3.r.setSize(w, h, false); R3.cv.style.width = w + 'px'; R3.cv.style.height = h + 'px';
  R3.comp.setPixelRatio(R3.r.getPixelRatio()); R3.comp.setSize(w, h); R3.cam.aspect = w / h; R3.cam.updateProjectionMatrix();
};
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
  grp.add(new TH3.Points(sg, new TH3.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, toneMapped: false })));
  // ringed planet
  const pc = mkCanvas(512, 256), pg = pc.getContext('2d'); for (let y = 0; y < 256; y++) { const v = Math.sin(y * 0.09) * 0.5 + Math.sin(y * 0.031 + 1) * 0.5; pg.fillStyle = mixHex('#3a1a8a', '#ff7ad8', clamp(0.5 + v * 0.45, 0, 1)); pg.fillRect(0, y, 512, 1); }
  const pt = new TH3.CanvasTexture(pc); pt.colorSpace = TH3.SRGBColorSpace;
  const planet = new TH3.Mesh(new TH3.SphereGeometry(70, 48, 32), new TH3.MeshStandardMaterial({ map: pt, roughness: 0.9, metalness: 0, fog: false, emissive: new TH3.Color('#1a0838'), emissiveIntensity: 0.6 }));
  planet.position.set(-230, -120, -330); planet.rotation.z = 0.35; grp.add(planet);
  const pr = new TH3.Mesh(new TH3.RingGeometry(92, 140, 96), new TH3.MeshBasicMaterial({ color: new TH3.Color('#ffb8f0'), transparent: true, opacity: 0.35, side: TH3.DoubleSide, fog: false, depthWrite: false })); pr.rotation.x = -1.2; pr.rotation.y = 0.3; planet.add(pr);
  const atm = new TH3.Sprite(new TH3.SpriteMaterial({ map: glowTex(), color: new TH3.Color('#b06bff'), blending: TH3.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0.8 })); atm.scale.set(200, 200, 1); planet.add(atm);
  const sun = new TH3.Sprite(new TH3.SpriteMaterial({ map: glowTex(), color: new TH3.Color('#ffd6a0'), blending: TH3.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); sun.position.set(260, 260, -420); sun.scale.set(180, 180, 1); grp.add(sun);
  return grp;
}
let GLOWTX = null;
function glowTex() { if (GLOWTX) return GLOWTX; const c = mkCanvas(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return (GLOWTX = new TH3.CanvasTexture(c)); }

// ---------- arena ----------
function vcolGeo(g, top, side, cut) { g = g.index ? g : g; const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), a = lin(top), b = lin(side); for (let i = 0; i < n; i++) { const c = p.getY(i) > cut ? a : b; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; } g.setAttribute('color', new TH3.BufferAttribute(col, 3)); return g; }
function fernGeo(th) {
  const parts = [], R = mulberry(9);
  const mound = new TH3.SphereGeometry(0.5, 14, 8); mound.scale(1, 0.42, 1); mound.translate(0, 0.08, 0); parts.push(vcolGeo(mound, th.bush[0], th.bush[1], 0.12));
  for (let i = 0; i < 7; i++) { const h = 0.45 + R() * 0.4, cg = new TH3.ConeGeometry(0.085 + R() * 0.05, h, 6); cg.translate(0, h / 2, 0); cg.rotateZ((R() - 0.5) * 0.7); cg.rotateX((R() - 0.5) * 0.7); const a = R() * TAU, d = 0.1 + R() * 0.26; cg.translate(Math.cos(a) * d, 0.1, Math.sin(a) * d);
    const p = cg.attributes.position, col = new Float32Array(p.count * 3), lo = lin(th.bush[1]), hi = lin(th.bush[2]); for (let j = 0; j < p.count; j++) { const f = clamp(p.getY(j) / 0.9, 0, 1); for (let k = 0; k < 3; k++) col[j * 3 + k] = lo[k] + (hi[k] - lo[k]) * f; } cg.setAttribute('color', new TH3.BufferAttribute(col, 3)); parts.push(cg); }
  for (const q of parts) { if (q.index) continue; }
  return TH3.BufferGeometryUtils.mergeGeometries(parts.map(q => q.index ? q : q), false);
}
function crystalGeo() {
  const parts = []; [[0, 0, 0.16, 0.75, 0], [0.18, 0.1, 0.11, 0.5, 0.35], [-0.16, -0.08, 0.12, 0.55, -0.4], [0.05, -0.2, 0.09, 0.4, 0.2]].forEach(([x, z, r, h, tilt]) => {
    const c = new TH3.CylinderGeometry(r * 0.75, r, h, 6); c.translate(0, h / 2, 0); const tip = new TH3.ConeGeometry(r * 0.75, r * 1.6, 6); tip.translate(0, h + r * 0.8, 0);
    const m = TH3.BufferGeometryUtils.mergeGeometries([c, tip], false); m.rotateZ(tilt); m.translate(x, 0, z); parts.push(m); });
  return TH3.BufferGeometryUtils.mergeGeometries(parts, false);
}
R3.buildWorld = function () {
  if (!R3.ok) return;
  const sc = R3.scene, G3 = geo();
  if (R3.world) { sc.remove(R3.world); const keep = new Set([...Object.values(GEO), R3.wallGeo, R3.crysGeo]); R3.world.traverse(o => { if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); if (o.material && o.material.map && o.material.map !== GLOWTX) o.material.map.dispose(); }); }
  for (const v of R3.ents.values()) v.root.parent && v.root.parent.remove(v.root); R3.ents.clear();
  const W = R3.world = new TH3.Group(); sc.add(W);
  const m = G.map, th = MG.th || THEMES.hunt, R = mulberry(m.seed * 7 + 3);
  // floor texture: big clean panels, neon seams in the emissive map, void tiles cut out
  const px = 48, fc = mkCanvas(m.W * px, m.H * px), fg = fc.getContext('2d'), ec = mkCanvas(m.W * px, m.H * px), eg = ec.getContext('2d');
  eg.fillStyle = '#000'; eg.fillRect(0, 0, ec.width, ec.height);
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
    const v = m.t[y * m.W + x]; if (v === 3) continue;
    const alt = ((x >> 1) + (y >> 1)) & 1, X = x * px, Y = y * px;
    fg.fillStyle = mixHex(alt ? th.a : th.b, '#0c0626', 0.5); fg.fillRect(X, Y, px, px);
    fg.fillStyle = 'rgba(255,255,255,0.07)'; if (!(x & 1)) fg.fillRect(X, Y, 2, px); if (!(y & 1)) fg.fillRect(X, Y, px, 2);
    fg.fillStyle = 'rgba(0,0,30,0.16)'; if (x & 1) fg.fillRect(X + px - 2, Y, 2, px); if (y & 1) fg.fillRect(X, Y + px - 2, px, 2);
    const r = R(); if (r < 0.06) { fg.fillStyle = 'rgba(0,0,40,0.25)'; for (const [a, b] of [[8, 8], [px - 8, 8], [8, px - 8], [px - 8, px - 8]]) { fg.beginPath(); fg.arc(X + a, Y + b, 2.5, 0, TAU); fg.fill(); } }
    else if (r < 0.1) { eg.fillStyle = hexA(th.neon, 0.9); rr(eg, X + 10, Y + px / 2 - 3, px - 20, 6, 3); eg.fill(); fg.fillStyle = mixHex(th.neon, '#ffffff', 0.4); rr(fg, X + 10, Y + px / 2 - 3, px - 20, 6, 3); fg.fill(); }
    if (!(x & 1) && !(y & 1)) { eg.fillStyle = hexA(th.edge || th.neon, 0.35); eg.fillRect(X, Y, px * 2, 1.5); eg.fillRect(X, Y, 1.5, px * 2); }
  }
  // centre holo ring + spawn pads
  const cx = m.W * px / 2, cy = m.H * px / 2;
  for (const g2 of [eg, fg]) { g2.strokeStyle = hexA(th.neon, g2 === eg ? 0.9 : 0.5); g2.lineWidth = 3; g2.beginPath(); g2.arc(cx, cy, 2.2 * px, 0, TAU); g2.stroke(); g2.lineWidth = 1.5; g2.beginPath(); g2.arc(cx, cy, 1.6 * px, 0, TAU); g2.stroke(); }
  const ftx = new TH3.CanvasTexture(fc); ftx.colorSpace = TH3.SRGBColorSpace; ftx.anisotropy = 8; const etx = new TH3.CanvasTexture(ec); etx.colorSpace = TH3.SRGBColorSpace;
  const floor = new TH3.Mesh(new TH3.PlaneGeometry(m.W, m.H).rotateX(-Math.PI / 2), new TH3.MeshStandardMaterial({ map: ftx, emissiveMap: etx, emissive: new TH3.Color('#ffffff'), emissiveIntensity: 1.5, roughness: 0.42, metalness: 0.55, alphaTest: 0.5 }));
  ftx.premultiplyAlpha = false; floor.position.set(m.W / 2, 0, m.H / 2); floor.receiveShadow = true; W.add(floor);
  // floating slab under every solid tile + glowing edges where the platform ends
  const cells = []; for (let i = 0; i < m.W * m.H; i++) if (m.t[i] !== 3) cells.push(i);
  const slab = new TH3.InstancedMesh(G3.cube, mStd(mixHex(th.side, '#0a0420', 0.45), { metalness: 0.7, roughness: 0.5 }), cells.length), mx = new TH3.Matrix4();
  cells.forEach((i, k) => { const x = i % m.W, y = (i / m.W) | 0, deep = 0.9 + ((x * 31 + y * 17) % 5) * 0.12; mx.makeScale(1, deep, 1).setPosition(x + 0.5, -deep / 2 - 0.005, y + 0.5); slab.setMatrixAt(k, mx); }); W.add(slab);
  const edges = []; const solid = (x, y) => x >= 0 && y >= 0 && x < m.W && y < m.H && m.t[y * m.W + x] !== 3;
  for (const i of cells) { const x = i % m.W, y = (i / m.W) | 0; if (!solid(x, y + 1)) edges.push([x + 0.5, y + 1, 1, 0.06]); if (!solid(x, y - 1)) edges.push([x + 0.5, y, 1, 0.06]); if (!solid(x + 1, y)) edges.push([x + 1, y + 0.5, 0.06, 1]); if (!solid(x - 1, y)) edges.push([x, y + 0.5, 0.06, 1]); }
  const rim = new TH3.InstancedMesh(G3.cube, mNeon(th.neon, 1.6), edges.length); edges.forEach(([x, z, w, d], k) => { mx.makeScale(w + 0.02, 0.07, d + 0.02).setPosition(x, -0.04, z); rim.setMatrixAt(k, mx); }); W.add(rim);
  // thrusters under the platform
  for (const [x, z] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8], [0.5, 0.5]]) { const t = new TH3.Mesh(G3.cone, mAdd(th.neon, { opacity: 0.35 })); t.scale.set(1.6, 9, 1.6); t.rotation.x = Math.PI; t.position.set(m.W * x, -6, m.H * z); W.add(t); }
  // drifting asteroids around the arena
  const nA = 36, ast = new TH3.InstancedMesh(G3.dod, mStd('#5a4a8a', { flatShading: true, roughness: 0.85, metalness: 0.1 }), nA); R3.ast = [];
  for (let i = 0; i < nA; i++) { const a = R() * TAU, d = Math.max(m.W, m.H) * 0.6 + 6 + R() * 30; R3.ast.push({ x: m.W / 2 + Math.cos(a) * d, y: -4 - R() * 22 + (R() < 0.3 ? 8 : 0), z: m.H / 2 + Math.sin(a) * d * 0.9, s: 0.4 + R() * R() * 4, r: R() * 6, v: (R() - 0.5) * 0.4 }); }
  W.add(ast); R3.astM = ast;
  // dynamic tile meshes
  R3.wallGeo = R3.wallGeo || vcolGeo(new TH3.RoundedBoxGeometry(0.98, 0.9, 0.98, 2, 0.08).translate(0, 0.45, 0), '#ffffff', '#ffffff', 0.8);
  vcolGeo(R3.wallGeo, mixHex(th.top, th.front, 0.25), mixHex(th.front, '#140a30', 0.2), 0.86);
  R3.wallMat = mStd('#ffffff', { vertexColors: true, metalness: 0.35, roughness: 0.42 });
  R3.trimMat = mNeon(th.neon, 1.25); R3.crysGeo = R3.crysGeo || crystalGeo(); R3.crysMat = new TH3.MeshStandardMaterial({ color: new TH3.Color('#9ff6ff'), emissive: new TH3.Color('#30c8ff'), emissiveIntensity: 0.8, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.88 });
  R3.tempMat = new TH3.MeshStandardMaterial({ color: new TH3.Color('#7dffef'), emissive: new TH3.Color('#30f0ff'), emissiveIntensity: 1.1, transparent: true, opacity: 0.55, roughness: 0.1 });
  R3.fernG = fernGeo(th);
  R3.fernMat = new TH3.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, emissive: new TH3.Color(th.bush[0]), emissiveIntensity: 0.18, transparent: true, flatShading: true });
  R3.fernMat.onBeforeCompile = sh => { sh.uniforms.uTime = R3.uTime;
    sh.vertexShader = 'uniform float uTime; attribute float iA; varying float vIA;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vIA = iA; float sw = sin(uTime * 1.7 + instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 1.3); transformed.x += sw * 0.06 * max(0.0, position.y - 0.1); transformed.z += cos(uTime * 1.3 + instanceMatrix[3].x) * 0.04 * max(0.0, position.y - 0.1);');
    sh.fragmentShader = 'varying float vIA;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a *= vIA;'); };
  R3.tiles = new TH3.Group(); W.add(R3.tiles); R3.buildTiles();
  // mode props
  R3.props = {};
  if (G.mode === 'uplink') { const p = new TH3.Group(); p.position.set(m.W / 2, 0, m.H / 2); part(p, G3.cyl, mStd('#1a1040', { metalness: 0.8 }), 0.32, 1.2, 0.32, 0, 0.6, 0); const ring = part(p, G3.tor, mNeon('#30f0ff', 2.4), 0.5, 0.5, 0.5, 0, 1.5, 0, false); ring.rotation.x = Math.PI / 2; const core = part(p, G3.oct, mNeon('#30f0ff', 3), 0.22, 0.3, 0.22, 0, 1.55, 0, false); const beam = part(p, G3.beam, mAdd('#30f0ff', { opacity: 0.22, side: TH3.DoubleSide }), 0.16, 40, 0.16, 0, 20, 0, false); W.add(p); R3.props.up = { ring, core, beam }; }
  if (G.mode === 'rush') { const p = new TH3.Group(); p.position.set(m.W / 2, 0, m.H / 2); part(p, G3.cyl, mStd('#2a1050', { metalness: 0.8 }), 0.75, 0.12, 0.75, 0, 0.06, 0); const ring = part(p, G3.tor, mNeon('#d06bff', 2), 0.75, 0.75, 0.75, 0, 0.13, 0, false); ring.rotation.x = Math.PI / 2; W.add(p); R3.props.rush = { ring }; }
  if (G.mode === 'orbit') { R3.props.storm = part(W, G3.beam, mAdd('#ff3d6e', { opacity: 0.16, side: TH3.DoubleSide }), 1, 7, 1, m.W / 2, 3.5, m.H / 2, false); }
  // pickups pool + lights colour per theme
  R3.picks = new Map(); R3.hemi.groundColor = new TH3.Color(mixHex(th.side, '#100828', 0.5));
  R3.fill.color = new TH3.Color(th.neon); G.mapDirty = false;
};
R3.buildTiles = function () {
  const grp = R3.tiles, m = G.map; while (grp.children.length) grp.remove(grp.children[0]);
  const L = { 1: [], 2: [], 4: [], 5: [] }; for (let i = 0; i < m.W * m.H; i++) { const v = m.t[i]; if (L[v]) L[v].push(i); }
  const mx = new TH3.Matrix4(), q = new TH3.Quaternion(), sv = new TH3.Vector3(), pv = new TH3.Vector3(), up = new TH3.Vector3(0, 1, 0);
  const inst = (g, mat, list, fn, shadow) => { if (!list.length) return null; const im = new TH3.InstancedMesh(g, mat, list.length); list.forEach((i, k) => { fn(i % m.W, (i / m.W) | 0, k); im.setMatrixAt(k, mx); }); im.castShadow = shadow; im.receiveShadow = true; grp.add(im); return im; };
  inst(R3.wallGeo, R3.wallMat, L[1], (x, y) => mx.makeTranslation(x + 0.5, 0, y + 0.5), true);
  inst(geo().cube, R3.trimMat, L[1], (x, y) => mx.makeScale(1.0, 0.035, 1.0).setPosition(x + 0.5, 0.79, y + 0.5), false);
  inst(R3.crysGeo, R3.crysMat, L[4], (x, y) => { q.setFromAxisAngle(up, (x * 7 + y * 3) % 6); sv.setScalar(0.95 + ((x + y) % 3) * 0.08); pv.set(x + 0.5, 0, y + 0.5); mx.compose(pv, q, sv); }, true);
  inst(geo().box, R3.tempMat, L[5], (x, y) => mx.makeScale(0.94, 0.9, 0.94).setPosition(x + 0.5, 0.45, y + 0.5), false);
  R3.fern = null; R3.fernIdx = new Map();
  if (L[2].length) {
    const g2 = R3.fernG.clone(), ia = new Float32Array(L[2].length).fill(1); g2.setAttribute('iA', new TH3.InstancedBufferAttribute(ia, 1));
    R3.fern = inst(g2, R3.fernMat, L[2], (x, y, k) => { q.setFromAxisAngle(up, ((x * 13 + y * 7) % 10) * 0.6); sv.set(1.05, 0.9 + ((x * 3 + y) % 4) * 0.08, 1.05); pv.set(x + 0.5, 0, y + 0.5); mx.compose(pv, q, sv); R3.fernIdx.set(y * m.W + x, k); }, true);
    R3.fernA = ia;
  }
};

// ---------- per-entity views ----------
function teamHex(e) { return e === G.me ? '#7dffef' : e.team === G.me.team ? '#3aa0ff' : '#ff3d6e'; }
function mkView(e) {
  const G3 = geo(), v = { root: new TH3.Group(), e };
  if (e.type === 'b') {
    const pal = palOf(e.def, e.skin); v.P = buildPilot(e.def, pal); v.P.rigS = 1.6; v.root.add(v.P.root); v.pal = pal;
    v.ring = new TH3.Mesh(G3.ring, new TH3.MeshBasicMaterial({ color: new TH3.Color(teamHex(e)), transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false })); v.ring.position.y = 0.03; v.ring.scale.setScalar(1.25); v.ring.renderOrder = 6; v.root.add(v.ring);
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
R3.syncEnts = function (dt) {
  const t = G.t, seen = new Set();
  for (const e of G.ents) {
    if (e.type !== 'b' && e.type !== 'boss' && e.type !== 'crate' && e.type !== 'd') continue;
    let v = R3.ents.get(e);
    if (!v) { if (!e.alive) continue; v = mkView(e); R3.ents.set(e, v); }
    seen.add(e);
    const vis = e.alive && (e.type !== 'b' || visibleTo(e, G.me.team)) && !(e.type === 'b' && e.pending);
    v.root.visible = vis; if (!vis) continue;
    v.root.position.set(e.x / T, (e.z || 0) / T, e.y / T);
    if (e.type === 'b') {
      const P = v.P, yaw = -e.aim; let dy = Math.atan2(Math.sin(yaw - P.root.rotation.y), Math.cos(yaw - P.root.rotation.y)); P.root.rotation.y += dy * Math.min(1, dt * 18);
      const ca = Math.cos(e.aim), sa = Math.sin(e.aim), vf = (e.vx || 0) * ca + (e.vy || 0) * sa, vs = -(e.vx || 0) * sa + (e.vy || 0) * ca;
      animPilot(P, t + (e.idn || (e.idn = Math.random() * 10)), e.mv, e.fire || 0, Math.max(0, e.flashT || 0) * 6, vf, vs);
      flashPilot(P, e.flashT > 0 ? Math.min(0.9, e.flashT * 9) : 0);
      let a = 1; if (e.st.cloak > 0) a = e.team === G.me.team ? 0.4 : 0.15; if (e.decoy && e.team === G.me.team) a = 0.75; if (e.st.spawnProt > 0) a *= 0.65 + Math.sin(t * 20) * 0.25;
      fadePilot(P, Math.round(a * 20) / 20);
      const tc = teamHex(e); if (v.tc !== tc) { v.ring.material.color.set(tc); v.tc = tc; }
      v.sup.visible = e.sup >= 1 && !e.dummy; if (v.sup.visible) v.sup.rotation.y = t * 3;
      v.shield.visible = e.st.shield > 0; if (v.shield.visible) v.shield.rotation.y = t;
      v.bubble.visible = e.st.bubble > 0; v.od.visible = e.odT > 0; if (v.od.visible) { v.od.rotation.x = t * 6; v.od.rotation.y = t * 4; }
      if (e.mv && !e.z && Math.random() < 0.1) addP({ k: 'smoke', x: e.x + rnd(-10, 10), y: e.y + 2, vx: rnd(-25, 25), vy: rnd(-25, -5), life: 0.45, c: '#8a7ad8', s: rnd(5, 9) });
      if (e.st.burn > 0 && Math.random() < 0.4) addP({ k: 'dot', x: e.x + rnd(-12, 12), y: e.y - rnd(10, 50), vx: 0, vy: -100, life: 0.35, c: '#ff8a2a', s: 12 });
      if (e.st.stun > 0) for (let i = 0; i < 3; i++) { const an = t * 6 + i * 2.1; R3.sa.add(e.x / T + Math.cos(an) * 0.35, 2.2 + (e.z || 0) / T, e.y / T + Math.sin(an) * 0.3, 0.3, 0.3, 0, '#ffd23a', 2, 1, 2); }
      if (e.st.buff > 0) R3.sa.add(e.x / T, 0.7, e.y / T, 1.5, 1.5, 0, '#ff3df2', 1, 0.35, 0);
      if (e.odT > 0) R3.sa.add(e.x / T, 0.7, e.y / T, 2.2, 2.2, 0, v.pal.c2, 1, 0.45, 0);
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
  for (const [e, v] of R3.ents) if (!seen.has(e)) { v.root.parent && v.root.parent.remove(v.root); R3.ents.delete(e); }
};

// ---------- pickups / projectiles / particles / beams ----------
R3.syncPicks = function () {
  const G3 = geo(), seen = new Set();
  for (const p of G.picks) {
    let o = R3.picks.get(p);
    if (!o) { o = new TH3.Group(); if (p.k === 'core') part(o, G3.oct, mNeon('#d06bff', 1.8), 0.17, 0.26, 0.17, 0, 0, 0); else { part(o, G3.box, mStd('#0d2a1c', { metalness: 0.6 }), 0.24, 0.36, 0.24, 0, 0, 0); part(o, G3.box, mNeon('#4dff9a', 2.4), 0.14, 0.26, 0.26, 0, 0, 0, false); } R3.world.add(o); R3.picks.set(p, o); }
    seen.add(p); o.position.set(p.x / T, 0.45 + Math.sin(G.t * 4 + p.id) * 0.08, p.y / T); o.rotation.y = G.t * 2 + p.id;
    R3.sa.add(p.x / T, 0.45, p.y / T, 1.1, 1.1, 0, p.k === 'core' ? '#c04dff' : '#4dff9a', 1, 0.6, 0);
  }
  for (const [p, o] of R3.picks) if (!seen.has(p)) { R3.world.remove(o); R3.picks.delete(p); }
};
const PH = 0.62, PZ = 22; // planar effects float at chest height, nudged south to undo the 2D height offset
function vrot(vx, vy) { return G.flip ? Math.atan2(vy * 0.85, -vx) : Math.atan2(-vy * 0.85, vx); }
R3.syncProjs = function () {
  const A = R3.sa, N = R3.sn, iT = 1 / T;
  for (const p of G.projs) {
    if (p.kind === 'mineArmed') continue;
    const x = p.x * iT;
    if (p.kind === 'lob') { const h = (p.z || 0) * iT + 0.3, z = p.y * iT; A.add(x, h, z, 0.9, 0.9, 0, p.col, 1.4, 1, 0); A.add(x, h, z, 0.22, 0.22, 0, '#ffffff', 2, 1, 1); if (Math.random() < 0.6) addP({ k: 'trail', x: p.x, y: p.y - (p.z || 0), life: 0.3, c: p.col, s: 14 }); continue; }
    const z = (p.y + PZ) * iT, a = vrot(p.vx, p.vy), sp = Math.hypot(p.vx, p.vy);
    switch (p.kind) {
      case 'flame': A.add(x, PH, z, p.r * (1.2 + p.t * 3) * 2 * iT, p.r * (1.2 + p.t * 3) * 2 * iT, 0, p.c1 || p.col, 1.2, 0.7, 4); A.add(x, PH, z, p.r * 1.6 * iT, p.r * 1.6 * iT, 0, p.col, 1.6, 0.8, 0); break;
      case 'wave': A.add(x, PH, z, (p.r + 6) * 2.6 * iT, (p.r + 6) * 2.6 * iT, a, p.col, 2, 0.95, 13); A.add(x, PH, z, p.r * 2.8 * iT, p.r * 2.8 * iT, 0, p.col, 1, 0.4, 0); break;
      case 'boom': A.add(x, PH, z, p.r * 2.6 * iT, p.r * 2.6 * iT, p.spin || 0, p.col, 2, 1, 7); A.add(x, PH, z, 1, 1, 0, p.col, 1, 0.7, 0); break;
      case 'missile': A.add(x, PH, z, 0.7, 0.26, a, '#ffffff', 1.6, 1, 6); A.add(x - Math.cos(Math.atan2(p.vy, p.vx)) * 0.38, PH, z - Math.sin(Math.atan2(p.vy, p.vx)) * 0.38, 0.8, 0.8, 0, '#ff9d2e', 1.6, 1, 0); if (Math.random() < 0.5) smoke(p.x - p.vx * 0.03, p.y - p.vy * 0.03, 1, '#3a2a55'); break;
      case 'drone': A.add(x, PH, z, 0.6, 0.6, 0, p.col, 1.2, 0.9, 0); A.add(x, PH, z, 0.32, 0.32, a, '#ffffff', 1.5, 1, 14); break;
      default: {
        const len = (Math.min(40, sp * 0.026) + p.r) * 2.2 * iT, w = Math.max(5, p.r * 1.9) * 1.3 * iT;
        A.add(x, PH, z, p.r * 6 * iT, p.r * 6 * iT, 0, p.col, 1, 0.55, 0);
        A.add(x, PH, z, len, w, a, p.col, 2.2, 1, 6); A.add(x, PH, z, len * 0.55, w * 0.45, a, '#ffffff', 2, 1, 6);
        if (Math.random() < 0.14) addP({ k: 'trail', x: p.x - p.vx * 0.02, y: p.y - p.vy * 0.02, life: 0.25, c: p.col, s: w * T * 1.2 });
      }
    }
    if (p.boss) N.add(x, 0.05, z - PZ * iT * 0.2, p.r * 2 * iT, p.r * 0.9 * iT, 0, '#05010f', 1, 0.3, 4);
  }
};
R3.syncParts = function () {
  const A = R3.sa, N = R3.sn, iT = 1 / T;
  for (const p of PARTS) {
    const f = p.t / p.life, a = 1 - f;
    if (p.y0 == null) p.y0 = p.y;
    const x = p.x * iT, z = (p.y + PZ) * iT, rise = Math.max(0, p.y0 - p.y) * iT, zr = (p.y0 + PZ) * iT;
    switch (p.k) {
      case 'spark': { const sp = Math.hypot(p.vx, p.vy); A.add(x, PH, z, Math.max(p.s * 3, sp * 0.05) * iT, (p.s * a + 0.6) * 1.4 * iT, vrot(p.vx, p.vy), p.c, 2.2, a, 6); break; }
      case 'dot': A.add(x, PH + rise * 0.9, zr, p.s * (1 - f * 0.5) * 3 * iT, p.s * (1 - f * 0.5) * 3 * iT, 0, p.c, 1.8, a, 0); break;
      case 'flash': A.add(x, PH, z, p.r * (0.6 + f * 0.6) * 2.2 * iT, p.r * (0.6 + f * 0.6) * 2.2 * iT, 0, p.c, 1.3, a, 0); break;
      case 'trail': A.add(x, PH, z, p.s * a * 2 * iT, p.s * a * 2 * iT, 0, p.c, 1.2, a * 0.7, 0); break;
      case 'debris': A.add(x, 0.08 + (p.z || 0) * iT, z, p.s * 1.8 * iT, p.s * 1.8 * iT, p.rot, p.c, 1.8, a, 5); break;
      case 'conf': N.add(x, 0.9 + rise * 0.6, zr, p.s * iT, p.s * 0.5 * Math.abs(Math.cos(p.t * 6 + p.s)) * iT + 0.01, p.rot, p.c, 1, Math.min(1, a * 3), 5); break;
      case 'puff': { const r = p.s * (0.5 + f * 0.9); N.add(x, 0.25 + rise, z, r * 2.4 * iT, r * 2.4 * iT, 0, f < 0.3 ? '#ffffff' : mixHex('#ffffff', p.c, 0.5), 1, Math.min(1, a * 2), 4); break; }
      case 'cloud': { const r = p.s * (0.6 + Math.sqrt(f) * 0.7); N.add(x, PH + f * 0.4, z, r * 2.3 * iT, r * 2.3 * iT, 0, f < 0.15 ? '#fff6c8' : mixHex(mixHex(p.c, '#ffffff', 0.45), '#8a7ab8', clamp((f - 0.15) * 1.6, 0, 1)), 1, Math.min(1, a * 1.8), 4); if (f < 0.3) A.add(x, PH, z, r * 2.6 * iT, r * 2.6 * iT, 0, p.c, 0.9, 0.5 * (1 - f / 0.3), 0); break; }
      case 'smoke': N.add(x, 0.15 + rise * 0.8, zr, p.s * (0.6 + f) * 2.2 * iT, p.s * (0.6 + f) * 2.2 * iT, 0, p.c, 1, a * 0.5, 10); break;
      case 'mflash': { const s = p.s * (1 - f * 0.4) * 2.4 * iT; A.add(x, PH, z, s, s * 0.8, vrot(Math.cos(p.a), Math.sin(p.a)), '#ffffff', 1.6, 1, 9); A.add(x, PH, z, s * 0.7, s * 0.7, 0, p.c, 1.8, 0.9, 0); break; }
      case 'hstar': { const r = p.s * (f < 0.2 ? f / 0.2 : 1 - (f - 0.2) * 0.8); N.add(x, PH + 0.2, z, r * 2.4 * iT, r * 2.4 * iT, p.rot + p.t * 8, p.c, 1.2, 1, 7); break; }
      case 'ghost': { const sc2 = f < 0.15 ? f / 0.15 : 1; N.add(x + Math.sin(p.t * 7) * 0.12, 1.1 + rise, zr, 0.75 * sc2, 0.75 * sc2, 0, '#f4f0ff', 1, Math.min(1, a * 1.6), 8); break; }
      case 'pillar': { const w = (46 * (1 - f) + 6) * iT; R3.beam(x, 0, z - PZ * iT, x, 14, z - PZ * iT, w * 0.5, p.c, a * 0.5); R3.beam(x, 0, z - PZ * iT, x, 14, z - PZ * iT, w * 0.16, '#ffffff', a * 0.8); A.add(x, 0.3, z - PZ * iT, (90 * a + 20) * 2 * iT, (90 * a + 20) * 2 * iT, 0, p.c, 1, a, 0); break; }
      case 'beam': {
        const vert = Math.abs(p.x2 - p.x) < 4 && p.y2 - p.y > 300;
        if (vert) { R3.beam(p.x2 * iT, 0, p.y2 * iT, p.x2 * iT, 16, p.y2 * iT, p.w * 0.9 * iT * (1 - f * 0.5), p.c, a * 0.6); R3.beam(p.x2 * iT, 0, p.y2 * iT, p.x2 * iT, 16, p.y2 * iT, p.w * 0.3 * iT * (1 - f), '#ffffff', a); }
        else { R3.beam(x, PH, z, p.x2 * iT, PH, (p.y2 + PZ) * iT, p.w * 1.1 * iT * (1 - f * 0.5), p.c, a * 0.5); R3.beam(x, PH, z, p.x2 * iT, PH, (p.y2 + PZ) * iT, p.w * 0.3 * iT * (1 - f), '#ffffff', a); }
        break; }
      case 'zap': { const n = 6; let px = x, pz = z; for (let i = 1; i <= n; i++) { const tt = i / n, nx = i === n ? p.x2 * iT : lerp(p.x, p.x2, tt) * iT + rnd(-0.18, 0.18), nz = i === n ? (p.y2 + PZ) * iT : (lerp(p.y, p.y2, tt) + PZ) * iT + rnd(-0.18, 0.18); R3.beam(px, PH, pz, nx, PH + rnd(-0.1, 0.1), nz, 0.035, p.c, a); px = nx; pz = nz; } break; }
    }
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
R3.decals = function (fx, fy) {
  const g = R3.gctx, S = R3.gs, Wd = R3.gw, k = S / Wd, cx = fx, cy = fy + (G.flip ? 2.5 : -2.5) * T;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S);
  g.setTransform(k, 0, 0, k, -(cx - Wd / 2) * k, -(cy - Wd / 2) * k);
  const flip = G.flip; G.flip = false;
  try {
    drawGround(g, cx - Wd / 2, cy - Wd / 2, cx + Wd / 2, cy + Wd / 2);
    drawTele(g);
    g.globalCompositeOperation = 'lighter';
    for (const p of PARTS) { const f = p.t / p.life, a = 1 - f;
      if (p.k === 'ring') { g.strokeStyle = hexA(p.c, a * 0.9); g.lineWidth = p.w * a + 1.5; g.beginPath(); g.arc(p.x, p.y + PZ, p.r * (0.2 + Math.pow(f, 0.5) * 0.8), 0, TAU); g.stroke(); }
      else if (p.k === 'arc') { g.fillStyle = hexA(p.c, a * 0.35); g.beginPath(); g.moveTo(p.x, p.y + PZ); g.arc(p.x, p.y + PZ, p.r * (0.6 + f * 0.4), p.a - p.arc / 2, p.a + p.arc / 2); g.closePath(); g.fill(); g.strokeStyle = hexA('#ffffff', a); g.lineWidth = 4 * a; g.beginPath(); g.arc(p.x, p.y + PZ, p.r * (0.6 + f * 0.4), p.a - p.arc / 2, p.a + p.arc / 2); g.stroke(); } }
    g.globalCompositeOperation = 'source-over';
    // shot shadows & mortar targets
    for (const p of G.projs) { if (p.kind === 'mineArmed') continue;
      if (p.kind === 'lob') { g.fillStyle = 'rgba(0,0,20,0.35)'; g.beginPath(); g.ellipse(p.x, p.y, 12, 8, 0, 0, TAU); g.fill(); if (p.team !== G.me.team && (p.dmg || p.onLand) && p.aoe) { g.strokeStyle = hexA('#ff3d6e', 0.7); g.lineWidth = 3; g.beginPath(); g.arc(p.tx, p.ty, p.aoe, 0, TAU); g.stroke(); } }
      else if (p.kind !== 'flame') { g.fillStyle = 'rgba(10,0,40,0.22)'; g.beginPath(); g.ellipse(p.x, p.y + PZ + 2, Math.max(6, p.r || 8), Math.max(4, (p.r || 8) * 0.7), 0, 0, TAU); g.fill(); } }
    // Titan laser wind-up
    const b = G.boss; if (b && b.alive) for (const L of b.lasers) if (L.t < L.warm) { const f = L.t / L.warm, sx = b.x, sy = b.y + PZ; g.globalCompositeOperation = 'lighter'; g.strokeStyle = hexA(b.c1, 0.3 + 0.5 * f * (0.5 + Math.sin(G.t * 30) * 0.5)); g.lineWidth = 4 + f * 12; g.setLineDash([22, 14]); g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(L.a) * L.len, sy + Math.sin(L.a) * L.len); g.stroke(); g.setLineDash([]); g.globalCompositeOperation = 'source-over'; }
    drawAim(g);
  } finally { G.flip = flip; }
  R3.gmesh.position.set(cx / T, 0.02, cy / T); R3.gtex.needsUpdate = true;
};

// ---------- camera / frame ----------
R3.camDist = function () {
  const asp = VW / Math.max(1, VH), tanH = Math.tan(R3.cam.fov * Math.PI / 360), wantW = asp < 1 ? 9 : 14.5;
  return Math.max(wantW / (2 * tanH * asp), 8.6 * 0.82 / (2 * tanH)) * (G.mode === 'raid' ? 1 / 0.7 : 1) / (1 + (G.zoomP || 0));
};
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
  const me = G.me, m = G.map;
  if (G.mapDirty && R3.tiles) { R3.buildTiles(); G.mapDirty = false; }
  G.zoomP = Math.max(0, (G.zoomP || 0) - dt * 0.4);
  let fx = me ? me.x : m.W * T / 2, fy = me ? me.y : m.H * T / 2;
  if (me && !me.alive && G.mode === 'orbit' && G.spec && G.spec.alive) { fx = G.spec.x; fy = G.spec.y; }
  if (me && me.alive && INP.hasMouse && !INP.touchOn) { fx += clamp(INP.mouse.wx - me.x, -400, 400) * 0.1; fy += clamp(INP.mouse.wy - me.y, -400, 400) * 0.1; }
  if (G.boss && G.boss.alive && me) { const d = Math.hypot(G.boss.x - fx, G.boss.y - fy); if (d < 17 * T) { const k = G.mode === 'raid' ? 0.56 : 0.5 * clamp(1.3 - d / (14 * T), 0, 1); fx = lerp(fx, G.boss.x, k); fy = lerp(fy, G.boss.y, k); } }
  fx = clamp(fx, 3 * T, (m.W - 3) * T); fy = clamp(fy, 3.2 * T, (m.H - 3.2) * T);
  G.flip = !!(me && me.team === 1 && G.mode !== 'orbit');
  CAM.x = lerp(CAM.x, fx, Math.min(1, dt * 6)); CAM.y = lerp(CAM.y, fy, Math.min(1, dt * 6));
  G.shake = Math.max(0, G.shake - dt * 30);
  const cam = R3.cam, D = R3.camDist(), pitch = 0.82, sgn = G.flip ? -1 : 1;
  const tx = CAM.x / T, tz = CAM.y / T, sh = G.shake * 0.01;
  R3.cd = lerp(R3.cd || D, D, Math.min(1, dt * 4));
  cam.position.set(tx + (Math.random() - 0.5) * sh, 0.4 + Math.sin(pitch) * R3.cd + (Math.random() - 0.5) * sh, tz + sgn * Math.cos(pitch) * R3.cd);
  cam.lookAt(tx, 0.4, tz);
  R3.key.position.set(tx - 7, 16, tz + 6 * sgn); R3.key.target.position.set(tx, 0, tz); R3.rim.position.set(tx + 6, 7, tz - 12 * sgn); R3.rim.target.position.set(tx, 0.5, tz); R3.fill.position.set(tx - 8, 4, tz + 8 * sgn); R3.fill.target.position.set(tx, 0.5, tz);
  R3.space.position.copy(cam.position);
  R3.uTime.value = G.t;
  // asteroids drift
  if (R3.astM) { const mx = R3._m, q = R3._q, sv = R3._s; R3.ast.forEach((a, i) => { a.r += a.v * dt; q.setFromEuler(R3._e.set(a.r, a.r * 0.7, 0)); sv.setScalar(a.s); R3._p.set(a.x, a.y + Math.sin(G.t * 0.3 + i) * 0.3, a.z); mx.compose(R3._p, q, sv); R3.astM.setMatrixAt(i, mx); }); R3.astM.instanceMatrix.needsUpdate = true; }
  // bushes fade when one of yours is inside
  if (R3.fern && me) { const ia = R3.fernA; let dirty = false; for (const [idx, k] of R3.fernIdx) { const bx = (idx % m.W + 0.5) * T, by = ((idx / m.W) | 0) * T + T / 2; let near = false; for (const e of G.ents) if (e.type === 'b' && e.alive && e.team === me.team && Math.abs(e.x - bx) < T * 1.6 && Math.abs(e.y - by) < T * 1.6) { near = true; break; } const tgt = near ? 0.4 : 1, nv = ia[k] + (tgt - ia[k]) * Math.min(1, dt * 8); if (Math.abs(nv - ia[k]) > 0.002) { ia[k] = nv; dirty = true; } } if (dirty) R3.fern.geometry.attributes.iA.needsUpdate = true; }
  // mode props
  const P3 = R3.props || {};
  if (P3.up) { const st = G.zoneState, col = st === 0 ? (me.team === 0 ? '#3aa0ff' : '#ff3d6e') : st === 1 ? (me.team === 1 ? '#3aa0ff' : '#ff3d6e') : st === 2 ? '#ffd23a' : '#30f0ff'; P3.up.ring.rotation.z += dt * 2; P3.up.core.rotation.y += dt * 3; for (const o of [P3.up.ring, P3.up.core]) { o.material.color.set(col); o.material.emissive.set(col); } P3.up.beam.material.color.set(col); }
  if (P3.rush) P3.rush.ring.scale.setScalar(0.75 + Math.sin(G.t * 3) * 0.05);
  if (P3.storm && G.ring) { const r = G.ring.r / T; P3.storm.scale.set(r, 7, r); P3.storm.position.set(G.ring.x / T, 3.5, G.ring.y / T); }
  R3.bi = 0;
  R3.syncEnts(dt); R3.syncPicks(); R3.syncProjs(); R3.syncParts(); R3.lasers();
  for (let i = R3.bi; i < R3.beams.length; i++) R3.beams[i].visible = false;
  R3.sa.flush(); R3.sn.flush();
  R3.decals(CAM.x, CAM.y);
  R3.r.info.reset(); R3.comp.render(dt);
  // adaptive quality: step down if the device can't keep up
  R3.fpsT += dt; R3.fpsN++; if (R3.fpsT > 2.5) { const fps = R3.fpsN / R3.fpsT; if (fps < 38 && R3.q > 0 && !R3.noAuto) R3.quality(R3.q - 1); R3.fpsT = 0; R3.fpsN = 0; }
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
    if (!e.chat || e.type !== 'b' || !e.alive) continue; const el = G.t - e.chat.t; if (el > 2.2 || el < 0 || !visibleTo(e, G.me.team)) continue;
    const q = QC[e.chat.i] || QC[0], s = el < 0.15 ? el / 0.15 * 1.15 : el < 0.25 ? 1.15 - (el - 0.15) * 1.5 : 1, a = el > 1.9 ? (2.2 - el) / 0.3 : 1, p = R3.proj(e.x, 2.9 + (e.z || 0) / T, e.y);
    g.save(); g.translate(p.x, p.y); g.scale(s, s); g.globalAlpha = a; g.font = '22px Bungee, "Russo One"'; const w = g.measureText(q[0]).width + 30;
    g.fillStyle = '#0b0420'; rr(g, -w / 2 - 3, -22, w + 6, 44, 18); g.fill(); g.beginPath(); g.moveTo(-10, 18); g.lineTo(0, 34); g.lineTo(12, 18); g.fill();
    g.fillStyle = '#ffffff'; rr(g, -w / 2, -19, w, 38, 15); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = mixHex(q[1], '#000000', 0.25); g.fillText(q[0], 0, 1); g.textBaseline = 'alphabetic'; g.restore();
  }
  for (const p of PARTS) {
    if (p.k !== 'text') continue; const f = p.t / p.life, a = 1 - f; if (p.y0 == null) p.y0 = p.y;
    const q = R3.proj(p.x, 1.4 + Math.max(0, p.y0 - p.y) / T, p.y0 + PZ); const sc = (f < 0.15 ? 0.6 + f / 0.15 * 0.7 : 1.3 - Math.min(0.3, (f - 0.15) * 2)) * clamp(q.s, 0.7, 1.4);
    g.save(); g.translate(q.x, q.y); g.rotate(-0.08); g.font = `${Math.round(p.s * sc * 1.05)}px Bungee, "Russo One", sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.globalAlpha = Math.min(1, a * 2);
    g.lineWidth = 7; g.strokeStyle = '#0b0420'; g.strokeText(p.txt, 0, 3); g.strokeText(p.txt, 0, 0); g.fillStyle = p.c; g.fillText(p.txt, 0, 0); g.restore();
  }
  if (!G.me.alive && G.me.rsp > 0 && G.me.spawn) { const p = R3.proj(G.me.spawn.x, 0.6, G.me.spawn.y); g.font = '900 30px "Russo One"'; g.textAlign = 'center'; g.fillStyle = hexA('#7dffef', 0.85); g.fillText(Math.ceil(G.me.rsp), p.x, p.y); }
};
function overheadAt(g, e) {
  const w = e.type === 'b' ? 78 : 56, x0 = -w / 2, y0 = 0, col = e.type === 'crate' ? '#4dff9a' : teamCol(e);
  if (e.type === 'b') { g.font = '15px "Russo One", sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#0b0420'; g.strokeText(e.name, 0, y0 - 8); g.fillStyle = col; g.fillText(e.name, 0, y0 - 8); }
  g.fillStyle = '#0b0420'; rr(g, x0 - 3, y0 - 3, w + 6, 16, 6); g.fill();
  const f = clamp(e.hp / e.maxHp, 0, 1), gr = g.createLinearGradient(x0, 0, x0 + w, 0); gr.addColorStop(0, mixHex(col, '#ffffff', 0.2)); gr.addColorStop(1, col);
  g.fillStyle = gr; rr(g, x0, y0, Math.max(4, w * f), 10, 4); g.fill();
  if (e.type !== 'b') return;
  g.textAlign = 'center'; g.font = '800 10px "Russo One", sans-serif'; g.fillStyle = '#fff'; g.fillText(Math.ceil(e.hp), 0, y0 + 9);
  if (e === G.me) { const n = e.maxAmmo, sw = (w - (n - 1) * 3) / n; for (let i = 0; i < n; i++) { const fx = x0 + i * (sw + 3), fy = y0 + 15; g.fillStyle = 'rgba(5,1,12,0.85)'; g.fillRect(fx, fy, sw, 6); const fill = i < Math.floor(e.ammo) ? 1 : i === Math.floor(e.ammo) ? e.rl : 0; g.fillStyle = fill >= 1 ? '#ffb020' : '#7a5a20'; g.fillRect(fx, fy, sw * fill, 6); } }
  const bx = w / 2 + 12; g.strokeStyle = '#0b0420'; g.lineWidth = 4;
  if (G.mode === 'hunt') { drawStar(g, bx, y0 + 4, 9, '#ffd23a'); g.fillStyle = '#05010c'; g.font = '900 10px "Russo One"'; g.fillText(e.bounty, bx, y0 + 8); }
  if (G.mode === 'rush' && e.cores) { g.fillStyle = '#d06bff'; g.font = '900 13px "Russo One"'; g.strokeText(e.cores, bx, y0 + 9); g.fillText(e.cores, bx, y0 + 9); }
  if (e.cells) { g.fillStyle = '#4dff9a'; g.font = '900 12px "Russo One"'; g.strokeText('+' + e.cells, -w / 2 - 14, y0 + 9); g.fillText('+' + e.cells, -w / 2 - 14, y0 + 9); }
}

// ---------- menu portraits: real 3D renders copied into the 2D UI canvases ----------
function mkPortrait() {
  const cv = mkCanvas(288, 288), r = new TH3.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.toneMapping = TH3.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.setClearColor(0x000000, 0);
  const sc = new TH3.Scene(); sc.add(new TH3.HemisphereLight(0xc8d8ff, 0x3a1a60, 1.3));
  const k = new TH3.DirectionalLight(0xfff0e0, 2.8); k.position.set(2, 4, 5); sc.add(k); const rl = new TH3.DirectionalLight(0x5ad8ff, 1.8); rl.position.set(-3, 2, -3); sc.add(rl); const pl = new TH3.DirectionalLight(0xff6ad8, 0.9); pl.position.set(-3, -1, 3); sc.add(pl);
  // ortho frame: x in [-1.15, 1.15] tiles, y in [-0.25, 2.05] → matches the 2D figure box (feet at 0, ~56 units per tile)
  const cam = new TH3.OrthographicCamera(-1.15, 1.15, 2.05, -0.25, 0.1, 50); cam.position.set(0, 0, 10);
  const piv = new TH3.Group(); piv.rotation.x = 0.26; sc.add(piv);
  return { r, cv, sc, cam, piv, cache: new Map(), cur: null };
}
R3.fig = function (g, d, p, a, t, mv, opt) {
  const PR = R3.pr; if (!PR) return false;
  const key = d.id + '|' + p.c1 + p.c2 + (p.c3 || '') + (p.holo ? 'h' : '');
  let P = PR.cache.get(key); if (!P) { P = buildPilot(d, p); PR.cache.set(key, P); if (PR.cache.size > 40) { const k0 = PR.cache.keys().next().value; PR.cache.delete(k0); } }
  if (PR.cur !== P) { if (PR.cur) PR.piv.remove(PR.cur.root); PR.piv.add(P.root); PR.cur = P; }
  const right = Math.cos(a) >= 0; P.root.rotation.y = right ? -0.62 : -(Math.PI - 0.62);
  P.wpn.rotation.z = clamp(-Math.sin(a) * (right ? 1 : -1) * 0.7, -0.6, 0.6);
  animPilot(P, t, mv || 0, opt.fire || 0, opt.hit || 0, 0, 0); flashPilot(P, opt.hit ? 0.6 : 0);
  PR.r.render(PR.sc, PR.cam);
  g.drawImage(PR.cv, -64.4, -114.8, 128.8, 128.8);
  return true;
};
