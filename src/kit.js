// ===================== PILOT KITS =====================
// Every pilot gets its own kit on top of its attack, Super and element:
//  expansions: a quirk passive, a homeworld, a combat tip, a takedown line, a victory line, a rival (+6% damage
//  against them), a signature reaction (+30% power), three mastery titles, an element trace left while moving, and a
//  personal spawn entrance.
//  attack visuals: a projectile trail, an impact shape, a muzzle shape, a takedown/crit flourish and a secondary colour
//  (the element's colour mixed with the skin's accent, so every skin re-tints it).
//  design: a chest emblem, an extra prop, an eye style, head proportions and an element-glow placement, all built from
//  the skin palette (only the element glow keeps its element colour).
const QK = {
  rush: v => `After a takedown, +${v * 100 | 0}% move speed for 3s`,
  last: v => `Below 35% health, deal +${v * 100 | 0}% damage`,
  open: v => `+${v * 100 | 0}% damage to foes at full health`,
  leech: v => `Heal for ${v * 100 | 0}% of the damage you deal`,
  reload: v => `Takedowns refill your ammo and add ${v * 100 | 0}% Super`,
  charged: v => `Start every life with ${v * 100 | 0}% Super`,
  close: v => `+${v * 100 | 0}% damage within 3.5 tiles`,
  far: v => `+${v * 100 | 0}% damage beyond 6 tiles`,
  hunter: v => `+${v * 100 | 0}% damage to foes below half health`,
  bulwark: v => `Take ${v * 100 | 0}% less damage while standing still`,
  evade: v => `${v * 100 | 0}% chance to dodge a hit completely`,
  guard: v => `Take ${v * 100 | 0}% less damage while your Super is ready`,
  sharp: v => `+${v * 100 | 0}% chance to crit for double damage`,
  moving: v => `+${v * 100 | 0}% damage while on the move`,
  spite: v => `When taken down, burst for ${v} damage around you`,
  mend: v => `Regenerate ${v * 100 | 0}% faster`,
  shield: v => `Respawn behind a ${v} damage barrier`,
  storm: v => `Your elemental reactions hit ${v * 100 | 0}% harder`,
};
// id: [quirk, value, quirk name, homeworld, tip, takedown line, victory line, rival, signature-reaction partner, design, fx]
const KIT = {
  nova: ['rush', 0.2, 'Photon Rush', 'Lumen Reach shipyards', 'Fan up close, then strafe out while you reload.', 'Light the way!', 'Told you I could fly.', 'bolt9', 'shock', 'chev crest wide 1.04 core', 'helix star petal nova'],
  bolt9: ['moving', 0.1, 'Express Delivery', 'Courier lanes of Halvex', 'Keep moving: every burst hits harder on the run.', 'Package delivered.', 'Signed, sealed, delivered.', 'nova', 'fire', 'bolt dish bar 0.98 back', 'ribbon cross spark rings'],
  orbit: ['bulwark', 0.15, 'Bedrock Stance', 'Ceres mining belt', 'Plant your feet in a doorway and let them come.', 'Mined out.', 'Strike the mother lode.', 'gravel', 'ice', 'stripe gear bar 1.06 belt', 'smoke burst ring pillar'],
  luma: ['mend', 0.5, 'Relay Pulse', 'Lyra medical relay', 'Line foes up: the lance pierces every one of them.', 'Diagnosis: defeated.', 'Everyone walks out alive. Mostly.', 'nyx', 'toxic', 'cross plume round 1.0 crown', 'sparkle star ring sigil'],
  rivet: ['spite', 900, 'Dead Man\'s Fuse', 'Scrapyard moon Juno-9', 'Lob over cover: walls do not stop a good arc.', 'Boom. Custom job.', 'Built it myself.', 'sprocket', 'kin', 'dots spikes slit 1.02 back', 'smoke burst cross shards'],
  kestrel: ['far', 0.15, 'Hawk Eye', 'Cliffs of Aerie Prime', 'Stay at the edge of your range: far shots hit harder.', 'Gotcha.', 'Gotcha.', 'vesper', 'shock', 'stripe fin slit 0.96 crown', 'comet cross ring rings'],
  magna: ['last', 0.15, 'Short Fuse', 'Magnetar forge-world Ruhk', 'Wade in when hurt: she burns hottest near the end.', 'Melted.', 'Too hot for you.', 'oberon', 'kin', 'ring horn slit 1.06 core', 'smoke burst petal pillar'],
  zeph: ['evade', 0.12, 'Tailwind', 'Orion wind belt', 'Throw from max range and catch the glaive on the way back.', 'Gone with the wind.', 'The wind always wins.', 'drift', 'kin', 'wing plume tall 0.98 back', 'ribbon shard ring rings'],
  cinder: ['open', 0.25, 'Flashpoint', 'Reactor ring of Pyra', 'Open on fresh targets: the first flame hits hardest.', 'Core breach.', 'Still running hot.', 'havoc', 'toxic', 'bolt dish wide 1.02 core', 'smoke burst petal nova'],
  quasar: ['storm', 0.3, 'Event Math', 'Data-cloud Kepler-442', 'Mix your lobs with a teammate\'s element for big reactions.', 'Calculated.', 'The numbers never lie.', 'orrery', 'light', 'ring dish round 0.96 crown', 'glyph glyph ring sigil'],
  vega: ['sharp', 0.1, 'Bank Shot', 'Vega trick-shot circuit', 'Bounce shots off walls to tag foes behind cover.', 'Off the wall!', 'Nothing but net.', 'tango', 'shock', 'star fin wide 1.0 knees', 'sparkle star cross rings'],
  titan: ['guard', 0.2, 'Dreadnought Plating', 'Drydock of Helios Fleet', 'Hold your Super until the push: you are tougher while it is ready.', 'Broadside.', 'Fleet holds the line.', 'aegis', 'fire', 'stripe gear bar 1.08 belt', 'smoke burst ring pillar'],
  echo: ['charged', 0.35, 'Feedback Loop', 'Dead signal of Tau Relay', 'Start every life with Super half-built: use it early.', 'Signal lost.', 'Signal lost... for you.', 'glitch', 'shock', 'ring dish round 0.94 crown', 'glyph ring ring sigil'],
  halcyon: ['storm', 0.3, 'Eye of Calm', 'Storm-temple of Nimbus Reach', 'Chain into a frozen foe: Shock plus Frost is your big reaction.', 'Storm passed.', 'Calm after the storm.', 'tempest', 'ice', 'cross plume round 1.0 crown', 'sparkle star ring sigil'],
  pulsar: ['moving', 0.1, 'Backbeat', 'Neutron-star club Pulse-7', 'Strafe to the rhythm: bursts hit harder on the move.', 'Drop the beat.', 'Encore!', 'pixel', 'void', 'dots ears wide 1.02 core', 'helix cross spark rings'],
  razor: ['hunter', 0.15, 'Smell Blood', 'Vanta jungle-moon', 'Finish wounded targets: claws hit harder below half health.', 'Hunt over.', 'Purr.', 'lynx', 'kin', 'wing ears slit 1.0 back', 'ribbon cross cross shards'],
  nyx: ['open', 0.25, 'First Shadow', 'Dark nebula Erebus', 'Pick off fresh targets from the dark: first hits sting most.', 'Into the dark.', 'Shadows remember.', 'luma', 'light', 'star plume slit 0.96 crown', 'comet shard ring sigil'],
  atlas: ['shield', 1200, 'Prefab Cover', 'Orbital yard Atlas-1', 'Respawn shielded and walk straight back into the fight.', 'Built to last.', 'Under construction: victory.', 'krag', 'void', 'stripe gear bar 1.06 belt', 'smoke ring ring pillar'],
  flux: ['storm', 0.3, 'Fracture Point', 'Frozen moon Calyx', 'Shatter crowds: Frost plus Kinetic is a brutal reaction.', 'Shattered.', 'Crystal clear.', 'prisma', 'kin', 'star spikes round 0.96 core', 'sparkle shard spark shards'],
  glitch: ['evade', 0.12, 'Desync', 'Abandoned arcade Byte-9', 'Bounce shots around corners and let the lag save you.', 'Game over.', 'High score!', 'echo', 'shock', 'dots ears bar 1.0 crown', 'glyph glyph spark sigil'],
  sol: ['far', 0.15, 'Orbital Fire', 'Dying star Ra-Prime', 'Lob from max range: distant strikes hit hardest.', 'Sunset.', 'The sun never sets.', 'lumen', 'light', 'ring crest round 1.02 crown', 'comet burst petal pillar'],
  zenith: ['far', 0.15, 'Apex Shot', 'Summit observatory Kora', 'Hold the high lane and charge long beams.', 'One shot.', 'Never needed two.', 'kestrel', 'void', 'star fin slit 0.96 crown', 'comet star ring pillar'],
  voida: ['storm', 0.3, 'Gravity Well', 'Singularity Nadir', 'Pull foes together, then let a teammate detonate them.', 'Fall in.', 'Everything falls to me.', 'omega', 'light', 'ring dish round 0.94 core', 'glyph ring ring sigil'],
  aegis: ['guard', 0.2, 'Royal Bulwark', 'Andromeda court', 'Keep your Super ready to tank the enemy\'s burst.', 'Kneel.', 'The court is adjourned.', 'titan', 'fire', 'cross crest bar 1.06 belt', 'sparkle star ring pillar'],
  chrono: ['reload', 0.2, 'Rewind', 'Loop-station Ouroboros', 'Chain takedowns: each one reloads you instantly.', 'Already happened.', 'I saw this coming. Twice.', 'astra', 'void', 'ring gear round 1.0 crown', 'helix glyph spark sigil'],
  sprocket: ['spite', 900, 'Overloaded Battery', 'Repair bay Cog-3', 'Hang near the brawl: even going down hurts them.', 'Fixed it!', 'Good as new.', 'rivet', 'fire', 'dots dish round 0.94 back', 'smoke burst cross shards'],
  pixel: ['reload', 0.2, 'Combo Meter', 'Stream-station Byte City', 'Hunt takedowns: each one reloads you for the next.', 'Clip it!', 'GG, chat.', 'pulsar', 'toxic', 'dots ears wide 1.04 core', 'glyph cross spark rings'],
  moth: ['mend', 0.5, 'Lantern Glow', 'Glowmoss world Lampyr', 'Stay near the light of a fight: you heal fast between hits.', 'Lights out.', 'Drawn to the brightest win.', 'glimmer', 'light', 'wing plume round 1.0 back', 'sparkle ring ring sigil'],
  gravel: ['bulwark', 0.15, 'Rock Skin', 'Kuiper quarries', 'Hold chokepoints: standing still makes you a wall.', 'Crushed.', 'Rock solid.', 'orbit', 'kin', 'stripe spikes slit 1.06 belt', 'smoke burst ring pillar'],
  iona: ['far', 0.15, 'Long Lance', 'Ion spires of Teslar', 'Line up foes at long range for piercing shots.', 'Beaded.', 'Perfect alignment.', 'zenith', 'shock', 'stripe fin slit 0.96 crown', 'comet shard ring rings'],
  drift: ['moving', 0.1, 'Gravity Surf', 'Ring-halo of Saturnine', 'Never stop moving: you hit harder at speed.', 'Wiped out.', 'Surf\'s up.', 'zeph', 'void', 'wing ears wide 1.0 knees', 'ribbon burst spark rings'],
  oberon: ['last', 0.15, 'Warlord\'s Wrath', 'Red Rift wastes', 'Push when you are hurt: his wrath peaks near death.', 'Kneel to the Rift.', 'The Rift claims all.', 'magna', 'void', 'ring horn slit 1.08 core', 'smoke burst petal pillar'],
  spectra: ['storm', 0.3, 'Full Spectrum', 'Prism-city Iris', 'Paint targets with light for teammates to detonate.', 'Refracted.', 'Every colour, all at once.', 'prisma', 'void', 'star crest wide 1.0 core', 'sparkle star petal sigil'],
  tempest: ['storm', 0.3, 'Eye of the Storm', 'Cyclone world Gale', 'Chain lightning through wet, frozen foes for reactions.', 'Struck down.', 'Forecast: victory.', 'halcyon', 'ice', 'bolt crest slit 1.02 crown', 'helix cross cross sigil'],
  helix: ['leech', 0.08, 'Nanite Mend', 'Bio-lab Spiral-6', 'Keep tagging foes: every hit feeds back into you.', 'Spliced.', 'Healthy as ever.', 'bramble', 'light', 'cross dish round 0.94 back', 'helix glyph ring sigil'],
  rook: ['bulwark', 0.15, 'Castle', 'War-college Gambit', 'Seed mines and hold position behind them.', 'Checkmate.', 'Checkmate.', 'astra', 'kin', 'cross gear bar 1.02 belt', 'glyph cross cross shards'],
  comet: ['rush', 0.2, 'Afterburn', 'Racing ring Kuiper Run', 'Dash in, take one down, and keep the speed.', 'Too slow.', 'Personal best.', 'zero', 'ice', 'chev fin wide 0.98 knees', 'comet star petal rings'],
  nebula: ['storm', 0.3, 'Gas Giant', 'Cloud-nursery Orion-M', 'Flood an area: poison plus a teammate\'s element reacts big.', 'Dissolved.', 'A cloud with a silver lining.', 'fizz', 'fire', 'dots plume round 0.94 core', 'smoke ring ring sigil'],
  astra: ['sharp', 0.1, 'Foresight', 'Star-temple Oracle', 'Bank shots where they will dodge, not where they are.', 'Foreseen.', 'It was written.', 'chrono', 'void', 'star crest round 0.98 crown', 'sparkle star cross sigil'],
  omega: ['leech', 0.08, 'Entropy', 'The far end of time', 'Grind foes down: every wave feeds you.', 'The end.', 'Everything ends.', 'voida', 'kin', 'ring horn slit 1.08 core', 'glyph ring ring pillar'],
  kip: ['reload', 0.2, 'Scrap Recycler', 'Junkyard Tinker Row', 'Take one down and your ammo and Super refill.', 'Scrapped!', 'One man\'s trash...', 'rivet', 'fire', 'dots gear wide 1.04 back', 'smoke cross spark shards'],
  brick: ['shield', 1200, 'Cargo Plating', 'Freight hub Depot-9', 'Respawn shielded: walk back in and take the hits.', 'Delivered.', 'Heavy lifting done.', 'gravel', 'fire', 'stripe gear bar 1.08 belt', 'smoke burst ring pillar'],
  pip: ['mend', 0.5, 'Bedside Manner', 'Hospital ship Mercy', 'Stay close to your team and keep the seekers flying.', 'Get well soon!', 'Everyone gets a sticker!', 'helix', 'toxic', 'cross dish round 0.94 crown', 'sparkle star ring sigil'],
  lynx: ['hunter', 0.15, 'Pounce', 'Bounty moon Felis', 'Pounce on wounded targets for the payout.', 'Bounty claimed.', 'Six feet, all landed.', 'razor', 'kin', 'wing ears slit 1.0 back', 'ribbon cross cross shards'],
  quark: ['charged', 0.35, 'Spin Up', 'Collider ring CERN-X', 'Your Super starts half-charged: open with it.', 'Annihilated.', 'Obviously.', 'ion', 'ice', 'ring dish round 0.94 core', 'helix glyph spark sigil'],
  marlin: ['close', 0.15, 'Deep Pressure', 'Ocean-moon Abyssal', 'Get in close: point-blank blasts hit hardest.', 'Sunk.', 'Swimming in it.', 'nimbus', 'shock', 'wing fin wide 1.04 belt', 'ribbon shard petal pillar'],
  vesper: ['far', 0.15, 'Twilight Lance', 'Dusk-world Vesperine', 'Fire from the edge of sight: far shots hit harder.', 'Nightfall.', 'Goodnight.', 'kestrel', 'void', 'star plume slit 0.96 crown', 'comet star ring rings'],
  tango: ['moving', 0.1, 'Rocket Step', 'Showboat circuit Rio-3', 'Dance while you shoot: bounces hit harder on the move.', 'And dip!', 'Take a bow.', 'vega', 'fire', 'chev ears wide 1.04 knees', 'ribbon star petal rings'],
  nimbus: ['mend', 0.5, 'Cheer Squad', 'Weather station Cumulus', 'Stay near allies and keep the spread raining.', 'Rained out!', 'Sunny skies!', 'marlin', 'shock', 'dots dish round 0.94 crown', 'sparkle ring ring sigil'],
  krag: ['spite', 900, 'Grudge', 'Wandering asteroid Krag', 'Even when he falls, he takes someone with him.', 'Grudge settled.', 'Still mad.', 'atlas', 'kin', 'stripe spikes slit 1.08 belt', 'smoke shard ring pillar'],
  fizz: ['storm', 0.3, 'Volatile Mix', 'Chem-lab Bubblegum IV', 'Coat areas in poison and let a teammate ignite them.', 'Experiment complete!', 'Science!', 'nebula', 'fire', 'dots dish wide 0.96 back', 'smoke ring cross shards'],
  ion: ['charged', 0.35, 'Static Build', 'Storm-cloud Ionos', 'Start with Super half-built and spend it early.', 'Discharged.', 'Positively charged.', 'quark', 'ice', 'bolt crest round 0.98 crown', 'helix cross cross sigil'],
  prisma: ['evade', 0.12, 'Mirror Image', 'Kaleidoscope reef', 'Slip in and out: reflections dodge hits for you.', 'Shattered reflection.', 'Every angle covered.', 'flux', 'void', 'star spikes wide 0.96 core', 'sparkle shard spark shards'],
  bramble: ['leech', 0.08, 'Photosynthesis', 'Garden moon Verdance', 'Keep the waves rolling: every hit regrows you.', 'Pruned.', 'Bloom where you\'re planted.', 'helix', 'light', 'wing plume round 1.0 back', 'sparkle ring ring sigil'],
  havoc: ['open', 0.25, 'Meltdown', 'Reactor ring of Pyra', 'Torch fresh targets for the bonus, then back off.', 'Overheated!', 'Do not touch. Still hot.', 'cinder', 'kin', 'bolt horn slit 1.04 core', 'smoke burst petal nova'],
  lumen: ['sharp', 0.1, 'Beacon', 'Outer-rim lighthouse', 'Wait for the clean shot: crits land often.', 'Lights out.', 'Guiding you home.', 'sol', 'void', 'star crest round 0.98 crown', 'comet star ring pillar'],
  warden: ['bulwark', 0.15, 'Lockdown', 'Prison station Stillwater', 'Hold a doorway: standing still makes you nearly unbreakable.', 'Locked up.', 'Nobody gets past.', 'titan', 'kin', 'cross gear bar 1.08 belt', 'sparkle star ring pillar'],
  glimmer: ['evade', 0.12, 'Tag, You\'re It', 'Comet trail Perihelion', 'Dance around seekers: you slip a hit now and then.', 'Tag!', 'Centuries undefeated.', 'moth', 'toxic', 'star plume round 0.96 crown', 'comet star ring sigil'],
  zero: ['hunter', 0.15, 'Absolute Zero', 'Unlisted', 'Strike the wounded: cold cuts deeper below half health.', '...', '...', 'comet', 'kin', 'chev fin slit 0.96 knees', 'ribbon shard cross shards'],
  orrery: ['far', 0.15, 'Clockwork Arc', 'Planetarium Antikythera', 'Lob from far away, timed to where they will stand.', 'Right on schedule.', 'As predicted.', 'quasar', 'light', 'ring gear round 0.94 crown', 'glyph glyph ring sigil'],
  tesser: ['evade', 0.12, 'Phase Shift', 'Somewhere in the 4th dimension', 'Bank shots off walls; you phase out of a hit now and then.', 'Folded.', 'In every timeline.', 'chrono', 'light', 'star dish round 0.96 crown', 'glyph glyph spark sigil'],
  corsair: ['reload', 0.2, 'Plunder', 'Void-pirate fleet Black Comet', 'Hook a target, take it down, reload, repeat.', 'Plundered!', 'Yo ho, victory.', 'razor', 'void', 'chev horn slit 1.02 back', 'ribbon cross cross shards'],
};
function kitOf(d) {
  if (!d) return null; if (d._kit) return d._kit; const r = KIT[d.id] || KIT.nova, el = elemOf(d), SX = { void: 'ice', light: 'fire', toxic: 'fire', kin: 'shock' }, E = (typeof EL !== 'undefined' && EL[el]) || { n: 'Kinetic', A: 'Iron', N: 'Impact', T: 'Juggernaut', c: '#e8ecff' };
  const [ds, dp, de, dh, dg] = r[9].split(' '), [ft, fi, fm, ff] = r[10].split(' ');
  return (d._kit = { q: r[0], qv: r[1], qn: r[2], qd: QK[r[0]](r[1]), home: r[3], tip: r[4], kl: r[5], wl: r[6], rival: BY_ID[r[7]] ? r[7] : ((BRAWLERS.find(b => b.role === d.role && b.id !== d.id) || BRAWLERS[0]).id), sx: SX[r[8]] || r[8], el,
    titles: [`${E.n} Initiate`, `${E.A} ${d.name[0] + d.name.slice(1).toLowerCase()}`, `${d.name[0] + d.name.slice(1).toLowerCase()}, ${E.T}`],
    ds: { decal: ds, prop: dp, eyes: de, hs: +dh || 1, glow: dg }, fx: { trail: ft, impact: fi, muzzle: fm, flourish: ff } });
}
// the quirk's secondary colour: element colour leaning toward this skin's accent
function kitCol(e) { const k = kitOf(e.def), E = (typeof EL !== 'undefined' && EL[k.el]) || { c: '#ffffff' }; return mixHex(E.c, palOf(e.def, e.skin).c2, 0.35); }

// ---- gameplay hooks (called from hurt / kill / spawn) ----
function kitOut(src, t, d) { // damage dealt multiplier
  const K = kitOf(src.def); if (!K) return d; const v = K.qv;
  switch (K.q) {
    case 'last': if (src.hp < src.maxHp * 0.35) d *= 1 + v; break;
    case 'open': if (t.hp >= t.maxHp * 0.99) d *= 1 + v; break;
    case 'close': if (Math.hypot(t.x - src.x, t.y - src.y) < 3.5 * T) d *= 1 + v; break;
    case 'far': if (Math.hypot(t.x - src.x, t.y - src.y) > 6 * T) d *= 1 + v; break;
    case 'hunter': if (t.hp < t.maxHp * 0.5) d *= 1 + v; break;
    case 'moving': if (Math.hypot(src.vx || 0, src.vy || 0) > 40) d *= 1 + v; break;
  }
  if (t.def && t.def.id === K.rival) d *= 1.06;
  return d;
}
function kitSharp(src) { const K = kitOf(src.def); return K && K.q === 'sharp' ? K.qv : 0; }
function kitIn(t, d) { // damage taken multiplier (returns -1 for a dodge)
  const K = kitOf(t.def); if (!K) return d; const v = K.qv;
  switch (K.q) {
    case 'bulwark': if (Math.hypot(t.vx || 0, t.vy || 0) < 20) d *= 1 - v; break;
    case 'guard': if (t.sup >= 1) d *= 1 - v; break;
    case 'evade': if (Math.random() < v) return -1; break;
  }
  return d;
}
function kitDealt(src, d) { const K = kitOf(src.def); if (K && K.q === 'leech' && d > 0 && src.alive) heal(src, d * K.qv); }
function kitKill(killer, t) {
  if (killer && killer.type === 'b' && killer !== t && killer.auth) { const K = kitOf(killer.def);
    if (K.q === 'rush') { killer.rushT = G.t + 3; killer.rushV = K.qv; }
    if (K.q === 'reload') { killer.ammo = killer.maxAmmo; killer.sup = Math.min(1, killer.sup + K.qv); }
    if (killer.local || !G.net) kitSay(killer, K.kl);
  }
  if (t && t.type === 'b' && t.auth) { const K = kitOf(t.def); if (K.q === 'spite') { const c = kitCol(t); if (!G.net || netCtl(t) === 'me') aoe(t.x, t.y, 130, K.qv, t, t.team, c, {}); ring(t.x, t.y, c, 140, 0.4, 8); flash(t.x, t.y - 20, c, 120, 0.2); } }
}
function kitSpawn(e) { // a fresh life
  const K = kitOf(e.def); if (!K) return;
  if (K.q === 'charged') e.sup = Math.max(e.sup || 0, K.qv);
  if (K.q === 'shield') { e.st.bubble = K.qv; e.st.bubbleT = 6; }
  if (K.q === 'mend' && !e.mendOn) { e.mendOn = 1; e.regK = (e.regK || 1) * (1 + K.qv); }
  kitEntrance(e);
}
function kitSpd(e) { return e.rushT > G.t ? 1 + (e.rushV || 0) : 1; }
// a short line over the pilot's head (takedowns, victory)
function kitSay(e, txt) { if (!txt || !e) return; addP({ k: 'text', x: e.x, y: e.y - 40, vx: 0, vy: -40, drag: 1.5, life: 1.5, txt, c: palOf(e.def, e.skin).c2, s: 18, rx: '#ffffff' }); }

// ---- attack visuals ----
function kitMuzzle(e, x, y, a) {
  const K = kitOf(e.def); if (!K) return; const c = kitCol(e);
  switch (K.fx.muzzle) {
    case 'petal': for (let i = 0; i < 5; i++) { const q = a + (i - 2) * 0.32; addP({ k: 'spark', x, y, vx: Math.cos(q) * 260, vy: Math.sin(q) * 260, life: 0.12, c: i % 2 ? c : '#ffffff', s: 3, drag: 6 }); } break;
    case 'ring': ring(x, y, c, 24, 0.14, 2); break;
    case 'cross': for (const s of [-1, 1]) { const q = a + s * Math.PI / 2; addP({ k: 'spark', x, y, vx: Math.cos(q) * 220, vy: Math.sin(q) * 220, life: 0.1, c, s: 2.6, drag: 8 }); } addP({ k: 'spark', x, y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, life: 0.1, c: '#ffffff', s: 2.6, drag: 6 }); break;
    default: for (let i = 0; i < 3; i++) { const q = a + rnd(-0.6, 0.6); addP({ k: 'spark', x, y, vx: Math.cos(q) * 300, vy: Math.sin(q) * 300, life: 0.1, c, s: 2, drag: 5 }); }
  }
}
function kitTrail(p, x, y) {
  const o = p.owner; if (!o || !o.def || o.type !== 'b') return; const K = kitOf(o.def), k60 = Math.min(3, ((typeof R3 !== 'undefined' && R3.fdt) || 1 / 60) * 60), r = Math.random() / k60; if (r > 0.5) return;
  const c = p.kc || (p.kc = kitCol(o)), t = p.t || 0;
  switch (K.fx.trail) {
    case 'helix': for (const s of [-1, 1]) { const q = Math.atan2(p.vy || 0, p.vx || 1) + Math.PI / 2, w = Math.sin(t * 28) * 9 * s; addP({ k: 'dot', x: x + Math.cos(q) * w, y: y + Math.sin(q) * w, vx: 0, vy: 0, life: 0.22, c: s > 0 ? c : '#ffffff', s: 3.4 }); } break;
    case 'sparkle': if (r < 0.3) addP({ k: 'hstar', x: x + rnd(-6, 6), y: y + rnd(-6, 6), vx: 0, vy: 0, life: 0.3, c: r < 0.1 ? '#ffffff' : c, s: rnd(4, 7), rot: rnd(0, 6) }); break;
    case 'ribbon': addP({ k: 'dot', x, y, vx: 0, vy: 0, life: 0.16, c, s: 5 }); break;
    case 'comet': if (r < 0.35) addP({ k: 'spark', x, y, vx: -(p.vx || 0) * 0.3 + rnd(-40, 40), vy: -(p.vy || 0) * 0.3 + rnd(-40, 40), life: 0.24, c: r < 0.12 ? '#ffffff' : c, s: 2.6 }); break;
    case 'smoke': if (r < 0.18) addP({ k: 'smoke', x, y, vx: rnd(-14, 14), vy: rnd(-30, -10), life: 0.5, c: mixHex(c, '#2a1a44', 0.6), s: rnd(6, 10) }); break;
    case 'glyph': if (r < 0.14) ring(x, y, c, 12, 0.22, 1.5); break;
  }
}
function kitImpact(p, t) {
  const o = p.owner; if (!o || !o.def || o.type !== 'b') return; const K = kitOf(o.def), c = p.kc || kitCol(o), x = p.x, y = p.y;
  switch (K.fx.impact) {
    case 'star': addP({ k: 'hstar', x, y: y - 10, vx: 0, vy: 0, life: 0.22, c, s: 16, rot: rnd(0, 6) }); break;
    case 'ring': ring(x, y, c, 34, 0.2, 2.5); break;
    case 'burst': for (let i = 0; i < 4; i++) { const q = rnd(0, TAU); addP({ k: 'spark', x, y, vx: Math.cos(q) * 300, vy: Math.sin(q) * 300, life: 0.16, c, s: 2.6, drag: 3 }); } break;
    case 'shard': for (let i = 0; i < 3; i++) { const q = rnd(0, TAU); addP({ k: 'shard', x, y, vx: Math.cos(q) * 220, vy: Math.sin(q) * 220 - 60, life: 0.3, c, s: 7, drag: 5 }); } break;
    case 'glyph': ring(x, y, c, 22, 0.28, 2); ring(x, y, '#ffffff', 12, 0.2, 1.5); break;
    case 'cross': for (const q of [0.785, 2.356]) for (const s of [-1, 1]) addP({ k: 'spark', x, y, vx: Math.cos(q) * 340 * s, vy: Math.sin(q) * 340 * s, life: 0.12, c: '#ffffff', s: 2.4, drag: 6 }); break;
  }
}
function kitFlourish(e, x, y) { // takedowns and crits
  const K = kitOf(e.def); if (!K) return; const c = kitCol(e);
  switch (K.fx.flourish) {
    case 'nova': ring(x, y, c, 130, 0.4, 6); ring(x, y, '#ffffff', 80, 0.3, 4); break;
    case 'pillar': addP({ k: 'pillar', x, y, life: 0.5, c, r: 30 }); break;
    case 'rings': for (let i = 0; i < 3; i++) ring(x, y, i % 2 ? '#ffffff' : c, 50 + i * 40, 0.3 + i * 0.08, 4 - i); break;
    case 'shards': for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; addP({ k: 'shard', x, y: y - 20, vx: Math.cos(q) * 280, vy: Math.sin(q) * 280 - 60, life: 0.45, c: i % 2 ? c : '#ffffff', s: 11, drag: 3 }); } break;
    case 'sigil': ring(x, y, c, 90, 0.6, 3); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; addP({ k: 'hstar', x: x + Math.cos(q) * 70, y: y + Math.sin(q) * 70, vx: 0, vy: -30, life: 0.5, c, s: 9, rot: q }); } break;
  }
}
// personal entrance on every spawn: the flourish in the pilot's colours plus a rising column of its element
function kitEntrance(e) { if (!G.on || !e.def) return; kitFlourish(e, e.x, e.y); const c = kitCol(e); for (let i = 0; i < 6; i++) addP({ k: 'dot', x: e.x + rnd(-18, 18), y: e.y + rnd(-6, 6), vx: 0, vy: rnd(-200, -120), life: rnd(0.4, 0.7), c: i % 2 ? c : '#ffffff', s: rnd(4, 7) }); }
// element trace: faint motes of the pilot's element left behind while moving
function kitTrace(e, dt) {
  if (!e.alive || (e.st && e.st.cloak > 0) || Math.hypot(e.vx || 0, e.vy || 0) < 60 || Math.random() > dt * 7) return;
  const K = kitOf(e.def), E = (typeof EL !== 'undefined' && EL[K.el]) || { c: '#ffffff', c2: '#ffffff' };
  addP({ k: 'dot', x: e.x + rnd(-8, 8), y: e.y + rnd(-4, 4), vx: rnd(-10, 10), vy: rnd(-40, -16), life: rnd(0.4, 0.7), c: Math.random() < 0.5 ? E.c : E.c2, s: rnd(3, 5) });
}
