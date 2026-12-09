# Nova Clash

A neon sci-fi arena brawler, 3v3 and battle royale, playable in the browser. It's an original fan-made game in the hero-arena genre, with its own pilots, art, currencies and progression.

## Features
- **60 original pilots** across 7 rarities and 4 difficulty tiers. Each has a unique attack, Super, 2 Tech gadgets, 2 Traits and 8 skins.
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
  - In the claude.ai version, saves sync to the cloud, so you can sign in from any device, and there's a global leaderboard.
  - Elsewhere (GitHub Pages, opening the file directly), accounts are kept on that device.
- **Daily rewards:** a 7-day login streak calendar, a free supply drop every 4 hours, a first-win-of-the-day pod, a win-streak Glory bonus, and a pod meter (every 2 wins earns a pod).
- **Multiplayer:** shared online arenas when played as a claude.ai artifact (it uses the artifact `room` capability): live 3v3 arenas plus 3-pilot co-op Titan Raid squads. Remote pilots move with timestamped snapshot interpolation, so they glide smoothly even on uneven connections. If a link drops, the game reconnects by itself, and if the host leaves, another player takes over without resetting the match. A small HUD pill shows seats, who is hosting and link quality.
- **Quick chat:** keys 1–6 or the chat button. Bots talk back too.
- **Full 3D:** rendered with three.js. The arena is a floating platform in deep space, with real-time shadows, bloom and ACES tone mapping. It has neon-seamed metal floors, holes that open onto space, drifting asteroids and a ringed planet. Every pilot is a procedural 3D model built from its body, head, accessory and weapon. They walk, hover, recoil and flash on hits. The Titans are 3D war machines. Shots, sparks and explosions use instanced billboards, and aim cones and warning zones are painted onto the floor. Quality steps down by itself on slower devices; add `?gfx=2d` to the URL for the classic 2D renderer.
- **Presentation:** VS intros, KO-streak popups, hit-stop and slow-mo finishers, Super cast banners with camera punch, spawn beams, KO ghosts, level-up celebrations, a synthwave music sequencer and WebAudio SFX. Plays on desktop and touch.

## Build
```bash
python3 build.py   # concatenates vendor/three.js + src/*.js + src/style.css into index.html
```
Open `index.html` in a browser. Single file, no dependencies.

## Controls
WASD move · mouse aim · click attack · E / right-click Super · Q Tech · F Overdrive · Space auto-aim. On touch devices, use the twin sticks.

## Deploy
Every push to `main` deploys to GitHub Pages via `.github/workflows/pages.yml`. To turn it on: **Settings → Pages → Source: GitHub Actions**.
Online multiplayer only works inside claude.ai. The Pages build plays offline against bots.
