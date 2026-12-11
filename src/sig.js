// ---------- signatures: every pilot's own attack + super ----------
// a/ad attack name+blurb, m projectile/motion mods, h on-hit effects, v projectile look,
// s/sd super name+blurb, x super twist. Everything here is a pure function of the def and the
// shot seed, so remote clients replay identical shots.
// v.sh atlas cell: 1 disc 2 sparkle 3 ring 5 square 7 star 9 burst 11 diamond 12 hex 13 crescent 14 arrow 15 plus
const SIG = {
  nova: { a: 'Photon Fan', ad: 'Pellets bend inward and converge at range.', m: { conv: 1.1 }, v: { sh: 7, sp: 9 }, s: 'Photon Storm', sd: 'A wall of photon bolts that shatter into shards.', x: { split: 1 } },
  bolt9: { a: 'Courier Burst', ad: 'Every third burst is an express round: bigger, faster, harder.', m: { third: 1 }, v: { sh: 14 }, s: 'Express Delivery', sd: 'Rockets forward leaving a shocking slipstream.', x: { shock: 0.5 } },
  orbit: { a: 'Rock Breaker', ad: 'A haymaker that blasts enemies far back.', m: { kb: 380 }, h: {}, v: {}, s: 'Meteor Fist', sd: 'Crashes down from orbit with huge knockback.', x: { kb: 620, big: 1.25 } },
  luma: { a: 'Moon Lance', ad: 'The lance swells as it flies.', m: { grow: 20 }, v: { sh: 13, s: 1.2 }, s: 'Moonwell', sd: 'Healing pool that also slows enemies inside.', x: { slowE: 1 } },
  rivet: { a: 'Skip Mortar', ad: 'The shell bounces once for a second blast.', m: { hop: 1 }, v: { sh: 15, sp: 6 }, s: 'Mortar Nest', sd: 'A pylon that lobs explosive shells.', x: { lob: 1 } },
  kestrel: { a: 'Talon Shot', ad: 'Deals up to 45% more damage at long range.', m: { far: 0.45 }, v: { sh: 14, s: 1.2 }, s: 'Rail Lance', sd: 'Piercing rail beam that marks everything it hits.', x: { mark: 1 } },
  magna: { a: 'Magma Spit', ad: 'Molten gobs slow and drag enemies closer.', h: { slow: 0.3, pull: 50 }, v: {}, s: 'Magnet Core', sd: 'A long-lasting gravity well.', x: { long: 1 } },
  zeph: { a: 'Wind Glaive', ad: 'The glaive swoops out in a curving arc.', m: { curve: 1.6 }, v: { sh: 13 }, s: 'Phase Step', sd: 'Blinks away and detonates both ends.', x: { after: 1 } },
  cinder: { a: 'Ember Breath', ad: 'Flames set enemies burning.', h: { burn: 2 }, v: {}, s: 'Ember Nova', sd: 'Fiery blast that burns for a long time.', x: { burn: 4 } },
  quasar: { a: 'Cluster Pods', ad: 'Three pods that slow on impact.', h: { slow: 0.3 }, v: { sh: 12, sp: 4 }, s: 'Quasar Rocket', sd: 'A rocket that bursts into shrapnel.', x: { cluster: 1 } },
  vega: { a: 'Wasp Sting', ad: 'Each bounce speeds the shot up and adds damage.', m: { bup: 1 }, v: { sh: 11, sp: 0 }, s: 'Wasp Swarm', sd: 'Seeking drones whose stings slow.', x: { slow: 1 } },
  titan: { a: 'Slug Shot', ad: 'Heavy pellets that shove enemies back.', m: { kb: 90 }, v: { sh: 5, sp: 5 }, s: 'Bulwark', sd: 'A huge shield and a crushing shockwave.', x: { big: 1 } },
  echo: { a: 'Sonic Ring', ad: 'A sound ring that widens as it travels.', m: { grow: 26 }, h: {}, v: {}, s: 'Mirror Burst', sd: 'Splits off a decoy with a slowing sound pulse.', x: { pulse: 1 } },
  halcyon: { a: 'Halo Arc', ad: 'Arcs heal Halcyon for part of the damage.', h: { leech: 0.25 }, v: { sh: 3, sp: 0 }, s: 'Rally Song', sd: 'Buffs and heals nearby allies.', x: { heal: 1 } },
  pulsar: { a: 'Pulse Burst', ad: 'Bullets jolt targets with a tiny stun.', h: { shock: 0.12 }, v: { sh: 9, sp: 10 }, s: 'Shock Ring', sd: 'A stunning ring all around Pulsar.', x: { ring: 1 } },
  razor: { a: 'Rend', ad: 'Slashes leave enemies bleeding.', h: { burn: 2 }, v: {}, s: 'Bloodrush', sd: 'A brutal dash that leaves deep wounds.', x: { burn: 3 } },
  nyx: { a: 'Shadow Seeker', ad: 'Seekers mark targets to take 15% more damage.', h: { mark: 1 }, v: { sh: 13, sp: 0 }, s: 'Night Veil', sd: 'Turns invisible and races ahead.', x: { haste: 1 } },
  atlas: { a: 'Atlas Push', ad: 'The wave shoves everything back.', m: { kb: 260 }, v: {}, s: 'Atlas Rampart', sd: 'A long, sturdy wall.', x: { long: 1 } },
  flux: { a: 'Ice Splitter', ad: 'Shards chill and slow on hit.', h: { slow: 0.35 }, v: { sh: 11, sp: 8 }, s: 'Flash Freeze', sd: 'Freezing field that stuns on impact.', x: { stun: 1 } },
  glitch: { a: 'Glitch Bounce', ad: 'Shots zig-zag unpredictably.', m: { zig: 26, wf: 16 }, v: { sh: 5, sp: 0 }, s: 'Double Nova', sd: 'Two glitchy blasts in a row.', x: { twice: 1 } },
  sol: { a: 'Sunball', ad: 'Leaves a patch of burning ground.', m: { patch: 70 }, v: { sh: 9, sp: 3 }, s: 'Solar Flare', sd: 'Orbital strike that scorches the ground.', x: { patch: 1 } },
  zenith: { a: 'Zenith Ray', ad: 'Deals 40% more to weakened enemies.', h: { exec: 0.4 }, v: {}, s: 'Zenith Line', sd: 'Two devastating rail beams in a row.', x: { twice: 1 } },
  voida: { a: 'Void Spiral', ad: 'Seekers spiral in and slow.', m: { wob: 18, wf: 12 }, h: { slow: 0.2 }, v: { sh: 1, s: 1.1 }, s: 'Void Bloom', sd: 'A black hole that bursts into seekers.', x: { shards: 1 } },
  aegis: { a: 'Ward Scatter', ad: 'Hits grant Aegis a brief damage shield.', h: { shieldMe: 0.8 }, v: { sh: 12, sp: 0 }, s: 'Aegis Dome', sd: 'A huge bubble for the whole team.', x: { big: 1 } },
  chrono: { a: 'Tick-Tock', ad: 'Each burst echoes a moment later.', m: { echo: 0.45 }, v: { sh: 3, sp: 0 }, s: 'Time Skip', sd: 'Rewinds and fully reloads.', x: { reload: 1 } },
  sprocket: { a: 'Gear Lob', ad: 'Explosions mark targets.', h: { mark: 1 }, v: { sh: 7, sp: 12 }, s: 'Cog Sentry', sd: 'A pylon that fires ricochet rounds.', x: { bounce: 1 } },
  pixel: { a: 'Pixel Spray', ad: 'Square bits that zig-zag.', m: { zig: 14, wf: 22 }, v: { sh: 5, sp: 0, s: 0.9 }, s: 'Glitch Rain', sd: 'Three quick waves of zig-zag pixels.', x: { waves: 1 } },
  moth: { a: 'Dust Wing', ad: 'Wing dust slows and reveals targets.', h: { slow: 0.25, reveal: 1 }, v: {}, s: 'Dust Veil', sd: 'Heals allies and stings enemies.', x: { hurtE: 1 } },
  gravel: { a: 'Quake Slam', ad: 'Slams that slow enemies.', h: { slow: 0.35 }, v: {}, s: 'Rockfall', sd: 'Lands and raises a ring of rocks.', x: { rocks: 1 } },
  iona: { a: 'Ion Lance', ad: 'Speeds up as it flies and marks targets.', m: { accel: 1.4 }, h: { mark: 1 }, v: { sh: 14, s: 1.2 }, s: 'Seeker Missile', sd: 'A missile that hunts targets.', x: { home: 1 } },
  drift: { a: 'Shiv Spray', ad: 'Up to 50% more damage up close.', m: { close: 0.5 }, v: { sh: 14, s: 0.8 }, s: 'Drift Spin', sd: 'Dashes twice in quick succession.', x: { twice: 1 } },
  oberon: { a: 'Royal Flame', ad: 'Flames drain health back to Oberon.', h: { leech: 0.2 }, v: {}, s: 'Oberon Quake', sd: 'A massive blast that stuns.', x: { stun: 1 } },
  spectra: { a: 'Spectrum', ad: 'The beam fans into three rays.', m: { prism: 1 }, v: {}, s: 'Prism Drones', sd: 'Drones that pierce through enemies.', x: { pierce: 1 } },
  tempest: { a: 'Storm Arc', ad: 'Arcs shock targets with a short stun.', h: { shock: 0.2 }, v: { sh: 2, sp: 0 }, s: 'Tempest', sd: 'A giant, long-lasting thunderstorm.', x: { big: 1 } },
  helix: { a: 'Helix Splitter', ad: 'Twists in a helix and heals Helix on hit.', m: { wob: 14, wf: 18 }, h: { leech: 0.2 }, v: { sh: 15, sp: 6 }, s: 'Gene Splice', sd: 'Healing zone that speeds allies up.', x: { haste: 1 } },
  rook: { a: 'Castle Mine', ad: 'Mines jolt with a short stun.', h: { shock: 0.5 }, v: {}, s: 'Fortress', sd: 'Raises a double wall.', x: { double: 1 } },
  comet: { a: 'Comet Tail', ad: 'Accelerating shots that set targets alight.', m: { accel: 1.2 }, h: { burn: 2 }, v: { sh: 7, sp: 14 }, s: 'Comet Dive', sd: 'A leap that leaves burning ground.', x: { patch: 1 } },
  nebula: { a: 'Gas Cloud', ad: 'Leaves a slowing gas cloud.', m: { cloud: 90 }, v: { sh: 1, s: 1.2 }, s: 'Nebula Storm', sd: 'A storm that also slows.', x: { slow: 1 } },
  astra: { a: 'Star Bounce', ad: 'Each bounce sprays two star shards.', m: { bsplit: 1 }, v: { sh: 7, sp: 10 }, s: 'Star Fall', sd: 'Three orbital strikes in a line.', x: { tri: 1 } },
  omega: { a: 'Omega Wave', ad: 'A wave that drags enemies toward Omega.', h: { pull: 120 }, v: {}, s: 'Omega Point', sd: 'A black hole that stuns on collapse.', x: { stun: 1 } },
  kip: { a: 'Kip Pops', ad: 'Bullets pop in small blasts.', m: { pop: 46 }, v: { sh: 1, s: 1.1 }, s: 'Twin Pylons', sd: 'Deploys two pylons at once.', x: { twin: 1 } },
  brick: { a: 'Brick Bash', ad: 'Every third swing stuns.', m: { third: 1 }, v: {}, s: 'Brick Wall', sd: 'Shields up and raises a wall.', x: { walls: 1 } },
  pip: { a: 'Peep Seeker', ad: 'Seeker hits give Pip a burst of speed.', h: { haste: 0.8 }, v: { sh: 15, sp: 8 }, s: 'Pit Stop', sd: 'Instant heal plus a healing zone.', x: { burst: 1 } },
  lynx: { a: 'Pounce Claw', ad: 'Claws heal Lynx for part of the damage.', h: { leech: 0.25 }, v: {}, s: 'Pounce', sd: 'A dash that ends in a wide slash.', x: { slash: 1 } },
  quark: { a: 'Quark Spin', ad: 'Arcs corkscrew and slow.', m: { wob: 20, wf: 20 }, h: { slow: 0.25 }, v: { sh: 9, sp: 12 }, s: 'Quantum Ice', sd: 'A huge freeze zone crackling with arcs.', x: { zap: 1 } },
  marlin: { a: 'Tide Spray', ad: 'Watery pellets that slow.', h: { slow: 0.25 }, v: { sh: 1, s: 0.9 }, s: 'Tidal Dive', sd: 'Dives in and slows everything around.', x: { slow: 1 } },
  vesper: { a: 'Dusk Needle', ad: 'Grows deadlier with distance; finishes off weak foes.', m: { far: 0.3 }, h: { exec: 0.25 }, v: { sh: 14, s: 1.1 }, s: 'Vanish', sd: 'Turns invisible; the next shot hits massively.', x: { snipe: 1 } },
  tango: { a: 'Tango Bank', ad: 'Shots curve in an elegant arc.', m: { curve: 1.2 }, v: { sh: 12, sp: 7 }, s: 'Bounce Party', sd: 'A barrage of ricocheting bolts.', x: { bounce: 1 } },
  nimbus: { a: 'Rain Burst', ad: 'Drifting drops that refill ammo on hit.', m: { wob: 10, wf: 9 }, h: { ammo: 0.12 }, v: { sh: 1, s: 0.9 }, s: 'Tailwind', sd: 'Buffs and speeds up nearby allies.', x: { haste: 1 } },
  krag: { a: 'Krag Quake', ad: 'Ground waves that slow.', h: { slow: 0.3 }, v: {}, s: 'Spike Wall', sd: 'A wall that erupts and damages enemies.', x: { spike: 1 } },
  fizz: { a: 'Fizz Bomb', ad: 'Bursts into three mini blasts.', m: { cluster: 1 }, v: { sh: 2, sp: 6 }, s: 'Fizz Drones', sd: 'Drones that explode on contact.', x: { boom: 1 } },
  ion: { a: 'Ion Beam', ad: 'The beam slows and briefly jolts.', h: { slow: 0.25, shock: 0.15 }, v: {}, s: 'Ion Snare', sd: 'A long beam that locks enemies in place.', x: { line: 1 } },
  prisma: { a: 'Prism Split', ad: 'Splits into five prism shards.', m: { sub: 5 }, v: { sh: 11, sp: 6 }, s: 'Refraction', sd: 'Blinks and fires a ring of shards.', x: { shards: 1 } },
  bramble: { a: 'Thorn Wave', ad: 'Thorns poison and slow.', m: { wob: 10, wf: 10 }, h: { burn: 2, slow: 0.15 }, v: {}, s: 'Thorn Bubble', sd: 'Shields and heals the team.', x: { heal: 1 } },
  havoc: { a: 'Havoc Spray', ad: 'Flames leave fire on the ground.', m: { patch: 44 }, v: {}, s: 'Havoc Ring', sd: 'A blast that leaves a ring of fire.', x: { patch: 1 } },
  lumen: { a: 'Light Needle', ad: 'Pierces through every target.', m: { pierce: 1 }, v: { sh: 2, sp: 0, s: 1.1 }, s: 'Prism Ray', sd: 'Three rays fanned out.', x: { fan: 1 } },
  warden: { a: 'Guard Sweep', ad: 'Hits grant Warden a short damage shield.', h: { shieldMe: 1 }, v: {}, s: 'Warden Ward', sd: 'Shields the team and pushes enemies away.', x: { push: 1 } },
  glimmer: { a: 'Glimmer Motes', ad: 'Twinkling motes that echo a moment later.', m: { wob: 12, wf: 14, echo: 0.35 }, v: { sh: 2, sp: 0 }, s: 'Glimmer Loop', sd: 'Rewinds and gains a shield bubble.', x: { bubble: 1 } },
  zero: { a: 'Frost Cut', ad: 'Freezing slashes that finish off weak foes.', h: { slow: 0.3, exec: 0.35 }, v: {}, s: 'Absolute Zero', sd: 'Vanishes in a burst of freezing frost.', x: { frost: 1 } },
  orrery: { a: 'Planet Drop', ad: 'Planets pull enemies to the impact.', h: { pull: -140 }, v: { sh: 3, sp: 0, s: 1.2 }, s: 'Grand Orrery', sd: 'Five strikes in a planetary ring.', x: { ring: 1 } },
};
const NOSIG = { m: {}, h: null, v: {}, x: {} };
// elements: every pilot's shots carry a flavour you can read at a glance (fire, ice, lightning, void, light, toxic, kinetic)
const ELEM_ID = { cinder: 'fire', sol: 'fire', comet: 'fire', havoc: 'fire', magna: 'fire', oberon: 'fire', corsair: 'fire', rivet: 'fire', razor: 'fire',
  flux: 'ice', zero: 'ice', marlin: 'ice', nimbus: 'ice', iona: 'ice',
  pulsar: 'shock', tempest: 'shock', ion: 'shock', bolt9: 'shock', quark: 'shock', sprocket: 'shock', pixel: 'shock',
  voida: 'void', omega: 'void', nyx: 'void', orrery: 'void', quasar: 'void', tesser: 'void', echo: 'void', zeph: 'void',
  luma: 'light', halcyon: 'light', lumen: 'light', aegis: 'light', glimmer: 'light', astra: 'light', prisma: 'light', spectra: 'light', zenith: 'light', chrono: 'light', warden: 'light', nova: 'light', vesper: 'light', pip: 'light',
  bramble: 'toxic', helix: 'toxic', moth: 'toxic', nebula: 'toxic', fizz: 'toxic', glitch: 'toxic', kip: 'toxic' };
const ELEM = { fire: { c: '#ffb43a', c2: '#ff4d1a' }, ice: { c: '#d8f8ff', c2: '#5ad0ff' }, shock: { c: '#fffbe0', c2: '#9ad8ff' }, void: { c: '#e0a8ff', c2: '#7a2aff' }, light: { c: '#fff6c8', c2: '#ffd23a' }, toxic: { c: '#c6ff6a', c2: '#3dd16a' }, kin: { c: '#ffffff', c2: '#ffe08a' } };
function elemOf(def) { if (!def) return 'kin'; if (def._el) return def._el; const h = (SIG[def.id] || NOSIG).h || {}; return (def._el = ELEM_ID[def.id] || (h.burn ? 'fire' : h.shock ? 'shock' : h.pull ? 'void' : h.slow ? 'ice' : h.leech || h.shieldMe ? 'light' : 'kin')); }
function sigOf(def) { return (def && SIG[def.id]) || NOSIG; }
function atkName(def) { const s = SIG[def.id]; return s ? s.a : def.atk.name; }
function supName(def) { const s = SIG[def.id]; return s ? s.s : SUP_NAME[def.sup.k]; }

// on-hit effects; statuses apply everywhere, owner-side gains only where the owner is simulated
function sigHit(t, d, src, fx) {
  if (t.type === 'b') {
    if (fx.burn) { t.st.burn = Math.max(t.st.burn || 0, fx.burn); t.st.burnBy = src; }
    if (fx.slow) { const on = t.st.slow > 0; t.st.slowV = Math.max(on ? t.st.slowV || 0 : 0, fx.slow); t.st.slow = Math.max(t.st.slow || 0, fx.slowT || 1.2); }
    if (fx.mark) { if (!(t.st.mark > 0)) ring(t.x, t.y - 30, '#ff3d6e', 40, 0.35, 4); t.st.mark = 3; }
    if (fx.shock) { t.st.stun = Math.max(t.st.stun || 0, fx.shock); if (Math.random() < 0.5) addP({ k: 'zap', x: t.x - 20, y: t.y - 60, x2: t.x + 20, y2: t.y - 20, life: 0.15, c: '#fffbe0' }); }
    if (fx.reveal) t.revealT = Math.max(t.revealT || 0, 3);
    if (fx.pull && t.auth) { const dx = src.x - t.x, dy = src.y - t.y, l = Math.hypot(dx, dy) || 1; if (l > 50) { t.kbx = (t.kbx || 0) + dx / l * Math.abs(fx.pull) * 2.4; t.kby = (t.kby || 0) + dy / l * Math.abs(fx.pull) * 2.4; } }
  }
  if (src && src.type === 'b' && src.auth && src.alive && d > 0) {
    if (fx.leech) heal(src, d * fx.leech);
    if (fx.haste) src.st.haste = Math.max(src.st.haste || 0, fx.haste);
    if (fx.shieldMe && !(src.st.shield > 0.9)) { src.st.shield = fx.shieldMe; src.st.shieldV = 0.3; }
    if (fx.ammo && src.ammo < src.maxAmmo) src.ammo = Math.min(src.maxAmmo, src.ammo + fx.ammo);
  }
}
// lateral offset for wobble / zig-zag paths
function sigLat(g, t, ph) {
  if (g.wob) return Math.sin(t * g.wf + ph) * g.wob;
  if (g.zig) { const u = (t * g.wf / Math.PI + ph) % 2; return (u < 1 ? u * 2 - 1 : 3 - u * 2) * g.zig; }
  return 0;
}
// per-frame motion for straight projectiles; returns lateral displacement this frame
function sigMove(p, dt) {
  const g = p.sg;
  if (g.curve && !p.ret) { const a = Math.atan2(p.vy, p.vx) + p.cv * dt, s = Math.hypot(p.vx, p.vy); p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s; }
  if (g.accel) { const s0 = Math.hypot(p.vx, p.vy) || 1, s1 = p.v0 * (1 + g.accel * p.t); p.vx *= s1 / s0; p.vy *= s1 / s0; }
  if (g.grow) p.r = Math.min(p.r0 * 3, p.r + g.grow * dt);
  if (g.wob || g.zig) { const l = sigLat(g, p.t, p.ph) - sigLat(g, p.t - dt, p.ph), s = Math.hypot(p.vx, p.vy) || 1; return [-p.vy / s * l, p.vx / s * l]; }
  return null;
}
// what a shot leaves behind where it lands or expires
function sigLand(p, x, y) {
  const g = p.sg; if (!g || p.sub) return;
  if (g.patch) { const o = G.areas.find(q => q.k === 'patch' && q.owner === p.owner && dist2(q.x, q.y, x, y) < (g.patch * 0.9) ** 2); if (o) o.t = Math.min(o.t, 0.4); else G.areas.push({ k: 'patch', x, y, r: g.patch, life: 2.4, t: 0, team: p.team, owner: p.owner, v: 220 * (p.owner.dmgMul || 1), col: '#ff7a2a' }); }
  if (g.cloud) G.areas.push({ k: 'cloud', x, y, r: g.cloud, life: 3, t: 0, team: p.team, owner: p.owner, v: 0, col: p.col });
  if (g.pop) { flash(x, y, p.col, g.pop, 0.15); ring(x, y, p.col, g.pop, 0.25, 4); aoe(x, y, g.pop, p.dmg * 0.35, p.owner, p.team, p.col, { fx: p.fx }); }
  if (g.hop && p.kind === 'lob') { const a = Math.atan2(p.ty - p.sy, p.tx - p.sx), d = 2.2 * T, tx = x + Math.cos(a) * d, ty = y + Math.sin(a) * d; addProj({ kind: 'lob', owner: p.owner, team: p.team, col: p.col, c1: p.c1, ch: p.ch * 0.5, sx: x, sy: y - 24, tx, ty, dur: 0.4, r: p.r * 0.8, dmg: p.dmg * 0.5, aoe: p.aoe * 0.8, x, y, vs: p.vs, sub: 1, fx: p.fx }); }
  if (g.cluster && p.kind === 'lob') for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5, tx = x + Math.cos(a) * 70, ty = y + Math.sin(a) * 70; addProj({ kind: 'lob', owner: p.owner, team: p.team, col: p.col, c1: p.c1, ch: 0, sx: x, sy: y - 24, tx, ty, dur: 0.3, r: 9, dmg: p.dmg * 0.3, aoe: 50, x, y, vs: p.vs, sub: 1 }); }
}
