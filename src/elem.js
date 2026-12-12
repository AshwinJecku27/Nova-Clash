// ===================== ELEMENTS =====================
// Every pilot fights with one of seven elements. Hits leave that element on the target as a visible status;
// a second element landing on top sets off a REACTION (28 of them: every pair, same-element overloads included).
// Teams also RESONATE: every possible mix of 2 or 3 elements (28 duos + 84 trios) is its own named bond with its own stats and aura.
const EL = {
  fire:  { n: 'Fire',    c: '#ff8a2a', c2: '#ffd23a', d: '#5a1400', A: 'Blazing',   N: 'Ember',   T: 'Inferno Trinity',   cell: 4,  st: 'Burning',    stat: 'dmg',   v: 0.06, sd: 'damage' },
  ice:   { n: 'Frost',   c: '#8ae6ff', c2: '#e8fbff', d: '#0a3050', A: 'Frozen',    N: 'Glacier', T: 'Eternal Winter',    cell: 12, st: 'Chilled',    stat: 'hp',    v: 0.08, sd: 'health' },
  shock: { n: 'Shock',   c: '#fff06a', c2: '#9ad8ff', d: '#3a3000', A: 'Crackling', N: 'Storm',   T: 'Thunder Covenant',  cell: 2,  st: 'Shocked',    stat: 'rl',    v: 0.08, sd: 'reload speed' },
  void:  { n: 'Void',    c: '#b46aff', c2: '#ff4df2', d: '#1a0538', A: 'Hollow',    N: 'Abyss',   T: 'Event Horizon',     cell: 13, st: 'Voidbound',  stat: 'sup',   v: 0.1,  sd: 'Super charge' },
  light: { n: 'Light',   c: '#ffe88a', c2: '#ffffff', d: '#4a3a00', A: 'Radiant',   N: 'Halo',    T: 'Celestial Choir',   cell: 9,  st: 'Exposed',    stat: 'regen', v: 0.3,  sd: 'regeneration' },
  toxic: { n: 'Toxic',   c: '#9dff4a', c2: '#3dd16a', d: '#0f3000', A: 'Venomous',  N: 'Bloom',   T: 'Plague Garden',     cell: 4,  st: 'Poisoned',   stat: 'tox',   v: 60,   sd: 'poison per hit' },
  kin:   { n: 'Kinetic', c: '#e8ecff', c2: '#ffd08a', d: '#2a2a3a', A: 'Iron',      N: 'Impact',  T: 'Juggernaut Pact',   cell: 7,  st: 'Staggered',  stat: 'spd',   v: 0.05, sd: 'move speed' },
};
const EL_K = Object.keys(EL);
// pure trios unlock a team-wide signature on top of their stats
const EL_PURE = { fire: 'Every hit sets foes burning.', ice: 'Every hit chills foes.', shock: 'Every 4th hit stuns for a moment.', void: 'Takedowns collapse into a pulling vortex.', light: 'Takedowns heal the whole team.', toxic: 'Poison spreads to foes nearby.', kin: 'Hits knock foes back.' };

// ---- reactions: [name, style, colour, colour2, blurb] ----
const RX = {
  'fire+fire': ['INFERNO', 'blast', '#ff7a1a', '#ffd23a', 'Burn erupts into a fireball.'],
  'ice+ice': ['DEEP FREEZE', 'freeze', '#8ae6ff', '#ffffff', 'Frozen solid for a moment.'],
  'shock+shock': ['OVERCHARGE', 'chain', '#fff06a', '#9ad8ff', 'Lightning leaps to every foe nearby.'],
  'void+void': ['EVENT HORIZON', 'vortex', '#b46aff', '#1a0538', 'A singularity drags foes in.'],
  'light+light': ['RADIANCE', 'nova', '#fff2a0', '#ffffff', 'A flash that heals your allies.'],
  'toxic+toxic': ['PLAGUE', 'cloud', '#9dff4a', '#3dd16a', 'Poison spreads to foes nearby.'],
  'kin+kin': ['CONCUSSION', 'quake', '#e8ecff', '#ffd08a', 'A shockwave hurls foes back.'],
  'fire+ice': ['STEAM BURST', 'steam', '#ffffff', '#ffb43a', 'Scalding steam blasts and slows.'],
  'fire+shock': ['OVERLOAD', 'blast', '#ffb43a', '#fff06a', 'An explosive surge with big knockback.'],
  'fire+void': ['HELLFIRE', 'vortex', '#ff5a2a', '#b46aff', 'A burning singularity.'],
  'fire+light': ['SOLAR FLARE', 'nova', '#ffd23a', '#ff7a1a', 'A sunburst of heavy damage.'],
  'fire+toxic': ['COMBUSTION', 'blast', '#c6ff4a', '#ff7a1a', 'The poison ignites in a wide blast.'],
  'fire+kin': ['SHRAPNEL BLAZE', 'shatter', '#ff9a4a', '#e8ecff', 'Burning shrapnel bursts outward.'],
  'ice+shock': ['SUPERCONDUCT', 'chain', '#8ae6ff', '#fff06a', 'Stuns and arcs to a nearby foe.'],
  'ice+void': ['ABSOLUTE ZERO', 'freeze', '#b4c8ff', '#b46aff', 'A long freeze from the cold of space.'],
  'ice+light': ['PRISM FROST', 'shatter', '#bff4ff', '#fff2a0', 'Refracting ice shards cut all around.'],
  'ice+toxic': ['FROSTBITE', 'cloud', '#8ae6ff', '#9dff4a', 'A freezing, poisonous mist.'],
  'ice+kin': ['SHATTER', 'shatter', '#e8fbff', '#8ae6ff', 'Frozen armour breaks for big damage.'],
  'shock+void': ['ION COLLAPSE', 'vortex', '#fff06a', '#b46aff', 'Pulls in and stuns.'],
  'shock+light': ['RADIANT ARC', 'chain', '#ffffff', '#fff06a', 'Holy lightning chains through foes.'],
  'shock+toxic': ['CORROSION', 'cloud', '#c6ff4a', '#fff06a', 'Foes take 25% more damage for a while.'],
  'shock+kin': ['THUNDERCLAP', 'quake', '#fff06a', '#e8ecff', 'Stuns and knocks back.'],
  'void+light': ['ECLIPSE', 'nova', '#1a0538', '#ffe88a', 'Massive damage and exposes the target.'],
  'void+toxic': ['BLIGHT RIFT', 'vortex', '#9dff4a', '#b46aff', 'A poisonous rift that drags foes in.'],
  'void+kin': ['GRAVITY CRUSH', 'vortex', '#b46aff', '#e8ecff', 'Crushing gravity damage.'],
  'light+toxic': ['PURGE', 'nova', '#fff2a0', '#9dff4a', 'Burns the poison out and heals allies.'],
  'light+kin': ['JUDGMENT', 'pillar', '#ffe88a', '#ffffff', 'A pillar of light; brutal on weak foes.'],
  'toxic+kin': ['SPORE BURST', 'cloud', '#9dff4a', '#e8ecff', 'A cloud of choking spores.'],
};
function rxKey(a, b) { const i = EL_K.indexOf(a), j = EL_K.indexOf(b); return i <= j ? a + '+' + b : b + '+' + a; }

// ---- team resonance: every multiset of 2-3 elements gets a unique name and stat blend ----
function resonanceOf(els) {
  const L = els.filter(Boolean).slice().sort((a, b) => EL_K.indexOf(a) - EL_K.indexOf(b)); if (L.length < 2) return null;
  const cnt = {}; for (const e of L) cnt[e] = (cnt[e] || 0) + 1; const ks = Object.keys(cnt);
  let name;
  if (L.length === 2) name = ks.length === 1 ? `Twin ${EL[ks[0]].N}` : `${EL[L[0]].A} ${EL[L[1]].N}`;
  else if (ks.length === 1) name = EL[ks[0]].T;
  else if (ks.length === 2) { const dbl = ks.find(k => cnt[k] === 2), one = ks.find(k => cnt[k] === 1); name = `Twin-${EL[dbl].N} ${EL[one].N}`; }
  else name = `${EL[L[0]].A} ${EL[L[1]].N} ${['Accord', 'Pact', 'Covenant', 'Concord', 'Union'][(EL_K.indexOf(L[0]) * 7 + EL_K.indexOf(L[1]) * 3 + EL_K.indexOf(L[2])) % 5]} of ${EL[L[2]].N}`;
  // stats: each element's bonus, stacking with diminishing returns, plus a prismatic bonus for three different elements
  const fx = { dmg: 0, hp: 0, rl: 0, sup: 0, regen: 0, tox: 0, spd: 0 }; const lines = [];
  for (const k of ks) { const n = cnt[k], m = n === 1 ? 1 : n === 2 ? 1.75 : 2.4, E = EL[k]; fx[E.stat] += E.v * m; }
  if (ks.length === 3) { for (const k of ['dmg', 'hp', 'rl', 'sup']) fx[k] += 0.03; lines.push('Prismatic: +3% damage, health, reload and Super charge'); }
  for (const k of ks) { const E = EL[k], v = fx[E.stat]; lines.unshift(E.stat === 'tox' ? `+${Math.round(v)} poison per hit` : `+${Math.round(v * 100)}% ${E.sd}`); }
  const pure = ks.length === 1 && L.length === 3 ? ks[0] : null; if (pure) lines.push(EL_PURE[pure]);
  return { key: L.join('+'), name, els: L, fx, pure, lines };
}
// apply a resonance to every member of a team (called once when a match starts)
function applyResonance(team) {
  if (!G.ents) return null; const mem = G.ents.filter(e => e.type === 'b' && e.team === team && !e.minion); if (mem.length < 2 || G.mode === 'orbit' || G.mode === 'duel') return null;
  const R = resonanceOf(mem.slice(0, 3).map(e => elemOf(e.def))); if (!R) return null;
  for (const e of mem) { const f = R.fx; e.dmgMul *= 1 + f.dmg; e.maxHp = Math.round(e.maxHp * (1 + f.hp)); e.hp = e.maxHp; e.rlK = 1 + f.rl; e.supK = 1 + f.sup; e.regK = 1 + f.regen; e.tox = f.tox; e.spdK = 1 + f.spd; e.res = R; }
  return R;
}

// ---- statuses + reactions on hit ----
function elemStatus(t, d, src) {
  if (!t || t.type !== 'b' || !src || src.type !== 'b' || src.team === t.team || !t.alive || d <= 0) return;
  const el = elemOf(src.def), S = t.els || (t.els = {}), now = G.t; const R = src.res;
  // team signatures and poison ride along with every hit
  if (src.tox > 0) hurt(t, src.tox * (src.dmgMul || 1), src, { dot: 1, noCrit: true });
  if (R && R.pure && t.auth) { const p = R.pure; if (p === 'fire') { t.st.burn = Math.max(t.st.burn || 0, 1.5); t.st.burnBy = src; } else if (p === 'ice') { t.st.slow = Math.max(t.st.slow || 0, 0.8); t.st.slowV = Math.max(t.st.slowV || 0, 0.2); } else if (p === 'shock') { src.pc4 = (src.pc4 || 0) + 1; if (src.pc4 % 4 === 0) t.st.stun = Math.max(t.st.stun || 0, 0.35); } else if (p === 'kin') { const a = Math.atan2(t.y - src.y, t.x - src.x); t.kbx = (t.kbx || 0) + Math.cos(a) * 140; t.kby = (t.kby || 0) + Math.sin(a) * 140; } }
  if ((t.rxT || -9) > now - 1.4) { S[el] = { t: now, n: 1 }; t.elS = el; return; } // reaction cooldown
  // find another element still on the target (or this one stacked high enough to overload)
  let other = null; for (const k in S) { if (now - S[k].t > 3) { delete S[k]; continue; } if (k !== el) other = k; }
  const cur = S[el] && now - S[el].t < 3 ? S[el] : null;
  if (other) { delete S[other]; delete S[el]; elemReact(t, src, el, other); }
  else if (cur && cur.n + 1 >= 4) { delete S[el]; elemReact(t, src, el, el); }
  else { S[el] = { t: now, n: (cur ? cur.n : 0) + 1 }; t.elS = el; t.elT = now; }
}
function elemReact(t, src, a, b) {
  const key = rxKey(a, b), X = RX[key]; if (!X) return; t.rxT = G.t; t.elS = null;
  const [nm, style, c1, c2] = X, x = t.x, y = t.y, auth = !G.net || t.auth, K = typeof kitOf === 'function' && kitOf(src.def);
  let dm = 1 + ((src.dmgMul || 1) - 1) * 0.6; if (K) { if ((a === K.el && b === K.sx) || (b === K.el && a === K.sx)) dm *= 1.3; if (K.q === 'storm') dm *= 1 + K.qv; }
  // gameplay (only where the target is simulated)
  const foes = (r) => G.ents.filter(e => e.type === 'b' && e.alive && e.team !== src.team && Math.hypot(e.x - x, e.y - y) < r);
  const pull = (r, k) => { for (const e of foes(r)) if (e.auth) { const dx = x - e.x, dy = y - e.y, l = Math.hypot(dx, dy) || 1; e.kbx = (e.kbx || 0) + dx / l * k; e.kby = (e.kby || 0) + dy / l * k; } };
  const push = (r, k) => { for (const e of foes(r)) if (e.auth) { const dx = e.x - x, dy = e.y - y, l = Math.hypot(dx, dy) || 1; e.kbx = (e.kbx || 0) + dx / l * k; e.kby = (e.kby || 0) + dy / l * k; } };
  const healA = v => { for (const e of G.ents) if (e.type === 'b' && e.alive && e.team === src.team && Math.hypot(e.x - x, e.y - y) < 260) { if (e === src) heal(e, v); else healBy(src, e, v); } };
  G.inRx = true; try { if (!G.net || netCtl(src) === 'me') switch (key) {
    case 'fire+fire': aoe(x, y, 110, 520 * dm, src, src.team, c1, { burn: 1 }); break;
    case 'ice+ice': t.st.stun = Math.max(t.st.stun || 0, 0.9); hurt(t, 260 * dm, src, { noCrit: true }); break;
    case 'shock+shock': for (const e of foes(260).slice(0, 4)) { hurt(e, 300 * dm, src, { noCrit: true }); addP({ k: 'zap', x, y: y - 30, x2: e.x, y2: e.y - 30, life: 0.25, c: c1 }); } break;
    case 'void+void': pull(260, 420); aoe(x, y, 120, 360 * dm, src, src.team, c1); break;
    case 'light+light': hurt(t, 320 * dm, src, { noCrit: true }); healA(600); break;
    case 'toxic+toxic': for (const e of foes(220)) { e.st.burn = Math.max(e.st.burn || 0, 3); e.st.burnBy = src; } hurt(t, 240 * dm, src, { noCrit: true }); break;
    case 'kin+kin': push(200, 520); aoe(x, y, 140, 300 * dm, src, src.team, c1); break;
    case 'fire+ice': aoe(x, y, 130, 420 * dm, src, src.team, '#ffffff', { slow: 0.4, slowT: 1.6 }); break;
    case 'fire+shock': push(180, 600); aoe(x, y, 120, 480 * dm, src, src.team, c1); break;
    case 'fire+void': pull(220, 360); aoe(x, y, 110, 380 * dm, src, src.team, c1, { burn: 1 }); break;
    case 'fire+light': aoe(x, y, 120, 640 * dm, src, src.team, c1); break;
    case 'fire+toxic': aoe(x, y, 170, 460 * dm, src, src.team, c1, { burn: 1 }); break;
    case 'fire+kin': aoe(x, y, 130, 420 * dm, src, src.team, c1, { burn: 1 }); push(150, 280); break;
    case 'ice+shock': t.st.stun = Math.max(t.st.stun || 0, 0.6); hurt(t, 300 * dm, src, { noCrit: true }); { const n = foes(240).find(e => e !== t); if (n) { n.st.stun = Math.max(n.st.stun || 0, 0.4); addP({ k: 'zap', x, y: y - 30, x2: n.x, y2: n.y - 30, life: 0.3, c: c2 }); } } break;
    case 'ice+void': t.st.stun = Math.max(t.st.stun || 0, 1.2); hurt(t, 220 * dm, src, { noCrit: true }); break;
    case 'ice+light': aoe(x, y, 150, 380 * dm, src, src.team, c1, { slow: 0.3 }); break;
    case 'ice+toxic': aoe(x, y, 150, 300 * dm, src, src.team, c1, { slow: 0.45, slowT: 2, burn: 1 }); break;
    case 'ice+kin': hurt(t, 700 * dm, src, { noCrit: true }); break;
    case 'shock+void': pull(200, 320); for (const e of foes(170)) e.st.stun = Math.max(e.st.stun || 0, 0.5); hurt(t, 260 * dm, src, { noCrit: true }); break;
    case 'shock+light': for (const e of foes(300).slice(0, 5)) { hurt(e, 340 * dm, src, { noCrit: true }); addP({ k: 'zap', x, y: y - 30, x2: e.x, y2: e.y - 30, life: 0.3, c: '#ffffff' }); } break;
    case 'shock+toxic': for (const e of foes(170)) { e.st.mark = Math.max(e.st.mark || 0, 4); } hurt(t, 220 * dm, src, { noCrit: true }); break;
    case 'shock+kin': t.st.stun = Math.max(t.st.stun || 0, 0.5); push(170, 460); hurt(t, 280 * dm, src, { noCrit: true }); break;
    case 'void+light': hurt(t, 720 * dm, src, { noCrit: true }); t.revealT = Math.max(t.revealT || 0, 5); t.st.mark = Math.max(t.st.mark || 0, 3); break;
    case 'void+toxic': pull(200, 300); for (const e of foes(200)) { e.st.burn = Math.max(e.st.burn || 0, 2.5); e.st.burnBy = src; } break;
    case 'void+kin': aoe(x, y, 140, 560 * dm, src, src.team, c1); pull(160, 220); break;
    case 'light+toxic': hurt(t, 420 * dm, src, { noCrit: true }); healA(450); break;
    case 'light+kin': hurt(t, (t.hp < t.maxHp * 0.4 ? 900 : 420) * dm, src, { noCrit: true }); break;
    case 'toxic+kin': aoe(x, y, 160, 360 * dm, src, src.team, c1, { slow: 0.25, burn: 1 }); break;
  } } finally { G.inRx = false; }
  rxFx(x, y, style, c1, c2, nm, src.local || t.local);
}
// reaction visuals: a style-specific burst plus the reaction's name popping off the target
function rxFx(x, y, style, c1, c2, nm, mine) {
  const R3o = typeof R3 !== 'undefined' && R3.ok && G.on;
  addP({ k: 'text', x, y: y - 10, vx: 0, vy: -90, drag: 1.8, life: 1.3, txt: nm + '!', c: c1, s: mine ? 30 : 24, rx: c2 });
  flash(x, y - 30, '#ffffff', 90, 0.12); ring(x, y, c1, 150, 0.45, 7); ring(x, y, c2, 95, 0.32, 4);
  if (R3o) { R3.flash(x, y, c1, 200, 1.6); if (R3.wave) R3.wave(x, y, 0.45, 0.22, 0.5); if (R3.gblast) R3.gblast(x, y, 120, 0.7); }
  if (mine) { G.shake = Math.max(G.shake || 0, 7); AU.play('crit', 0.8); AU.play('explode', 1.4, 0.5); }
  const sp = (n, v, col, life, s, g) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = rnd(0.5, 1) * v; addP({ k: 'spark', x, y: y - 30, vx: Math.cos(a) * u, vy: Math.sin(a) * u - 60, life: rnd(life * 0.6, life), c: i % 2 ? c1 : c2, s, g: g || 0, drag: 2 }); } };
  switch (style) {
    case 'blast': explosion(x, y, c1, 110); sp(18, 520, c1, 0.5, 4, 400); if (R3o) R3.chunks(x, y, 0.4, [c1, c2, '#ffffff'], 14, 3, 0.16, 0); break;
    case 'freeze': for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; addP({ k: 'shard', x: x + Math.cos(a) * 20, y: y - 30 + Math.sin(a) * 20, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320 - 80, life: 0.6, c: i % 2 ? c1 : '#ffffff', s: 14, drag: 3 }); } addP({ k: 'pillar', x, y, life: 0.5, c: c1, r: 40 }); if (R3o) R3.chunks(x, y, 0.8, ['#e8fbff', c1, '#bff4ff'], 16, 2.2, 0.2, 1); break;
    case 'chain': for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, r = rnd(60, 140); addP({ k: 'zap', x, y: y - 30, x2: x + Math.cos(a) * r, y2: y - 30 + Math.sin(a) * r, life: 0.25, c: i % 2 ? c1 : c2 }); } sp(14, 600, c1, 0.35, 3); break;
    case 'vortex': for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, r = rnd(120, 220); addP({ k: 'spark', x: x + Math.cos(a) * r, y: y - 20 + Math.sin(a) * r, vx: -Math.cos(a) * r * 2.6, vy: -Math.sin(a) * r * 2.6, life: 0.38, c: i % 2 ? c1 : c2, s: 4, drag: 0 }); } for (let i = 0; i < 3; i++) ring(x, y, i ? c1 : '#000000', 70 + i * 50, 0.5 + i * 0.1, 9 - i * 2); break;
    case 'nova': for (let i = 0; i < 3; i++) addP({ k: 'pillar', x: x + rnd(-14, 14), y, life: 0.4 + i * 0.12, c: i ? c1 : '#ffffff', r: 34 - i * 8 }); sp(22, 560, c1, 0.5, 4); for (const [c, r, l] of [['#ffffff', 80, 0.3], [c1, 160, 0.45], [c2, 230, 0.6]]) ring(x, y, c, r, l, 10); break;
    case 'cloud': for (let i = 0; i < 10; i++) { const a = Math.random() * TAU, r = rnd(10, 80); addP({ k: 'cloud', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.6, vx: Math.cos(a) * 40, vy: Math.sin(a) * 30 - 20, life: rnd(1.1, 1.7), c: i % 2 ? c1 : c2, s: rnd(26, 40) }); } break;
    case 'quake': for (let i = 0; i < 3; i++) ring(x, y, i ? c1 : '#ffffff', 90 + i * 70, 0.35 + i * 0.12, 12 - i * 3); if (R3o) R3.chunks(x, y, 0.3, ['#8a7ab8', c2, '#5a4a80'], 18, 3.4, 0.2, 0); G.shake = Math.max(G.shake || 0, mine ? 12 : 5); break;
    case 'steam': for (let i = 0; i < 14; i++) { const a = Math.random() * TAU, u = rnd(60, 200); addP({ k: 'puff', x, y: y - 20, vx: Math.cos(a) * u, vy: Math.sin(a) * u * 0.6 - 60, life: rnd(0.7, 1.1), c: i % 3 ? '#ffffff' : c2, s: rnd(14, 24), drag: 2 }); } sp(10, 360, c2, 0.4, 3); break;
    case 'shatter': for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, u = rnd(260, 520); addP({ k: 'shard', x, y: y - 30, vx: Math.cos(a) * u, vy: Math.sin(a) * u - 100, life: rnd(0.4, 0.7), c: i % 2 ? c1 : c2, s: rnd(10, 16), drag: 2.5 }); } break;
    case 'pillar': addP({ k: 'pillar', x, y, life: 0.7, c: c1, r: 54 }); addP({ k: 'pillar', x, y, life: 0.5, c: '#ffffff', r: 22 }); sp(16, 420, c1, 0.6, 4, -200); break;
  }
}
// ---- per-frame visuals: the element sitting on each pilot, and resonance auras ----
function elemVis(e, v, t) {
  if (!R3.ok) return; const A = R3.sa, N = R3.sn, x = e.x / T, z = e.y / T, hz = (e.z || 0) / T, P = v.P;
  let tint = null, ta = 0;
  const el = e.elS && e.els && e.els[e.elS] && G.t - e.els[e.elS].t < 3 ? e.elS : null;
  if (el && e.alive) { const f = 1 - (G.t - e.els[el].t) / 3, k = Math.min(1, f * 1.6), n = e.els[el].n || 1, E = EL[el]; tint = E.c; ta = (0.18 + Math.min(3, n) * 0.07) * k;
    // stack pips over the head
    for (let i = 0; i < Math.min(3, n); i++) N.add(x - 0.2 + i * 0.2, 2.2 + hz, z, 0.17, 0.17, t * 3 + i, E.c, 1.1, k, E.cell === 4 ? 11 : E.cell);
    switch (el) {
      case 'fire': for (let i = 0; i < 4; i++) { const ph = (t * 1.8 + i / 4) % 1, a = i * 1.7 + t; N.add(x + Math.cos(a) * 0.28, 0.3 + ph * 1.5 + hz, z + Math.sin(a) * 0.22, 0.45 * (1 - ph * 0.6), 0.7 * (1 - ph * 0.5), 0, ph < 0.3 ? '#fff0b0' : ph < 0.6 ? E.c2 : E.c, 1, k * (1 - ph), 4); } A.add(x, 0.8 + hz, z, 1.8, 1.8, 0, E.c, 0.9, 0.3 * k, 0); break;
      case 'ice': for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.4; N.add(x + Math.cos(a) * 0.36, 0.18 + (i % 2) * 0.35 + hz, z + Math.sin(a) * 0.3, 0.32, 0.42, a, '#e8fbff', 1.1, 0.9 * k, 12); } A.add(x, 0.12, z, 1.6, 1.6, t * 0.5, E.c, 1.2, 0.5 * k, 3); if (Math.random() < 0.2) addP({ k: 'puff', x: e.x + rnd(-14, 14), y: e.y, vx: rnd(-20, 20), vy: -20, life: 0.5, c: '#e8fbff', s: 8 }); break;
      case 'shock': if (Math.random() < 0.55) { const a = Math.random() * TAU, b = a + rnd(0.8, 2); R3.beam(x + Math.cos(a) * 0.35, 0.5 + Math.random() + hz, z + Math.sin(a) * 0.3, x + Math.cos(b) * 0.35, 0.4 + Math.random() + hz, z + Math.sin(b) * 0.3, 0.03, '#ffffff', k); } A.add(x, 0.9 + hz, z, 1.4 + Math.random() * 0.5, 1.4, Math.random() * 6, E.c, 1.6, 0.4 * k, 2); break;
      case 'void': N.add(x, 0.08, z, 1.7, 1.7, -t * 4, E.d, 1, 0.75 * k, 13); A.add(x, 0.1, z, 1.7, 1.7, -t * 4 + 1.5, E.c, 1.4, 0.7 * k, 13); for (let i = 0; i < 3; i++) { const ph = (t * 1.2 + i / 3) % 1, a = i * 2.1 - t * 3; A.add(x + Math.cos(a) * (0.7 - ph * 0.6), 0.3 + ph * 0.6 + hz, z + Math.sin(a) * (0.6 - ph * 0.5), 0.2, 0.2, 0, E.c2, 1.6, k * (1 - ph), 0); } break;
      case 'light': A.add(x, 2.55 + hz, z, 0.8, 0.8, t * 1.5, E.c, 1.8, 0.9 * k, 9); A.add(x, 2.55 + hz, z, 0.45, 0.45, -t * 2, '#ffffff', 2, k, 7); R3.beam(x, 0, z, x, 4, z, 0.22, E.c, 0.12 * k); break;
      case 'toxic': for (let i = 0; i < 4; i++) { const ph = (t * 0.9 + i / 4) % 1, a = i * 1.9; N.add(x + Math.cos(a) * 0.3, 0.3 + ph * 1.6 + hz, z + Math.sin(a) * 0.25, 0.22 * (0.6 + ph), 0.22 * (0.6 + ph), 0, i % 2 ? E.c : E.c2, 1, k * (1 - ph * ph), 3); } N.add(x, 0.06, z, 1.4, 1.4, 0, E.c2, 1, 0.35 * k, 4); break;
      case 'kin': for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; A.add(x + Math.cos(a) * 0.3, 2.1 + hz, z + Math.sin(a) * 0.25, 0.26, 0.26, 0, '#ffffff', 1.6, k, 7); } break;
    } }
  // resonance aura: the team's elements orbit at the feet in their own colours
  if (e.res && e.alive && R3.q > 0 && !(e.st.cloak > 0)) { const els = e.res.els; for (let i = 0; i < els.length; i++) { const a = t * 1.2 + i / els.length * TAU, E = EL[els[i]]; A.add(x + Math.cos(a) * 0.62, 0.14 + hz, z + Math.sin(a) * 0.5, 0.26, 0.26, t * 2, E.c, 1.5, 0.75, E.cell === 4 ? 11 : E.cell); } }
  // tint the pilot itself while an element sits on it
  if (P && P.mat && P.mat.userData.uStat) { const u = P.mat.userData.uStat.value; const cur = v.stA || 0, tgt = ta; v.stA = cur + (tgt - cur) * 0.25; if (tint) { const c = lin(tint); u.set(c[0], c[1], c[2], v.stA); } else u.w = v.stA; }
}
