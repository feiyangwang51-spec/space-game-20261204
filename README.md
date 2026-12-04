# verge-survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/feiyangwang51-spec/space-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/feiyangwang51-spec/space-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Verge Survey** — an original space exploration game in plain static files. Pilot the survey skiff *Kestrel*: chart nine worlds before the storm front closes over the sector. Hold still inside a world's dashed ring to scan it; every world hides one discovery — a prospector's fuel cache, hull-grade forge metal, storm charts that tame the radiation Scar, skimmer rigs for the gas giant The Gasp, and a beacon that wakes a ninth world no chart carries. Trade survey data for fuel and repairs at Meridian Station, scoop the Gasp's clouds at a price to the hull, mind the drifting rocks, and beat the storm. Keyboard and mouse, no build step, no network.

## How it is put together

- `game/index.html` + `game/style.css` — the page and its frame.
- `game/src/sector.js` — the chart: nine hand-placed worlds, the station, the Scar, the rocks.
- `game/src/craft.js` — the Kestrel: thrust, drift, braking and collisions.
- `game/src/render.js` — the world on canvas: starfield, worlds, station, storm front.
- `game/src/hud.js` — the glass: resource bars, storm clock, discovery log, minimap, panels.
- `game/src/audio.js` — synthesized WebAudio sound: thrust, scan pings, discovery chimes.
- `game/src/game.js` — the survey itself: flight, scanning, discoveries, docking, scooping, win/lose.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output and writes `dossier.json`.

## Run it

```sh
node serve.mjs
# then open http://localhost:8123 — or open game/index.html directly.
# Hand the entry in with: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# Prove it winnable: open game/index.html?test=win in a browser and read the title.
```

Controls: **W/↑** thrust · **A D / ← →** steer · **S/↓** brake · **E** dock/undock · **M** mute.

---

<sub>Entered on [make.fun](https://make.fun/?ref=5t6y5pnc&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
