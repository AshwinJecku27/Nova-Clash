// ===================== BOT AI =====================
function mkAI(e, sk) {
  sk = Number.isFinite(+sk) ? clamp(+sk, 0.05, 1) : 0.5;
  return { sk, par: botPar(e), th: Math.random() * 0.3, mx: 0, my: 0, path: [], pathT: 0, goal: null, tgt: null, strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 0, fireT: 0, mem: new Map(), state: 'roam', dodge: { x: 0, y: 0 }, aimErr: 0, wander: null };
}
// A* on tile grid (8-dir)
function astar(sx, sy, gx, gy) {
  const m = G.map, W = m.W, H = m.H; const idx = (x, y) => y * W + x;
  if (sx < 0 || sy < 0 || sx >= W || sy >= H || gx < 0 || gy < 0 || gx >= W || gy >= H) return [];
  const pass = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !SOLID[m.t[idx(x, y)]];
  if (!pass(gx, gy)) { // nearest passable to goal
    let best = null, bd = 1e9; for (let y = Math.max(0, gy - 3); y <= Math.min(H - 1, gy + 3); y++) for (let x = Math.max(0, gx - 3); x <= Math.min(W - 1, gx + 3); x++) if (pass(x, y)) { const d = (x - gx) ** 2 + (y - gy) ** 2; if (d < bd) { bd = d; best = [x, y]; } }
    if (!best) return []; gx = best[0]; gy = best[1];
  }
  const N = W * H, gs = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const open = [idx(sx, sy)]; const fs = new Float32Array(N).fill(1e9); gs[open[0]] = 0; fs[open[0]] = Math.hypot(gx - sx, gy - sy);
  const tgt = idx(gx, gy); let it = 0;
  while (open.length && it++ < 3000) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (fs[open[i]] < fs[open[bi]]) bi = i;
    const cur = open[bi]; open[bi] = open[open.length - 1]; open.pop();
    if (cur === tgt) break; if (closed[cur]) continue; closed[cur] = 1;
    const cx = cur % W, cy = cur / W | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy; if (!pass(nx, ny)) continue;
      if (dx && dy && (!pass(cx + dx, cy) || !pass(cx, cy + dy))) continue;
      const ni = idx(nx, ny); if (closed[ni]) continue;
      const fog = m.t[ni] === 2 ? 0.15 : 0;
      const ng = gs[cur] + (dx && dy ? 1.414 : 1) + fog;
      if (ng < gs[ni]) { gs[ni] = ng; from[ni] = cur; fs[ni] = ng + Math.hypot(gx - nx, gy - ny); open.push(ni); }
    }
  }
  if (from[tgt] < 0 && tgt !== idx(sx, sy)) return [];
  const path = []; let c = tgt; while (c >= 0 && c !== idx(sx, sy)) { path.push({ x: (c % W) * T + T / 2, y: ((c / W) | 0) * T + T / 2 }); c = from[c]; }
  return path.reverse();
}
function botTeamSpawn(e) { return e.spawn; }
// a stable left/right preference per bot (ids are numbers offline and strings like 'b:3:17' online)
function botPar(e) { const s = String(e.id); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h & 1 ? 1 : -1; }
const AMBUSH = { hunt: 1, skirmish: 1, duel: 1, orbit: 1 };
function nearestFog(e, awayX, awayY) {
  const m = G.map; let best = null, bs = -1e9;
  const ex = Math.floor(e.x / T), ey = Math.floor(e.y / T);
  for (let y = Math.max(0, ey - 6); y < Math.min(m.H, ey + 7); y++) for (let x = Math.max(0, ex - 6); x < Math.min(m.W, ex + 7); x++) {
    if (m.t[y * m.W + x] !== 2) continue; const px = x * T + 32, py = y * T + 32;
    const s = -Math.hypot(px - e.x, py - e.y) + (awayX != null ? Math.hypot(px - awayX, py - awayY) * 0.8 : 0);
    if (s > bs) { bs = s; best = { x: px, y: py }; }
  }
  return best;
}
function botUpdate(e, dt) {
  const ai = e.bot; ai.th -= dt; ai.fireT -= dt; ai.strafeT -= dt; ai.pathT -= dt;
  if (e.wraith) { if (ai.strafeT <= 0) { ai.strafe *= -1; ai.strafeT = rnd(0.6, 1.4); } return wraithAI(e, ai, dt); }
  if (e.dummy) { ai.mx = Math.sin(G.t * 0.7 + e.x) * 0.4; ai.my = 0; return; }
  // jukes: skilled bots change strafe direction more often and less predictably
  if (ai.strafeT <= 0) { if (Math.random() < 0.8) ai.strafe *= -1; ai.strafeT = rnd(0.25, 1.3) * lerp(1.3, 0.7, ai.sk); }
  // stuck check: if we wanted to move but barely did, repath and sidestep for a moment
  ai.stT = (ai.stT || 0) - dt;
  if (ai.stT <= 0) { ai.stT = 0.6; const mv = Math.hypot(e.x - (ai.lx ?? e.x), e.y - (ai.ly ?? e.y)); if (mv < 10 && Math.abs(ai.mx) + Math.abs(ai.my) > 0.5 && !e.st.stun) { ai.pathT = 0; ai.path = []; ai.unst = 0.45; ai.ua = Math.random() * TAU; } ai.lx = e.x; ai.ly = e.y; }
  if (!(ai.th > 0)) { ai.th = lerp(0.38, 0.1, ai.sk) * rnd(0.8, 1.2); botDecide(e, ai); }
  // movement toward path / goal
  let mx = 0, my = 0;
  if (ai.path.length) {
    let wp = ai.path[0];
    while (ai.path.length > 1 && walkLine(e.x, e.y, ai.path[1].x, ai.path[1].y, 18)) { ai.path.shift(); wp = ai.path[0]; }
    const d = Math.hypot(wp.x - e.x, wp.y - e.y); if (d < 24) ai.path.shift();
    mx = (wp.x - e.x) / (d || 1); my = (wp.y - e.y) / (d || 1);
  } else if (ai.goal) {
    const d = Math.hypot(ai.goal.x - e.x, ai.goal.y - e.y); if (d > 20) { mx = (ai.goal.x - e.x) / d; my = (ai.goal.y - e.y) / d; }
  }
  const t = ai.tgt;
  if (t && t.alive && ai.state === 'fight') {
    const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy) || 1;
    const px = -dy / d * ai.strafe, py = dx / d * ai.strafe;
    mx += px * 0.75; my += py * 0.75;
    // hold the preferred fighting distance every frame, not just at decision time
    if (ai.want) { const err = (d - ai.want) / T; if (Math.abs(err) > 0.4) { const k = clamp(err, -1.2, 1.2) * 0.6; mx += dx / d * k; my += dy / d * k; } }
  }
  if (ai.unst > 0) { ai.unst -= dt; mx += Math.cos(ai.ua) * 1.5; my += Math.sin(ai.ua) * 1.5; }
  // battlefield events: lean against a gravity well's pull instead of being dragged into the brawl
  if (G.well && G.t < G.well.until) { const dx = e.x - G.well.x, dy = e.y - G.well.y, d = Math.hypot(dx, dy) || 1; if (d < 9 * T && ai.state !== 'fight') { mx += dx / d * 0.7 * ai.sk; my += dy / d * 0.7 * ai.sk; } }
  // bulwark pilots plant their feet mid-fight (the quirk rewards standing still)
  if (ai.state === 'fight' && typeof kitOf === 'function' && kitOf(e.def).q === 'bulwark' && e.hp > e.maxHp * 0.4 && ai.sk > 0.5 && t && Math.hypot(t.x - e.x, t.y - e.y) < atkRange(e)) { mx *= 0.25; my *= 0.25; }
  // dodge projectiles
  if (Math.random() < 0.2 + ai.sk * 0.8) {
    let ddx = 0, ddy = 0;
    for (const p of G.projs) {
      if (p.team === e.team || p.kind === 'lob' || p.kind === 'mineArmed') {
        if (p.kind === 'lob' && p.team !== e.team && ai.sk > 0.5) { const d = Math.hypot(p.tx - e.x, p.ty - e.y); if (d < (p.aoe || 80) + 30) { ddx += (e.x - p.tx) / (d || 1) * 2; ddy += (e.y - p.ty) / (d || 1) * 2; } }
        continue;
      }
      const rx = e.x - p.x, ry = e.y - 24 - p.y; const sp2 = p.vx * p.vx + p.vy * p.vy; if (!sp2) continue;
      const tc = (rx * p.vx + ry * p.vy) / sp2; if (tc < 0 || tc > 0.6) continue;
      const cx = p.x + p.vx * tc - e.x, cy = p.y + p.vy * tc - (e.y - 24); const md = Math.hypot(cx, cy);
      if (md < p.r + e.r + 14) { const s = (md < 1 ? 1 : 1); const sgn = (cx * -p.vy + cy * p.vx) > 0 ? 1 : -1; const sl = Math.sqrt(sp2); ddx += (p.vy / sl) * sgn * s * 1.6; ddy += (-p.vx / sl) * sgn * s * 1.6; }
    }
    if (ai.sk > 0.55) for (const o of G.ents) {
      if (o.type !== 'b' || !o.alive || o.team === e.team || o.ammo < 1) continue;
      const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy); if (od > atkRange(o) || od < 1) continue;
      let da = Math.atan2(oy, ox) - (o.aim || 0); da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) < 0.12) { const sg = da >= 0 ? 1 : -1; ddx += -oy / od * sg * 0.9 * ai.sk; ddy += ox / od * sg * 0.9 * ai.sk; }
    }
    ai.dodge.x = lerp(ai.dodge.x, ddx, 0.5); ai.dodge.y = lerp(ai.dodge.y, ddy, 0.5);
  }
  if (G.tele && G.tele.length) for (const tl of G.tele) { if (e.team !== 0 && !tl.met) continue; const d = Math.hypot(e.x - tl.x, e.y - tl.y); if (d < tl.r + 34) { mx += (e.x - tl.x) / (d || 1) * 2.4; my += (e.y - tl.y) / (d || 1) * 2.4; } }
  mx += ai.dodge.x; my += ai.dodge.y;
  // hazard sense: step out of hostile fields and telegraphed strikes (sharper bots react sooner and harder)
  if (G.areas.length && ai.sk > 0.25) for (const a of G.areas) { if (a.team === e.team || !a.r || a.k === 'heal' || a.k === 'cloud' || !(a.v > 0)) continue;
    const d = Math.hypot(e.x - a.x, e.y - a.y), edge = a.r + 30 + ai.sk * 30; if (d >= edge) continue;
    const w = (a.k === 'orbital' ? 3.2 : 1.6) * (0.4 + ai.sk) * (1 - d / edge + 0.25); mx += (e.x - a.x) / (d || 1) * w; my += (e.y - a.y) / (d || 1) * w; }
  // avoid storm (orbit)
  if (G.mode === 'orbit' && G.ring) { const d = Math.hypot(e.x - G.ring.x, e.y - G.ring.y); if (d > G.ring.r - 80) { mx += (G.ring.x - e.x) / d * 2.5; my += (G.ring.y - e.y) / d * 2.5; } }
  // look-ahead to avoid walking into walls
  const l = Math.hypot(mx, my); if (l > 0.01) { mx /= l; my /= l; if (solidAt(e.x + mx * 34, e.y + my * 34)) { if (!solidAt(e.x + mx * 34, e.y)) my = 0; else if (!solidAt(e.x, e.y + my * 34)) mx = 0; } }
  ai.mx = mx; ai.my = my;
  // combat
  if (G.ball && G.ball.h === e) botCarry(e, ai);
  else if (t && t.alive && t.team !== e.team) {
    const aim = botAim(e, ai, t); e.aim = aim.a;
    const inRange = aim.d - (t.type === 'boss' ? 46 : 0) <= atkRange(e) * 0.97;
    const lobby = e.def.atk.k === 'lob' || e.def.atk.k === 'mine';
    const canSee = lobby || los(e.x, e.y, t.x, t.y);
    const vis = t.type !== 'b' || visibleTo(t, e.team) || ai.sk > 0.85 || (t.cores > 0 && rushThreat(e.team));
    if (inRange && canSee && vis && ai.fireT <= 0 && canAttack(e)) {
      const hpLow = t.hp < t.maxHp * 0.35;
      if (e.ammo >= 2 || hpLow || aim.d < atkRange(e) * 0.6 || e.ammo >= e.maxAmmo - 0.01 || ai.sk < 0.4) { doAttack(e, aim.a, aim.d); ai.fireT = rnd(0.12, 0.45) * lerp(1.6, 0.8, ai.sk); }
    }
    botSuper(e, ai, t, aim);
    // lost sight of them in a bush? skilled bots fire a probing shot where they were last seen
    if (!vis && ai.sk > 0.55 && ai.fireT <= 0 && canAttack(e) && e.ammo >= e.maxAmmo - 1.01) {
      const mem = ai.mem.get(t.id); if (mem && G.t - mem.t < 2.2) { const a = Math.atan2(mem.y - e.y, mem.x - e.x) + rnd(-0.12, 0.12), dd = Math.hypot(mem.x - e.x, mem.y - e.y);
        if (dd < atkRange(e) && (lobby || los(e.x, e.y, mem.x, mem.y))) { e.aim = a; doAttack(e, a, dd); ai.fireT = rnd(0.6, 1.1); } }
    }
  }
  // orbit: break a supply crate whenever there is no fight on, even while a far-off or hidden foe is being tracked
  if (G.mode === 'orbit' && ai.crate && ai.crate.alive && ai.state !== 'fight' && ai.state !== 'retreat') {
    const c = ai.crate, d = Math.hypot(c.x - e.x, c.y - e.y), a = Math.atan2(c.y - e.y, c.x - e.x);
    if (d < atkRange(e) * 0.95) { e.aim = a; if (ai.fireT <= 0 && canAttack(e) && (e.def.atk.k === 'lob' || los(e.x, e.y, c.x, c.y))) { doAttack(e, a, d); ai.fireT = 0.3; } }
  } else if (!(t && t.alive && t.team !== e.team) && Math.abs(mx) + Math.abs(my) > 0.1) e.aim = Math.atan2(my, mx);
  botTech(e, ai, t);
}
function botAim(e, ai, t) {
  const A = e.def.atk; const v = A.v || 1400;
  let dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy);
  const lead = lerp(0.1, 1, ai.sk);
  // smoothed target velocity (a bot "reads" movement over a short window instead of reacting to every twitch)
  ai.tv = ai.tv && ai.tvId === t.id ? ai.tv : { x: 0, y: 0 }; ai.tvId = t.id;
  ai.tv.x = lerp(ai.tv.x, t.vx || 0, 0.25); ai.tv.y = lerp(ai.tv.y, t.vy || 0, 0.25);
  const tvx = ai.tv.x, tvy = ai.tv.y;
  let tt;
  if (A.k === 'lob' || A.k === 'mine') tt = 0.6 + d / 1800;
  else if (A.k === 'beam' || A.k === 'cone') tt = 0.05;
  else { // solve the intercept: |t + v*tt - e| = speed*tt
    const a2 = tvx * tvx + tvy * tvy - v * v, b2 = 2 * (dx * tvx + dy * tvy), c2 = dx * dx + dy * dy, disc = b2 * b2 - 4 * a2 * c2;
    tt = d / v; if (Math.abs(a2) > 1e-3 && disc >= 0) { const r1 = (-b2 - Math.sqrt(disc)) / (2 * a2), r2 = (-b2 + Math.sqrt(disc)) / (2 * a2); const r = Math.min(r1 > 0 ? r1 : 1e9, r2 > 0 ? r2 : 1e9); if (r < 3) tt = r; }
  }
  const px = t.x + tvx * tt * lead, py = t.y + tvy * tt * lead;
  dx = px - e.x; dy = py - e.y; d = Math.hypot(dx, dy);
  const moving = Math.min(1, Math.hypot(tvx, tvy) / 250), far = clamp(d / (8 * T), 0.3, 1.2);
  ai.aimErr = lerp(ai.aimErr, (Math.random() - 0.5) * lerp(0.45, 0.04, ai.sk) * (0.5 + moving * 0.7) * far, 0.1);
  return { a: Math.atan2(dy, dx) + ai.aimErr, d };
}
function botDecide(e, ai) {
  const sk = ai.sk, hpF = e.hp / e.maxHp, role = e.def.role;
  // perception
  let best = null, bs = -1e9;
  for (const o of G.ents) {
    if (!o.alive || o.team === e.team || o.ghost || o.type === 'crate') continue;
    const d = Math.hypot(o.x - e.x, o.y - e.y);
    const vis = o.type !== 'b' || visibleTo(o, e.team);
    if (vis) ai.mem.set(o.id, { x: o.x, y: o.y, t: G.t });
    const mem = ai.mem.get(o.id), hunt = o.type === 'b' && rushThreat(e.team) && o.cores > 0;
    if (!hunt && !vis && (!mem || G.t - mem.t > 2.5 * sk)) continue;
    if (!hunt && d > 13 * T) continue;
    let s = -d / T;
    if (hunt) s += 9 + o.cores * 0.6 + (d > 13 * T ? d / T - 13 : 0); // carriers win the game for them: they come first, even across the map
    if (o.type === 'b') { s += (1 - o.hp / o.maxHp) * 4; if (o.decoy) s -= 3 * sk; if (o.cores) s += o.cores * (G.mode === 'rush' && teamCores(1 - e.team) > teamCores(e.team) ? 1.2 : 0.6); if (G.mode === 'hunt') s += o.bounty * 0.3; }
    else if (o.type === 'boss') s += 1.5; else s -= 2;
    if (o.wraith) s += -2.5 + (1 - o.hp / o.maxHp) * 5 + (o.hp < o.maxHp * 0.3 ? 3 * sk : 0) + (ai.hitBy === o && G.t - ai.hitT < 2.5 ? 2 : 0);
    if (o === ai.tgt) s += 1.5;
    if (!vis) s -= 2;
    if (o.type === 'b') {
      // self-defence: whoever is shooting me right now
      if (ai.hitBy === o && G.t - ai.hitT < 2.5) s += 2.5 * sk + 0.5;
      // focus fire: pile on the target teammates are already fighting
      for (const al of G.ents) if (al !== e && al.alive && al.team === e.team && al.bot && al.bot.tgt === o) s += 1.4 * sk;
      // protect hurt teammates being pressured
      for (const al of G.ents) if (al !== e && al.alive && al.type === 'b' && al.team === e.team && al.hp < al.maxHp * 0.45 && Math.hypot(al.x - o.x, al.y - o.y) < 4 * T) { s += 1.2 * sk; break; }
      // reactions: a foe already carrying a different element is a combo waiting to happen
      if (o.elS && o.els && o.els[o.elS] && G.t - o.els[o.elS].t < 2.5 && o.elS !== elemOf(e.def)) s += 1.6 * sk;
      // kit: hunters chase the wounded, openers hunt fresh targets, rivals are personal
      if (typeof kitOf === 'function') { const K = kitOf(e.def); if (K.q === 'hunter' && o.hp < o.maxHp * 0.5) s += 1.5 * sk; if (K.q === 'open' && o.hp >= o.maxHp * 0.99) s += 0.8 * sk; if (o.def && o.def.id === K.rival) s += 0.6; }
    }
    if (s > bs) { bs = s; best = o; }
  }
  ai.tgt = best;
  let pref = atkRange(e) * (role === 'Tank' || role === 'Assassin' ? 0.35 : role === 'Sniper' || role === 'Artillery' ? 0.82 : 0.62);
  // quirk-aware spacing: long-range quirks hang back at the edge of range, close-range ones press in
  if (typeof kitOf === 'function') { const q = kitOf(e.def).q; if (q === 'far') pref = Math.max(pref, Math.min(atkRange(e) * 0.92, 6.4 * T)); else if (q === 'close') pref = Math.min(pref, 3 * T); }
  let goal = null, state = 'roam';
  const center = { x: G.map.W * T / 2, y: G.map.H * T / 2 };
  const threats = G.ents.filter(o => o.alive && o.type === 'b' && o.team !== e.team && Math.hypot(o.x - e.x, o.y - e.y) < 6 * T);
  // retreat when hurt
  const allies = G.ents.filter(o => o !== e && o.alive && o.type === 'b' && o.team === e.team && !o.decoy);
  const nearAllies = allies.filter(o => Math.hypot(o.x - e.x, o.y - e.y) < 6 * T).length;
  const mustHold = G.mode === 'uplink' && Math.hypot(e.x - center.x, e.y - center.y) < 3 * T && (G.prog || [0, 0])[e.team] > 80;
  const outnumbered = threats.length >= nearAllies + 2 && hpF < 0.6 && sk > 0.5;
  const lastStand = G.mode === 'rush' && G.hold && G.hold.team !== e.team && G.hold.t < 7;
  if ((lastStand ? hpF < 0.15 : (hpF < lerp(0.2, 0.38, sk) || outnumbered)) && threats.length && !mustHold && !e.decoy && !(G.ball && G.ball.h === e)) {
    state = 'retreat';
    const th = threats[0]; const fog = nearestFog(e, th.x, th.y);
    const sp = e.spawn; goal = fog && Math.hypot(fog.x - th.x, fog.y - th.y) > 3 * T ? fog : { x: lerp(e.x, sp.x, 0.6) + (e.x - th.x) * 0.5, y: lerp(e.y, sp.y, 0.6) + (e.y - th.y) * 0.5 };
  }
  if (!goal) {
    let objective = botObjective(e, ai);
    // a teammate's ping: head over (fights on the way still happen) until there or it goes stale
    if (ai.ping) { const d = Math.hypot(ai.ping.x - e.x, ai.ping.y - e.y); if (G.t - ai.ping.t > 7 || d < 1.6 * T) ai.ping = null; else if (!objective || !objective.prio) objective = { x: ai.ping.x, y: ai.ping.y }; }
    // Orbital Cache: clear out from under a falling pod, then race for it once it opens
    const oc = G.oc; if (oc && sk > 0.2) { const d = Math.hypot(oc.x - e.x, oc.y - e.y);
      if (oc.ph === 0 && oc.t > OC_FALL - 2.4 && d < OC_BLAST + 50) { const k = 1 / Math.max(1, d); objective = { x: e.x + (d < 1 ? 1 : (e.x - oc.x) * k) * 3 * T, y: e.y + (d < 1 ? 0 : (e.y - oc.y) * k) * 3 * T, prio: 1 }; }
      else if (oc.ph === 1 && d < T * (8 + sk * 10)) objective = { x: oc.x, y: oc.y, prio: 1 }; }
    // power orbs: worth a detour when close (a repair kit only when hurt)
    if (!(objective && objective.prio) && sk > 0.4) { let ob = null, od = 5 * T * (0.6 + sk * 0.6);
      for (const p of G.picks) if (p.k === 'orb' && (p.pw !== 'heal' || hpF < 0.75)) { const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < od) { od = d; ob = p; } }
      if (ob && (!best || Math.hypot(best.x - e.x, best.y - e.y) > atkRange(e) * 0.8 || od < 1.5 * T)) objective = { x: ob.x, y: ob.y, prio: 1 }; }
    const engage = Math.max(atkRange(e) * 1.35, role === 'Tank' || role === 'Assassin' ? 5 * T : 0);
    if (best && Math.hypot(best.x - e.x, best.y - e.y) < engage && !(objective && objective.prio)) {
      state = 'fight';
      const dx = e.x - best.x, dy = e.y - best.y, d = Math.hypot(dx, dy) || 1;
      let want = pref; if (G.mode === 'hunt' && e.bounty >= 5) want *= 1.2; if (best.hp < best.maxHp * 0.3) want *= 0.7;
      // kite: out-range enemies with a shorter reach instead of trading shots inside their range
      if (best.type === 'b' && sk > 0.45) { const er = atkRange(best); if (er < atkRange(e) * 0.85 && role !== 'Tank' && role !== 'Assassin') want = Math.max(want, Math.min(er + T * 0.8, atkRange(e) * 0.9)); }
      // out of ammo: give ground until the next shot is ready (tanks and assassins keep pushing)
      if (e.ammo < 1 && role !== 'Tank' && role !== 'Assassin') want = Math.min(atkRange(e) * 1.1, want * 1.4 + T);
      ai.want = want;
      // crossfire: when a teammate is already on this target, swing around it instead of queueing up behind them
      let ox = dx / d, oy = dy / d;
      if (sk > 0.55 && best.type === 'b') { let mates = 0; for (const o of allies) if (Math.hypot(o.x - best.x, o.y - best.y) < atkRange(o) * 1.1) mates++;
        if (mates) { const sw = (ai.par || 1) * Math.min(0.9, 0.45 + mates * 0.25), cs = Math.cos(sw), sn = Math.sin(sw), nx = ox * cs - oy * sn; oy = ox * sn + oy * cs; ox = nx; } }
      goal = { x: best.x + ox * want, y: best.y + oy * want };
      if (objective && objective.hold) goal = { x: lerp(goal.x, objective.x, 0.5), y: lerp(goal.y, objective.y, 0.5) };
    } else if (objective) { goal = objective; state = objective.prio ? 'obj' : 'roam'; }
    else if (best) { state = 'hunt'; goal = { x: best.x, y: best.y }; }
    if (state !== 'fight') ai.want = 0;
    // don't wander off alone: drift toward the team when far from everyone and not on an urgent job
    if (sk > 0.45 && allies.length && state !== 'obj' && state !== 'fight' && G.mode !== 'orbit') {
      let ax = 0, ay = 0; for (const o of allies) { ax += o.x; ay += o.y; } ax /= allies.length; ay /= allies.length;
      if (Math.hypot(ax - e.x, ay - e.y) > 7 * T && goal) goal = { x: lerp(goal.x, ax, 0.4), y: lerp(goal.y, ay, 0.4) };
    }
    if (!goal) {
      let lm = null; for (const [id, m] of ai.mem) if (G.t - m.t < 8 && (!lm || m.t > lm.t) && Math.hypot(m.x - e.x, m.y - e.y) > T) lm = m;
      if (lm) { goal = { x: lm.x, y: lm.y }; state = 'hunt'; }
      else { if (!ai.wander || Math.random() < 0.05 || Math.hypot(ai.wander.x - e.x, ai.wander.y - e.y) < T) { const rx = rnd(2, G.map.W - 2) * T, ry = rnd(2, G.map.H - 2) * T, k = G.mode === 'duel' ? 0.25 : 0.55; ai.wander = { x: lerp(center.x, rx, k), y: lerp(center.y, ry, k) }; } goal = ai.wander; }
    }
  }
  // ambush: with nobody in sight, sharp bots slip into a nearby bush and wait for someone to wander past
  if (state === 'roam' && !best && sk > 0.6 && AMBUSH[G.mode] && !e.minion) {
    if (!(ai.ambEnd > G.t) && G.t > (ai.ambCd || 0)) { ai.ambCd = G.t + rnd(5, 9); const f = nearestFog(e); if (f && Math.hypot(f.x - e.x, f.y - e.y) < 4.5 * T) { ai.amb = f; ai.ambEnd = G.t + rnd(3, 6); ai.ambCd = ai.ambEnd + rnd(6, 10); } }
    if (ai.amb && ai.ambEnd > G.t) { goal = ai.amb; state = 'ambush'; }
  } else if (best) ai.ambEnd = 0;
  ai.state = state; e.bot.retreat = state === 'retreat';
  const gChanged = !ai.goal || Math.hypot(goal.x - ai.goal.x, goal.y - ai.goal.y) > 48;
  ai.goal = goal;
  if (gChanged || ai.pathT <= 0 || !ai.path.length) {
    ai.pathT = rnd(0.5, 0.9);
    // a far-off goal that a warp gate shortcuts: head for the gate instead
    const ws = G.map.warps, dg = Math.hypot(goal.x - e.x, goal.y - e.y); let via = null;
    if (ws && ws.length && dg > 9 * T && !(e.wpT > 0)) for (const w of ws) { const o = ws[w.o], c = Math.hypot(w.x - e.x, w.y - e.y) + Math.hypot(goal.x - o.x, goal.y - o.y) + 2 * T; if (c < dg * 0.7 && (!via || c < via.c)) via = { w, c }; }
    if (via) ai.path = walkLine(e.x, e.y, via.w.x, via.w.y, 18) ? [{ x: via.w.x, y: via.w.y }] : astar(Math.floor(e.x / T), Math.floor(e.y / T), Math.floor(via.w.x / T), Math.floor(via.w.y / T));
    else if (walkLine(e.x, e.y, goal.x, goal.y, 18)) ai.path = [goal];
    else ai.path = astar(Math.floor(e.x / T), Math.floor(e.y / T), Math.floor(goal.x / T), Math.floor(goal.y / T));
  }
}
function botObjective(e, ai) {
  const m = G.map, cx = m.W * T / 2, cy = m.H * T / 2;
  // a Rift Shard on the field is worth a detour: the nearest bots and roughly half the rest race for it
  { const sh = G.picks.find(p => p.k === 'shard'); if (sh && !(G.hold && G.hold.team === e.team && e.cores > 0)) { const d = Math.hypot(sh.x - e.x, sh.y - e.y); if (d < 8 * T || (e.def.idx + (e.team || 0)) % 2 === 0) return { x: sh.x, y: sh.y, prio: d < 5 * T }; } }
  if (G.mode === 'rush') {
    const my = teamCores(e.team), en = teamCores(1 - e.team);
    if (e.cores > 0 && my >= 10 && my > en) { const sp = e.spawn; return { x: lerp(cx, sp.x, 0.85), y: lerp(cy, sp.y, 0.85), prio: e.cores >= 3 }; }
    let best = null, bd = 1e9; for (const p of G.picks) if (p.k === 'core') { const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < bd) { bd = d; best = p; } }
    // they're winning (countdown, or about to start one): go take the cores back off their carriers, wherever they hide
    if (rushThreat(e.team)) { let c = null, cs = -1e9; for (const o of G.ents) if (o.type === 'b' && o.alive && o.team !== e.team && o.cores > 0 && !o.decoy) { const v = o.cores * 2 - Math.hypot(o.x - e.x, o.y - e.y) / T; if (v > cs) { cs = v; c = o; } }
      if (c) { if (best && bd < 2.2 * T) return { x: best.x, y: best.y, prio: 1 }; const d = Math.hypot(c.x - e.x, c.y - e.y); return { x: c.x, y: c.y, prio: d > Math.max(atkRange(e) * 1.2, 4 * T) }; } }
    // we're counting down: escort the carriers, standing between them and the nearest foe
    if (G.hold && G.hold.team === e.team) { let c = null; for (const o of G.ents) if (o.type === 'b' && o.alive && o.team === e.team && o !== e && o.cores > 0 && (!c || o.cores > c.cores)) c = o;
      if (c) { let f = null, fd = 1e9; for (const o of G.ents) if (o.type === 'b' && o.alive && o.team !== e.team && !o.decoy) { const d = Math.hypot(o.x - c.x, o.y - c.y); if (d < fd) { fd = d; f = o; } }
        const a = f ? Math.atan2(f.y - c.y, f.x - c.x) : Math.atan2(cy - c.y, cx - c.x), r = Math.min(3 * T, fd * 0.5); return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r, prio: Math.hypot(c.x - e.x, c.y - e.y) > 6 * T }; } }
    if (best && bd < 9 * T) return { x: best.x, y: best.y, prio: bd < 3 * T };
    return { x: cx + (e.spawn.x - cx) * 0.25, y: cy + (e.spawn.y - cy) * 0.25, hold: 1 };
  }
  if (G.mode === 'uplink') return { x: cx + rnd(-60, 60), y: cy + rnd(-60, 60), hold: 1, prio: Math.hypot(e.x - cx, e.y - cy) > 3 * T && e.hp > e.maxHp * 0.6 };
  if (G.mode === 'orbit') {
    let best = null, bd = 1e9; for (const p of G.picks) if (p.k === 'cell') { const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < bd) { bd = d; best = p; } }
    if (best && bd < 6 * T) return { x: best.x, y: best.y, prio: 1 };
    let cr = null, cd = 1e9; for (const c of G.ents) if (c.type === 'crate' && c.alive) { const d = Math.hypot(c.x - e.x, c.y - e.y); if (d < cd) { cd = d; cr = c; } }
    ai.crate = cr && cd < 8 * T ? cr : null;
    if (ai.crate) { const a = Math.atan2(e.y - cr.y, e.x - cr.x); return { x: cr.x + Math.cos(a) * atkRange(e) * 0.6, y: cr.y + Math.sin(a) * atkRange(e) * 0.6 }; }
    if (G.ring) return { x: lerp(e.x, G.ring.x, 0.5), y: lerp(e.y, G.ring.y, 0.5) };
  }
  if (G.mode === 'swarm') {
    if (e.team === 1) { let tg = null, td = 1e9; for (const o of G.ents) if (o.alive && o.type === 'b' && o.team === 0) { const d = Math.hypot(o.x - e.x, o.y - e.y); if (d < td) { td = d; tg = o; } }
      return tg ? { x: tg.x, y: tg.y } : { x: cx, y: m.H * T * 0.85 }; }
    return { x: cx + (e.spawn.x - cx) * 0.6, y: m.H * T * 0.6, hold: 1 };
  }
  if (G.mode === 'ball' && G.ball) { const b = G.ball, g = ballGoalPt(e.team), own = ballGoalPt(1 - e.team);
    if (b.gone) return { x: e.spawn.x, y: e.spawn.y };
    if (b.h === e) return { x: g.x, y: g.y + (e.team === 0 ? T : -T), prio: 1 };
    if (!b.h) { // the two closest teammates go for a loose comet, the third hangs back between it and our goal
      const mates = G.ents.filter(o => o.type === 'b' && o.alive && o.team === e.team && !o.decoy).sort((p, q) => dist2(p.x, p.y, b.x, b.y) - dist2(q.x, q.y, b.x, b.y)), rank = mates.indexOf(e);
      if (rank <= 1) return { x: b.x + b.vx * 0.25, y: b.y + b.vy * 0.25, prio: rank === 0 || Math.hypot(b.x - e.x, b.y - e.y) < 4 * T };
      return { x: lerp(own.x, b.x, 0.45), y: lerp(own.y, b.y, 0.45) }; }
    if (b.h.team === e.team) return { x: clamp(lerp(b.h.x, g.x, 0.3) + (e.x > b.h.x ? 1 : -1) * T * 1.6, T, m.W * T - T), y: lerp(b.h.y, g.y, 0.3) }; // run ahead of our carrier
    return { x: b.h.x, y: b.h.y, prio: Math.hypot(b.h.x - e.x, b.h.y - e.y) > atkRange(e) * 0.8 }; // hunt their carrier
  }
  if (G.mode === 'hunt') return null;
  return null;
}
// Comet Ball carrier: kick at the goal once close with a clear line, or early when a defender closes in
function botCarry(e, ai) {
  const g = ballGoalPt(e.team), d = Math.hypot(g.x - e.x, g.y - e.y), near = G.ents.some(o => o.alive && o.type === 'b' && o.team !== e.team && dist2(o.x, o.y, e.x, e.y) < (1.7 * T) ** 2);
  if (ai.fireT <= 0 && (d < 6.5 * T || (near && d < 11 * T)) && los(e.x, e.y, g.x, g.y)) { const a = Math.atan2(g.y - e.y, g.x - e.x) + (1 - ai.sk) * 0.3 * (Math.random() - 0.5); e.aim = a; doAttack(e, a, d); ai.fireT = 0.6; }
}
const AOE_SUP = { barrage: 1, nova: 1, blackhole: 1, orbital: 1, freeze: 1, stun: 1, storm: 1 };
function botSuper(e, ai, t, aim) {
  if (e.sup < 1 || ai.fireT > 0.3) return;
  const k = e.def.sup.k, d = aim.d, hpF = e.hp / e.maxHp, rng = supRange(e);
  const near = G.ents.filter(o => o.alive && o.type === 'b' && o.team !== e.team && Math.hypot(o.x - e.x, o.y - e.y) < 3 * T).length;
  let go = false, a = aim.a, dist = d;
  // area supers: count how many foes the blast would catch and aim at the middle of the pack
  let packN = 0, cx = 0, cy = 0;
  if (AOE_SUP[k]) { for (const o of G.ents) if (o.alive && o.type === 'b' && o.team !== e.team && Math.hypot(o.x - t.x, o.y - t.y) < 2.6 * T && visibleTo(o, e.team)) { packN++; cx += o.x; cy += o.y; }
    if (packN > 1) { cx /= packN; cy /= packN; a = Math.atan2(cy - e.y, cx - e.x); dist = Math.hypot(cx - e.x, cy - e.y); } }
  switch (k) {
    case 'barrage': case 'stun': go = d < atkRange(e) * 0.85 && los(e.x, e.y, t.x, t.y); break;
    case 'laser': case 'missile': case 'drones': go = d < rng * 0.85; break;
    case 'hook': go = d < rng * 0.9 && d > 2.2 * T && los(e.x, e.y, t.x, t.y); break;
    case 'dash': go = d < 4 * T && (t.hp < t.maxHp * 0.6 || e.def.role === 'Assassin'); break;
    case 'leap': case 'blink': case 'rift': go = d < rng * 0.95 && (t.hp < t.maxHp * 0.55 || near === 0 || e.def.role === 'Tank'); break;
    case 'orbital': case 'blackhole': case 'storm': case 'freeze': go = d < rng; break;
    case 'heal': { const hurtAlly = G.ents.find(o => o.alive && o.type === 'b' && o.team === e.team && o.hp < o.maxHp * 0.6 && Math.hypot(o.x - e.x, o.y - e.y) < rng); if (hurtAlly) { go = true; a = Math.atan2(hurtAlly.y - e.y, hurtAlly.x - e.x); dist = Math.hypot(hurtAlly.y - e.y, hurtAlly.x - e.x); } break; }
    case 'buff': case 'bubble': case 'turret': case 'decoy': case 'wall': go = d < atkRange(e) * 1.1; break;
    case 'shield': case 'cloak': go = (hpF < 0.65 && d < 5 * T) || (d < 3 * T); break;
    case 'nova': go = d < 2.6 * T; break;
    case 'rewind': go = hpF < 0.35; break;
  }
  // escape: movement supers double as a getaway when badly hurt
  if (!go && ai.state === 'retreat' && hpF < 0.3 && ai.sk > 0.5 && (k === 'dash' || k === 'leap' || k === 'blink')) {
    const sp = e.spawn; a = Math.atan2(sp.y - e.y, sp.x - e.x); dist = Math.min(rng || 4 * T, Math.hypot(sp.x - e.x, sp.y - e.y)); go = dist > T;
  }
  // skilled bots don't blow an area super on one healthy target; they wait (a while) for a better moment
  if (go && AOE_SUP[k] && ai.sk > 0.6 && packN < 2 && t.hp > t.maxHp * 0.5 && hpF > 0.45 && G.t - (ai.supReady || (ai.supReady = G.t)) < 7) go = false;
  if (go) { doSuper(e, a, dist); ai.fireT = 0.3; ai.supReady = 0; }
  if (e.hasOD && e.od >= 1 && d < atkRange(e)) doOD(e);
}
function botTech(e, ai, t) {
  if (!e.tech || e.techN <= 0 || e.techCD > 0 || Math.random() > 0.15 * ai.sk) return;
  const hpF = e.hp / e.maxHp, d = t ? Math.hypot(t.x - e.x, t.y - e.y) : 1e9;
  let go = false, a = e.aim;
  switch (e.tech) {
    case 'heal': go = hpF < 0.4; break;
    case 'shield': go = hpF < 0.5 && d < 5 * T; break;
    case 'blink': go = ai.state === 'retreat' || (t && d < 5 * T && t.hp < t.maxHp * 0.3); if (ai.state === 'retreat' && t) a = Math.atan2(e.y - t.y, e.x - t.x); break;
    case 'pulse': go = d < 2.2 * T; break;
    case 'haste': go = ai.state === 'retreat' || (t && d < 7 * T && t.hp < t.maxHp * 0.4); break;
    case 'reload': go = e.ammo < 1 && d < atkRange(e); break;
    case 'mine': go = ai.state === 'retreat' || d < 2 * T; break;
    case 'emp': go = d < 3.2 * T; break;
    case 'barrier': go = ai.state === 'retreat' && t; if (t) a = Math.atan2(t.y - e.y, t.x - e.x); break;
    case 'surge': go = e.sup < 0.65 && d < atkRange(e); break;
  }
  if (go) doTech(e, a);
}
// Core Rush: the other team is counting down, or sits on 8+ cores ahead of us and about to start
function rushThreat(team) { if (G.mode !== 'rush') return false; if (G.hold) return G.hold.team !== team; const en = teamCores(1 - team); return en >= 8 && en > teamCores(team); }
function teamCores(team) { let n = 0; for (const e of G.ents) if (e.type === 'b' && e.team === team && e.alive && !e.decoy) n += e.cores; return n; }
