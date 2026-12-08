// ===================== MATCH / MODES =====================
const MODE_HOOK = {};
const INP = { mx: 0, my: 0, ax: 0, ay: 0, mouse: { x: 0, y: 0, wx: 0, wy: 0, down: false, rdown: false }, keys: {}, aimMode: null, touch: null, auto: false, lastAimAng: 0 };

function spawnPts(mode) {
  const m = G.map, W = m.W, H = m.H;
  if (mode === 'orbit') {
    const pts = [], cx = W * T / 2, cy = H * T / 2, R = Math.min(W, H) * T * 0.38;
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2; let x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; let n = 0; while (solidAt(x, y) && n++ < 40) { x += (cx - x) * 0.05; y += (cy - y) * 0.05; } pts.push({ x, y }); }
    return pts;
  }
  const xs = [8, 10, 12];
  return { 0: xs.map(x => ({ x: x * T + T / 2, y: (H - 2) * T + T / 2 })), 1: xs.map(x => ({ x: x * T + T / 2, y: 1 * T + T / 2 })) };
}
function botLevelFor(glory) { return clamp(Math.round(1 + glory / 60), 1, 11); }
function botSkill(glory, diff) { return clamp(0.35 + glory / 900 + (diff || 0) * 0.15, 0.3, 1); }

function startMatch(cfg) {
  // cfg: {mode, mapIdx, def, lvl, skin, lo, name, glory, net:{...} }
  Object.assign(G, { on: true, mode: cfg.mode, ents: [], projs: [], areas: [], picks: [], twalls: [], feed: [], t: 0, score: [0, 0], prog: [0, 0], over: false, result: null, shake: 0, cd: 3.2, coreT: 3, hold: null, ring: null, uid: 1, myKillFlash: 0, dmgFlash: 0, hitstop: 0, slowT: 0, pops: [], streak: 0, lastKo: -99, vs: !cfg.net && cfg.mode !== 'orbit' && cfg.mode !== 'practice', killedBy: null, netDeath: 0, net: !!cfg.net, host: !cfg.net || cfg.host, stats: null, mapDirty: true, cfg });
  PARTS.length = 0;
  const mode = cfg.mode; const md = MODES[mode];
  const seed = cfg.seed != null ? cfg.seed : (cfg.mapIdx || 0) + 1 + Object.keys(MODES).indexOf(mode) * 10;
  G.map = genMap(mode, seed); G.mapName = MAP_NAMES[mode][(cfg.mapIdx || 0) % MAP_NAMES[mode].length];
  G.time = md.t; buildMapGfx();
  const sp = spawnPts(mode);
  const glory = cfg.glory || 0;
  const pool = BRAWLERS.filter(b => b.id !== cfg.def.id);
  const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
  const mkBot = (team, pt, i) => {
    const d = pool[(Math.random() * pool.length) | 0]; const lvl = clamp(botLevelFor(glory) + ((Math.random() * 3) | 0) - 1, 1, 11);
    const lo = { tech: d.tech[(Math.random() * 2) | 0], trait: d.tr[(Math.random() * 2) | 0], mods: ['plating', 'coolant'], od: 1 };
    const b = mkBrawler(d, { team, lvl, lo, x: pt.x, y: pt.y, name: names[i % names.length], skin: Math.random() < 0.25 ? 1 + ((Math.random() * 4) | 0) : 0 });
    b.bot = mkAI(b, botSkill(glory, cfg.botDiff)); return b;
  };
  if (cfg.net) { NET.setupMatch(sp); }
  else if (mode === 'orbit') {
    G.me = mkBrawler(cfg.def, { team: 0, lvl: cfg.lvl, lo: cfg.lo, skin: cfg.skin, x: sp[0].x, y: sp[0].y, name: cfg.name, local: true }); G.ents.push(G.me);
    for (let i = 1; i < 10; i++) G.ents.push(mkBot(i, sp[i], i));
    const m = G.map; G.ring = { x: m.W * T / 2, y: m.H * T / 2, r: Math.hypot(m.W, m.H) * T * 0.55, r0: Math.hypot(m.W, m.H) * T * 0.55 };
    // crates
    const R = mulberry(seed * 3);
    let placed = 0, tries = 0;
    while (placed < 14 && tries++ < 500) {
      const x = (2 + R() * (m.W - 4)) | 0, y = (2 + R() * (m.H - 4)) | 0; if (m.t[y * m.W + x] !== 0) continue;
      const px = x * T + 32, py = y * T + 32; if (sp.some(s => Math.hypot(s.x - px, s.y - py) < 3 * T)) continue;
      G.ents.push({ type: 'crate', id: 'c' + G.uid++, team: -1, x: px, y: py, r: 28, hp: 3200, maxHp: 3200, alive: true, auth: true, st: {}, name: 'Supply Pod' }); placed++;
    }
  } else if (mode === 'practice') {
    G.me = mkBrawler(cfg.def, { team: 0, lvl: cfg.lvl, lo: cfg.lo, skin: cfg.skin, x: sp[0][1].x, y: sp[0][1].y, name: cfg.name, local: true }); G.ents.push(G.me);
    const m = G.map;
    [[7, 12], [10, 9], [13, 12], [10, 5]].forEach(([x, y], i) => { const d = BRAWLERS[(i * 7 + 3) % 40]; const b = mkBrawler(d, { team: 1, lvl: 5, x: x * T + 32, y: y * T + 32, name: 'Target Drone' }); b.bot = mkAI(b, 0); b.dummy = 1; b.maxHp = b.hp = 8000; G.ents.push(b); });
    G.time = 9999;
  } else {
    G.me = mkBrawler(cfg.def, { team: 0, lvl: cfg.lvl, lo: cfg.lo, skin: cfg.skin, x: sp[0][1].x, y: sp[0][1].y, name: cfg.name, local: true }); G.ents.push(G.me);
    G.ents.push(mkBot(0, sp[0][0], 0), mkBot(0, sp[0][2], 1));
    for (let i = 0; i < 3; i++) G.ents.push(mkBot(1, sp[1][i], 2 + i));
  }
  if (G.vs) G.cd = 5.4;
  { const R = mulberry(seed * 5 + 3), W = G.map.W * T, H = G.map.H * T; G.rocks = [];
    for (let i = 0; i < 34; i++) { const side = i % 4, r = 18 + R() * 50, o = 110 + R() * 380; const x = side === 0 ? -o : side === 1 ? W + o : R() * W, y = side === 2 ? -o : side === 3 ? H + o + 60 : R() * H;
      G.rocks.push({ x, y, r, s: R() * 10, rot: R() * 6, vr: (R() - 0.5) * 0.3, sh: Array.from({ length: 8 }, () => 0.75 + R() * 0.3), col: mixHex('#4a3a7a', '#1a0f3a', R()) }); } }
  for (const e of G.ents) if (e.type === 'b') e.st.spawnProt = G.cd;
  CAM.x = G.me ? G.me.x : G.map.W * T / 2; CAM.y = G.me ? G.me.y : G.map.H * T / 2;
  MODE_HOOK.onKill = onKillMode;
  AU.music('battle'); AU.play('beep');
}
function onKillMode(t, killer) {
  if (G.mode === 'hunt' && t.type === 'b') {
    if (killer && killer.team !== t.team && G.host) { G.score[killer.team] += t.bounty; if (!killer.remote) killer.bounty = Math.min(7, killer.bounty + 1); }
    if (t.auth) t.bounty = 2;
  }
  if (G.mode === 'rush' && t.cores > 0 && (!G.net || G.host)) {
    for (let i = 0; i < t.cores; i++) { const a = Math.random() * TAU; G.picks.push({ k: 'core', x: t.x, y: t.y, vx: Math.cos(a) * rnd(100, 260), vy: Math.sin(a) * rnd(100, 260), t: 0, id: G.uid++ }); }
    t.cores = 0;
  }
  if (G.mode === 'orbit' && t.type === 'b') {
    const alive = G.ents.filter(e => e.type === 'b' && e.alive && !e.decoy).length; t.place = alive + 1;
    if (t.cells > 0) for (let i = 0; i < Math.max(1, Math.floor(t.cells / 2)); i++) G.picks.push({ k: 'cell', x: t.x, y: t.y, vx: rnd(-120, 120), vy: rnd(-120, 120), t: 0, id: G.uid++ });
  }
}

function updMode(dt) {
  if (G.over) return;
  const m = G.map, cx = m.W * T / 2, cy = m.H * T / 2;
  if (G.net && !G.host) return; // host-authoritative objective
  if (G.mode !== 'practice') G.time -= dt;
  if (G.mode === 'rush') {
    G.coreT -= dt;
    const loose = G.picks.filter(p => p.k === 'core').length;
    if (G.coreT <= 0 && loose < 12) { G.coreT = 7; G.picks.push({ k: 'core', x: cx, y: cy, vx: rnd(-140, 140), vy: rnd(-140, 140), t: 0, id: G.uid++ }); ring(cx, cy, '#d06bff', 90, 0.5, 6); AU.play('pickup', 1, 0.3); }
    const a = teamCores(0), b = teamCores(1);
    const lead = a >= 10 && a > b ? 0 : b >= 10 && b > a ? 1 : -1;
    if (lead >= 0) { if (!G.hold || G.hold.team !== lead) { G.hold = { team: lead, t: 15 }; } G.hold.t -= dt; if (G.hold.t <= 0) return endMatch(lead); }
    else G.hold = null;
    G.score = [a, b];
    if (G.time <= 0) return endMatch(a > b ? 0 : b > a ? 1 : -1);
  } else if (G.mode === 'hunt') {
    if (G.time <= 0) return endMatch(G.score[0] > G.score[1] ? 0 : G.score[1] > G.score[0] ? 1 : -1);
  } else if (G.mode === 'uplink') {
    const inZ = [0, 0]; for (const e of G.ents) if (e.type === 'b' && e.alive && !e.decoy && Math.hypot(e.x - cx, e.y - cy) < 2.4 * T) inZ[e.team]++;
    G.zoneState = inZ[0] && inZ[1] ? 2 : inZ[0] ? 0 : inZ[1] ? 1 : -1;
    if (G.zoneState === 0 || G.zoneState === 1) { const tm = G.zoneState; G.prog[tm] = Math.min(100, G.prog[tm] + dt * (1.6 + 0.6 * inZ[tm])); if (G.prog[tm] >= 100) return endMatch(tm); }
    G.score = [Math.floor(G.prog[0]), Math.floor(G.prog[1])];
    if (G.time <= 0) return endMatch(G.prog[0] > G.prog[1] ? 0 : G.prog[1] > G.prog[0] ? 1 : -1);
  } else if (G.mode === 'orbit') {
    const el = MODES.orbit.t - G.time;
    if (el > 15) G.ring.r = Math.max(3 * T, G.ring.r - dt * 9);
    for (const e of G.ents) if (e.type === 'b' && e.alive && Math.hypot(e.x - G.ring.x, e.y - G.ring.y) > G.ring.r) { e.voidT = (e.voidT || 0) - dt; if (e.voidT <= 0) { e.voidT = 0.5; hurt(e, 450 + el * 4, null, { noCrit: 1 }); } }
    const alive = G.ents.filter(e => e.type === 'b' && e.alive && !e.decoy);
    if (!G.me.alive) return endMatch(-2);
    if (alive.length <= 1) { G.me.place = 1; return endMatch(0); }
  }
}
function endMatch(win) {
  if (G.over) return; G.over = true; G.overT = 0; G.slowT = 1.4;
  const me = G.me;
  let res;
  if (G.mode === 'orbit') { const place = me.alive ? 1 : me.place || 10; res = place <= 4 ? 'win' : place >= 8 ? 'lose' : 'draw'; G.result = { res, place }; }
  else { res = win === -1 ? 'draw' : win === me.team ? 'win' : 'lose'; G.result = { res, winTeam: win }; }
  AU.play(res === 'win' ? 'win' : res === 'lose' ? 'lose' : 'beep');
  if (G.net && G.host) NET.matchOver(win);
  setTimeout(() => UI.results(), 2200);
}

// ===================== MAP GRAPHICS =====================
const MG = { floor: null, wallTop: null, wallFront: null, crystal: null, fog: [], temp: null };
function buildMapGfx() {
  const m = G.map, W = m.W * T, H = m.H * T, R = mulberry(m.seed * 13 + 5);
  const c = mkCanvas(W + 160, H + 220), g = c.getContext('2d'); g.translate(80, 80);
  const isSolo = G.mode === 'orbit';
  // platform underside (thickness)
  const under = g.createLinearGradient(0, H, 0, H + 110); under.addColorStop(0, '#2a1450'); under.addColorStop(1, 'rgba(10,4,30,0)');
  g.fillStyle = under; g.fillRect(-10, H - 4, W + 20, 120);
  for (let i = 0; i < 12; i++) { g.globalCompositeOperation = 'lighter'; drawGlow(g, i % 2 ? '#30f0ff' : '#ff3df2', (i + 0.5) / 12 * W, H + 30, 50, 0.35); g.globalCompositeOperation = 'source-over'; }
  // floor tiles
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
    const v = m.t[y * m.W + x], px = x * T, py = y * T;
    if (v === 3) continue;
    const zone = isSolo ? 0.5 : y / m.H;
    const base = isSolo ? '#150c33' : mixHex('#0d1640', '#2a0c2e', 1 - zone);
    g.fillStyle = ((x + y) & 1) ? base : mixHex(base, '#ffffff', 0.025); g.fillRect(px, py, T, T);
    // panel bevel
    g.fillStyle = 'rgba(255,255,255,0.035)'; g.fillRect(px + 2, py + 2, T - 4, 2);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px + 2, py + T - 4, T - 4, 2);
    g.strokeStyle = 'rgba(120,200,255,0.07)'; g.lineWidth = 1; g.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
    const r = R();
    if (r < 0.08) { g.fillStyle = 'rgba(0,0,0,0.3)'; for (let i = 0; i < 4; i++) g.fillRect(px + 16, py + 18 + i * 8, 32, 3); }
    else if (r < 0.14) { g.globalCompositeOperation = 'lighter'; g.fillStyle = hexA(R() < 0.5 ? '#30f0ff' : '#ff3df2', 0.25); g.fillRect(px + 10, py + T / 2 - 1, T - 20, 2); g.globalCompositeOperation = 'source-over'; }
    else if (r < 0.2) { g.fillStyle = 'rgba(255,255,255,0.05)'; for (const [a, b] of [[8, 8], [T - 8, 8], [8, T - 8], [T - 8, T - 8]]) { g.beginPath(); g.arc(px + a, py + b, 2, 0, TAU); g.fill(); } }
  }
  // circuit lines
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < m.W * m.H / 18; i++) {
    let x = (R() * m.W | 0) * T + T / 2, y = (R() * m.H | 0) * T + T / 2; const col = R() < 0.5 ? '#30f0ff' : '#c04dff';
    g.strokeStyle = hexA(col, 0.12); g.lineWidth = 2; g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 4; s++) { if (R() < 0.5) x += (R() < 0.5 ? -1 : 1) * T; else y += (R() < 0.5 ? -1 : 1) * T; g.lineTo(x, y); }
    g.stroke(); g.fillStyle = hexA(col, 0.4); g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill();
  }
  // team zones / center emblem
  const cx = W / 2, cy = H / 2;
  if (!isSolo) {
    for (const [tm, yy] of [[0, H - 2.5 * T], [1, 2.5 * T]]) { const col = tm === 0 ? '#3aa0ff' : '#ff3d6e'; drawGlow(g, col, cx, yy, 260, 0.25); g.strokeStyle = hexA(col, 0.35); g.lineWidth = 3; g.setLineDash([12, 10]); g.beginPath(); g.arc(cx, yy + (tm ? -T : T), 2.2 * T, 0, TAU); g.stroke(); g.setLineDash([]); }
  }
  const ec = G.mode === 'uplink' ? '#30f0ff' : G.mode === 'rush' ? '#c04dff' : G.mode === 'hunt' ? '#ffd23a' : '#ff3d6e';
  g.strokeStyle = hexA(ec, 0.4); g.lineWidth = 3;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(cx, cy, 50 + i * 34, 0, TAU); g.stroke(); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(cx + Math.cos(a) * 130, cy + Math.sin(a) * 130); g.lineTo(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150); g.stroke(); }
  drawGlow(g, ec, cx, cy, 200, 0.3);
  g.globalCompositeOperation = 'source-over';
  // void tiles: cut + rim
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
    if (m.t[y * m.W + x] !== 3) continue; const px = x * T, py = y * T;
    g.clearRect(px, py, T, T);
    const nb = (dx, dy) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < m.W && ny < m.H && m.t[ny * m.W + nx] !== 3; };
    g.globalCompositeOperation = 'lighter'; g.fillStyle = hexA('#30f0ff', 0.8);
    if (nb(0, -1)) { g.fillRect(px, py, T, 3); const gr = g.createLinearGradient(0, py, 0, py + 40); gr.addColorStop(0, 'rgba(60,20,120,0.9)'); gr.addColorStop(1, 'rgba(20,5,50,0)'); g.globalCompositeOperation = 'source-over'; g.fillStyle = gr; g.fillRect(px, py + 3, T, 40); g.globalCompositeOperation = 'lighter'; g.fillStyle = hexA('#30f0ff', 0.8); }
    if (nb(0, 1)) g.fillRect(px, py + T - 3, T, 3);
    if (nb(-1, 0)) g.fillRect(px, py, 3, T);
    if (nb(1, 0)) g.fillRect(px + T - 3, py, 3, T);
    g.globalCompositeOperation = 'source-over';
  }
  // outer rim
  g.globalCompositeOperation = 'lighter'; g.strokeStyle = hexA('#30f0ff', 0.9); g.lineWidth = 3; g.strokeRect(-1, -1, W + 2, H + 2);
  g.strokeStyle = hexA('#ff3df2', 0.4); g.lineWidth = 8; g.strokeRect(-6, -6, W + 12, H + 12);
  g.globalCompositeOperation = 'source-over';
  MG.floor = c;
  // wall sprites
  const WH = 30;
  const wt = mkCanvas(T, T + WH), wg = wt.getContext('2d');
  let gr = wg.createLinearGradient(0, 0, 0, T); gr.addColorStop(0, '#4a3a8a'); gr.addColorStop(1, '#2a1f5a'); wg.fillStyle = gr; rr(wg, 1, 1, T - 2, T - 2, 6); wg.fill();
  wg.strokeStyle = 'rgba(255,255,255,0.12)'; wg.lineWidth = 1; rr(wg, 8, 8, T - 16, T - 16, 4); wg.stroke();
  wg.globalCompositeOperation = 'lighter'; wg.strokeStyle = hexA('#30f0ff', 0.8); wg.lineWidth = 2; rr(wg, 1.5, 1.5, T - 3, T - 3, 6); wg.stroke();
  wg.fillStyle = hexA('#ff3df2', 0.6); wg.fillRect(T / 2 - 8, T / 2 - 1.5, 16, 3); wg.globalCompositeOperation = 'source-over';
  MG.wallTop = wt;
  const wf = mkCanvas(T, WH), fg = wf.getContext('2d');
  gr = fg.createLinearGradient(0, 0, 0, WH); gr.addColorStop(0, '#1d1440'); gr.addColorStop(1, '#0b0620'); fg.fillStyle = gr; fg.fillRect(0, 0, T, WH);
  fg.globalCompositeOperation = 'lighter'; fg.fillStyle = hexA('#30f0ff', 0.5); fg.fillRect(6, WH - 8, T - 12, 2); fg.fillStyle = hexA('#30f0ff', 0.9); fg.fillRect(0, 0, T, 1.5);
  for (let i = 0; i < 3; i++) { fg.fillStyle = hexA('#ff3df2', 0.5); fg.fillRect(12 + i * 16, 8, 6, 6); }
  MG.wallFront = wf;
  // crystal sprite
  const cr = mkCanvas(T, T + 40), cg = cr.getContext('2d'); cg.translate(T / 2, T + 26);
  cg.globalCompositeOperation = 'lighter'; drawGlow(cg, '#62f6ff', 0, -30, 50, 0.6);
  for (let i = 0; i < 5; i++) {
    const ox = (i - 2) * 11, h = 40 + Math.sin(i * 2.1) * 14 + (i === 2 ? 18 : 0), w = 9 + (i === 2 ? 4 : 0);
    const cgr = cg.createLinearGradient(ox, -h, ox, 0); cgr.addColorStop(0, 'rgba(220,255,255,0.95)'); cgr.addColorStop(1, 'rgba(60,160,255,0.35)');
    cg.fillStyle = cgr; cg.beginPath(); cg.moveTo(ox - w, 0); cg.lineTo(ox - w * 0.6, -h * 0.75); cg.lineTo(ox, -h); cg.lineTo(ox + w * 0.6, -h * 0.75); cg.lineTo(ox + w, 0); cg.closePath(); cg.fill();
    cg.strokeStyle = 'rgba(255,255,255,0.7)'; cg.lineWidth = 1; cg.stroke();
  }
  MG.crystal = cr;
  // temp wall
  const tw = mkCanvas(T, T + WH), tg = tw.getContext('2d');
  tg.globalCompositeOperation = 'lighter'; tg.fillStyle = hexA('#7dffef', 0.28); rr(tg, 2, 2, T - 4, T + WH - 4, 6); tg.fill(); tg.strokeStyle = hexA('#7dffef', 0.95); tg.lineWidth = 2.5; rr(tg, 2, 2, T - 4, T + WH - 4, 6); tg.stroke();
  for (let i = 0; i < 6; i++) { tg.fillStyle = hexA('#ffffff', 0.15); tg.fillRect(6, 10 + i * 14, T - 12, 2); }
  MG.temp = tw;
  // fog sprites (nebula reeds)
  MG.fog = [];
  for (let v = 0; v < 3; v++) {
    const f = mkCanvas(T + 30, T + 50), fgc = f.getContext('2d'); const Rf = mulberry(v * 99 + 1); fgc.translate(15, 50);
    fgc.fillStyle = 'rgba(40,10,70,0.85)'; rr(fgc, 0, 4, T, T - 6, 16); fgc.fill();
    for (let i = 0; i < 16; i++) {
      const bx = 4 + Rf() * (T - 8), by = T - 4 - Rf() * (T - 16), h = 34 + Rf() * 30, lean = (Rf() - 0.5) * 20;
      const col = Rf() < 0.5 ? '#b04dff' : Rf() < 0.5 ? '#2affc8' : '#ff4dc4';
      const bgr = fgc.createLinearGradient(bx, by, bx + lean, by - h); bgr.addColorStop(0, 'rgba(30,8,60,1)'); bgr.addColorStop(0.6, hexA(col, 0.75)); bgr.addColorStop(1, hexA(col, 0.95));
      fgc.fillStyle = bgr; fgc.beginPath(); fgc.moveTo(bx - 5, by); fgc.quadraticCurveTo(bx + lean * 0.3, by - h * 0.6, bx + lean, by - h); fgc.quadraticCurveTo(bx + lean * 0.4 + 3, by - h * 0.5, bx + 5, by); fgc.fill();
      fgc.globalCompositeOperation = 'lighter'; drawGlow(fgc, col, bx + lean, by - h, 8, 0.8); fgc.globalCompositeOperation = 'source-over';
    }
    MG.fog.push(f);
  }
}
