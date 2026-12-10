// ===================== TITAN RAID (co-op boss mode) =====================
const TITANS = [
  { n: 'Colossus-9', c1: '#ff3d6e', c2: '#ffd23a', c3: '#5a1030' },
  { n: 'Nebula Warden', c1: '#a05bff', c2: '#7dffef', c3: '#2a1260' },
  { n: 'Starforge', c1: '#ff8a2a', c2: '#fff27a', c3: '#5a2a08' },
  { n: 'Void Leviathan', c1: '#3aa0ff', c2: '#ff3df2', c3: '#0a2a60' },
  { n: 'Quasar Prime', c1: '#4dff9a', c2: '#ffffff', c3: '#0a4a30' },
];
const RAID_PAT = [['ring', 'fan', 'slam', 'fan'], ['ring', 'laser', 'spiral', 'slam', 'summon', 'fan'], ['laser', 'spiral', 'rain', 'ring', 'summon', 'slam', 'fan']];

function mkTitan(x, y, tier) {
  const tt = TITANS[tier % TITANS.length], hp = Math.round(60000 * (1 + tier * 0.22));
  return {
    type: 'boss', id: 'titan', team: 1, name: tt.n + (tier ? ' Mk.' + (tier + 1) : ''), def: { name: tt.n, role: 'Titan', id: 'titan' },
    x, y, home: { x, y }, vx: 0, vy: 0, r: 62, hp, maxHp: hp, alive: true, auth: true, st: {}, q: [], hist: [],
    tier, c1: tt.c1, c2: tt.c2, c3: tt.c3, phase: 1, atkT: 3.2, seq: 0, aim: Math.PI / 2, lasers: [], tq: [], touchT: 0,
    dm: 1 + tier * 0.1, kills: 0, deaths: 0, dmgDone: 0, flashT: 0, revealT: 0, mv: 0, z: 0, lvl: 1, skin: 0, roar: 0,
  };
}
function raidPlayers() { return G.ents.filter(e => e.type === 'b' && e.alive && e.team === 0 && !e.decoy); }
function raidLater(b, dt, fn) { b.tq.push({ t: dt, fn }); }
function bossShot(b, a, sp, o = {}) {
  addProj(Object.assign({ owner: b, team: 1, col: b.c1, c1: b.c2, ch: 0, x: b.x + Math.cos(a) * 54, y: b.y - 24 + Math.sin(a) * 40, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 13, dmg: Math.round(480 * b.dm), life: 2.6, kind: 'orb', boss: 1 }, o));
}
function bossRoar(b, ph) {
  b.phase = ph; b.roar = 1.6; b.atkT = 1.8; b.lasers.length = 0;
  (G.pops = G.pops || []).push({ txt: ph === 2 ? 'PHASE 2 · OVERCLOCKED' : 'FINAL PHASE · ENRAGED', c: b.c1, t: 0, life: 2, size: 34 });
  AU.play('od'); AU.play('explode', 0.6, 1); G.shake = Math.max(G.shake, 18); G.hitstop = 0.12;
  for (let i = 0; i < 3; i++) raidLater(b, i * 0.12, () => ring(b.x, b.y, i ? b.c2 : b.c1, 260 + i * 90, 0.6, 10));
  for (const p of raidPlayers()) { if (!p.auth) continue; const d = Math.hypot(p.x - b.x, p.y - b.y) || 1; if (d < 5 * T) { p.kbx = (p.kbx || 0) + (p.x - b.x) / d * 500; p.kby = (p.kby || 0) + (p.y - b.y) / d * 500; } }
  if (b.auth) bossSummon(b, ph === 3 ? 3 : 2);
}
function bossTick(b, dt) {
  b.flashT -= dt; b.revealT = 1; b.roar = Math.max(0, b.roar - dt);
  for (let i = b.tq.length - 1; i >= 0; i--) { const q = b.tq[i]; q.t -= dt; if (q.t <= 0) { b.tq.splice(i, 1); q.fn(); } }
  const ps = raidPlayers();
  // contact zap (each machine applies it to the pilots it controls)
  b.touchT -= dt;
  if (b.touchT <= 0 && !G.over) for (const p of ps) { if (!p.auth) continue; const d = Math.hypot(p.x - b.x, p.y - b.y); if (d < b.r + 30) { b.touchT = 0.5; hurt(p, 320 * b.dm, b, { kb: { x: (p.x - b.x) / (d || 1) * 260, y: (p.y - b.y) / (d || 1) * 260 } }); zapFx(b, p, b.c2); } }
  // lasers
  for (let i = b.lasers.length - 1; i >= 0; i--) {
    const L = b.lasers[i]; L.t += dt; if (L.t > L.warm) L.a += L.spin * dt;
    if (L.t > L.warm) {
      const sx = b.x, sy = b.y - 24; let len = 13 * T; for (let d = 60; d < len; d += 16) if (blockAt(sx + Math.cos(L.a) * d, sy + Math.sin(L.a) * d + 24)) { len = d; break; } L.len = len;
      L.tick -= dt; if (L.tick <= 0) { L.tick = 0.12; for (const p of ps) { if (!p.auth) continue; const px = p.x - sx, py = p.y - 24 - sy, al = px * Math.cos(L.a) + py * Math.sin(L.a); if (al < 0 || al > len) continue; if (Math.abs(-px * Math.sin(L.a) + py * Math.cos(L.a)) < 26 + p.r) hurt(p, 230 * b.dm, b, { noCrit: 1 }); } }
      if (Math.random() < 0.5) addP({ k: 'dot', x: sx + Math.cos(L.a) * len, y: sy + Math.sin(L.a) * len, vx: rnd(-90, 90), vy: rnd(-160, -40), life: 0.4, c: b.c2, s: 12 });
    } else L.len = 13 * T;
    if (L.t > L.warm + L.dur) b.lasers.splice(i, 1);
  }
}
function updBoss(b, dt) {
  if (!b.alive) return;
  bossTick(b, dt);
  if (G.over || !b.auth) return;
  const f = b.hp / b.maxHp, ph = f > 0.66 ? 1 : f > 0.33 ? 2 : 3;
  if (ph > b.phase) bossRoar(b, ph);
  // movement: hover between home and the nearest pilot
  const ps = raidPlayers(); let tgt = null, bd = 1e12;
  for (const p of ps) { const d = dist2(p.x, p.y, b.x, b.y) - (p === G.me ? 0 : 1e4); if (d < bd) { bd = d; tgt = p; } }
  b.tgt = tgt;
  if (tgt) {
    let gx = lerp(b.home.x, tgt.x, 0.4), gy = lerp(b.home.y, tgt.y, 0.4); const hd = Math.hypot(gx - b.home.x, gy - b.home.y), mx = 4.2 * T;
    if (hd > mx) { gx = b.home.x + (gx - b.home.x) / hd * mx; gy = b.home.y + (gy - b.home.y) / hd * mx; }
    const d = Math.hypot(gx - b.x, gy - b.y), sp = (60 + ph * 22) * (b.roar > 0 ? 0 : 1);
    b.vx = lerp(b.vx, d > 10 ? (gx - b.x) / d * sp : 0, dt * 3); b.vy = lerp(b.vy, d > 10 ? (gy - b.y) / d * sp : 0, dt * 3);
    let ta = Math.atan2(tgt.y - b.y, tgt.x - b.x), da = Math.atan2(Math.sin(ta - b.aim), Math.cos(ta - b.aim)); b.aim += clamp(da, -dt * 4, dt * 4);
  }
  b.x = clamp(b.x + b.vx * dt, 2 * T, (G.map.W - 2) * T); b.y = clamp(b.y + b.vy * dt, 2 * T, (G.map.H - 2) * T); b.mv = Math.min(1, Math.hypot(b.vx, b.vy) / 60);
  // attack cycle
  b.atkT -= dt;
  if (b.atkT <= 0 && b.roar <= 0) {
    const pats = RAID_PAT[ph - 1], k = pats[b.seq++ % pats.length];
    b.atkT = [2.5, 2.1, 1.6][ph - 1] + (k === 'laser' ? 1.6 : k === 'spiral' ? 1.2 : 0);
    bossAttack(b, k, ph, tgt);
  }
}
// The host decides each attack as a small event; every machine (host and clients) plays it the same way.
const BOSS_K = ['ring', 'fan', 'slam', 'rain', 'laser', 'spiral', 'summon'];
function bossAttack(b, k, ph, tgt) {
  const ps = raidPlayers(), ev = { k, ph, a: 0, d: 1, tid: tgt ? tgt.id : '', sp: [] };
  if (k === 'ring') ev.a = G.t % TAU;
  else if (k === 'laser') { ev.a = tgt ? Math.atan2(tgt.y - b.y, tgt.x - b.x) : 0; ev.d = Math.random() < 0.5 ? 1 : -1; }
  else if (k === 'slam' || k === 'rain') {
    for (const p of ps) ev.sp.push(Math.round(p.x + (p.vx || 0) * 0.5), Math.round(p.y + (p.vy || 0) * 0.5));
    if (k === 'rain') for (let i = 0; i < 6; i++) { const a = rnd(0, TAU), r = rnd(1.5, 6) * T; ev.sp.push(Math.round(b.x + Math.cos(a) * r), Math.round(b.y + Math.sin(a) * r)); }
  }
  if (k === 'summon') bossSummon(b, ph === 3 ? 3 : 2); else bossExec(b, ev);
  if (G.net && G.host) NET.bossEv(ev);
}
function bossExec(b, ev) {
  const k = ev.k, ph = clamp(ev.ph | 0, 1, 3);
  if (k === 'ring') {
    const n = 14 + ph * 4;
    for (let w = 0; w < ph; w++) raidLater(b, w * 0.38, () => { if (!b.alive) return; const o = w * Math.PI / n + ev.a; for (let i = 0; i < n; i++) bossShot(b, o + i / n * TAU, 400 + w * 40); AU.play('wave', 0.8, 0.6); ring(b.x, b.y - 30, b.c1, 120, 0.3, 6); });
  } else if (k === 'fan') {
    for (let v = 0; v < 2 + ph; v++) raidLater(b, v * 0.26, () => { if (!b.alive) return; const tgt = G.ents.find(e => e.id === ev.tid && e.alive) || raidPlayers()[0]; if (!tgt) return; const a0 = Math.atan2(tgt.y - b.y, tgt.x - b.x); for (let i = -2; i <= 2; i++) bossShot(b, a0 + i * 0.16, 640, { r: 11, dmg: Math.round(420 * b.dm), col: b.c2, c1: '#ffffff' }); AU.play('burst', 0.7, 0.6); addP({ k: 'mflash', x: b.x + Math.cos(a0) * 60, y: b.y - 24 + Math.sin(a0) * 44, a: a0, life: 0.12, c: b.c2, s: 40 }); });
  } else if (k === 'slam' || k === 'rain') {
    const sp = Array.isArray(ev.sp) ? ev.sp.slice(0, 30) : [];
    for (let i = 0; i + 1 < sp.length; i += 2) { const s = { x: +sp[i] || 0, y: +sp[i + 1] || 0 }, j = i / 2, r = k === 'rain' ? 95 : 120, dur = 1.15 + j * (k === 'rain' ? 0.12 : 0.05);
      G.tele.push({ x: s.x, y: s.y, r, t: 0, dur, c: b.c1 });
      raidLater(b, dur, () => { if (!b.alive) return; explosion(s.x, s.y, b.c1, r); addP({ k: 'beam', x: s.x, y: s.y - 900, x2: s.x, y2: s.y, life: 0.3, c: b.c2, w: 40 }); aoe(s.x, s.y, r, Math.round(1250 * b.dm), b, 1, b.c1, { kb: 320, crystal: 1 }); AU.play('explode', 1.2, 0.8); G.shake = Math.max(G.shake, 9); }); }
    AU.play('charge', 0.6);
  } else if (k === 'laser') {
    const n = ph >= 3 ? 3 : 2, dir = ev.d < 0 ? -1 : 1;
    for (let i = 0; i < n; i++) b.lasers.push({ a: ev.a + i * TAU / n + 0.5 * dir, spin: dir * (0.7 + ph * 0.1), t: 0, warm: 1.0, dur: 2.6, tick: 0, len: 13 * T });
    AU.play('charge', 0.5); raidLater(b, 1.0, () => { AU.play('beam', 0.5); G.shake = Math.max(G.shake, 6); });
  } else if (k === 'spiral') {
    const n = 30, arms = ph + 1;
    for (let i = 0; i < n; i++) raidLater(b, i * 0.08, () => { if (!b.alive) return; for (let j = 0; j < arms; j++) bossShot(b, i * 0.33 + j * TAU / arms, 360, { r: 11, life: 3 }); if (i % 3 === 0) AU.play('bolt', 0.6, 0.35); });
  }
}
function bossSummon(b, n) {
  const alive = G.ents.filter(e => e.minion && e.alive).length; n = Math.min(n, 4 - alive); if (n <= 0) return;
  const pool = BRAWLERS.filter(d => d.role !== 'Support' && d.role !== 'Tank');
  for (let i = 0; i < n; i++) {
    const a = Math.PI / 2 + (i - (n - 1) / 2) * 0.9, x = b.x + Math.cos(a) * 110, y = b.y + Math.sin(a) * 110;
    const d = pool[(Math.random() * pool.length) | 0], m = mkBrawler(d, { id: 'm:' + (G.net ? NET.hn : 0) + ':' + (G.uid++), team: 1, lvl: clamp(1 + b.tier, 1, 9), x, y, name: 'Titan Spawn', skin: 0 });
    m.maxHp = m.hp = Math.round(m.maxHp * 0.45); m.dmgMul *= 0.6; m.minion = true; m.bot = mkAI(m, 0.45 + b.tier * 0.04); m.st.spawnProt = 0.6;
    if (solidAt(m.x, m.y)) { m.x = b.x; m.y = b.y; }
    G.ents.push(m); spawnBeam(m); flash(x, y - 30, b.c1, 90, 0.4);
  }
  AU.play('tech', 0.7); (G.pops = G.pops || []).push({ txt: 'SPAWNS INCOMING', c: b.c2, t: 0, life: 1.1, size: 24, small: 1 });
}
function bossDown(b) {
  b.alive = false; b.hp = 0; G.hitstop = 0.18; G.shake = 34; AU.play('explode', 0.5, 1);
  for (let i = 0; i < 9; i++) setTimeout(() => { explosion(b.x + rnd(-80, 80), b.y - 40 + rnd(-70, 50), i % 2 ? b.c1 : b.c2, 90 + i * 10); AU.play('explode', 0.7 + i * 0.05, 0.9); G.shake = Math.max(G.shake, 14); }, i * 110);
  for (let i = 0; i < 3; i++) setTimeout(() => ring(b.x, b.y, ['#ffffff', b.c1, b.c2][i], 300 + i * 160, 0.8, 14), 300 + i * 150);
  for (let i = 0; i < 40; i++) { const a = rnd(0, TAU), v = rnd(200, 700); addP({ k: 'conf', x: b.x, y: b.y - 60, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 300, life: rnd(1.2, 2.2), c: [b.c1, b.c2, '#ffffff', '#ffd23a'][i % 4], s: rnd(6, 11), rot: rnd(0, 6), vr: rnd(-8, 8), drag: 1.6 }); }
  for (const e of G.ents) if (e.minion && e.alive) { e.alive = false; explosion(e.x, e.y - 20, b.c1, 60); }
  b.lasers.length = 0; b.tq.length = 0; G.tele.length = 0; for (const p of G.projs) if (p.owner === b) { p.life = -1; p.vx = p.vy = 0; p.r = 0; }
  (G.pops = G.pops || []).push({ txt: 'TITAN DOWN!', c: '#ffd23a', t: 0, life: 2.4, size: 54 });
  pushFeed(G.me, b); endMatch(0);
}
function updTele(dt) { if (!G.tele) return; for (let i = G.tele.length - 1; i >= 0; i--) { const t = G.tele[i]; t.t += dt; if (t.t >= t.dur) G.tele.splice(i, 1); } }

// ---------- rendering ----------
function drawTele(g) {
  if (!G.tele || !G.tele.length) return;
  for (const t of G.tele) {
    const f = clamp(t.t / t.dur, 0, 1), pulse = 0.5 + Math.sin(G.t * 18) * 0.5;
    g.fillStyle = hexA(t.c, 0.12 + f * 0.12); g.beginPath(); g.ellipse(t.x, t.y, t.r, t.r * 0.8, 0, 0, TAU); g.fill();
    g.fillStyle = hexA(t.c, 0.28 + 0.2 * pulse * f); g.beginPath(); g.ellipse(t.x, t.y, t.r * f, t.r * 0.8 * f, 0, 0, TAU); g.fill();
    g.strokeStyle = hexA('#ffffff', 0.7); g.lineWidth = 3; g.setLineDash([14, 10]); g.lineDashOffset = -G.t * 60; g.beginPath(); g.ellipse(t.x, t.y, t.r, t.r * 0.8, 0, 0, TAU); g.stroke(); g.setLineDash([]);
    if (t.met) { const u = 1 - f, mx = t.x + u * 260, my = t.y - u * 520; g.globalCompositeOperation = 'lighter'; g.strokeStyle = hexA('#ffd23a', 0.7); g.lineWidth = 10; g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + 70, my - 140); g.stroke(); drawGlow(g, '#b4a8ff', mx, my, 34, 1); drawGlow(g, '#ffffff', mx, my, 12, 1); g.globalCompositeOperation = 'source-over'; }
    g.strokeStyle = t.c; g.lineWidth = 2; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + G.t; g.beginPath(); g.moveTo(t.x + Math.cos(a) * t.r * 0.3, t.y + Math.sin(a) * t.r * 0.24); g.lineTo(t.x + Math.cos(a) * t.r * 0.55, t.y + Math.sin(a) * t.r * 0.44); g.stroke(); }
  }
}
function drawLasers(g) {
  const b = G.boss; if (!b || !b.alive || !b.lasers.length) return;
  const sx = b.x, sy = b.y - 24;
  g.globalCompositeOperation = 'lighter';
  for (const L of b.lasers) {
    const ex = sx + Math.cos(L.a) * L.len, ey = sy + Math.sin(L.a) * L.len;
    if (L.t < L.warm) { const f = L.t / L.warm; g.strokeStyle = hexA(b.c1, 0.25 + 0.5 * f * (0.5 + Math.sin(G.t * 30) * 0.5)); g.lineWidth = 4 + f * 10; g.setLineDash([20, 12]); g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke(); g.setLineDash([]); continue; }
    const w = 44 + Math.sin(G.t * 40) * 6;
    g.lineCap = 'round';
    g.strokeStyle = hexA(b.c1, 0.35); g.lineWidth = w * 1.8; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
    g.strokeStyle = hexA(b.c2, 0.85); g.lineWidth = w * 0.8; g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = w * 0.3; g.stroke(); g.lineCap = 'butt';
    drawGlow(g, b.c2, ex, ey, 70, 0.9);
  }
  drawGlow(g, b.c2, sx, sy, 90, 0.8);
  g.globalCompositeOperation = 'source-over';
}
function drawBoss(g, b) {
  const t = G.t, bob = Math.sin(t * 2.2) * 8, hy = -96 + bob, ph = b.phase, sq = b.roar > 0 ? 1 + Math.sin(b.roar * 30) * 0.05 : 1;
  g.save(); g.translate(b.x, b.y);
  // ground shadow + hover ring
  g.fillStyle = 'rgba(20,6,60,0.35)'; g.beginPath(); g.ellipse(0, 0, 86 - bob, 30 - bob * 0.3, 0, 0, TAU); g.fill();
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = hexA(b.c1, 0.8); g.lineWidth = 4; g.setLineDash([22, 12]); g.lineDashOffset = -t * 80; g.beginPath(); g.ellipse(0, 0, 92, 34, 0, 0, TAU); g.stroke(); g.setLineDash([]);
  drawGlow(g, b.c1, 0, -20, 110, 0.35 + (ph - 1) * 0.12);
  // thruster plume
  for (let i = -1; i <= 1; i += 2) drawGlow(g, b.c2, i * 34, hy + 72, 30 + Math.sin(t * 30 + i) * 6, 0.9);
  g.globalCompositeOperation = 'source-over';
  g.translate(0, hy); g.scale(sq, 1 / sq);
  const ink = '#0b0420', aim = b.aim;
  // orbiting fists
  const fists = [0, 1].map(i => { const a = t * 1.4 + i * Math.PI; return { x: Math.cos(a) * 96, y: Math.sin(a) * 26 + 10, back: Math.sin(a) < 0 }; });
  const fist = (f) => { g.fillStyle = ink; g.beginPath(); g.arc(f.x, f.y, 26, 0, TAU); g.fill(); const fg = g.createRadialGradient(f.x - 8, f.y - 8, 2, f.x, f.y, 23); fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.3, b.c2); fg.addColorStop(1, b.c1); g.fillStyle = fg; g.beginPath(); g.arc(f.x, f.y, 22, 0, TAU); g.fill(); g.fillStyle = ink; for (let k = -1; k <= 1; k++) { g.beginPath(); g.arc(f.x + k * 8, f.y - 10, 3, 0, TAU); g.fill(); } };
  fists.filter(f => f.back).forEach(fist);
  // pauldrons
  for (const s of [-1, 1]) {
    g.fillStyle = ink; g.beginPath(); g.ellipse(s * 62, -28, 34, 28, s * 0.3, 0, TAU); g.fill();
    const pg = g.createLinearGradient(0, -56, 0, 0); pg.addColorStop(0, mixHex(b.c1, '#ffffff', 0.35)); pg.addColorStop(1, b.c3); g.fillStyle = pg; g.beginPath(); g.ellipse(s * 62, -28, 29, 23, s * 0.3, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(s * 56, -40, 12, 5, s * 0.3, 0, TAU); g.fill();
    g.globalCompositeOperation = 'lighter'; drawGlow(g, b.c2, s * 66, -62, 16 + Math.sin(t * 6 + s) * 3, 1); g.globalCompositeOperation = 'source-over';
    g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.moveTo(s * 66, -48); g.lineTo(s * 66, -62); g.stroke();
  }
  // body core
  g.fillStyle = ink; rr(g, -60, -74, 120, 120, 40); g.fill();
  const bg = g.createLinearGradient(0, -70, 0, 42); bg.addColorStop(0, mixHex(b.c1, '#ffffff', 0.45)); bg.addColorStop(0.45, b.c1); bg.addColorStop(1, b.c3); g.fillStyle = bg; rr(g, -55, -69, 110, 110, 36); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.4)'; rr(g, -40, -62, 60, 12, 6); g.fill();
  // belly plate
  g.fillStyle = hexA(ink, 0.55); rr(g, -34, 4, 68, 26, 12); g.fill();
  for (let i = 0; i < 4; i++) { g.fillStyle = (Math.floor(t * 6) + i) % 4 === 0 ? b.c2 : hexA(b.c2, 0.3); rr(g, -26 + i * 14, 12, 10, 10, 3); g.fill(); }
  // visor + eye looking toward aim
  g.fillStyle = ink; rr(g, -42, -46, 84, 40, 20); g.fill();
  const vg = g.createLinearGradient(0, -42, 0, -10); vg.addColorStop(0, '#1a0a3a'); vg.addColorStop(1, '#3a1a6a'); g.fillStyle = vg; rr(g, -38, -42, 76, 32, 16); g.fill();
  const ex = Math.cos(aim) * 16, ey = -26 + Math.sin(aim) * 6, er = ph === 3 ? 13 : 11;
  g.globalCompositeOperation = 'lighter'; drawGlow(g, b.c2, ex, ey, 34 + (ph - 1) * 8, 1); g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ex, ey, er, 0, TAU); g.fill(); g.fillStyle = b.c1; g.beginPath(); g.arc(ex + Math.cos(aim) * 3, ey, er * 0.5, 0, TAU); g.fill();
  // angry brow in later phases
  if (ph >= 2) { g.strokeStyle = ink; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-30, -52); g.lineTo(-6, -44); g.moveTo(30, -52); g.lineTo(6, -44); g.stroke(); g.lineCap = 'butt'; }
  // crown spikes
  for (let i = -1; i <= 1; i++) { g.fillStyle = ink; g.beginPath(); g.moveTo(i * 22 - 12, -68); g.lineTo(i * 22, -92 - (i ? 0 : 12)); g.lineTo(i * 22 + 12, -68); g.closePath(); g.fill(); g.fillStyle = b.c2; g.beginPath(); g.moveTo(i * 22 - 7, -70); g.lineTo(i * 22, -86 - (i ? 0 : 12)); g.lineTo(i * 22 + 7, -70); g.closePath(); g.fill(); }
  // cracks when hurt
  if (ph >= 3) { g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.moveTo(-50, -10); g.lineTo(-36, -2); g.lineTo(-42, 14); g.moveTo(46, -30); g.lineTo(36, -18); g.lineTo(44, -6); g.stroke(); if (Math.random() < 0.25) addP({ k: 'smoke', x: b.x + rnd(-40, 40), y: b.y + hy + rnd(-40, 20), vx: rnd(-20, 20), vy: -70, life: 0.8, c: '#2a1a4a', s: rnd(8, 14) }); }
  fists.filter(f => !f.back).forEach(fist);
  if (b.flashT > 0) { g.globalCompositeOperation = 'lighter'; drawGlow(g, '#ffffff', 0, -14, 96, Math.min(0.55, b.flashT * 6)); g.globalCompositeOperation = 'source-over'; }
  g.restore();
}
function drawBossBar(g, sc) {
  const b = G.boss; if (!b) return;
  const w = Math.min(460, VW - 40) * (VW < 520 ? 1 : sc), x = VW / 2 - w / 2, y = 12 + 52 * sc + 12, h = 16, f = clamp(b.hp / b.maxHp, 0, 1);
  b.dispHp = b.dispHp == null ? f : Math.max(f, b.dispHp - 0.004);
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
  glass(g, x - 5, y - 5, w + 10, h + 10, 11, b.c2);
  g.fillStyle = '#1a0838'; rr(g, x, y, w, h, 7); g.fill();
  g.fillStyle = '#ffffff'; rr(g, x, y, Math.max(0, w * b.dispHp), h, 7); g.fill();
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, mixHex(b.c1, '#ffffff', 0.3)); gr.addColorStop(1, b.c1); g.fillStyle = gr; rr(g, x, y, Math.max(0, w * f), h, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.35)'; rr(g, x + 4, y + 2.5, Math.max(0, w * f - 8), 4, 2); g.fill();
  g.fillStyle = '#0b0420'; for (const m of [0.33, 0.66]) g.fillRect(x + w * m - 2, y - 2, 4, h + 4);
  g.font = `900 ${11 * sc}px "Russo One"`; g.lineWidth = 4; g.strokeStyle = '#0b0420'; const txt = `${b.name.toUpperCase()} · ${fmt(Math.ceil(b.hp))}`; g.strokeText(txt, VW / 2, y + h / 2 + 1); g.fillStyle = '#fff'; g.fillText(txt, VW / 2, y + h / 2 + 1);
  otext(g, `PHASE ${['I', 'II', 'III'][b.phase - 1]}`, VW / 2, y + h + 16 * sc, 12 * sc, b.c2, 4);
  g.restore();
}
