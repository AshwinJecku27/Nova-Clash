// ===================== DATA =====================
const T = 64; // tile size (world px)
const RARITIES = [
  { n: 'Core', c: '#7fd8ff', cost: 0 },
  { n: 'Rare', c: '#4dff9a', cost: 100 },
  { n: 'Super Rare', c: '#3aa0ff', cost: 250 },
  { n: 'Epic', c: '#c04dff', cost: 500 },
  { n: 'Mythic', c: '#ff3d6e', cost: 900 },
  { n: 'Legendary', c: '#ffd23a', cost: 1600 },
  { n: 'Cosmic', c: '#ffffff', cost: 2500 },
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
  hook:     'Fires a grappling chain: the first foe it catches is stunned and reeled right in. Breaks shields.',
  rift:     'Tears open a pair of linked portals and steps through with a blast. Allies can warp through for 6 s.',
};
const SUP_NAME = {
  barrage: 'Supernova Burst', dash: 'Overvolt Dash', leap: 'Meteor Drop', heal: 'Halo Field', turret: 'Sentry Pylon',
  laser: 'Railspike', blackhole: 'Singularity', shield: 'Hardlight Plating', decoy: 'Mirror Echo', buff: 'Overcharge',
  stun: 'Pulse Shock', blink: 'Phase Step', missile: 'Warhead', drones: 'Swarm', cloak: 'Ghost Protocol', wall: 'Bulwark',
  freeze: 'Cryo Field', nova: 'Corona', orbital: 'Sunfall', storm: 'Ion Storm', rewind: 'Chrono Loop', bubble: 'Aegis Bubble', rift: 'Tesseract Gate', hook: 'Comet Grapple'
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
  thorns:  { n: 'Spiked Hull', d: 'Reflects 20% of damage taken.' },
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
  { n: 'Aurora', p: 69, c1: '#4dffb0', c2: '#ff6af0', c3: '#0a2a3a' },
  { n: 'Chrome', p: 89, c1: '#e8f0ff', c2: '#30f0ff', c3: '#2a3050' },
  { n: 'Candy', p: 59, c1: '#ff9de0', c2: '#7dffe0', c3: '#4a1a4a' },
];

// --- the pilot roster (retired near-duplicates are filtered out below) ---
// b: body, h: head, a: accessory, w: weapon
function B(id, name, rar, diff, role, hp, spd, c1, c2, b, h, a, w, atk, sup, tech, tr, bio, extra) {
  return Object.assign({ id, name, rar, diff, role, hp, spd, c1, c2, body: b, head: h, acc: a, wep: w,
    atk: Object.assign({}, ATK[atk.k], atk), sup, tech, tr, bio }, extra || {});
}
const BRAWLERS = [
  B('nova','NOVA',0,1,'Striker',4000,1,'#30f0ff','#ff3df2','mech','visor','antenna','blaster',{k:'spread',dmg:320},{k:'barrage'},['heal','haste'],['heavy','swift'],'Rookie pilot who outflew her own training drone. Fires a wide photon scatter.'),
  B('bolt9','BOLT-9',1,1,'Striker',3250,1.05,'#ffe23a','#2af4ff','slim','mono','jets','rifle',{k:'burst',dmg:385},{k:'dash'},['reload','blink'],['crit','swift'],'A courier android that never misses a delivery window.'),
  B('orbit','ORBIT',1,1,'Tank',5850,1,'#ff8a2a','#ffe08a','heavy','visor','fins','gauntlet',{k:'cone',dmg:1130},{k:'leap'},['shield','pulse'],['thorns','vamp'],'Ex-asteroid miner. Punches through rock and opponents alike.'),
  B('luma','LUMA',1,1,'Support',3300,1,'#b6ff5a','#ffffff','slim','dome','halo','staff',{k:'pierce',dmg:700},{k:'heal'},['heal','emp'],['regen','quick'],'Medic from the Lyra relay. Her prism lance cuts through crowds.'),
  B('rivet','RIVET',1,2,'Artillery',3000,0.95,'#ff5a3d','#ffd23a','beast','twin','jets','launcher',{k:'lob',dmg:1060},{k:'turret'},['mine','barrier'],['burn','range'],'Junk-yard engineer who lobs homemade charges over walls.'),
  B('kestrel','KESTREL',2,2,'Sniper',2800,1,'#3aa0ff','#ff3d6e','slim','hood','scarf','rifle',{k:'bolt',dmg:1250,rng:10},{k:'laser'},['blink','reload'],['crit','range'],'Long-range scout. Says one word per day, usually "gotcha".'),
  B('magna','MAGNA',2,2,'Tank',6350,0.95,'#ff3d6e','#ff9d2e','heavy','horns','fins','cannon',{k:'flame',dmg:170},{k:'blackhole'},['pulse','shield'],['burn','vamp'],'Magnetar-forged bruiser with a short temper and a shorter range.'),
  B('zeph','ZEPH',2,3,'Assassin',3600,1.15,'#2affc8','#a64dff','slim','visor','scarf','blade',{k:'boom'},{k:'blink'},['haste','blink'],['swift','crit'],'Wind-rider of the Orion belt. Her glaive always comes back.'),
  B('cinder','CINDER',2,1,'Striker',4200,1,'#ff6a2a','#fff36a','mech','mono','jets','cannon',{k:'flame',dmg:170},{k:'nova'},['heal','haste'],['burn','heavy'],'Reactor technician who got a little too close to the core.'),
  B('quasar','QUASAR',3,3,'Artillery',2900,0.95,'#c04dff','#3af0ff','drone','dome','shards','orb',{k:'lob',n:3,dmg:435,aoe:70},{k:'missile'},['mine','surge'],['range','burn'],'Floating AI that calculates trajectories for fun.'),
  B('vega','VEGA',3,2,'Sniper',3200,1,'#4dffea','#ff4dc4','slim','twin','wings','rifle',{k:'ricochet',dmg:965},{k:'drones'},['reload','haste'],['crit','quick'],'Trick-shot champion of the Vega circuit. Loves bank shots.'),
  B('titan','TITAN-X',3,1,'Tank',7000,0.95,'#7fa6ff','#ffe23a','heavy','crown','fins','cannon',{k:'spread',n:6,dmg:320,rng:4.6,sp:0.8},{k:'shield'},['pulse','heal'],['thorns','stand'],'A walking battleship. Slow to anger, impossible to stop.'),
  B('echo','ECHO',3,3,'Controller',3750,1,'#9dfcff','#ff6af0','orb','mono','shards','orb',{k:'wave',dmg:1000},{k:'decoy'},['blink','emp'],['slow','quick'],'A signal that learned to fight. Copies itself when cornered.'),
  B('halcyon','HALCYON',3,2,'Support',3200,1,'#ffe8a0','#40c8ff','mech','dome','halo','staff',{k:'chain',dmg:655},{k:'buff'},['heal','surge'],['regen','slow'],'Calm storm-caller who keeps the whole squad charged.'),
  B('pulsar','PULSAR',3,2,'Striker',3450,1.05,'#ff4dc4','#4dffea','mech','twin','antenna','blaster',{k:'burst',n:4,dmg:285},{k:'stun'},['emp','reload'],['heavy','slow'],'Rhythm gunner whose weapon beats like a neutron star.'),
  B('razor','RAZOR',4,3,'Assassin',3900,1.18,'#ff2a4d','#ffffff','beast','horns','tail','blade',{k:'cone',dmg:1030,rng:2.4},{k:'dash',dmg:1500},['blink','haste'],['vamp','crit'],'Vanta-cat hunter. You hear the hum, then nothing.'),
  B('nyx','NYX',4,4,'Assassin',3150,1.15,'#8a4dff','#ff3df2','slim','hood','cape','orb',{k:'homing',dmg:470},{k:'cloak'},['blink','emp'],['crit','swift'],'Shadow of the dark nebula. Her seekers never lose a scent.'),
  B('atlas','ATLAS',4,2,'Tank',6800,0.95,'#3dff9a','#ffd23a','heavy','visor','jets','gauntlet',{k:'wave',dmg:950,rng:4.5},{k:'wall'},['barrier','shield'],['thorns','stand'],'Station builder. Brings his own cover to every fight.'),
  B('flux','FLUX',4,3,'Controller',3500,1,'#3ad7ff','#ffffff','crystal','mono','shards','orb',{k:'split',dmg:750,subDmg:300},{k:'freeze'},['emp','surge'],['slow','quick'],'Living crystal from a frozen moon. Shatters on impact, on purpose.'),
  B('glitch','GLITCH',4,4,'Striker',3300,1.08,'#4dff5a','#ff3df2','drone','twin','antenna','blaster',{k:'ricochet',n:2,sp:0.3,dmg:455},{k:'nova'},['blink','reload'],['crit','quick'],'A corrupted arcade bot. Teleports... occasionally on purpose.'),
  B('sol','SOL',5,3,'Artillery',3300,0.95,'#ffb020','#ff4d2a','mech','crown','halo','staff',{k:'lob',dmg:1220,aoe:100},{k:'orbital'},['surge','shield'],['burn','range'],'Priest of a dying star. Calls fire down from orbit.'),
  B('zenith','ZENITH',5,4,'Sniper',2900,1,'#ffffff','#3af0ff','slim','visor','wings','rifle',{k:'beam',dmg:1200,rng:10},{k:'laser',dmg:2600},['blink','reload'],['crit','range'],'Peak marksman. Has never needed a second shot.'),
  B('voida','VOIDA',5,4,'Controller',3350,1,'#a64dff','#00ffd0','orb','hood','shards','orb',{k:'homing',n:3,dmg:385},{k:'blackhole'},['emp','blink'],['slow','vamp'],'Speaks only in gravitational waves. Everything falls toward her.'),
  B('aegis','AEGIS',5,2,'Tank',6500,1,'#3ad7ff','#ffd23a','heavy','crown','cape','gauntlet',{k:'spread',n:4,dmg:420,rng:5,sp:0.45},{k:'bubble'},['shield','barrier'],['stand','regen'],'Royal guard of the Andromeda court. Protects, then punishes.'),
  B('chrono','CHRONO',6,4,'Assassin',3650,1.12,'#ffffff','#ffd23a','mech','mono','halo','blade',{k:'burst',n:3,dmg:425,rng:6},{k:'rewind'},['haste','blink'],['vamp','crit'],'Was here yesterday. Will be here tomorrow. Already won.'),
  B('sprocket','SPROCKET',1,1,'Artillery',3200,1,'#ffd23a','#3aa0ff','drone','twin','antenna','launcher',{k:'lob',dmg:1005},{k:'turret'},['barrier','heal'],['range','heavy'],'Tiny repair drone that discovered explosives.'),
  B('pixel','PIXEL',1,2,'Striker',3200,1.05,'#ff3df2','#30f0ff','mech','twin','antenna','blaster',{k:'burst',n:5,gap:0.05,dmg:240},{k:'barrage'},['reload','haste'],['heavy','ammo'],'Streamer bot with three million followers and zero chill.'),
  B('moth','MOTH',2,2,'Support',3200,1.05,'#ffe8a0','#c04dff','slim','dome','wings','orb',{k:'boom',dmg:620},{k:'heal'},['heal','haste'],['regen','vamp'],'Drawn to every bright explosion. Heals whoever survives it.'),
  B('gravel','GRAVEL',2,1,'Tank',6100,1,'#b07a4d','#ffb020','beast','visor','fins','gauntlet',{k:'cone',dmg:1110},{k:'leap'},['pulse','shield'],['thorns','swift'],'Rock-skinned brute from the Kuiper quarries.'),
  B('iona','IONA',3,2,'Sniper',2900,1,'#40c8ff','#ffffff','slim','hood','scarf','rifle',{k:'pierce',dmg:900,rng:9.5},{k:'missile'},['reload','blink'],['range','crit'],'Ion-lance markswoman. Lines up enemies like beads.'),
  B('drift','DRIFT',3,3,'Assassin',4100,1.18,'#4dff9a','#ff3d6e','beast','twin','tail','blaster',{k:'spread',n:4,dmg:380,rng:4.6},{k:'dash'},['haste','blink'],['swift','vamp'],'Gravity-surfer who never stops moving.'),
  B('oberon','OBERON',4,2,'Tank',6900,0.95,'#ff9d2e','#ff3d6e','heavy','horns','cape','cannon',{k:'flame',dmg:165},{k:'nova',dmg:1700},['pulse','heal'],['burn','stand'],'Exiled warlord of the Red Rift. Wears his reactor on his chest.'),
  B('spectra','SPECTRA',4,3,'Striker',3700,1.05,'#ff4dc4','#ffe23a','crystal','visor','shards','orb',{k:'beam',dmg:875,rng:7},{k:'drones'},['surge','haste'],['heavy','quick'],'Light-bender who splits her beam into every colour.'),
  B('tempest','TEMPEST',5,3,'Controller',3250,1,'#9db4ff','#ffffff','mech','crown','antenna','staff',{k:'chain',dmg:700,jumps:3},{k:'storm'},['emp','surge'],['slow','quick'],'Storm-king of Jupiter\'s eye. Brings the weather with him.'),
  B('helix','HELIX',3,3,'Support',3300,1,'#4dffea','#ff8a2a','drone','dome','shards','orb',{k:'split',dmg:600},{k:'heal'},['heal','surge'],['regen','quick'],'Bio-engineer drone that mends with spiralling nanites.'),
  B('rook','ROOK',2,2,'Controller',4000,1,'#9d8bff','#ffe23a','mech','visor','jets','launcher',{k:'mine'},{k:'wall'},['mine','barrier'],['range','slow'],'Siege tactician. The battlefield is just a board to him.'),
  B('comet','COMET',1,2,'Assassin',3600,1.2,'#30f0ff','#ffffff','slim','mono','jets','blade',{k:'bolt',dmg:900,rng:5.5,v:2000},{k:'leap'},['haste','blink'],['swift','crit'],'Fastest pilot in the sector. Leaves a tail of ice.'),
  B('nebula','NEBULA',4,4,'Artillery',3350,1,'#ff6af0','#7d4dff','orb','dome','cape','orb',{k:'lob',dmg:995,aoe:110},{k:'storm'},['surge','emp'],['slow','range'],'A sentient gas cloud wearing a borrowed suit.'),
  B('astra','ASTRA',6,4,'Sniper',3000,1.05,'#ffd23a','#30f0ff','crystal','crown','wings','rifle',{k:'ricochet',dmg:900,bounce:3},{k:'orbital'},['blink','surge'],['crit','range'],'Star-born oracle. Already knows where you will dodge.'),
  B('omega','OMEGA',6,4,'Tank',7200,0.95,'#ff2a4d','#a64dff','heavy','horns','shards','gauntlet',{k:'wave',dmg:980,rng:5},{k:'blackhole',dmg:1200},['pulse','emp'],['vamp','stand'],'The last thing at the end of the universe. Patient. Hungry.'),
  // --- wave 2: 20 more pilots ---
  B('kip','KIP',1,1,'Striker',3450,1.05,'#7dff6a','#ffe23a','mech','twin','antenna','blaster',{k:'burst',dmg:360},{k:'turret'},['reload','haste'],['swift','ammo'],'Junkyard tinkerer who builds a sentry out of anything.'),
  B('brick','BRICK',1,1,'Tank',6600,0.95,'#ff9d5a','#7a3dff','heavy','visor','fins','gauntlet',{k:'cone',dmg:1200},{k:'shield'},['shield','pulse'],['thorns','regen'],'Cargo loader bot. Shrugs off meteor showers for fun.'),
  B('pip','PIP',2,1,'Support',3200,1.05,'#ffb0f0','#30f0ff','drone','dome','halo','staff',{k:'homing',dmg:405},{k:'heal'},['heal','surge'],['regen','quick'],'A medical drone with an unshakeable smile.'),
  B('lynx','LYNX',2,2,'Assassin',3450,1.12,'#ffd23a','#ff3d6e','beast','horns','tail','blade',{k:'cone',dmg:1285,rng:2.4},{k:'dash'},['blink','haste'],['crit','vamp'],'Space-feline bounty hunter who lands on all six feet.'),
  B('quark','QUARK',2,2,'Controller',3350,1,'#7d8bff','#ff6af0','orb','mono','shards','orb',{k:'chain',dmg:700},{k:'freeze'},['emp','surge'],['slow','quick'],'A particle that achieved self-awareness and immediately got bossy.'),
  B('marlin','MARLIN',3,2,'Tank',6250,1,'#3ad7ff','#ff8a2a','beast','visor','fins','cannon',{k:'spread',dmg:405,n:4,rng:5},{k:'leap'},['shield','mine'],['stand','thorns'],'Deep-space diver who mistook a black hole for a swimming pool.'),
  B('vesper','VESPER',3,3,'Sniper',3000,1.02,'#c0a8ff','#ffe23a','slim','hood','cape','rifle',{k:'pierce',dmg:900,rng:9.8},{k:'cloak'},['blink','reload'],['crit','range'],'Twilight marksman. Her shots arrive before the sound does.'),
  B('tango','TANGO',3,2,'Striker',3700,1.04,'#ff6a2a','#3dffb0','mech','twin','jets','blaster',{k:'ricochet',dmg:760},{k:'barrage'},['haste','reload'],['heavy','ammo'],'Twin-cannon showboat with a rocket-powered dance routine.'),
  B('nimbus','NIMBUS',3,1,'Support',4050,1.02,'#bff0ff','#4dffb0','drone','dome','jets','staff',{k:'spread',dmg:330,n:4},{k:'buff'},['heal','haste'],['regen','swift'],'Weather drone who cheers so loud it buffs the whole squad.'),
  B('krag','KRAG',4,3,'Tank',7050,0.95,'#8a7aa8','#4dff9a','heavy','crown','shards','gauntlet',{k:'wave',dmg:1040,rng:4.5},{k:'wall'},['barrier','pulse'],['thorns','stand'],'An asteroid that grew legs and a grudge.'),
  B('fizz','FIZZ',4,3,'Artillery',3300,1,'#4dff5a','#ff3df2','drone','dome','antenna','launcher',{k:'lob',dmg:1005,aoe:96},{k:'drones'},['mine','surge'],['burn','quick'],'Bubbly chemist bot whose experiments always explode on schedule.'),
  B('ion','ION',4,3,'Controller',3600,1,'#30f0ff','#ffe23a','crystal','visor','halo','staff',{k:'beam',dmg:1025},{k:'stun'},['emp','shield'],['slow','range'],'Living ion storm in a polite little suit.'),
  B('prisma','PRISMA',4,4,'Assassin',3350,1.1,'#ff6af0','#ffffff','crystal','mono','shards','blade',{k:'split',dmg:700,subDmg:295},{k:'blink'},['blink','surge'],['crit','vamp'],'A walking kaleidoscope. Every reflection is a trap.'),
  B('bramble','BRAMBLE',5,2,'Support',4450,0.98,'#7dff6a','#ff9de0','beast','dome','wings','staff',{k:'wave',dmg:805},{k:'bubble'},['heal','barrier'],['regen','stand'],'Garden-moon gardener. Grows shields like sunflowers.'),
  B('havoc','HAVOC',5,4,'Striker',3800,1.06,'#ff2a4d','#ffd23a','mech','horns','jets','cannon',{k:'flame',dmg:195},{k:'nova'},['haste','pulse'],['burn','heavy'],'Reactor technician who treats "do not overheat" as a suggestion.'),
  B('lumen','LUMEN',5,3,'Sniper',2900,1,'#fff6a0','#7d4dff','slim','crown','halo','rifle',{k:'bolt',dmg:1250,rng:10},{k:'laser'},['reload','blink'],['range','crit'],'Lighthouse keeper of the outer rim. Never misses the shot.'),
  B('warden','WARDEN',5,3,'Tank',7000,0.94,'#4d7aff','#ffffff','heavy','visor','cape','gauntlet',{k:'cone',dmg:1350,arc:1.5},{k:'bubble'},['shield','barrier'],['stand','regen'],'Prison-station guardian. Nobody gets past. Nobody.'),
  B('glimmer','GLIMMER',6,4,'Controller',3300,1.02,'#ff9de0','#30f0ff','orb','twin','wings','orb',{k:'homing',n:3,dmg:420},{k:'rewind'},['blink','emp'],['quick','slow'],'A comet spirit that has been playing tag across centuries.'),
  B('zero','ZERO',6,4,'Assassin',3350,1.14,'#4a4a8a','#ff3df2','slim','mono','scarf','blade',{k:'cone',dmg:1415,rng:2.5},{k:'cloak'},['blink','haste'],['crit','swift'],'The quietest pilot in the galaxy. Statistically, the deadliest.'),
  B('orrery','ORRERY',6,4,'Artillery',3550,0.98,'#ffd23a','#c04dff','orb','crown','shards','launcher',{k:'lob',dmg:1050,aoe:120},{k:'orbital'},['surge','mine'],['range','burn'],'A clockwork planetarium that calculates exactly where you will stand.'),
  B('tesser','TESSER',4,3,'Controller',3700,1.06,'#2affc8','#b44dff','crystal','visor','shards','orb',{k:'ricochet',dmg:735},{k:'rift'},['blink','haste'],['swift','quick'],'Lives in four dimensions and keeps forgetting which one the fight is in. Opens doors nobody else can see.'),
  B('corsair','CORSAIR',3,2,'Assassin',4200,1.08,'#ff9d2e','#30f0ff','beast','horns','cape','blade',{k:'cone',dmg:1150,rng:2.4},{k:'hook'},['blink','shield'],['vamp','swift'],'Void pirate with a grapple forged from a captured comet tail. If it can reach you, it can reel you in.'),
];
BRAWLERS.forEach((b, i) => { b.idx = i; b.sup.dmg = b.sup.dmg || 0; });
// retired pilots: near-duplicates of someone else's attack, Super and role. They keep their original index (idx) so
// online rosters and saved leaderboards still decode, and every save is refunded in full (SAVE.fixup)
const RETIRED = new Set(['pixel', 'kip', 'havoc', 'tango', 'gravel', 'oberon', 'brick', 'krag', 'warden', 'marlin', 'pip', 'helix', 'nimbus', 'sprocket', 'orrery', 'fizz', 'lumen', 'iona', 'astra', 'lynx', 'prisma', 'zero', 'quark', 'glimmer']);
const RETIRED_DEFS = BRAWLERS.filter(b => RETIRED.has(b.id));
for (let i = BRAWLERS.length - 1; i >= 0; i--) if (RETIRED.has(BRAWLERS[i].id)) BRAWLERS.splice(i, 1);
const BIDX = []; BRAWLERS.forEach(b => { BIDX[b.idx] = b; });
function defAt(i) { return BIDX[i | 0] || BRAWLERS[0]; }
const BY_ID = Object.fromEntries(BRAWLERS.map(b => [b.id, b]));
const UNLOCK_ORDER = BRAWLERS.slice().sort((a, b) => a.rar - b.rar || a.idx - b.idx);

// power level costs: [cores, flux] to go from L to L+1 (index L-1)
const UPG = [[10,10],[20,25],[30,45],[50,85],[80,160],[120,260],[180,420],[280,650],[420,950],[650,1400]];
const TECH_LVL = 7, MOD_LVL = 8, TRAIT_LVL = 9, OD_LVL = 11;
const TECH_COST = 500, MOD_COST = 600, TRAIT_COST = 1000, OD_COST = 2200;

const MODES = {
  rush:   { n: 'Core Rush', d: 'Grab 10 energy cores and hold them for 15 seconds.', c: '#c04dff', team: 3, t: 150, ico: 'core' },
  hunt:   { n: 'Star Hunt', d: 'Take down foes to steal their bounty stars.', c: '#ffd23a', team: 3, t: 120, ico: 'star' },
  uplink: { n: 'Uplink', d: 'Hold the beacon to upload 100% before the enemy.', c: '#30f0ff', team: 3, t: 150, ico: 'beacon' },
  orbit:  { n: 'Last Orbit', d: 'Solo survival among 10 pilots as the void closes in.', c: '#ff3d6e', team: 0, t: 999, ico: 'ring' },
  raid:   { n: 'Titan Raid', d: 'Co-op: team up with 2 allies to topple a colossal Titan.', c: '#ff8a2a', team: 3, t: 180, ico: 'titan' },
  skirmish:{ n: 'Starfall Skirmish', d: 'First team to 12 takedowns wins. Dodge the falling stars!', c: '#8a7aff', team: 3, t: 150, ico: 'meteor' },
  duel:    { n: 'Duel', d: '1v1 against a rival pilot. First to 3 takedowns wins.', c: '#ff5ab4', team: 1, t: 120, ico: 'duel' },
  swarm:   { n: 'Swarm Siege', d: 'Co-op vs bots: hold the line against 8 waves of invaders. Your team shares 8 lives.', c: '#9dff3d', team: 3, t: 600, ico: 'swarm' },
  ball:    { n: 'Comet Ball', d: 'Grab the comet, then carry it or kick it into the enemy goal. First to 3 goals wins.', c: '#ffb43a', team: 3, t: 150, ico: 'ball' },
  practice:{ n: 'Practice Bay', d: 'Try any pilot against target drones.', c: '#4dff9a', team: 3, t: 9999, ico: 'target' },
};
// bot difficulty for offline matches: shifts bot skill around the Glory-based default; tougher bots pay more Flux
const BOT_DIFF = [
  { n: 'Auto', v: 0, f: 1, t: 'Bots scale with your Glory.' },
  { n: 'Chill', v: -2, f: 0.75, t: 'Relaxed bots. -25% Flux.' },
  { n: 'Tough', v: 2, f: 1.15, t: 'Sharper aim and teamwork. +15% Flux.' },
  { n: 'Brutal', v: 4, f: 1.3, t: 'Near-perfect bots. +30% Flux.' },
];
// cosmetic trails: streak behind your pilot while moving
const TRAILS = {
  comet: { n: 'Comet', c: ['#30f0ff', '#bff8ff'], tex: 0, cur: 'flux', cost: 900, css: 'linear-gradient(90deg,#30f0ff00,#30f0ff,#fff)' },
  ember: { n: 'Ember', c: ['#ff7a2a', '#ffd23a'], tex: 4, cur: 'flux', cost: 1400, css: 'linear-gradient(90deg,#ff3d0000,#ff7a2a,#ffd23a)' },
  stardust: { n: 'Stardust', c: ['#ffd23a', '#ffffff'], tex: 11, cur: 'prisms', cost: 40, css: 'radial-gradient(circle at 30% 50%,#fff 0 2px,transparent 3px),radial-gradient(circle at 70% 40%,#ffd23a 0 2px,transparent 3px),linear-gradient(90deg,#ffd23a00,#ffd23a88)' },
  sakura: { n: 'Sakura', c: ['#ff9ad8', '#ffe0f4'], tex: 4, cur: 'prisms', cost: 50, css: 'linear-gradient(90deg,#ff9ad800,#ff9ad8,#ffe0f4)' },
  void: { n: 'Void Rift', c: ['#8a3aff', '#ff3df2'], tex: 0, cur: 'prisms', cost: 70, css: 'linear-gradient(90deg,#2a005000,#8a3aff,#ff3df2)' },
  rainbow: { n: 'Prismatic', c: ['#ff3d6e', '#ff8a2a', '#ffd23a', '#4dff9a', '#30f0ff', '#8a7aff', '#ff3df2'], tex: 0, cur: 'prisms', cost: 120, css: 'linear-gradient(90deg,#ff3d6e,#ffd23a,#4dff9a,#30f0ff,#8a7aff,#ff3df2)' },
};
// cosmetic takedown effects: what happens when you eliminate someone
const KOFX = {
  party: { n: 'Party Popper', cur: 'flux', cost: 1200, css: 'radial-gradient(circle,#ffd23a 0 4px,transparent 5px) 0 0/14px 14px,radial-gradient(circle,#ff3df2 0 3px,transparent 4px) 7px 7px/14px 14px,#2a1260' },
  bolt: { n: 'Thunderclap', cur: 'prisms', cost: 45, css: 'linear-gradient(115deg,transparent 42%,#fff 44%,#7ad8ff 48%,transparent 52%),radial-gradient(circle,#7ad8ff88,#170838 70%)' },
  gems: { n: 'Gem Burst', cur: 'prisms', cost: 55, css: 'conic-gradient(from 45deg,#7dffef,#4dff9a,#30f0ff,#ff3df2,#7dffef)' },
  hole: { n: 'Black Hole', cur: 'prisms', cost: 80, css: 'radial-gradient(circle,#000 0 30%,#8a3aff 45%,#ff3df2 55%,#170838 72%)' },
  nova: { n: 'Supernova', cur: 'prisms', cost: 110, css: 'radial-gradient(circle,#fff 0 18%,#ffd23a 30%,#ff7a2a 48%,#ff3d6e 60%,#170838 75%)' },
};
// Power orbs: mid-match pickups in offline team modes
const ORBS = {
  heal: { n: 'REPAIR', c: '#4dff9a' }, sup: { n: 'SUPER CHARGE', c: '#ffd23a' },
  speed: { n: 'HYPERSPEED', c: '#30f0ff' }, dmg: { n: 'DAMAGE UP', c: '#ff3d6e' }, titan: { n: 'TITAN MODE!', c: '#ffb43a' },
};
// Daily Mutator: one rule-twist per day for bot matches, opt-in for bonus rewards
const MUTATORS = [
  { id: 'super', n: 'Supercharged', d: 'Supers charge 2.5x faster.', c: '#ffd23a' },
  { id: 'glass', n: 'Glass Cannons', d: 'Everyone hits 60% harder with 30% less health.', c: '#ff3d6e' },
  { id: 'zoom', n: 'Hyperdrive', d: 'Everyone moves 35% faster.', c: '#30f0ff' },
  { id: 'ammo', n: 'Bottomless Mags', d: 'Ammo reloads twice as fast.', c: '#4dff9a' },
  { id: 'vamp', n: 'Vampire Void', d: 'Heal for 30% of the damage you deal.', c: '#c04dff' },
  { id: 'long', n: 'Long Shot', d: 'Attack range +35% for everyone.', c: '#ff8a2a' },
  { id: 'tank', n: 'Juggernauts', d: 'Double health for all, supers charge 1.5x faster.', c: '#8a7aff' },
];
function todayMut() { return MUTATORS[Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5) % MUTATORS.length]; }
const MAP_NAMES = {
  rush: ['Crystal Drift', 'Pulsar Yard', 'Kepler Mines', 'Comet Quarry', 'Glow Garden', 'Prism Vault'],
  hunt: ['Orion Docks', 'Ion Canyon', 'Halo Ruins', 'Nebula Market', 'Starlight Arcade', 'Moonbase Alpha'],
  uplink: ['Relay Spire', 'Dark Array', 'Signal Peak', 'Antenna Farm', 'Beacon Bay', 'Uplink Prime'],
  orbit: ['Event Horizon', 'Shattered Moon', 'Ring World', 'Ice Giant', 'Solar Wreck', 'Lost Colony'],
  raid: ['Titan Foundry', 'Collapsed Star', 'Warden Gate', 'Forge Moon', 'Leviathan Deep', 'Quasar Crown'],
  swarm: ['Spore Front', 'Hive Gate', 'Toxic Terrace', 'Bramble Line', 'Mire Bastion', 'Last Hedge'],
  duel: ['Rose Ring', 'Quartz Court', 'Twin Spires', 'Petal Pit', 'Glass Garden', 'Crown Crater'],
  skirmish: ['Meteor Meadow', 'Crater Commons', 'Shooting Star Pass', 'Impact Plaza', 'Comet Tail', 'Stardust Basin'],
  ball: ['Comet Court', 'Meteor Pitch', 'Gravity Field', 'Nova Stadium', 'Starlight Bowl', 'Halo Ground'],
  practice: ['Practice Bay'],
};
const BOT_NAMES = ['Kora-7','Vex','Zyra','Talon','Juno','Mako','Ryx','Lyra','Orin','Sable','Quill','Nix','Echo-2','Fenn','Halo','Iris','Jett','Kade','Lux','Mira','Nero','Pax','Rho','Sora','Tycho','Uma','Vale','Wren','Xan','Yuki'];

// Starpath: endless. Tiers come in seasons of 30; each season's Prism track is bought on its own.
// Later seasons pay more (values grow 15% a season, pods climb a rarity every two seasons) and cost a little more XP.
const PATH_N = 30, PATH_C = [], PATH_SUM = [];
function pathAt(i) { let t = PATH_C[i]; if (t) return t; const j = i % PATH_N + 1, b = Math.floor(i / PATH_N), m = 1 + b * 0.15, R = r => Math.min(5, r + Math.floor(b / 2)), V = v => Math.round(v * m / 5) * 5;
  const f = j % 10 === 0 ? { k: 'pod', r: R(3) } : j % 5 === 0 ? { k: 'signal', v: V(120) } : j % 3 === 0 ? { k: 'cores', v: V(60 + j * 4) } : j % 2 ? { k: 'flux', v: V(120 + j * 15) } : { k: 'pod', r: R(1) };
  const p = j % 10 === 0 ? { k: 'prisms', v: V(60) } : j % 4 === 0 ? { k: 'pod', r: R(4) } : j % 3 === 0 ? { k: 'signal', v: V(250) } : { k: 'flux', v: V(300 + j * 25) };
  return (PATH_C[i] = { xp: 110 + Math.min(j + b * 6, 90) * 12, f, p }); }
// total XP needed to finish tier i (0-based)
function pathSum(i) { for (let k = PATH_SUM.length; k <= i; k++) PATH_SUM[k] = (k ? PATH_SUM[k - 1] : 0) + pathAt(k).xp; return PATH_SUM[i]; }
// tiers completed with this much XP
function pathTiers(xp) { let i = 0; while (pathSum(i) <= xp && i < 100000) i++; return i; }
const PATH_COST = b => 150 + Math.min(b, 6) * 25; // Prism-track price for season b (0-based)
// Rank road milestones (total glory)
const ROAD = [];
for (let i = 1; i <= 40; i++) {
  const g = i * 100;
  const r = i % 5 === 0 ? { k: 'pod', r: Math.min(5, 2 + Math.floor(i / 10)) } : i % 4 === 0 ? { k: 'prisms', v: 20 } : i % 3 === 0 ? { k: 'signal', v: 200 } : i % 2 ? { k: 'flux', v: 250 } : { k: 'cores', v: 120 };
  ROAD.push({ g, r });
}
// Nova pod rarities
const POD = [
  { n: 'Rare', c: '#4dff9a', w: 44 },
  { n: 'Super Rare', c: '#3aa0ff', w: 30 },
  { n: 'Epic', c: '#c04dff', w: 17 },
  { n: 'Mythic', c: '#ff3d6e', w: 6 },
  { n: 'Legendary', c: '#ffd23a', w: 2.5 },
  { n: 'Cosmic', c: '#ffffff', w: 0.5 },
];
