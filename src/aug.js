// ---------- Rift Augments: a run-changing draft inside every match ----------
// Three times a match the Rift opens and every pilot drafts one of three augments. Picks stack, bots draft too,
// and the set travels in presence so remote clients replay twin volleys, bouncing shots and super echoes exactly.
const AUG_R = [{ n: 'Common', c: '#7dffef' }, { n: 'Rare', c: '#b98aff' }, { n: 'Epic', c: '#ffd23a' }, { n: 'Legendary', c: '#ff7af0' }, { n: 'Cursed', c: '#ff2a5a' }];
const AUGS = [
  { id: 'twin', n: 'Twin Fire', r: 1, c: '#30f0ff', d: 'Every third attack fires a second, half-power volley.', i: '<path d="M3 8h11M3 16h11"/><path d="M12 4l6 4-6 4M12 12l6 4-6 4"/>' },
  { id: 'vamp', n: 'Vampiric Rounds', r: 1, c: '#ff3d6e', d: 'Heal for 14% of all damage you deal.', i: '<path d="M12 21s-7-4.6-7-10a4 4 0 017-2.6A4 4 0 0119 11c0 5.4-7 10-7 10z"/><path d="M10 10l2 3 2-3" />' },
  { id: 'over', n: 'Overclock', r: 0, c: '#ffb43a', d: 'Reload 30% faster.', i: '<circle cx="12" cy="13" r="8"/><path d="M12 13l4-4M9 2h6"/>' },
  { id: 'heart', n: 'Titan Heart', r: 0, c: '#4dff9a', d: '+35% max health, healed in full.', i: '<path d="M12 20s-8-5-8-11a4.4 4.4 0 018-2.4A4.4 4.4 0 0120 9c0 6-8 11-8 11z"/><path d="M8 11h3l1-2 1.4 4 1-2H17"/>' },
  { id: 'fleet', n: 'Fleet Foot', r: 0, c: '#9dfcff', d: 'Move 18% faster.', i: '<path d="M4 17h9l5-6h3"/><path d="M3 12h6M5 7h7"/>' },
  { id: 'siphon', n: 'Super Siphon', r: 0, c: '#ffd23a', d: 'Charge your Super 45% faster.', i: '<path d="M12 2.4l2.9 6 6.6.8-4.8 4.6 1.2 6.6L12 17.2l-5.9 3.2 1.2-6.6-4.8-4.6 6.6-.8z"/>' },
  { id: 'chain', n: 'Arc Conductor', r: 1, c: '#fffbe0', d: 'Hits spark to a second foe nearby for 35% damage.', i: '<path d="M13 2L5 13h6l-2 9 9-12h-6z"/>' },
  { id: 'bounty', n: 'Volatile Bounty', r: 1, c: '#ff7a2a', d: 'Your takedowns detonate for 1000 damage around the fallen.', i: '<circle cx="11" cy="14" r="6.5"/><path d="M15.5 9.5L18 7M18 7l1.4-2.4M18 7l2.4 1.4"/>' },
  { id: 'guard', n: 'Last Bastion', r: 1, c: '#7ad8ff', d: 'Dropping below 40% health grants a big shield (every 18s).', i: '<path d="M12 2.6l8 3v6c0 5-3.6 8.4-8 10-4.4-1.6-8-5-8-10v-6z"/><path d="M8.6 12l2.4 2.4 4.6-4.6"/>' },
  { id: 'glass', n: 'Glass Cannon', r: 1, c: '#ff5ab4', d: '+38% damage, but -18% max health.', i: '<path d="M7 3h10l-2 8h-6z"/><path d="M12 11v6M8 21h8M10 6l1 2"/>' },
  { id: 'big', n: 'Heavy Payload', r: 0, c: '#ff9a3c', d: 'Your shots are 45% bigger and hit 10% harder.', i: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3"/>' },
  { id: 'bounce', n: 'Ricochet Rounds', r: 1, c: '#c6ff6a', d: 'Your shots bounce off walls once more.', i: '<path d="M3 20l7-14 4 8 7-10"/><path d="M17 4h4v4"/>' },
  { id: 'echo', n: 'Super Echo', r: 2, c: '#ff3df2', d: 'Your Super recasts itself at half power a moment later.', i: '<path d="M12 2.4l2.9 6 6.6.8-4.8 4.6 1.2 6.6L12 17.2l-5.9 3.2 1.2-6.6-4.8-4.6 6.6-.8z"/><path d="M3 5a12 12 0 000 14M21 5a12 12 0 010 14" opacity=".7"/>' },
  { id: 'hunt', n: 'Killer Instinct', r: 1, c: '#ff3d3d', d: 'Takedowns refill your ammo and give a 3s speed rush.', i: '<path d="M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v10M7 12h10"/>' },
  { id: 'od', n: 'Overdrive Junkie', r: 2, c: '#ff3df2', d: 'Unlocks Overdrive and fills it 70% faster.', i: '<path d="M4 18L10 6l3 7 3-5 4 10"/><circle cx="10" cy="6" r="1.6"/>' },
  { id: 'nova', n: 'Death Nova', r: 2, c: '#ffe14d', d: 'When you fall, you explode for 1400 damage.', i: '<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M16.2 16.2L19 19M5 19l2.8-2.8M16.2 7.8L19 5"/>' },
  { id: 'regen', n: 'Nanoweave', r: 0, c: '#4dff9a', d: 'Out of combat you heal twice as fast, and start 1s sooner.', i: '<path d="M12 4v16M4 12h16"/><circle cx="12" cy="12" r="9" opacity=".6"/>' },
  { id: 'halo', n: 'Star Halo', r: 3, c: '#ffe14d', d: 'Three blazing stars orbit you, shredding any foe they touch.', i: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8.5" stroke-dasharray="3 4"/><path d="M12 1.6l1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2-1.5-1.4 2-.3z"/>' },
  { id: 'storm', n: 'Thunderhead', r: 3, c: '#9ad8ff', d: 'A storm follows you: lightning strikes the nearest foe every 2.4s.', i: '<path d="M6 10a5 5 0 019.6-1.8A3.6 3.6 0 1117 15H7a3 3 0 01-1-5.8z"/><path d="M12 15l-2 4h3l-1.6 3.4"/>' },
  { id: 'phoenix', n: 'Phoenix Core', r: 3, c: '#ff7a2a', d: 'The first time you fall, you rise in flames at 60% health.', i: '<path d="M12 21c-4 0-6-3-6-6 0-4 4-5 3-10 3 1 4 4 4 6 1-1 1.6-2.6 1.4-4 2.4 2 3.6 4.6 3.6 8 0 3-2 6-6 6z"/><path d="M12 21c-1.6 0-2.6-1.2-2.6-2.6 0-1.8 2.6-3.4 2.6-3.4s2.6 1.6 2.6 3.4c0 1.4-1 2.6-2.6 2.6z"/>' },
  { id: 'thorns', n: 'Spiked Plating', r: 1, c: '#c8a0ff', d: 'Reflect 22% of the damage you take back at the attacker.', i: '<path d="M12 3l8 3v6c0 5-3.6 8.4-8 10-4.4-1.6-8-5-8-10V6z"/><path d="M12 3V1M20 6l2-1M4 6L2 5M12 22v1"/>' },
  { id: 'ammo', n: 'Extended Mag', r: 0, c: '#ffd23a', d: '+1 ammo bar.', i: '<rect x="8" y="3" width="8" height="18" rx="2"/><path d="M8 8h8M8 13h8"/>' },
  { id: 'sniper', n: 'Long Barrel', r: 0, c: '#30f0ff', d: '+20% attack range.', i: '<path d="M2 12h14M16 9v6M19 12h3"/><circle cx="19" cy="12" r="1.2"/>' },
  { id: 'frost', n: 'Frostbite Rounds', r: 1, c: '#9fe8ff', d: 'Your hits chill foes, slowing them 30% for 1s.', i: '<path d="M12 2v20M3.4 7l17.2 10M3.4 17L20.6 7"/><path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5"/>' },
  { id: 'burn', n: 'Ember Rounds', r: 1, c: '#ff7a2a', d: 'Your hits set foes ablaze.', i: '<path d="M12 21c-4 0-6.5-2.8-6.5-6 0-4.5 4.5-6 4-11 3 1.5 5 4.6 5 7 1-1 1.5-2.4 1.3-3.6 2.2 1.8 2.7 4.4 2.7 7.6 0 3.2-2.5 6-6.5 6z"/>' },
  { id: 'ssh', n: 'Super Shield', r: 1, c: '#7ad8ff', d: 'Casting your Super grants a shield worth 30% of your health.', i: '<path d="M12 2.6l8 3v6c0 5-3.6 8.4-8 10-4.4-1.6-8-5-8-10v-6z"/><path d="M12 7.5l1.4 2.9 3.2.4-2.3 2.2.6 3.2-2.9-1.6-2.9 1.6.6-3.2-2.3-2.2 3.2-.4z"/>' },
  { id: 'ghost', n: 'Phase Step', r: 1, c: '#d6c8ff', d: 'Taking a heavy hit turns you invisible for 1.5s (every 10s).', i: '<path d="M6 21V10a6 6 0 0112 0v11l-2-2-2 2-2-2-2 2-2-2z"/><circle cx="10" cy="10" r="1"/><circle cx="14" cy="10" r="1"/>' },
  { id: 'colossus', n: 'Colossus', r: 3, c: '#ff9a3c', d: 'Become a giant: +40% health, +30% damage, a little slower.', i: '<path d="M8 21v-6H6l1-7h10l1 7h-2v6"/><circle cx="12" cy="5" r="2.6"/><path d="M4 12l3-3M20 12l-3-3"/>' },
  { id: 'berserk', n: 'Berserker', r: 4, c: '#ff2a5a', d: '+50% damage while below half health.', x: 'No health regeneration.', i: '<path d="M4 20L14 10M14 10l2-6 4 4-6 2M4 20l3-1-2-2z"/><path d="M20 20L10 10M10 10L8 4 4 8l6 2"/>' },
  { id: 'overclock', n: 'Overclock', r: 4, c: '#ff4a2a', d: 'Reload 55% faster.', x: 'Take 18% more damage.', i: '<circle cx="12" cy="13" r="8"/><path d="M12 13l4-4M9 2h6M12 2v3"/>' },
  { id: 'gamble', n: 'Gambler', r: 4, c: '#ff6ad0', d: 'Every hit deals 0.3x to 2.4x damage at random.', x: 'Lady Luck is fickle.', i: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.3"/><circle cx="15" cy="15" r="1.3"/><circle cx="15" cy="9" r="1.3"/><circle cx="9" cy="15" r="1.3"/>' },
  { id: 'pact', n: 'Blood Pact', r: 4, c: '#c8001e', d: 'Heal for 32% of the damage you deal.', x: 'You bleed 1.5% health every second.', i: '<path d="M12 3c3 4.5 6 7.6 6 11a6 6 0 01-12 0c0-3.4 3-6.5 6-11z"/><path d="M9 15l6-3"/>' },
  { id: 'martyr', n: 'Martyr', r: 4, c: '#ffa03a', d: 'Explode for 2400 damage when you are taken down.', x: '-20% max health.', i: '<circle cx="11" cy="14" r="7"/><path d="M15 9l3-3M18 6l2-1M18 6l1-2"/>' },
  { id: 'hole', n: 'Singularity', r: 3, c: '#9a5aff', d: 'Your Super tears open a black hole that drags in and crushes foes.', i: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3a9 9 0 019 9M21 12a9 9 0 01-9 9M12 21a9 9 0 01-9-9M3 12a9 9 0 019-9" stroke-dasharray="4 3"/>' },
  { id: 'chrono', n: 'Chrono Loop', r: 3, c: '#4dd8ff', d: 'Near death, time rewinds your health to 4 seconds ago (every 15s).', i: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M4 5l3 2M7 3v4H3"/>' },
  { id: 'dreload', n: 'Quickdraw Step', r: 0, c: '#ffe14d', d: 'Rift Dash reloads 1 ammo.', i: '<path d="M3 12h8M7 8l4 4-4 4"/><rect x="14" y="6" width="6" height="12" rx="1.5"/>' },
  { id: 'dtrail', n: 'Afterimage', r: 1, c: '#ff7af0', d: 'Rift Dash leaves a searing trail that blasts foes for 600.', i: '<path d="M2 16h6M4 12h8M2 8h6"/><circle cx="17" cy="12" r="4"/>' },
  { id: 'dcd', n: 'Phase Runner', r: 2, c: '#7dffef', d: 'Rift Dash recharges 40% faster and gives a burst of speed.', i: '<path d="M4 18l6-6-6-6M12 18l6-6-6-6"/>' },
  { id: 'exec', n: 'Executioner', r: 1, c: '#ff4a6a', d: 'Hits on foes below 25% health deal 60% more damage.', i: '<path d="M5 19L15 9M15 9l2-5 3 3-5 2"/><path d="M3 21l3-1-2-2z"/><circle cx="17" cy="17" r="3"/>' },
  { id: 'overheal', n: 'Overflow', r: 1, c: '#7dffc8', d: 'Healing beyond full health becomes a shield (up to 30% health).', i: '<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/><path d="M4 4h16" />' },
  { id: 'static', n: 'Static Charge', r: 1, c: '#bff4ff', d: 'Every 4th hit on a foe stuns it for 0.5s.', i: '<path d="M13 2L6 13h5l-1 9 8-12h-5z"/><circle cx="19" cy="5" r="1.5"/>' },
  { id: 'cap', n: 'Capacitor', r: 0, c: '#ffe14d', d: 'Every life starts with 40% Super charge.', i: '<rect x="5" y="7" width="14" height="10" rx="2"/><path d="M9 7V4M15 7V4M9 12h6"/>' },
  { id: 'slipg', n: 'Slip Guard', r: 0, c: '#9dfcff', d: 'Rift Dash grants 1.5s of 35% damage reduction.', i: '<path d="M12 3l7 3v5c0 4.6-3 7.8-7 9-4-1.2-7-4.4-7-9V6z"/><path d="M8 12h8M13 9l3 3-3 3"/>' },
  { id: 'crit', n: 'Lucky Star', r: 1, c: '#ffd23a', d: '18% chance for any hit to deal double damage.', i: '<path d="M12 2.4l2.9 6 6.6.8-4.8 4.6 1.2 6.6L12 17.2l-5.9 3.2 1.2-6.6-4.8-4.6 6.6-.8z"/><path d="M12 8v5M12 15.4v.1"/>' },
];
const AUG_NOECHO = { dash: 1, leap: 1, blink: 1, hook: 1, cloak: 1, rewind: 1, decoy: 1, shield: 1, turret: 1, wall: 1 };
const AUG = {}; AUGS.forEach((a, i) => { a.idx = i; AUG[a.id] = a; });
const AUG_AT = [20, 52, 88], AUG_AT_P = [4, 14, 26], AUG_AT_R = [12, 37, 62, 87, 112, 137], AUG_LIFE = 10;
function augLeg(n) { return G.mut === 'rift' ? n === 3 || n === 6 : n >= 3; }
function augOn() { return false; } // Rift Augments retired
// Augment Evolution (Rift Gauntlet): drafting an augment you already own evolves it to tier II
const AUG_EVO = { over: 'Reload 30% faster again.', heart: 'Another +35% max health.', fleet: 'Another +18% move speed.', siphon: 'Super charges 45% faster again.', glass: 'Another +38% damage and -18% health.', big: 'Another +10% damage.', ammo: 'Another ammo bar.', sniper: 'Another +20% range.',
  vamp: 'Heal for 24% of damage dealt.', crit: '30% chance to crit.', thorns: 'Reflect 38% of damage taken.', frost: 'Chill slows 45% for 1.6s.', burn: 'Burns last 75% longer.', chain: 'Arcs deal 55% damage.', twin: 'Every second attack fires a twin volley.' };
function augLv(e, id) { return e && e.aug ? e.aug[id] || 0 : 0; }
function augEvoOk(e, id) { return !!(AUG_EVO[id] && augLv(e, id) === 1 && G.cfg && G.cfg.gaunt); }
function augHas(e, id) { return !!(e && e.aug && e.aug[id]); }
// augment schools: collect 3 of one school for a set bonus
const AUG_SETS = {
  off: { n: 'Onslaught', c: '#ff5a6a', ico: '⚔', d: '+12% damage', ids: ['twin', 'crit', 'glass', 'big', 'sniper', 'gamble', 'berserk', 'over', 'bounce', 'ammo', 'exec'] },
  def: { n: 'Bulwark', c: '#4dff9a', ico: '⛨', d: '+18% max health', ids: ['heart', 'guard', 'thorns', 'regen', 'ssh', 'chrono', 'colossus', 'vamp', 'pact', 'overheal'] },
  mob: { n: 'Slipstream', c: '#7dffef', ico: '»', d: '+10% speed, Rift Dash recharges 25% faster', ids: ['fleet', 'hunt', 'ghost', 'dreload', 'dtrail', 'dcd', 'overclock', 'slipg'] },
  ele: { n: 'Overload', c: '#ffb43a', ico: 'ϟ', d: '+20% damage to slowed, burning or stunned foes', ids: ['chain', 'frost', 'burn', 'storm', 'bounty', 'halo', 'static'] },
  sup: { n: 'Overcharge', c: '#b98aff', ico: '★', d: '+25% Super charge', ids: ['siphon', 'echo', 'nova', 'od', 'hole', 'phoenix', 'martyr', 'cap'] },
};
const AUG_SET_OF = {}; for (const k in AUG_SETS) for (const id of AUG_SETS[k].ids) AUG_SET_OF[id] = k;
function augSetN(e, k) { return (e.augL || []).filter(id => AUG_SET_OF[id] === k).length; }
function augSetCheck(e, quiet) {
  e.setB = e.setB || {}; for (const k in AUG_SETS) { if (e.setB[k] || augSetN(e, k) < 3) continue; e.setB[k] = 1; const S = AUG_SETS[k];
    if (e.auth) { if (k === 'off') e.dmgMul = (e.dmgMul || 1) * 1.12; else if (k === 'def') { e.maxHp = Math.round(e.maxHp * 1.18); e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.18); } else if (k === 'mob') e.spdK = (e.spdK || 1) * 1.1; else if (k === 'sup') e.supK = (e.supK || 1) * 1.25; }
    if (quiet || !e.alive || !G.on) continue;
    if (augNear(e)) { for (let i = 0; i < 2; i++) ring(e.x, e.y - 20, S.c, 110 + i * 60, 0.5, 6); if (typeof R3 !== 'undefined' && R3.fx3) R3.fx3('col', e.x, e.y, { r: 0.8, h: 8, c: S.c, life: 0.7 }); }
    if (e.local) { G.fusBan = { t: 0, n: S.ico + ' ' + S.n.toUpperCase(), d: S.d, c: S.c, lab: 'SET BONUS · 3 ' + ({ off: 'OFFENSE', def: 'DEFENSE', mob: 'MOBILITY', ele: 'ELEMENTAL', sup: 'SUPER' })[k] + ' AUGMENTS' }; AU.play('super'); hap([20, 30, 40]); } else if (augNear(e)) addP({ k: 'text', x: e.x, y: e.y - 100, vx: 0, vy: -50, drag: 1.4, life: 1.4, txt: 'SET: ' + S.n, c: S.c, s: 18 }); }
}
const AUG_CH = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
function augStr(e) { return e && e.augL ? e.augL.map(id => AUG_CH[AUG[id].idx]).join('') : ''; }
// remote copies only need the ids (their owner applies stat changes and sends the results)
function augSet(e, s) {
  if (typeof s !== 'string' || s === (e.augS || '')) return; e.augS = s; const L = [];
  for (const ch of s.slice(0, 16)) { const a = AUGS[AUG_CH.indexOf(ch)]; if (a && !L.includes(a.id)) L.push(a.id); }
  const add = L.filter(id => !(e.augL || []).includes(id)); e.augL = L; e.aug = {}; for (const id of L) e.aug[id] = 1; augSetCheck(e, true);
  for (const id of add) augFx(e, AUG[id]);
  augFusCheck(e);
}
function augGive(e, id, quiet) {
  const a = AUG[id]; if (!a) return; if (augHas(e, id)) { if (augEvoOk(e, id)) augEvolve(e, id, quiet); return; } e.aug = e.aug || {}; e.augL = e.augL || []; e.aug[id] = 1; e.augL.push(id); e.augS = augStr(e);
  if (e.auth) switch (id) {
    case 'od': e.hasOD = true; break;
    case 'martyr': e.maxHp = Math.round(e.maxHp * 0.8); e.hp = Math.min(e.hp, e.maxHp); break;
    case 'cap': e.sup = Math.max(e.sup || 0, augFus(e, 'dynamo') || augHas(e, 'siphon') ? 0.7 : 0.4); break;
    default: augStat(e, id); break;
    case 'colossus': e.maxHp = Math.round(e.maxHp * 1.4); e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.4); e.dmgMul *= 1.3; e.spdK = (e.spdK || 1) * 0.9; break;
  }
  if (quiet) { e.fus = e.fus || {}; for (const F of AUG_FUS) if (augHas(e, F.a) && augHas(e, F.b)) e.fus[F.id] = 1; augSetCheck(e, true); return; }
  augFx(e, a); augFusCheck(e); augSetCheck(e);
  if (e.local) { const C = augCodex(); const first = !C.a[id]; C.a[id] = (C.a[id] || 0) + 1; if (a.r === 3) C.leg = (C.leg || 0) + 1; SAVE.save(); if (first) (G.pops = G.pops || []).push({ txt: 'NEW IN YOUR CODEX', c: '#b98aff', t: 0, life: 1.2, size: 14, y: 0.33 }); }
  if (e.local && G.net && NET.publish) try { NET.publish(true); } catch (er) { }
}
function augStat(e, id) {
  switch (id) {
    case 'over': e.rlK = (e.rlK || 1) * 1.3; break;
    case 'heart': e.maxHp = Math.round(e.maxHp * 1.35); e.hp = e.maxHp; break;
    case 'glass': e.dmgMul *= 1.38; e.maxHp = Math.round(e.maxHp * 0.82); e.hp = Math.min(e.hp, e.maxHp); break;
    case 'fleet': e.spdK = (e.spdK || 1) * 1.18; break;
    case 'siphon': e.supK = (e.supK || 1) * 1.45; break;
    case 'big': e.dmgMul *= 1.1; break;
    case 'ammo': e.maxAmmo += 1; e.ammo = e.maxAmmo; break;
    case 'sniper': e.rngMul *= 1.2; break;
  }
}
function augEvolve(e, id, quiet) {
  const a = AUG[id]; e.aug[id] = 2; (e.evo = e.evo || []).push(id); if (e.auth) augStat(e, id); if (quiet || !e.alive || !G.on) return;
  if (augNear(e)) { for (let i = 0; i < 3; i++) ring(e.x, e.y - 20, i ? a.c : '#ffffff', 90 + i * 70, 0.55, 8); if (typeof R3 !== 'undefined' && R3.fx3) R3.fx3('col', e.x, e.y, { r: 0.9, h: 10, c: a.c, life: 0.8 }); }
  if (e.local) { SAVE.d.evoN = (SAVE.d.evoN || 0) + 1; SAVE.save(); (G.pops = G.pops || []).push({ txt: a.n.toUpperCase() + ' II', sub: 'EVOLVED · ' + AUG_EVO[id], c: a.c, t: 0, life: 2, size: 34 }); AU.play('superReady'); AU.play('reveal', 1.4); G.shake = Math.max(G.shake || 0, 5); }
}
function augNear(e) { return e.local || (G.me && dist2(e.x, e.y, G.me.x, G.me.y) < (10 * T) ** 2); }
function augFx(e, a) {
  if (!e || !e.alive || !G.on) return; const near = e.local || (G.me && dist2(e.x, e.y, G.me.x, G.me.y) < (9 * T) ** 2); if (!near) return;
  ring(e.x, e.y - 20, a.c, 110, 0.5, 6); ring(e.x, e.y - 20, '#ffffff', 70, 0.3, 3); burst(e.x, e.y - 30, a.c, 18, 380, 0.55, 4);
  if (typeof R3 !== 'undefined' && R3.fx3) { R3.fx3('col', e.x, e.y, { r: 0.55, h: 6, c: a.c, life: 0.7, a: 0.7 }); for (let i = 0; i < 2; i++) R3.fx3('tor', e.x, e.y, { r0: 1.2, r: 0.45, y0: 0.1, rise: 2.4, c: i ? '#ffffff' : a.c, life: 0.6, delay: i * 0.1 }); }
  if (e.local) { AU.play('superReady'); (G.pops = G.pops || []).push({ txt: a.n.toUpperCase() + '!', c: a.c, t: 0, life: 1.4, size: 30, small: 1 }); hap([20, 30, 20]); }
  else addP({ k: 'text', x: e.x, y: e.y - 80, vx: 0, vy: -60, drag: 1.5, life: 1.2, txt: a.n, c: a.c, s: 16 });
}
// three distinct offers, weighted toward commons, never something you already own
function augOffer(e, rnd01, leg) {
  const pool = AUGS.filter(a => !augHas(e, a.id) && !(a.id === 'od' && e.hasOD && !e.aug) && !(G.mode === 'practice' && a.id === 'nova') && !(G.mode === 'duel' && (a.id === 'chain' || a.id === 'bounty'))), out = [];
  if (G.cfg && G.cfg.gaunt) for (const id of e.augL || []) if (augEvoOk(e, id)) pool.push(AUG[id]);
  const w = a => [6, 4, 1.6, 0, 1.1][a.r] * (augHas(e, a.id) ? 0.7 : 1);
  for (let k = 0; k < 3 && pool.length; k++) { let s = 0; for (const a of pool) s += w(a); let x = rnd01() * s, pick = pool[0]; for (const a of pool) { x -= w(a); if (x <= 0) { pick = a; break; } } out.push(pick.id); pool.splice(pool.indexOf(pick), 1); }
  // the last draft of a match always holds one Legendary
  if (leg) { const leg = AUGS.filter(a => a.r === 3 && !augHas(e, a.id)); if (leg.length && out.length) out[0] = leg[Math.floor(rnd01() * leg.length)].id; }
  return out;
}
// bots value what suits their kit
function augBotPick(e, opts) {
  const sc = id => { let v = (AUG[id].r === 4 ? 1.8 : AUG[id].r * 1.2) + Math.random() * 1.5; const k = e.def.atk.k, role = e.def.role || '';
    if (id === 'heart' && e.def.hp > 4500) v += 1.4; if (id === 'glass' && e.def.hp < 3200) v += 1.2; if (id === 'bounce' && (k === 'bolt' || k === 'ricochet' || k === 'burst')) v += 1.3;
    if (id === 'chain' && (k === 'spread' || k === 'flame')) v += 1; if (id === 'vamp' && (k === 'cone' || k === 'flame')) v += 1.5; if (id === 'echo') v += 0.8; if (/sup/i.test(role) && id === 'siphon') v += 1.2; if (AUG_FUS.some(f => (f.a === id && augHas(e, f.b)) || (f.b === id && augHas(e, f.a)))) v += 2.2; const sk = AUG_SET_OF[id]; if (sk && !(e.setB && e.setB[sk])) v += augSetN(e, sk) * 0.6; return v; };
  return opts.slice().sort((a, b) => sc(b) - sc(a))[0];
}
function augReset() { G.shardDone = 0; G.augClk = 0; G.augN = 0; G.augW = 0; G.augRR = 1; G.draft = null; const d = document.getElementById('augd'); if (d) d.remove(); }
// Augment Lab (Practice Bay): try any augment on the spot
function augLabBtn() {
  let b = document.getElementById('alabb'); const want = G.on && !G.over && G.mode === 'practice' && UI.el && UI.el.className === 'scr-game';
  if (!want) { if (b) b.remove(); const P = document.getElementById('alab'); if (P && !G.on) P.remove(); return; }
  if (!b) { b = document.createElement('button'); b.id = 'alabb'; b.innerHTML = '<i>⚗</i><span>AUGMENT LAB<small>L</small></span>'; b.addEventListener('pointerdown', ev => { ev.stopPropagation(); ev.preventDefault(); augLab(); }); document.body.appendChild(b); }
}
function augLab() {
  let P = document.getElementById('alab'); if (P) { P.remove(); AU.play('click', 0.8); return; } const me = G.me; if (!me) return; AU.play('reveal', 1.5);
  P = document.createElement('div'); P.id = 'alab';
  const draw = () => { P.innerHTML = `<div class="alh"><b>⚗ AUGMENT LAB</b><span>Tap any augment to equip it · ${(me.augL || []).length} equipped</span><button class="alw" title="Summon a Void Wraith to test your build on">☠ Wraith</button><button class="alx">✕</button></div><div class="alg">${AUGS.slice().sort((a, b) => a.r - b.r).map(a => `<button class="ali r${a.r}${augHas(me, a.id) ? ' on' : ''}" data-id="${a.id}" style="--c:${a.c};--rc:${AUG_R[a.r].c}" title="${esc(a.d)}">${augIco(a, 22)}<b>${a.n}</b><small>${AUG_R[a.r].n}</small></button>`).join('')}</div>`; };
  draw();
  P.addEventListener('pointerdown', ev => { ev.stopPropagation(); if (ev.target.closest('.alx')) { P.remove(); return; } if (ev.target.closest('.alw')) { if (G.wr && G.wr.alive) { AU.play('deny'); return; } G.wrLab = 1; G.wrBless = null; const a = me.aim || 0, x = me.x + Math.cos(a) * 4 * T, y = me.y + Math.sin(a) * 4 * T; G.wrS = solidAt(x, y) ? { x: me.x, y: me.y - 3 * T } : { x, y }; wraithSpawn(); P.remove(); return; } const c = ev.target.closest('.ali'); if (!c || augHas(me, c.dataset.id)) { if (c) AU.play('deny'); return; } augGive(me, c.dataset.id); draw(); });
  document.body.appendChild(P);
}
function augTick(dt) {
  if (!augOn()) { if (G.draft) augClose(); const lb = document.getElementById('alabb'); if (lb) lb.remove(); return; }
  augLabBtn();
  if (!G.on || G.over || G.cd > 0 || !augOn()) { if (G.draft && (G.over || !G.on)) augClose(); return; }
  G.augClk = (G.augClk || 0) + dt; const AT = G.mode === 'practice' ? AUG_AT_P : G.mut === 'rift' ? AUG_AT_R : AUG_AT;
  for (const e of G.ents) { if (!e.aug || !e.alive) continue;
    if (e.aug.pact && e.auth && e.hp > 1) e.hp = Math.max(1, e.hp - e.maxHp * 0.015 * dt);
    if (e.aug.chrono && e.auth) { e.hhT = (e.hhT || 0) - dt; if (e.hhT <= 0) { e.hhT = 0.5; (e.hh = e.hh || []).push(e.hp); if (e.hh.length > 8) e.hh.shift(); } }
    if (!augNear(e)) continue;
    if (e.aug.pact && Math.random() < dt * 3) addP({ k: 'dot', x: e.x + rnd(-12, 12), y: e.y - 30, vx: 0, vy: 60, life: 0.5, c: '#c8001e', s: 7 });
    if (e.aug.berserk && e.hp < e.maxHp * 0.5 && Math.random() < dt * 14) addP({ k: 'spark', x: e.x + rnd(-18, 18), y: e.y - rnd(0, 40), vx: rnd(-30, 30), vy: rnd(-220, -120), life: 0.4, c: Math.random() < 0.5 ? '#ff2a5a' : '#ff8a2a', s: 2.6, drag: 1 });
    if (e.aug.overclock && e.ammo < e.maxAmmo && Math.random() < dt * 5) addP({ k: 'puff', x: e.x + rnd(-10, 10), y: e.y - 44, vx: rnd(-20, 20), vy: -60, life: 0.6, c: '#ffb08a', s: 9, drag: 1.5 });
  }
  augLegend(dt); augHoles(dt);
  if (G.mode === 'swarm') { augSwarm(dt); return; }
  if (G.cfg && G.cfg.gaunt) { gauntTick(dt); return; }
  // you
  const me = G.me;
  if (me && !G.draft && (G.augN || 0) < AT.length && G.augClk >= AT[G.augN]) {
    G.augN = (G.augN || 0) + 1; let s = 1 + Math.floor(Math.random() * 2147483000); const r01 = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const opts = augOffer(me, r01, augLeg(G.augN)); if (opts.length) { G.draft = { opts, t: 0, life: AUG_LIFE, n: G.augN, lab: G.augN + '/' + AT.length }; augShow(); AU.play('pickup', 0.7); AU.play('superReady'); }
  }
  augShardTick(dt);
  if (G.draft) { G.draft.t += dt; augBar(); if (G.draft.t >= G.draft.life) augPick(0, true); }
  // bots this machine controls draft on the same beat, a touch staggered
  for (const e of G.ents) if (e.type === 'b' && e.bot && e.auth && !e.minion && !e.local) {
    const n = e.augN || 0; if (n >= AT.length || G.augClk < AT[n] + 1 + ((e.def.idx * 7) % 5) * 0.6) continue; e.augN = n + 1;
    const opts = augOffer(e, Math.random, augLeg(e.augN)); if (opts.length) augGive(e, augBotPick(e, opts));
  }
}
// Swarm Siege plays as a roguelike: a draft as each new wave begins, Legendaries on waves 4 and 7
function augSwarm(dt) {
  const w = G.wave || (G.score && G.score[0]) || 0, me = G.me, leg = w === 4 || w === 7;
  if (me && !G.draft && w >= 2 && w > (G.augW || 1)) { G.augW = w; let s = 1 + Math.floor(Math.random() * 2147483000); const r01 = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const opts = augOffer(me, r01, leg); if (opts.length) { G.draft = { opts, t: 0, life: AUG_LIFE + 2, n: w - 1, lab: 'WAVE ' + w + (leg ? ' · LEGENDARY' : '') }; augShow(); AU.play('pickup', 0.7); AU.play('superReady'); } }
  if (G.draft) { G.draft.t += dt; augBar(); if (G.draft.t >= G.draft.life) augPick(0, true); }
  for (const e of G.ents) if (e.type === 'b' && e.bot && e.auth && !e.minion && !e.local && e.team === (me ? me.team : 0) && w >= 2 && w > (e.augW || 1)) { e.augW = w; const opts = augOffer(e, Math.random, leg); if (opts.length) augGive(e, augBotPick(e, opts)); }
}
function augPick(i, auto) {
  const D = G.draft; if (!D) return; const id = D.opts[i] || D.opts[0]; G.draft = null; augGive(G.me, id); if (AUG[id].r === 4) { G.dmgFlash = Math.max(G.dmgFlash || 0, 0.5); AU.play('alarm', 0.7); G.shake = Math.max(G.shake || 0, 5); (G.pops = G.pops || []).push({ txt: 'CURSE ACCEPTED', c: '#ff2a5a', t: 0, life: 1.2, size: 22, y: 0.3 }); }
  const el = document.getElementById('augd'); if (el) { el.classList.add('done'); const c = el.querySelectorAll('.augc')[D.opts.indexOf(id)]; if (c) { c.classList.add('pick');
      // the chosen card shrinks into its slot on the HUD
      const r = c.getBoundingClientRect(), me = G.me, n = (me.augL || []).length - 1, small = INP.touchOn || VW < 700, s = small ? 22 : 26, x = small ? VW / 2 - ((n + 1) * (s + 6) - 6) / 2 + n * (s + 6) : 22 + n * (s + 6), y = small ? VH - s - 10 : VH - 114;
      const fl = document.createElement('div'); fl.className = 'augfly'; fl.style.cssText = `left:${r.left + r.width / 2 - 22}px;top:${r.top + 14}px;--c:${AUG[id].c}`; fl.innerHTML = augIco(AUG[id], 30); document.body.appendChild(fl);
      requestAnimationFrame(() => { fl.style.transform = `translate(${x + s / 2 - (r.left + r.width / 2)}px,${y + s / 2 - (r.top + 36)}px) scale(.55)`; fl.style.opacity = '0.2'; }); setTimeout(() => fl.remove(), 650); }
    setTimeout(() => el.remove(), 520); }
  if (auto && G.me) (G.pops = G.pops || []).push({ txt: 'AUTO-PICKED', c: '#9dfcff', t: 0, life: 0.9, size: 16, y: 0.36 });
}
function augReroll() {
  const D = G.draft; if (!D || !(G.augRR > 0) || !G.me) return; G.augRR = 0; const keep = D.opts.slice(), hadLeg = keep.some(id => AUG[id].r === 3);
  const tmp = G.me.aug || (G.me.aug = {}); for (const id of keep) tmp[id] = 2; const opts = augOffer(G.me, Math.random, hadLeg); for (const id of keep) if (tmp[id] === 2) delete tmp[id];
  if (!opts.length) return; D.opts = opts; D.t = Math.min(D.t, D.life - 6); AU.play('pickup', 1.3); augShow(); const el = document.getElementById('augd'); if (el) el.classList.add('rr');
}
function augClose() { G.draft = null; const el = document.getElementById('augd'); if (el) el.remove(); }
function augIco(a, s) { return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="${a.c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${a.i}</svg>`; }
function augShow() {
  const D = G.draft; let el = document.getElementById('augd'); if (el) el.remove(); el = document.createElement('div'); el.id = 'augd';
  const touch = matchMedia('(pointer: coarse)').matches, CX = augCodex();
  el.innerHTML = `<div class="augh"><b>RIFT DRAFT</b><span>${D.lab || D.n + '/3'} · ${touch ? 'tap' : 'press 1 2 3 or click'} to pick</span></div><div class="augr">${D.opts.map((id, k) => { const a = AUG[id], R = AUG_R[a.r];
    return `<button class="augc r${a.r}${augHas(G.me, id) ? ' evo' : ''}" data-k="${k}" style="--c:${a.c};--rc:${R.c};animation-delay:${k * 70}ms">${touch ? '' : `<i>${k + 1}</i>`}${augHas(G.me, id) ? '<span class="augnew evo">★ II</span>' : CX.a[id] ? '' : '<span class="augnew">NEW</span>'}<div class="augi">${augIco(a, 34)}</div><b>${a.n}${augHas(G.me, id) ? ' II' : ''}</b><em>${augHas(G.me, id) ? 'EVOLVE' : R.n}</em><p>${augHas(G.me, id) ? AUG_EVO[id] : a.d}${a.x ? `<s>CURSE · ${a.x}</s>` : ''}</p>${augSetTag(G.me, id)}${augFusHint(G.me, id)}</button>`; }).join('')}</div><div class="augt"><div></div></div>${G.augRR > 0 ? `<button class="augrr">⟳ Reroll <small>${touch ? 'once' : 'R · once per match'}</small></button>` : ''}`;
  el.addEventListener('pointerover', ev => { const b = ev.target.closest('.augc'); if (b && b !== el.hov) { el.hov = b; AU.play('click', 1.4); } });
  el.addEventListener('pointerdown', ev => { if (ev.target.closest('.augrr')) { ev.stopPropagation(); ev.preventDefault(); augReroll(); return; } const b = ev.target.closest('.augc'); if (b) { ev.stopPropagation(); ev.preventDefault(); augPick(+b.dataset.k); } });
  document.body.appendChild(el);
}
function augSetTag(e, id) { const k = AUG_SET_OF[id]; if (!k) return ''; const S = AUG_SETS[k], n = Math.min(3, augSetN(e, k) + (augHas(e, id) ? 0 : 1)), done = e.setB && e.setB[k]; return `<span class="augset${n >= 3 && !done ? ' go' : ''}" style="--sc:${S.c}" title="${S.n}: ${S.d}">${S.ico} ${S.n} ${done ? '✔' : n + '/3'}${n >= 3 && !done ? ' · SET!' : ''}</span>`; }
function augFusHint(e, id) { const F = AUG_FUS.find(f => (f.a === id && augHas(e, f.b)) || (f.b === id && augHas(e, f.a))); return F ? `<u style="--fc:${F.c}">FUSION · ${F.n}</u>` : ''; }
function augBar() { const D = G.draft, b = D && document.querySelector('#augd .augt div'); if (b) b.style.transform = `scaleX(${Math.max(0, 1 - D.t / D.life)})`; }
// HUD: your augments as little glowing chips over the player card
function augHud(g) {
  const me = G.me; if (!me || !me.augL || !me.augL.length) return; const small = INP.touchOn || VW < 700, s = small ? 22 : 26, n = me.augL.length, x0 = small ? VW / 2 - (n * (s + 6) - 6) / 2 : 22, y0 = small ? VH - s - 10 : VH - 114;
  me.augL.forEach((id, k) => { const a = AUG[id], img = augImg(a); const x = x0 + k * (s + 6);
    g.globalAlpha = 0.85; g.fillStyle = '#140a2e'; g.strokeStyle = a.c; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x, y0, s, s, 7); g.fill(); g.stroke(); g.globalAlpha = 1; if (img.complete) g.drawImage(img, x + 3, y0 + 3, s - 6, s - 6);
    const sk = AUG_SET_OF[id]; if (sk) { const S = AUG_SETS[sk], on = me.setB && me.setB[sk]; g.fillStyle = S.c; g.globalAlpha = on ? 1 : 0.55; g.beginPath(); g.arc(x + s - 3, y0 + 3, on ? 3.6 : 2.6, 0, TAU); g.fill(); if (on) { g.strokeStyle = '#140a2e'; g.lineWidth = 1; g.stroke(); } g.globalAlpha = 1; }
    if (me.aug[id] > 1) { g.fillStyle = '#ffd23a'; g.beginPath(); g.roundRect(x - 2, y0 + s - 9, 15, 11, 4); g.fill(); g.fillStyle = '#140a2e'; g.font = '900 8px "Russo One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('II', x + 5.5, y0 + s - 3.2); g.textAlign = 'left'; } });
  // set progress pills (desktop): school icon + n/3
  if (!small) { let x = x0 + n * (s + 6) + 4; g.font = '800 11px "Baloo 2"'; g.textBaseline = 'middle'; g.textAlign = 'left';
    for (const k in AUG_SETS) { const c = augSetN(me, k); if (!c) continue; const S = AUG_SETS[k], on = me.setB && me.setB[k], t = on ? `${S.ico} ${S.n}` : `${S.ico} ${c}/3`, w = g.measureText(t).width + 12;
      g.globalAlpha = 0.9; g.fillStyle = on ? S.c : '#140a2e'; g.strokeStyle = S.c; g.lineWidth = 1.2; g.beginPath(); g.roundRect(x, y0 + 4, w, s - 8, 8); g.fill(); g.stroke(); g.fillStyle = on ? '#140a2e' : S.c; g.fillText(t, x + 6, y0 + s / 2 + 0.5); g.globalAlpha = 1; x += w + 4; } }
}
const AUG_IMG = {};
function augImg(a) { let im = AUG_IMG[a.id]; if (!im) { im = AUG_IMG[a.id] = new Image(); im.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="${a.c}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${a.i}</svg>`); } return im; }
// ---- gameplay hooks (called from game.js) ----
function augHurt(t, d, src, o) {
  if (!src || !src.aug || src === t || o.reflect) return;
  if (src.aug.pact && src.alive && src.hp < src.maxHp && d > 0 && !o.dot) heal(src, d * 0.32);
  if (src.aug.vamp && src.alive && src.hp < src.maxHp && d > 0) heal(src, d * (augFus(src, 'blood') ? 0.26 : 0.14) * (src.aug.vamp > 1 ? 1.7 : 1));
  if (src.aug.frost && t.type === 'b' && !o.dot && !o.reflect && d > 0) { if (augNear(t) && Math.random() < 0.6) for (let i = 0; i < 4; i++) addP({ k: 'spark', x: t.x + rnd(-10, 10), y: t.y - 26, vx: rnd(-260, 260), vy: rnd(-300, 40), life: 0.35, c: i % 2 ? '#ffffff' : '#9fe8ff', s: 2.4, drag: 2 }); const fz = src.aug.frost > 1; t.st.slow = Math.max(t.st.slow || 0, fz ? 1.6 : 1); t.st.slowV = Math.max(t.st.slowV || 0, fz ? 0.45 : 0.3); if (augFus(src, 'cryo') && !o.aug && Math.random() < 0.15) t.st.stun = Math.max(t.st.stun || 0, 0.4); }
  if (src.aug.static && t.type === 'b' && !o.dot && !o.reflect && (!o.aug || (o.arc && augFus(src, 'tempest'))) && d > 0) { t.stc = (t.stc || 0) + 1; if (t.stc >= (augFus(src, 'tempest') ? 3 : 4)) { t.stc = 0; t.st.stun = Math.max(t.st.stun || 0, 0.5); if (augNear(t)) { for (let i = 0; i < 3; i++) addP({ k: 'zap', x: t.x + rnd(-30, 30), y: t.y - 60, x2: t.x + rnd(-14, 14), y2: t.y - 10, life: 0.16, c: '#bff4ff' }); dmgText(t.x, t.y - 80, 'STATIC!', '#bff4ff'); } } }
  if (src.aug.burn && t.type === 'b' && !o.dot && !o.reflect && d > 0) { t.st.burn = src.aug.burn > 1 ? 3.5 : 2; t.st.burnBy = src; }
  if (o.crit && augFus(src, 'fortune')) supGain(src, 0.06 / Math.max(0.2, (src.supK || 1)));
  if (src.aug.chain && !o.aug && !o.dot && d > 0) { const N = augFus(src, 'super') ? 3 : 1, hit = [t]; let from = t;
    for (let j = 0; j < N; j++) { let best = null, bd = (3.2 * T) ** 2; for (const n of targetsOf(src.team)) { if (hit.includes(n) || !n.alive) continue; const q = dist2(n.x, n.y, from.x, from.y); if (q < bd) { bd = q; best = n; } }
      if (!best) break; hit.push(best); addP({ k: 'zap', x: from.x, y: from.y - 30, x2: best.x, y2: best.y - 30, life: 0.18, c: '#fffbe0' }); hurt(best, d * (src.aug.chain > 1 ? 0.55 : 0.35), src, { aug: 1, noCrit: true, arc: 1 }); from = best; } }
}
function augKill(t, src) {
  if (t.type !== 'b') return;
  if (src && src.aug && src.alive) {
    if (augFus(src, 'reaper')) { src.rdT = 0; if (src.local) dmgText(src.x, src.y - 80, 'DASH READY', '#ff4a6a'); }
    if (src.aug.bounty) { const R = augFus(src, 'chainr') ? 208 : 130; explosion(t.x, t.y - 20, '#ff7a2a', R); for (const n of targetsOf(src.team)) if (n !== t && n.alive && dist2(n.x, n.y, t.x, t.y) < R * R) { hurt(n, augFus(src, 'chainr') ? 1300 : 1000, src, { aug: 1, noCrit: true, kb: { x: n.x - t.x, y: n.y - t.y } }); if (augFus(src, 'wild') && n.type === 'b') { n.st.burn = 3; n.st.burnBy = src; } } }
    if (src.aug.hunt) { src.ammo = src.maxAmmo; src.st.haste = Math.max(src.st.haste || 0, augFus(src, 'apex') ? 6 : 3); if (augFus(src, 'apex')) src.st.buff = Math.max(src.st.buff || 0, 3); if (src.local || !G.net) ring(src.x, src.y - 20, '#ff3d3d', 80, 0.35, 5); }
  }
  if (t.aug && t.aug.martyr) { explosion(t.x, t.y - 20, '#ffa03a', 190); if (typeof R3 !== 'undefined' && R3.fx3) R3.fx3('dome', t.x, t.y, { r0: 0.4, r: 4, c: '#ffa03a', life: 0.5 }); for (const n of targetsOf(t.team)) if (n.alive && dist2(n.x, n.y, t.x, t.y) < 190 * 190) hurt(n, 2400, t, { aug: 1, noCrit: true, kb: { x: n.x - t.x, y: n.y - t.y } }); }
  if (t.aug && t.aug.nova) { const R = augFus(t, 'chainr') ? 256 : 160; explosion(t.x, t.y - 20, '#ffe14d', R); for (const n of targetsOf(t.team)) if (n.alive && dist2(n.x, n.y, t.x, t.y) < R * R) hurt(n, augFus(t, 'chainr') ? 1800 : 1400, t, { aug: 1, noCrit: true }); }
}
function augGuard(t, d, src, o) {
  if (t.aug.chrono && t.auth && t.hp < t.maxHp * 0.3 && G.t > (t.chT0 || -99) + (augFus(t, 'loop') ? 8 : 15)) { const past = t.hh && t.hh.length ? Math.max(...t.hh) : 0; if (past > t.maxHp * 0.3) { t.chT0 = G.t; t.hp = past; t.st.spawnProt = Math.max(t.st.spawnProt || 0, 0.5);
    if (augNear(t)) { for (let i = 0; i < 3; i++) ring(t.x, t.y - 20, i === 1 ? '#ffffff' : '#4dd8ff', 140 - i * 40, 0.5, 6); if (typeof R3 !== 'undefined' && R3.fx3) R3.fx3('col', t.x, t.y, { r: 0.9, h: 8, c: '#4dd8ff', life: 0.6 }); addP({ k: 'text', x: t.x, y: t.y - 96, vx: 0, vy: -60, drag: 1.5, life: 1.2, txt: 'REWIND!', c: '#4dd8ff', s: 20 }); }
    if (t.local) { AU.play('reveal', 1.6); G.slowT = Math.max(G.slowT || 0, 0.35); hap([20, 30, 50]); } } }
  if (t.aug.thorns && src && src !== t && src.alive && src.type === 'b' && o && !o.reflect && d > 0) { hurt(src, d * (t.aug.thorns > 1 ? 0.38 : 0.22), t, { reflect: true, noCrit: true }); if (augNear(t)) { const a = Math.atan2(src.y - t.y, src.x - t.x); for (let i = 0; i < 5; i++) { const b = a + rnd(-0.6, 0.6); addP({ k: 'spark', x: t.x, y: t.y - 24, vx: Math.cos(b) * 520, vy: Math.sin(b) * 520, life: 0.22, c: '#c8a0ff', s: 3, drag: 3 }); } } }
  if (t.aug.ghost && d > t.maxHp * 0.18 && t.hp > 0 && G.t > (t.ghostT || -99) + 10) { t.ghostT = G.t; t.st.cloak = Math.max(t.st.cloak || 0, 1.5); if (t.local || !G.net) ring(t.x, t.y - 20, '#d6c8ff', 70, 0.35, 4); if (t.local) (G.pops = G.pops || []).push({ txt: 'PHASE STEP', c: '#d6c8ff', t: 0, life: 0.9, size: 20, small: 1 }); }
  if (!t.aug || !t.aug.guard || t.hp <= 0 || t.hp > t.maxHp * 0.4 || G.t < (t.guardT || -99) + 18) return;
  t.guardT = G.t; t.st.bubble = Math.round(t.maxHp * (augFus(t, 'fort') ? 0.5 : 0.3)); t.st.bubbleT = 4; ring(t.x, t.y - 20, '#7ad8ff', 90, 0.45, 6); if (typeof R3 !== 'undefined' && R3.fx3) R3.fx3('dome', t.x, t.y, { r0: 0.6, r: 1.2, c: '#7ad8ff', life: 0.6 });
  if (t.local) { AU.play('shield'); (G.pops = G.pops || []).push({ txt: 'LAST BASTION!', c: '#7ad8ff', t: 0, life: 1, size: 24, small: 1 }); }
}
// ---- legendary engines ----
const HALO_R = 74, HALO_N = 3;
function haloN(e) { return augFus(e, 'sun') ? 5 : 3; }
function haloPos(e, i, lag) { const R = augFus(e, 'sun') ? 96 : HALO_R, a = G.t * 3.4 + i / haloN(e) * TAU - (lag || 0); return [e.x + Math.cos(a) * R, e.y - 10 + Math.sin(a) * R * 0.9]; }
function augLegend(dt) {
  for (const e of G.ents) { if (e.type !== 'b' || !e.alive || !e.aug || !e.auth) continue;
    if (e.aug.halo) { const H = e.haloHit || (e.haloHit = {}); for (let i = 0, hn = haloN(e); i < hn; i++) { const [hx, hy] = haloPos(e, i);
      for (const t of targetsOf(e.team)) { if (!t.alive || (H[t.id] || 0) > G.t) continue; const rr = (t.r || 24) + 16; if (dist2(t.x, t.y - 10, hx, hy) < rr * rr) { H[t.id] = G.t + 0.42; hurt(t, 300 * e.dmgMul, e, { aug: 1, noCrit: true, kb: { x: (t.x - e.x) * 0.6, y: (t.y - e.y) * 0.6 } }); burst(hx, hy - 14, '#ffe14d', 8, 260, 0.3, 3); } } } }
    if (e.aug.storm) { e.stormT = (e.stormT || 0) + dt; if (e.stormT >= 2.4) { let best = null, bd = (6 * T) ** 2; for (const t of targetsOf(e.team)) { if (!t.alive || (t.type === 'b' && !visibleTo(t, e.team))) continue; const q = dist2(t.x, t.y, e.x, e.y); if (q < bd && los(e.x, e.y, t.x, t.y)) { bd = q; best = t; } }
      if (best) { e.stormT = 0; hurt(best, 650 * e.dmgMul, e, { aug: 1, noCrit: true, stun: 0.25 }); augBolt(best.x, best.y); } else e.stormT = 2.0; } }
  }
}
function augBolt(x, y) {
  addP({ k: 'pillar', x, y, life: 0.32, c: '#9ad8ff', r: 22 }); addP({ k: 'pillar', x, y, life: 0.22, c: '#ffffff', r: 10 }); ring(x, y, '#9ad8ff', 90, 0.35, 5); burst(x, y - 20, '#e8f8ff', 14, 360, 0.4, 3);
  if (typeof R3 !== 'undefined' && R3.fx3) { R3.fx3('col', x, y, { r: 0.35, h: 12, c: '#9ad8ff', life: 0.35 }); R3.fx3('spk', x, y, { r: 0.7, h: 0.6, c: '#e8f8ff', life: 0.5 }); }
  if (G.me && dist2(x, y, G.me.x, G.me.y) < (12 * T) ** 2) { AU.play('beam', 1.7, 0.45); G.shake = Math.max(G.shake || 0, 3); }
}
// Phoenix: called from kill() before the pilot actually falls; returns true to cancel the takedown
function augPhoenix(t) {
  if (!t.aug || !t.aug.phoenix || t.phx || !t.auth) return false; t.phx = 1; t.alive = true; t.hp = Math.round(t.maxHp * 0.6); t.st.spawnProt = 1.2; t.st.haste = 2.5;
  explosion(t.x, t.y - 20, '#ff7a2a', 120); for (let i = 0; i < 3; i++) ring(t.x, t.y - 20, i ? '#ffd23a' : '#ff3d1a', 80 + i * 60, 0.5 + i * 0.12, 8);
  if (typeof R3 !== 'undefined' && R3.fx3) { R3.fx3('col', t.x, t.y, { r: 0.9, h: 9, c: '#ff7a2a', life: 0.9 }); R3.fx3('dome', t.x, t.y, { r0: 0.4, r: 2.6, c: '#ffb43a', life: 0.6 }); }
  if (augFus(t, 'inferno')) { t.od = 1; t.odT = 5.5; }
  if (t.local) { AU.play('superReady'); (G.pops = G.pops || []).push({ txt: 'PHOENIX REBIRTH!', c: '#ff7a2a', t: 0, life: 1.5, size: 32 }); G.shake = Math.max(G.shake || 0, 10); }
  else addP({ k: 'text', x: t.x, y: t.y - 90, vx: 0, vy: -60, drag: 1.5, life: 1.2, txt: 'REBIRTH!', c: '#ff7a2a', s: 20 });
  return true;
}
// ---- Fusions: two augments that click together unlock a named bonus ----
const AUG_FUS = [
  { id: 'mirror', a: 'twin', b: 'echo', n: 'Mirror Storm', c: '#ff9af4', d: 'Twin volleys fire at full power.' },
  { id: 'super', a: 'chain', b: 'storm', n: 'Superconductor', c: '#bfefff', d: 'Arcs leap to two extra foes.' },
  { id: 'blood', a: 'vamp', b: 'glass', n: 'Blood Pact', c: '#ff3d6e', d: 'Lifesteal rises to 26%.' },
  { id: 'sun', a: 'halo', b: 'big', n: 'Supernova Halo', c: '#ffe14d', d: 'Five larger stars, wider orbit.' },
  { id: 'chainr', a: 'bounty', b: 'nova', n: 'Chain Reaction', c: '#ff9a3c', d: 'Your blasts are 60% bigger and hit harder.' },
  { id: 'fort', a: 'guard', b: 'heart', n: 'Fortress', c: '#7ad8ff', d: 'Last Bastion shields for half your health.' },
  { id: 'apex', a: 'fleet', b: 'hunt', n: 'Apex Predator', c: '#ff5a3d', d: 'Takedowns grant 6s of speed and +25% damage.' },
  { id: 'fortune', a: 'crit', b: 'siphon', n: 'Fortune Engine', c: '#ffd23a', d: 'Every crit charges 6% Super.' },
  { id: 'inferno', a: 'phoenix', b: 'od', n: 'Inferno Heart', c: '#ff7a2a', d: 'Rebirth fills Overdrive and ignites it.' },
  { id: 'ricoshock', a: 'bounce', b: 'chain', n: 'Pinball Wizard', c: '#c6ff6a', d: 'Shots bounce twice more.' },
  { id: 'horizon', a: 'hole', b: 'chain', n: 'Event Horizon', c: '#c08aff', d: 'Black holes grow huge and last longer.' },
  { id: 'loop', a: 'chrono', b: 'regen', n: 'Infinite Loop', c: '#7af0ff', d: 'Chrono Loop recharges in 8 seconds.' },
  { id: 'warp', a: 'dtrail', b: 'dcd', n: 'Warp Drive', c: '#c0a0ff', d: 'Afterimage trails hit twice as hard and stun.' },
  { id: 'cryo', a: 'frost', b: 'chain', n: 'Cryo Arc', c: '#bff4ff', d: 'Chilling hits can freeze foes solid.' },
  { id: 'wild', a: 'burn', b: 'bounty', n: 'Wildfire', c: '#ff5a1a', d: 'Takedown blasts set everything ablaze.' },
  { id: 'titan', a: 'colossus', b: 'heart', n: 'Titanforge', c: '#ffb43a', d: 'Another +10% damage and a crushing presence.' },
  { id: 'reaper', a: 'exec', b: 'hunt', n: 'Reaper', c: '#ff4a6a', d: 'Takedowns instantly recharge your Rift Dash.' },
  { id: 'dynamo', a: 'cap', b: 'siphon', n: 'Dynamo', c: '#ffe14d', d: 'Every life starts with 70% Super charge.' },
  { id: 'tempest', a: 'static', b: 'chain', n: 'Tempest', c: '#bff4ff', d: 'Arcs build Static Charge, which stuns every 3rd hit.' },
  { id: 'aegis', a: 'overheal', b: 'vamp', n: 'Aegis', c: '#7dffc8', d: 'Overflow shields grow to 50% of your health.' },
  { id: 'phantom', a: 'slipg', b: 'ghost', n: 'Phantom Guard', c: '#d6c8ff', d: 'Slip Guard blocks 60% of damage.' },
];
function augFus(e, id) { return !!(e && e.fus && e.fus[id]); }
function augFusCheck(e) {
  e.fus = e.fus || {}; for (const F of AUG_FUS) { if (e.fus[F.id] || !augHas(e, F.a) || !augHas(e, F.b)) continue; e.fus[F.id] = 1;
    if (!e.alive || !G.on) continue; const near = e.local || (G.me && dist2(e.x, e.y, G.me.x, G.me.y) < (9 * T) ** 2); if (!near) continue;
    for (let i = 0; i < 3; i++) ring(e.x, e.y - 20, i === 1 ? '#ffffff' : F.c, 90 + i * 50, 0.45 + i * 0.1, 7);
    if (typeof R3 !== 'undefined' && R3.fx3) { R3.fx3('dome', e.x, e.y, { r0: 0.4, r: 2.2, c: F.c, life: 0.55 }); R3.fx3('spk', e.x, e.y, { r: 1.1, h: 1, c: F.c, life: 0.8 }); R3.fx3('col', e.x, e.y, { r: 0.7, h: 9, c: F.c, life: 0.8 }); }
    if (e.local) { AU.play('super'); G.fusBan = { t: 0, n: F.n, d: F.d, c: F.c }; hap([30, 40, 60]); const C = augCodex(); C.f[F.id] = (C.f[F.id] || 0) + 1; SAVE.save(); }
    else addP({ k: 'text', x: e.x, y: e.y - 100, vx: 0, vy: -50, drag: 1.4, life: 1.4, txt: 'FUSION: ' + F.n, c: F.c, s: 18 }); }
}
// a fusion banner slides in under the timer
function augFusBanner(g, dt) {
  const B = G.fusBan; if (!B) return; B.t += dt; if (B.t > 3) { G.fusBan = null; return; }
  const a = B.t < 0.25 ? B.t / 0.25 : B.t > 2.5 ? (3 - B.t) / 0.5 : 1, s = B.t < 0.25 ? 0.7 + 0.3 * easeOutBack(B.t / 0.25) : 1, cx = VW / 2, cy = VH * 0.24;
  g.save(); g.globalAlpha = a; g.translate(cx, cy); g.scale(s, s); g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = 360, gr = g.createLinearGradient(-w / 2, 0, w / 2, 0); gr.addColorStop(0, hexA(B.c, 0)); gr.addColorStop(0.2, hexA(B.c, 0.45)); gr.addColorStop(0.8, hexA(B.c, 0.45)); gr.addColorStop(1, hexA(B.c, 0));
  g.fillStyle = gr; g.fillRect(-w / 2, -30, w, 60);
  g.font = '800 11px "Russo One"'; g.fillStyle = '#ffffff'; g.fillText(B.lab || 'AUGMENT FUSION', 0, -16);
  g.font = '400 24px Bungee'; g.lineWidth = 5; g.strokeStyle = '#140628'; g.strokeText(B.n.toUpperCase(), 0, 5); g.fillStyle = B.c; g.shadowColor = B.c; g.shadowBlur = 14; g.fillText(B.n.toUpperCase(), 0, 5); g.shadowBlur = 0;
  g.font = '700 12px "Baloo 2"'; g.fillStyle = '#f2ecff'; g.fillText(B.d, 0, 24); g.restore();
}
// tiny build icons under nameplates, so you can read a foe's run at a glance
function augPlate(g, e, y) {
  if (!e.augL || !e.augL.length) return; const n = e.augL.length, s = 13, w = n * (s + 2) - 2; let x = -w / 2;
  for (const id of e.augL) { const a = AUG[id], im = augImg(a); g.fillStyle = 'rgba(11,4,32,0.85)'; g.beginPath(); g.arc(x + s / 2, y + s / 2, s / 2 + 1.5, 0, TAU); g.fill(); if (im.complete) g.drawImage(im, x + 1.5, y + 1.5, s - 3, s - 3); x += s + 2; }
}
// ---- Rift Codex: everything you've drafted, kept forever ----
function augCodex() { const s = SAVE.d; s.codex = s.codex || {}; s.codex.a = s.codex.a || {}; s.codex.f = s.codex.f || {}; return s.codex; }
function codexHtml() {
  const C = augCodex(), na = AUGS.filter(a => C.a[a.id]).length, nf = AUG_FUS.filter(f => C.f[f.id]).length;
  const cell = a => { const k = C.a[a.id] || 0; return k ? `<div class="cx r${a.r}" style="--c:${a.c}" title="${esc(a.n)}: ${esc(a.d)}${a.x ? " Curse: " + esc(a.x) : ""}">${augIco(a, 26)}<b>${esc(a.n)}</b><small>${AUG_R[a.r].n} · ×${k}</small></div>` : `<div class="cx locked" title="Not yet drafted"><span>?</span><b>???</b><small>${AUG_R[a.r].n}</small></div>`; };
  const fus = f => { const got = C.f[f.id], A = AUG[f.a], B = AUG[f.b], ka = C.a[f.a], kb = C.a[f.b];
    return `<div class="cf ${got ? '' : 'locked'}" style="--c:${f.c}"><b>${got ? esc(f.n) : '??? Fusion'}</b><span>${ka || got ? esc(A.n) : '???'} + ${kb || got ? esc(B.n) : '???'}</span><small>${got ? esc(f.d) : 'Draft both to discover'}</small></div>`; };
  return `<div class="codex pan pop"><div class="cxh"><h2>Rift Codex</h2><span class="mut">${na}/${AUGS.length} augments · ${nf}/${AUG_FUS.length} fusions · ${C.leg || 0} Legendaries drafted</span></div>
    <div class="cxg">${AUGS.slice().sort((a, b) => a.r - b.r).map(cell).join('')}</div><h3>Fusions</h3><div class="cfg">${AUG_FUS.map(fus).join('')}</div><h3>Augment Sets</h3><div class="cfg">${Object.values(AUG_SETS).map(S => `<div class="cf" style="--c:${S.c}"><b>${S.ico} ${S.n}</b><span>Any 3 of: ${S.ids.map(id => AUG[id] && C.a[id] ? esc(AUG[id].n) : '???').join(', ')}</span><small>${esc(S.d)}</small></div>`).join('')}</div><h3>Evolutions <small class="mut">· Rift Gauntlet only: draft one you own again</small></h3><div class="cfg">${Object.keys(AUG_EVO).map(id => `<div class="cf" style="--c:${AUG[id].c}"><b>${C.a[id] ? esc(AUG[id].n) : '???'} II</b><small>${esc(AUG_EVO[id])}</small></div>`).join('')}</div></div>`;
}
// ---- Rift Shards: a contested bonus draft that crashes into the middle of the arena ----
const SHARD_AT = 70;
function augShardTick(dt) {
  if (G.net || G.shardDone || !augOn() || G.mode === 'practice' || G.mode === 'swarm' || G.mode === 'orbit' || G.mode === 'raid' || (G.augClk || 0) < SHARD_AT) return;
  const m = G.map; let px = m.W * T / 2, py = m.H * T / 2;
  for (let k = 0; k < 40; k++) { const x = Math.floor(m.W / 2 + rnd(-k * 0.15, k * 0.15)), y = Math.floor(m.H / 2 + rnd(-k * 0.15, k * 0.15)), tt = m.t[y * m.W + x]; if (!SOLID[tt] && tt !== 6) { px = x * T + T / 2; py = y * T + T / 2; break; } }
  G.shardDone = 1; G.picks.push({ k: 'shard', x: px, y: py, vx: 0, vy: 0, t: 0, id: G.uid++ });
  explosion(px, py, '#ff7af0', 120); if (typeof R3 !== 'undefined' && R3.fx3) { R3.fx3('col', px, py, { r: 1.2, h: 14, c: '#ff7af0', life: 1 }); R3.fx3('spk', px, py, { r: 1.4, h: 1.2, c: '#b98aff', life: 1 }); }
  (G.pops = G.pops || []).push({ txt: 'RIFT SHARD LANDED', c: '#ff7af0', t: 0, life: 2, size: 30 }); (G.pops).push({ txt: 'grab it for a bonus draft', c: '#ffd6fb', t: 0, life: 2, size: 16, y: 0.36 }); AU.play('reveal', 1.4); G.shake = Math.max(G.shake || 0, 6);
  // bots know about it
  for (const e of G.ents) if (e.bot && e.alive && e.type === 'b') e.bot.shard = { x: px, y: py };
}
function augShardGet(e, p) {
  ring(p.x, p.y, '#ff7af0', 140, 0.6, 8); burst(p.x, p.y - 20, '#ff7af0', 30, 420, 0.6, 5); if (typeof R3 !== 'undefined' && R3.fx3) R3.fx3('dome', p.x, p.y, { r0: 0.5, r: 3, c: '#ff7af0', life: 0.6 });
  for (const b of G.ents) if (b.bot) b.bot.shard = null;
  const mine = e === G.me, ally = G.me && e.team === G.me.team;
  (G.pops = G.pops || []).push({ txt: mine ? 'BONUS DRAFT!' : `${e.name.replace(' [BOT]', '')} TOOK THE SHARD`, c: ally ? '#7dffef' : '#ff3d6e', t: 0, life: 1.6, size: 24 });
  if (mine) { const opts = augOffer(e, Math.random, true); if (opts.length) { if (G.draft) augPick(0, true); G.draft = { opts, t: 0, life: AUG_LIFE, n: 0, lab: 'RIFT SHARD · BONUS' }; augShow(); AU.play('superReady'); } }
  else { const opts = augOffer(e, Math.random, true); if (opts.length) augGive(e, augBotPick(e, opts)); }
}

// ===================== RIFT GAUNTLET =====================
// a roguelike run: back-to-back duels against ever-stronger rivals. Your augments carry over,
// you draft one more after every win, every 5th rival is a Rift Champion, and you have 3 lives.
let GNT = null;
// Rift Champion traits: each champion fights with a signature boss mechanic
const GNT_TR = [
  { id: 'storm', n: 'Stormcaller', c: '#9ad8ff', d: 'Calls lightning down on you. Keep moving!' },
  { id: 'slam', n: 'Juggernaut', c: '#ff9a3c', d: 'Slams the ground when you get close.' },
  { id: 'frenzy', n: 'Bloodfury', c: '#ff2a5a', d: 'Goes berserk and heals once below half health.' },
];
function gStrike(x, y, r, dmg, c, dur, owner) {
  G.tele.push({ x, y, r, t: 0, dur, c, met: 1 });
  warLater(dur, () => { explosion(x, y, c, r); if (typeof R3 !== 'undefined' && R3.fx3) R3.fx3('dome', x, y, { r0: 0.3, r: r / 64, c, life: 0.4 });
    for (const e of G.ents) if (e.alive && e.type === 'b' && e.team !== owner.team && Math.hypot(e.x - x, e.y - y) < r + e.r * 0.5) hurt(e, dmg, owner, { noCrit: 1, aug: 1, kb: { x: (e.x - x) * 2, y: (e.y - y) * 2 } });
    if (G.me && Math.hypot(G.me.x - x, G.me.y - y) < 6 * T) G.shake = Math.max(G.shake || 0, 7); });
}
function gChamp(rv, dt) {
  const me = G.me, tr = rv.champ; if (!rv.alive || !me || !me.alive || G.over) return; rv.chT -= dt; const sc = 1 + (G.cfg.gaunt.round / 5 - 1) * 0.25;
  if (tr.id === 'storm' && rv.chT <= 0) { rv.chT = 4.6 / sc; for (let i = 0; i < 3; i++) { const a = Math.random() * TAU, d = i ? rnd(60, 140) : 0; gStrike(me.x + Math.cos(a) * d + me.vx * 0.5, me.y + Math.sin(a) * d + me.vy * 0.5, 70, 600 * sc, tr.c, 1.15 + i * 0.25, rv); } addP({ k: 'beam', x: rv.x, y: rv.y - 40, x2: rv.x, y2: rv.y - 600, life: 0.3, c: tr.c, w: 14 }); }
  if (tr.id === 'slam' && rv.chT <= 0 && Math.hypot(me.x - rv.x, me.y - rv.y) < 320) { rv.chT = 5.5 / sc; gStrike(rv.x, rv.y, 210, 900 * sc, tr.c, 0.95, rv); rv.st.stun = Math.max(rv.st.stun || 0, 0.9); }
  if (tr.id === 'frenzy' && !rv.fz && rv.hp < rv.maxHp * 0.5) { rv.fz = 1; heal(rv, rv.maxHp * 0.25); rv.st.buff = 999; rv.st.haste = 999; ring(rv.x, rv.y - 20, tr.c, 160, 0.6, 8); (G.pops = G.pops || []).push({ txt: 'BLOODFURY!', c: tr.c, t: 0, life: 1.6, size: 34 }); AU.play('alarm'); G.shake = Math.max(G.shake || 0, 9); }
  if (tr.id === 'frenzy' && rv.fz && Math.random() < dt * 16) addP({ k: 'spark', x: rv.x + rnd(-24, 24), y: rv.y - rnd(0, 50), vx: rnd(-30, 30), vy: rnd(-240, -120), life: 0.4, c: tr.c, s: 3, drag: 1 });
}
// Rift Omens: from round 3, some ordinary rounds are warped by a rule-changer (+30% Flux for clearing it)
const GNT_OMENS = [
  { id: 'glass', n: 'Glass Arena', c: '#ff5ab4', ic: '◇', d: 'Everyone deals 40% more damage.' },
  { id: 'storm', n: 'Rift Storm', c: '#9ad8ff', ic: 'ϟ', d: 'Lightning strikes both pilots at random.' },
  { id: 'crit', n: 'Lucky Stars', c: '#ffd23a', ic: '★', d: 'Every hit has a 25% chance to crit.' },
  { id: 'bounce', n: 'Ricochet Field', c: '#c6ff6a', ic: '↯', d: 'Every shot bounces off walls.' },
  { id: 'flux', n: 'Rift Flux', c: '#ff7af0', ic: '✦', d: 'Random augments rain on both pilots every 20s.' },
];
function gauntOmen(R, r) { if (r < 3 || gauntChamp(r)) return null; const h = (R.seed * 7 + r * 131) % 100; return h < 45 ? GNT_OMENS[(R.seed + r * 3) % GNT_OMENS.length] : null; }
function gOmenTick(dt, R) {
  const O = G.omen; if (!O || G.over) return; G.omT += dt;
  if (O === 'storm' && G.omT > 3.2) { G.omT = 0; const ps = G.ents.filter(e => e.type === 'b' && e.alive && !e.minion); const t = ps[(Math.random() * ps.length) | 0]; if (!t) return; const a = Math.random() * TAU, d = rnd(0, 90), x = t.x + Math.cos(a) * d + (t.vx || 0) * 0.4, y = t.y + Math.sin(a) * d + (t.vy || 0) * 0.4;
    G.tele.push({ x, y, r: 90, t: 0, dur: 1.2, c: '#9ad8ff', met: 1 }); warLater(1.2, () => { explosion(x, y, '#9ad8ff', 90); addP({ k: 'beam', x, y, x2: x, y2: y - 700, life: 0.25, c: '#dff4ff', w: 16 }); for (const e of G.ents) if (e.alive && e.type === 'b' && e.auth && Math.hypot(e.x - x, e.y - y) < 90 + e.r * 0.5) hurt(e, 650, null, { noCrit: 1, aug: 1 }); if (G.me && Math.hypot(G.me.x - x, G.me.y - y) < 6 * T) { G.shake = Math.max(G.shake || 0, 6); AU.play('thunder', 0.9); } }); }
  if (O === 'flux' && G.omT > 20) { G.omT = 0; for (const e of G.ents) if (e.type === 'b' && e.alive && e.auth && !e.minion) { const o = augOffer(e, Math.random, false).filter(id => AUG[id].r !== 4); if (o.length) augGive(e, o[0]); } if (G.me) (G.pops = G.pops || []).push({ txt: 'RIFT FLUX!', c: '#ff7af0', t: 0, life: 1.4, size: 30 }); }
}
const GNT_PODS = { 3: 0, 5: 1, 8: 0, 10: 2, 15: 2, 20: 3 };
function gauntDaily() { const t = SAVE.today(); let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; const pool = AUGS.filter(a => a.r === 1 || a.r === 2); return { day: t, seed: h % 1e6, start: pool[h % pool.length].id }; }
function gauntStartDaily() { const D = gauntDaily(); gauntStart.hold = 1; gauntStart(); gauntStart.hold = 0; GNT.seed = D.seed; GNT.daily = D.day; GNT.augs = [D.start]; GNT.owed = 0; gauntLaunch(); }
// Rift Heat: harder runs unlock as you go deeper, with bigger rewards
const GNT_HEAT = [
  { n: 'Standard', c: '#7dffef', ic: '◇', d: '3 lives. The classic run.', hp: 1, lives: 3, fx: 1, req: 0 },
  { n: 'Heated', c: '#ff9a3c', ic: '♨', d: 'Rivals +20% health and damage. 1.5× Flux.', hp: 1.2, lives: 3, fx: 1.5, req: 5 },
  { n: 'Inferno', c: '#ff3d6e', ic: '☄', d: 'Rivals +40% health and damage, only 2 lives. 2× Flux and +1 shard per win.', hp: 1.4, lives: 2, fx: 2, req: 10 },
];
function gauntPick() {
  const s = SAVE.d; if ((s.gBest || 0) < GNT_HEAT[1].req || gauntStart.hold) return gauntStart(0);
  AU.play('reveal', 1.2); UI.modal(`<h2>Choose your Rift Heat</h2><p class="mut">Deeper runs unlock hotter Rifts.</p><div class="gheat">${GNT_HEAT.map((H, i) => { const ok = (s.gBest || 0) >= H.req, b = i ? (s.gBestH || {})[i] || 0 : s.gBest || 0;
    return `<button class="gh${ok ? '' : ' off'}" data-a="${ok ? 'gHeat' : ''}" data-v="${i}" style="--c:${H.c}"><i>${H.ic}</i><b>${H.n}</b><span>${H.d}</span><em>${ok ? (b ? 'Best: ' + b + ' rounds' : 'Not cleared yet') : '🔒 Reach round ' + H.req}</em></button>`; }).join('')}</div><div class="row"><button class="btn ghost" data-a="closeModal">Back</button></div>`);
}
// Titan Rush: five Titans back to back, with your build growing between fights
const RUSH_N = 5;
function gauntStartRush() { gauntStart.hold = 1; gauntStart(0); gauntStart.hold = 0; GNT.rush = 1; gauntLaunch(); }
function gauntStart(heat) { const H = GNT_HEAT[heat | 0] || GNT_HEAT[0]; GNT = { round: 1, lives: H.lives, augs: [], cleared: 0, flux: 0, pods: 0, draft: 0, owed: 1, path: 'norm', seed: (Math.random() * 1e6) | 0, heat: heat | 0 }; AU.play('reveal', 1.3); if (!gauntStart.hold) gauntLaunch(); }
function gauntHeat(R) { return GNT_HEAT[(R && R.heat) | 0] || GNT_HEAT[0]; }
function gauntChamp(r) { const RR = gauntRR(); return !(RR && RR.rush) && r % 5 === 0; }
function gauntRR() { return GNT || (typeof G !== 'undefined' && G.cfg && G.cfg.gaunt) || null; }
function gauntTitan(r) { const RR = gauntRR(); return (RR && RR.rush) || r % 10 === 0; }
function gauntLaunch(path) {
  if (!GNT) return; if (path && GNT.choose) { GNT.path = path; GNT.choose = 0; if (path === 'elite') GNT.owed++; } const n = MAP_NAMES.duel.length;
  const ti = gauntTitan(GNT.round), mode = ti ? 'raid' : 'duel';
  UI.launch(Object.assign(UI.cfgFor(), { mode, mapIdx: (GNT.round - 1 + GNT.seed) % (ti ? MAP_NAMES.raid.length : n), tier: ti ? Math.min(4, GNT.rush ? GNT.round - 1 : GNT.round / 10 - 1) : 0, gaunt: GNT, mut: null, tip: -1 }));
}
// called from startMatch once the duel is set up
function gauntSetup(cfg) {
  const R = cfg.gaunt, me = G.me; let rv = G.ents.find(e => e.type === 'b' && e.team === 1); if (!me || !rv) return;
  for (const id of R.augs) augGive(me, id, true); for (const id of R.evo || []) augGive(me, id, true);
  const r = R.round, champ = gauntChamp(r);
  // a Nemesis: the rival that knocked you back returns for a rematch
  const N = R.nem; R.nemNow = 0; if (N && r >= N.r && !champ && BY_ID[N.d]) { const d = BY_ID[N.d], i = G.ents.indexOf(rv), nv = mkBrawler(d, { team: 1, lvl: rv.lvl, lo: { tech: d.tech[0], trait: d.tr[0], mods: ['plating', 'coolant'], od: 1 }, x: rv.x, y: rv.y, name: N.n, skin: N.sk || 0 });
    nv.bot = mkAI(nv, rv.bot.sk); G.ents[i] = nv; rv = nv; rv.nemesis = 1; rv.talkP = GNT_TALK.length - 1; R.nemNow = 1; R.nem = null; }
  rv.bot.sk = Math.min(1, 0.42 + r * 0.055); rv.lvl = Math.min(11, Math.max(rv.lvl, 3 + r));
  const elite = R.path === 'elite', gold = R.path === 'gold';
  const hk = (1 + Math.max(0, r - 1) * 0.07 + (champ ? 0.3 : 0)) * (elite ? 1.25 : 1); const HT = gauntHeat(R); rv.maxHp = Math.round(rv.maxHp * hk * HT.hp); rv.hp = rv.maxHp; rv.dmgMul = (rv.dmgMul || 1) * (1 + Math.max(0, r - 1) * 0.04) * HT.hp;
  const n = Math.min(AUGS.length - 4, r - 1 + (champ ? 1 : 0) + (elite ? 2 : 0)), rnd = mulberry(R.seed + r * 101);
  for (let k = 0; k < n; k++) { const o = augOffer(rv, rnd, champ && k === n - 1); if (o.length) augGive(rv, augBotPick(rv, o), true); }
  if (champ) { augGive(rv, 'colossus', true); const tr = GNT_TR[(r / 5 - 1) % GNT_TR.length]; rv.name = tr.n.toUpperCase(); rv.champ = tr; rv.chT = 4; }
  else rv.name = rv.name.replace(' [BOT]', '');
  if (rv.nemesis) { for (let k = 0; k < 2; k++) { const o = augOffer(rv, rnd, false); if (o.length) augGive(rv, augBotPick(rv, o), true); } rv.name = 'NEMESIS ' + rv.name; }
  if (elite) rv.name = 'ELITE ' + rv.name;
  if (gold) { R.twist = R.twist || ['blood', 'fast', 'sup'][(R.seed + r) % 3]; if (R.twist === 'blood') G.warBlood = 1e9; else if (R.twist === 'fast') G.warFast = 1e9; else G.warSup = 1e9; }
  const OM = gauntOmen(R, r); if (OM) { G.omen = OM.id; R.omen = OM.id; G.mapName = `Gauntlet · Round ${r} · ${OM.n}`; } else { R.omen = null; G.mapName = `Gauntlet · Round ${r}`; } R.draft = R.owed;
}
// every 10th round: the Rift Titan. You and two Rift Echo allies (each carrying a few augments) take it down
function gauntSetupTitan(cfg) {
  const R = cfg.gaunt, me = G.me, b = G.boss; if (!me || !b) return; const r = R.round, k = R.rush ? 1 + (r - 1) * 0.22 : r / 10, elite = R.path === 'elite', rnd = mulberry(R.seed + r * 97);
  for (const id of R.augs) augGive(me, id, true); for (const id of R.evo || []) augGive(me, id, true);
  for (const e of G.ents) if (e.type === 'b' && e.team === 0 && e !== me) { e.name = 'Rift Echo ' + e.name.replace(' [BOT]', ''); e.echo = 1; for (let i = 0; i < Math.round(1 + k); i++) { const o = augOffer(e, rnd, false); if (o.length) augGive(e, augBotPick(e, o), true); } }
  const hk = (0.85 + (k - 1) * 0.35) * (elite ? 1.25 : 1); b.maxHp = Math.round(b.maxHp * hk * gauntHeat(R).hp); b.hp = b.maxHp; b.dm *= (1 + (k - 1) * 0.15 + (elite ? 0.1 : 0)) * gauntHeat(R).hp;
  b.name = 'RIFT TITAN · ' + b.name.toUpperCase(); b.gT = 6;
  if (R.path === 'gold') { R.twist = R.twist || ['blood', 'fast', 'sup'][(R.seed + r) % 3]; if (R.twist === 'blood') G.warBlood = 1e9; else if (R.twist === 'fast') G.warFast = 1e9; else G.warSup = 1e9; }
  G.mapName = `Gauntlet · Round ${r} · Titan`; R.draft = R.owed + 1;
}
// the Rift Titan rips open singularities and drops curse-free Rift Shards for whoever grabs them
function gTitan(b, dt) {
  if (!b.alive || G.over || !b.auth) return; b.gT -= dt; if (b.gT > 0) return; const ps = G.ents.filter(e => e.type === 'b' && e.team === 0 && e.alive); if (!ps.length) return;
  b.gT = b.phase >= 3 ? 5 : b.phase === 2 ? 6.5 : 8; const t = ps[(Math.random() * ps.length) | 0];
  for (let i = 0; i < (b.phase >= 2 ? 2 : 1); i++) { const a = Math.random() * TAU, d = i ? rnd(140, 260) : 40; gStrike(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, 110, 700 * b.dm, '#b98aff', 1.3 + i * 0.3, b); }
  if (augNear(b)) { addP({ k: 'beam', x: b.x, y: b.y - 60, x2: t.x, y2: t.y - 20, life: 0.25, c: '#b98aff', w: 10 }); AU.play('beep', 0.7); }
}
// rival personalities: every Gauntlet rival talks a little trash (or keeps its cool)
const GNT_TALK = [
  { start: ['Round {r}? Cute.', 'Your run ends here.', 'I ate your last build for breakfast.'], kill: ['Too easy!', 'Sit down.', 'Next!'], hit: ['Lucky shot!', 'Okay, that stung.'], low: ['Not like this!', 'Wait, wait!'], lose: ['Rematch. Now.', 'I let you win.'], i: 3 },
  { start: ['...', 'Begin.', 'Show me your build.'], kill: ['Predictable.', 'Again.'], hit: ['Hm.', 'Interesting.'], low: ['Impressive.', 'Not yet.'], lose: ['Well fought.', 'You earned that.'], i: 0 },
  { start: ["LET'S GOOO!", 'Big fight energy!', 'Round {r}, baby!'], kill: ['BOOM!', 'GET REKT!', 'Highlight reel!'], hit: ['Ouch! Nice!', 'OK OK OK!'], low: ['Clutch time!', "I'm fine! I'm fine!"], lose: ['GG GG!', 'That was sick!'], i: 5 },
  { start: ['The Rift chose me.', 'I see your future. It is short.'], kill: ['As foretold.', 'The Rift wills it.'], hit: ['A ripple...', 'You disturb the Rift.'], low: ['The Rift... wavers.'], lose: ['The Rift remembers.', 'Until next time.'], i: 1 },
  { start: ['Remember me?', 'Back for more?', 'I beat you once.'], kill: ['Just like last time!', 'History repeats.'], hit: ['You got stronger...', 'Lucky.'], low: ['No... not again!'], lose: ['Fine. We are even.', 'This is not over.'], i: 3 },
];
function gTalk(e, k, R) { const P = GNT_TALK[e.talkP], L = P && P[k]; if (!L || !e.alive) return; e.chat = { i: P.i, t: G.t, n: ((e.chat && e.chat.n) || 0) + 1, txt: L[(Math.random() * L.length) | 0].replace('{r}', R.round), c: e.champ ? e.champ.c : '#ff3d6e', d: 2.6 }; AU.play('emote', P.i, 0.5); }
function gauntTalk(R) {
  const me = G.me, rv = G.ents.find(e => e.type === 'b' && e.team === 1 && !e.minion); if (!me || !rv) return;
  if (rv.talkP == null) rv.talkP = (R.seed + R.round * 7) % (GNT_TALK.length - 1); if (!G.gTk) G.gTk = { d: me.deaths, k: rv.deaths, low: 0, hit: 0 };
  const S = G.gTk; if (!S.start && G.augClk > 3.4) { S.start = 1; gTalk(rv, 'start', R); }
  if (me.deaths > S.d) { S.d = me.deaths; gTalk(rv, 'kill', R); }
  if (rv.deaths > S.k) { S.k = rv.deaths; S.low = 0; }
  if (!S.low && rv.alive && rv.hp < rv.maxHp * 0.25) { S.low = 1; gTalk(rv, 'low', R); }
  if (!S.hit && rv.alive && rv.hp < rv.maxHp * 0.6 && G.augClk > 6) { S.hit = 1; if (Math.random() < 0.6) gTalk(rv, 'hit', R); }
}
function gauntTick(dt) {
  const R = G.cfg.gaunt;
  if (R.draft > 0 && G.augClk > (R.draft < R.owed ? 0.2 : 0.6) && !G.draft) { R.draft--; R.owed = Math.max(0, R.owed - 1); const opts = augOffer(G.me, Math.random, R.round % 3 === 0); if (opts.length) { G.draft = { opts, t: 0, life: AUG_LIFE + 4, n: 0, lab: `GAUNTLET · ROUND ${R.round}${R.round % 3 === 0 ? ' · LEGENDARY' : ''}` }; augShow(); AU.play('superReady'); } }
  const D = G.draft; if (D) { D.t += dt; augBar(); if (D.t >= D.life) augPick(0, true); }
  if (G.augClk > 3) for (const e of G.ents) if (e.champ && e.auth) gChamp(e, dt);
  if (G.boss && G.augClk > 4) gTitan(G.boss, dt);
  if (!G.boss) gauntTalk(R); gOmenTick(dt, R);
  if (G.omen && G.augClk > 1.2 && G.augClk - dt <= 1.2) { const O = GNT_OMENS.find(o => o.id === G.omen); (G.pops = G.pops || []).push({ txt: 'RIFT OMEN · ' + O.n.toUpperCase(), sub: O.d, c: O.c, t: 0, life: 2.6, size: 34 }); AU.play('alarm', 1.2); }
  if (G.boss && G.augClk > 2.5 && G.augClk - dt <= 2.5) { (G.pops = G.pops || []).push({ txt: 'THE RIFT TITAN', c: '#b98aff', t: 0, life: 2.6, size: 44 }, { txt: 'Bring it down with your Rift Echoes before time runs out!', c: '#ffffff', t: 0, life: 2.4, size: 16, y: 0.36, small: 1 }); AU.play('alarm'); G.shake = Math.max(G.shake || 0, 12); }
  if (G.augClk > 2.5 && G.augClk - dt <= 2.5 && G.me) { const rv = G.ents.find(e => e.type === 'b' && e.team === 1); if (rv && rv.champ) { (G.pops = G.pops || []).push({ txt: 'RIFT CHAMPION · ' + rv.champ.n.toUpperCase(), c: rv.champ.c, t: 0, life: 2.4, size: 36 }, { txt: rv.champ.d, c: '#ffffff', t: 0, life: 2.2, size: 16, y: 0.36, small: 1 }); AU.play('alarm'); G.shake = Math.max(G.shake || 0, 8); } }
}
function gauntLives(n) { const mx = GNT ? gauntHeat(GNT).lives : 3; return '<span class="glives">' + [0, 1, 2].slice(0, Math.max(mx, n)).map(i => `<i class="${i < n ? 'on' : ''}">♥</i>`).join('') + '</span>'; }
function gauntBuild(ids, evo) { evo = evo || []; return ids.length ? `<div class="rbuild pop"><small>RUN BUILD</small>${ids.map((id, i) => { const a = AUG[id]; return `<span class="rbi r${a.r}${evo.includes(id) ? ' evo' : ''}" style="--c:${a.c};--i:${i}">${augIco(a, 18)}${a.n}${evo.includes(id) ? ' <b>II</b>' : ''}</span>`; }).join('')}</div>` : ''; }
// results between rounds
function gauntRes(ui) {
  const R = G.cfg.gaunt, me = G.me, r = G.result || { res: 'lose' }, s = SAVE.d; G.on = false; NET.lobbyPresence();
  R.augs = (me.augL || []).slice(); R.evo = (me.evo || []).slice(); let head, body = '', btns, col;
  const S = R.st = R.st || { dmg: 0, ko: 0, dg: 0, dth: 0, t: 0, ch: 0, top: 0 }; S.dmg += me.dmgDone || 0; S.ko += me.kills || 0; S.dg += me.dodN || 0; S.dth += me.deaths || 0; S.t += G.t || 0; S.top = Math.max(S.top, Math.round(me.dmgDone || 0));
  if (r.res === 'win' && gauntChamp(R.round) && !gauntTitan(R.round)) S.ch++;
  if (r.res === 'win') {
    R.cleared++; R.owed++; const wasTi = gauntTitan(R.round), rev = R.nemNow; R.nemNow = 0; R.sh = (R.sh || 0) + (rev ? 2 : 0) + ((R.heat | 0) >= 2 ? 1 : 0) + (wasTi ? 5 : gauntChamp(R.round) ? 3 : R.path === 'elite' ? 2 : 1); if (wasTi) R.titans = (R.titans || 0) + 1, s.gTitans = (s.gTitans || 0) + 1; let f = Math.round((30 + R.round * 12) * (R.omen ? 1.3 : 1)) + (wasTi ? 220 : gauntChamp(R.round) ? 80 : 0) + (R.path === 'gold' ? 120 : 0); f = Math.round(f * gauntHeat(R).fx); const maxL = gauntHeat(R).lives, healed = R.path === 'rest' && R.lives < maxL; if (healed) R.lives++; else if (R.path === 'rest') f += 60; R.twist = null; R.flux += f; s.flux += f; const pod = GNT_PODS[R.cleared]; let podTxt = '';
    if (pod != null) { s.pods[pod] = (s.pods[pod] || 0) + 1; R.pods++; podTxt = `<div class="quest-done pop">Milestone: ${['Nova Pod', 'Super Pod', 'Mega Pod', 'Hyper Pod'][pod] || 'Pod'} earned!</div>`; }
    s.gBest = Math.max(s.gBest || 0, R.cleared); if (R.heat) { s.gBestH = s.gBestH || {}; s.gBestH[R.heat] = Math.max(s.gBestH[R.heat] || 0, R.cleared); } R.round++; col = '#ffd23a';
    if (R.daily) { const DB = s.gDay && s.gDay.d === R.daily ? s.gDay : (s.gDay = { d: R.daily, b: 0, rw: 0 }); DB.b = Math.max(DB.b, R.cleared); if (DB.b >= 3 && !DB.rw) { DB.rw = 1; s.pods[1] = (s.pods[1] || 0) + 1; podTxt += '<div class="quest-done pop">Daily Rift Run: 3 rounds cleared · Super Pod earned!</div>'; } }
    if (R.rush && R.cleared >= RUSH_N) { s.gRushW = (s.gRushW || 0) + 1; s.pods[3] = (s.pods[3] || 0) + 1; R.flux += 400; s.flux += 400; SAVE.save(); AU.play('win');
      ui.set(`<div class="results gaunt win" style="--c:#c9a2ff"><div class="gtag">TITAN RUSH</div><h1 class="rt">Rush cleared!</h1><p class="gsub">${gauntLives(R.lives)} · +${R.flux} Flux total · <b style="color:#ffd23a">Hyper Pod earned!</b></p><div class="grow">${gauntTrack(R)}</div>${gauntBuild(R.augs, R.evo)}${gauntRecap(R)}<div class="row"><button class="btn ghost" data-a="home">Base</button><button class="btn play sm2" data-a="gauntR">Rush again</button></div></div>`, 'results'); GNT = null; return; }
    const nx = gauntChamp(R.round), nt = gauntTitan(R.round);
    head = `<h1 class="rt">${wasTi ? 'Titan slain!' : rev ? 'Revenge!' : `Round ${R.round - 1} cleared!`}</h1><p class="gsub">${gauntLives(R.lives)}${healed ? ' <b style="color:#4dff9a">+1 life</b>' : ''} · +${f} Flux${nt ? ' · <b style="color:#b98aff">THE RIFT TITAN awaits</b>' : nx ? ' · <b style="color:#ff9a3c">A RIFT CHAMPION awaits</b>' : ''}</p>`;
    const rvq = G.ents.find(e => e.type === 'b' && e.team === 1 && e.talkP != null), LQ = rvq && GNT_TALK[rvq.talkP].lose; if (LQ) head += `<p class="gquote">“${LQ[(Math.random() * LQ.length) | 0]}” <small>— ${esc(rvq.name)}</small></p>`;
    R.choose = 1; const tw = ['Blood Moon', 'Hyperspeed', 'Supercharge'][(R.seed + R.round) % 3];
    const path = (k, c, ic, n, d, rw) => `<button class="gpath" data-a="gNext" data-v="${k}" style="--c:${c}"><span>${ic}</span><b>${n}</b><p>${d}</p><em>${rw}</em></button>`;
    const NO = gauntTitan(R.round) ? null : gauntOmen(R, R.round); const omTxt = NO ? `<div class="gomen" style="--c:${NO.c}"><i>${NO.ic}</i><span><small>RIFT OMEN · ROUND ${R.round}</small><b>${NO.n}</b> ${NO.d} <em>+30% Flux</em></span></div>` : '';
    body = podTxt + gauntShop(R) + omTxt + `<p class="mut center gpick">Choose your route to Round ${R.round}${R.round % 3 === 0 ? ' · Legendary draft guaranteed' : ''}</p><div class="gpaths">`
      + path('elite', '#ff3d6e', '☠', 'Elite Rival', nt ? 'A tougher Titan: +25% health, harder hits.' : 'A tougher rival: +25% health and 2 extra augments.', 'Reward: a bonus draft')
      + path('rest', '#4dff9a', '✚', 'Safe Harbor', 'A standard rival. Catch your breath.', R.lives < gauntHeat(R).lives ? 'Reward: +1 life' : 'Reward: +60 Flux')
      + path('gold', '#ffd23a', '◆', 'Rift Cache', `The whole round runs under ${tw}.`, 'Reward: +120 Flux') + '</div>';
    btns = `<button class="btn ghost" data-a="gEnd">Cash out</button>`;
  } else {
    if (r.res === 'lose') R.lives--; col = r.res === 'lose' ? '#ff3d6e' : '#7dffef';
    const kv = G.ents.find(e => e.type === 'b' && e.team === 1 && !e.minion && e.def); let nemTxt = '';
    if (r.res === 'lose' && kv && !gauntChamp(R.round) && R.lives > 0) { const nm = String(kv.name).replace(/^(NEMESIS |ELITE )+/, ''); R.nem = { d: kv.def.id, n: nm, r: R.round + 2, sk: kv.skin || 0 }; nemTxt = `<p class="gquote nem">⚔ <b>${esc(nm)}</b> will remember this. Expect a rematch in round ${R.round + 2}: beat them for <b>+2 shards</b>.</p>`; }
    R.path = 'norm'; if (R.lives > 0) { head = `<h1 class="rt">${r.res === 'lose' ? 'Knocked back' : 'Stalemate'}</h1><p class="gsub">${gauntLives(R.lives)} · ${R.lives} ${R.lives === 1 ? 'life' : 'lives'} left</p>${nemTxt}`; btns = `<button class="btn ghost" data-a="gEnd">End run</button><button class="btn play sm2" data-a="gNext">Retry round ${R.round}</button>`; }
    else { s.gBest = Math.max(s.gBest || 0, R.cleared); s.gRuns = (s.gRuns || 0) + 1; head = `<h1 class="rt">Run over</h1><p class="gsub">${R.cleared} ${R.cleared === 1 ? 'round' : 'rounds'} cleared · best ${s.gBest} · +${R.flux} Flux total</p>`; body = gauntRecap(R) + gauntHall(R); btns = `<button class="btn ghost" data-a="home">Base</button><button class="btn play sm2" data-a="${R.daily ? 'gauntD' : R.rush ? 'gauntR' : 'gaunt'}">${R.daily ? 'Retry daily' : R.rush ? 'Rush again' : 'New run'}</button>`; GNT = null; }
  }
  SAVE.save(); AU.play(r.res === 'win' ? 'win' : 'lose');
  ui.set(`<div class="results gaunt ${r.res}" style="--c:${col}"><div class="gtag">${R.daily ? 'DAILY RIFT RUN · ' + R.daily : R.rush ? 'TITAN RUSH' : 'RIFT GAUNTLET' + (R.heat ? ' · ' + gauntHeat(R).ic + ' ' + gauntHeat(R).n.toUpperCase() : '')}</div>${head}
    <div class="grow">${gauntTrack(R)}</div>${gauntBuild(R.augs, R.evo)}${body}<div class="row">${btns}</div></div>`, 'results');
}
// Rift Hall: your five best runs, each with its pilot and build
function gauntHall(R) {
  const s = SAVE.d, H = s.gHist = s.gHist || [], me = G.me; let mine = null;
  if (R && !R.hallDone) { R.hallDone = 1; if (R.cleared > 0) { mine = { d: SAVE.today(), r: R.cleared, p: me && me.def ? me.def.id : '', b: (R.augs || []).slice(0, 14), e: (R.evo || []).slice(), t: R.titans || 0, dy: R.daily ? 1 : 0, h: R.heat | 0, k: Date.now() }; H.push(mine); H.sort((a, b) => b.r - a.r || b.k - a.k); H.length = Math.min(H.length, 5); SAVE.save(); } }
  if (!H.length) return '';
  return `<div class="ghall pop"><small>RIFT HALL · YOUR BEST RUNS</small>${H.map((h, i) => { const d = BY_ID[h.p]; return `<div class="ghr${mine && h.k === mine.k ? ' new' : ''}" style="--i:${i}"><em>#${i + 1}</em><b>${h.r}</b><span class="ghp">${d ? esc(d.name) : '?'}${h.dy ? ' · daily' : ''}${h.h ? ' · ' + GNT_HEAT[h.h].ic : ''}${h.t ? ' · ♜' + h.t : ''}</span><span class="ghb">${h.b.map(id => AUG[id] ? `<i style="--c:${AUG[id].c}" class="${h.e.includes(id) ? 'evo' : ''}" title="${esc(AUG[id].n)}">${augIco(AUG[id], 12)}</i>` : '').join('')}</span>${mine && h.k === mine.k ? '<u>NEW</u>' : ''}</div>`; }).join('')}</div>`;
}
// end-of-run recap: the numbers behind the run
function gauntRecap(R) {
  const S = R.st || {}, m = Math.floor((S.t || 0) / 60), sec = Math.round((S.t || 0) % 60), f = n => n >= 10000 ? (n / 1000).toFixed(1) + 'K' : Math.round(n || 0) + '';
  const tiles = [['⚔', f(S.dmg), 'Damage dealt', '#ff5a6a'], ['☠', S.ko || 0, 'Takedowns', '#ffd23a'], ['»', S.dg || 0, 'Dodges', '#7dffef'], ['♛', S.ch || 0, 'Champions slain', '#ff9a3c'], ['♜', R.titans || 0, 'Titans slain', '#c9a2ff'], ['⏱', `${m}:${String(sec).padStart(2, '0')}`, 'Time in the Rift', '#b9a8ff']];
  const sets = Object.keys(AUG_SETS).filter(k => R.augs.filter(id => AUG_SET_OF[id] === k).length >= 3).map(k => `<span class="augset" style="--c:${AUG_SETS[k].c}">${AUG_SETS[k].ico} ${AUG_SETS[k].n}</span>`).join('');
  return `<div class="grecap pop"><small>RUN RECAP</small><div class="grt">${tiles.map((t, i) => `<div style="--c:${t[3]};--i:${i}"><i>${t[0]}</i><b>${t[1]}</b><span>${t[2]}</span></div>`).join('')}</div>${sets ? `<div class="grsets">${sets}</div>` : ''}</div>`;
}
function gauntTrack(R) { const n = R.rush ? RUSH_N : Math.max(10, Math.ceil((R.cleared + 2) / 5) * 5), out = []; for (let i = 1; i <= n; i++) out.push(`<i class="${i <= R.cleared ? 'ok' : i === R.round && GNT ? 'gcur' : ''}${gauntTitan(i) ? ' ti' : gauntChamp(i) ? ' ch' : R.nem && R.nem.r === i && i > R.cleared ? ' nm' : ''}" title="Round ${i}${gauntTitan(i) ? ' · Rift Titan' : gauntChamp(i) ? ' · Champion' : R.nem && R.nem.r === i ? ' · Nemesis' : ''}">${gauntTitan(i) ? '♜' : gauntChamp(i) ? '♛' : R.nem && R.nem.r === i && i > R.cleared ? '⚔' : i}</i>`); return `<div class="gtrack">${out.join('')}</div>`; }

// Singularity: black holes from Supers (spawned on every client, damage dealt by the owner)
function augHole(e, x, y) {
  const big = augFus(e, 'horizon'); (G.holes = G.holes || []).push({ x, y, t: 0, life: big ? 4.2 : 3, r: big ? 330 : 240, owner: e, tk: 0 });
  if (augNear(e)) { ring(x, y, '#9a5aff', 200, 0.5, 8); if (typeof R3 !== 'undefined' && R3.fx3) R3.fx3('dome', x, y, { r0: 3, r: 0.4, c: '#9a5aff', life: 0.5 }); }
}
function augHoles(dt) {
  const H = G.holes; if (!H || !H.length) return;
  for (let i = H.length - 1; i >= 0; i--) { const h = H[i]; h.t += dt; if (h.t >= h.life) { if (augNear(h.owner)) { explosion(h.x, h.y, '#c08aff', 140); } H.splice(i, 1); continue; }
    const o = h.owner, k = Math.min(1, h.t * 3) * Math.min(1, (h.life - h.t) * 3); h.tk -= dt; const hit = h.tk <= 0; if (hit) h.tk = 0.25;
    for (const n of targetsOf(o.team)) { if (!n.alive) continue; const dx = h.x - n.x, dy = h.y - n.y, d = Math.hypot(dx, dy) || 1; if (d > h.r) continue;
      if (n.auth && n.type === 'b') { const pull = (1 - d / h.r) * 340 * k * dt, nx = n.x + dx / d * Math.min(pull, d), ny = n.y + dy / d * Math.min(pull, d); if (!solidAt(nx, ny)) { n.x = nx; n.y = ny; } }
      if (hit && o.auth && d < h.r * 0.8) hurt(n, 120 * (o.dmgMul || 1), o, { aug: 1, noCrit: true }); }
    if (G.me && dist2(h.x, h.y, G.me.x, G.me.y) < (12 * T) ** 2) { for (let j = 0; j < 3; j++) { const a = Math.random() * TAU, r = h.r * (0.5 + Math.random() * 0.5) * k; addP({ k: 'spark', x: h.x + Math.cos(a) * r, y: h.y + Math.sin(a) * r, vx: -Math.cos(a) * r * 2.2 + Math.sin(a) * 160, vy: -Math.sin(a) * r * 2.2 - Math.cos(a) * 160, life: 0.4, c: j ? '#9a5aff' : '#ffffff', s: 2.5, drag: 0 }); }
      if (Math.random() < dt * 6 && typeof R3 !== 'undefined' && R3.fx3) R3.fx3('dome', h.x, h.y, { r0: 1.2 * k, r: 0.2, c: '#5a2aff', life: 0.3 }); }
  }
}

// Rift Merchant: spend shards earned from wins between rounds
const GNT_SHOP = [
  { k: 'life', n: 'Extra Life', c: '#ff3d6e', cost: 3, ok: R => R.lives < gauntHeat(R).lives, d: 'Restore a heart' },
  { k: 'draft', n: 'Bonus Draft', c: '#ffd23a', cost: 2, ok: () => true, d: 'One more draft next round' },
  { k: 'purge', n: 'Purge Curse', c: '#b98aff', cost: 2, ok: R => R.augs.some(id => AUG[id] && AUG[id].r === 4), d: 'Remove your Cursed augments' },
];
function gauntShop(R) {
  return `<div class="gshop"><span class="gsh">◆ ${R.sh || 0} <small>RIFT SHARDS</small></span>${GNT_SHOP.map(o => { const can = o.ok(R) && (R.sh || 0) >= o.cost; return `<button class="gbuy${can ? '' : ' off'}" data-a="gBuy" data-v="${o.k}" style="--c:${o.c}"><b>${o.n}</b><small>${o.d}</small><em>◆ ${o.cost}</em></button>`; }).join('')}</div>`;
}
function gauntBuy(k) {
  const R = GNT, o = GNT_SHOP.find(x => x.k === k); if (!R || !o || !o.ok(R) || (R.sh || 0) < o.cost) { AU.play('deny'); return; }
  R.sh -= o.cost; if (k === 'life') R.lives = Math.min(gauntHeat(R).lives, R.lives + 1); else if (k === 'draft') R.owed++; else if (k === 'purge') R.augs = R.augs.filter(id => AUG[id].r !== 4);
  AU.play('coin'); const el = document.querySelector('.gshop'); if (el) el.outerHTML = gauntShop(R); const lv = document.querySelector('.results.gaunt .glives'); if (lv) lv.outerHTML = gauntLives(R.lives);
  const b = document.querySelector('.results.gaunt .rbuild'); if (b && k === 'purge') b.outerHTML = gauntBuild(R.augs, R.evo);
  if (typeof UI !== 'undefined' && UI.toast) UI.toast(o.n + '!');
}
