# Judge review — Tideworks Yard (best-physics-sandbox-game-20261129-0300)

Game: a harbor physics sandbox. Build a bridge across the channel, load the
gold cargo onto the SS Tideworks, raise a tower to the sky line, or lift the
cargo above the cloud line with balloons and rockets. 9 tools, Wood/Steel,
Undo, gravity presets, wind, sound, pause. Title / play / pause / end screens,
HUD with score, height, cargo distance, breaks, and three challenge chips.

Verdict: **prize level**. Every ranked criterion is met, and all three
challenges were verified completable in headless physics runs plus a live
browser play-test (start, beam drag, ball drop, pause/resume, no page errors
except favicon 404s).

## 1. A complete physics sandbox game, shown in screenshots — STRONG

- 1-cover.jpg: truss bridge across the channel, gold cargo rolling mid-bridge,
  braced tower, crate on the ship, full toolbar (Beam/Ball/Crate/Wheel/
  Balloon/Rocket/Rope/Pin/Erase), HUD (score 125, height 561 px, cargo 509 px,
  breaks 0), three challenge chips, "CARGO ROLLING TO THE SHIP" banner.
- 2-collapse.jpg: an 11-level tower mid-collapse, leaning and folding, dust
  at the base, a ball falling, BREAKS 1.
- 3-fly.jpg: cargo airborne above the cloud line on a balloon with a rocket
  flame, "CARGO AIRBORNE! +500", "Lift the cargo" chip done, score 504.
- 4-title.jpg: title screen with the three goals and how to play.
- The game is real: Verlet engine (particles, beams, ropes, rolling circles,
  driven wheels, balloons, rockets, buoyancy), not a canned animation.

## 2. Fun and depth — GOOD

- Three scored challenges (+500 ship, +400 tower, +500 cloud) plus "YARD
  MASTER!" when all three land; cargo lost to the water respawns at the yard
  (−100), so failure costs but does not end the run.
- Verified in Node: roll test loads the ship (cargo x=1163, ship challenge
  true, 0 breaks); tower test holds the sky line; fly test completes the
  cloud lift. A bridge can be broken and rebuilt; steel vs wood is a real
  choice (steel holds 2x the strain).
- Depth is honest but not endless: three challenges, no levels. It is a
  sandbox, so free play is the point; the challenges give it direction.

## 3. Feel and polish — GOOD

- Weight reads true: beams glow yellow→red as they strain, then snap with
  dust, screen shake, and a synthesized crack; the cargo rolls, the ship
  bobs, the water splashes.
- The bridge holds under the cargo (0 breaks in the 600-tick roll test) and
  the deck is stiff enough (25 relaxation passes) that the cargo rolls to
  the ship instead of stalling in a sag bowl.
- Placement is forgiving (30 px joint snap); the snap warning gives a fair
  chance before a beam breaks. Minor: the deck still sags ~6 px under load,
  which reads as flex rather than a bug.

## 4. Look and originality — GOOD

- Original harbor setting (yard, channel, ship, far dock) — not a copy of
  any commercial game. Wood and steel read as different materials; the sky,
  clouds, sun, water, and ship make the scene look built, not empty.
- Effects show force: strain glow, snap dust, splash, rocket flame,
  balloon lift. Minor: the "TIDEWORKS YARD" label on the cliff is dark on
  dark and barely readable; textures are flat colors rather than rich grain.
  Neither blocks the prize line.

## 5. Structure — STRONG

- game/src is split by job, each file named for what it does: config.js
  (tuning), random.js (seeded RNG), physics.js (Verlet engine), world.js
  (level, challenges, score, undo), input.js, render.js (all drawing, no
  assets), sound.js (WebAudio synth, no audio files), shots.js (staged
  screenshot scenes), main.js (loop, toolbar, HUD, screens). index.html
  loads main.js as a module; style.css holds the chrome. main.ts is the
  Node entrypoint; vendor/makefun-game.ts is the kit copy, byte-identical.

## Resubmit fix — 2026-11-29 (grading run exited with code 1)

The first submission (entry 01a2274e, commit e569fbf) passed 26 checks but
its grading run failed: "the program exited with code 1", so it was never
scored. Root cause, reproduced exactly: `main.ts` opened with
`rmSync(outDir, { recursive: true, force: true })` where `outDir` is
`/output`. In the grader `/output` is a mounted volume (kit harness:
`MOUNT_SIZE_MIN_MI: /output's 128Mi`), and `rmdir` on a mount point fails
with EBUSY ("Device or resource busy") even with `force: true` — verified
by running the submitted commit's `main.ts` against a fresh tmpfs mount,
which threw at `main.ts:14` and exited 1. Locally it never failed because
`MAKEFUN_OUTPUT_DIR=out` is a plain directory. The game itself was never
the problem.

Fix (in `main.ts` only, game untouched): create the output directory, then
clear only its contents — `readdirSync` + `rmSync` per entry — instead of
removing the directory itself. Verified: two fresh tmpfs-mount runs (the
grader's setup, fresh mount per run) both exit 0, outputs byte-identical
to each other and byte-identical to the pre-fix output (dossier.json
483,166 bytes); a planted stale file and stale directory are cleared.
Headless physics suite still passes (1 pass, 0 fail). No design, art, or
gameplay change, so the verdict below stands.

**Verdict re-confirmed: prize level.** The fix touches only the entry
program's output handling; criteria 1–5 are unchanged from the review
above. The resubmit needs a fresh bundle (the code changed) and a new
push + submit before 2026-11-30 12:00 JST.

## Checks

- Headless physics suite (tests/test-physics.mjs): cover 0 breaks, collapse
  1 break, fly cloud complete, roll ship loaded, tower challenge complete.
- Browser play-test (shot-tool/shot-tideworks.mjs): title → play, beam
  placed, ball dropped, Space pauses, Resume works, no page errors.
- Screenshots: 4 files, 1280×868, 69–83 KiB each (≤256 KiB).
- main.ts twice: byte-identical output, dossier.json 483,274 bytes.
- Kit check (no bundle yet): 4 passed, 1 failed (transcripts_present —
  the bundle must be made by the top-level agent, see below), 15 skipped.
- Bundle: could not be written from this subagent session — the session
  opens with the parent's brief, not the user's own words, so the run
  record's prompt is missing, and usage rows attach only once this run
  ends. The parent must re-bundle with --prompt-file (gg's exact words),
  --prompt-origin handed-off, and the usage-row SELECT for its own agent
  id plus this session's (411890ea-10f1-4685-8501-214d8c2e36e7).
