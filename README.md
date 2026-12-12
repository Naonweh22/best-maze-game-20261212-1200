# best-maze-game-20261212-1200

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Naonweh22/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Naonweh22/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Gloomchart** is an original lantern-lit maze game that runs entirely offline in a
desktop browser. Four drowned mazes, one lantern: the chart on the right fills tile by
tile as you walk, brass gates on the true route want brass keys hidden in dead ends,
drowned gems reward detours, violet wraiths hunt your lantern light and fold you back
to the entrance (+15s), and the green arch is the way out. Every run is timed and every
step counted against par.

## How to play

- **WASD / Arrow keys** — walk (**Shift** to hurry)
- **Click** a charted tile — walk there along seen corridors
- **Space** — chalk an ✕ mark · **M** — unfold the big chart
- **P / Esc** — pause · **R** — restart the depth

## Run it

```sh
node serve.ts
```

Then open <http://localhost:8080> in desktop Chrome. No build step, no network requests:
every script and sound is a file under `game/` (sounds are synthesised with WebAudio).

## Layout

- `game/index.html` — the page and canvas shell
- `game/src/config.js` — depths, tuning numbers and colours
- `game/src/maze.js` — maze generation, gates, keys, gems, wraith haunts, BFS routes
- `game/src/world.js` — run state, lantern fog, the filling chart, wraiths, scoring
- `game/src/render.js` — lantern-lit stone, chart panel, compass, HUD, overlays
- `game/src/input.js` — keyboard and click-to-walk
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/shots.js` — deterministic screenshot staging (`?shot=cover&seed=7`)
- `main.ts` — hands `game/` and `screenshots/` in and writes the dossier

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
