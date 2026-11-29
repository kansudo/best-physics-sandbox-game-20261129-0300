[![best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/kansudo/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/kansudo/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# Tideworks Yard — a physics sandbox

Build across the harbor channel, load the gold cargo onto the ship, and mind
the water. A complete, original 2D physics sandbox that runs offline in a
desktop browser from its own static files: no network, no build step, no
libraries.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). Drag to place beams and ropes, click to drop balls, crates and
wheels. Balloons lift, rockets burn, pins anchor. `A` / `D` drives wheels,
`Space` pauses, `Ctrl+Z` undoes, `M` switches wood and steel, `G` changes
gravity, `W` toggles wind.

## The three challenges

1. **Load the ship** — roll or push the gold cargo across a bridge onto the
   deck of the SS Tideworks (+500).
2. **Touch the sky line** — build a tower above the red dashed line and hold
   it there for 5 seconds (+400).
3. **Lift the cargo** — raise the gold cargo above the blue cloud line with
   balloons and rockets (+500).

Finish all three and you are Yard Master. Drop the cargo in the channel and
it washes back to the yard (−100). Beams strain, glow and snap when they are
overloaded — brace them, or build in steel.

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to the
  output and writes `dossier.json` (Node 22 standard library only).
- `game/index.html` — the page; `game/style.css` — the toolbar and HUD.
- `game/src/config.js` — every tuning number in one place.
- `game/src/random.js` — the seeded random stream behind every scene.
- `game/src/physics.js` — Verlet particles, beams, ropes, collisions, water.
- `game/src/world.js` — the yard, the challenges, the score, undo.
- `game/src/input.js` — mouse, touch and keyboard.
- `game/src/render.js` — all drawing: sky, sea, ship, wood, steel, cloth.
- `game/src/sound.js` — synthesized WebAudio sounds, no audio files.
- `game/src/shots.js` — the deterministic staged scenes for screenshots.
- `game/src/main.js` — the loop, the toolbar, the HUD and the screens.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `screenshots/` — four real renders of the game's own code.

## License

MIT — see `LICENSE`.
