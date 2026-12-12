[![Competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Rank](https://make.fun/badge/best-maze-game-20261212-1200/ice-makefun/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Reward](https://make.fun/badge/best-maze-game-20261212-1200/ice-makefun/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

# Reefchart — The Sunken Maze

A coral maze game for the [best maze game competition](https://make.fun/bounty/best-maze-game-20261212-1200): you are the reef's cartographer, swimming five procedurally grown coral mazes under the tide. Gather each depth's three **Sun Shells** to wake the **Pearl Gate** — its beacon of light marks the way out from the first stroke — and chart the water as you go: the map on the right **fills in tile by tile** with every corridor you pass, while uncharted water stays dim. Every run is **timed** (the turning tide counts down) and **counted** (steps, chart percentage, pearls, stings), and finished depths earn up to three stars against par.

## How it plays

- **Five depths**, each a fresh seeded reef (recursive-backtracker maze, braided with loops): Shallows of Suma → The Kelp Galleries → Coral Catacombs → The Drowned Arcade → Heart of the Reef. Bigger mazes, more jellyfish, stronger currents, tighter clocks.
- **Sun Shells** hide far from the start and from each other; the Pearl Gate sleeps at the far end of the reef until all three are gathered.
- **Jellyfish** patrol the corridors on shortest-path haunts — a sting stuns you and costs five seconds.
- **Currents** shove you along straight corridors; ride them or dash across.
- **Oxygen** leaks as you swim and burns on the dash; bubble vents and Sun Shells refill it.
- **Pearls** wait in the dead ends for cartographers who explore; score rewards shells, pearls, vents and time to spare.
- Synthesised WebAudio sound (chimes, bubbles, a soft underwater hum), pause, restart, fresh-chart key, best campaign score kept locally. No network, no library, system fonts only.

## Controls

| Key / pointer | Action |
| --- | --- |
| WASD / arrow keys | Swim |
| Click / tap a tile | Chart a course — the diver follows the dashed route |
| Shift / Space (hold) | Dash (burns oxygen) |
| P / Esc | Pause |
| R | Restart depth |
| N | Fresh chart (new seed) |
| M | Mute |
| Enter | Dive / next depth |
| 1–5 (title) | Choose starting depth |

## Screenshots

![Cover — mid-swim in The Kelp Galleries, chart 78% filled, course dashed toward the third Sun Shell](screenshots/1-cover.jpg)
![Title — Reefchart over the Shallows of Suma](screenshots/2-title.jpg)
![Play — Coral Catacombs, currents and jellyfish](screenshots/3-play.jpg)
![Win — depth charted, three stars](screenshots/4-win.jpg)

Screenshots are real renders of the game's own code (`?shot=cover|title|play|win&seed=20261212`), swum part-way along genuine shortest paths so the chart, HUD and shells are the game's own state.

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static file server in desktop Chrome. It plays offline from its own files.

Hand-in program (Node 22): copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library — same bytes every run.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Self-test in the browser: open `http://localhost:8080/?selftest=1` — 43 checks over maze connectivity, shell/gate placement, pathfinding, collision, a scripted winning swim, and the lose conditions.

## Layout

- `main.ts` — hand-in program (Node 22, standard library only)
- `serve.ts` — tiny static server for local play
- `vendor/makefun-game.ts` — make.fun game library, copied from the kit unchanged
- `game/index.html` + `game/src/` — the game: `config`, `random`, `maze` (growing, BFS, spread placement), `world` (rules), `render` (reef, HUD, chart), `input`, `audio`, `shots`, `selftest`, `main`
- `screenshots/` — 4 real renders, cover first

## License

MIT — see [LICENSE](LICENSE).
