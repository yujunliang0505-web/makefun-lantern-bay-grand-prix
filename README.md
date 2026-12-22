# Lantern Bay Grand Prix

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/yujunliang0505-web/makefun-lantern-bay-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/yujunliang0505-web/makefun-lantern-bay-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An entry for the [make.fun bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
"Make the best kart racer game".

## The game

**Lantern Bay Grand Prix** is a three-lap kart race around a harbour at
dusk. Eight karts line up on the grid under the Lantern Bay gantry —
you start fourth — and race a hand-drawn circuit past beach umbrellas,
harbour houses, pine woods and rows of glowing paper lanterns, with the
bay itself washing along the southern shore.

Everything is drawn and sounded by the game's own code; there are no
image, audio or font files, and nothing is fetched from the network.

- **A complete race** — countdown lights on the grid, a lap counter and
  live standings, a minimap with every kart, a race clock, best-lap
  timing, and a finish you can cross first, with a full results board.
- **Seven rival drivers** (Mabel, Otto, Pip, Suki, Bram, Noor, Felix)
  who follow the racing line, brake for bends, drift through hairpins,
  spend their items and recover when beached.
- **Items you pick up** — drive through the floating `?` boxes for a
  Comet Boost, a Bubble Shield, an Ink Slick to drop behind you, or the
  Turbo Lantern. Trailing karts draw stronger items; leaders mostly get
  shields and slicks. Orange chevron pads give a free burst of speed.
- **Driving feel** — arcade kart physics with weight transfer, off-road
  drag on the grass, soft tyre walls, kart-to-kart bumps, skid marks,
  and a drift (hold Shift through a corner, release for the boost).
- **Collectibles** — paper lanterns strung along the racing line; grab
  them all for a perfect run.
- **Sound, synthesized live** — an engine whose pitch follows your
  speed, countdown beeps, pickup chimes, boost whoosh, ink splats and a
  harbour-bell fanfare at the finish. No audio files.

Original name, track, art, drivers and rules; no commercial game copied.

Controls: **W A S D / arrows** drive, **Shift** drift, **Space** (or
click the item slot) use item, **hold the mouse** to steer toward the
pointer, **P** pause, **M** sound, **R** restart, **Enter** start.

## Run it

Open `game/index.html` in a desktop browser, or hand the entry in:

    node main.ts

which copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored make.fun library. Outside the
grader, set `MAKEFUN_OUTPUT_DIR` to stand in for `/output`.

Screenshot scenes are built in: open `game/index.html?shot=grid`,
`?shot=race`, `?shot=boost` or `?shot=finish` to render each fixed state.

## Layout

- `main.ts` - entrypoint (Node 22+, standard library only)
- `vendor/makefun-game.ts` - the kit's library, unchanged
- `game/index.html` - the page shell
- `game/src/track.js` - the circuit: spline geometry, scenery, stations
- `game/src/art.js` - rendering: harbour, road, karts, HUD, minimap
- `game/src/game.js` - state, kart physics, rival AI, items, input
- `game/src/audio.js` - synthesized engine and effects
- `screenshots/` - grid start, lap 2 battle, final-lap boost, finish
- `LICENSE` - MIT
