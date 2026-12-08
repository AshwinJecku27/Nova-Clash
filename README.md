# Nova Clash

A neon sci-fi arena brawler, 3v3 and battle royale, playable in the browser. It's an original fan-made game in the hero-arena genre, with its own pilots, art, currencies and progression.

## Features
- **40 original pilots** across 7 rarities and 4 difficulty tiers. Each has a unique attack, Super, 2 Tech gadgets, 2 Traits and 5 skins.
- **Modes:** Star Hunt, Core Rush and Uplink (3v3), Last Orbit (10-player shrinking-ring survival), Practice Bay.
- **Bots:** A* pathfinding, projectile dodging, aim leading and objective play. Their skill scales with your Glory.
- **Progression:**
  - Flux, Power Cores, Signal and Prisms
  - Nova Pods with evolving rarity
  - Power levels 1–11, with Tech (P7), Mods (P8), Traits (P9) and Overdrive (P11)
  - Starpath (free and premium tracks), Rank Road, daily shop and daily missions
- **Multiplayer:** shared online arenas when played as a claude.ai artifact (it uses the artifact `room` capability).
- **Presentation:** procedural cartoon art, VS intros, KO-streak popups, a synthwave music sequencer and WebAudio SFX. Plays on desktop and touch.

## Build
```bash
python3 build.py   # concatenates src/*.js + src/style.css into index.html
```
Open `index.html` in a browser. Single file, no dependencies.

## Controls
WASD move · mouse aim · click attack · E / right-click Super · Q Tech · F Overdrive · Space auto-aim. On touch devices, use the twin sticks.

## Deploy
Every push to `main` deploys to GitHub Pages via `.github/workflows/pages.yml`. To turn it on: **Settings → Pages → Source: GitHub Actions**.
Online multiplayer only works inside claude.ai. The Pages build plays offline against bots.
