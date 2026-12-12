# Nova Clash

A neon sci-fi arena brawler, 3v3 and battle royale, playable in the browser. It's an original fan-made game in the hero-arena genre, with its own pilots, art, currencies and progression.

## Features
- **60 original pilots** across 7 rarities and 4 difficulty tiers. Each has a signature attack and Super, 2 Tech gadgets, 2 Traits and 8 skins.
- **Signature kits:** every pilot has a named attack and Super with its own mechanics, so no two play alike.
  - Attack twists include curving, converging, zig-zag and helix paths; accelerating or growing shots; echo volleys and an empowered every-third shot; bounce boosts and splits; burn, slow, mark (+15% damage taken), shock, leech, pull, execute, ammo refunds, fire patches and gas clouds.
  - Super twists include splitting or ricocheting barrages, double dashes, dash slashes, leaps that leave fire or rock rings, lobbing and twin pylons, fanned and repeated lasers, black holes that stun or burst into seekers, starfall and ring strikes, spike walls, and rewinds that reload or shield.
  - Each pilot's shots have their own shape (stars, diamonds, hexes, crescents and more), and the pilot screen and Super banner show the signature names.
  - Everything follows from the pilot and the shot seed, so online clients replay identical shots.
- **Animation:** attacks have their own moves (melee swings, overhead throws, braced beams, rattling bursts, spread kick-back, spin throws, two-hand casts and shoves). Supers have a crouch-and-burst power pose with a glow. Each body type has its own gait: heavy pilots stomp and kick up dust, slim ones bounce, beasts prowl low and floaters drift and bank.
- **Smooth play:** MSAA with half-resolution bloom, a capped pixel ratio, a frame-rate governor that trades render resolution before quality, floor decals that redraw only when something is on them, cached VS-intro figures and menu portraits (no per-frame GPU readbacks), and swept projectile hits so fast shots never skip a target on a slow frame.
- **Modes:** Star Hunt, Core Rush and Uplink (3v3), Last Orbit (10-player shrinking-ring survival), Titan Raid (co-op boss fight) and Practice Bay. 31 maps.
- **Titan Raid:** you and 2 bot allies take on a giant Titan with 3 phases: bullet rings, spirals, aimed volleys, telegraphed slams, sweeping lasers and summoned spawns. Each win upgrades the next Titan (Mk.1, Mk.2, …), and there are 5 Titan designs.
- **Bots:** A* pathfinding, projectile dodging, aim leading and objective play. Their skill scales with your Glory.
- **Progression:**
  - Flux, Power Cores, Signal and Prisms
  - Nova Pods with evolving rarity
  - Power levels 1–11, with Tech (P7), Mods (P8), Traits (P9) and Overdrive (P11)
  - Starpath (free and premium tracks), Rank Road and daily shop
  - Daily missions: 3 a day from a pool of 18, with a bonus pod for finishing all 3
  - Pilot Mastery: 10 tiers per pilot (Bronze → Gold → Nova Master), each with a reward
  - Trophies: 30 achievements, each with a reward
- **Accounts:** sign in with a username and password to keep your progress.
  - Saves are encrypted in the browser with a key made from your password (PBKDF2 → AES-GCM). The password itself is never stored or sent.
  - The same account works everywhere: GitHub Pages, phones, any browser and claude.ai. Sign in on a new device and your progress is there.
  - The encrypted save is stored as retained messages on the same public relays multiplayer uses (every relay that's up gets a copy), plus the artifact's own database inside claude.ai. No server of our own is needed.
  - Every signed-in device keeps a copy too, and puts it back if a relay loses its data.
  - Live sync: progress made on one device shows up on your other signed-in devices within seconds. If two devices both made progress apart, the one with more matches played wins.
  - Global leaderboard from every device. Names are reserved in the cloud, so two players can't share one.
- **Daily rewards:** a 7-day login streak calendar, a free supply drop every 4 hours, a first-win-of-the-day pod, a win-streak Glory bonus, and a pod meter (every 2 wins earns a pod).
- **Multiplayer anywhere:** live 3v3 arenas and 3-pilot co-op Titan Raid squads work on GitHub Pages, phones, any browser and inside claude.ai.
  - Players meet through free public MQTT-over-WebSocket relays (EMQX, HiveMQ, Mosquitto). The game talks to several at once and merges what it hears, so one relay going down doesn't stop a match.
  - Inside claude.ai, if the relays can't be reached, it falls back to the artifact `room` capability.
  - **Private squads:** friends who type the same code on the Online screen get their own arenas.
  - Remote pilots glide smoothly thanks to timestamped snapshot interpolation. Dropped links reconnect by themselves, and if the host leaves, another player takes over without resetting the match.
  - URL options: `?net=relay` or `?net=room` to force a transport; `?relay=wss://your-broker/mqtt` to use your own broker.
- **Parties:** squads of up to 3.
  - Create a party from the home screen. Invite anyone online with one tap, or share the 5-letter party code.
  - Your party mates stand next to your pilot on the 3D lobby island, with name tags showing who's leading and who's ready.
  - The leader picks the mode and presses Play. Members press Ready. The whole party drops into the same arena on the same team, with strangers and bots filling the other seats. Party mates have gold ♦ nameplates in matches.
  - The party stays together between matches. The leader can kick players, and if the leader leaves the next member takes over. Open `?party=CODE` to join a party straight from a link.
- **Online hub:** see everyone online, in base or playing, with search.
  - **Friends:** shows who's online right now, lets you join a friend's party, and lets you hop into a friend's match when it has room.
  - **Recent:** pilots you met in online matches.
  - **Profiles:** a card for each player with their pilot, Glory, rank and status, plus Invite, Add friend and Block.
- **Chat:** party and global chat with quick phrases, unread badges and message previews.
  - There's a profanity filter, rate limiting and a block list. Global chat can be turned off in Settings.
- **Quick chat:** keys 1–6 or the chat button. Bots talk back too.
- **Full 3D:** rendered with three.js, with real-time shadows, bloom and ACES tone mapping.
  - **Camera:** a wide tactical view shows the whole arena width on desktop. The mouse wheel zooms.
  - **Pilots:** chibi sci-fi robots with big heads, blinking LED eyes that squint when firing, arms that hold the weapon, chunky boots and ink outlines with a rim glow. They walk, bob, glance around, recoil, pop when knocked out and spring back in on respawn. Each limb is baked into a single mesh, so they're cheap to draw.
  - **Art direction, "toybox planetoids":** everything is cel-shaded with ink outlines, so pilots, maps and menus share one cartoon look under a starry sky.
  - **Biomes:** each mode has its own floating moon: Meadow Moon, Mint Comet, Frost Moon, Ember Dunes, Forge Moon (with lava cracks) and Training Moon. Each has its own turf, flora, crystal colour and lighting.
  - **Maps:** grassy turf with blades, flowers and pebbles, mossy boulders, crates and mushrooms as walls, glowing crystal clusters, and swaying puffball flora you can see through when you hide in it. Arenas float over dirt cliffs with mini islands drifting below.
  - **3D lobby:** your selected pilot stands on a floating island in the current mode's biome. Tap it to make it hop, spin and fire. The title screen and the other menus use the same living scene.
  - **HUD:** glass panels, team rosters with health rings beside the score, a player card (HP, ammo, Super), a minimap with a view frame, redesigned action buttons and styled touch sticks.
  - **Floor effects:** aim indicators, zones, telegraphs, mines and storm rings are drawn as anti-aliased shapes on the GPU (signed distance fields), so their edges stay crisp at any zoom and they cost two draw calls in total.
  - **Aiming:** the aim cone, line and lob target fade in, follow the stick smoothly and have an animated dashed centre line. On desktop a crosshair shows your ammo pips and reload, kicks when you fire and turns red over a foe.
  - **Camera and movement:** the camera follows with critical damping, looks ahead toward your aim, and shakes smoothly. Pilots accelerate and turn smoothly, and slide along walls instead of sticking.
  - **Health bars:** they ease to their new value, and lost health lingers as a pale chip that drains away after a moment.
  - Quality steps down by itself on slower devices. Add `?gfx=2d` to the URL for the classic 2D renderer.
- **Starfall Skirmish:** a 3v3 mode where the first team to 12 takedowns wins, under meteor showers. Strike points are marked on the floor before each impact. Every client works out the same meteors from the shared clock and map seed, so it plays online with no extra network traffic.
- **Jump pads:** each map has mirrored launch pads that fling pilots over walls and gaps. Animated chevrons on the floor show where you'll land.
- **Emotes:** quick chat (keys 1–6) makes your pilot wave, fist-pump, flail, laugh, facepalm or spin-jump, and other players see it. Your pilot in the lobby breaks into emotes on its own too.
- **Weather:** each biome has its own drifting particles: fireflies, sparkles, snow, embers and ash, plus shooting stars over Twilight Moon. The lobby island gets the weather of the selected mode too.
- **Sound:** sounds are panned left or right and muffled with distance. Explosions dip the music. Each mode's battle theme is in its own key and adds a lead melody when the match gets close. Music muffles while you're knocked out. Other cues include a heartbeat on low health, footsteps, rustling in bushes, a ticking clock in the last 10 seconds, crit dings and jump-pad sounds.
- **Visual polish:** a colour grade folded into the final render pass adds edge chromatic aberration, contrast and saturation, a vignette, a red pulse when you take damage, desaturation while knocked out and a white punch on Supers. Explosions and Supers light up the arena on High quality. Explosions leave scorch marks, projectiles leave light trails, and quick hits on one target stack into a single growing damage number. Each pilot's weapon has its own pitch and tone. Shaders compile while the arena loads, so the first explosion doesn't stutter.
- **Ambience:** each biome has a quiet background sound: wind on Frost Moon, crackling embers, a forge hum, night insects or cosmic twinkles. Bushes jiggle when a pilot you can see pushes through them.
- **Match moments:** the kill feed shows both pilots' faces, with a gold rim on your own takedowns. Badly hurt pilots trail smoke. At the final whistle the camera pushes in while the winners cheer and the losers facepalm.
- **Toy debris:** knocked-out pilots burst into tumbling 3D blocks in their colours; crystals shatter into gem shards and crates into bits that bounce and settle (or fall off the edge).
- **Arena finish:** softer shadows on High, bevelled floor slabs with painted colour variation, and crystals that pulse and glint.
- **Arena previews:** every mode card shows a small floating diorama of the arena it will load, and the loading screen reveals it with the arena name.
- **Tilt-shift:** on High quality the far and near edges of the view soften slightly, like a photo of a tabletop model.
- **Living grass:** thousands of 3D grass tufts sway in the wind and part around pilots as they walk through (Medium and High quality).
- **Super cinematics:** anime speed lines rush in on the caster and the pilot bursts out of the super banner.
- **Impact frames:** landing a takedown flashes a split-second two-tone manga panel (off when screen shake is off).
- **Living sky:** twinkling stars, a drifting nebula, a turning ringed planet and a little moon in orbit.
- **Beat-synced neon:** the floor's neon, jump pads, crystals and bloom pulse on the music's kick drum.
- **Spree flames:** a pilot on a takedown streak wears a crown of cartoon flame that grows with each takedown and turns pink-hot from four.
- **Team rim light:** each pilot's edge glow leans toward their team colour, so friend and foe read at a glance.
- **Match intro swoop:** during the countdown the camera starts high above the arena, swung round, and glides down onto your pilot.
- **Victory confetti:** winning fires three volleys of 3D confetti up around your pilot.
- **Home searchlights:** two beams sweep the sky behind your pilot on the home screen, pulsing with the music.
- **Reactive world:** shots chip little 3D bits off walls and crystals, bushes shed petals as pilots push through, and jump-pad flights leave a glowing comet tail.
- **God rays:** soft slanted shafts of light drift across the arena and swell with the music (Medium and High quality).
- **Respawn and takedown bursts:** badly hurt pilots spit electric sparks; respawning pilots land in a flash of light, rings and shards; your takedowns send a gold shockwave across the floor; a pilot with super ready is circled by gold sparks.
- **Instant load:** a pure-CSS splash paints in well under 100 ms while the game boots behind it; fonts load without blocking.
- **Fast menus:** each pilot portrait is rendered once and reused at every size; grids paint progressively and all pilots pre-render while you idle on the home screen, so Pilots opens in ~25 ms instead of ~2 s.
- **Lighter menu backdrops:** the dimmed 3D world behind sub-screens renders at half rate, and the match launch hold is shorter.
- **Smarter bots:** they lead their shots with a proper intercept, focus fire with teammates, fight back against whoever is hitting them, protect hurt allies, kite shorter-range pilots, back off while reloading, check bushes where they last saw you, sidestep when you line up a shot, retreat when outnumbered, use dash/leap/blink supers to escape, stick with their team and unstick themselves from walls.
- **Daily Mutator:** a rotating rule-twist each day (Supercharged, Glass Cannons, Hyperdrive, Bottomless Mags, Vampire Void, Long Shot, Juggernauts). Toggle it above the Play button for bot matches; +30% Flux and +15% XP while it's on.
- **Stall-free launch:** the arena is built and its shaders compiled behind the loading card, so the match never freezes after it appears.
- **Power orbs:** in bot matches (Star Hunt, Core Rush, Uplink, Starfall Skirmish) a glowing orb drops near the middle every ~13 s: Repair (+45% health), Super Charge (+50% super), Hyperspeed or Damage Up (5 s). Bots go for them too.
- **Results breakdown:** animated damage bars for every pilot plus Most damage / Most takedowns / Most supers badges.
- **Eliminated-by card:** while respawning you see who got you, their pilot and how much health they had left.
- **Hit markers:** an X pops on your crosshair when damage lands; gold on crits, red on takedowns.
- **Final seconds + overtime:** the last five seconds count down in huge numbers, and a tied Star Hunt or Starfall Skirmish bot match goes to 30 s of overtime where the next takedown wins.
- **Duel mode:** 1v1 against a slightly sharper rival bot on a compact Rose Quartz Moon arena. First to 3 takedowns wins, with overtime if it's tied at the buzzer.
- **Shutdown / Revenge:** end an enemy's 3+ streak for a SHUTDOWN! callout, or take down whoever last eliminated you for REVENGE!
- **New missions:** Win 2 Duels, Grab 4 power orbs, Win 2 matches with the Daily Mutator on.
- **Pilot of the Day:** each day one locked pilot is free to try at Power 7 in a bot match, from the banner on the Pilots screen. You still earn Flux and XP; Glory and mastery stay with your own pilots.
- **News ticker:** a scrolling strip on the home screen shows today's Mutator, Pilot of the Day and new features; tap one to jump straight there.
- **Practice DPS meter:** Practice Bay shows live damage per second and total damage while you test a pilot.
- **Bot difficulty:** Settings → Bot matches lets you pick Auto (scales with Glory), Chill (-25% Flux), Tough (+15%) or Brutal (+30%).
- **New trophies:** Duelist and Undefeated (Duel wins), Orb Hoarder (power orbs), Brutal Truth (beat Brutal bots), Mad Scientist (Mutator wins).
- **Orbs on the minimap:** power orbs pulse on the minimap so you can race for them.
- **Swarm Siege:** co-op PvE with 2 bot allies. Hold the line against 8 escalating waves (a Champion arrives on waves 4 and 8), heal up between waves, and don't run out of the team's 8 shared lives.
- **Trails:** six cosmetic trails in the Shop (Comet, Ember, Stardust, Sakura, Void Rift, Prismatic) stream behind your pilot as you move. Some bots show off trails too.
- **Takedown effects:** five cosmetic eliminations in the Shop (Party Popper, Thunderclap, Gem Burst, Black Hole, Supernova). Some bots use them too.
- **Titan Orb:** a rare golden power orb (1 in 10) turns you into a giant for 8 seconds: bigger, +35% damage, a 40% heal and a golden aura.
- **Smoother matches:** pilot models are baked once and shared, portraits are pre-baked behind the loading card, and particle/colour code no longer churns garbage, so mid-match hitches dropped from up to 250 ms to under 35 ms.
- **Smarter bots:** fixed a bug that made fighting bots wander to random points instead of holding their fighting range.
- **Game feel:** red arcs point at whoever is shooting you, struck pilots get shoved by hits, your view kicks back with each shot, consecutive hits rise in pitch, takedowns land with a tiny freeze-frame, and firing on empty gives a buzz and shakes the ammo bar.
- **Weapon VFX:** every weapon family now leaves the barrel and lands its own way: shotgun sprays, sniper streaks with shock rings, ember licks, forked arc crackles, spinning seeker shards, rolling ripples and crescent slashes.
- **Super identities:** every super stamps its own glyph on the floor in the caster's colours: barrage crosshairs, dash chevrons, strike reticles, heal crosses, turret hexes, laser lances, singularity spirals, snowflakes, starbursts and more.
- **Match-end animation:** winners keep bouncing with weapons pumped skyward and losers slump with heads down through the whole finish, instead of a single quick gesture.
- **Bots v3:** teammates swing around a shared target for crossfire angles, sharp bots lie in wait in bushes, area supers are saved for packs and aimed at the middle of them, and bots step out of telegraphed strikes and hostile fields.
- **Audio:** hit confirms now sound like the weapon (pellet ticks, heavy-round thunks, flame sizzles, arc buzzes, wave thumps) and every super kind layers its own motif over the cast sweep: laser rise, singularity drop, healing chord, crystal chime, whoosh, shield hum and more.
- **Phone layout:** a dedicated compact layout for phones held sideways (2-column icon nav, slimmer header and play bar, repositioned supply drop and mutator chip), plus portrait fixes; an automated overlap audit now shows no colliding buttons on PC or phones.
- **Steadier online play:** a player who drops and reconnects now hands the match back to the stable host instead of forcing a host switch (tested under 180 ms jitter and 25% packet loss, with reconnects and real host hand-offs).
- **Fairer progression:** Nova Pods now guarantee a new pilot within 10 pods (each miss raises the odds), two losses in a row arm a comeback shield that stops the next loss from costing Glory and pays +40 Flux, and the Core cache now pays the 300 Cores it promises.
- **Balance pass:** 13 pilots tuned toward their role's average: Spectra, Echo, Nova, Marlin, Moth, Nimbus, Drift, Rook, Vega, Atlas and Krag up; Pulsar and Quasar down.
- **Online bot fixes:** bots now appear for every player and fight properly in online matches (host updates could be silently rejected by the room, and online bots had a broken skill value that left them brain-dead); a backgrounded host tab no longer freezes the match.
- **Bot AI polish:** Last Orbit bots break nearby crates instead of idling, bots with nothing to do head toward the last-seen foe, and short-range pilots close in from further out.
- **Destructible walls:** supers (blasts, dashes, lasers, leaps) now shatter cover into flying 3D rubble with dust and a heavy crunch; online, the host owns which walls fall and everyone's map stays in sync (even through host hand-offs).
- **Shockwaves:** supers, big explosions and shattered walls send a refractive ripple across the screen (folded into the final colour pass, so it costs no extra full-screen render).
- **Battle scars:** blasts, takedowns and shattered walls leave lasting scorch marks and rubble on the arena floor for the rest of the match.
- **Final Surge:** the last 30 seconds of every timed match turn the arena to sunset fire, with embers rising off the turf, edges pulsing to the beat, and Supers charging 50% faster for a big finish (works online too).
- **Orbital Cache:** past the midpoint of every timed match a supply pod streaks down from orbit on a targeting laser, smashes cover where it lands, and opens on a golden beacon. The first pilot to reach it is OVERCHARGED: full Super, a big heal, and 10 s of bonus damage and speed. Bots race for it and dodge the impact; there's a minimap star and an edge arrow; it's fully synced online.
- **Arena Forge:** a map editor (on the mode screen). Paint walls, bushes, crystals and pits on a team arena; every stroke is mirrored four ways so both sides stay fair, and the spawns and objective circle stay clear. Save up to 8 arenas, share them as a short code, paste a friend's code, and play them vs bots in Star Hunt, Skirmish, Core Rush or Uplink (friendly: no Glory).
- **Pings:** press G (or click/tap the minimap) to mark a spot for your team: GO HERE, ATTACK near a foe, or GRAB IT at the Orbital Cache. Teammates get a 3D marker, a label, a minimap blip and an edge arrow. Pings reach human teammates online, and bot teammates head to the spot.
- **Featured arenas:** the Forge ships with six hand-built arenas (Labyrinth, Crystal Garden, Void Rift, Bush Jungle, Twin Forts, Open Skies) to play straight away or remix.
- **New pilot, TESSER:** a Controller whose Super, Tesseract Gate, tears open two linked portals and steps through with a blast. For 6 seconds any teammate (bots included) can warp between the portals. TESSER is free to try from the Pilots screen until you unlock them. Works online.
- **Cloud shadows:** soft cloud shadows drift across the turf and grass on medium and high graphics.
- **Death cam:** when you go down, the camera swings over to whoever got you, marks them with a crimson lock-on ring, then returns before you respawn.
- **Blast ripples:** explosions send a visible ring rolling through the turf, flattening the grass as it passes.
- **Finale camera:** the moment a match is decided the camera sweeps low around your pilot and pushes in during the slow-mo.
- **Time of day:** some matches play at Golden Hour or under a Neon Night, with their own lighting and colour grade (shown on the VS card).
- **Night fireflies:** Neon Night arenas fill with blinking fireflies; Golden Hour drifts with warm sun motes.
- **Night storms:** Neon Night arenas get forked lightning strikes that light up the whole arena, leave a scorch mark and roll thunder (cosmetic).
- **Long shadows:** at Golden Hour the sun sits low and every wall and pilot throws a long shadow.
- **Ambient sound by time of day:** rain hiss and crickets on Neon Night with real rolling thunder, a warm breeze and birdsong at Golden Hour.
- **Hurt animations:** pilots under 30% health limp and slump; at critical health they short out with sparks.
- **Smoother starts:** shaders are pre-warmed for the exact variants the game draws, and the auto-quality step-down compiles in the background instead of freezing the match.
- **New pilot, CORSAIR:** an Assassin whose Super, Comet Grapple, fires a glowing chain that stuns the first foe it catches and reels them right in.
- **Scoreboard:** hold Tab, or tap the score bar on touch, to see every pilot's takedowns, downs, damage and who has a Super ready.
- **Music styles** — each mode has its own groove and chord progression, and Golden Hour / Neon Night matches get their own warm or synthwave themes.
- **Warp Gates** — most arenas now have a linked pair of portals on opposite flanks; step in to come out the other side. Bots use them too, and the minimap shows the link.
- **Footsteps** — your steps now sound different on grass, snow, sand and metal decks.
- **Haptics** — on phones, hits, KOs, takedowns, Supers and wins give a short buzz (can be turned off in Settings).
- **Warp trick shots** — shots that fly into a Warp Gate come out of its twin.
- **Comet Ball** — new 3v3 mode against bots: grab the comet, carry it or kick it into the enemy goal; first to 3 goals wins.
- **Hit registration online:** the shooter's screen decides. When your shot, blast or Super lands on what you see, the hit goes straight to the player (or, for bots and the Titan, the host) who owns that target, and they apply it. Nothing is counted twice or lost to lag. The target's health bar drops on your screen right away, before their reply comes back. Hits are re-sent for a short while, so dropped packets don't lose them. A hit is only refused if the target was nowhere near where you saw it. New shots and hits go out as soon as the send-rate limit allows.
- **Neon arenas:** every mode has its own neon palette (Neon Foundry, Plasma Core, Cryo Relay, Solar Furnace, Titan Forge, Void Rift, Crimson Arena, Bio Hive, Hyper Pitch, Sim Grid) with PBR materials, environment lighting, glowing circuit floors and armored walls.
- **Combat VFX:** shots carry real light across the floor and walls, leave longer hot trails, light the ground on every hit and muzzle flash; pilots glow with a team light pool and rim light.
- **Neon hangar UI:** the lobby is a mirror-dark hangar with a holo pedestal and halo gate; menus use smoked-glass panels, slanted glowing buttons and Orbitron type; the in-match HUD, VS intro and action buttons match.
- **Look:** bright cartoon arenas with cinematic lighting, lens streaks, glowing projectiles and broadcast-style callouts.
- **Cinematics:** arena flyover intros, letterboxed supers and finales, a pod-opening cutscene and stadium floodlights.
- **Elements:** every pilot's attacks and supers carry their element (fire, ice, lightning, void, light, toxic, kinetic) in flight, on impact and in a super pillar.
- **Arenas:** energy falls pour off every edge, team spawn bays, neon rim posts, giant floating crystals and live jumbotrons showing the score. Starpath has a Claim All button with a reward summary.
- **Nova Pods:** the pod warps in through a portal and slams down. Each tap cracks it with squash, tilt and a floor segment lighting up, and it can evolve with lightning and a rarity ladder. It then charges up, drinking in light while beams leak through the cracks, and shatters into tumbling shards. Reward orbs fly to face-down cards that flip one by one, best last, with a NEW PILOT spotlight, count-up numbers, Skip, and Open next. **Pilots:** search, filters by owned/locked/upgradable/favourites/role/rarity/element, 8 sort orders and group-by sections.
- **Match director:** pilots drop in from orbit with landing slams (at the start and on every respawn). Your takedowns trigger a kill cam that leans toward the fall with a dutch roll and slow-mo, plus elimination cards that escalate through DOUBLE, TRIPLE and RAMPAGE with crowd cheers. A broadcast lane calls FIRST BLOOD, lead changes, TIED UP, COMEBACK, MATCH POINT and FINAL 10 SECONDS. The deciding blow freezes on a GAME!/TIME! stamp before the victory sweep.
- **3D Nova Pods + sound:** the pod is now a real 3D toon model on the lobby island: ink outline, hex plating, glowing studs and gem, thruster feet, cracks that glow through the shell, an inner light and a 3D tap meter. Audio is about 30 dB louder through a new mix bus (compressor, makeup gain, limiter), with a sub-bass punch layer on shots, hits, kills, blasts and supers. It also plays on iPhone with the silent switch on.
- **Action camera:** low, close chase view where walls and bushes tower around you and turn see-through when they block a pilot; Classic camera in Settings (C in a match). Attacks come from the weapon itself: muzzle blasts, slash ribbons, throw arcs and cast sigils.
- **Skins:** a Skins view in Pilots shows every pilot's wardrobe with collection progress; reward cards from pods are now 3D.
- **Leaderboard:** podium for the top three, tabs for Glory, Wins, Takedowns and your own pilots, search, and your rank pinned with the gap to the next spot.
- **Look & camera:** neutral tone mapping, biome white balance, split-tone grade, clarity, cel rim and toon specular on pilots, ribbon trails and richer impacts; floor decals always draw above grass. The chase camera orbits a full 360° with the mouse alone (cursor at a screen edge, two-finger trackpad swipe, middle-drag), swings toward off-screen attackers, frames fights adaptively and has a Recenter button. Starpath is endless with a Prism track per 30-tier season; retired cosmetics and capped Starpath XP are paid back through a claim screen on launch.
- **Icons:** every icon is baked at launch into a glossy, top-lit, rim-lit image with a colour halo and sparkles on valuables. Filter chips wrap instead of running off the edge, and the phone Online screen stacks cleanly.
- **Elements:** every pilot fights with one of 7 elements. Hits leave a visible status; a second element sets off one of 28 named reactions (same-element overloads included), and every team mix of 2-3 elements forms its own named Resonance with stat bonuses and aura sigils.
- **Icons:** clean neon line icons with a white-hot core and soft glow.
- **Pilot kits:** all 62 pilots have a quirk passive, rival, signature reaction, homeworld, tip, takedown/victory lines, mastery titles, element trace and spawn entrance, plus their own trail, impact, muzzle and takedown effects and body details (emblem, prop, eyes, proportions, element glow) that re-tint with every skin.
- **War zone:** broken cover regrows, Supers smash cover where they land, heavy pilots crack the floor, and every match rolls its own battlefield events (Ion Storm, Tectonic Shift, Orbital Barrage, Crystal Bloom, Gravity Well, Supercharge). The arena cam frames you and your nearest foe, leads toward your aim, widens for long-range pilots and never turns on its own.
- **Loading screens**: match deploy card (pilot portrait, element, quirk, mode objective, map preview, tips, staged progress) and an animated boot screen
- **Home screen**: flip pilots with arrows or ←/→, element/quirk/mastery at a glance, element aura on the stage, map shown on the mode button, Enter to play
- **Camera v3**: 6x steadier aim in close fights, no zoom pumping, supers no longer skew your controls · **Heals charge Super**: healing teammates fills your Super
- **Core Rush bots**: chase down carriers hiding at the back with 10+ cores, guard their own carriers, no more camping mid
- **Match briefing**: 8-second line-up screen with every pilot's element and quirk, both teams' Resonance and reaction combos · **Overdrive** now overcharges your main attack and Supers
- **Menus**: settings in section cards, Rank Road progress + Claim all, Trophies summary + Claim all, shop refresh timer, leaderboard duplicate fixed
Online: delta-encoded relay, leaner bot sync and a live pre-match briefing
3D energy layer: every shot has a solid glowing core, supers erupt with real 3D columns, rings, domes and crystals
Rift Augments: every match you draft 3 of 18 run-changing upgrades — twin fire, chain sparks, super echoes, death novas and more
Legendary augments: orbiting Star Halo, Thunderhead lightning, Phoenix Core rebirth
Augment Fusions: pair augments for named power spikes; read enemy builds on their nameplates
Swarm Siege is now a roguelike: a Rift draft every wave, Legendaries on waves 4 and 7
Polish pass on Rift drafts
Rift Codex: collect all 21 augments and 10 fusions, with 5 new trophies
Rift onboarding in the briefing, news ticker and loading tips
Legendary auras: see a Thunderhead cloud or Phoenix embers on a pilot
New daily mutator: Rift Storm (six drafts a match)
Rift drafts: one reroll per match
Rift Shards: a contested bonus draft lands mid-arena
- 8 new Rift Augments incl. the Colossus Legendary; 3 new fusions (Cryo Arc, Wildfire, Titanforge)
- 4 new arena events (Blood Moon, Hyperspeed, Meteor Shower, Rift Surge) with live event timers and screen tint
- 5 Cursed augments (Berserker, Overclock, Gambler, Blood Pact, Martyr): big power with a catch
- NEW MODE Rift Gauntlet: a roguelike run of duels. Augments carry over, draft one per win, Rift Champions every 5th round, 3 lives, milestone pods, trophies
- Rift Gauntlet routes after each win: Elite Rival (bonus draft), Safe Harbor (+1 life), Rift Cache (twist round, +Flux)
- Clear visual feedback for every new augment (Gambler jackpot rolls, Thorns spikes, Frost shards, Berserker aura)
- Leaderboard ★ Gauntlet tab: best Rift Gauntlet run per pilot
- Draft cards show a NEW badge for augments missing from your Codex
- Rift Champions now fight with boss mechanics: Stormcaller lightning, Juggernaut slams, Bloodfury rage
- Rift Gauntlet screens fit phone landscape
- Daily Rift Run: a seeded daily Gauntlet, same starting augment for everyone, Super Pod for 3 clears
- 2 new Legendaries: Singularity (Super black holes) and Chrono Loop (health rewind) + fusions Event Horizon and Infinite Loop
- Singularity black holes draw a swirling vortex on the arena floor
- Picking a Cursed augment gets its own dramatic feedback
- RIFT DASH: every pilot can dodge-hop (Shift / » button) with brief invulnerability; bots sidestep incoming shots
- 3 Rift Dash augments (Quickdraw Step, Afterimage, Phase Runner) + Warp Drive fusion
- Bots use Rift Dash tactically (escape when low, pounce on weak foes); Untouchable dodge trophies
- One-time 'The Rift Is Open' season splash introducing augments, Gauntlet, Rift Dash and arena events
- Results highlight the pilot with the most dodges
- Augment Sets: collect 3 Offense/Defense/Mobility/Elemental/Super augments for a set bonus; draft cards show progress
- HUD shows augment set progress
Rift Merchant: earn shards in the Gauntlet and spend them on extra lives, bonus drafts or curse purges
Rift Titan: every 10th Gauntlet round you and two augmented Rift Echoes face the Rift Titan, which tears singularity strikes at you
Completed Augment Sets now glow around your pilot, and hype pop-ups stack neatly instead of overlapping
Run Recap: ending a Gauntlet run shows your damage, takedowns, dodges, champions and titans slain, and the sets you completed
Match briefing: Titan dossier with health, phases and attacks; every pilot card shows its augments; Gauntlet rules shown correctly
Rival personalities: Gauntlet rivals taunt you in speech bubbles (cocky, stoic, hype or mystic) and leave a parting quote when beaten
Home screen: a glowing Rift Gauntlet button starts a run in one tap and shows your daily run progress
Augment Evolution: in the Rift Gauntlet, drafting an augment you already own evolves it to tier II (15 augments can evolve)
Codex now lists every Evolution; new Evolutionist trophy; Rift splash and news ticker cover the Titan, Merchant and Evolution
Augment Lab: in Practice Bay, press L or tap the Lab button to equip any of the 39 augments and test it
Rift Omens: from round 3, Gauntlet rounds can be warped by Glass Arena, Rift Storm, Lucky Stars, Ricochet Field or Rift Flux for +30% Flux
Rift Hall: your five best Gauntlet runs with pilot and build; the active omen or twist now shows under the match clock
Five new augments, one per set: Executioner, Overflow, Static Charge, Capacitor and Slip Guard (44 total)
Five new Augment Fusions for the new augments: Reaper, Dynamo, Tempest, Aegis and Phantom Guard (21 total)
Nemesis: the rival who knocks you back returns two rounds later for a revenge match worth +2 shards; Gauntlet runs now open with a starter draft
Rift Heat: reach round 5 to unlock Heated runs and round 10 for Inferno, with tougher rivals and up to 2x Flux
Titan Raid now has Rift Drafts too: you and your allies draft augments mid-fight against a tougher Titan
Titan Rush: a five-Titan boss gauntlet with drafts between fights
Void Wraith: neutral mid-match boss in 3v3 modes with a team-wide Void Blessing
Back to a clean arena shooter: Rift augments, dash, Wraith and Gauntlet modes removed
- **Realism overhaul**: low arena camera, armoured PBR pilots, and a grounded world (sky, rolling hills, trees, boulders, perimeter walls, natural sunlight) replacing the space void
- **Breakable walls**: every wall and crystal has HP; every shot and blast chips it, cracks spread across it as it weakens, and it shatters into tumbling rock fragments and dust
- **Settings:** graphics quality (Auto, Low, Medium or High), screen shake, damage numbers, weather and an FPS counter.
- **Presentation:** VS intros, KO-streak popups, hit-stop and slow-mo finishers, Super cast banners with camera punch, spawn beams, KO ghosts, level-up celebrations, a synthwave music sequencer and WebAudio SFX. Plays on desktop and touch.

## Build
```bash
python3 build.py   # concatenates vendor/three.js + src/*.js + src/style.css into index.html
```
Open `index.html` in a browser. Single file, no dependencies.

## Controls
WASD move · mouse aim · click attack · E / right-click Super · Q Tech · F Overdrive · Space auto-aim · mouse wheel zoom. On touch devices, use the twin sticks.

## Deploy
Every push to `main` deploys to GitHub Pages via `.github/workflows/pages.yml`. To turn it on: **Settings → Pages → Source: GitHub Actions**.
The Pages build includes online multiplayer through the public relays. Share the link and play together.
