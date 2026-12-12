// ===================== WORLD & COMBAT =====================
// tiles: 0 floor, 1 wall, 2 fog, 3 void, 4 crystal (breakable), 5 temp wall
const G = { on: false, ents: [], projs: [], areas: [], picks: [], twalls: [], feed: [], t: 0, uid: 1, score: [0, 0], shake: 0, hitstop: 0 };
const SOLID = [0, 1, 0, 1, 1, 1];   // blocks movement
const BLOCK = [0, 1, 0, 0, 1, 1];   // blocks projectiles & sight

function genMap(mode, seed) {
  const solo = mode === 'orbit', prac = mode === 'practice';
  const W = solo ? 35 : 21, H = solo ? 35 : mode === 'raid' ? 25 : mode === 'duel' ? 21 : 31;
  for (let tries = 0; tries < 60; tries++) {
    const R = mulberry(seed * 7919 + tries * 131 + 17);
    const tl = new Uint8Array(W * H);
    const set = (x, y, v) => {
      const pts = [[x, y], [W - 1 - x, y], [x, H - 1 - y], [W - 1 - x, H - 1 - y]];
      if (solo) pts.push([y, x], [W - 1 - y, x], [y, H - 1 - x], [W - 1 - y, H - 1 - x]);
      for (const [a, b] of pts) if (a >= 0 && b >= 0 && a < W && b < H) tl[b * W + a] = v;
    };
    const qw = Math.ceil(W / 2), qh = Math.ceil(H / 2);
    const rect = (x, y, w, h, v) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (x + i < qw && y + j < qh) set(x + i, y + j, v); };
    if (!prac) {
      const nW = solo ? 5 : 6, nF = solo ? 3 : 3, nV = solo ? 1 : 1, nC = solo ? 3 : 3;
      for (let i = 0; i < nF; i++) rect(R() * qw | 0, 1 + R() * (qh - 1) | 0, 2 + (R() * 2 | 0), 2 + (R() * 2 | 0), 2);
      for (let i = 0; i < nV; i++) rect(2 + R() * (qw - 3) | 0, 3 + R() * (qh - 5) | 0, 2 + (R() * 2 | 0), 2, 3);
      for (let i = 0; i < nW; i++) {
        const x = R() * qw | 0, y = 2 + R() * (qh - 2) | 0, s = R();
        if (s < 0.4) rect(x, y, 2 + (R() * 3 | 0), 1, 1); else if (s < 0.75) rect(x, y, 1, 2 + (R() * 2 | 0), 1);
        else { rect(x, y, 3, 1, 1); rect(x, y, 1, 3, 1); }
      }
      for (let i = 0; i < nC; i++) { const x = R() * qw | 0, y = 2 + R() * (qh - 2) | 0; R() < 0.5 ? rect(x, y, 2, 1, 4) : rect(x, y, 1, 2, 4); }
    } else {
      rect(3, 6, 3, 1, 1); rect(8, 10, 2, 2, 2); rect(2, 12, 2, 2, 4);
    }
    // clear zones
    const clr = (cx, cy, rad) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - cx, y - cy) <= rad) tl[y * W + x] = tl[y * W + x] === 2 ? 2 : 0; };
    const clrAll = (cx, cy, rad) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - cx, y - cy) <= rad) tl[y * W + x] = 0; };
    const cx = (W - 1) / 2, cy = (H - 1) / 2;
    if (!solo) {
      for (let x = 6; x <= 14; x++) for (let y = 0; y <= 3; y++) { tl[y * W + x] = 0; tl[(H - 1 - y) * W + x] = 0; }
      clrAll(cx, cy, mode === 'uplink' ? 3.2 : 2.3);
      if (mode === 'ball') { for (let x = 4; x <= 16; x++) for (let y = 0; y <= 5; y++) { tl[y * W + x] = 0; tl[(H - 1 - y) * W + x] = 0; } for (const yy of [0, 1]) for (const xx of [7, 13]) { tl[yy * W + xx] = 1; tl[(H - 1 - yy) * W + xx] = 1; } for (let i = 0; i < W * H; i++) if (tl[i] === 3) tl[i] = 0; }
      if (mode === 'raid') { clrAll(cx, cy - 3, 4.6); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tl[y * W + x] === 3) tl[y * W + x] = 0; }
    } else {
      clr(cx, cy, 2.5);
    }
    // connectivity
    const pass = i => !SOLID[tl[i]];
    const start = solo ? (Math.round(cy) * W + Math.round(cx)) : ((H - 1) * W + 10);
    const seen = new Uint8Array(W * H); const st = [start]; seen[start] = 1; let cnt = 0;
    while (st.length) { const i = st.pop(); cnt++; const x = i % W, y = i / W | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (!seen[j] && pass(j)) { seen[j] = 1; st.push(j); } } }
    let total = 0; for (let i = 0; i < W * H; i++) if (pass(i)) total++;
    if (cnt === total) return { W, H, t: tl, seed, pads: mode === 'raid' ? [] : findPads(W, H, tl, seed, mode) };
  }
  return { W, H, t: new Uint8Array(W * H), seed };
}

// Jump pads: a floor tile facing a wall or void, with clear floor 4-5 tiles beyond it. Chosen in one
// quadrant and mirrored like the rest of the map, so both sides get the same routes.
function findPads(W, H, tl, seed, mode) {
  const R = mulberry(seed * 4241 + 99), qw = Math.ceil(W / 2), qh = Math.ceil(H / 2), at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 1 : tl[y * W + x];
  const clear = (x, y) => at(x, y) === 0 || at(x, y) === 2, cand = [];
  for (let y = 2; y < qh; y++) for (let x = 1; x < qw; x++) {
    if (at(x, y) !== 0 || (mode !== 'orbit' && y < 4)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!SOLID[at(x + dx, y + dy)] && !SOLID[at(x + dx * 2, y + dy * 2)]) continue;
      for (const L of [4, 5]) { const tx = x + dx * L, ty = y + dy * L; if (tx < 1 || ty < 1 || tx >= W - 1 || ty >= H - 1 || !clear(tx, ty) || !clear(tx - dx, ty - dy) || !clear(tx + dy, ty + dx) || !clear(tx - dy, ty - dx)) continue; if (mode !== 'orbit' && (ty < 4 || ty > H - 5)) continue; cand.push({ x, y, tx, ty }); break; }
    }
  }
  const pick = [];
  while (cand.length && pick.length < (mode === 'orbit' ? 3 : 2)) { const c = cand.splice((R() * cand.length) | 0, 1)[0]; if (pick.some(p => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) < 5)) continue; pick.push(c); }
  const out = [], key = new Set();
  for (const p of pick) for (const [mx, my] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const f = (v, n, m) => m ? n - 1 - v : v, o = { x: f(p.x, W, mx), y: f(p.y, H, my), tx: f(p.tx, W, mx), ty: f(p.ty, H, my) }, k = o.x + ',' + o.y;
    if (key.has(k)) continue; key.add(k); out.push({ x: o.x * T + T / 2, y: o.y * T + T / 2, tx: o.tx * T + T / 2, ty: o.ty * T + T / 2, a: Math.atan2(o.ty - o.y, o.tx - o.x) });
  }
  return out.filter(p => !out.some(q => Math.hypot(q.x - p.tx, q.y - p.ty) < T * 1.5));
}
// Warp Gates: one linked pair per arena (on most maps), point-mirrored so both teams get the same shortcut.
// One sits on the left flank around midfield and its twin on the right flank; step in to come out of the other.
const WARP_MODES = { hunt: 1, rush: 1, uplink: 1, skirmish: 1, duel: 1, orbit: 1 };
function findWarps(m, mode) {
  if (!m || !WARP_MODES[mode]) return []; const R = mulberry(m.seed * 733 + 17), W = m.W, H = m.H, at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 1 : m.t[y * W + x];
  if (R() > 0.7 && !(typeof window !== 'undefined' && window.NC_WARP)) return [];
  const ok = (x, y) => { if (at(x, y) !== 0) return false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const v = at(x + dx, y + dy); if (SOLID[v] || v === 3) return false; } return !(m.pads || []).some(p => Math.hypot(p.x - (x * T + 32), p.y - (y * T + 32)) < T * 2.5 || Math.hypot(p.tx - (x * T + 32), p.ty - (y * T + 32)) < T * 2); };
  const cand = []; for (let y = Math.floor(H * 0.3); y <= Math.ceil(H * 0.62); y++) for (let x = 1; x <= Math.floor(W * 0.3); x++) if (ok(x, y) && ok(W - 1 - x, H - 1 - y) && Math.abs(y - (H - 1) / 2) > 0.6) cand.push([x, y]);
  if (!cand.length) return []; const [x, y] = cand[(R() * cand.length) | 0], x2 = W - 1 - x, y2 = H - 1 - y;
  return [{ x: x * T + T / 2, y: y * T + T / 2, o: 1, id: 0 }, { x: x2 * T + T / 2, y: y2 * T + T / 2, o: 0, id: 1 }];
}
function warpAt(e) { const ws = G.map && G.map.warps; if (!ws) return null; for (const w of ws) if (Math.abs(e.x - w.x) < 26 && Math.abs(e.y - w.y) < 26) return w; return null; }
// phone haptics: short buzzes for hits, KOs, takedowns, Supers and warps (touch devices, can be turned off in Settings)
function hap(p) { if (typeof navigator === 'undefined' || !navigator.vibrate || typeof INP === 'undefined' || !INP.touchOn) return; const g = SAVE.d && SAVE.d.gfx; if (g && g.vib === 0) return; const n = performance.now(); if (typeof p === 'number' && n - (hap.t || 0) < 90) return; hap.t = n; try { navigator.vibrate(p); } catch (e) { } }
function padAt(e) { const ps = G.map && G.map.pads; if (!ps) return null; for (const p of ps) if (Math.abs(e.x - p.x) < 24 && Math.abs(e.y - p.y) < 24) return p; return null; }
const M = () => G.map;
function tileAt(px, py) { const m = G.map, x = Math.floor(px / T), y = Math.floor(py / T); if (x < 0 || y < 0 || x >= m.W || y >= m.H) return 1; return m.t[y * m.W + x]; }
function setTile(x, y, v) { const m = G.map; if (x < 0 || y < 0 || x >= m.W || y >= m.H) return; const was = m.t[y * m.W + x]; m.t[y * m.W + x] = v; G.mapDirty = true; if (G.whp && G.whpM === m) G.whp[y * m.W + x] = 0;
  if (v === 0 && (was === 1 || was === 4) && G.broken) G.broken.push(y * m.W + x);
  if (v === 0 && (was === 1 || was === 4) && typeof warBroke === 'function') warBroke(y * m.W + x, was);
  if (was === 1 && v === 0) { const px = x * T + T / 2, py = y * T + T / 2, th = MG.th || {}; // a wall gives way: rubble, dust and a thump
    if (R3.scar) R3.scar(px, py, 44, 'rubble', [th.top || '#a6e872', th.front || '#a48ad8', th.side || '#6a55a8', '#ffffff']);
    if (R3.chunks) { R3.chunks(px, py, 0.7, [th.top || '#a6e872', th.front || '#a48ad8', th.side || '#6a55a8', (th.dirt && th.dirt[0]) || '#9a6e5c'], 26, 4.6, 0.3, 0); R3.chunks(px, py, 1.1, [th.top || '#a6e872', '#ffffff'], 5, 3, 0.18, 1); }
    for (let i = 0; i < 14; i++) addP({ k: 'puff', x: px + rnd(-34, 34), y: py + rnd(-24, 34), vx: rnd(-110, 110), vy: rnd(-110, 10), life: rnd(1.0, 1.9), c: mixHex(th.side || '#6a665e', '#d8d0c0', 0.35 + (i % 3) * 0.2), s: rnd(20, 38), drag: 2.2 });
    ring(px, py, th.top || '#ffffff', 70, 0.35, 5); if (G.me && Math.hypot(G.me.x - px, G.me.y - py) < 7 * T) G.shake = Math.max(G.shake, 7); if (R3.wave) R3.wave(px, py, 0.45, 0.22, 0.5);
    AU.play('crack', 0.55, G.me ? soundFalloff({ x: px, y: py }) : 0.6); AU.play('explode', 0.35, 0.35 * (G.me ? soundFalloff({ x: px, y: py }) : 0.6)); return; }
  if (R3.chunks && was !== v) { const px = x * T + T / 2, py = y * T + T / 2, th = MG.th || {}; // shatter into real 3D bits
    if (was === 4) R3.chunks(px, py, 0.5, [th.crys || '#9ff6ff', mixHex(th.crys || '#9ff6ff', '#ffffff', 0.5), mixHex(th.crys || '#9ff6ff', '#1b1035', 0.3)], 9, 3, 0.3, 1);
    else if (was === 5) R3.chunks(px, py, 0.6, ['#7dffef', '#3a8a9a', '#ffffff'], 7, 2.2, 0.2, 0); } }
function solidAt(px, py) { return SOLID[tileAt(px, py)]; }
function blockAt(px, py) { return BLOCK[tileAt(px, py)]; }
function los(ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 20);
  for (let i = 1; i < n; i++) { const f = i / n; if (blockAt(ax + (bx - ax) * f, ay + (by - ay) * f)) return false; }
  return true;
}
function walkLine(ax, ay, bx, by, r) {
  const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 16), nx = -(by - ay) / (d || 1) * r, ny = (bx - ax) / (d || 1) * r;
  for (let i = 1; i <= n; i++) { const f = i / n, x = ax + (bx - ax) * f, y = ay + (by - ay) * f; if (solidAt(x, y) || solidAt(x + nx, y + ny) || solidAt(x - nx, y - ny)) return false; }
  return true;
}
function collideEnt(e) {
  const m = G.map, r = e.r;
  for (let it = 0; it < 2; it++) {
    const x0 = Math.floor((e.x - r) / T), x1 = Math.floor((e.x + r) / T), y0 = Math.floor((e.y - r) / T), y1 = Math.floor((e.y + r) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const s = (tx < 0 || ty < 0 || tx >= m.W || ty >= m.H) ? 1 : SOLID[m.t[ty * m.W + tx]];
      if (!s) continue;
      const cx = clamp(e.x, tx * T, tx * T + T), cy = clamp(e.y, ty * T, ty * T + T);
      let dx = e.x - cx, dy = e.y - cy; const d = Math.hypot(dx, dy);
      if (d < r) {
        if (d < 0.001) { // center inside tile
          const l = e.x - tx * T, rr2 = tx * T + T - e.x, u = e.y - ty * T, b = ty * T + T - e.y; const mn = Math.min(l, rr2, u, b);
          if (mn === l) e.x = tx * T - r; else if (mn === rr2) e.x = tx * T + T + r; else if (mn === u) e.y = ty * T - r; else e.y = ty * T + T + r;
        } else { e.x = cx + dx / d * r; e.y = cy + dy / d * r; }
      }
    }
  }
}

// ---------- entities ----------
function mkBrawler(def, o) {
  const lvl = o.lvl || 1, lo = o.lo || {};
  const mods = lo.mods || [];
  const e = {
    type: 'b', id: o.id || ('e' + G.uid++), def, team: o.team, lvl, skin: o.skin || 0, name: o.name || def.name,
    x: o.x, y: o.y, vx: 0, vy: 0, r: 24, aim: o.team === 1 ? Math.PI / 2 : -Math.PI / 2, mv: 0,
    tech: lvl >= TECH_LVL ? lo.tech : null, trait: lvl >= TRAIT_LVL ? lo.trait : null, mods: lvl >= MOD_LVL ? mods : [], hasOD: lvl >= OD_LVL && !!lo.od,
    bot: null, auth: o.auth !== false, local: !!o.local, remote: !!o.remote, peer: o.peer || null,
    kills: 0, deaths: 0, dmgDone: 0, bounty: 2, cores: 0, cells: 0, score: 0,
    q: [], hist: [], st: {}, fire: 0, hurtT: 0, flashT: 0, revealT: 0, spawn: { x: o.x, y: o.y }, place: 0,
  };
  const hpMul = (1 + 0.1 * (lvl - 1)) * (e.mods.includes('plating') ? 1.1 : 1);
  e.maxHp = Math.round(def.hp * hpMul); e.hp = e.maxHp;
  e.dmgMul = (1 + 0.1 * (lvl - 1)) * (e.trait === 'heavy' ? 1.12 : 1);
  e.maxAmmo = e.trait === 'ammo' ? 4 : 3; e.ammo = e.maxAmmo; e.rl = 0; e.cd = 0;
  e.sup = 0; e.od = 0; e.odT = 0; e.techN = 3; e.techCD = 0; e.alive = true; e.rsp = 0; e.regenT = 0;
  e.rngMul = e.trait === 'range' ? 1.12 : 1;
  if (G.mut === 'glass') { e.maxHp = e.hp = Math.round(e.maxHp * 0.7); e.dmgMul *= 1.6; }
  else if (G.mut === 'tank') e.maxHp = e.hp = e.maxHp * 2;
  else if (G.mut === 'long') e.rngMul *= 1.35;
  return e;
}
function reloadTime(e) { return 1 / (e.rlK || 1) * (e.def.atk.rl || (e.def.atk.k === 'flame' ? 0.9 : e.def.atk.k === 'cone' ? 1.1 : 1.45)) / (e.mods.includes('coolant') ? 1.12 : 1) / (e.odT > 0 ? 1.2 : 1) / (G.mut === 'ammo' ? 2 : 1) / (warFastOn() ? 1.35 : 1) / (e.aug && e.aug.overclock ? 1.55 : 1); }
function spdOf(e) {
  let s = 300 * e.def.spd; const st = e.st;
  if (e.trait === 'swift') s *= 1.1;
  if (G.mut === 'zoom') s *= 1.35;
  if (st.giant > 0) s *= 0.9;
  if (G.ball && G.ball.h === e) s *= 0.9;
  if (st.haste > 0) s *= 1.4; if (st.buff > 0) s *= 1.25; if (st.cloak > 0) s *= 1.3; if (e.odT > 0) s *= 1.22; s *= kitSpd(e);
  if (st.slow > 0) s *= (1 - (st.slowV || 0.3));
  s *= e.spdK || 1; if (warFastOn()) s *= 1.3;
  if (e.mods.includes('thruster') && tileAt(e.x, e.y) === 2) s *= 1.15;
  return s;
}
function enemyOf(a, b) { return a.team !== b.team; }
function inFog(e) { return tileAt(e.x, e.y) === 2; }
function visibleTo(e, team) {
  if (e.type === 'boss') return e.alive;
  if (e.team === team || !e.alive) return e.alive;
  if (!wallSeen(e, team)) return false; // walls block sight
  if (e.st.cloak > 0) { for (const o of G.ents) if (o.alive && o.team === team && o.type === 'b' && dist2(o.x, o.y, e.x, e.y) < (T * 1.5) ** 2) return true; return false; }
  if (e.revealT > 0 || !inFog(e)) return true;
  for (const o of G.ents) if (o.alive && o.team === team && o.type === 'b') {
    const d = dist2(o.x, o.y, e.x, e.y);
    if (d < (T * 2.2) ** 2 || (o.mods.includes('scanner') && d < (T * 4) ** 2)) return true;
  }
  return false;
}

// ---------- damage ----------
// Online, the shooter's screen decides: a hit that lands on what the shooter sees is sent to whoever
// owns the target (NET.hit), and that machine applies it. Hits this machine simulates from another
// player's replayed shots are left to that player's claim, so nothing counts twice or goes missing.
function netCtl(x) { if (!x) return ''; const o = (x.type === 'd' || x.decoy) && x.owner ? x.owner : x; return o.local ? 'me' : o.remote ? 'rem' : ''; }
function hurt(t, amt, src, o = {}) {
  if (!t.alive || G.over) return;
  if (t.type === 'b' && (t.st.spawnProt > 0 || t.dodgeT > G.t)) { if (t.dodgeT > G.t && !o.dot) { t.dodN = (t.dodN || 0) + 1; if (t.local && SAVE.d) SAVE.d.dodges = (SAVE.d.dodges || 0) + 1; } if (t.dodgeT > G.t && !o.dot && (t.local || src === G.me) && Math.random() < 0.5) addP({ k: 'text', x: t.x, y: t.y - 90, vx: 0, vy: -70, drag: 1.6, life: 0.6, txt: 'DODGE', c: '#7dffef', s: 14 }); return; }
  const tb = t.type === 'b' || t.type === 'boss';
  if (G.net && !o.net && !o.dot && tb && t.auth && !t.decoy && netCtl(src) === 'rem') return;
  if (t.bot && src && src.type === 'b' && src.team !== t.team) { t.bot.hitBy = src; t.bot.hitT = G.t; }
  let d = amt;
  if (src && src.type === 'b' && !o.net) {
    if (src.trait === 'crit' && !o.noCrit && Math.random() < 0.15) { d *= 2; o.crit = true; }
    if (!o.noCrit && !o.crit && !o.dot && Math.random() < kitSharp(src)) { d *= 2; o.crit = true; }
    if (src.aug && src.aug.crit && !o.noCrit && !o.crit && !o.dot && Math.random() < (src.aug.crit > 1 ? 0.3 : 0.18)) { d *= 2; o.crit = true; }
    if (G.omen === 'crit' && !o.noCrit && !o.crit && !o.dot && Math.random() < 0.25) { d *= 2; o.crit = true; }
    if (G.omen === 'glass') d *= 1.4;
    if (src.aug && src.aug.exec && t.maxHp && t.hp < t.maxHp * 0.25) d *= 1.6;
    if (!o.dot) d = kitOut(src, t, d);
    if (src.mods && src.mods.includes('amp') && src.hp < src.maxHp * 0.5) d *= 1.15;
    if (src.st && src.st.buff > 0) d *= 1.3;
    if (src.st && src.st.giant > 0) d *= 1.35;
    if (src.fus && src.fus.titan) d *= 1.1;
    if (src.setB && src.setB.ele && t.st && (t.st.slow > 0 || t.st.burn > 0 || t.st.stun > 0)) d *= 1.2;
    if (src.aug) { if (src.aug.berserk && src.hp < src.maxHp * 0.5) d *= 1.5; if (src.aug.gamble && !o.dot && !o.aug) { const r = 0.3 + Math.random() * 2.1; d *= r; if (r > 2 && src.local) o.crit = true; if ((r > 1.9 || r < 0.5) && (src.local || t.local)) addP({ k: 'text', x: t.x + rnd(-14, 14), y: t.y - 96, vx: 0, vy: -70, drag: 1.6, life: 0.8, txt: r > 1.9 ? 'JACKPOT ×' + r.toFixed(1) : '×' + r.toFixed(1), c: r > 1.9 ? '#ffd23a' : '#9a8ab8', s: r > 1.9 ? 18 : 13 }); } }
    if (src.odT > 0) d *= 1.15;
    d *= 1 + (src.cells || 0) * 0.1;
  }
  if (t.aug && t.aug.overclock) d *= 1.18;
  if (G.net && !o.net && !o.dot && tb && !t.auth && !t.decoy && netCtl(src) === 'me') { NET.hit(t, Math.round(d), src, o); if (G.mut === 'vamp' && src.type === 'b' && src.alive && src.hp < src.maxHp) heal(src, d * 0.3); }
  if (t.type === 'b') {
    if (t.auth && !o.dot) { const kd = kitIn(t, d); if (kd < 0) { if (t.local || (src && src.local) || !G.net) addP({ k: 'text', x: t.x, y: t.y - 60, vx: 0, vy: -90, drag: 2, life: 0.7, txt: 'DODGE', c: '#ffffff', s: 18 }); return; } d = kd; }
    if (t.st.mark > 0) d *= 1.15;
    if (o.fx && o.fx.exec && t.hp < t.maxHp * 0.35) d *= 1 + o.fx.exec;
    if (t.st.shield > 0) d *= (1 - (t.st.shieldV || 0.6));
    if (t.slipT > G.t) d *= t.fus && t.fus.phantom ? 0.4 : 0.65;
    if (t.trait === 'stand' && t.hp < t.maxHp * 0.4) d *= 0.75;
    if (t.odT > 0) d *= 0.85;
    if (t.st.bubble > 0) { const ab = Math.min(t.st.bubble, d); t.st.bubble -= ab; d -= ab; if (t.st.bubble <= 0) t.st.bubbleT = 0; }
  }
  d = Math.round(d);
  // visuals always
  t.flashT = 0.1; t.revealT = Math.max(t.revealT || 0, 0.8);
  const mine = (src && src.local) || t.local;
  if (d > 0 && (mine || !G.net)) dmgText(t.x, t.y - 70, Math.round(d), t.local ? '#ff3d6e' : o.crit ? '#ffd23a' : '#ffffff', o.crit || d > 1500, o.crit ? null : t.id);
  if (src && src.local && G.mode === 'practice') { (G.dps = G.dps || []).push([G.t, d]); G.dpsTot = (G.dpsTot || 0) + d; }
  if (src && src.local) { G.hitN = G.t - (G.hitLT || -9) < 0.7 ? Math.min(8, (G.hitN || 0) + 1) : 0; G.hitLT = G.t; AU.play('hit', 1 + G.hitN * 0.035, 0.8); if (o.crit) AU.play('crit'); G.hitMk = { t: 0, crit: !!o.crit, big: d > 900 }; }
  if (d > 0 && (mine || Math.random() < 0.4)) for (let i = 0; i < (o.crit ? 4 : 2); i++) { const a = rnd(0, TAU), v = rnd(120, 260); addP({ k: 'hstar', x: t.x + rnd(-10, 10), y: t.y - 40 + rnd(-14, 14), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: rnd(0.3, 0.5), c: o.crit ? '#ffd23a' : '#ffffff', s: rnd(6, 10) * (o.crit ? 1.4 : 1), drag: 5, rot: rnd(0, 3) }); }
  if (t.local && d > 0 && src && src.type === 'b') { G.lastHitBy = src.id; G.lastHitT = performance.now(); }
  if (t.local && d > 0) { hap(d > 900 ? 24 : 12); AU.play('hurt'); G.shake = Math.max(G.shake, Math.min(12, 3 + d / 300)); G.dmgFlash = 0.35;
    // where did that come from? an arc on the HUD points at the shooter
    if (src && src !== t && src.x != null) { const dd = G.dmgDirs || (G.dmgDirs = []); const old = dd.find(q => q.src === src); if (old) { old.t = 0; old.x = src.x; old.y = src.y; old.k = Math.min(1.6, old.k + 0.3); } else { if (dd.length > 5) dd.shift(); dd.push({ src, x: src.x, y: src.y, t: 0, k: 1 }); } } }
  // hit stagger: the struck model gets shoved away from the source for a few frames (visual only)
  if (d > 0 && t.type === 'b' && src && src !== t && src.x != null) { const hx = t.x - src.x, hy = t.y - src.y, hl = Math.hypot(hx, hy) || 1, k = Math.min(1, 0.35 + d / 1400) * (o.crit ? 1.4 : 1); t.hkx = (t.hkx || 0) * 0.5 + hx / hl * k; t.hky = (t.hky || 0) * 0.5 + hy / hl * k; }
  // super / overdrive charge for attacker that this machine controls
  if (src && src.type === 'b' && src.auth && src !== t) {
    if (o.ch) supGain(src, o.ch);
    if (src.hasOD && src.odT <= 0) src.od = Math.min(1, src.od + d / 16000 * (src.aug && src.aug.od ? 1.7 : 1));
    src.dmgDone += d;
    if (src.trait === 'vamp' && d > 0) heal(src, d * 0.12);
    if (!o.dot && !o.reflect) kitDealt(src, d);
    if (src.aug) augHurt(t, d, src, o);
    if (warBloodOn() && !o.dot && !o.reflect && d > 0 && src.alive) heal(src, d * 0.2);
  }
  if (src && src.type === 'b' && src !== t && (src.auth || o.net)) {
    if (o.burn || src.trait === 'burn') { if (t.type === 'b') { t.st.burn = 2; t.st.burnBy = src; } }
    if (o.slow || src.trait === 'slow') { if (t.type === 'b') { t.st.slow = Math.max(t.st.slow || 0, o.slowT || 1); t.st.slowV = o.slow || 0.25; } }
  }
  if (o.fx && src && src !== t) sigHit(t, d, src, o.fx);
  if (!o.dot && !o.reflect && !o.net && !G.inRx && src && src !== t) elemStatus(t, d, src);
  if (o.stun && t.type === 'b') t.st.stun = Math.max(t.st.stun || 0, o.stun);
  if (o.kb && t.type === 'b' && t.auth) { t.kbx = (t.kbx || 0) + o.kb.x; t.kby = (t.kby || 0) + o.kb.y; }
  if (!t.auth) return; // remote-controlled: its owner applies damage
  t.hp -= d; t.regenT = 0; t.hurtT = 0; if (t.aug) augGuard(t, d, src, o);
  if (G.mut === 'vamp' && src && src.type === 'b' && src.alive && src !== t && src.hp < src.maxHp) heal(src, d * 0.3);
  if (t.type === 'b' && t.trait === 'thorns' && src && src.alive && src !== t && !o.reflect) hurt(src, d * 0.2, t, { reflect: true, noCrit: true });
  if (t.hp <= 0) kill(t, src);
}
function koFx(k, x, y) {
  if (k === 'party') { R3.confetti && R3.confetti(x, y); for (const c of ['#ffd23a', '#ff3df2', '#30f0ff']) ring(x, y, c, 120 + Math.random() * 80, 0.5, 5); burst(x, y - 30, '#ffffff', 20, 420, 0.6, 4); AU.play('emote', 1.2, 0.7); }
  else if (k === 'bolt') { for (let i = 0; i < 3; i++) addP({ k: 'pillar', x: x + rnd(-20, 20), y, life: 0.35 + i * 0.1, c: i ? '#7ad8ff' : '#ffffff', r: 26 - i * 6 }); flash(x, y - 40, '#ffffff', 160, 0.2); ring(x, y, '#7ad8ff', 200, 0.4, 8); burst(x, y, '#bff8ff', 26, 520, 0.4, 3); R3.flash && R3.flash(x, y, '#9fe8ff', 200, 1.6); G.shake = Math.max(G.shake || 0, 10); AU.play('tech', 1.6, 0.8); }
  else if (k === 'gems') { R3.chunks && R3.chunks(x, y, 0.8, ['#7dffef', '#4dff9a', '#30f0ff', '#ff3df2', '#ffd23a'], 26, 2.4, 0.26, 1); ring(x, y, '#7dffef', 150, 0.45, 6); burst(x, y - 20, '#7dffef', 16, 300, 0.5, 4); AU.play('pickup', 0.8); }
  else if (k === 'hole') { for (let i = 0; i < 28; i++) { const a = Math.random() * TAU, r = 120 + Math.random() * 90; addP({ k: 'spark', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: -Math.cos(a) * r * 2.4, vy: -Math.sin(a) * r * 2.4, life: 0.42, c: i % 2 ? '#8a3aff' : '#ff3df2', s: 4 }); }
    for (let i = 0; i < 3; i++) ring(x, y, i ? '#8a3aff' : '#000000', 60 + i * 50, 0.5 + i * 0.1, 10 - i * 3); R3.flash && R3.flash(x, y, '#8a3aff', 180, 1.4); AU.play('explode', 0.6, 0.6); }
  else if (k === 'nova') { for (const [c, r, l] of [['#ffffff', 90, 0.3], ['#ffd23a', 170, 0.45], ['#ff7a2a', 250, 0.6], ['#ff3d6e', 320, 0.75]]) ring(x, y, c, r, l, 12); flash(x, y - 30, '#ffffff', 220, 0.25); burst(x, y - 20, '#ffd23a', 36, 640, 0.7, 5);
    R3.chunks && R3.chunks(x, y, 0.6, ['#ffd23a', '#ff7a2a', '#ffffff'], 18, 3, 0.18, 0); R3.flash && R3.flash(x, y, '#ffb43a', 260, 2.2); G.shake = Math.max(G.shake || 0, 14); G.impact = 1; AU.play('explode', 1.3, 0.9); }
}
// Super charge with every modifier (trait, mods, mutators, surge, war events); announces SUPER READY for your own pilot
function supGain(src, ch) { const c = ch * (src.supK || 1) * (src.trait === 'quick' ? 1.25 : 1) * (src.mods.includes('capacitor') ? 1.12 : 1) * (G.mut === 'super' ? 2.5 : G.mut === 'tank' ? 1.5 : 1) * (G.surge ? 1.5 : 1) * (src.odT > 0 ? 1.5 : 1) * warSupK(); const was = src.sup; src.sup = Math.min(1, src.sup + c); if (was < 1 && src.sup >= 1 && src.local) { AU.play('superReady'); (G.pops = G.pops || []).push({ txt: 'SUPER READY!', c: '#ffd23a', t: 0, life: 1.2, size: 30, small: 1 }); } }
// healing a teammate charges the healer's Super (counted on the machine that controls the healer, from what was actually missing).
// k scales it: Super-driven heals (zones, bursts) count at 35% so one Super can't refill the next on its own
function healBy(src, a, v, k = 1) {
  if (!a || !a.alive || a.type !== 'b') return; const miss = Math.max(0, a.maxHp - a.hp); if (a.auth) heal(a, v);
  if (src && src.type === 'b' && src.auth && src.alive && src !== a && a.team === src.team && miss > 0 && !G.over && G.cd <= 0) { const g = Math.min(v, miss); supGain(src, g / 4500 * k);
    if (src.local && G.t - (src.hcT || -9) > 0.9) { src.hcT = G.t; addP({ k: 'text', x: src.x + 22, y: src.y - 58, vx: 0, vy: -55, drag: 1.5, life: 0.9, txt: '+SUPER', c: '#4dff9a', s: 13, rx: '#ffd23a' }); } }
}
function heal(e, v) { if (!e.alive || e.type !== 'b') return; const was = e.hp; if (e.aug && e.aug.overheal && e.auth && was + v > e.maxHp) { const cap = e.maxHp * (e.fus && e.fus.aegis ? 0.5 : 0.3), ex = was + v - e.maxHp; e.st.bubble = Math.min(cap, (e.st.bubble || 0) + ex); e.st.bubbleT = Math.max(e.st.bubbleT || 0, 5); } e.hp = Math.min(e.maxHp, e.hp + v); if (e.hp - was > 30 && (e.local || !G.net) && Math.random() < 0.5) dmgText(e.x, e.y - 74, '+' + Math.round(e.hp - was), '#4dff9a'); }

function kill(t, src) {
  if (t.type === 'boss') return bossDown(t, src);
  if (t.type === 'b' && t.aug && typeof augPhoenix === 'function' && augPhoenix(t)) return;
  t.alive = false; t.hp = 0; if (typeof augKill === 'function') augKill(t, src);
  if (t.type === 'b') { if (t.local) hap([60, 40, 90]); else if (src && (src.local || (src.owner && src.owner.local))) hap([18, 30, 28]); }
  const col = t.type === 'b' ? palOf(t.def, t.skin).c1 : '#ffb020';
  if (t.type === 'b' && R3.scar) R3.scar(t.x, t.y, 30, 'ko', col);
  explosion(t.x, t.y - 20, col, 70); G.shake = Math.max(G.shake, t.local ? 16 : 6);
  if (t.type === 'crate') { AU.play('crate'); dropCells(t); return; }
  if (t.type === 'd') { if (t.k === 'turret') AU.play('explode', 0.6, 0.6); return; }
  if (t.decoy) return;
  AU.play(t.local ? 'die' : 'explode', 0.8, 0.7);
  addP({ k: 'ghost', x: t.x, y: t.y - 40, vx: 0, vy: -70, life: 1.3, c: palOf(t.def, t.skin).c2 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; addP({ k: 'hstar', x: t.x, y: t.y - 40, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, life: 0.6, c: col, s: 12, drag: 4, rot: a }); }
  t.deaths++; t.rsp = G.mode === 'orbit' || t.minion ? 0 : G.mode === 'raid' ? 5 : 3.5;
  const killer = src && (src.type === 'b' || src.type === 'boss') ? (src.owner || src) : null; t.lastKiller = killer ? killer.id : '';
  if (t.local) { G.killedBy = killer ? killer.id : null; G.netDeath = (G.netDeath || 0) + 1; }
  const wasSpree = t.spree || 0; t.spree = 0;
  if (killer && killer !== t) {
    killer.kills++; killer.spree = (killer.spree || 0) + 1;
    // callouts: ending a streak, or paying back whoever last took you down
    if (killer.local && t.type === 'b') { const tag = wasSpree >= 3 ? 'SHUTDOWN!' : G.killedBy && t.id === G.killedBy ? 'REVENGE!' : null;
      if (tag) { (G.pops = G.pops || []).push({ txt: tag + (wasSpree >= 3 ? ` · ${wasSpree} STREAK ENDED` : ''), c: wasSpree >= 3 ? '#ff8a2a' : '#ff3df2', t: 0, life: 1.6, size: 38, y: 0.36 }); if (tag === 'REVENGE!') G.killedBy = null; } }
    if (t.type === 'b' && typeof DIR !== 'undefined') DIR.anyKill(t, killer);
    if (killer.local) { if (!G.net) G.hitstop = Math.max(G.hitstop || 0, 0.06); AU.play('kill'); G.myKillFlash = 1; G.myKoT = G.t; G.hitMk = { t: 0, big: true }; G.impact = 1; ring(t.x, t.y, '#ffd23a', 220, 0.55, 12); ring(t.x, t.y, '#ffffff', 140, 0.4, 6); R3.flash && R3.flash(t.x, t.y, '#ffd23a', 220, 1.4); koPopup(); G.hitstop = 0.09; G.zoomP = Math.max(G.zoomP || 0, 0.07); if (typeof DIR !== 'undefined') DIR.onKill(t, killer); }
    else if (killer.bot && Math.random() < 0.3) quickChat(killer, [0, 3, 5][Math.random() * 3 | 0]);
    pushFeed(killer, t);
  } else pushFeed(null, t);
  if (t.type === 'b') { kitKill(killer, t); if (killer && killer.type === 'b' && killer !== t) kitFlourish(killer, t.x, t.y); }
  MODE_HOOK.onKill && MODE_HOOK.onKill(t, killer);
}
function pushFeed(k, v) { G.feed.unshift({ k: k ? k.name : 'The Void', kc: k ? teamCol(k) : '#ff3d6e', v: v.name, vc: teamCol(v), t: 4, kd: k && k.def ? k.def : null, ks: k ? k.skin || 0 : 0, vd: v.def || null, vs: v.skin || 0, me: k === G.me || v === G.me }); G.feed.length = Math.min(G.feed.length, 5); }
function teamCol(e) { if (e && e.wraith) return '#b46aff'; if (!G.me) return '#fff'; if (e === G.me) return '#7dffef'; return e.team === G.me.team ? '#3aa0ff' : '#ff3d6e'; }

// ---------- projectiles ----------
function addProj(o) { const ow = o.owner; if (ow && ow.aug) { if (ow.aug.big) o.r = (o.r || 8) * 1.45; if (ow.aug.bounce && (!o.kind || o.kind === 'bolt')) o.bounce = (o.bounce || 0) + (ow.fus && ow.fus.ricoshock ? 3 : 1); } if (G.omen === 'bounce' && ow && ow.type === 'b' && (!o.kind || o.kind === 'bolt' || o.kind === 'orb')) o.bounce = (o.bounce || 0) + 1; o.hit = o.hit || new Set(); o.t = 0; G.projs.push(o); return o; }
function atkRange(e) { return e.def.atk.rng * T * e.rngMul; }
function canAttack(e) { return e.alive && e.ammo >= 1 && e.cd <= 0 && !(e.st.stun > 0); }

// seeded per-shot rng so networked shots replicate
function shotRng(seed) { return mulberry(seed); }

function doAttack(e, ang, dist, seed) {
  if (G.ball && G.ball.h === e) { if (G.cd > 0 || !e.alive || e.st.stun > 0) return false; kickBall(e, ang, dist); return true; }
  if (!canAttack(e)) { if (e.local && e.alive && e.ammo < 1 && G.cd <= 0 && G.t - (G.denyT || -9) > 0.4) { G.denyT = G.t; AU.play('deny', 1.5, 0.3); G.ammoShk = 0.35; } return false; }
  if (e.local) { const kk = clamp((e.def.atk.dmg || 400) * (e.def.atk.n || 1) / 1100, 0.35, 1.2); G.kick = { x: -Math.cos(ang) * kk, y: -Math.sin(ang) * kk }; }
  e.ammo -= 1; e.cd = 0.3; e.lastAtk = G.t; e.regenT = 0; e.revealT = 1; e.fire = 1;
  if (e.st.cloak > 0) { e.st.cloak = 0; e.cloakBonus = 1.5; }
  if (!seed) { e.atkN = (e.atkN || 0) + 1; seed = (Math.random() * 6e8 | 0) * 3 + (e.atkN % 3 === 0 ? 3 : 1); }
  fireAtk(e, ang, dist, seed);
  if (G.net) NET.shot(e, ang, dist, seed, 0);
  return true;
}
// Overdrive overcharges the main attack: each weapon kind gains its own upgrade on top of bigger, faster shots
const OD_COL = '#ff3df2';
function odAtk(A) {
  const o = Object.assign({}, A, { v: A.v * 1.15, r: (A.r || 8) * 1.3 });
  switch (A.k) {
    case 'spread': o.n = A.n + 2; o.sp = A.sp * 1.1; break; case 'burst': case 'flame': o.n = A.n + 2; break;
    case 'lob': o.n = (A.n || 1) + 1; o.aoe = (A.aoe || 60) * 1.3; break; case 'cone': o.arc = A.arc * 1.3; break;
    case 'chain': o.jumps = (A.jumps || 2) + 2; break; case 'homing': o.n = (A.n || 1) + 2; o.sp = (A.sp || 0.4) + 0.3; break;
    case 'ricochet': o.n = (A.n || 1) + 1; o.sp = A.sp || 0.25; o.bounce = (A.bounce || 2) + 1; break; case 'split': o.sub = (A.sub || 3) + 2; break;
    case 'wave': o.r = (A.r || 20) * 1.5; break; case 'mine': o.aoe = (A.aoe || 60) * 1.3; break;
  }
  return o;
}
function fireAtk(e, ang, dist, seed, echo) {
  const odA = e.odT > 0 && !echo, A = odA ? odAtk(e.def.atk) : e.def.atk, R = shotRng(seed), col = palOf(e.def, e.skin).c2, c1 = palOf(e.def, e.skin).c1;
  const SG = sigOf(e.def), M = SG.m || {}, emp = M.third && seed % 3 === 0;
  if (!echo) e.atkT = G.t;
  const rng = atkRange(e), dm = e.dmgMul * (e.cloakBonus || 1) * (echo || 1) * (emp ? 1.5 : 1); e.cloakBonus = 0;
  const fx = emp && SG.h ? Object.assign({ shock: 0.6 }, SG.h) : emp ? { shock: 0.6 } : SG.h;
  const base = { owner: e, team: e.team, col, c1, ch: A.ch * (echo ? 0.5 : 1), fx, sg: M, vs: SG.v, emp };
  const mx = e.x + Math.cos(ang) * 30, my = e.y - 24 + Math.sin(ang) * 30;
  const vol = (e.local ? 1 : 0.35 * soundFalloff(e)) * (echo ? 0.5 : 1);
  // each pilot's gun has its own pitch and a tonal 'voice' layer, so you can tell who's shooting by ear
  const vox = 0.82 + ((e.def.idx * 37) % 9) * 0.045, sx = e.x;
  AU.play(A.k === 'pierce' ? 'bolt' : A.k === 'ricochet' || A.k === 'split' ? 'bolt' : A.k, (0.9 + R() * 0.2) * vox * (emp ? 0.8 : echo ? 1.25 : 1), vol);
  if (!echo && vol > 0.15) { if (!e.local) soundFalloff(e); else AU._px = sx; AU.play('voice', e.def.idx, vol * (emp ? 1.4 : 1)); }
  if (emp && e.local) AU.play('emp');
  flash(mx, my, col, 34 * (emp ? 1.8 : 1), 0.1); addP({ k: 'mflash', x: mx, y: my, a: ang, life: 0.08, c: col, s: (18 + (A.r || 8)) * (emp ? 1.6 : 1) });
  muzzleFx(A.k, mx, my, ang, col, emp, elemOf(e.def)); kitMuzzle(e, mx, my, ang);
  if (odA) { ring(mx, my, OD_COL, 34, 0.18, 3); addP({ k: 'mflash', x: mx, y: my, a: ang, life: 0.1, c: OD_COL, s: 26 + (A.r || 8) }); }
  if (emp) { ring(e.x, e.y - 24, col, 70, 0.3, 5); if (e.local) G.shake = Math.max(G.shake, 4); }
  if (M.echo && !echo) e.q.push({ at: G.t + 0.24, fn: () => fireAtk(e, ang, dist, seed + 7, M.echo) });
  if (e.aug && e.aug.twin && !echo && seed % (e.aug.twin > 1 ? 2 : 3) === 1) e.q.push({ at: G.t + 0.14, fn: () => { if (e.alive) fireAtk(e, ang + 0.05, dist, seed + 11, e.fus && e.fus.mirror ? 1 : 0.5); } });
  const v = A.v * (emp ? 1.25 : 1), r0 = A.r * (emp ? 1.5 : 1);
  const straight = (a, extra) => {
    let life = rng / v; if (M.accel) life = (Math.sqrt(1 + 2 * M.accel * rng / v) - 1) / M.accel;
    const p = addProj(Object.assign({}, base, { x: e.x, y: e.y - 24, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: r0, dmg: A.dmg * dm, life, kind: 'shot' }, extra || {}));
    p.life0 = p.life; p.v0 = Math.hypot(p.vx, p.vy); p.r0 = p.r; p.ph = R() * TAU; p.cv = (M.curve || 0) * (R() < 0.5 ? -1 : 1);
    if (M.kb) p.kb = M.kb; if (M.pierce) p.pierce = 1; if (emp) p.trail = 1; if (odA) { p.trail = 1; p.od = 1; if (A.k === 'bolt') p.pierce = 1; }
    return p;
  };
  switch (A.k) {
    case 'spread': for (let i = 0; i < A.n; i++) { const o = i / (A.n - 1) - 0.5, a = ang + o * A.sp + (R() - 0.5) * 0.04; const p = straight(a, { life: rng / v * (0.92 + R() * 0.1) }); if (M.conv) { p.cv = -o * A.sp * M.conv / p.life; p.life *= 1.05; } } break;
    case 'bolt': straight(ang, { kind: 'bolt', trail: 1 }); break;
    case 'burst': case 'flame':
      for (let i = 0; i < A.n; i++) e.q.push({ at: G.t + i * A.gap, fn: () => {
        const a = e.aimHold != null ? e.aimHold : ang; const j = (R() - 0.5) * (A.k === 'flame' ? 0.35 : 0.06);
        straight(a + j, A.k === 'flame' ? { kind: 'flame', pierce: 1, vx: Math.cos(a + j) * v * (0.85 + R() * 0.3), vy: Math.sin(a + j) * v * (0.85 + R() * 0.3) } : { kind: 'bolt' });
        if (A.k === 'burst' && i > 0) AU.play('burst', 1 + i * 0.05, vol);
      } });
      e.aimHold = ang; break;
    case 'lob': {
      const d = clamp(dist || rng, T * 1.2, rng);
      for (let i = 0; i < A.n; i++) {
        const off = A.n > 1 ? (i - (A.n - 1) / 2) * 0.22 : 0, dd = d * (A.n > 1 ? 0.9 + R() * 0.2 : 1);
        addProj(Object.assign({}, base, { kind: 'lob', sx: e.x, sy: e.y - 24, tx: e.x + Math.cos(ang + off) * dd, ty: e.y + Math.sin(ang + off) * dd, dur: 0.55 + dd / 1800, r: r0, dmg: A.dmg * dm, aoe: A.aoe * (emp ? 1.3 : 1), x: e.x, y: e.y }));
      }
      break;
    }
    case 'beam': {
      beam(e, ang, rng, A.dmg * dm, A.w, col, { ch: A.ch, fx });
      if (M.prism) for (const s of [-1, 1]) beam(e, ang + s * 0.2, rng * 0.75, A.dmg * dm * 0.45, A.w * 0.6, c1, { ch: A.ch * 0.3, fx, life: 0.18 });
      if (odA) for (const s of [-1, 1]) beam(e, ang + s * 0.12, rng * 0.9, A.dmg * dm * 0.5, A.w * 0.7, OD_COL, { ch: A.ch * 0.3, fx, life: 0.2 });
      break;
    }
    case 'boom': { const p = straight(ang, { kind: 'boom', pierce: 1, out: rng, v, home: e, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 4, spin: 0 }); if (M.curve) p.cv = M.curve * 1.6 * (R() < 0.5 ? -1 : 1);
      if (odA) { p.cv = 0.9; const q = straight(ang, { kind: 'boom', pierce: 1, out: rng, v, home: e, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 4, spin: 0, dmg: A.dmg * dm * 0.7 }); q.cv = -0.9; } break; }
    case 'pierce': straight(ang, { kind: 'lance', pierce: 1, trail: 1 }); if (odA) for (const s2 of [-0.13, 0.13]) straight(ang + s2, { kind: 'lance', pierce: 1, trail: 1, dmg: A.dmg * dm * 0.5, ch: A.ch * 0.3 }); break;
    case 'cone': cone(e, ang, rng * (emp ? 1.15 : 1) * (odA ? 1.3 : 1), A.arc, A.dmg * dm, col, { ch: A.ch, kb: M.kb || 120, fx, emp }); break;
    case 'chain': straight(ang, { kind: 'chain', jumps: A.jumps, trail: 1 }); break;
    case 'homing': for (let i = 0; i < A.n; i++) { const a = ang + (i / Math.max(1, A.n - 1) - 0.5) * A.sp; const p = straight(a, { kind: 'homing', homing: 1, trail: 1 }); p.life *= 1.25; p.life0 = p.life; } break;
    case 'ricochet': for (let i = 0; i < A.n; i++) { const a = ang + (A.n > 1 ? (i / (A.n - 1) - 0.5) * A.sp : 0); straight(a, { kind: 'bolt', bounce: A.bounce || 2, trail: 1 }); } break;
    case 'split': straight(ang, { kind: 'split', split: M.sub || A.sub, subDmg: A.subDmg * dm * (M.sub ? 0.7 : 1), trail: 1 }); break;
    case 'wave': straight(ang, { kind: 'wave', pierce: 1, r: r0 }); break;
    case 'mine': {
      const d = clamp(dist || rng * 0.7, T, rng);
      addProj(Object.assign({}, base, { kind: 'lob', mine: 1, sx: e.x, sy: e.y - 24, tx: e.x + Math.cos(ang) * d, ty: e.y + Math.sin(ang) * d, dur: 0.45, r: A.r, dmg: A.dmg * dm, aoe: A.aoe, x: e.x, y: e.y }));
      if (odA) addProj(Object.assign({}, base, { kind: 'lob', mine: 1, sx: e.x, sy: e.y - 24, tx: e.x + Math.cos(ang + 0.35) * d * 0.8, ty: e.y + Math.sin(ang + 0.35) * d * 0.8, dur: 0.5, r: A.r, dmg: A.dmg * dm, aoe: A.aoe, x: e.x, y: e.y })); break;
    }
  }
}
function soundFalloff(e) { if (!G.me) return 1; const d = Math.hypot(G.me.x - e.x, G.me.y - e.y); AU._px = e.x; AU._pd = d; return clamp(1.3 - d / 900, 0, 1); }

function targetsOf(team) { return G.ents.filter(o => o.alive && o.team !== team && !o.ghost); }
function beam(e, ang, len, dmg, w, col, o = {}) {
  let L = len; const sx = e.x, sy = e.y - 24;
  for (let d = 0; d < len; d += 12) { if (!o.through && blockAt(sx + Math.cos(ang) * d, sy + Math.sin(ang) * d + 24)) { L = d; break; } }
  const ex = sx + Math.cos(ang) * L, ey = sy + Math.sin(ang) * L;
  addP({ k: 'beam', x: sx, y: sy, x2: ex, y2: ey, life: o.life || 0.22, c: col, w });
  for (const t of targetsOf(e.team)) {
    const px = t.x - sx, py = (t.y - 24) - sy, along = px * Math.cos(ang) + py * Math.sin(ang);
    if (along < 0 || along > L + t.r) continue;
    const perp = Math.abs(-px * Math.sin(ang) + py * Math.cos(ang));
    if (perp < w + t.r) { hurt(t, dmg, e, { ch: o.ch, fx: o.fx, stun: o.stun, kb: o.kb ? { x: Math.cos(ang) * o.kb, y: Math.sin(ang) * o.kb } : null }); burst(t.x, t.y - 24, col, 8, 260, 0.35); }
  }
  burst(ex, ey, col, 10, 240, 0.3);
  { const el = elemOf(e.def); for (let i = 1; i <= 3; i++) elemHit(sx + (ex - sx) * i / 3, sy + (ey - sy) * i / 3, el, col, 0.45); }
}
function cone(e, ang, rng, arc, dmg, col, o = {}) {
  addP({ k: 'arc', x: e.x, y: e.y - 20, a: ang, arc, r: rng, life: o.emp ? 0.32 : 0.22, c: col }); if (typeof R3 !== 'undefined' && R3.swing3) R3.swing3(e.x, e.y, ang, rng, arc, col, o.emp);
  { const el = elemOf(e.def); for (let i = 0; i < 3; i++) { const q = ang + (i - 1) * arc * 0.35; elemHit(e.x + Math.cos(q) * rng * 0.75, e.y - 20 + Math.sin(q) * rng * 0.75, el, col, 0.4); } }
  for (const t of targetsOf(e.team)) {
    const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy); if (d > rng + t.r) continue;
    let da = Math.atan2(dy, dx) - ang; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) < arc / 2 + 0.15 && los(e.x, e.y, t.x, t.y)) { hurt(t, dmg, e, { ch: o.ch, stun: o.stun, fx: o.fx, kb: o.kb ? { x: dx / d * o.kb, y: dy / d * o.kb } : null }); burst(t.x, t.y - 24, col, 10, 300, 0.4); elemHit(t.x, t.y - 24, elemOf(e.def), col, 1.1); }
  }
}
function aoe(x, y, r, dmg, src, team, col, o = {}) {
  for (const t of G.ents) {
    if (!t.alive || t.team === team || t.ghost) continue;
    const d = Math.hypot(t.x - x, t.y - y); if (d > r + t.r * 0.5) continue;
    hurt(t, dmg, src, Object.assign({}, o, { kb: o.kb ? { x: (t.x - x) / (d || 1) * o.kb, y: (t.y - y) / (d || 1) * o.kb } : null }));
  }
  if (o.crystal) breakCrystal(x, y, r);
  if (!o.noWall) wallBlast(x, y, r, dmg * 0.9);
}
function breakCrystal(x, y, r, bud) {
  const m = G.map; if (!m) return; const B = bud || { w: 2 }, walls = !(G.net && !G.host) && G.mode !== 'practice';
  for (let ty = Math.floor((y - r) / T); ty <= Math.floor((y + r) / T); ty++) for (let tx = Math.floor((x - r) / T); tx <= Math.floor((x + r) / T); tx++) {
    if (tx < 0 || ty < 0 || tx >= m.W || ty >= m.H) continue;
    const v = m.t[ty * m.W + tx]; if (v !== 4 && v !== 1) continue;
    if (Math.hypot(tx * T + T / 2 - x, ty * T + T / 2 - y) >= r + T * 0.7) continue;
    if (v === 4) { setTile(tx, ty, 0); burst(tx * T + 32, ty * T + 32, (MG.th && MG.th.crys) || '#9ff6ff', 20, 400, 0.7, 4); AU.play('crack'); }
    else if (walls && B.w > 0 && tx > 0 && ty > 0 && tx < m.W - 1 && ty < m.H - 1) { B.w--; setTile(tx, ty, 0); }
  }
}
// online guests apply the host's list of shattered tiles (walls only ever break on the host)
function applyBroken(list) {
  const m = G.map; if (!m || !Array.isArray(list)) return; const N = m.W * m.H;
  for (const i of list) { const k = i | 0; if (k < 0 || k >= N) continue; const v = m.t[k]; if (v === 1 || v === 4) setTile(k % m.W, (k / m.W) | 0, 0); }
}

function updProjs(dt) {
  for (let i = G.projs.length - 1; i >= 0; i--) {
    const p = G.projs[i]; p.t += dt; let dead = false;
    if (p.kind === 'lob') {
      const f = p.t / p.dur;
      p.x = lerp(p.sx, p.tx, f); p.y = lerp(p.sy + 24, p.ty, f); p.z = Math.sin(f * Math.PI) * (90 + Math.hypot(p.tx - p.sx, p.ty - p.sy) * 0.25) + 24 * (1 - f);
      if (f >= 1) {
        dead = true;
        if (p.mine) G.projs.push({ kind: 'mineArmed', x: p.tx, y: p.ty, owner: p.owner, team: p.team, dmg: p.dmg, aoe: p.aoe, col: p.col, t: 0, life: 9, hit: new Set(), ch: p.ch, fx: p.fx });
        else if (p.onLand) p.onLand(p);
        else { explosion(p.tx, p.ty, p.col, p.aoe * 0.8); AU.play('explode', p.sub ? 0.8 : 0.5, (p.owner.local ? 0.7 : 0.3 * soundFalloff(p.owner)) * (p.sub ? 0.6 : 1)); aoe(p.tx, p.ty, p.aoe, p.dmg, p.owner, p.team, p.col, { ch: p.ch, crystal: p.crystal, kb: p.kb, fx: p.fx }); if (p.sg) sigLand(p, p.tx, p.ty); }
      }
    } else if (p.kind === 'mineArmed') {
      if (p.t > p.life) { dead = true; }
      else if (p.t > 0.5) for (const t of targetsOf(p.team)) if (t.type !== 'd' && dist2(t.x, t.y, p.x, p.y) < (p.aoe * 0.7) ** 2) { dead = true; explosion(p.x, p.y, p.col, p.aoe); AU.play('explode', 0.6, 0.6); aoe(p.x, p.y, p.aoe, p.dmg, p.owner, p.team, p.col, { ch: p.ch, kb: 200, fx: p.fx }); break; }
    } else {
      if (p.homing) {
        let best = null, bd = 380 * 380;
        for (const t of targetsOf(p.team)) { const d = dist2(t.x, t.y - 24, p.x, p.y); if (d < bd && (t.type !== 'b' || visibleTo(t, p.team))) { bd = d; best = t; } }
        if (best) { const a = Math.atan2(best.y - 24 - p.y, best.x - p.x), cur = Math.atan2(p.vy, p.vx), sp = Math.hypot(p.vx, p.vy); let da = Math.atan2(Math.sin(a - cur), Math.cos(a - cur)); const na = cur + clamp(da, -6 * dt, 6 * dt); p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp; }
      }
      if (p.kind === 'boom') {
        p.spin += dt * 20; const trav = p.trav = (p.trav || 0) + Math.hypot(p.vx, p.vy) * dt;
        if (!p.ret && trav >= p.out) { p.ret = 1; p.hit.clear(); }
        if (p.ret) { const o = p.home; if (!o.alive) { dead = true; } else { const a = Math.atan2(o.y - 24 - p.y, o.x - p.x); p.vx = Math.cos(a) * p.v * 1.15; p.vy = Math.sin(a) * p.v * 1.15; if (dist2(o.x, o.y - 24, p.x, p.y) < 30 * 30) dead = true; } }
      }
      const px0 = p.x, py0 = p.y, lat = p.sg ? sigMove(p, dt) : null;
      const nx = p.x + p.vx * dt + (lat ? lat[0] : 0), ny = p.y + p.vy * dt + (lat ? lat[1] : 0);
      if (blockAt(nx, ny + 24) && p.kind !== 'boom') {
        if (p.bounce > 0) {
          p.bounce--; const bx = blockAt(nx, p.y + 24), by = blockAt(p.x, ny + 24);
          if (bx) p.vx *= -1; if (by) p.vy *= -1; if (!bx && !by) { p.vx *= -1; p.vy *= -1; }
          p.hit.clear(); burst(p.x, p.y, p.col, 6, 200, 0.25); AU.play('hit', 1.5, 0.2); wallHit(Math.floor(nx / T), Math.floor((ny + 24) / T), p.dmg * 0.6, nx, ny + 24);
          if (p.sg && p.sg.bup) { p.vx *= 1.18; p.vy *= 1.18; p.dmg *= 1.2; p.r *= 1.15; p.life += 0.1; ring(p.x, p.y, p.col, 40, 0.25, 4); }
          if (p.sg && p.sg.bsplit) { const a0 = Math.atan2(p.vy, p.vx); for (const s2 of [-0.55, 0.55]) addProj({ owner: p.owner, team: p.team, col: p.col, c1: p.c1, ch: p.ch * 0.3, x: p.x, y: p.y, vx: Math.cos(a0 + s2) * 1000, vy: Math.sin(a0 + s2) * 1000, r: 8, dmg: p.dmg * 0.35, life: 0.32, kind: 'shot', vs: p.vs, sub: 1, fx: p.fx }); }
        } else {
          dead = true; burst(p.x, p.y, p.col, 6, 200, 0.25); puff(p.x, p.y, p.col, 0.8); if (p.sg) sigLand(p, p.x, p.y + 24); wallHit(Math.floor(nx / T), Math.floor((ny + 24) / T), p.dmg, nx, ny + 24);
          if (R3.chunks) { const th = MG.th || {}, tv = tileAt(nx, ny + 24); R3.chunks(p.x, p.y + PZ, 0.55, tv === 4 ? [th.crys || '#9ff', '#ffffff'] : [th.top || '#ddd', th.side || '#888', th.front || '#aaa'], 4, 1.8, 0.09, tv === 4 ? 1 : 0); } // chips off the wall
          if (p.crystal) breakCrystal(nx, ny + 24, 60);
          if (p.split) splitProj(p);
          if (p.boomAoe) { explosion(p.x, p.y + 24, p.col, p.boomAoe); aoe(p.x, p.y + 24, p.boomAoe, p.dmg, p.owner, p.team, p.col, { ch: p.ch, crystal: p.crystal }); AU.play('explode', 1, 0.6); }
        }
      } else { p.x = nx; p.y = ny; }
      // a shot that flies into a warp gate comes out of its twin, same heading: trick shots across the map
      if (!dead && !p.wp && p.kind !== 'boom' && p.kind !== 'flame' && p.kind !== 'hook' && G.map.warps && G.map.warps.length) { const gy = p.y + 24; for (const w of G.map.warps) if (Math.abs(p.x - w.x) < 22 && Math.abs(gy - w.y) < 22) { const o = G.map.warps[w.o], sp = Math.hypot(p.vx, p.vy) || 1; p.x = o.x + p.vx / sp * 30; p.y = o.y - 24 + p.vy / sp * 30; p.wp = 1; p.tr = null; p.hit.clear(); w.pT = o.pT = G.t; flash(w.x, w.y - 30, '#c04dff', 60, 0.25); flash(o.x, o.y - 30, '#c04dff', 80, 0.3); ring(o.x, o.y, '#c04dff', 60, 0.3, 4); AU.play('warp', 1.5, (p.owner && p.owner.local ? 0.45 : 0.25) * (p.owner ? soundFalloff(p.owner) : 1)); break; } }
      if (p.trail && Math.random() < 0.8) addP({ k: 'trail', x: p.x, y: p.y, life: 0.25, c: p.col, s: p.r * 1.4 });
      if (p.kind === 'flame' && Math.random() < 0.5) addP({ k: 'dot', x: p.x, y: p.y, vx: p.vx * 0.2, vy: p.vy * 0.2, life: 0.3, c: p.c1, s: 18 });
      if (!dead && p.kind !== 'boom') { p.life -= dt; if (p.life <= 0) { dead = true; if (p.sg && p.kind !== 'flame') sigLand(p, p.x, p.y + 24); if (p.split) splitProj(p); if (p.boomAoe) { explosion(p.x, p.y + 24, p.col, p.boomAoe); aoe(p.x, p.y + 24, p.boomAoe, p.dmg, p.owner, p.team, p.col, { ch: p.ch, crystal: p.crystal }); AU.play('explode', 1, 0.6); } } }
      // hits
      if (!dead) for (const t of G.ents) {
        if (!t.alive || t.team === p.team || p.hit.has(t) || t.ghost) continue;
        const rr2 = (p.r + t.r) ** 2;
        if (segD2(t.x, t.y - 24, px0, py0, p.x, p.y) < rr2) {
          p.hit.add(t);
          let dmg = p.dmg; if (p.kind === 'flame' || p.fall) dmg *= 1 - Math.min(0.4, p.t * 0.6);
          const g = p.sg; if (g && p.life0) { const f = Math.min(1, p.t / p.life0); if (g.far) dmg *= 1 + g.far * f; if (g.close) dmg *= 1 + g.close * Math.max(0, 1 - f * 2); }
          if (p.owner && p.owner.local) AU.hk = p.kind; hurt(t, dmg, p.owner, { ch: p.ch, fx: p.fx, kb: p.kb ? { x: p.vx / Math.hypot(p.vx, p.vy) * p.kb, y: p.vy / Math.hypot(p.vx, p.vy) * p.kb } : null, stun: p.stun, slow: p.slow }); AU.hk = null;
          if (g && (g.pop || (g.patch && (p.kind !== 'flame' || !(p.hit.size > 1))))) sigLand(p, p.x, p.y + 24);
          impactFx(p, t); kitImpact(p, t);
          if (p.hook && t.type === 'b' && p.owner) hookPull(p, t);
          if (p.kind === 'chain' && p.jumps > 0) chainZap(p, t);
          if (p.split) splitProj(p, t);
          if (p.boomAoe) { explosion(p.x, p.y + 24, p.col, p.boomAoe); aoe(p.x, p.y + 24, p.boomAoe, p.dmg * 0.6, p.owner, p.team, p.col, { ch: 0, crystal: p.crystal }); AU.play('explode', 1, 0.6); }
          if (!p.pierce) { dead = true; break; }
        }
      }
    }
    if (dead) G.projs.splice(i, 1);
  }
}
// squared distance from a point to the segment a->b: swept hits, so fast shots never skip a target on a slow frame
function segD2(x, y, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let f = l ? ((x - ax) * dx + (y - ay) * dy) / l : 0; f = f < 0 ? 0 : f > 1 ? 1 : f; const ex = ax + dx * f - x, ey = ay + dy * f - y; return ex * ex + ey * ey; }
function splitProj(p, hitT) {
  const a0 = Math.atan2(p.vy, p.vx), n = p.split; p.split = 0;
  for (let i = 0; i < n; i++) { const a = a0 + (n > 1 ? (i / (n - 1) - 0.5) * 1.2 * (n > 3 ? 1.4 : 1) : 0); addProj({ owner: p.owner, team: p.team, col: p.col, c1: p.c1, ch: p.ch * 0.3, x: p.x - Math.cos(a0) * 6, y: p.y - Math.sin(a0) * 6, vx: Math.cos(a) * 900, vy: Math.sin(a) * 900, r: 8, dmg: p.subDmg, life: 0.28, kind: 'shot', hit: new Set(hitT ? [hitT] : []), fx: p.fx, vs: p.vs, sub: 1 }); }
}
function chainZap(p, from) {
  let cur = from; const hit = new Set([from]);
  for (let j = 0; j < p.jumps; j++) {
    let best = null, bd = 240 * 240;
    for (const t of targetsOf(p.team)) { if (hit.has(t)) continue; const d = dist2(t.x, t.y, cur.x, cur.y); if (d < bd) { bd = d; best = t; } }
    if (!best) break; hit.add(best);
    addP({ k: 'zap', x: cur.x, y: cur.y - 24, x2: best.x, y2: best.y - 24, life: 0.25, c: p.col });
    hurt(best, p.dmg * 0.7, p.owner, { ch: p.ch * 0.5, fx: p.fx }); cur = best;
  }
}

// ---------- supers ----------
// COMET GRAPPLE: reel the caught pilot in to just in front of the caster (applied where that pilot is simulated)
function hookPull(p, t) {
  const o = p.owner, dx = o.x - t.x, dy = o.y - t.y, d = Math.hypot(dx, dy) || 1, pull = Math.max(0, d - 70);
  if (t.auth) { t.kbx = dx / d * pull * 2; t.kby = dy / d * pull * 2; if (t.st) { t.st.shield = 0; t.st.stun = Math.max(t.st.stun || 0, p.stun || 0.7); } }
  (G.hooks || (G.hooks = [])).push({ a: o, b: t, t: 0, col: p.col }); burst(t.x, t.y - 30, p.col, 16, 380, 0.45); ring(t.x, t.y, p.col, 90, 0.35, 6);
  AU.play('crack', 0.8, o.local || t.local ? 1 : 0.4); if (o.local || t.local) G.shake = Math.max(G.shake || 0, 6);
}
function supRange(e) { const k = e.def.sup.k; return T * ({ hook: 7.5, leap: 6, blink: 6, orbital: 8.5, blackhole: 7, heal: 6, freeze: 7, storm: 7, missile: 10, laser: 11, wall: 4, turret: 2, decoy: 2, rift: 6.5 }[k] || atkRange(e) / T * 1.1); }
function doSuper(e, ang, dist, seed) {
  if (!e.alive || e.sup < 1 || e.st.stun > 0) return false;
  if (G.ball && G.ball.h === e) dropBall(e, 0.5);
  e.sup = 0; e.revealT = 1.5; e.regenT = 0;
  seed = seed || (Math.random() * 1e9 | 0);
  castSuper(e, ang, dist, seed, e.odT > 0);
  if (G.net) NET.shot(e, ang, dist, seed, 1);
  return true;
}
function castSuper(e, ang, dist, seed, od, echo) {
  if (e.local) hap(od ? [30, 30, 40] : 30);
  const S = e.def.sup, pal = palOf(e.def, e.skin), col = pal.c2, c1 = pal.c1, R = shotRng(seed);
  const m = (od ? 1.6 : 1) * e.dmgMul * (echo ? 0.5 : 1), k = S.k, rngS = supRange(e);
  if (od) odShock(e, ang, dist);
  const d = clamp(dist == null ? rngS : dist, T, rngS), tx = e.x + Math.cos(ang) * d, ty = e.y + Math.sin(ang) * d;
  const base = { owner: e, team: e.team, col, c1, ch: 0 };
  AU.play('super'); AU.sk = k; AU.play('supk', 1, e.local ? 1 : 0.4 * soundFalloff(e)); ring(e.x, e.y - 20, col, 90, 0.4, 5);
  { const sg = G.sigils || (G.sigils = []); if (sg.length > 8) sg.shift(); sg.push({ k, x: e.x, y: e.y, tx, ty, a: ang, c: col, c1, t: 0, life: 1.25 }); }
  if (R3.wave) R3.wave(e.x, e.y, e.local ? 1 : 0.55, e.local ? 0.55 : 0.4, e.local ? 0.8 : 0.6);
  if (e.aug && e.aug.ssh && !echo) { if (e.auth) { e.st.bubble = Math.max(e.st.bubble || 0, Math.round(e.maxHp * 0.3)); e.st.bubbleT = Math.max(e.st.bubbleT || 0, 4); } ring(e.x, e.y - 20, '#7ad8ff', 80, 0.4, 5); if (typeof R3 !== 'undefined' && R3.fx3) R3.fx3('dome', e.x, e.y, { r0: 0.6, r: 1.6, c: '#7ad8ff', life: 0.45 }); }
  if (e.aug && e.aug.hole && !echo) { const hd = Math.min(dist || 200, 520); augHole(e, e.x + Math.cos(ang) * hd, e.y + Math.sin(ang) * hd); }
  if (e.aug && e.aug.echo && !echo && !AUG_NOECHO[k]) e.q.push({ at: G.t + 0.8, fn: () => { if (e.alive) { castSuper(e, ang, dist, seed + 101, false, true); if (e.local || !G.net) addP({ k: 'text', x: e.x, y: e.y - 90, vx: 0, vy: -70, drag: 1.5, life: 1, txt: 'ECHO!', c: '#ff3df2', s: 22 }); } } });
  if (e.local && !echo) { if (typeof DIR !== 'undefined') DIR.onSuper(e); G.shake = Math.max(G.shake, 6); e.supN = (e.supN || 0) + 1; G.supCine = { t: 0, n: supName(e.def), p: e.def.name, c: col, c1, d: e.def, sk: e.skin }; G.zoomP = 0.14; G.hitstop = Math.max(G.hitstop || 0, 0.06); for (let i = 0; i < 2; i++) ring(e.x, e.y - 20, i ? c1 : '#ffffff', 160 + i * 60, 0.45, 8); }
  e.supT = G.t; if (R3.super3) R3.super3(e, col, c1, od, k, tx, ty, ang); R3.flash(e.x, e.y, col, 130, 0.9); elemSuper(e.x, e.y, elemOf(e.def), col);
  const X = sigOf(e.def).x || {}, Q = (dt2, fn) => e.q.push({ at: G.t + dt2, fn });
  Q(0.35, () => warSuper(e, tx, ty));
  switch (k) {
    case 'barrage': {
      const vol = (n, sp, delay) => Q(delay, () => { for (let i = 0; i < n; i++) { const a = ang + (i / (n - 1) - 0.5) * sp; addProj(Object.assign({}, base, { x: e.x, y: e.y - 24, vx: Math.cos(a) * 1300, vy: Math.sin(a) * 1300, r: 11, dmg: 380 * m, life: 7.5 * T / 1300, kind: 'bolt', kb: 160, crystal: 1, trail: 1, vs: sigOf(e.def).v },
        X.split ? { split: 3, subDmg: 140 * m } : X.bounce ? { bounce: 2 } : X.waves ? { sg: { zig: 18, wf: 20 }, ph: i, life0: 1, v0: 1300, r0: 11 } : {})); } if (delay) AU.play('burst', 0.8, e.local ? 0.8 : 0.3); });
      if (X.waves) for (let w = 0; w < 3; w++) vol(od ? 10 : 8, 1.1, w * 0.22); else vol(od ? 16 : 12, X.bounce ? 0.9 : 1.1, 0);
      break;
    }
    case 'dash': {
      e.dash = { vx: Math.cos(ang) * 1400, vy: Math.sin(ang) * 1400, t: (od ? 5.2 : 4.4) * T / 1400 * (X.twice ? 0.65 : 1), dmg: (S.dmg || 1200) * m * (X.twice ? 0.7 : 1), hit: new Set(), fx: X.shock ? { shock: X.shock } : X.burn ? { burn: X.burn } : null, zap: X.shock };
      const dd = e.dash.t;
      if (X.twice) Q(dd + 0.12, () => { if (e.alive) { e.dash = { vx: Math.cos(ang) * 1500, vy: Math.sin(ang) * 1500, t: dd, dmg: (S.dmg || 1200) * m * 0.7, hit: new Set() }; ring(e.x, e.y - 20, col, 80, 0.3, 5); AU.play('super', 1.3, e.local ? 0.6 : 0.2); } });
      if (X.slash) Q(dd + 0.03, () => { if (e.alive) { cone(e, ang, 2.8 * T, 2.4, 900 * m, col, { kb: 260, emp: 1 }); AU.play('cone', 0.8, e.local ? 1 : 0.4); } });
      break;
    }
    case 'leap': e.leap = { sx: e.x, sy: e.y, tx, ty, t: 0, dur: 0.65, dmg: (S.dmg || 1400) * m, r: (od ? 150 : 120) * (X.big || 1), kb: X.kb || 300, x: X }; e.st.spawnProt = 0.65; break;
    case 'heal': lobArea(e, tx, ty, () => { const r = od ? 190 : 150; G.areas.push({ k: 'heal', x: tx, y: ty, r, life: 4, t: 0, team: e.team, owner: e, v: 520 * (1 + 0.1 * (e.lvl - 1)) * (od ? 1.3 : 1), col, slowE: X.slowE, hurtE: X.hurtE ? 260 * m : 0, haste: X.haste });
      if (X.burst) for (const a of G.ents) if (a.alive && a.type === 'b' && a.team === e.team && dist2(a.x, a.y, tx, ty) < r * r) { healBy(e, a, 1100, 0.35); ring(a.x, a.y - 20, '#4dff9a', 60, 0.4, 5); } }); break;
    case 'turret': {
      const mk = (a2, f) => { const dp = mkDeploy('turret', e, e.x + Math.cos(a2) * 70, e.y + Math.sin(a2) * 70, (od ? 3500 : 2600) * e.dmgMul * f, 320 * m * f); dp.mode = X.lob ? 'lob' : X.bounce ? 'bounce' : ''; if (X.lob) dp.dmg *= 1.6; G.ents.push(dp); };
      if (X.twin) { mk(ang - 0.7, 0.62); mk(ang + 0.7, 0.62); } else mk(ang, 1);
      break;
    }
    case 'laser': {
      const L = (a2, dmg, w) => beam(e, a2, 11.5 * T, dmg, w, col, { through: 1, life: 0.45, kb: 220, fx: X.mark ? { mark: 1 } : null });
      if (X.fan) { L(ang, (S.dmg || 2200) * m * 0.7, od ? 40 : 30); for (const s2 of [-0.22, 0.22]) L(ang + s2, (S.dmg || 2200) * m * 0.5, od ? 26 : 20); }
      else L(ang, (S.dmg || 2200) * m * (X.twice ? 0.7 : 1), od ? 48 : 36);
      if (X.twice) Q(0.42, () => { if (e.alive) { L(ang, (S.dmg || 2200) * m * 0.7, od ? 48 : 36); AU.play('beam', 0.6, e.local ? 1 : 0.4); breakLine(e.x, e.y, ang, 11.5 * T); } });
      G.shake = Math.max(G.shake, e.local ? 14 : 4); AU.play('beam', 0.5, 1); breakLine(e.x, e.y, ang, 11.5 * T); break;
    }
    case 'blackhole': lobArea(e, tx, ty, () => G.areas.push({ k: 'hole', x: tx, y: ty, r: (od ? 200 : 160) * (X.stun ? 1.15 : 1), life: X.long ? 3.4 : 2.2, t: 0, team: e.team, owner: e, v: (S.dmg || 900) * m, col, shards: X.shards, stun: X.stun })); break;
    case 'shield': {
      e.st.shield = od ? 5 : 4; e.st.shieldV = 0.6; const r = X.big ? 210 : 140; aoe(e.x, e.y, r, (X.big ? 650 : 400) * m, e, e.team, col, { kb: X.big ? 560 : 420 }); ring(e.x, e.y, col, r + 20, 0.5, 10);
      if (X.walls) raiseWall(e.x + Math.cos(ang) * 1.6 * T, e.y + Math.sin(ang) * 1.6 * T, ang, od ? 5 : 3, 6);
      break;
    }
    case 'decoy': { const dc = mkBrawler(e.def, { team: e.team, lvl: e.lvl, skin: e.skin, name: e.name, x: e.x + Math.cos(ang) * 50, y: e.y + Math.sin(ang) * 50 }); dc.decoy = 1; dc.maxHp = dc.hp = Math.round(e.maxHp * 0.45); dc.life = od ? 11 : 8; dc.owner = e; dc.bot = mkAI(dc, 0.8); dc.auth = e.auth; dc.ammo = 3; G.ents.push(dc); flash(dc.x, dc.y, col, 80);
      if (X.pulse) { for (let i = 0; i < 3; i++) ring(e.x, e.y - 20, col, 120 + i * 50, 0.4 + i * 0.1, 6); aoe(e.x, e.y, 190, 450 * m, e, e.team, col, { fx: { slow: 0.45, slowT: 2 } }); } break; }
    case 'buff': for (const a of G.ents) if (a.alive && a.type === 'b' && a.team === e.team && dist2(a.x, a.y, e.x, e.y) < (220 * (od ? 1.3 : 1)) ** 2) { a.st.buff = od ? 6.5 : 5; ring(a.x, a.y, col, 60, 0.5, 4); if (X.heal) healBy(e, a, 1200, 0.35); if (X.haste) a.st.haste = Math.max(a.st.haste || 0, 4); } ring(e.x, e.y, col, 220, 0.6, 8); break;
    case 'stun':
      if (X.ring) { cone(e, ang, 4 * T, TAU, 700 * m, col, { stun: od ? 1.4 : 1, kb: 260 }); for (let i = 0; i < 3; i++) ring(e.x, e.y - 20, i ? col : '#ffffff', 4 * T * (0.6 + i * 0.2), 0.35 + i * 0.08, 8); }
      else if (X.line) { beam(e, ang, 10 * T, 700 * m, od ? 30 : 22, col, { life: 0.5, fx: { shock: od ? 1.9 : 1.5 } }); AU.play('beam', 1.4, e.local ? 0.8 : 0.3); }
      else cone(e, ang, 6 * T, 0.9, 800 * m, col, { stun: od ? 1.6 : 1.2, kb: 200 });
      break;
    case 'rift': { // TESSERACT GATE: a linked portal pair, the caster steps through with a blast, allies may follow
      const ox = e.x, oy = e.y; let bx = e.x, by = e.y; for (let f = 1; f > 0.1; f -= 0.08) { const x = e.x + Math.cos(ang) * d * f, y = e.y + Math.sin(ang) * d * f; if (!solidAt(x, y) && !solidAt(x + 18, y) && !solidAt(x - 18, y) && !solidAt(x, y + 18) && !solidAt(x, y - 18)) { bx = x; by = y; break; } }
      if (Math.hypot(bx - ox, by - oy) < T) break;
      flash(ox, oy - 24, col, 90); burst(ox, oy - 24, col, 18, 320, 0.45); e.x = bx; e.y = by; e.riftT = G.t + 1.2; flash(bx, by - 24, '#ffffff', 110);
      aoe(bx, by, od ? 140 : 115, 900 * m, e, e.team, col, { kb: 280 }); ring(bx, by, col, 150, 0.45, 9); ring(bx, by, c1, 110, 0.35, 6);
      G.areas.push({ k: 'rift', x: ox, y: oy, x2: bx, y2: by, r: 46, life: od ? 8 : 6, t: 0, team: e.team, owner: e, col, c1 }); break;
    }
    case 'blink': { const ox = e.x, oy = e.y; let bx = tx, by = ty; let ok = false; for (let f = 1; f > 0.1; f -= 0.1) { bx = e.x + Math.cos(ang) * d * f; by = e.y + Math.sin(ang) * d * f; if (!solidAt(bx, by)) { ok = true; break; } } if (!ok) { bx = e.x; by = e.y; } flash(e.x, e.y - 24, col, 70); burst(e.x, e.y - 24, col, 16, 300, 0.4); e.x = bx; e.y = by; flash(e.x, e.y - 24, '#ffffff', 90); aoe(e.x, e.y, od ? 130 : 100, 1100 * m, e, e.team, col, { kb: 260 }); addP({ k: 'arc', x: e.x, y: e.y - 20, a: ang, arc: TAU, r: 110, life: 0.3, c: col });
      if (X.after) Q(0.25, () => { explosion(ox, oy, col, 90); aoe(ox, oy, 120, 800 * m, e, e.team, col, { kb: 240 }); AU.play('explode', 1.2, e.local ? 0.8 : 0.3); });
      if (X.shards) for (let i = 0; i < 8; i++) { const a = ang + i / 8 * TAU; addProj(Object.assign({}, base, { x: e.x, y: e.y - 24, vx: Math.cos(a) * 1000, vy: Math.sin(a) * 1000, r: 10, dmg: 380 * m, life: 0.45, kind: 'shot', vs: sigOf(e.def).v })); }
      break; }
    case 'hook': { const sp = 1350; addProj(Object.assign({}, base, { x: e.x, y: e.y - 24, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: 20, dmg: 1100 * m, life: rngS / sp, kind: 'hook', hook: od ? 1.4 : 1, stun: od ? 1 : 0.7, crystal: 1 })); AU.play('whoosh', 0.7, e.local ? 0.9 : 0.4 * soundFalloff(e)); break; }
    case 'missile': addProj(Object.assign({}, base, { x: e.x, y: e.y - 24, vx: Math.cos(ang) * 850, vy: Math.sin(ang) * 850, r: 20, dmg: 2400 * m * (X.cluster ? 0.75 : X.home ? 0.85 : 1), life: 10 * T / 850 * (X.home ? 1.3 : 1), kind: 'missile', boomAoe: od ? 170 : 130, crystal: 1, trail: 1, kb: 300 }, X.cluster ? { split: 5, subDmg: 420 * m } : X.home ? { homing: 1 } : {})); break;
    case 'drones': { const n = od ? 7 : 5; for (let i = 0; i < n; i++) { const a = ang + (i / (n - 1) - 0.5) * 1.6; addProj(Object.assign({}, base, { x: e.x, y: e.y - 24, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, r: 11, dmg: 520 * m, life: 2.2, kind: 'drone', homing: 1, trail: 1 }, X.slow ? { fx: { slow: 0.4, slowT: 1.5 } } : X.pierce ? { pierce: 1, dmg: 400 * m } : X.boom ? { boomAoe: 70, dmg: 420 * m } : {})); } break; }
    case 'cloak': e.st.cloak = od ? 5.5 : 4; e.cloakBonus = X.snipe ? 2.2 : 1.5; burst(e.x, e.y - 24, col, 20, 300, 0.5);
      if (X.haste) e.st.haste = Math.max(e.st.haste || 0, 4);
      if (X.frost) { aoe(e.x, e.y, 170, 500 * m, e, e.team, '#9ff6ff', { fx: { slow: 0.55, slowT: 2.5 } }); ring(e.x, e.y, '#9ff6ff', 170, 0.5, 10); burst(e.x, e.y - 20, '#ffffff', 24, 420, 0.6); }
      break;
    case 'wall':
      if (X.double) { raiseWall(tx, ty, ang, od ? 6 : 4, 10); raiseWall(tx + Math.cos(ang) * T * 1.1, ty + Math.sin(ang) * T * 1.1, ang, od ? 6 : 4, 10); }
      else raiseWall(tx, ty, ang, (od ? 7 : 5) + (X.long ? 3 : 0), X.long ? 13 : 10);
      if (X.spike) { const px = -Math.sin(ang), py = Math.cos(ang); for (let i = -2; i <= 2; i++) { const sx = tx + px * i * T * 0.9, sy = ty + py * i * T * 0.9; burst(sx, sy, col, 8, 260, 0.4); aoe(sx, sy, 70, 450 * m, e, e.team, col, { kb: 300, fx: { slow: 0.3 } }); } G.shake = Math.max(G.shake, e.local ? 8 : 2); }
      break;
    case 'freeze': lobArea(e, tx, ty, () => { const r = (od ? 190 : 150) * (X.zap ? 1.25 : 1); G.areas.push({ k: 'freeze', x: tx, y: ty, r, life: 4, t: 0, team: e.team, owner: e, v: 220 * m, col: '#9ff6ff', zap: X.zap }); if (X.stun) { aoe(tx, ty, r, 300 * m, e, e.team, '#9ff6ff', { stun: od ? 1.1 : 0.8 }); burst(tx, ty, '#ffffff', 26, 420, 0.6); } }); break;
    case 'nova': {
      const r = od ? 230 : 180, blast = (rr, dm2) => { explosion(e.x, e.y - 10, col, rr * 0.7); ring(e.x, e.y, col, rr, 0.5, 14); aoe(e.x, e.y, rr, dm2, e, e.team, col, { kb: X.stun ? 520 : 380, burn: 1, crystal: 1, stun: X.stun ? 0.9 : 0, fx: X.burn ? { burn: X.burn } : null }); G.shake = Math.max(G.shake, e.local ? 12 : 4); AU.play('explode', 1.2, 1); };
      blast(r, (S.dmg || 1500) * m * (X.twice ? 0.65 : 1));
      if (X.twice) Q(0.38, () => { if (e.alive) blast(r * 1.2, (S.dmg || 1500) * m * 0.65); });
      if (X.patch) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; G.areas.push({ k: 'patch', x: e.x + Math.cos(a) * r * 0.6, y: e.y + Math.sin(a) * r * 0.6, r: 64, life: 3.5, t: 0, team: e.team, owner: e, v: 260 * m, col: '#ff7a2a' }); }
      break;
    }
    case 'orbital': {
      const strike = (x, y, r, dl, f) => G.areas.push({ k: 'orbital', x, y, r, life: 1.2 + dl, t: 0, team: e.team, owner: e, v: 2600 * m * f, col, patch: X.patch });
      if (X.tri) for (let i = -1; i <= 1; i++) strike(tx + Math.cos(ang) * i * 110, ty + Math.sin(ang) * i * 110, od ? 130 : 105, (i + 1) * 0.2, 0.55);
      else if (X.ring) { strike(tx, ty, od ? 120 : 95, 0, 0.5); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.785; strike(tx + Math.cos(a) * 150, ty + Math.sin(a) * 150, od ? 100 : 80, 0.15 + i * 0.12, 0.4); } }
      else strike(tx, ty, od ? 190 : 150, 0, 1);
      break;
    }
    case 'storm': lobArea(e, tx, ty, () => G.areas.push({ k: 'storm', x: tx, y: ty, r: (od ? 200 : 160) + (X.big ? 50 : 0), life: X.big ? 6.5 : 5, t: 0, team: e.team, owner: e, v: 460 * m, col, slowE: X.slow })); break;
    case 'rewind': { const h = e.hist[0]; if (h) { flash(e.x, e.y - 24, col, 90); burst(e.x, e.y - 24, col, 20, 300, 0.5); e.x = h.x; e.y = h.y; e.hp = Math.max(e.hp, h.hp); } flash(e.x, e.y - 24, '#ffffff', 120); aoe(e.x, e.y, od ? 170 : 130, 900 * m, e, e.team, col, { kb: 300 }); ring(e.x, e.y, col, 150, 0.6, 10);
      if (X.reload) { e.ammo = e.maxAmmo; for (let i = 0; i < 3; i++) ring(e.x, e.y - 30, '#ffd23a', 40 + i * 20, 0.4, 4); }
      if (X.bubble) { e.st.bubble = (od ? 1600 : 1200); e.st.bubbleT = 4; }
      break; }
    case 'bubble': { const R2 = X.big ? 320 : 240; for (const a of G.ents) if (a.alive && a.type === 'b' && a.team === e.team && dist2(a.x, a.y, e.x, e.y) < R2 * R2) { a.st.bubble = (od ? 2000 : 1500) * (1 + 0.1 * (e.lvl - 1)) * (X.big ? 1.2 : 1); a.st.bubbleT = 5; if (X.heal && a.auth) heal(a, 900); } ring(e.x, e.y, col, R2, 0.6, 10);
      if (X.push) { aoe(e.x, e.y, 200, 500 * m, e, e.team, col, { kb: 460 }); ring(e.x, e.y, '#ffffff', 200, 0.4, 8); G.shake = Math.max(G.shake, e.local ? 8 : 2); }
      break; }
  }
}
function lobArea(e, tx, ty, fn) {
  const pal = palOf(e.def, e.skin);
  addProj({ kind: 'lob', owner: e, team: e.team, col: pal.c2, c1: pal.c1, sx: e.x, sy: e.y - 24, tx, ty, dur: 0.6, r: 18, dmg: 0, aoe: 0, x: e.x, y: e.y, onLand: () => { fn(); flash(tx, ty, pal.c2, 120, 0.3); ring(tx, ty, pal.c2, 120, 0.4, 6); AU.play('explode', 0.6, 0.5); } });
}
function breakLine(x, y, ang, len) { const B = { w: 4 }; for (let d = 0; d < len; d += 30) breakCrystal(x + Math.cos(ang) * d, y + Math.sin(ang) * d, 30, B); }
function raiseWall(x, y, ang, n, life) {
  const px = -Math.sin(ang), py = Math.cos(ang);
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * T * 0.9, wx = Math.floor((x + px * off) / T), wy = Math.floor((y + py * off) / T);
    const m = G.map; if (wx < 0 || wy < 0 || wx >= m.W || wy >= m.H) continue;
    const cur = m.t[wy * m.W + wx]; if (cur !== 0 && cur !== 2) continue;
    if (G.ents.some(e => e.alive && Math.floor(e.x / T) === wx && Math.floor(e.y / T) === wy)) continue;
    G.twalls.push({ x: wx, y: wy, prev: cur, life }); setTile(wx, wy, 5); burst(wx * T + 32, wy * T + 32, '#7dffef', 10, 200, 0.5);
  }
}
function mkDeploy(k, owner, x, y, hp, dmg) {
  return { type: 'd', k, id: 'd' + G.uid++, owner, team: owner.team, x, y, r: 22, hp, maxHp: hp, dmg, life: 14, fireT: 0.5, alive: true, auth: owner.auth, st: {}, aim: 0, col: palOf(owner.def, owner.skin).c2, def: owner.def, skin: owner.skin, name: owner.name + "'s Pylon" };
}

// ---------- tech (gadget) ----------
function doTech(e, ang) {
  if (!e.alive || !e.tech || e.techN <= 0 || e.techCD > 0 || e.st.stun > 0) return false;
  e.techN--; e.techCD = 6; const col = palOf(e.def, e.skin).c2;
  AU.play('tech'); ring(e.x, e.y - 20, col, 70, 0.35, 4);
  if (G.net) NET.shot(e, ang, 0, 0, 2);
  applyTech(e, ang);
  return true;
}
function applyTech(e, ang) {
  const col = palOf(e.def, e.skin).c2;
  switch (e.tech) {
    case 'heal': heal(e, e.maxHp * 0.3); burst(e.x, e.y - 30, '#4dff9a', 20, 200, 0.6); break;
    case 'blink': { let bx = e.x, by = e.y; for (let f = 1; f > 0.1; f -= 0.1) { const x = e.x + Math.cos(ang) * 3 * T * f, y = e.y + Math.sin(ang) * 3 * T * f; if (!solidAt(x, y)) { bx = x; by = y; break; } } flash(e.x, e.y - 24, col, 60); e.x = bx; e.y = by; flash(bx, by - 24, col, 60); break; }
    case 'shield': e.st.shield = 2; e.st.shieldV = 0.7; break;
    case 'pulse': aoe(e.x, e.y, 150, 300 * e.dmgMul, e, e.team, col, { kb: 520 }); ring(e.x, e.y, col, 160, 0.4, 10); break;
    case 'haste': e.st.haste = 3; break;
    case 'reload': e.ammo = e.maxAmmo; break;
    case 'mine': G.projs.push({ kind: 'mineArmed', x: e.x, y: e.y, owner: e, team: e.team, dmg: 1300 * e.dmgMul, aoe: 90, col, t: 0, life: 10, hit: new Set(), ch: 0.1 }); break;
    case 'emp': for (const t of targetsOf(e.team)) if (t.type === 'b' && dist2(t.x, t.y, e.x, e.y) < 220 * 220) { t.st.slow = 2; t.st.slowV = 0.5; zapFx(e, t, col); } ring(e.x, e.y, col, 220, 0.5, 6); break;
    case 'barrier': raiseWall(e.x + Math.cos(ang) * 90, e.y + Math.sin(ang) * 90, ang, 3, 6); break;
    case 'surge': e.sup = Math.min(1, e.sup + 0.35); break;
  }
}
function zapFx(a, b, col) { addP({ k: 'zap', x: a.x, y: a.y - 24, x2: b.x, y2: b.y - 24, life: 0.25, c: col }); }
// an Overdrive Super lands with a magenta aftershock where it was aimed (or around you for self-cast Supers)
function odShock(e, ang, dist) {
  const self = ['shield', 'cloak', 'buff', 'bubble', 'heal', 'rewind', 'blink', 'dash', 'leap', 'decoy', 'nova'].includes(e.def.sup.k), d = self ? 0 : clamp(dist || supRange(e) * 0.6, T, supRange(e)), x = e.x + Math.cos(ang) * d, y = e.y + Math.sin(ang) * d;
  if (e.local) { (G.pops = G.pops || []).push({ txt: 'OVERDRIVE SUPER!', c: OD_COL, t: 0, life: 1.1, size: 26, small: 1 }); G.shake = Math.max(G.shake, 9); }
  e.q.push({ at: G.t + (self ? 0.25 : 0.55), fn: () => { if (G.over) return; ring(x, y, OD_COL, 210, 0.55, 12); ring(x, y, '#ffffff', 140, 0.4, 6); flash(x, y - 20, OD_COL, 170, 0.35); if (R3.wave) R3.wave(x, y, 0.55, 0.35, 0.6);
    aoe(x, y, 165, 650 * e.dmgMul, e, e.team, OD_COL, { kb: 320, noCrit: true }); if (R3.scar) R3.scar(x, y, 60, 'blast', OD_COL); AU.play('explode', 1.3, e.local ? 0.8 : 0.4); } });
}
function doOD(e) {
  if (!e.alive || !e.hasOD || e.od < 1 || e.odT > 0) return false;
  e.od = 0; e.odT = 5.5; AU.play('od'); ring(e.x, e.y, '#ffffff', 200, 0.6, 12); flash(e.x, e.y - 30, palOf(e.def, e.skin).c2, 160, 0.5);
  if (e.local) G.shake = 10;
  if (G.net) NET.shot(e, 0, 0, 0, 3);
  return true;
}

// ---------- areas ----------
function updAreas(dt) {
  for (let i = G.areas.length - 1; i >= 0; i--) {
    const a = G.areas[i]; a.t += dt; a.tick = (a.tick || 0) - dt; const tk = a.tick <= 0; if (tk) a.tick = 0.25;
    if (a.k === 'heal' && tk) { for (const e of G.ents) if (e.alive && e.type === 'b' && e.team === a.team && dist2(e.x, e.y, a.x, a.y) < a.r * a.r) { healBy(a.owner, e, a.v * 0.25, 0.35); if (a.haste) e.st.haste = Math.max(e.st.haste || 0, 0.6); }
      if (a.slowE || a.hurtE) aoe(a.x, a.y, a.r, a.hurtE * 0.25, a.owner, a.team, a.col, { fx: a.slowE ? { slow: 0.35, slowT: 0.5 } : null }); }
    if (a.k === 'patch') { if (tk) aoe(a.x, a.y, a.r, a.v * 0.25, a.owner, a.team, a.col, { noCrit: 1 }); if (Math.random() < 0.35) addP({ k: 'dot', x: a.x + rnd(-a.r, a.r) * 0.7, y: a.y + rnd(-a.r, a.r) * 0.7, vx: 0, vy: -90, life: 0.45, c: Math.random() < 0.5 ? '#ffd23a' : '#ff5a2a', s: 12 }); }
    if (a.k === 'cloud') { for (const e of targetsOf(a.team)) if (e.type === 'b' && dist2(e.x, e.y, a.x, a.y) < a.r * a.r) { e.st.slow = Math.max(e.st.slow || 0, 0.3); e.st.slowV = 0.4; } if (Math.random() < 0.3) addP({ k: 'cloud', x: a.x + rnd(-a.r, a.r) * 0.6, y: a.y + rnd(-a.r, a.r) * 0.6, life: 0.9, c: a.col, s: 26 }); }
    if (a.k === 'zapline') { for (const e of targetsOf(a.team)) if (e.type === 'b' && !a.hit.has(e) && dist2(e.x, e.y, a.x, a.y) < (a.r + e.r) ** 2) { a.hit.add(e); hurt(e, a.v * 3, a.owner, { stun: 0.45 }); addP({ k: 'zap', x: a.x, y: a.y - 70, x2: e.x, y2: e.y - 24, life: 0.2, c: a.col }); } if (Math.random() < 0.08) addP({ k: 'zap', x: a.x - 24, y: a.y - 20, x2: a.x + 24, y2: a.y, life: 0.12, c: a.col }); }
    if (a.k === 'storm' && tk) { aoe(a.x, a.y, a.r, a.v * 0.25, a.owner, a.team, a.col, { fx: a.slowE ? { slow: 0.35, slowT: 0.5 } : null }); for (let j = 0; j < 2; j++) { const an = Math.random() * TAU, rr2 = Math.random() * a.r; addP({ k: 'zap', x: a.x + Math.cos(an) * rr2, y: a.y + Math.sin(an) * rr2 - 160, x2: a.x + Math.cos(an) * rr2, y2: a.y + Math.sin(an) * rr2, life: 0.15, c: a.col }); } }
    if (a.k === 'freeze') { for (const e of targetsOf(a.team)) if (e.type === 'b' && dist2(e.x, e.y, a.x, a.y) < a.r * a.r) { e.st.slow = Math.max(e.st.slow || 0, 0.3); e.st.slowV = 0.5; } if (tk) aoe(a.x, a.y, a.r, a.v * 0.25, a.owner, a.team, a.col); if (a.zap && tk && Math.random() < 0.7) { const vs = targetsOf(a.team).filter(e => e.type === 'b' && dist2(e.x, e.y, a.x, a.y) < a.r * a.r); if (vs.length) { const v = vs[(Math.random() * vs.length) | 0]; addP({ k: 'zap', x: a.x, y: a.y - 40, x2: v.x, y2: v.y - 24, life: 0.2, c: '#ffffff' }); hurt(v, a.v * 0.6, a.owner, { noCrit: 1 }); } } }
    if (a.k === 'rift') { // allies (each machine moves the pilots it controls) warp from one mouth to the other
      for (const e of G.ents) { if (e.type !== 'b' || !e.alive || !e.auth || e.team !== a.team || e.decoy || e.leap || (e.riftT || 0) > G.t) continue;
        for (const [sx, sy, dx, dy] of [[a.x, a.y, a.x2, a.y2], [a.x2, a.y2, a.x, a.y]]) if (dist2(e.x, e.y, sx, sy) < a.r * a.r) {
          flash(e.x, e.y - 24, a.col, 70); burst(e.x, e.y - 24, a.col, 12, 260, 0.35); e.x = dx; e.y = dy; e.riftT = G.t + 1.2; flash(dx, dy - 24, '#ffffff', 80); ring(dx, dy, a.col, 90, 0.35, 6);
          AU.play('whoosh', 1.3, e.local ? 0.9 : 0.35 * soundFalloff(e)); if (e.local) { G.shake = Math.max(G.shake || 0, 4); if (typeof CAM !== 'undefined') { CAM.x = dx; CAM.y = dy - 30; } } break; } }
      if (Math.random() < 0.5) for (const [px, py] of [[a.x, a.y], [a.x2, a.y2]]) { const an = Math.random() * TAU; addP({ k: 'dot', x: px + Math.cos(an) * a.r, y: py + Math.sin(an) * a.r * 0.6, vx: -Math.cos(an) * 60, vy: -Math.sin(an) * 40 - 30, life: 0.5, c: Math.random() < 0.5 ? a.col : a.c1, s: 7 }); }
      if (a.t >= a.life) for (const [px, py] of [[a.x, a.y], [a.x2, a.y2]]) { burst(px, py, a.col, 14, 220, 0.4); ring(px, py, a.col, 70, 0.35, 5); } }
    if (a.k === 'hole') {
      for (const e of targetsOf(a.team)) { if (e.type !== 'b') continue; const d = Math.hypot(a.x - e.x, a.y - e.y); if (d < a.r * 1.5 && d > 10 && e.auth) { e.x += (a.x - e.x) / d * 260 * dt; e.y += (a.y - e.y) / d * 260 * dt; collideEnt(e); } }
      if (tk) aoe(a.x, a.y, a.r, 120, a.owner, a.team, a.col);
      if (Math.random() < 0.6) { const an = Math.random() * TAU; addP({ k: 'dot', x: a.x + Math.cos(an) * a.r * 1.4, y: a.y + Math.sin(an) * a.r * 1.4, vx: -Math.cos(an) * a.r * 2, vy: -Math.sin(an) * a.r * 2, life: 0.5, c: a.col, s: 10 }); }
      if (a.t >= a.life) { explosion(a.x, a.y, a.col, a.r); aoe(a.x, a.y, a.r * 1.1, a.v, a.owner, a.team, a.col, { kb: a.stun ? 120 : 300, stun: a.stun ? 1 : 0 }); AU.play('explode', 1.3, 0.9); G.shake = Math.max(G.shake, 8);
        if (a.shards) for (let j = 0; j < 8; j++) { const an = j / 8 * TAU; addProj({ owner: a.owner, team: a.team, col: a.col, c1: a.col, ch: 0, x: a.x, y: a.y - 24, vx: Math.cos(an) * 700, vy: Math.sin(an) * 700, r: 10, dmg: 320 * (a.owner.dmgMul || 1), life: 1.2, kind: 'homing', homing: 1, trail: 1, vs: sigOf(a.owner.def).v }); }
        if (a.stun) for (let j = 0; j < 3; j++) ring(a.x, a.y, j ? a.col : '#ffffff', a.r * (1 + j * 0.3), 0.4 + j * 0.1, 10); }
    }
    if (a.k === 'orbital' && a.t >= a.life) { if (a.patch) G.areas.push({ k: 'patch', x: a.x, y: a.y, r: a.r * 0.9, life: 3.5, t: 0, team: a.team, owner: a.owner, v: 340 * (a.owner.dmgMul || 1), col: '#ff7a2a' }); explosion(a.x, a.y, a.col, a.r); addP({ k: 'beam', x: a.x, y: a.y - 900, x2: a.x, y2: a.y, life: 0.35, c: a.col, w: 50 }); aoe(a.x, a.y, a.r, a.v, a.owner, a.team, a.col, { kb: 350, crystal: 1 }); AU.play('explode', 1.5, 1); G.shake = Math.max(G.shake, 14); }
    if (a.t >= a.life) G.areas.splice(i, 1);
  }
  for (let i = G.twalls.length - 1; i >= 0; i--) { const w = G.twalls[i]; w.life -= dt; if (w.life <= 0) { setTile(w.x, w.y, w.prev); burst(w.x * T + 32, w.y * T + 32, '#7dffef', 8, 200, 0.4); G.twalls.splice(i, 1); } }
}

// ---------- entity update ----------
function updEnt(e, dt) {
  if (e.type === 'crate') return;
  if (e.type === 'd') { updDeploy(e, dt); return; }
  if (e.type === 'boss') { updBoss(e, dt); return; }
  if (!e.alive) {
    if (e.rsp > 0 && e.auth) { e.rsp -= dt; if (e.rsp <= 0 && !G.over && G.mode !== 'orbit') respawn(e); }
    return;
  }
  const st = e.st;
  for (const k of ['slow', 'stun', 'shield', 'haste', 'cloak', 'buff', 'spawnProt', 'bubbleT', 'mark', 'giant', 'ocT']) if (st[k] > 0) st[k] -= dt;
  if (st.bubbleT <= 0) st.bubble = 0;
  e.revealT -= dt; e.flashT -= dt; e.fire = Math.max(0, e.fire - dt * 5); e.techCD -= dt; e.cd -= dt;
  if (e.odT > 0) { e.odT -= dt; if (Math.random() < 0.5) addP({ k: 'dot', x: e.x + rnd(-20, 20), y: e.y - rnd(0, 60), vx: 0, vy: -120, life: 0.5, c: palOf(e.def, e.skin).c2, s: 10 }); }
  if (e.decoy) { e.life -= dt; if (e.life <= 0) { e.alive = false; flash(e.x, e.y - 24, palOf(e.def, e.skin).c2, 60); return; } }
  // burn
  if (st.burn > 0) { st.burn -= dt; st.burnTk = (st.burnTk || 0) - dt; if (st.burnTk <= 0) { st.burnTk = 0.5; hurt(e, 75, st.burnBy, { noCrit: 1, dot: 1 }); addP({ k: 'dot', x: e.x, y: e.y - 40, vx: 0, vy: -80, life: 0.4, c: '#ff8a2a', s: 14 }); } }
  // queued shots
  if (e.q.length) { for (let i = e.q.length - 1; i >= 0; i--) if (G.t >= e.q[i].at) { const f = e.q[i].fn; e.q.splice(i, 1); f(); } if (!e.q.length) e.aimHold = null; }
  // reload
  if (e.ammo < e.maxAmmo) { e.rl += dt / reloadTime(e); if (e.rl >= 1) { e.rl = 0; e.ammo++; } } else e.rl = 0;
  // regen
  e.regenT += dt; const rgDelay = (e.trait === 'regen' ? 1.5 : 3) - (e.aug && e.aug.regen ? 1 : 0);
  if (e.regenT > rgDelay && G.t - (e.lastAtk || -9) > rgDelay && e.hp < e.maxHp && e.auth && !(e.aug && e.aug.berserk)) heal(e, e.maxHp * 0.13 * dt * (e.regK || 1) * (e.aug && e.aug.regen ? 2 : 1) * (e.trait === 'regen' ? 1.4 : 1) * (e.mods.includes('nano') ? 1.5 : 1));
  // history for rewind
  e.histT = (e.histT || 0) - dt; if (e.histT <= 0) { e.histT = 0.2; e.hist.push({ x: e.x, y: e.y, hp: e.hp }); if (e.hist.length > 15) e.hist.shift(); }
  if (!e.auth) return; // remote entities are moved by net interpolation
  // control
  let mx = 0, my = 0;
  if (e.local) { mx = INP.mx; my = INP.my; }
  if (e.bot && (!e.local || G.auto)) botUpdate(e, dt);
  if (e.bot) { mx = e.bot.mx; my = e.bot.my; }
  if (st.stun > 0) { mx = my = 0; }
  if (e.dash) {
    const D = e.dash; e.x += D.vx * dt; e.y += D.vy * dt; const ox = e.x, oy = e.y; collideEnt(e); D.t -= dt;
    if (Math.abs(ox - e.x) + Math.abs(oy - e.y) > 2) D.t = Math.min(D.t, 0.02);
    if (!D.dodge) for (const t of targetsOf(e.team)) if (!D.hit.has(t) && dist2(t.x, t.y, e.x, e.y) < (t.r + 40) ** 2) { D.hit.add(t); hurt(t, D.dmg, e, { kb: { x: D.vx * 0.3, y: D.vy * 0.3 }, fx: D.fx }); burst(t.x, t.y - 24, palOf(e.def, e.skin).c2, 14, 400, 0.4); }
    if (Math.random() < 0.9) addP({ k: 'trail', x: e.x, y: e.y - 24, life: 0.35, c: palOf(e.def, e.skin).c2, s: 40 });
    if (D.zap) { D.zt = (D.zt || 0) - dt; if (D.zt <= 0) { D.zt = 0.07; G.areas.push({ k: 'zapline', x: e.x, y: e.y, r: 48, life: 1.4, t: 0, team: e.team, owner: e, v: 120 * e.dmgMul, col: '#fffbe0', hit: new Set() }); } }
    breakCrystal(e.x, e.y, 40, D.wb || (D.wb = { w: 4 }));
    if (D.t <= 0) e.dash = null; e.mv = 1; return;
  }
  if (e.leap) {
    const L = e.leap; L.t += dt; const f = Math.min(1, L.t / L.dur);
    e.x = lerp(L.sx, L.tx, f); e.y = lerp(L.sy, L.ty, f); e.z = Math.sin(f * Math.PI) * 160;
    if (L.pad) { e.z = Math.sin(f * Math.PI) * 190; if (f >= 1) { e.z = 0; e.leap = null; collideEnt(e); e.padT = 0.5; puff(e.x, e.y, '#ffffff', 1.4); ring(e.x, e.y, '#bfffe8', 70, 0.35, 4); AU.play('land', 1, e.local ? 1 : 0.5 * soundFalloff(e)); } e.mv = 1; return; }
    if (f >= 1) { e.z = 0; e.leap = null; if (solidAt(e.x, e.y)) { e.x = L.sx; e.y = L.sy; } collideEnt(e); const lc = palOf(e.def, e.skin).c2, X = L.x || {}; explosion(e.x, e.y, lc, L.r * 0.8); aoe(e.x, e.y, L.r, L.dmg, e, e.team, lc, { kb: L.kb || 300, crystal: 1, fx: X.slow ? { slow: 0.5, slowT: 2.5 } : null });
      if (X.slow) { for (let i = 0; i < 3; i++) ring(e.x, e.y, '#7ad8ff', L.r * (1 + i * 0.35), 0.45 + i * 0.1, 8); aoe(e.x, e.y, L.r * 1.7, 0, e, e.team, lc, { fx: { slow: 0.4, slowT: 2 } }); }
      if (X.patch) G.areas.push({ k: 'patch', x: e.x, y: e.y, r: L.r, life: 3.5, t: 0, team: e.team, owner: e, v: 300 * e.dmgMul, col: '#ff7a2a' });
      if (X.rocks) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, wx = Math.floor((e.x + Math.cos(a) * T * 2) / T), wy = Math.floor((e.y + Math.sin(a) * T * 2) / T), m2 = G.map; if (wx < 0 || wy < 0 || wx >= m2.W || wy >= m2.H || G.twalls.some(w => w.x === wx && w.y === wy)) continue; const cur = m2.t[wy * m2.W + wx]; if (cur !== 0 && cur !== 2) continue; if (G.ents.some(o => o.alive && Math.floor(o.x / T) === wx && Math.floor(o.y / T) === wy)) continue; G.twalls.push({ x: wx, y: wy, prev: cur, life: 4 }); setTile(wx, wy, 5); burst(wx * T + 32, wy * T + 32, '#c9a27a', 10, 260, 0.5); } AU.play('explode', 1, 1); G.shake = Math.max(G.shake, e.local ? 14 : 5); }
    e.mv = 1; return;
  }
  e.padT = (e.padT || 0) - dt;
  if (e.padT <= 0 && !e.dash) { const pd = padAt(e); if (pd) { if (e.local) hap(14); e.leap = { sx: e.x, sy: e.y, tx: pd.tx, ty: pd.ty, t: 0, dur: 0.72, pad: 1 }; pd.hitT = G.t; e.vx = e.vy = 0; AU.play('pad', 1, e.local ? 1 : 0.5 * soundFalloff(e)); ring(pd.x, pd.y, '#7dffef', 80, 0.4, 6); burst(pd.x, pd.y, '#bfffe8', 10, 260, 0.4); return; } }
  e.wpT = (e.wpT || 0) - dt;
  if (!e.dash && !e.leap && G.map.warps && G.map.warps.length) { const w = warpAt(e); if (!w) e.wpIn = 0; else if (!e.wpIn && e.wpT <= 0) { const o = G.map.warps[w.o]; e.wpIn = 1; if (!solidAt(o.x, o.y)) { e.x = o.x; e.y = o.y; e.wpT = 1.2; e.hist = []; G.wpN = (G.wpN || 0) + 1; collideEnt(e); if (e.bot) { e.bot.path = []; e.bot.pathT = 0; } if (e.local && typeof CAM !== 'undefined') { hap(16); CAM.x = e.x; CAM.y = e.y; if (typeof R3 !== 'undefined') R3.cvx = R3.cvy = 0; } } } }
  const len = Math.hypot(mx, my); if (len > 1) { mx /= len; my /= len; }
  const sp = spdOf(e), ka = 1 - Math.exp(-dt * (mx || my ? 16 : 24)); // quick to start, quicker to stop
  e.vx += (mx * sp - e.vx) * ka; e.vy += (my * sp - e.vy) * ka;
  if (e.kbx || e.kby) { e.x += e.kbx * dt * 4; e.y += e.kby * dt * 4; e.kbx *= Math.exp(-8 * dt); e.kby *= Math.exp(-8 * dt); if (Math.abs(e.kbx) + Math.abs(e.kby) < 5) e.kbx = e.kby = 0; }
  const ox = e.x, oy = e.y; e.x += e.vx * dt; e.y += e.vy * dt;
  // soft push between brawlers
  for (const o of G.ents) if (o !== e && o.alive && o.type === 'b' && !o.leap) { const d = Math.hypot(o.x - e.x, o.y - e.y); if (d < 36 && d > 0.01) { const p = (36 - d) / 2; e.x -= (o.x - e.x) / d * p * 0.5; e.y -= (o.y - e.y) / d * p * 0.5; } }
  collideEnt(e);
  // slide along walls: drop the part of the velocity a wall ate, so pilots don't run on the spot
  if (dt > 0.0005) { const ax = (e.x - ox) / dt, ay = (e.y - oy) / dt; if (Math.abs(ax) < Math.abs(e.vx) * 0.9) e.vx = ax; if (Math.abs(ay) < Math.abs(e.vy) * 0.9) e.vy = ay; }
  e.mv = Math.min(1, Math.hypot(e.vx, e.vy) / 120);
}
function respawn(e) {
  e.alive = true; e.hp = e.maxHp; e.ammo = e.maxAmmo; e.x = e.spawn.x; e.y = e.spawn.y; e.st = { spawnProt: 2 }; e.dash = e.leap = null; e.z = 0; e.q = []; e.hist = [];
  flash(e.x, e.y - 30, '#7dffef', 120, 0.5); ring(e.x, e.y, '#7dffef', 100, 0.5, 6); spawnBeam(e); kitSpawn(e);
  if (e.aug && e.aug.cap) e.sup = Math.max(e.sup || 0, e.fus && e.fus.dynamo ? 0.7 : 0.4);
}
function updDeploy(e, dt) {
  if (!e.alive) return;
  e.life -= dt; if (e.life <= 0 && e.auth) { kill(e, null); return; }
  e.fireT -= dt;
  let best = null, bd = (7 * T) ** 2;
  for (const t of targetsOf(e.team)) if (t.type === 'b' && visibleTo(t, e.team)) { const d = dist2(t.x, t.y, e.x, e.y); if (d < bd && los(e.x, e.y, t.x, t.y)) { bd = d; best = t; } }
  if (best) { e.aim = Math.atan2(best.y - e.y, best.x - e.x); if (e.fireT <= 0) { e.fireT = e.mode === 'lob' ? 1.1 : 0.55; if (e.mode === 'lob') addProj({ kind: 'lob', owner: e.owner, team: e.team, col: e.col, c1: e.col, ch: 0.04, sx: e.x, sy: e.y - 30, tx: best.x, ty: best.y, dur: 0.6, r: 12, dmg: e.dmg, aoe: 70, x: e.x, y: e.y }); else addProj({ owner: e.owner, team: e.team, col: e.col, c1: e.col, ch: 0.04, x: e.x, y: e.y - 30, vx: Math.cos(e.aim) * 1300, vy: Math.sin(e.aim) * 1300, r: 9, dmg: e.dmg, life: 7 * T / 1300, kind: 'bolt', trail: 1, bounce: e.mode === 'bounce' ? 2 : 0 }); AU.play('burst', 1.3, 0.25 * soundFalloff(e)); } }
}

// ---------- pickups ----------
function dropCells(c) { const n = 1; for (let i = 0; i < n; i++) G.picks.push({ k: 'cell', x: c.x, y: c.y, vx: rnd(-100, 100), vy: rnd(-100, 100), t: 0, id: G.uid++ }); }
function updPicks(dt) {
  for (let i = G.picks.length - 1; i >= 0; i--) {
    const p = G.picks[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-4 * dt); p.vy *= Math.exp(-4 * dt);
    if (solidAt(p.x, p.y)) { p.x -= p.vx * dt * 2; p.y -= p.vy * dt * 2; p.vx = p.vy = 0; }
    if (p.t < 0.4 || (G.net && !G.host)) continue;
    for (const e of G.ents) if (e.alive && e.type === 'b' && !e.decoy && !e.wraith && dist2(e.x, e.y, p.x, p.y) < 48 * 48) {
      if (p.k === 'shard') { augShardGet(e, p); G.picks.splice(i, 1); break; }
      if (p.k === 'core') e.cores++; else if (p.k === 'cell') { e.cells++; e.maxHp = Math.round(e.maxHp * 1.08); heal(e, e.maxHp * 0.1); }
      else if (p.k === 'orb') { const O = ORBS[p.pw]; e.orbs = (e.orbs || 0) + 1;
        if (p.pw === 'heal') heal(e, e.maxHp * 0.45); else if (p.pw === 'sup') e.sup = Math.min(1, e.sup + 0.5); else if (p.pw === 'speed') e.st.haste = Math.max(e.st.haste || 0, 5); else if (p.pw === 'titan') { e.st.giant = 8; heal(e, e.maxHp * 0.4); G.shake = Math.max(G.shake || 0, 10); ring(p.x, p.y, '#ffb43a', 220, 0.6, 12); } else e.st.buff = Math.max(e.st.buff || 0, 5);
        dmgText(e.x, e.y - 96, O.n, O.c); ring(p.x, p.y, O.c, 90, 0.5, 6); burst(p.x, p.y, O.c, 18, 280, 0.5); if (e === G.me) AU.play('reveal', 2); }
      if (e.local || (!G.net && e === G.me)) AU.play('pickup'); burst(p.x, p.y, p.k === 'core' ? '#d06bff' : p.k === 'orb' ? ORBS[p.pw].c : '#4dff9a', 10, 200, 0.4);
      G.picks.splice(i, 1); break;
    }
  }
}

// ===================== RIFT DASH =====================
// every pilot can blink-dash a short hop with a sliver of invulnerability; 4.5s cooldown
const RD_CD = 4.5;
function rdCd(e) { return RD_CD * (e.aug && e.aug.fleet ? 0.75 : 1) * (e.aug && e.aug.dcd ? 0.6 : 1) * (e.setB && e.setB.mob ? 0.75 : 1); }
function rDashReady(e) { return e && e.alive && !e.dash && !e.leap && !(e.st.stun > 0) && (e.rdT || 0) <= G.t && G.cd <= 0 && !G.over; }
function rDash(e, ang) { return; // Rift Dash retired

  if (!rDashReady(e)) return false;
  e.rdT = G.t + rdCd(e); e.dodgeT = G.t + 0.24; if (e.aug && e.aug.slipg) e.slipT = G.t + 1.5;
  if (e.aug) { if (e.aug.dreload && e.auth) e.ammo = Math.min(e.maxAmmo, e.ammo + 1); if (e.aug.dcd) e.st.haste = Math.max(e.st.haste || 0, 1.2);
    if (e.aug.dtrail) { const x0 = e.x, y0 = e.y, x1 = e.x + Math.cos(ang) * 172, y1 = e.y + Math.sin(ang) * 172, wp = augFus(e, 'warp'); addP({ k: 'beam', x: x0, y: y0 - 20, x2: x1, y2: y1 - 20, life: 0.35, c: '#ff7af0', w: 22 }); for (let i = 0; i <= 4; i++) burst(x0 + (x1 - x0) * i / 4, y0 + (y1 - y0) * i / 4 - 16, '#ff7af0', 5, 220, 0.35, 3);
      if (e.auth) for (const t of targetsOf(e.team)) { if (!t.alive) continue; const L = 172, u = clamp(((t.x - x0) * (x1 - x0) + (t.y - y0) * (y1 - y0)) / (L * L), 0, 1), px = x0 + (x1 - x0) * u, py = y0 + (y1 - y0) * u; if (dist2(px, py, t.x, t.y) < ((t.r || 24) + 36) ** 2) hurt(t, 600 * (wp ? 2 : 1) * (e.dmgMul || 1), e, { aug: 1, noCrit: true, stun: wp ? 0.4 : 0 }); } } }
  e.dash = { vx: Math.cos(ang) * 1150, vy: Math.sin(ang) * 1150, t: 0.15, dmg: 0, dodge: 1, hit: new Set() };
  const c = palOf(e.def, e.skin).c2; ring(e.x, e.y - 10, c, 60, 0.3, 4); for (let i = 0; i < 8; i++) addP({ k: 'spark', x: e.x, y: e.y - 20, vx: -Math.cos(ang) * rnd(200, 420) + rnd(-90, 90), vy: -Math.sin(ang) * rnd(200, 420) + rnd(-90, 90), life: 0.3, c, s: 2.5, drag: 2 });
  if (typeof R3 !== 'undefined' && R3.fx3 && (e.local || (G.me && dist2(e.x, e.y, G.me.x, G.me.y) < (10 * T) ** 2))) R3.fx3('tor', e.x, e.y, { r0: 0.4, r: 1.3, c, life: 0.3 });
  AU.play('pad', 1.6, e.local ? 0.5 : 0.2 * soundFalloff(e)); if (e.local) { AU.play('whoosh'); hap(10); G.rdN = (G.rdN || 0) + 1; }
  return true;
}
function rDashMe() { const me = G.me; if (!me) return; const a = Math.hypot(INP.mx, INP.my) > 0.15 ? Math.atan2(INP.my, INP.mx) : (INP.aimAng != null ? INP.aimAng : me.aim || 0); rDash(me, a); }
// bots sidestep incoming shots
function rdTick(dt) { return;

  if (!G.on || G.cd > 0 || G.over) return;
  for (const e of G.ents) { if (!e.bot || !e.auth || !e.alive || e.type !== 'b' || e.dummy || (e.rdT || 0) > G.t) continue;
    e.rdChk = (e.rdChk || 0) - dt; if (e.rdChk > 0) continue; e.rdChk = 0.12;
    const sk = e.bot.sk || 0.5, tg = e.bot.tgt;
    // escape when nearly dead, pounce on a fleeing low-health target
    if (tg && tg.alive && sk > 0.4) { const d = Math.hypot(tg.x - e.x, tg.y - e.y), a = Math.atan2(tg.y - e.y, tg.x - e.x);
      if (e.hp < e.maxHp * 0.28 && d < 230 && Math.random() < sk * 0.5) { const b = a + Math.PI + rnd(-0.5, 0.5); if (!solidAt(e.x + Math.cos(b) * 170, e.y + Math.sin(b) * 170)) { rDash(e, b); continue; } }
      if (tg.hp < tg.maxHp * 0.25 && d > 190 && d < 360 && e.ammo >= 1 && Math.random() < sk * 0.35) { if (!solidAt(e.x + Math.cos(a) * 170, e.y + Math.sin(a) * 170)) { rDash(e, a); continue; } } }
    for (const p of G.projs) { if (p.team === e.team || p.life <= 0 || !p.vx && !p.vy) continue; const dx = e.x - p.x, dy = e.y - p.y, d2 = dx * dx + dy * dy; if (d2 > 170 * 170) continue;
      const sp = Math.hypot(p.vx, p.vy) || 1, dot = (dx * p.vx + dy * p.vy) / sp; if (dot < 20) continue; const perp = Math.abs(dx * p.vy - dy * p.vx) / sp; if (perp > (e.r || 24) + (p.r || 8) + 10) continue;
      if (Math.random() < 0.35 + sk * 0.45) { const side = (dx * p.vy - dy * p.vx) > 0 ? 1 : -1, a = Math.atan2(p.vy, p.vx) + side * Math.PI / 2; const nx = e.x + Math.cos(a) * 170, ny = e.y + Math.sin(a) * 170; rDash(e, solidAt(nx, ny) ? a + Math.PI : a); } else e.rdT = G.t + 0.8; break; }
  }
}
