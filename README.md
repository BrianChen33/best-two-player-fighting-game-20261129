# Neon Rooftop Rumble

An original two-player fighting game on one keyboard, built for the make.fun
bounty **best-two-player-fighting-game-20261129-1200**.

Two original fighters — **Volt** (cyan, the Static Striker) and **Ember**
(orange, the Furnace Brawler) — duel on a rain-slick neon rooftop at night.
Best of 3 rounds, 60 seconds a round, health bars, a meter that powers a
long-range plasma bolt, hitstop, block sparks, knockdowns and a K.O. banner.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` statically).
No network requests, no libraries, no build step.

| | Move | Jump | Block | Jab | Roundhouse | Plasma bolt (50 meter) |
|---|---|---|---|---|---|---|
| **P1 Volt** | A / D | W | S | F | G | H |
| **P2 Ember** | ← / → | ↑ | ↓ | 1 | 2 | 3 |

Enter starts, R rematches, M mutes. Sound is synthesized live with WebAudio.

## Design notes

- Three moves with genuinely different ranges: jab (short, fast), roundhouse
  (mid, knocks down), plasma bolt (full-screen projectile, costs meter).
- The two fighters are tuned differently: Volt is quicker and lighter,
  Ember is slower and heavier, so the same button is a different read.
- Blocking takes no damage but leaves you in blockstun; a blocked bolt still
  pushes you back. Reading the opponent pays: whiffed heavies are punishable.
- Hitstop, screen shake and hit sparks make every connect feel heavy.

## Files

- `game/index.html` — the page
- `game/main.js` — engine: match flow, rounds, projectiles, effects, screenshots
- `game/config.js` — arena geometry, timing and balance constants
- `game/moves.js` — the move table (range, damage, frame data)
- `game/fighters.js` — fighter state machine and physics
- `game/input.js` — keyboard state for both players
- `game/stage.js` — the neon rooftop backdrop and rain
- `game/render.js` — HUD, fighters, sparks and banners
- `game/audio.js` — synthesized WebAudio sound effects
- `main.ts` — the make.fun entry program (Node 22): copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json`
- `screenshots/` — real renders of the game's own code

## License

MIT. See `LICENSE`.
