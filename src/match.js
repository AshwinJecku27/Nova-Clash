// ===================== MATCH / MODES =====================
const MODE_HOOK = {};
const INP = { mx: 0, my: 0, ax: 0, ay: 0, mouse: { x: 0, y: 0, wx: 0, wy: 0, down: false, rdown: false }, keys: {}, aimMode: null, touch: null, auto: false, lastAimAng: 0 };
// phones and tablets start in touch layout before the first tap
try { if (matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches) { INP.touchOn = true; INP.touch = {}; } } catch (e) { }

function spawnPts(mode) {
  const m = G.map, W = m.W, H = m.H;
  if (mode === 'orbit') {
    const pts = [], cx = W * T / 2, cy = H * T / 2, R = Math.min(W, H) * T * 0.38;
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2; let x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; let n = 0; while (solidAt(x, y) && n++ < 40) { x += (cx - x) * 0.05; y += (cy - y) * 0.05; } pts.push({ x, y }); }
    return pts;
  }
  const xs = [8, 10, 12];
  if (mode === 'raid') return { 0: xs.map(x => ({ x: x * T + T / 2, y: (H - 4) * T + T / 2 })), 1: [] };
  if (mode === 'ball') return { 0: xs.map(x => ({ x: x * T + T / 2, y: (H - 4) * T + T / 2 })), 1: xs.map(x => ({ x: x * T + T / 2, y: 3 * T + T / 2 })) };
  return { 0: xs.map(x => ({ x: x * T + T / 2, y: (H - 2) * T + T / 2 })), 1: xs.map(x => ({ x: x * T + T / 2, y: 1 * T + T / 2 })) };
}
function botLevelFor(glory) { return clamp(Math.round(1 + (+glory || 0) / 60), 1, 11); }
function botSkill(glory, diff) { return clamp(0.35 + (+glory || 0) / 900 + (+diff || 0) * 0.15, 0.3, 1); }

function startMatch(cfg) {
  // cfg: {mode, mapIdx, def, lvl, skin, lo, name, glory, net:{...} }
  if (typeof DIR !== 'undefined') DIR.reset();
  if (typeof augReset === 'function') augReset();
  Object.assign(G, { wrS: null, wr: null, wrBless: null, wrUp: 0, wrSt: 0, wrLab: 0, regrow: [], warN: null, warLast: -1, warEv: null, well: null, warSup: 0, warBlood: 0, warFast: 0, holes: [], omen: null, omT: 0, gTk: null, ot: 0, hitMk: null, broken: [], brokenK: '', surge: 0, surgeV: 0, oc: null, ocDone: 0, ocReq: 0, hooks: [], sbOpen: false, fp: [], pings: [], pingN: null, pingT: -9, sigils: [], dmgDirs: [], kick: null, ammoShk: 0, hitN: 0, orbT: null, mut: !cfg.net && cfg.mut && cfg.mode !== 'practice' && cfg.mode !== 'raid' ? cfg.mut : null, tip: cfg.tip != null ? cfg.tip : -1, tipT: 0, tele: [], metW: null, mid: Math.random(), boss: null, on: true, mode: cfg.mode, ents: [], projs: [], areas: [], picks: [], twalls: [], feed: [], t: 0, score: [0, 0], prog: [0, 0], over: false, result: null, shake: 0, cd: 3.2, coreT: 3, hold: null, ring: null, uid: 1, myKillFlash: 0, dmgFlash: 0, hitstop: 0, slowT: 0, pops: [], streak: 0, lastKo: -99, vs: cfg.mode !== 'orbit' && cfg.mode !== 'practice' && !cfg.trial && !(SAVE.d && SAVE.d.briefOff), briefLen: cfg.net ? 6 : BRIEF_T, briefOn: 0, killedBy: null, netDeath: 0, net: !!cfg.net, host: !cfg.net || cfg.host, stats: null, mapDirty: true, cfg });
  PARTS.length = 0;
  const mode = cfg.mode; const md = MODES[mode];
  const seed = cfg.seed != null ? cfg.seed : (cfg.mapIdx || 0) + 1 + Object.keys(MODES).indexOf(mode) * 10;
  G.map = cfg.custom && Array.isArray(cfg.custom.t) && cfg.custom.t.length === FW * FH ? forgeMap(mode, cfg.custom.t) : genMap(mode, seed); G.map.warps = findWarps(G.map, mode); G.tod = mode === 'practice' || mode === 'raid' || mode === 'swarm' ? 0 : [0, 0, 1, 2, 0, 1, 2][Math.floor((Math.abs(Math.sin((+seed || 0) * 12.9898 + 4.1) * 43758.5453) % 1) * 7) % 7]; G.mapName = cfg.custom ? String(cfg.custom.n || 'Custom Arena').slice(0, 20) : MAP_NAMES[mode][(cfg.mapIdx || 0) % MAP_NAMES[mode].length];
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
  } else if (mode === 'raid') {
    const m = G.map, tier = cfg.tier || 0;
    G.me = mkBrawler(cfg.def, { team: 0, lvl: cfg.lvl, lo: cfg.lo, skin: cfg.skin, x: sp[0][1].x, y: sp[0][1].y, name: cfg.name, local: true }); G.ents.push(G.me);
    const allies = BRAWLERS.filter(b => b.id !== cfg.def.id && (b.role === 'Support' || b.role === 'Tank' || b.role === 'Sniper' || b.role === 'Striker'));
    for (let i = 0; i < 2; i++) { const d = allies[(Math.random() * allies.length) | 0]; const lv = clamp(cfg.lvl + ((Math.random() * 2) | 0), 1, 11); const b = mkBrawler(d, { team: 0, lvl: lv, lo: { tech: d.tech[0], trait: d.tr[0], mods: ['plating', 'coolant'], od: 1 }, x: sp[0][i * 2].x, y: sp[0][i * 2].y, name: names[i] }); b.bot = mkAI(b, 0.8); G.ents.push(b); }
    G.boss = mkTitan(m.W * T / 2, (m.H / 2 - 3) * T + 32, tier); G.ents.push(G.boss);
    G.mapName = TITANS[tier % TITANS.length].n + ' · ' + G.mapName;
    if (cfg.gaunt) gauntSetupTitan(cfg); else if (!(SAVE.d && SAVE.d.augOff) && !cfg.net) { G.boss.maxHp = Math.round(G.boss.maxHp * 1.15); G.boss.hp = G.boss.maxHp; }
  } else if (mode === 'swarm') {
    G.me = mkBrawler(cfg.def, { team: 0, lvl: cfg.lvl, lo: cfg.lo, skin: cfg.skin, x: sp[0][1].x, y: sp[0][1].y, name: cfg.name, local: true }); G.ents.push(G.me);
    G.ents.push(mkBot(0, sp[0][0], 0), mkBot(0, sp[0][2], 1));
    G.wave = 0; G.lives = 8; G.waveT = 2; G.swarmGlory = glory;
  } else if (mode === 'duel') {
    G.me = mkBrawler(cfg.def, { team: 0, lvl: cfg.lvl, lo: cfg.lo, skin: cfg.skin, x: sp[0][1].x, y: sp[0][1].y, name: cfg.name, local: true }); G.ents.push(G.me);
    const rv = mkBot(1, sp[1][1], 0); rv.bot.sk = Math.min(1, rv.bot.sk + 0.08); G.ents.push(rv);
    if (cfg.gaunt) gauntSetup(cfg);
  } else if (mode === 'practice') {
    G.me = mkBrawler(cfg.def, { team: 0, lvl: cfg.lvl, lo: cfg.lo, skin: cfg.skin, x: sp[0][1].x, y: sp[0][1].y, name: cfg.name, local: true }); G.ents.push(G.me);
    const m = G.map;
    [[7, 12], [10, 9], [13, 12], [10, 5]].forEach(([x, y], i) => { const d = BRAWLERS[(i * 7 + 3) % BRAWLERS.length]; const b = mkBrawler(d, { team: 1, lvl: 5, x: x * T + 32, y: y * T + 32, name: 'Target Drone' }); b.bot = mkAI(b, 0); b.dummy = 1; b.maxHp = b.hp = 8000; G.ents.push(b); });
    G.time = 9999;
  } else {
    G.me = mkBrawler(cfg.def, { team: 0, lvl: cfg.lvl, lo: cfg.lo, skin: cfg.skin, x: sp[0][1].x, y: sp[0][1].y, name: cfg.name, local: true }); G.ents.push(G.me);
    G.ents.push(mkBot(0, sp[0][0], 0), mkBot(0, sp[0][2], 1));
    for (let i = 0; i < 3; i++) G.ents.push(mkBot(1, sp[1][i], 2 + i));
  }
  INP.camU = INP.camP = 0; if (typeof R3 !== 'undefined') R3.uyaw = R3.upit = 0;
  G.auto = !!(window.NC_AUTO && !cfg.net); if (G.auto && G.me) G.me.bot = mkAI(G.me, 0.85);
  if (G.vs) G.cd = 3.2 + G.briefLen; // briefing screen, then the normal countdown
  { const R = mulberry(seed * 5 + 3), W = G.map.W * T, H = G.map.H * T; G.rocks = [];
    for (let i = 0; i < 34; i++) { const side = i % 4, r = 18 + R() * 50, o = 110 + R() * 380; const x = side === 0 ? -o : side === 1 ? W + o : R() * W, y = side === 2 ? -o : side === 3 ? H + o + 60 : R() * H;
      G.rocks.push({ x, y, r, s: R() * 10, rot: R() * 6, vr: (R() - 0.5) * 0.3, sh: Array.from({ length: 8 }, () => 0.75 + R() * 0.3), col: mixHex('#4a3a7a', '#1a0f3a', R()) }); } }
  G.res = typeof applyResonance === 'function' ? [applyResonance(0), applyResonance(1)] : [null, null];
  for (const e of G.ents) if (e.type === 'b') kitSpawn(e);
  for (const e of G.ents) if (e.type === 'b') e.st.spawnProt = G.cd;
  CAM.x = G.me ? G.me.x : G.map.W * T / 2; CAM.y = G.me ? G.me.y : G.map.H * T / 2;
  MODE_HOOK.onKill = onKillMode; G.ball = mode === 'ball' ? { x: G.map.W * T / 2, y: G.map.H * T / 2, vx: 0, vy: 0, z: 0, zv: 0, h: null, cdE: null, cdT: 0, gone: 0 } : null; G.ballP = 0; G.ballEnd = null; G.ballTip = 0;
  AU.music('battle', { hunt: 0, rush: 2, uplink: -3, orbit: -5, raid: -7, skirmish: 3, duel: 4, swarm: 1, ball: 6, practice: 5 }[mode] || 0, G.tod === 1 ? 3 : G.tod === 2 ? 4 : { rush: 1, skirmish: 1, swarm: 1, ball: 1, uplink: 2, orbit: 2, duel: 2 }[mode] || 0); AU.play('beep'); AU.ambient(mode); G.aud = { step: 0, heart: 0, sec: 99, bush: 0 };
}
// Swarm Siege: waves pour in from the far edge; every 4th wave brings a Champion
const SWARM_WAVES = 8;
function swarmWave(n) {
  G.wave = n; G.waveT = 3.5; G.waveClr = 0; const m = G.map, boss = n % 4 === 0;
  const cnt = Math.min(3 + n * 2, 16), sk = clamp(botSkill(G.swarmGlory || 0, (G.cfg && G.cfg.botDiff) || 0) - 0.15 + n * 0.04, 0.25, 1);
  const pool = BRAWLERS.filter(d => d.role !== 'Support'), names = ['Drone', 'Raider', 'Spore', 'Husk', 'Stinger', 'Grub'];
  for (let i = 0; i < cnt + (boss ? 1 : 0); i++) {
    const champ = boss && i === cnt; let x = 0, y = 0;
    for (let k = 0; k < 40; k++) { x = (2 + Math.random() * (m.W - 4)) * T; y = (1 + Math.random() * 5) * T; if (!solidAt(x, y)) break; }
    const d = pool[(Math.random() * pool.length) | 0], lv = clamp(1 + Math.floor(n * 1.2), 1, 11);
    const e = mkBrawler(d, { team: 1, lvl: lv, x, y, name: champ ? 'CHAMPION ' + d.name.toUpperCase() : names[i % names.length] + ' ' + (i + 1), skin: champ ? 3 : 0 });
    e.maxHp = e.hp = Math.round(e.maxHp * (champ ? 2.6 + n * 0.2 : 0.32 + n * 0.05)); e.dmgMul *= champ ? 0.9 : 0.45 + n * 0.04; e.minion = true; e.bot = mkAI(e, champ ? Math.min(1, sk + 0.15) : sk); e.st.spawnProt = 0.8; e.sup = champ ? 0.6 : 0;
    G.ents.push(e); if (typeof spawnBeam === 'function') spawnBeam(e);
  }
  (G.pops = G.pops || []).push({ txt: boss ? `WAVE ${n} · CHAMPION INCOMING` : `WAVE ${n}`, c: boss ? '#ff3d6e' : '#9dff3d', t: 0, life: 1.8, size: boss ? 38 : 46 }); AU.play(boss ? 'go' : 'beep', boss ? 1 : 1.3); G.shake = Math.max(G.shake || 0, boss ? 10 : 4);
}
function onKillMode(t, killer) {
  if (t.wraith) { if (typeof wraithDown === 'function') wraithDown(t, killer); return; }
  if (G.mode === 'hunt' && t.type === 'b') {
    if (killer && killer.team !== t.team && G.host && !killer.wraith) { G.score[killer.team] += t.bounty; if (!killer.remote) killer.bounty = Math.min(7, killer.bounty + 1); }
    if (t.auth) t.bounty = 2;
  }
  if (G.mode === 'swarm' && t.type === 'b' && t.team === 0 && !t.decoy) { G.lives = Math.max(0, (G.lives || 0) - 1); if (G.lives <= 2 && G.lives > 0) (G.pops = G.pops || []).push({ txt: G.lives === 1 ? 'LAST LIFE!' : '2 LIVES LEFT', c: '#ff3d6e', t: 0, life: 1.4, size: 30, small: 1 }); }
  if ((G.mode === 'skirmish' || G.mode === 'duel') && t.type === 'b' && !t.decoy && !t.wraith && killer && killer.team !== t.team && !killer.wraith && G.host) G.score[killer.team]++;
  if (G.mode === 'rush' && t.cores > 0 && (!G.net || G.host)) {
    for (let i = 0; i < t.cores; i++) { const a = Math.random() * TAU; G.picks.push({ k: 'core', x: t.x, y: t.y, vx: Math.cos(a) * rnd(100, 260), vy: Math.sin(a) * rnd(100, 260), t: 0, id: G.uid++ }); }
    t.cores = 0;
  }
  if (G.mode === 'orbit' && t.type === 'b') {
    const alive = G.ents.filter(e => e.type === 'b' && e.alive && !e.decoy).length; t.place = alive + 1;
    if (t.cells > 0) for (let i = 0; i < Math.max(1, Math.floor(t.cells / 2)); i++) G.picks.push({ k: 'cell', x: t.x, y: t.y, vx: rnd(-120, 120), vy: rnd(-120, 120), t: 0, id: G.uid++ });
  }
}

// ---------- Comet Ball: grab the comet, carry or kick it into the enemy goal ----------
// Team 0 (blue, bottom) attacks the top goal; team 1 attacks the bottom one. The goal mouths sit between two posts
// at the far ends, behind each team's spawn. Whoever touches a loose comet picks it up; the carrier runs 10% slower,
// kicks instead of shooting, and fumbles it on a Super or a takedown.
const BALL_GOALS = 3, BALL_R = 16;
function ballGoalPt(team) { const m = G.map; return { x: m.W * T / 2, y: team === 0 ? T * 0.9 : (m.H - 0.9) * T }; }
function kickBall(e, ang, dist) {
  const b = G.ball; if (!b) return; b.h = null; const ca = Math.cos(ang), sa = Math.sin(ang), sp = clamp(520 + (dist || 700) * 0.85, 700, 1280);
  b.x = e.x + ca * 30; b.y = e.y + sa * 30; if (solidAt(b.x, b.y)) { b.x = e.x; b.y = e.y; }
  b.vx = ca * sp; b.vy = sa * sp; b.z = 8; b.zv = 240 + sp * 0.08; b.cdE = e; b.cdT = 0.4; b.kT = G.t;
  e.lastAtk = G.t; e.atkT = G.t; e.fire = 1; e.cd = 0.3; e.revealT = 1;
  burst(b.x, b.y - 10, '#ffe08a', 10, 260, 0.35); ring(b.x, b.y, '#ffb43a', 50, 0.25, 4); AU.play('kick', 1, e.local ? 1 : 0.5 * soundFalloff(e));
  if (e.local) { G.shake = Math.max(G.shake || 0, 3); G.kick = { x: -ca * 0.8, y: -sa * 0.8 }; hap(18); }
}
function dropBall(e, cd) { const b = G.ball; if (!b || b.h !== e) return; b.h = null; b.vx = rnd(-140, 140); b.vy = rnd(-140, 140); b.z = 4; b.zv = 160; b.cdE = e; b.cdT = cd || 0.6; }
function ballReset() {
  const b = G.ball, m = G.map; Object.assign(b, { x: m.W * T / 2, y: m.H * T / 2, vx: 0, vy: 0, z: 60, zv: 0, h: null, cdE: null, cdT: 0, gone: 0 });
  for (const e of G.ents) if (e.type === 'b' && e.alive && e.spawn) { e.x = e.spawn.x; e.y = e.spawn.y; e.vx = e.vy = 0; e.kbx = e.kby = 0; e.dash = e.leap = null; e.z = 0; e.hist = []; e.st.spawnProt = 1.2; if (e.bot) { e.bot.path = []; e.bot.pathT = 0; } flash(e.x, e.y - 30, '#7dffef', 70, 0.35); }
  if (G.me && G.me.alive && typeof CAM !== 'undefined') { CAM.x = G.me.x; CAM.y = G.me.y; }
  ring(b.x, b.y, '#ffb43a', 140, 0.6, 6); burst(b.x, b.y - 20, '#ffe08a', 18, 320, 0.6); AU.play('go');
}
function ballGoal(team) {
  const b = G.ball; G.score[team]++; b.gone = 1; b.h = null; G.ballP = 2.6; const mine = G.me && team === G.me.team, col = team === 0 ? '#3aa0ff' : '#ff3d6e';
  explosion(b.x, b.y, '#ffb43a', 120); for (let i = 0; i < 3; i++) { burst(b.x + rnd(-60, 60), b.y - 30, i ? col : '#ffe08a', 24, 520, 0.9, 5); ring(b.x, b.y, i ? col : '#ffffff', 120 + i * 80, 0.6 + i * 0.15, 8); }
  if (R3.chunks) R3.chunks(b.x, b.y, 1, ['#ffb43a', '#ffffff', col], 24, 4, 0.2, 1);
  (G.pops = G.pops || []).push({ txt: G.score[team] >= BALL_GOALS ? (mine ? 'WINNING GOAL!' : 'THEY SCORE · GAME OVER') : mine ? 'GOAL!' : 'THEY SCORE!', c: mine ? '#ffd23a' : '#ff3d6e', t: 0, life: 2.2, size: 64 });
  AU.play('goal', mine ? 1 : 0.8); G.shake = Math.max(G.shake || 0, 10); if (mine) hap([30, 40, 60]);
  if (G.score[team] >= BALL_GOALS) G.ballEnd = team;
  if (typeof DIR !== 'undefined') DIR.onGoal(b.x, b.y, mine);
}
function updBall(dt) {
  const b = G.ball, m = G.map; if (!b) return;
  if (G.ballP > 0) { G.time += dt; G.ballP -= dt; if (G.ballP <= 0) { if (G.ballEnd != null) return endMatch(G.ballEnd); ballReset(); } return; }
  b.cdT -= dt; const h = b.h;
  if (h && !h.alive) dropBall(h, 0.4);
  if (b.h) { const e = b.h, ca = Math.cos(e.aim), sa = Math.sin(e.aim); b.x = e.x + ca * 22; b.y = e.y + sa * 22; if (solidAt(b.x, b.y)) { b.x = e.x; b.y = e.y; } b.z = Math.max(0, (e.z || 0)); b.vx = e.vx || 0; b.vy = e.vy || 0;
    if (e.local && !G.ballTip) { G.ballTip = 1; (G.pops = G.pops || []).push({ txt: INP.touchOn ? 'TAP ATTACK TO KICK' : 'CLICK TO KICK · SPACE AUTO-KICKS AT GOAL', c: '#ffb43a', t: 0, life: 1.8, size: 26 }); } }
  else {
    // loose: roll with friction, bounce off walls, hop when kicked
    let nx = b.x + b.vx * dt; if (solidAt(nx + Math.sign(b.vx) * BALL_R, b.y) || nx < BALL_R || nx > m.W * T - BALL_R) { b.vx *= -0.7; nx = b.x; if (Math.abs(b.vx) > 200) { burst(b.x, b.y - 8, '#ffe08a', 5, 180, 0.25); AU.play('hit', 1.6, 0.25); } }
    let ny = b.y + b.vy * dt; if (solidAt(nx, ny + Math.sign(b.vy) * BALL_R) || ny < BALL_R || ny > m.H * T - BALL_R) { b.vy *= -0.7; ny = b.y; if (Math.abs(b.vy) > 200) { burst(b.x, b.y - 8, '#ffe08a', 5, 180, 0.25); AU.play('hit', 1.6, 0.25); } }
    b.x = nx; b.y = ny; const fr = Math.exp(-(b.z > 2 ? 0.5 : 1.5) * dt); b.vx *= fr; b.vy *= fr; if (Math.hypot(b.vx, b.vy) < 12) b.vx = b.vy = 0;
    b.zv -= 900 * dt; b.z += b.zv * dt; if (b.z <= 0) { b.z = 0; if (b.zv < -120) { b.zv *= -0.42; } else b.zv = 0; }
    if (b.z < 34) { let best = null, bd = 40 * 40; for (const e of G.ents) { if (e.type !== 'b' || !e.alive || e.decoy || e.z > 40 || (e === b.cdE && b.cdT > 0)) continue; const d = dist2(e.x, e.y, b.x, b.y); if (d < bd) { bd = d; best = e; } }
      if (best) { b.h = best; b.vx = b.vy = 0; b.zv = 0; AU.play('pickup', 0.8, best.local ? 0.9 : 0.4 * soundFalloff(best)); ring(b.x, b.y, best.team === 0 ? '#3aa0ff' : '#ff3d6e', 50, 0.3, 4); if (best.local) hap(12); } }
  }
  // goal mouths (between the posts, tiles 8-12 at each far end)
  if (b.x > 8 * T && b.x < 13 * T) { if (b.y < 1.6 * T) ballGoal(0); else if (b.y > (m.H - 1.6) * T) ballGoal(1); }
}
function updMode(dt) {
  if (G.over) return;
  const m = G.map, cx = m.W * T / 2, cy = m.H * T / 2;
  if (G.mode === 'skirmish') starfall(dt);
  warTick(dt);
  if (G.net && !G.host) return; // host-authoritative objective
  // power orbs: offline team modes drop one every ~13s on open ground near the middle (two at most)
  if (!G.net && (G.mode === 'hunt' || G.mode === 'rush' || G.mode === 'uplink' || G.mode === 'skirmish' || G.mode === 'duel' || G.mode === 'swarm') && G.cd <= 0) {
    G.orbT = (G.orbT == null ? 9 : G.orbT) - dt;
    if (G.orbT <= 0) { G.orbT = rnd(11, 15);
      if (G.picks.filter(p => p.k === 'orb').length < 2) for (let k = 0; k < 30; k++) {
        const x = Math.floor(rnd(m.W * 0.2, m.W * 0.8)), y = Math.floor(rnd(m.H * 0.25, m.H * 0.75)), tt = m.t[y * m.W + x];
        if (SOLID[tt] || tt === 2 || tt === 6) continue; const px = x * T + T / 2, py = y * T + T / 2;
        if (G.ents.some(e => e.type === 'b' && e.alive && dist2(e.x, e.y, px, py) < (2.5 * T) ** 2)) continue;
        const kinds = ['heal', 'sup', 'speed', 'dmg']; G.picks.push({ k: 'orb', pw: Math.random() < 0.1 ? 'titan' : kinds[(Math.random() * kinds.length) | 0], x: px, y: py, vx: 0, vy: 0, t: 0, id: G.uid++ });
        ring(px, py, '#ffffff', 120, 0.7, 5); burst(px, py, '#ffffff', 14, 240, 0.5); break;
      }
    }
  }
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
  } else if (G.mode === 'skirmish') {
    if (G.ot && G.score[0] !== G.score[1]) return endMatch(G.score[0] > G.score[1] ? 0 : 1);
    if (G.time <= 0 && !G.net && !G.ot && G.score[0] === G.score[1]) { G.ot = 1; G.time = 30; (G.pops = G.pops || []).push({ txt: 'OVERTIME · NEXT TAKEDOWN WINS', c: '#ff8a2a', t: 0, life: 2.4, size: 40 }); AU.play('go'); G.shake = Math.max(G.shake || 0, 8); }
    if (G.score[0] >= SKIRM_GOAL || G.score[1] >= SKIRM_GOAL) return endMatch(G.score[0] > G.score[1] ? 0 : 1);
    if (G.time <= 0) return endMatch(G.score[0] > G.score[1] ? 0 : G.score[1] > G.score[0] ? 1 : -1);
  } else if (G.mode === 'ball') {
    const r = updBall(dt); if (G.over) return r;
    if (G.time <= 0 && !(G.ballP > 0)) return endMatch(G.score[0] > G.score[1] ? 0 : G.score[1] > G.score[0] ? 1 : -1);
  } else if (G.mode === 'swarm') {
    if (G.lives <= 0) return endMatch(1);
    const foes = G.ents.filter(e => e.alive && e.minion && e.team === 1).length;
    if (!foes) {
      if (G.wave >= SWARM_WAVES) return endMatch(0);
      if ((G.waveT -= dt) <= 0) swarmWave(G.wave + 1);
      else if (G.wave > 0 && !G.waveClr) { G.waveClr = 1; (G.pops = G.pops || []).push({ txt: `WAVE ${G.wave} CLEARED`, c: '#9dff3d', t: 0, life: 1.6, size: 34 }); AU.play('reveal', 2);
        for (const e of G.ents) if (e.type === 'b' && e.team === 0 && e.alive) heal(e, e.maxHp * 0.35); }
    }
    G.score = [G.wave, G.lives];
    if (G.time <= 0) return endMatch(1);
  } else if (G.mode === 'duel') {
    const dk = G.cfg && G.cfg.gaunt ? 2 : 3; if (G.score[0] >= dk || G.score[1] >= dk) return endMatch(G.score[0] > G.score[1] ? 0 : 1);
    if (G.ot && G.score[0] !== G.score[1]) return endMatch(G.score[0] > G.score[1] ? 0 : 1);
    if (G.time <= 0 && !G.ot && G.score[0] === G.score[1]) { G.ot = 1; G.time = 30; (G.pops = G.pops || []).push({ txt: 'OVERTIME · NEXT TAKEDOWN WINS', c: '#ff8a2a', t: 0, life: 2.4, size: 40 }); AU.play('go'); G.shake = Math.max(G.shake || 0, 8); }
    if (G.time <= 0) return endMatch(G.score[0] > G.score[1] ? 0 : G.score[1] > G.score[0] ? 1 : -1);
  } else if (G.mode === 'hunt') {
    // overtime: a tied bot match gets 30 more seconds and the next takedown wins it
    if (G.ot && G.score[0] !== G.score[1]) return endMatch(G.score[0] > G.score[1] ? 0 : 1);
    if (G.time <= 0 && !G.net && !G.ot && G.score[0] === G.score[1]) { G.ot = 1; G.time = 30; (G.pops = G.pops || []).push({ txt: 'OVERTIME · NEXT TAKEDOWN WINS', c: '#ff8a2a', t: 0, life: 2.4, size: 40 }); AU.play('go'); G.shake = Math.max(G.shake || 0, 8); }
    if (G.time <= 0) return endMatch(G.score[0] > G.score[1] ? 0 : G.score[1] > G.score[0] ? 1 : -1);
  } else if (G.mode === 'uplink') {
    const inZ = [0, 0]; for (const e of G.ents) if (e.type === 'b' && e.alive && !e.decoy && Math.hypot(e.x - cx, e.y - cy) < 2.4 * T && e.team < 2) inZ[e.team]++;
    G.zoneState = inZ[0] && inZ[1] ? 2 : inZ[0] ? 0 : inZ[1] ? 1 : -1;
    if (G.zoneState === 0 || G.zoneState === 1) { const tm = G.zoneState; G.prog[tm] = Math.min(100, G.prog[tm] + dt * (1.6 + 0.6 * inZ[tm])); if (G.prog[tm] >= 100) return endMatch(tm); }
    G.score = [Math.floor(G.prog[0]), Math.floor(G.prog[1])];
    if (G.time <= 0) return endMatch(G.prog[0] > G.prog[1] ? 0 : G.prog[1] > G.prog[0] ? 1 : -1);
  } else if (G.mode === 'raid') {
    if (G.boss) { G.score = [Math.round((1 - G.boss.hp / G.boss.maxHp) * 100), 0]; }
    if (G.time <= 0) return endMatch(1);
  } else if (G.mode === 'orbit') {
    const el = MODES.orbit.t - G.time;
    if (el > 15) G.ring.r = Math.max(3 * T, G.ring.r - dt * 9);
    for (const e of G.ents) if (e.type === 'b' && e.alive && Math.hypot(e.x - G.ring.x, e.y - G.ring.y) > G.ring.r) { e.voidT = (e.voidT || 0) - dt; if (e.voidT <= 0) { e.voidT = 0.5; hurt(e, 450 + el * 4, null, { noCrit: 1 }); } }
    const alive = G.ents.filter(e => e.type === 'b' && e.alive && !e.decoy);
    if (!G.me.alive) return endMatch(-2);
    if (alive.length <= 1) { G.me.place = 1; return endMatch(0); }
  }
}
// ---------- Starfall Skirmish: meteor showers ----------
// Waves fire on a fixed timetable; strike points come from the map seed and the wave number, so every
// client (host or not) drops the same meteors at the same moment. Each client only applies damage to the
// pilots it owns (hurt() is authority-gated), so this stays consistent online.
const SKIRM_GOAL = 12;
function starfall(dt) {
  if (G.over || G.cd > 0) return;
  const el = MODES.skirmish.t - G.time, n = Math.floor((el - 14) / 11);
  if (G.metEl != null && el < G.metEl - 5) G.metW = null; G.metEl = el; // a new online round restarted the clock
  if (n < 0 || n <= (G.metW == null ? -1 : G.metW)) return;
  G.metW = n; if (el - (14 + n * 11) > 1.5) return; // joined late: skip waves already gone
  const m = G.map, R = mulberry(m.seed * 977 + n * 131 + 7), cnt = Math.min(10, 5 + n), pts = [];
  for (let k = 0, tries = 0; k < cnt && tries < 200; tries++) {
    const x = (1 + R() * (m.W - 2)) * T, y = (3 + R() * (m.H - 6)) * T;
    if (solidAt(x, y) || pts.some(p => Math.hypot(p.x - x, p.y - y) < 150)) continue; pts.push({ x, y }); k++;
  }
  (G.pops = G.pops || []).push({ txt: 'STARFALL INCOMING', c: '#b4a8ff', t: 0, life: 1.4, size: 26, small: 1 }); AU.play('alarm');
  const mid = G.mid;
  pts.forEach((p, i) => {
    const dur = 1.6 + i * 0.14, r = 100;
    G.tele.push({ x: p.x, y: p.y, r, t: 0, dur, c: '#ff4f8a', met: 1 });
    setTimeout(() => { if (!G.on || G.over || G.mid !== mid) return;
      explosion(p.x, p.y, '#b4a8ff', r); explosion(p.x, p.y, '#ffd23a', r * 0.6); addP({ k: 'beam', x: p.x, y: p.y - 900, x2: p.x, y2: p.y, life: 0.28, c: '#d8d0ff', w: 46 });
      for (const e of G.ents) if (e.alive && e.type === 'b' && Math.hypot(e.x - p.x, e.y - p.y) < r + e.r * 0.5) hurt(e, 1300, null, { noCrit: 1, kb: { x: (e.x - p.x) * 3, y: (e.y - p.y) * 3 } });
      breakCrystal(p.x, p.y, r, { w: Math.random() < 0.5 ? 1 : 0 }); AU.play('meteor', 1, soundFalloff(p)); if (G.me && Math.hypot(G.me.x - p.x, G.me.y - p.y) < 6 * T) G.shake = Math.max(G.shake, 12);
      for (let j = 0; j < 5; j++) addP({ k: 'dot', x: p.x + rnd(-30, 30), y: p.y - rnd(0, 20), vx: rnd(-60, 60), vy: -rnd(60, 160), life: rnd(0.6, 1.1), c: j % 2 ? '#ffd23a' : '#b4a8ff', s: rnd(6, 10) });
    }, dur * 1000);
  });
}
function endMatch(win) {
  if (G.over) return; G.over = true; G.overT = 0; G.slowT = 1.4; if (typeof DIR !== 'undefined') DIR.final();
  const me = G.me;
  let res;
  if (G.mode === 'orbit') { const place = me.alive ? 1 : me.place || 10; res = place <= 4 ? 'win' : place >= 8 ? 'lose' : 'draw'; G.result = { res, place }; }
  else { res = win === -1 ? 'draw' : win === me.team ? 'win' : 'lose'; G.result = { res, winTeam: win }; }
  AU.play(res === 'win' ? 'win' : res === 'lose' ? 'lose' : 'beep');
  // winners celebrate, everyone else sulks (purely local flavour)
  for (const e of G.ents) if (e.type === 'b' && e.alive && !e.decoy && !e.remote) { const won = G.mode === 'orbit' ? e === G.me && res === 'win' : e.team === win; e.won = won; e.chat = { i: won ? (Math.random() < 0.5 ? 1 : 5) : 4, t: G.t, n: ((e.chat && e.chat.n) || 0) + 1 }; }
  if (res === 'win' && me) { const mid = G.mid; [0, 0.35, 0.7].forEach((d, k) => setTimeout(() => { if (G.mid !== mid || !G.on) return; for (let j = 0; j < 2; j++) { const a = (k * 2 + j) * 1.3; R3.confetti && R3.confetti(me.x + Math.cos(a) * 110, me.y + Math.sin(a) * 80); } AU.play('emote', 1 + k * 0.15); }, d * 1000)); }
  if (G.net && G.host) NET.matchOver(win);
  setTimeout(() => UI.results(), 2800);
}

// ===================== MAP GRAPHICS =====================
const MG = { floor: null, wallTop: null, wallFront: null, crystal: null, fog: [], temp: null };
// each mode is a cartoon planetoid biome: turf (a/b), rock walls (top = mossy cap, front/side = rock),
// flora (bush), glowing bulbs (spore), crystals (crys), island underside (dirt), and an accent (neon)
const THEMES = {
  hunt:    { n: 'Meadow Moon', a: '#5ccf7e', b: '#52c274', line: '#3aa25e', top: '#a6e872', front: '#a48ad8', side: '#6a55a8', neon: '#ffd23a', edge: '#3a9a5a', bush: ['#ff7ac8', '#d6489c', '#ffc8ec'], spore: '#fff27a', crys: '#5ee8ff', dirt: ['#9a6e5c', '#4a3150'] },
  rush:    { n: 'Mint Comet', a: '#8fe3ca', b: '#84d8bf', line: '#5fbfa4', top: '#fff0b0', front: '#ffa06c', side: '#c4623f', neon: '#c04dff', edge: '#4aa88e', bush: ['#a77bff', '#7046d6', '#dccbff'], spore: '#ffe14d', crys: '#ff7ad8', dirt: ['#a8706a', '#55304c'] },
  uplink:  { n: 'Frost Moon', a: '#dbeeff', b: '#cde4fb', line: '#a9c8ec', top: '#ffffff', front: '#86a3ea', side: '#4f66b4', neon: '#30f0ff', edge: '#8fb0de', bush: ['#40e0c8', '#1ea596', '#b4fff0'], spore: '#ff8a3d', crys: '#4ff0ff', dirt: ['#8494cc', '#383c78'] },
  orbit:   { n: 'Ember Dunes', a: '#ffd28c', b: '#f8c77d', line: '#e0a65e', top: '#ffeab8', front: '#e7794e', side: '#a64a33', neon: '#ff3d6e', edge: '#d99a52', bush: ['#a9e84a', '#6caf28', '#e6ffb6'], spore: '#ff4f9a', crys: '#ff5fd0', dirt: ['#c47c50', '#6a3a3c'] },
  raid:    { n: 'Forge Moon', a: '#6c5c92', b: '#63558a', line: '#4c4072', top: '#9a8ac6', front: '#54467e', side: '#2e2450', neon: '#ff8a2a', edge: '#4a3c70', bush: ['#ff7a4a', '#c8442a', '#ffc89a'], spore: '#ffd23a', crys: '#ff9a3c', dirt: ['#4c3c6a', '#1e1638'], glow: '#ff6a2a' },
  skirmish:{ n: 'Twilight Moon', a: '#8a92e6', b: '#818adf', line: '#646cc6', top: '#d2c4ff', front: '#6a58b0', side: '#3e2e7a', neon: '#8a7aff', edge: '#5a62b8', bush: ['#ffb36b', '#e0782a', '#ffe2b8'], spore: '#9dffef', crys: '#ffe14d', dirt: ['#6e5ea8', '#2a2056'] },
  duel:    { n: 'Rose Quartz Moon', a: '#f0a3c8', b: '#e898bf', line: '#c9709e', top: '#ffe0f0', front: '#b24f8a', side: '#6a2456', neon: '#ff5ab4', edge: '#c0558f', bush: ['#7ee0c0', '#3aa88a', '#d8fff0'], spore: '#fff3a0', crys: '#7dffef', dirt: ['#a8507e', '#4a1838'] },
  swarm:   { n: 'Spore Moon', a: '#9cc86a', b: '#92bf60', line: '#74a046', top: '#e0ffb0', front: '#5a8a3a', side: '#2e5220', neon: '#9dff3d', edge: '#6a9a40', bush: ['#c86ad8', '#8a3aa0', '#f0c0ff'], spore: '#d8ff6a', crys: '#ff8ad8', dirt: ['#6a5a3a', '#2a2014'] },
  ball:    { n: 'Comet Pitch', a: '#58c878', b: '#4fbd6e', line: '#3a9c58', top: '#ffe6a0', front: '#e8923a', side: '#9a4a24', neon: '#ffb43a', edge: '#3a9050', bush: ['#5ad8ff', '#2a98d0', '#c8f4ff'], spore: '#ffffff', crys: '#ffb43a', dirt: ['#a8704c', '#4a2c40'] },
  practice:{ n: 'Training Moon', a: '#79d6a2', b: '#6ecb97', line: '#4ead7a', top: '#b8f08a', front: '#8ea4dc', side: '#5a6aaa', neon: '#4dff9a', edge: '#4a9a72', bush: ['#ffb44a', '#d9822a', '#ffe0a8'], spore: '#ffffff', crys: '#7af0ff', dirt: ['#9a7a62', '#4a3a52'] },
};
const WH = 44; // wall height (2.5D)
function buildMapGfx() {
  G.miniC = null; G.mapDirty = true;
  const m = G.map, W = m.W * T, H = m.H * T, R = mulberry(m.seed * 13 + 5), th = THEMES[G.mode] || THEMES.hunt; MG.th = th;
  const c = mkCanvas(W + 160, H + 240), g = c.getContext('2d'); g.translate(80, 80);
  const isSolo = G.mode === 'orbit', INKC = '#0b0420';
  const at = (x, y) => (x < 0 || y < 0 || x >= m.W || y >= m.H) ? 3 : m.t[y * m.W + x];
  // platform thickness (2.5D slab)
  const ED = 70; let gr = g.createLinearGradient(0, H, 0, H + ED); gr.addColorStop(0, th.edge); gr.addColorStop(1, mixHex(th.edge, '#000000', 0.55));
  g.fillStyle = INKC; rr(g, -8, H - 10, W + 16, ED + 18, 18); g.fill();
  g.fillStyle = gr; rr(g, -4, H - 6, W + 8, ED + 10, 14); g.fill();
  g.fillStyle = hexA('#ffffff', 0.18); g.fillRect(0, H + 2, W, 4);
  for (let i = 0; i < Math.floor(W / 128); i++) { const x = 64 + i * 128; g.fillStyle = mixHex(th.edge, '#000000', 0.35); rr(g, x - 30, H + 18, 60, 26, 8); g.fill(); g.fillStyle = th.neon; rr(g, x - 20, H + 28, 40, 6, 3); g.fill(); }
  // ink lip around the deck
  g.fillStyle = INKC; rr(g, -6, -6, W + 12, H + 12, 14); g.fill();
  // floor: large calm 2x2 panels, soft seams, very few decals
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
    const v = m.t[y * m.W + x], px = x * T, py = y * T; if (v === 3) continue;
    const pnl = ((x >> 1) + (y >> 1)) & 1; g.fillStyle = pnl ? th.a : th.b; g.fillRect(px, py, T, T);
  }
  // panel seams + bevels on the 2x2 grid
  for (let y = 0; y < m.H; y += 2) for (let x = 0; x < m.W; x += 2) {
    const px = x * T, py = y * T, w = Math.min(2, m.W - x) * T, h = Math.min(2, m.H - y) * T;
    g.fillStyle = 'rgba(255,255,255,0.20)'; g.fillRect(px + 4, py + 4, w - 8, 3); g.fillRect(px + 4, py + 4, 3, h - 8);
    g.fillStyle = 'rgba(30,10,80,0.08)'; g.fillRect(px + 4, py + h - 7, w - 8, 3); g.fillRect(px + w - 7, py + 4, 3, h - 8);
    g.strokeStyle = hexA(th.line, 0.85); g.lineWidth = 2; g.strokeRect(px + 1, py + 1, w - 2, h - 2);
    g.strokeStyle = hexA(th.line, 0.22); g.lineWidth = 1.5; g.beginPath(); g.moveTo(px + w / 2, py + 10); g.lineTo(px + w / 2, py + h - 10); g.moveTo(px + 10, py + h / 2); g.lineTo(px + w - 10, py + h / 2); g.stroke();
    const r = R();
    if (r < 0.07) { g.fillStyle = hexA(th.line, 0.8); for (const [a2, b2] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) { g.beginPath(); g.arc(px + a2, py + b2, 3, 0, TAU); g.fill(); } }
    else if (r < 0.11) { g.fillStyle = hexA(th.line, 0.55); rr(g, px + w / 2 - 22, py + h / 2 - 5, 44, 10, 5); g.fill(); g.fillStyle = hexA(th.neon, 0.55); rr(g, px + w / 2 - 16, py + h / 2 - 2, 32, 4, 2); g.fill(); }
  }
  // soft lighting: bright centre, gently shaded edges
  { const lg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.15, W / 2, H / 2, Math.max(W, H) * 0.72); lg.addColorStop(0, 'rgba(255,255,255,0.16)'); lg.addColorStop(0.6, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(30,10,90,0.22)'); g.fillStyle = lg; g.fillRect(0, 0, W, H); }
  // neon trim around the deck
  g.strokeStyle = hexA(th.neon, 0.9); g.lineWidth = 4; g.strokeRect(6, 6, W - 12, H - 12); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.5; g.strokeRect(6, 6, W - 12, H - 12);
  // team zones
  if (false) for (const [tm, y0] of [[0, H - 4 * T], [1, 0]]) {
    const col = tm === 0 ? '#3aa0ff' : '#ff3d6e'; g.fillStyle = hexA(col, 0.16); g.fillRect(0, y0, W, 4 * T);
    g.save(); g.beginPath(); g.rect(0, y0, W, 4 * T); g.clip(); g.strokeStyle = hexA(col, 0.12); g.lineWidth = 14; for (let i = -10; i < W / 40 + 10; i++) { g.beginPath(); g.moveTo(i * 40, y0); g.lineTo(i * 40 + 4 * T, y0 + 4 * T); g.stroke(); } g.restore();
    const ly = tm === 0 ? y0 : y0 + 4 * T; g.strokeStyle = INKC; g.lineWidth = 7; g.beginPath(); g.moveTo(0, ly); g.lineTo(W, ly); g.stroke(); g.strokeStyle = col; g.lineWidth = 4; g.setLineDash([22, 14]); g.stroke(); g.setLineDash([]);
  }
  // centre emblem: thin holo ring
  const cx = W / 2, cy = H / 2;
  g.fillStyle = hexA('#ffffff', 0.12); g.beginPath(); g.arc(cx, cy, 140, 0, TAU); g.fill();
  g.strokeStyle = hexA(th.line, 0.9); g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 140, 0, TAU); g.stroke(); g.strokeStyle = hexA(th.neon, 0.85); g.lineWidth = 2.5; g.stroke();
  g.strokeStyle = hexA('#ffffff', 0.4); g.lineWidth = 2; g.setLineDash([10, 14]); g.beginPath(); g.arc(cx, cy, 112, 0, TAU); g.stroke(); g.setLineDash([]);
  for (let i = 0; i < 4; i++) { const a2 = i / 4 * TAU + Math.PI / 4; g.fillStyle = hexA(th.neon, 0.9); g.beginPath(); g.arc(cx + Math.cos(a2) * 140, cy + Math.sin(a2) * 140, 4, 0, TAU); g.fill(); }
  // void holes: show space below, with a cartoon depth wall on the far edge
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
    if (m.t[y * m.W + x] !== 3) continue; const px = x * T, py = y * T; g.clearRect(px, py, T, T);
  }
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
    if (m.t[y * m.W + x] !== 3) continue; const px = x * T, py = y * T;
    if (at(x, y - 1) !== 3) { const gg = g.createLinearGradient(0, py, 0, py + 46); gg.addColorStop(0, th.edge); gg.addColorStop(1, hexA(th.edge, 0)); g.fillStyle = gg; g.fillRect(px, py, T, 46); }
    g.fillStyle = INKC;
    if (at(x, y - 1) !== 3) g.fillRect(px - 2, py - 2, T + 4, 5);
    if (at(x, y + 1) !== 3) g.fillRect(px - 2, py + T - 3, T + 4, 5);
    if (at(x - 1, y) !== 3) g.fillRect(px - 2, py - 2, 5, T + 4);
    if (at(x + 1, y) !== 3) g.fillRect(px + T - 3, py - 2, 5, T + 4);
  }
  // baked soft wall shadows (light from the top-left)
  g.fillStyle = 'rgba(30,12,90,0.26)';
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (m.t[y * m.W + x] === 1) { rr(g, x * T + 10, y * T + 8, T, T, 12); g.fill(); }
  MG.floor = c; MG.floors = {};
  MG.strips = [null, null];
  // crystal sprite (cartoon, breakable)
  const cr = mkCanvas(T + 20, T + 50), cg = cr.getContext('2d'); cg.translate((T + 20) / 2, T + 40);
  cg.fillStyle = 'rgba(30,12,90,0.25)'; cg.beginPath(); cg.ellipse(4, -2, 32, 11, 0, 0, TAU); cg.fill();
  const CR = [[-17, 44, 11, -0.25], [17, 48, 11, 0.22], [0, 66, 14, 0]];
  for (const pass of [0, 1]) for (const [ox, h, w, lean] of CR) {
    cg.save(); cg.translate(ox, -4); cg.rotate(lean);
    cg.beginPath(); cg.moveTo(-w, 0); cg.lineTo(-w, -h * 0.72); cg.lineTo(0, -h); cg.lineTo(w, -h * 0.72); cg.lineTo(w, 0); cg.closePath();
    if (!pass) { cg.lineJoin = 'round'; cg.strokeStyle = '#0b0420'; cg.lineWidth = 7; cg.stroke(); }
    else {
      const cgr = cg.createLinearGradient(-w, 0, w, 0); cgr.addColorStop(0, '#9ff6ff'); cgr.addColorStop(0.5, '#4fd2ff'); cgr.addColorStop(1, '#2a7ee0'); cg.fillStyle = cgr; cg.fill();
      cg.fillStyle = 'rgba(255,255,255,0.75)'; cg.beginPath(); cg.moveTo(-w + 3, -4); cg.lineTo(-w + 3, -h * 0.7); cg.lineTo(-1, -h + 6); cg.lineTo(-w * 0.2, -h * 0.65); cg.lineTo(-w * 0.2, -4); cg.closePath(); cg.fill();
      cg.strokeStyle = 'rgba(20,60,140,0.5)'; cg.lineWidth = 2; cg.beginPath(); cg.moveTo(w * 0.35, -4); cg.lineTo(w * 0.35, -h * 0.7); cg.stroke();
    }
    cg.restore();
  }
  MG.crystal = cr;
  // temp wall
  const tw = mkCanvas(T + 8, T + WH + 8), tg = tw.getContext('2d'); tg.translate(4, 4);
  tg.fillStyle = INKC; rr(tg, -3, -3, T + 6, T + WH + 6, 12); tg.fill();
  tg.fillStyle = 'rgba(125,255,239,0.55)'; rr(tg, 0, 0, T, T, 10); tg.fill(); tg.fillStyle = 'rgba(60,190,200,0.75)'; rr(tg, 0, T - 10, T, WH + 10, 10); tg.fill();
  tg.fillStyle = 'rgba(255,255,255,0.5)'; rr(tg, 6, 5, T - 12, 6, 3); tg.fill(); for (let i = 0; i < 4; i++) { tg.fillStyle = 'rgba(255,255,255,0.18)'; tg.fillRect(6, 18 + i * 12, T - 12, 3); }
  MG.temp = tw;
  // bushes: clean merged hedges, drawn in three passes (ink, body, highlight) so neighbours fuse into one shape
  const BW = T + 16, BH = T + 26, mk = (fn) => { const f = mkCanvas(BW + 16, BH + 28), q = f.getContext('2d'); q.translate((BW + 16) / 2, BH + 10); fn(q); return f; };
  const BUMPS = [[-BW * 0.3, 15], [0, 18], [BW * 0.3, 15]];
  const mound = (q, grow) => { const w = BW / 2 + grow, top = -BH + 10 - grow; q.beginPath(); rr(q, -w, top, w * 2, BH - 6 + grow * 2, 22 + grow); q.fill(); for (const [bx, br] of BUMPS) { q.beginPath(); q.arc(bx, top + 4, br + grow, 0, TAU); q.fill(); } };
  MG.bush = {
    ink: mk(q => { q.fillStyle = 'rgba(20,10,60,0.22)'; q.beginPath(); q.ellipse(8, 2, BW / 2 + 6, 13, 0, 0, TAU); q.fill(); q.fillStyle = INKC; mound(q, 4); }),
    body: mk(q => { const gr2 = q.createLinearGradient(0, -BH, 0, -BH * 0.45); gr2.addColorStop(0, mixHex(th.bush[0], '#ffffff', 0.16)); gr2.addColorStop(1, th.bush[0]); q.fillStyle = gr2; mound(q, 0); }),
    flat: mk(q => { q.fillStyle = th.bush[0]; mound(q, 0); }),
    dark: mk(q => { q.save(); q.fillStyle = th.bush[1]; q.beginPath(); q.rect(-BW, -22, BW * 2, 40); q.clip(); mound(q, 0); q.restore(); q.fillStyle = hexA(th.bush[1], 0.45); q.beginPath(); q.rect(-BW, -34, BW * 2, 12); q.clip(); }),
    hi: [0, 1].map(v => mk(q => {
      q.fillStyle = hexA(th.bush[2], 0.8); for (const [bx, br] of BUMPS) { q.beginPath(); q.ellipse(bx - br * 0.25, -BH + 8, br * 0.5, br * 0.26, -0.2, 0, TAU); q.fill(); }
      q.strokeStyle = hexA(th.bush[1], 0.5); q.lineWidth = 3; q.lineCap = 'round';
      q.beginPath(); q.arc(-12 + v * 16, -BH * 0.45, 11, 0.5, 1.5); q.stroke(); q.beginPath(); q.arc(14 - v * 22, -BH * 0.25, 9, 0.4, 1.4); q.stroke();
    })),
  };
  MG.bush.lo = [0, 1].map(v => mk(q => { q.fillStyle = hexA(th.bush[2], 0.35); for (const [bx, by, br] of v ? [[-16, -BH * 0.62, 8], [-6, -BH * 0.66, 7], [12, -BH * 0.36, 7]] : [[14, -BH * 0.6, 8], [22, -BH * 0.56, 6], [-14, -BH * 0.3, 7]]) { q.beginPath(); q.arc(bx, by, br, 0, TAU); q.fill(); } q.strokeStyle = hexA(th.bush[1], 0.45); q.lineWidth = 3; q.lineCap = 'round'; q.beginPath(); q.arc(-14 + v * 20, -BH * 0.5, 10, 0.5, 1.5); q.stroke(); q.beginPath(); q.arc(16 - v * 24, -BH * 0.22, 9, 0.4, 1.4); q.stroke(); }));
  MG.fog = [MG.bush.body];
  if (R3.ok) R3.buildWorld();
}
// merged 2.5D wall blocks, one strip per row (built lazily per camera orientation)
function wallStrips(flip) {
  if (MG.strips[flip ? 1 : 0]) return MG.strips[flip ? 1 : 0];
  const m = G.map, th = MG.th, INKC = '#0b0420', out = [];
  const isW = (x, y) => { if (flip) { x = m.W - 1 - x; y = m.H - 1 - y; } return x >= 0 && y >= 0 && x < m.W && y < m.H && m.t[y * m.W + x] === 1; };
  for (let y = 0; y < m.H; y++) {
    let x0 = 99999, x1 = -1; for (let x = 0; x < m.W; x++) if (isW(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    if (x1 < 0) continue;
    const P = 10, ox = x0 * T - P, oy = y * T - WH - P, c = mkCanvas((x1 - x0 + 1) * T + P * 2, T + WH + P * 2), g = c.getContext('2d'); g.translate(-ox, -oy);
    const py = y * T, E = 9;
    // ink silhouette
    g.fillStyle = INKC;
    for (let x = x0; x <= x1; x++) if (isW(x, y)) { const px = x * T, fb = !isW(x, y + 1); rr(g, px - 3.5 - (isW(x - 1, y) ? E : 0), py - WH - 3.5 - (isW(x, y - 1) ? E : 0), T + 7 + (isW(x - 1, y) ? E : 0) + (isW(x + 1, y) ? E : 0), T + 7 + (isW(x, y - 1) ? E : 0) - (fb ? 0 : WH), 12); g.fill(); }
    // front faces
    for (let x = x0; x <= x1; x++) if (isW(x, y) && !isW(x, y + 1)) {
      const px = x * T, l = isW(x - 1, y) ? E : 0, r = isW(x + 1, y) ? E : 0, fy = py + T - WH - 12;
      const gr = g.createLinearGradient(0, fy, 0, py + T); gr.addColorStop(0, th.front); gr.addColorStop(1, th.side); g.fillStyle = gr; rr(g, px - l, fy, T + l + r, WH + 12, 9); g.fill();
      g.fillStyle = hexA('#000000', 0.16); g.fillRect(px - l, py + T - 9, T + l + r, 6);
      if (!l) { g.fillStyle = hexA(INKC, 0.55); rr(g, px + 10, py + T - WH + 16, 18, 6, 3); g.fill(); g.fillStyle = th.neon; rr(g, px + 11, py + T - WH + 17, 16, 4, 2); g.fill(); }
      g.fillStyle = hexA(INKC, 0.35); g.fillRect(px + T - 1.5, fy + 14, 2, WH - 14);
    }
    // top faces
    for (let x = x0; x <= x1; x++) if (isW(x, y)) {
      const px = x * T, l = isW(x - 1, y) ? E : 0, r = isW(x + 1, y) ? E : 0, u = isW(x, y - 1) ? E : 0, d = isW(x, y + 1) ? E : 0, ty = py - WH;
      const gr = g.createLinearGradient(0, ty, 0, ty + T); gr.addColorStop(0, mixHex(th.top, '#ffffff', 0.25)); gr.addColorStop(1, th.top); g.fillStyle = gr; rr(g, px - l, ty - u, T + l + r, T + u + d, 11); g.fill();
      if (!u) { g.fillStyle = 'rgba(255,255,255,0.55)'; rr(g, px + 6 - (l ? 6 : 0), ty + 5, T - 12 + (l ? 6 : 0) + (r ? 6 : 0), 5, 2.5); g.fill(); }

    }
    out.push({ y, c, ox, oy });
  }
  return (MG.strips[flip ? 1 : 0] = out);
}

// ---------- ORBITAL CACHE: once a timed match passes its midpoint a supply pod streaks down from orbit. It slams into
// the arena (shattering cover, flattening anyone under it), then sits open: the first pilot to reach it is OVERCHARGED,
// with a full Super, a big heal, and 10 s of extra damage and speed. The host (or the solo game) decides where it lands
// and who claims it; guests ask for it through their presence and apply the reward to themselves.
const OC_FALL = 4.2, OC_LIFE = 24, OC_R = 60, OC_BLAST = 1.9 * T;
function ocOn() { return G.mode === 'hunt' || G.mode === 'rush' || G.mode === 'uplink' || G.mode === 'skirmish' || G.mode === 'duel'; }
function ocSpot() {
  const m = G.map; let best = null, bs = -1;
  for (let k = 0; k < 60; k++) {
    const x = Math.floor(rnd(m.W * 0.22, m.W * 0.78)), y = Math.floor(rnd(m.H * 0.3, m.H * 0.7)), tt = m.t[y * m.W + x];
    if (SOLID[tt] || tt === 2 || tt === 3 || tt === 6) continue; const px = x * T + T / 2, py = y * T + T / 2;
    // fair: about as far from each team's spawn, and not right on top of anyone
    let d0 = 1e9, d1 = 1e9; for (const e of G.ents) if (e.type === 'b' && e.spawn) { const d = Math.hypot(e.spawn.x - px, e.spawn.y - py); if (e.team === 0) d0 = Math.min(d0, d); else d1 = Math.min(d1, d); }
    const fair = d0 < 1e9 && d1 < 1e9 ? -Math.abs(d0 - d1) : 0, crowd = G.ents.some(e => e.type === 'b' && e.alive && dist2(e.x, e.y, px, py) < (2 * T) ** 2) ? -400 : 0, sc = fair + crowd + Math.random() * 60;
    if (sc > bs) { bs = sc; best = { x: px, y: py }; }
  }
  return best;
}
function ocClaim(c, e, pr) { c.ph = 2; c.t = 0; c.n = e.name; c.tm = e.team; c.pr = pr; }
function ocTarget(c) {
  if (G.net && c.pr && c.pr === NET.myPeer) return G.me;
  return G.ents.find(x => x.type === 'b' && !x.decoy && x.name === c.n && x.team === c.tm) || null;
}
function cacheTick(dt) {
  if (!ocOn() || !G.map) return; const auth = !G.net || G.host; let c = G.oc;
  if (auth && !c && !G.ocDone && !G.over && G.time <= MODES[G.mode].t * 0.55 && G.time > 35) { const s = ocSpot(); G.ocDone = 1; if (s) c = G.oc = { id: G.uid++, x: s.x, y: s.y, ph: 0, t: 0, n: '', tm: -1, pr: '' }; }
  if (!c) return;
  c.t += dt;
  if (auth) {
    if (c.ph === 0 && c.t >= OC_FALL) { c.ph = 1; c.t = 0; }
    else if (c.ph === 1 && c.t > 0.5) {
      if (c.t > OC_LIFE || G.over) { c.ph = 3; c.t = 0; }
      else for (const e of G.ents) if (e.type === 'b' && e.alive && !e.decoy && !e.minion && !e.remote && !e.pending && dist2(e.x, e.y, c.x, c.y) < OC_R * OC_R) { ocClaim(c, e, G.net ? (e === G.me ? NET.myPeer : 'b:' + e.id) : 'id:' + e.id); break; }
    } else if (c.ph >= 2 && c.t > 3) { G.oc = null; return; }
  }
  // every machine reacts to the phase changes it sees (the host's own changes included)
  if (c.seen !== c.ph) { const was = c.seen; c.seen = c.ph;
    if (was == null && c.ph === 0) ocInbound(c);
    if (c.ph >= 1 && (was === 0 || (was == null && c.ph === 1 && c.t < 0.5))) ocLand(c);
    if (c.ph === 2 && !(was == null && c.t > 0.6)) ocClaimed(c);
    if (c.ph === 3) { burst(c.x, c.y, '#8a7aa0', 16, 200, 0.6); ring(c.x, c.y, '#8a7aa0', 90, 0.5, 5); }
  }
  // a guest standing on the open pod asks the host for it
  G.ocReq = !auth && c.ph === 1 && G.me && G.me.alive && dist2(G.me.x, G.me.y, c.x, c.y) < OC_R * OC_R ? c.id : 0;
}
function ocInbound(c) {
  (G.pops = G.pops || []).push({ txt: 'ORBITAL CACHE INBOUND', sub: 'Reach it first to OVERCHARGE', c: '#ffd23a', t: 0, life: 2.4, size: 34 });
  AU.play('alarm'); G.tele.push({ x: c.x, y: c.y, r: OC_BLAST, t: Math.min(c.t, OC_FALL - 0.2), dur: OC_FALL, c: '#ffb43a' });
}
function ocLand(c) {
  explosion(c.x, c.y, '#ffd23a', OC_BLAST * 1.1); explosion(c.x, c.y, '#ff7a2a', OC_BLAST * 0.7); flash(c.x, c.y, '#ffd23a', 220, 1.6);
  if (R3.chunks) R3.chunks(c.x, c.y, 0.3, ['#ffd23a', '#ff8a2a', '#3a2a4a'], 14, 1.3, 0.18, 0);
  for (let j = 0; j < 10; j++) addP({ k: 'smoke', x: c.x + rnd(-60, 60), y: c.y + rnd(-40, 40), vx: rnd(-140, 140), vy: rnd(-120, 40), life: rnd(0.8, 1.4), c: '#6a5a7a', s: rnd(18, 30) });
  AU.play('meteor', 0.8, soundFalloff(c)); AU.play('explode', 0.7, soundFalloff(c));
  if (G.me && Math.hypot(G.me.x - c.x, G.me.y - c.y) < 8 * T) G.shake = Math.max(G.shake || 0, 16);
  for (const e of G.ents) if (e.alive && e.type === 'b' && e.auth && Math.hypot(e.x - c.x, e.y - c.y) < OC_BLAST + e.r * 0.5) hurt(e, 1400, null, { noCrit: 1, kb: { x: (e.x - c.x) * 4, y: (e.y - c.y) * 4 } });
  if (!G.net || G.host) breakCrystal(c.x, c.y, OC_BLAST, { w: 6 });
}
function ocClaimed(c) {
  const e = ocTarget(c), me = G.me, mine = e && e === me, ally = me && c.tm === me.team;
  if (e) { e.st.ocT = 10; ring(e.x, e.y, '#ffd23a', 160, 0.6, 10); burst(e.x, e.y, '#ffd23a', 26, 360, 0.7);
    if (e.auth) { e.sup = 1; heal(e, e.maxHp * 0.6); e.st.buff = Math.max(e.st.buff || 0, 10); e.st.haste = Math.max(e.st.haste || 0, 6); } }
  ring(c.x, c.y, '#ffffff', 260, 0.7, 14); burst(c.x, c.y, '#ffd23a', 30, 420, 0.8); if (R3.wave) R3.wave(c.x, c.y, 0.6, 0.4, 0.7); if (R3.gblast) R3.gblast(c.x, c.y, 320, 1.1);
  (G.pops = G.pops || []).push(mine ? { txt: 'OVERCHARGED!', sub: 'Super ready · +damage · +speed', c: '#ffd23a', t: 0, life: 2, size: 44 } : { txt: (c.n || 'A pilot') + ' OVERCHARGED', c: ally ? '#3aa0ff' : '#ff3d6e', t: 0, life: 1.6, size: 24, small: 1 });
  AU.play(mine ? 'od' : 'reveal', mine ? 1 : 1.4); if (mine) G.shake = Math.max(G.shake || 0, 8);
}
