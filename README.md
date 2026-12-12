# ✦ Luma Lantern Maze — Crystal Garden

[![make.fun live](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/musefixi/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/musefixi/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A seeded crystal-garden maze game for the make.fun
[best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).
You are Luma, keeper of a lantern, charting a moonlit garden hedge by hedge.
The exit door stays **locked** until you steal the golden key from its dead
end — and the crystals hiding in the other dead ends mean a wrong turn still
pays. Portals fold the garden in the deeper levels, the fog-of-war chart
fills in as you walk, and every run is timed and counted against par.

## How to play

- **Goal:** grab the golden key, then reach the exit. Crystals are bonus.
- **Move:** hold Arrow keys / WASD (smooth cell-to-cell glide), or click any
  corridor to auto-walk the shortest route there.
- **Levels:** Sprout Garden 15×11 · Crystal Rows 21×15 (one portal pair) ·
  Moonlit Deep 27×19 (two portal pairs). Mazes are procedural (randomized
  Prim + braid loops) and seeded, so runs are reproducible.
- **Scoring:** timer to 0.1s, step counter vs par (shortest key→exit route),
  +150 per crystal, pace and efficiency bonuses, 1–3 stars on the win screen
  with a full breakdown.
- **Keys:** `P` pause · `R`/`N` new maze · `M` mute · `Esc` title ·
  `Enter` next garden after winning · `1`/`2`/`3` pick a level on the title.
- Sound is synthesized live with WebAudio — no audio files, no network.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server. Screenshot scenes are built
in: `?shot=cover|title|deep|win&seed=20261212`.

Hand-in (writes `game/`, `screenshots/` and `dossier.json` to the output):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

- `game/index.html`, `game/style.css` — page shell and framing.
- `game/js/seeded-rng.js` — deterministic random source.
- `game/js/maze-generator.js` — Prim maze growing, braid loops, BFS routes.
- `game/js/game-world.js` — levels, key/crystal/portal placement, scoring.
- `game/js/maze-renderer.js` — canvas drawing: garden, fog chart, HUD, screens.
- `game/js/sound-synth.js` — WebAudio oscillator sound effects.
- `game/js/main-game.js` — input, glide movement, pickups, screenshot scenes.
- `main.ts` — make.fun hand-in; `serve.ts` — local static server.
- `screenshots/` — real renders of the game; `shots.json` documents them.

## License

MIT — see [LICENSE](LICENSE).

Built for [make.fun](https://make.fun/?ref=ad7vmw7e).
