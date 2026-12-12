// ===================== WAR ZONE =====================
// The arena is a living battlefield: walls that break grow back, Supers tear through cover, heavy pilots shake the
// ground, and every match rolls its own sequence of battlefield events (creation and destruction alike), so no two
// rounds play the same.
//  - Regrowth: a broken wall or crystal re-forms 22-30s later (never on top of anyone), rising out of the ground.
//  - Super impact: every Super cracks the floor and smashes the cover around where it lands.
//  - Titan footfalls: heavy and beast pilots crack the floor and rattle the camera when they run.
//  - Battlefield events: a timetable of events from the map seed and match clock, identical on every client.
const WAR_MODES = { hunt: 1, rush: 1, uplink: 1, skirmish: 1, orbit: 1, ball: 1, duel: 1, swarm: 1 };
const REGROW = [22, 30];

// ---- regrowth ----
function warBroke(i, was) { // called by setTile when cover breaks
  if (!G.on || G.mode === 'practice' || G.mode === 'raid') return; const m = G.map; if (!m) return;
  const x = i % m.W, y = (i / m.W) | 0; if (x <= 0 || y <= 0 || x >= m.W - 1 || y >= m.H - 1) return;
  (G.regrow = G.regrow || []).push({ i, v: was, at: G.t + REGROW[0] + ((i * 7919) % 97) / 97 * (REGROW[1] - REGROW[0]) });
}
function warRegrow() {
  const L = G.regrow; if (!L || !L.length || !G.map) return; const m = G.map;
  for (let k = L.length - 1; k >= 0; k--) { const r = L[k]; if (G.t < r.at) continue;
    if (m.t[r.i] !== 0) { L.splice(k, 1); continue; } // something else claimed the tile
    const x = r.i % m.W, y = (r.i / m.W) | 0, px = x * T + T / 2, py = y * T + T / 2;
    if (G.ents.some(e => e.alive && (e.type === 'b' || e.type === 'boss' || e.type === 'd') && Math.abs(e.x - px) < T * 0.95 && Math.abs(e.y - py) < T * 0.95) || (G.ball && Math.hypot(G.ball.x - px, G.ball.y - py) < T)) { r.at = G.t + 1.5; continue; }
    L.splice(k, 1); setTile(x, y, r.v);
    if (G.broken) { const j = G.broken.lastIndexOf(r.i); if (j >= 0) G.broken.splice(j, 1); }
    const th = MG.th || {}, c = r.v === 4 ? (th.crys || '#9ff6ff') : (th.top || '#a6e872');
    for (let i = 0; i < 8; i++) addP({ k: 'dot', x: px + rnd(-26, 26), y: py + rnd(-20, 20), vx: 0, vy: rnd(-180, -80), life: rnd(0.4, 0.8), c: i % 2 ? c : '#ffffff', s: rnd(4, 7) });
    ring(px, py, c, 60, 0.45, 4); flash(px, py - 20, c, 70, 0.2);
    if (typeof R3 !== 'undefined' && R3.chunks) R3.chunks(px, py, 0.5, [c, '#ffffff'], 6, 2, 0.12, 1);
    if (G.me && Math.hypot(G.me.x - px, G.me.y - py) < 6 * T) AU.play('crack', 1.4, 0.4);
  }
}

// ---- Supers smash cover and scar the floor where they land ----
function warSuper(e, x, y) {
  if (!G.on || G.mode === 'practice') return;
  breakCrystal(x, y, 92, { w: 2 });
  if (typeof R3 !== 'undefined') { if (R3.scar) R3.scar(x, y, 58, 'blast', palOf(e.def, e.skin).c2); if (R3.gblast) R3.gblast(x, y, 150, 0.8); }
  if (G.me && Math.hypot(G.me.x - x, G.me.y - y) < 8 * T) G.shake = Math.max(G.shake || 0, e.local ? 9 : 5);
}

// ---- titan footfalls (visual): heavy bodies crack the floor and thud ----
function warStep(e, P) {
  if (!P || (P.gk !== 'heavy' && P.gk !== 'beast') || (e.mv || 0) < 0.5) return;
  const hv = P.gk === 'heavy';
  if (typeof R3 !== 'undefined' && R3.gn) { e.stepN = (e.stepN || 0) + 1; if (hv && e.stepN % 2 === 0 && R3.scar && R3.q > 0) R3.scar(e.x + rnd(-6, 6), e.y + 6, 16, 'crack', '#000000'); }
  ring(e.x, e.y + 6, '#ffffff', hv ? 34 : 24, 0.25, 2);
  if (G.me && e !== G.me && Math.hypot(G.me.x - e.x, G.me.y - e.y) < 4 * T) G.shake = Math.max(G.shake || 0, hv ? 2.2 : 1.2);
  if (e.local) G.shake = Math.max(G.shake || 0, hv ? 1.6 : 0.8);
}

// ---- battlefield events ----
// [name, colour, blurb, run(R, n)]: R is a seeded rng shared by every client, n the event number.
const WAR_EV = [
  ['ION STORM', '#9ad8ff', 'Lightning strikes the arena. Watch the circles!', warIon],
  ['TECTONIC SHIFT', '#ffb46a', 'New walls erupt from the ground.', warRise],
  ['ORBITAL BARRAGE', '#ff5a8a', 'Strike lanes sweep the arena and level the cover.', warBarrage],
  ['CRYSTAL BLOOM', '#7dffef', 'Crystal cover sprouts across the field.', warBloom],
  ['GRAVITY WELL', '#b46aff', 'The arena\'s core pulls everyone inward.', warWell],
  ['SUPERCHARGE', '#ffd23a', 'Super charge doubled for 15 seconds!', warCharge],
  ['BLOOD MOON', '#ff3d5a', 'Every hit heals the attacker for 15 seconds!', warBlood],
  ['HYPERSPEED', '#30f0ff', 'Everyone moves 30% faster and reloads quicker for 12 seconds!', warFast],
  ['METEOR SHOWER', '#ff8a2a', 'Meteors rain on the arena for 10 seconds.', warMeteor],
  ['RIFT SURGE', '#ff7af0', 'A rift wave fully charges every Super. Chaos!', warSurge],
];
function warEvents(dt) {
  if (!WAR_MODES[G.mode] || G.over || G.cd > 0 || !G.map || !MODES[G.mode]) return;
  const tot = MODES[G.mode].t, el = G.mode === 'orbit' ? G.t - (G.goT || 0) : tot - G.time, first = G.mode === 'skirmish' ? 40 : 28, gap = G.mode === 'skirmish' ? 46 : 36;
  const n = Math.floor((el - first) / gap); if (n < 0 || n <= (G.warN == null ? -1 : G.warN)) return;
  G.warN = n; if (el - (first + n * gap) > 1.5) return; // joined late
  const m = G.map, R = mulberry(m.seed * 613 + n * 977 + 3), order = (m.seed * 7 + n * 5) % WAR_EV.length, ev = WAR_EV[(order + (n > 0 && order === G.warLast ? 1 : 0)) % WAR_EV.length];
  G.warLast = WAR_EV.indexOf(ev); G.warEv = { n: ev[0], c: ev[1], d: ev[2], t: G.t };
  (G.pops = G.pops || []).push({ txt: ev[0], c: ev[1], t: 0, life: 2.2, size: 36, y: 0.3 }, { txt: ev[2], c: '#ffffff', t: 0, life: 2.2, size: 18, y: 0.36, small: 1 }); AU.play('alarm');
  ev[3](R, n);
}
const warFloor = (R, tries, ok) => { const m = G.map; for (let k = 0; k < tries; k++) { const x = 1 + (R() * (m.W - 2) | 0), y = 2 + (R() * (m.H - 4) | 0); if (m.t[y * m.W + x] === 0 && (!ok || ok(x, y))) return [x, y]; } return null; };
const warLater = (s, fn) => { const mid = G.mid; setTimeout(() => { if (G.on && !G.over && G.mid === mid) fn(); }, s * 1000); };
function warStrike(x, y, r, dmg, c, dur) {
  G.tele.push({ x, y, r, t: 0, dur, c, met: 1 });
  warLater(dur, () => {
    addP({ k: 'beam', x, y: y - 900, x2: x, y2: y, life: 0.25, c: '#ffffff', w: 30 }); explosion(x, y, c, r);
    for (const e of G.ents) if (e.alive && e.type === 'b' && Math.hypot(e.x - x, e.y - y) < r + e.r * 0.5) hurt(e, dmg, null, { noCrit: 1, kb: { x: (e.x - x) * 2.5, y: (e.y - y) * 2.5 } });
    breakCrystal(x, y, r * 0.9, { w: 1 }); if (G.me && Math.hypot(G.me.x - x, G.me.y - y) < 6 * T) G.shake = Math.max(G.shake || 0, 9);
    if (typeof R3 !== 'undefined' && R3.scar) R3.scar(x, y, r * 0.5, 'blast', c);
  });
}
function warIon(R) { for (let i = 0; i < 9; i++) { const p = warFloor(R, 40); if (p) warStrike(p[0] * T + T / 2, p[1] * T + T / 2, 84, 900, '#9ad8ff', 1.4 + i * 0.45); } }
function warBarrage(R) {
  const m = G.map, horiz = R() < 0.5, lanes = 2;
  for (let l = 0; l < lanes; l++) { const at = horiz ? (4 + R() * (m.H - 8)) : (3 + R() * (m.W - 6)), len = horiz ? m.W : m.H;
    for (let s = 0; s < len; s += 2) { const x = horiz ? (s + 0.5) * T : at * T, y = horiz ? at * T : (s + 0.5) * T; warStrike(x, y, 72, 700, '#ff5a8a', 1.5 + l * 1.6 + s * 0.06); } }
}
// raise cover on empty floor (both sides, mirrored like the map). Anyone standing there is nudged clear by its owner.
function warRaise(cells, v, label) {
  const m = G.map, seen = new Set();
  for (const [x, y] of cells) for (const [a, b] of [[x, y], [m.W - 1 - x, m.H - 1 - y]]) { const i = b * m.W + a; if (seen.has(i) || a <= 0 || b <= 1 || a >= m.W - 1 || b >= m.H - 2 || m.t[i] !== 0) continue; seen.add(i);
    const px = a * T + T / 2, py = b * T + T / 2; G.tele.push({ x: px, y: py, r: 34, t: 0, dur: 1.2, c: label, met: 1 });
    warLater(1.2, () => { if (m.t[i] !== 0) return;
      for (const e of G.ents) if (e.alive && e.auth && (e.type === 'b' || e.type === 'd') && Math.abs(e.x - px) < T * 0.9 && Math.abs(e.y - py) < T * 0.9) { let best = null; for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const nx = px + ox * T, ny = py + oy * T; if (!solidAt(nx, ny)) { best = [nx, ny]; break; } } if (best) { e.x = best[0]; e.y = best[1]; } }
      setTile(a, b, v); for (let k = 0; k < 6; k++) addP({ k: 'puff', x: px + rnd(-26, 26), y: py + rnd(-10, 20), vx: rnd(-80, 80), vy: rnd(-60, 0), life: rnd(0.5, 0.9), c: label, s: rnd(12, 20), drag: 2.5 });
      ring(px, py, label, 60, 0.35, 4); if (G.me && Math.hypot(G.me.x - px, G.me.y - py) < 5 * T) G.shake = Math.max(G.shake || 0, 5);
      // event walls are temporary: they crumble again later
      warLater(24 + (i % 7), () => { if (m.t[i] === v && !G.ents.some(e => e.alive && Math.abs(e.x - px) < T && Math.abs(e.y - py) < T)) { setTile(a, b, 0); if (G.regrow) G.regrow = G.regrow.filter(r => r.i !== i); } });
    }); }
}
function warRise(R) { const cells = []; for (let k = 0; k < 4; k++) { const p = warFloor(R, 60, (x, y) => y > 4 && y < G.map.H - 5); if (!p) continue; const horiz = R() < 0.5; for (let j = 0; j < 3; j++) cells.push(horiz ? [p[0] + j, p[1]] : [p[0], p[1] + j]); } warRaise(cells, 1, '#ffb46a'); }
function warBloom(R) { const cells = []; for (let k = 0; k < 7; k++) { const p = warFloor(R, 60, (x, y) => y > 3 && y < G.map.H - 4); if (p) cells.push(p); } warRaise(cells, 4, '#7dffef'); }
function warWell() { const m = G.map; G.well = { x: m.W * T / 2, y: m.H * T / 2, until: G.t + 9 }; }
function warCharge() { G.warSup = G.t + 15; }
function warBlood() { G.warBlood = G.t + 15; }
function warFast() { G.warFast = G.t + 12; for (const e of G.ents) if (e.alive && e.type === 'b') burst(e.x, e.y - 20, '#30f0ff', 10, 260, 0.4, 3); }
function warMeteor(R) { for (let i = 0; i < 18; i++) { const p = warFloor(R, 40); if (p) warStrike(p[0] * T + T / 2 + (R() - 0.5) * 30, p[1] * T + T / 2 + (R() - 0.5) * 30, 58 + R() * 30, 650, '#ff8a2a', 1.1 + i * 0.52); } }
function warSurge() {
  const m = G.map, cx = m.W * T / 2, cy = m.H * T / 2; ring(cx, cy, '#ff7af0', 1400, 1.1, 10); G.shake = Math.max(G.shake || 0, 8);
  if (typeof R3 !== 'undefined' && R3.fx3) R3.fx3('dome', cx, cy, { r0: 1, r: 30, c: '#ff7af0', life: 1.1 });
  for (const e of G.ents) if (e.alive && e.type === 'b') { if (e.auth) e.sup = 1; burst(e.x, e.y - 20, '#ff7af0', 16, 320, 0.6, 4); }
  if (G.me && G.me.alive) AU.play('superReady');
}
const warBloodOn = () => G.warBlood && G.t < G.warBlood, warFastOn = () => G.warFast && G.t < G.warFast;
function warTick(dt) {
  warEvents(dt); warRegrow(); wraithTick(dt);
  const W = G.well; if (W && G.t < W.until) {
    for (const e of G.ents) if (e.alive && e.auth && e.type === 'b') { const dx = W.x - e.x, dy = W.y - e.y, d = Math.hypot(dx, dy) || 1; if (d > 60) { const k = Math.min(1, 520 / d) * 95 * dt, nx = e.x + dx / d * k, ny = e.y + dy / d * k; if (!solidAt(nx, ny)) { e.x = nx; e.y = ny; } } }
    if (Math.random() < dt * 30) { const a = rnd(0, TAU), r = rnd(160, 420); addP({ k: 'spark', x: W.x + Math.cos(a) * r, y: W.y + Math.sin(a) * r, vx: -Math.cos(a) * r * 1.6, vy: -Math.sin(a) * r * 1.6, life: 0.6, c: Math.random() < 0.5 ? '#b46aff' : '#ff4df2', s: 3, drag: 0 }); }
    if (Math.random() < dt * 2) ring(W.x, W.y, '#b46aff', 200, 0.8, 4);
  } else if (W) G.well = null;
}
function warSupK() { return G.warSup && G.t < G.warSup ? 2 : 1; }
function warVig(g) {
  const c = warBloodOn() ? '#ff1f3a' : warFastOn() ? '#30f0ff' : null; if (!c || G.over) return;
  const left = warBloodOn() ? G.warBlood - G.t : G.warFast - G.t, k = Math.min(1, left / 1.5) * (0.75 + 0.25 * Math.sin(G.t * 3));
  const gr = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.42, VW / 2, VH / 2, Math.max(VW, VH) * 0.72); gr.addColorStop(0, hexA(c, 0)); gr.addColorStop(1, hexA(c, 0.26 * k));
  g.save(); g.fillStyle = gr; g.fillRect(0, 0, VW, VH); g.restore();
}
// timed event chip under the clock
function warChip(g, sc) {
  const L = [];
  if (G.warSup && G.t < G.warSup) L.push(['SUPERCHARGE', '#ffd23a', G.warSup - G.t, 15]);
  if (warBloodOn()) L.push(['BLOOD MOON', '#ff3d5a', G.warBlood - G.t, 15]);
  if (warFastOn()) L.push(['HYPERSPEED', '#30f0ff', G.warFast - G.t, 12]);
  if (G.well && G.t < G.well.until) L.push(['GRAVITY WELL', '#b46aff', G.well.until - G.t, 9]);
  if (G.omen && typeof GNT_OMENS !== 'undefined') { const O = GNT_OMENS.find(o => o.id === G.omen); if (O) L.push([O.ic + ' ' + O.n.toUpperCase(), O.c, 1e9, 1e9]); }
  if (!L.length || G.over) return;
  const w = 128 * sc, h = 19 * sc, cx = VW / 2; let y = 12 + 52 * sc + 6 * sc;
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [n, c, left, tot] of L) {
    const inf = left > 9999, a = inf ? 1 : Math.min(1, (tot - left) * 4), pul = !inf && left < 3 ? 0.6 + 0.4 * Math.abs(Math.sin(G.t * 9)) : 1; g.globalAlpha = a * pul;
    g.fillStyle = 'rgba(10,4,30,0.78)'; rr(g, cx - w / 2, y, w, h, h / 2); g.fill();
    g.save(); rr(g, cx - w / 2, y, w, h, h / 2); g.clip(); g.fillStyle = hexA(c, 0.35); g.fillRect(cx - w / 2, y, w * (inf ? 1 : Math.max(0, left / tot)), h); g.restore();
    g.strokeStyle = hexA(c, 0.9); g.lineWidth = 1.5; rr(g, cx - w / 2, y, w, h, h / 2); g.stroke();
    g.font = `800 ${10 * sc}px "Russo One"`; g.fillStyle = '#fff'; g.fillText(inf ? n : `${n} · ${Math.ceil(left)}s`, cx, y + h / 2 + 0.5);
    y += h + 4 * sc;
  }
  g.restore();
}

// ---- VOID WRAITH: a neutral giant rises at the arena's heart mid-match. It fights whoever comes close, stays near
// its rift, and the team that lands the final blow is blessed: full heal, half a Super, +30% damage and speed for 25s.
const WRAITH_MODES = { hunt: 1, rush: 1, uplink: 1, skirmish: 1 }, WRAITH_BLESS = 25;
function wraithOk() { return (WRAITH_MODES[G.mode] || G.wrLab) && !G.net && G.map && MODES[G.mode] && !(G.cfg && (G.cfg.gaunt || G.cfg.trial)) && !(typeof SAVE !== 'undefined' && SAVE.d && SAVE.d.wrOff); }
function wraithSpot() { const m = G.map, cx = m.W / 2 | 0, cy = m.H / 2 | 0; for (let r = 0; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = cx + dx, y = cy + dy; if (x > 0 && y > 0 && x < m.W - 1 && y < m.H - 1 && m.t[y * m.W + x] === 0 && !solidAt((x + 0.5) * T + 26, (y + 0.5) * T) && !solidAt((x + 0.5) * T - 26, (y + 0.5) * T)) return { x: (x + 0.5) * T, y: (y + 0.5) * T }; } return { x: cx * T, y: cy * T }; }
function wraithTick(dt) {
  if (!wraithOk() || G.cd > 0) return;
  const B = G.wrBless; if (B && G.t < B.until) { for (const e of G.ents) if (e.alive && e.type === 'b' && e.team === B.team && !e.minion) e.st.buff = Math.max(e.st.buff || 0, Math.min(1.2, B.until - G.t));
    if (Math.random() < dt * 6) for (const e of G.ents) if (e.alive && e.type === 'b' && e.team === B.team && !e.minion && Math.random() < 0.4) addP({ k: 'spark', x: e.x + rnd(-20, 20), y: e.y - rnd(10, 60), vx: rnd(-30, 30), vy: rnd(-120, -60), life: 0.6, c: '#b46aff', s: 4 }); }
  if (G.over) return;
  const tot = MODES[G.mode].t, el = tot - G.time, at = tot * 0.42;
  if (!G.wrS && el >= at - 5) { G.wrS = wraithSpot(); G.wrSt = G.t; const s = G.wrS; G.tele.push({ x: s.x, y: s.y, r: 150, t: 0, dur: 5, c: '#b46aff' });
    (G.pops = G.pops || []).push({ txt: 'THE VOID WRAITH STIRS', c: '#b46aff', t: 0, life: 2.4, size: 34, y: 0.3 }, { txt: 'Slay it to bless your team', c: '#ffffff', t: 0, life: 2.4, size: 17, y: 0.36, small: 1 }); AU.play('alarm'); }
  if (G.wrS && !G.wrUp && el >= at) { G.wrUp = 1; wraithSpawn(); }
  const w = G.wr; if (!w || !w.alive) return;
  w.wrP = (w.wrP || 0) + dt; if (w.wrP > 0.09) { w.wrP = 0; const a = Math.random() * TAU; addP({ k: 'dot', x: w.x + Math.cos(a) * 46, y: w.y - 20 + Math.sin(a) * 26, vx: -Math.cos(a) * 40, vy: rnd(-140, -70), life: 0.7, c: Math.random() < 0.5 ? '#b46aff' : '#2a0a4a', s: 9 }); }
  w.wrQ = (w.wrQ || 0) - dt; if (w.wrQ <= 0) { w.wrQ = 9; wraithNova(w); }
}
function wraithSpawn() {
  const s = G.wrS, d = BY_ID.magna || BRAWLERS.find(b => b.role === 'Tank') || BRAWLERS[0];
  const e = mkBrawler(d, { team: 2, lvl: 11, x: s.x, y: s.y, name: 'VOID WRAITH', skin: 4 });
  e.wraith = 1; e.minion = true; e.home = { x: s.x, y: s.y }; e.maxHp = e.hp = 15000 * (G.mut === 'tank' ? 2 : 1); e.dmgMul *= 0.8; e.st.giant = 1e6; e.st.spawnProt = 1; e.sup = 0.3; e.wrQ = 6;
  e.bot = mkAI(e, 0.85); G.ents.push(e); G.wr = e; if (typeof spawnBeam === 'function') spawnBeam(e);
  for (let i = 0; i < 3; i++) ring(s.x, s.y, i ? '#b46aff' : '#ffffff', 180 + i * 90, 0.6 + i * 0.12, 12 - i * 3); explosion(s.x, s.y - 20, '#b46aff', 120);
  if (typeof R3 !== 'undefined' && R3.flash) R3.flash(s.x, s.y, '#b46aff', 300, 2); G.shake = Math.max(G.shake || 0, 16); AU.play('od'); AU.play('explode', 0.8, 0.6);
  (G.pops = G.pops || []).push({ txt: 'VOID WRAITH HAS RISEN', c: '#b46aff', t: 0, life: 2, size: 38, y: 0.3 });
}
// every 9s the Wraith slams the floor: a telegraphed void ring around it
function wraithNova(w) {
  const r = 3.2 * T; G.tele.push({ x: w.x, y: w.y, r, t: 0, dur: 1.1, c: '#b46aff', met: 1 }); const x = w.x, y = w.y;
  warLater(1.1, () => { if (!w.alive) return; for (let i = 0; i < 3; i++) ring(x, y, i ? '#b46aff' : '#ffffff', r * (0.6 + i * 0.25), 0.5, 10); G.shake = Math.max(G.shake || 0, 8); AU.play('explode', 0.7, 0.7);
    for (const e of G.ents) if (e.alive && e.type === 'b' && e.team !== 2 && e.auth && Math.hypot(e.x - x, e.y - y) < r + e.r) hurt(e, 900, w, { kb: { x: (e.x - x) * 3, y: (e.y - y) * 3 } }); });
}
// leashed fighter: chases the nearest pilot within its domain, drifts home when nobody is near
function wraithAI(e, ai, dt) {
  const h = e.home; let t = null, bd = 1e9; const dom = 6.5 * T;
  for (const o of G.ents) { if (!o.alive || o.type !== 'b' || o.team === 2 || o.decoy || o.ghost) continue; const dh = Math.hypot(o.x - h.x, o.y - h.y); if (dh > dom) continue; let d = Math.hypot(o.x - e.x, o.y - e.y); if (ai.hitBy === o && G.t - ai.hitT < 3) d -= 2 * T; if (d < bd) { bd = d; t = o; } }
  ai.tgt = t; let mx = 0, my = 0;
  if (t) { const a = Math.atan2(t.y - e.y, t.x - e.x), rg = atkRange(e); e.aim = a; if (bd > rg * 0.7) { mx = Math.cos(a); my = Math.sin(a); } else { mx = -Math.sin(a) * ai.strafe * 0.5; my = Math.cos(a) * ai.strafe * 0.5; }
    if (bd < rg && ai.fireT <= 0 && canAttack(e) && los(e.x, e.y, t.x, t.y)) { doAttack(e, a, bd); ai.fireT = rnd(0.5, 0.9); }
    if (e.sup >= 1 && bd < 4 * T) castSuper(e, a, bd); }
  else { const d = Math.hypot(h.x - e.x, h.y - e.y); if (d > 30) { mx = (h.x - e.x) / d; my = (h.y - e.y) / d; } if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.04 * dt); }
  const dh = Math.hypot(e.x - h.x, e.y - h.y); if (dh > dom) { mx = (h.x - e.x) / dh; my = (h.y - e.y) / dh; }
  ai.mx = mx; ai.my = my;
}
function wraithDown(t, killer) {
  G.wr = null; const team = killer && killer.team !== 2 ? killer.team : null, x = t.x, y = t.y;
  for (let i = 0; i < 4; i++) ring(x, y, i % 2 ? '#b46aff' : '#ffffff', 200 + i * 110, 0.6 + i * 0.1, 12); burst(x, y - 30, '#b46aff', 50, 700, 0.9, 6);
  if (typeof R3 !== 'undefined' && R3.flash) R3.flash(x, y, '#b46aff', 360, 2.4); G.shake = Math.max(G.shake || 0, 18); G.hitstop = Math.max(G.hitstop || 0, 0.12); AU.play('win', 1.2);
  if (team == null) return;
  G.wrBless = { team, until: G.t + WRAITH_BLESS };
  for (const e of G.ents) if (e.alive && e.type === 'b' && e.team === team && !e.minion) { if (e.auth) { heal(e, e.maxHp); supGain(e, 0.5); } e.st.buff = 1.2; ring(e.x, e.y, '#b46aff', 120, 0.5, 8); addP({ k: 'beam', x: e.x, y: e.y, x2: e.x, y2: e.y - 500, life: 0.4, c: '#d8b4ff' }); }
  const mine = G.me && team === G.me.team, nm = killer.name.replace(' [BOT]', '');
  (G.pops = G.pops || []).push({ txt: mine ? 'VOID BLESSING!' : 'ENEMY TEAM IS BLESSED', c: mine ? '#b46aff' : '#ff3d6e', t: 0, life: 2.2, size: 40, y: 0.3 }, { txt: (killer === G.me ? 'You' : nm) + ' slew the Void Wraith · +30% damage & speed for ' + WRAITH_BLESS + 's', c: '#ffffff', t: 0, life: 2.2, size: 16, y: 0.36, small: 1 });
  if (killer === G.me && !G.wrLab && typeof SAVE !== 'undefined' && SAVE.d) { SAVE.d.wrK = (SAVE.d.wrK || 0) + 1; }
}
