// ===================== DATA =====================
const T = 64; // tile size (world px)
const RARITIES = [
  { n: 'Core', c: '#7fd8ff', cost: 0 },
  { n: 'Rare', c: '#4dff9a', cost: 160 },
  { n: 'Super Rare', c: '#3aa0ff', cost: 430 },
  { n: 'Epic', c: '#c04dff', cost: 925 },
  { n: 'Mythic', c: '#ff3d6e', cost: 1900 },
  { n: 'Legendary', c: '#ffd23a', cost: 3800 },
  { n: 'Cosmic', c: '#ffffff', cost: 5400 },
];
const DIFFS = ['', 'Easy', 'Medium', 'Hard', 'Expert'];
const DIFF_C = ['', '#4dff9a', '#3ad7ff', '#ff9d2e', '#ff3d6e'];

// attack kind defaults: dmg is per projectile at power 1, rng in tiles, v in px/s
const ATK = {
  spread:   { n: 5, sp: 0.55, dmg: 300, rng: 6.2, v: 1250, r: 9, ch: 0.045, name: 'Scatter' },
  bolt:     { n: 1, dmg: 1150, rng: 9.5, v: 1650, r: 12, ch: 0.2, name: 'Bolt' },
  burst:    { n: 3, gap: 0.075, dmg: 430, rng: 8, v: 1450, r: 9, ch: 0.075, name: 'Burst' },
  lob:      { n: 1, dmg: 1000, rng: 7, v: 0, r: 16, aoe: 88, ch: 0.16, name: 'Mortar' },
  beam:     { n: 1, dmg: 950, rng: 8.2, w: 16, ch: 0.17, name: 'Beam' },
  boom:     { n: 1, dmg: 680, rng: 7, v: 1000, r: 16, ch: 0.12, name: 'Glaive' },
  pierce:   { n: 1, dmg: 760, rng: 8.6, v: 1350, r: 16, ch: 0.12, name: 'Lance' },
  cone:     { n: 1, dmg: 1250, rng: 2.6, arc: 1.25, ch: 0.24, name: 'Strike' },
  flame:    { n: 6, gap: 0.04, dmg: 150, rng: 3.6, v: 700, r: 18, ch: 0.035, name: 'Flare' },
  chain:    { n: 1, dmg: 820, rng: 7.5, v: 1500, r: 11, jumps: 2, ch: 0.15, name: 'Arc' },
  homing:   { n: 2, sp: 0.5, dmg: 520, rng: 8, v: 760, r: 11, ch: 0.1, name: 'Seeker' },
  ricochet: { n: 1, dmg: 760, rng: 9.5, v: 1350, r: 11, bounce: 2, ch: 0.15, name: 'Ricochet' },
  split:    { n: 1, dmg: 650, rng: 7.5, v: 1250, r: 13, sub: 3, subDmg: 260, ch: 0.13, name: 'Splitter' },
  wave:     { n: 1, dmg: 820, rng: 6.2, v: 820, r: 34, ch: 0.14, name: 'Wave' },
  mine:     { n: 1, dmg: 1350, rng: 5.5, aoe: 80, r: 14, ch: 0.2, name: 'Mine' },
};
const SUP = {
  barrage:  'Fires a huge storm of projectiles that knocks foes back.',
  dash:     'Rockets forward, blasting every enemy in the path.',
  leap:     'Launches into orbit and crashes down with a shockwave.',
  heal:     'Projects a restorative field that mends allies.',
  turret:   'Deploys an automated sentry that fires at enemies.',
  laser:    'Unleashes a colossal beam that pierces everything.',
  blackhole:'Throws a singularity that drags enemies inward, then detonates.',
  shield:   'Hardens armour (-60% damage) and repels nearby foes.',
  decoy:    'Spawns a hard-light clone that fights alongside you.',
  buff:     'Overcharges nearby allies with damage and speed.',
  stun:     'Emits a shock cone that stuns and damages.',
  blink:    'Phase-jumps to a point and slashes on arrival.',
  missile:  'Fires a heavy warhead that shatters crystal walls.',
  drones:   'Releases a swarm of homing micro-drones.',
  cloak:    'Turns invisible and fast; the next hit strikes harder.',
  wall:     'Raises a temporary energy barricade.',
  freeze:   'Creates a cryo field that slows and chills.',
  nova:     'Detonates a ring of plasma all around.',
  orbital:  'Calls down an orbital strike after a short delay.',
  storm:    'Summons a static storm that shreds anyone inside.',
  rewind:   'Rewinds 3 seconds of time, restoring health, then pulses.',
  bubble:   'Wraps nearby allies in an absorbing shield bubble.',
};
const SUP_NAME = {
  barrage: 'Supernova Burst', dash: 'Overvolt Dash', leap: 'Meteor Drop', heal: 'Halo Field', turret: 'Sentry Pylon',
  laser: 'Railspike', blackhole: 'Singularity', shield: 'Hardlight Plating', decoy: 'Mirror Echo', buff: 'Overcharge',
  stun: 'Pulse Shock', blink: 'Phase Step', missile: 'Warhead', drones: 'Swarm', cloak: 'Ghost Protocol', wall: 'Bulwark',
  freeze: 'Cryo Field', nova: 'Corona', orbital: 'Sunfall', storm: 'Ion Storm', rewind: 'Chrono Loop', bubble: 'Aegis Bubble'
};
const TECH = {
  heal:    { n: 'Nanopatch', d: 'Instantly restores 30% health.' },
  blink:   { n: 'Phase Jump', d: 'Teleports a short distance toward your aim.' },
  shield:  { n: 'Deflector', d: 'Blocks 70% of damage for 2 seconds.' },
  pulse:   { n: 'Repulsor', d: 'Blasts nearby enemies away.' },
  haste:   { n: 'Afterburner', d: '+40% speed for 3 seconds.' },
  reload:  { n: 'Quick Cell', d: 'Instantly refills all ammo.' },
  mine:    { n: 'Proximity Mine', d: 'Drops an explosive mine at your feet.' },
  emp:     { n: 'EMP', d: 'Slows nearby enemies by 50% for 2 seconds.' },
  barrier: { n: 'Hardlight Wall', d: 'Raises a small wall in front of you.' },
  surge:   { n: 'Surge', d: 'Gains 35% Super charge.' },
};
const TRAIT = {
  vamp:    { n: 'Siphon', d: 'Heals for 12% of damage dealt.' },
  thorns:  { n: 'Spiked Hull', d: 'Reflects 15% of damage taken.' },
  swift:   { n: 'Ion Boots', d: '+10% movement speed.' },
  heavy:   { n: 'Heavy Rounds', d: '+12% damage.' },
  quick:   { n: 'Capacitor', d: '+25% Super charge rate.' },
  regen:   { n: 'Fast Repair', d: 'Starts healing 1.5s sooner and heals 40% faster.' },
  ammo:    { n: 'Extended Cell', d: 'Carries a 4th ammo charge.' },
  stand:   { n: 'Last Stand', d: 'Takes 25% less damage under 40% health.' },
  burn:    { n: 'Plasma Tips', d: 'Attacks burn for 300 over 2s.' },
  slow:    { n: 'Cryo Rounds', d: 'Attacks slow enemies by 25% for 1s.' },
  crit:    { n: 'Overclock', d: '15% chance to deal double damage.' },
  range:   { n: 'Long Barrel', d: '+12% attack range.' },
};
const MODS = {
  plating:   { n: 'Plating', d: '+10% max health.', c: '#4dff9a' },
  thruster:  { n: 'Thruster', d: '+15% speed inside nebula fog.', c: '#3ad7ff' },
  nano:      { n: 'Nanoweave', d: '+50% passive healing.', c: '#7dffb5' },
  amp:       { n: 'Amplifier', d: '+15% damage while under 50% health.', c: '#ff3d6e' },
  coolant:   { n: 'Coolant', d: '+12% reload speed.', c: '#9db4ff' },
  capacitor: { n: 'Flux Coil', d: '+12% Super charge rate.', c: '#ffd23a' },
  scanner:   { n: 'Scanner', d: 'Reveals enemies in fog within 4 tiles.', c: '#c04dff' },
};
const SKINS = [
  { n: 'Standard', p: 0 },
  { n: 'Eclipse', p: 79, c1: '#ffd23a', c2: '#ff8a1f', c3: '#1b0f2e' },
  { n: 'Hologram', p: 49, c1: '#62f6ff', c2: '#ffffff', c3: '#0a3d5c', holo: 1 },
  { n: 'Solar Flare', p: 49, c1: '#ff6a2a', c2: '#fff3a0', c3: '#4a1004' },
  { n: 'Void Walker', p: 99, c1: '#9d4dff', c2: '#00ffd0', c3: '#07020f' },
];

// --- 40 original pilots ---
// b: body, h: head, a: accessory, w: weapon
function B(id, name, rar, diff, role, hp, spd, c1, c2, b, h, a, w, atk, sup, tech, tr, bio, extra) {
  return Object.assign({ id, name, rar, diff, role, hp, spd, c1, c2, body: b, head: h, acc: a, wep: w,
    atk: Object.assign({}, ATK[atk.k], atk), sup, tech, tr, bio }, extra || {});
}
const BRAWLERS = [
  B('nova','NOVA',0,1,'Striker',3800,1,'#30f0ff','#ff3df2','mech','visor','antenna','blaster',{k:'spread'},{k:'barrage'},['heal','haste'],['heavy','swift'],'Rookie pilot who outflew her own training drone. Fires a wide photon scatter.'),
  B('bolt9','BOLT-9',1,1,'Striker',3400,1.05,'#ffe23a','#2af4ff','slim','mono','jets','rifle',{k:'burst'},{k:'dash'},['reload','blink'],['crit','swift'],'A courier android that never misses a delivery window.'),
  B('orbit','ORBIT',1,1,'Tank',6200,1,'#ff8a2a','#ffe08a','heavy','visor','fins','gauntlet',{k:'cone',dmg:1300},{k:'leap'},['shield','pulse'],['thorns','vamp'],'Ex-asteroid miner. Punches through rock and opponents alike.'),
  B('luma','LUMA',1,1,'Support',3300,1,'#b6ff5a','#ffffff','slim','dome','halo','staff',{k:'pierce',dmg:700},{k:'heal'},['heal','emp'],['regen','quick'],'Medic from the Lyra relay. Her prism lance cuts through crowds.'),
  B('rivet','RIVET',1,2,'Artillery',3000,0.95,'#ff5a3d','#ffd23a','beast','twin','jets','launcher',{k:'lob'},{k:'turret'},['mine','barrier'],['burn','range'],'Junk-yard engineer who lobs homemade charges over walls.'),
  B('kestrel','KESTREL',2,2,'Sniper',2800,1,'#3aa0ff','#ff3d6e','slim','hood','scarf','rifle',{k:'bolt',dmg:1250,rng:10},{k:'laser'},['blink','reload'],['crit','range'],'Long-range scout. Says one word per day, usually "gotcha".'),
  B('magna','MAGNA',2,2,'Tank',6000,0.95,'#ff3d6e','#ff9d2e','heavy','horns','fins','cannon',{k:'flame'},{k:'blackhole'},['pulse','shield'],['burn','vamp'],'Magnetar-forged bruiser with a short temper and a shorter range.'),
  B('zeph','ZEPH',2,3,'Assassin',3600,1.15,'#2affc8','#a64dff','slim','visor','scarf','blade',{k:'boom'},{k:'blink'},['haste','blink'],['swift','crit'],'Wind-rider of the Orion belt. Her glaive always comes back.'),
  B('cinder','CINDER',2,1,'Striker',4200,1,'#ff6a2a','#fff36a','mech','mono','jets','cannon',{k:'flame',dmg:170},{k:'nova'},['heal','haste'],['burn','heavy'],'Reactor technician who got a little too close to the core.'),
  B('quasar','QUASAR',3,3,'Artillery',3100,0.95,'#c04dff','#3af0ff','drone','dome','shards','orb',{k:'lob',n:3,dmg:520,aoe:70},{k:'missile'},['mine','surge'],['range','burn'],'Floating AI that calculates trajectories for fun.'),
  B('vega','VEGA',3,2,'Sniper',3000,1,'#4dffea','#ff4dc4','slim','twin','wings','rifle',{k:'ricochet'},{k:'drones'},['reload','haste'],['crit','quick'],'Trick-shot champion of the Vega circuit. Loves bank shots.'),
  B('titan','TITAN-X',3,1,'Tank',7000,0.95,'#7fa6ff','#ffe23a','heavy','crown','fins','cannon',{k:'spread',n:6,dmg:320,rng:4.6,sp:0.8},{k:'shield'},['pulse','heal'],['thorns','stand'],'A walking battleship. Slow to anger, impossible to stop.'),
  B('echo','ECHO',3,3,'Controller',3400,1,'#9dfcff','#ff6af0','orb','mono','shards','orb',{k:'wave'},{k:'decoy'},['blink','emp'],['slow','quick'],'A signal that learned to fight. Copies itself when cornered.'),
  B('halcyon','HALCYON',3,2,'Support',3500,1,'#ffe8a0','#40c8ff','mech','dome','halo','staff',{k:'chain'},{k:'buff'},['heal','surge'],['regen','slow'],'Calm storm-caller who keeps the whole squad charged.'),
  B('pulsar','PULSAR',3,2,'Striker',3700,1.05,'#ff4dc4','#4dffea','mech','twin','antenna','blaster',{k:'burst',n:4,dmg:360},{k:'stun'},['emp','reload'],['heavy','slow'],'Rhythm gunner whose weapon beats like a neutron star.'),
  B('razor','RAZOR',4,3,'Assassin',4100,1.18,'#ff2a4d','#ffffff','beast','horns','tail','blade',{k:'cone',dmg:1150,rng:2.4},{k:'dash',dmg:1500},['blink','haste'],['vamp','crit'],'Vanta-cat hunter. You hear the hum, then nothing.'),
  B('nyx','NYX',4,4,'Assassin',3300,1.15,'#8a4dff','#ff3df2','slim','hood','cape','orb',{k:'homing'},{k:'cloak'},['blink','emp'],['crit','swift'],'Shadow of the dark nebula. Her seekers never lose a scent.'),
  B('atlas','ATLAS',4,2,'Tank',6800,0.95,'#3dff9a','#ffd23a','heavy','visor','jets','gauntlet',{k:'wave',dmg:900,rng:4.5},{k:'wall'},['barrier','shield'],['thorns','stand'],'Station builder. Brings his own cover to every fight.'),
  B('flux','FLUX',4,3,'Controller',3300,1,'#3ad7ff','#ffffff','crystal','mono','shards','orb',{k:'split'},{k:'freeze'},['emp','surge'],['slow','quick'],'Living crystal from a frozen moon. Shatters on impact, on purpose.'),
  B('glitch','GLITCH',4,4,'Striker',3500,1.08,'#4dff5a','#ff3df2','drone','twin','antenna','blaster',{k:'ricochet',n:2,sp:0.3,dmg:520},{k:'nova'},['blink','reload'],['crit','quick'],'A corrupted arcade bot. Teleports... occasionally on purpose.'),
  B('sol','SOL',5,3,'Artillery',3300,0.95,'#ffb020','#ff4d2a','mech','crown','halo','staff',{k:'lob',dmg:1150,aoe:100},{k:'orbital'},['surge','shield'],['burn','range'],'Priest of a dying star. Calls fire down from orbit.'),
  B('zenith','ZENITH',5,4,'Sniper',2900,1,'#ffffff','#3af0ff','slim','visor','wings','rifle',{k:'beam',dmg:1200,rng:10},{k:'laser',dmg:2600},['blink','reload'],['crit','range'],'Peak marksman. Has never needed a second shot.'),
  B('voida','VOIDA',5,4,'Controller',3500,1,'#a64dff','#00ffd0','orb','hood','shards','orb',{k:'homing',n:3,dmg:420},{k:'blackhole'},['emp','blink'],['slow','vamp'],'Speaks only in gravitational waves. Everything falls toward her.'),
  B('aegis','AEGIS',5,2,'Tank',6500,1,'#3ad7ff','#ffd23a','heavy','crown','cape','gauntlet',{k:'spread',n:4,dmg:420,rng:5,sp:0.45},{k:'bubble'},['shield','barrier'],['stand','regen'],'Royal guard of the Andromeda court. Protects, then punishes.'),
  B('chrono','CHRONO',6,4,'Assassin',3800,1.12,'#ffffff','#ffd23a','mech','mono','halo','blade',{k:'burst',n:3,dmg:470,rng:6},{k:'rewind'},['haste','blink'],['vamp','crit'],'Was here yesterday. Will be here tomorrow. Already won.'),
  B('sprocket','SPROCKET',1,1,'Artillery',3200,1,'#ffd23a','#3aa0ff','drone','twin','antenna','launcher',{k:'lob',dmg:950},{k:'turret'},['barrier','heal'],['range','heavy'],'Tiny repair drone that discovered explosives.'),
  B('pixel','PIXEL',1,2,'Striker',3300,1.05,'#ff3df2','#30f0ff','mech','twin','antenna','blaster',{k:'burst',n:5,gap:0.05,dmg:260},{k:'barrage'},['reload','haste'],['heavy','ammo'],'Streamer bot with three million followers and zero chill.'),
  B('moth','MOTH',2,2,'Support',3200,1.05,'#ffe8a0','#c04dff','slim','dome','wings','orb',{k:'boom',dmg:560},{k:'heal'},['heal','haste'],['regen','vamp'],'Drawn to every bright explosion. Heals whoever survives it.'),
  B('gravel','GRAVEL',2,1,'Tank',6400,1,'#b07a4d','#ffb020','beast','visor','fins','gauntlet',{k:'cone'},{k:'leap'},['pulse','shield'],['thorns','swift'],'Rock-skinned brute from the Kuiper quarries.'),
  B('iona','IONA',3,2,'Sniper',2900,1,'#40c8ff','#ffffff','slim','hood','scarf','rifle',{k:'pierce',dmg:900,rng:9.5},{k:'missile'},['reload','blink'],['range','crit'],'Ion-lance markswoman. Lines up enemies like beads.'),
  B('drift','DRIFT',3,3,'Assassin',3900,1.18,'#4dff9a','#ff3d6e','beast','twin','tail','blaster',{k:'spread',n:4,dmg:360,rng:4.6},{k:'dash'},['haste','blink'],['swift','vamp'],'Gravity-surfer who never stops moving.'),
  B('oberon','OBERON',4,2,'Tank',6900,0.95,'#ff9d2e','#ff3d6e','heavy','horns','cape','cannon',{k:'flame',dmg:165},{k:'nova',dmg:1700},['pulse','heal'],['burn','stand'],'Exiled warlord of the Red Rift. Wears his reactor on his chest.'),
  B('spectra','SPECTRA',4,3,'Striker',3400,1.05,'#ff4dc4','#ffe23a','crystal','visor','shards','orb',{k:'beam',dmg:600,rng:6.5},{k:'drones'},['surge','haste'],['heavy','quick'],'Light-bender who splits her beam into every colour.'),
  B('tempest','TEMPEST',5,3,'Controller',3600,1,'#9db4ff','#ffffff','mech','crown','antenna','staff',{k:'chain',dmg:880,jumps:3},{k:'storm'},['emp','surge'],['slow','quick'],'Storm-king of Jupiter\'s eye. Brings the weather with him.'),
  B('helix','HELIX',3,3,'Support',3300,1,'#4dffea','#ff8a2a','drone','dome','shards','orb',{k:'split',dmg:600},{k:'heal'},['heal','surge'],['regen','quick'],'Bio-engineer drone that mends with spiralling nanites.'),
  B('rook','ROOK',2,2,'Controller',3800,1,'#9d8bff','#ffe23a','mech','visor','jets','launcher',{k:'mine'},{k:'wall'},['mine','barrier'],['range','slow'],'Siege tactician. The battlefield is just a board to him.'),
  B('comet','COMET',1,2,'Assassin',3600,1.2,'#30f0ff','#ffffff','slim','mono','jets','blade',{k:'bolt',dmg:900,rng:5.5,v:2000},{k:'leap'},['haste','blink'],['swift','crit'],'Fastest pilot in the sector. Leaves a tail of ice.'),
  B('nebula','NEBULA',4,4,'Artillery',3200,1,'#ff6af0','#7d4dff','orb','dome','cape','orb',{k:'lob',dmg:850,aoe:110},{k:'storm'},['surge','emp'],['slow','range'],'A sentient gas cloud wearing a borrowed suit.'),
  B('astra','ASTRA',6,4,'Sniper',3000,1.05,'#ffd23a','#30f0ff','crystal','crown','wings','rifle',{k:'ricochet',dmg:900,bounce:3},{k:'orbital'},['blink','surge'],['crit','range'],'Star-born oracle. Already knows where you will dodge.'),
  B('omega','OMEGA',6,4,'Tank',7200,0.95,'#ff2a4d','#a64dff','heavy','horns','shards','gauntlet',{k:'wave',dmg:980,rng:5},{k:'blackhole',dmg:1200},['pulse','emp'],['vamp','stand'],'The last thing at the end of the universe. Patient. Hungry.'),
];
BRAWLERS.forEach((b, i) => { b.idx = i; b.sup.dmg = b.sup.dmg || 0; });
const BY_ID = Object.fromEntries(BRAWLERS.map(b => [b.id, b]));
const UNLOCK_ORDER = BRAWLERS.slice().sort((a, b) => a.rar - b.rar || a.idx - b.idx);

// power level costs: [cores, flux] to go from L to L+1 (index L-1)
const UPG = [[20,20],[30,35],[50,75],[80,140],[130,290],[210,480],[340,800],[550,1250],[890,1875],[1440,2800]];
const TECH_LVL = 7, MOD_LVL = 8, TRAIT_LVL = 9, OD_LVL = 11;
const TECH_COST = 1000, MOD_COST = 1000, TRAIT_COST = 2000, OD_COST = 5000;

const MODES = {
  rush:   { n: 'Core Rush', d: 'Grab 10 energy cores and hold them for 15 seconds.', c: '#c04dff', team: 3, t: 150, ico: 'core' },
  hunt:   { n: 'Star Hunt', d: 'Take down foes to steal their bounty stars.', c: '#ffd23a', team: 3, t: 120, ico: 'star' },
  uplink: { n: 'Uplink', d: 'Hold the beacon to upload 100% before the enemy.', c: '#30f0ff', team: 3, t: 150, ico: 'beacon' },
  orbit:  { n: 'Last Orbit', d: 'Solo survival among 10 pilots as the void closes in.', c: '#ff3d6e', team: 0, t: 999, ico: 'ring' },
  practice:{ n: 'Practice Bay', d: 'Try any pilot against target drones.', c: '#4dff9a', team: 3, t: 9999, ico: 'target' },
};
const MAP_NAMES = {
  rush: ['Crystal Drift', 'Pulsar Yard', 'Kepler Mines'],
  hunt: ['Orion Docks', 'Ion Canyon', 'Halo Ruins'],
  uplink: ['Relay Spire', 'Dark Array', 'Signal Peak'],
  orbit: ['Event Horizon', 'Shattered Moon', 'Ring World'],
  practice: ['Practice Bay'],
};
const BOT_NAMES = ['Kora-7','Vex','Zyra','Talon','Juno','Mako','Ryx','Lyra','Orin','Sable','Quill','Nix','Echo-2','Fenn','Halo','Iris','Jett','Kade','Lux','Mira','Nero','Pax','Rho','Sora','Tycho','Uma','Vale','Wren','Xan','Yuki'];

// Starpath: 30 tiers, free + prism track
const PATH = [];
for (let i = 1; i <= 30; i++) {
  const f = i % 10 === 0 ? { k: 'pod', r: 3 } : i % 5 === 0 ? { k: 'signal', v: 120 } : i % 3 === 0 ? { k: 'cores', v: 60 + i * 4 } : i % 2 ? { k: 'flux', v: 120 + i * 15 } : { k: 'pod', r: 1 };
  const p = i % 10 === 0 ? { k: 'prisms', v: 60 } : i % 4 === 0 ? { k: 'pod', r: 4 } : i % 3 === 0 ? { k: 'signal', v: 250 } : { k: 'flux', v: 300 + i * 25 };
  PATH.push({ xp: 150 + i * 20, f, p });
}
// Rank road milestones (total glory)
const ROAD = [];
for (let i = 1; i <= 40; i++) {
  const g = i * 100;
  const r = i % 5 === 0 ? { k: 'pod', r: Math.min(5, 2 + Math.floor(i / 10)) } : i % 4 === 0 ? { k: 'prisms', v: 20 } : i % 3 === 0 ? { k: 'signal', v: 200 } : i % 2 ? { k: 'flux', v: 250 } : { k: 'cores', v: 120 };
  ROAD.push({ g, r });
}
// Nova pod rarities
const POD = [
  { n: 'Rare', c: '#4dff9a', w: 50 },
  { n: 'Super Rare', c: '#3aa0ff', w: 28 },
  { n: 'Epic', c: '#c04dff', w: 15 },
  { n: 'Mythic', c: '#ff3d6e', w: 5 },
  { n: 'Legendary', c: '#ffd23a', w: 1.8 },
  { n: 'Cosmic', c: '#ffffff', w: 0.2 },
];
