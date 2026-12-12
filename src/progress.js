// ===================== MISSIONS · MASTERY · TROPHIES =====================
const CUR_N = { flux: 'Flux', cores: 'Power Cores', signal: 'Signal', prisms: 'Prisms', xp: 'XP' };
function give(r) { const s = SAVE.d; if (r.k === 'pod') s.pods[r.r] = (s.pods[r.r] || 0) + 1; else s[r.k] = (s[r.k] || 0) + r.v; }
function rewChip(r) { return r.k === 'pod' ? `<span class="rchip">${ico('pod')}${POD[r.r].n}</span>` : `<span class="rchip">${ico(r.k === 'xp' ? 'xp' : r.k)}${fmt(r.v)}</span>`; }

// ---------- daily missions: 3 drawn each day from a rotating pool ----------
const MISSIONS = [
  { id: 'win3', t: 'Win 3 matches', n: 3, f: c => +c.win, r: { k: 'flux', v: 150 } },
  { id: 'play5', t: 'Play 5 matches', n: 5, f: c => 1, r: { k: 'cores', v: 70 } },
  { id: 'ko10', t: 'Score 10 takedowns', n: 10, f: c => c.ko, r: { k: 'cores', v: 90 } },
  { id: 'ko5', t: 'Get 5 takedowns in one match', n: 5, max: 1, f: c => c.ko, r: { k: 'signal', v: 80 } },
  { id: 'dmg30', t: 'Deal 30K damage', n: 30000, f: c => c.dmg, r: { k: 'xp', v: 220 } },
  { id: 'dmg12', t: 'Deal 12K damage in one match', n: 12000, max: 1, f: c => c.dmg, r: { k: 'flux', v: 180 } },
  { id: 'sup6', t: 'Cast 6 Supers', n: 6, f: c => c.sup, r: { k: 'xp', v: 200 } },
  { id: 'raid', t: 'Topple a Titan in Titan Raid', n: 1, f: c => +(c.mode === 'raid' && c.win), r: { k: 'prisms', v: 15 } },
  { id: 'hunt', t: 'Win 2 Star Hunt matches', n: 2, f: c => +(c.mode === 'hunt' && c.win), r: { k: 'flux', v: 170 } },
  { id: 'rush', t: 'Win 2 Core Rush matches', n: 2, f: c => +(c.mode === 'rush' && c.win), r: { k: 'signal', v: 90 } },
  { id: 'uplink', t: 'Win 2 Uplink matches', n: 2, f: c => +(c.mode === 'uplink' && c.win), r: { k: 'cores', v: 100 } },
  { id: 'skirm', t: 'Win 2 Starfall Skirmish matches', n: 2, f: c => +(c.mode === 'skirmish' && c.win), r: { k: 'prisms', v: 10 } },
  { id: 'swarm', t: 'Survive all waves of Swarm Siege', n: 1, f: c => +(c.mode === 'swarm' && c.win), r: { k: 'prisms', v: 15 } },
  { id: 'ball', t: 'Win 2 Comet Ball matches', n: 2, f: c => +(c.mode === 'ball' && c.win), r: { k: 'prisms', v: 12 } },
  { id: 'duel', t: 'Win 2 Duels', n: 2, f: c => +(c.mode === 'duel' && c.win), r: { k: 'prisms', v: 12 } },
  { id: 'orbs', t: 'Grab 4 power orbs', n: 4, f: c => c.orbs || 0, r: { k: 'cores', v: 80 } },
  { id: 'mut', t: 'Win 2 matches with the Daily Mutator on', n: 2, f: c => +(!!c.mut && c.win), r: { k: 'flux', v: 200 } },
  { id: 'orbit', t: 'Finish top 4 in Last Orbit twice', n: 2, f: c => +(c.mode === 'orbit' && c.top4), r: { k: 'flux', v: 200 } },
  { id: 'tank', t: 'Win a match as a Tank', n: 1, f: c => +(c.role === 'Tank' && c.win), r: { k: 'cores', v: 80 } },
  { id: 'support', t: 'Win a match as a Support', n: 1, f: c => +(c.role === 'Support' && c.win), r: { k: 'signal', v: 90 } },
  { id: 'assassin', t: 'Score 6 takedowns as an Assassin', n: 6, f: c => c.role === 'Assassin' ? c.ko : 0, r: { k: 'flux', v: 160 } },
  { id: 'sniper', t: 'Deal 20K damage as a Sniper', n: 20000, f: c => c.role === 'Sniper' ? c.dmg : 0, r: { k: 'xp', v: 240 } },
  { id: 'striker', t: 'Win 2 matches as a Striker', n: 2, f: c => +(c.role === 'Striker' && c.win), r: { k: 'cores', v: 90 } },
  { id: 'arty', t: 'Deal 15K damage as Artillery or a Controller', n: 15000, f: c => c.role === 'Artillery' || c.role === 'Controller' ? c.dmg : 0, r: { k: 'signal', v: 90 } },
];
const MIS_BY = Object.fromEntries(MISSIONS.map(m => [m.id, m]));
function questState() {
  const s = SAVE.d, day = SAVE.today();
  if (!s.q || s.q.day !== day || !s.q.ids) {
    let h = 0; for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const R = mulberry(h + 7);
    const pool = MISSIONS.map(m => m.id), ids = [];
    while (ids.length < 3) { const id = pool.splice((R() * pool.length) | 0, 1)[0]; if (ids.length === 0 || !(ids.some(i => ['win3', 'hunt', 'rush', 'uplink'].includes(i)) && ['win3', 'hunt', 'rush', 'uplink'].includes(id))) ids.push(id); }
    s.q = { day, ids, v: [0, 0, 0], done: [0, 0, 0], bonus: 0 };
  }
  return s.q;
}
function questPanel() {
  const q = questState(), all = q.done.every(Boolean);
  return `<div class="quests pan slideR" style="--i:2"><b class="qt">Daily missions <span class="qbonus ${q.bonus ? 'got' : ''}" title="Finish all 3 for a bonus pod">${ico('pod')}${q.bonus ? '✓' : `${q.done.filter(Boolean).length}/3`}</span></b>${q.ids.map((id, i) => { const x = MIS_BY[id]; return `<div class="q ${q.done[i] ? 'done' : ''}"><span>${x.t}</span><span>${q.done[i] ? '✓' : fmt(Math.min(q.v[i], x.n)) + '/' + fmt(x.n)}</span><div class="qb"><i style="width:${Math.min(100, q.v[i] / x.n * 100)}%"></i></div><em>${rewChip(x.r)}</em></div>`; }).join('')}${all ? '' : `<small class="mut qhint">New missions every day · finish all 3 for a bonus pod</small>`}</div>`;
}
function questProgress(c) {
  const q = questState(), out = [];
  q.ids.forEach((id, i) => { if (q.done[i]) return; const x = MIS_BY[id], v = x.f(c) || 0; q.v[i] = x.max ? Math.max(q.v[i], v) : q.v[i] + v; if (q.v[i] >= x.n) { q.done[i] = 1; give(x.r); out.push(x.t); } });
  if (!q.bonus && q.done.every(Boolean)) { q.bonus = 1; give({ k: 'pod', r: 1 }); out.push('All daily missions: bonus Rare Pod'); }
  return out;
}

// ---------- pilot mastery ----------
const MASTERY = [[0, 'Unranked', '#8a92c8'], [120, 'Bronze I', '#e0955a'], [300, 'Bronze II', '#e0955a'], [550, 'Bronze III', '#e0955a'], [900, 'Silver I', '#cfe0ff'], [1350, 'Silver II', '#cfe0ff'], [1900, 'Silver III', '#cfe0ff'], [2600, 'Gold I', '#ffd23a'], [3500, 'Gold II', '#ffd23a'], [4600, 'Gold III', '#ffd23a'], [6000, 'Nova Master', '#ff5df2']];
const MASTERY_R = [null, { k: 'flux', v: 80 }, { k: 'cores', v: 60 }, { k: 'signal', v: 80 }, { k: 'flux', v: 160 }, { k: 'cores', v: 120 }, { k: 'prisms', v: 20 }, { k: 'flux', v: 300 }, { k: 'signal', v: 250 }, { k: 'prisms', v: 40 }, { k: 'prisms', v: 100 }];
function mastTier(m) { let t = 0; for (let i = 0; i < MASTERY.length; i++) if ((m || 0) >= MASTERY[i][0]) t = i; return t; }
function mastGain(c) { return 18 + (c.win ? 30 : 0) + c.ko * 4 + Math.round(c.dmg / 2500) + (c.mode === 'raid' && c.win ? 25 : 0); }
function addMastery(p, n) { const a = mastTier(p.m); p.m = (p.m || 0) + n; const b = mastTier(p.m), ups = []; for (let t = a + 1; t <= b; t++) { give(MASTERY_R[t]); ups.push(t); } return ups; }
function mastIco(t, size = 34) {
  const c = MASTERY[t][2], n = t === 0 ? '' : t === 10 ? '★' : ['I', 'II', 'III'][(t - 1) % 3];
  return `<svg class="mbadge" viewBox="0 0 40 40" width="${size}" height="${size}"><path d="M20 2l15 8v14c0 8-7 12-15 14C12 36 5 32 5 24V10z" fill="#0b0420"/><path d="M20 5l12 6.5v12.3c0 6.5-5.6 9.8-12 11.5-6.4-1.7-12-5-12-11.5V11.5z" fill="${c}"/><path d="M20 5l12 6.5v4L20 9 8 15.5v-4z" fill="#fff" opacity=".45"/><text x="20" y="27" text-anchor="middle" font-family="Russo One" font-size="${n.length > 1 ? 11 : 13}" fill="#0b0420">${n}</text></svg>`;
}
function mastTitle(d, t) { if (!d || typeof kitOf !== 'function') return ''; const K = kitOf(d); return t >= 10 ? K.titles[2] : t >= 7 ? K.titles[1] : t >= 4 ? K.titles[0] : ''; }
function mastBox(p, d) {
  const m = p.m || 0, t = mastTier(m), ttl = mastTitle(d, t), nx = MASTERY[t + 1], f = nx ? (m - MASTERY[t][0]) / (nx[0] - MASTERY[t][0]) : 1;
  return `<div class="mast pan" style="--c:${MASTERY[t][2]}">${mastIco(t, 40)}<div class="mi"><small>Mastery${ttl ? ` · <em class="mtit">${ttl}</em>` : ''}</small><b>${MASTERY[t][1]}</b><div class="mbar"><i style="width:${Math.round(f * 100)}%"></i></div><span class="mut">${nx ? `${fmt(m)}/${fmt(nx[0])} · next ${rewChip(MASTERY_R[t + 1])}` : 'Fully mastered!'}</span></div></div>`;
}

// ---------- trophies ----------
const maxLvl = () => Math.max(...Object.values(SAVE.d.p).map(p => p.lvl || 1));
const maxMast = () => Math.max(0, ...Object.values(SAVE.d.p).map(p => mastTier(p.m)));
const ownedN = () => BRAWLERS.filter(b => SAVE.own(b.id)).length;
const TROPHIES = [
  { id: 'cx10', n: 'Rift Scholar', d: 'Discover 10 Rift Augments', v: s => s.codex && s.codex.a ? Object.keys(s.codex.a).length : 0, g: 10, r: { k: 'prisms', v: 30 } },
  { id: 'cxall', n: 'Rift Master', d: 'Discover every Rift Augment', v: s => s.codex && s.codex.a ? Object.keys(s.codex.a).length : 0, g: 44, r: { k: 'prisms', v: 120 } },
  { id: 'fus3', n: 'Alchemist', d: 'Discover 3 Augment Fusions', v: s => s.codex && s.codex.f ? Object.keys(s.codex.f).length : 0, g: 3, r: { k: 'cores', v: 200 } },
  { id: 'fusall', n: 'Grand Alchemist', d: 'Discover all 21 Augment Fusions', v: s => s.codex && s.codex.f ? Object.keys(s.codex.f).length : 0, g: 21, r: { k: 'prisms', v: 150 } },
  { id: 'leg10', n: 'Legend Drafter', d: 'Draft 10 Legendary augments', v: s => (s.codex && s.codex.leg) || 0, g: 10, r: { k: 'flux', v: 3000 } },
  { id: 'dodge50', n: 'Untouchable', d: 'Dodge 50 hits with Rift Dash', v: s => s.dodges || 0, g: 50, r: { k: 'flux', v: 1200 } },
  { id: 'dodge500', n: 'Ghost in the Rift', d: 'Dodge 500 hits with Rift Dash', v: s => s.dodges || 0, g: 500, r: { k: 'prisms', v: 80 } },
  { id: 'gnt5', n: 'Gauntlet Runner', d: 'Clear 5 rounds in one Rift Gauntlet run', v: s => s.gBest || 0, g: 5, r: { k: 'flux', v: 1500 } },
  { id: 'gnt10', n: 'Champion Slayer', d: 'Clear 10 rounds in one Rift Gauntlet run', v: s => s.gBest || 0, g: 10, r: { k: 'prisms', v: 60 } },
  { id: 'gnt20', n: 'Rift Unbroken', d: 'Clear 20 rounds in one Rift Gauntlet run', v: s => s.gBest || 0, g: 20, r: { k: 'prisms', v: 150 } },
  { id: 'evo10', n: 'Evolutionist', d: 'Evolve 10 augments to tier II in the Rift Gauntlet', v: s => s.evoN || 0, g: 10, r: { k: 'prisms', v: 40 } },
  { id: 'wraith5', n: 'Wraithslayer', d: 'Land the final blow on 5 Void Wraiths', v: s => s.wrK || 0, g: 5, r: { k: 'flux', v: 400 } },
  { id: 'rush1', n: 'Titan Breaker', d: 'Clear a Titan Rush', v: s => s.gRushW || 0, g: 1, r: { k: 'prisms', v: 100 } },
  { id: 'gtitan', n: 'Titanfall', d: 'Slay the Rift Titan in a Rift Gauntlet run', v: s => s.gTitans || 0, g: 1, r: { k: 'prisms', v: 60 } },
  { id: 'duel5', n: 'Duelist', d: 'Win 5 Duels', v: s => s.duelW || 0, g: 5, r: { k: 'prisms', v: 25 } },
  { id: 'duel25', n: 'Undefeated', d: 'Win 25 Duels', v: s => s.duelW || 0, g: 25, r: { k: 'prisms', v: 80 } },
  { id: 'orbs20', n: 'Orb Hoarder', d: 'Grab 20 power orbs', v: s => s.orbsT || 0, g: 20, r: { k: 'cores', v: 150 } },
  { id: 'brutal', n: 'Brutal Truth', d: 'Win a match with bots on Brutal', v: s => s.brutalW || 0, g: 1, r: { k: 'prisms', v: 30 } },
  { id: 'mut10', n: 'Mad Scientist', d: 'Win 10 matches with the Daily Mutator on', v: s => s.mutW || 0, g: 10, r: { k: 'signal', v: 250 } },
  { id: 'w1', n: 'First Light', d: 'Win your first match', v: s => s.wins, g: 1, r: { k: 'flux', v: 100 } },
  { id: 'w10', n: 'Rising Star', d: 'Win 10 matches', v: s => s.wins, g: 10, r: { k: 'cores', v: 120 } },
  { id: 'w50', n: 'Veteran', d: 'Win 50 matches', v: s => s.wins, g: 50, r: { k: 'prisms', v: 40 } },
  { id: 'w200', n: 'Living Legend', d: 'Win 200 matches', v: s => s.wins, g: 200, r: { k: 'prisms', v: 120 } },
  { id: 'g25', n: 'Warming Up', d: 'Play 25 matches', v: s => s.games, g: 25, r: { k: 'flux', v: 200 } },
  { id: 'g100', n: 'Frequent Flyer', d: 'Play 100 matches', v: s => s.games, g: 100, r: { k: 'signal', v: 300 } },
  { id: 'k50', n: 'Sharpshooter', d: 'Score 50 takedowns', v: s => s.kos || 0, g: 50, r: { k: 'flux', v: 200 } },
  { id: 'k250', n: 'Hunter', d: 'Score 250 takedowns', v: s => s.kos || 0, g: 250, r: { k: 'cores', v: 250 } },
  { id: 'k1000', n: 'Apex Predator', d: 'Score 1,000 takedowns', v: s => s.kos || 0, g: 1000, r: { k: 'prisms', v: 120 } },
  { id: 'b8', n: 'Unstoppable', d: 'Get 8 takedowns in one match', v: s => s.best || 0, g: 8, r: { k: 'signal', v: 150 } },
  { id: 'd100', n: 'Heavy Hitter', d: 'Deal 100K total damage', v: s => s.dmgT || 0, g: 1e5, r: { k: 'xp', v: 300 } },
  { id: 'd1m', n: 'Starbreaker', d: 'Deal 1M total damage', v: s => s.dmgT || 0, g: 1e6, r: { k: 'prisms', v: 80 } },
  { id: 'ws5', n: 'On Fire', d: 'Reach a 5-win streak', v: s => s.bestStreak || 0, g: 5, r: { k: 'flux', v: 300 } },
  { id: 'ws10', n: 'Supernova Streak', d: 'Reach a 10-win streak', v: s => s.bestStreak || 0, g: 10, r: { k: 'prisms', v: 60 } },
  { id: 'p10', n: 'Squad Goals', d: 'Own 10 pilots', v: ownedN, g: 10, r: { k: 'cores', v: 150 } },
  { id: 'p30', n: 'Fleet Admiral', d: 'Own 30 pilots', v: ownedN, g: 30, r: { k: 'prisms', v: 100 } },
  { id: 'p60', n: 'Full Roster', d: 'Own every pilot', v: ownedN, g: () => BRAWLERS.length, r: { k: 'prisms', v: 300 } },
  { id: 'gl500', n: 'Glory Bound', d: 'Reach 500 total Glory', v: () => SAVE.glory(), g: 500, r: { k: 'flux', v: 400 } },
  { id: 'gl2000', n: 'Celestial Path', d: 'Reach 2,000 total Glory', v: () => SAVE.glory(), g: 2000, r: { k: 'prisms', v: 150 } },
  { id: 'lv7', n: 'Overclocked', d: 'Upgrade a pilot to Power 7', v: maxLvl, g: 7, r: { k: 'signal', v: 200 } },
  { id: 'lv11', n: 'Maxed Out', d: 'Upgrade a pilot to Power 11', v: maxLvl, g: 11, r: { k: 'prisms', v: 80 } },
  { id: 'r1', n: 'Titan Slayer', d: 'Defeat a Titan in Titan Raid', v: s => s.raidWins || 0, g: 1, r: { k: 'prisms', v: 20 } },
  { id: 'r5', n: 'Colossus Crusher', d: 'Defeat a Mk.5 Titan', v: s => s.raidTier || 0, g: 5, r: { k: 'prisms', v: 60 } },
  { id: 'r10', n: 'Worldbreaker', d: 'Defeat a Mk.10 Titan', v: s => s.raidTier || 0, g: 10, r: { k: 'prisms', v: 150 } },
  { id: 'm4', n: 'Dedicated', d: 'Reach Silver I mastery with any pilot', v: maxMast, g: 4, r: { k: 'signal', v: 150 } },
  { id: 'm7', n: 'True Master', d: 'Reach Gold I mastery with any pilot', v: maxMast, g: 7, r: { k: 'prisms', v: 80 } },
  { id: 's7', n: 'Seven Suns', d: 'Log in 7 days in a row', v: s => s.streak || 0, g: 7, r: { k: 'flux', v: 300 } },
  { id: 'sup50', n: 'Super Charged', d: 'Cast 50 Supers', v: s => s.supT || 0, g: 50, r: { k: 'cores', v: 150 } },
  { id: 'sup300', n: 'Overdrive Engine', d: 'Cast 300 Supers', v: s => s.supT || 0, g: 300, r: { k: 'prisms', v: 60 } },
  { id: 'sk', n: 'Fashion Icon', d: 'Own 5 skins', v: s => Object.values(s.p).reduce((a, p) => a + Math.max(0, (p.skins || [0]).length - 1), 0), g: 5, r: { k: 'prisms', v: 40 } },
];
const trGoal = x => typeof x.g === 'function' ? x.g() : x.g;
function trophyState() { const s = SAVE.d; s.ach = s.ach || {}; return TROPHIES.map(x => { const v = x.v(s), g = trGoal(x); return { x, v, g, done: v >= g, got: !!s.ach[x.id] }; }); }
function trophyPend() { return trophyState().filter(t => t.done && !t.got).length; }
function trophyTier(x) { const r = x.r; return r.k === 'prisms' && r.v >= 100 ? 3 : r.k === 'prisms' ? 2 : 1; }
function trophyIco(tier, on) {
  const c = on ? ['#e0955a', '#cfe0ff', '#ffd23a'][tier - 1] : '#3a2f6a';
  return `<svg viewBox="0 0 40 40" width="46" height="46"><path d="M11 6h18v8a9 9 0 01-18 0z" fill="#0b0420"/><path d="M13 7.5h14v6.5a7 7 0 01-14 0z" fill="${c}"/><path d="M11 9H5c0 6 3 8 7 8M29 9h6c0 6-3 8-7 8" fill="none" stroke="#0b0420" stroke-width="3.5"/><path d="M11 9H5.5c.3 5 3 7 6.5 7M29 9h5.5c-.3 5-3 7-6.5 7" fill="none" stroke="${c}" stroke-width="1.6"/><path d="M17 22h6v6h-6z" fill="#0b0420"/><path d="M12 28h16v6H12z" fill="#0b0420"/><path d="M14 30h12v2.5H14z" fill="${c}"/>${on ? '<path d="M15 9h4v3h-4z" fill="#fff" opacity=".6"/>' : ''}</svg>`;
}
Object.assign(UI, {
  trophies() {
    const st = trophyState(), got = st.filter(t => t.got).length;
    st.sort((a, b) => (b.done && !b.got) - (a.done && !a.got) || (a.got - b.got) || (b.v / b.g) - (a.v / a.g));
    this.set(`${this.bar()}<div class="page"><div class="phead"><button class="btn ghost sm" data-a="home">← Back</button><h1>Trophies <span class="mut">${got}/${TROPHIES.length}</span></h1></div>
      <div class="trbar pan pop"><div class="trsum">${[1, 2, 3].map(tr => { const L = st.filter(t => trophyTier(t.x) === tr); return `<span>${trophyIco(tr, 1)}<b>${L.filter(t => t.got).length}/${L.length}</b><small>${['Bronze', 'Silver', 'Gold'][tr - 1]}</small></span>`; }).join('')}</div>
        <div class="trp"><small>${got} unlocked · ${st.filter(t => t.done && !t.got).length} ready to claim</small><div class="mbar"><i style="width:${Math.round(got / TROPHIES.length * 100)}%"></i></div></div>
        ${st.some(t => t.done && !t.got) ? `<button class="btn gold" data-a="claimAchAll">Claim all (${st.filter(t => t.done && !t.got).length})</button>` : ''}</div>
      ${codexHtml()}
      <div class="trgrid">${st.map((t, i) => { const tier = trophyTier(t.x), f = clamp(t.v / t.g, 0, 1); return `<div class="tro pan pop ${t.got ? 'got' : t.done ? 'ready' : ''}" style="--i:${i % 12}">${trophyIco(tier, t.got || t.done)}<div class="tri"><b>${t.x.n}</b><p>${t.x.d}</p>${t.got ? '<span class="chip">Unlocked</span>' : t.done ? `<button class="btn gold sm" data-a="claimAch" data-v="${t.x.id}">Claim ${rewChip(t.x.r)}</button>` : `<div class="mbar"><i style="width:${Math.round(f * 100)}%"></i></div><span class="mut">${fmt(Math.min(t.v, t.g))}/${fmt(t.g)} · ${rewChip(t.x.r)}</span>`}</div></div>`; }).join('')}</div></div>`, 'trophies');
  },
  claimAchAll() { const s = SAVE.d; s.ach = s.ach || {}; let n = 0; for (const x of TROPHIES) if (!s.ach[x.id] && x.v(s) >= trGoal(x)) { s.ach[x.id] = 1; give(x.r); n++; } if (!n) return; SAVE.save(); AU.play('upgrade'); AU.play('reveal', 2); this.toast(`${n} trophies unlocked`); this.trophies(); },
  claimAch(id) {
    const s = SAVE.d, x = TROPHIES.find(t => t.id === id); s.ach = s.ach || {};
    if (!x || s.ach[id] || x.v(s) < trGoal(x)) return;
    s.ach[id] = 1; give(x.r); SAVE.save(); AU.play('upgrade'); this.toast(`Trophy unlocked: ${x.n} · +${x.r.v || ''} ${CUR_N[x.r.k] || 'Pod'}`); this.trophies();
  },
});
function mastResult(mx) {
  const p = SAVE.pilot(mx.id); if (!p) return ''; const t = mastTier(p.m), nx = MASTERY[t + 1], f = nx ? (p.m - MASTERY[t][0]) / (nx[0] - MASTERY[t][0]) : 1;
  return `<div class="mxp mast pan pop" style="--c:${MASTERY[t][2]};--i:4">${mastIco(t, 40)}<div class="mi"><b>${esc(BY_ID[mx.id].name)} Mastery +${mx.mg}</b><div class="mbar"><i style="width:${Math.round(f * 100)}%"></i></div><span class="mut">${MASTERY[t][1]}${mx.ups.length ? ' · TIER UP! ' + mx.ups.map(u => rewChip(MASTERY_R[u])).join(' ') : nx ? ` · ${fmt(p.m)}/${fmt(nx[0])}` : ''}</span></div></div>`;
}
