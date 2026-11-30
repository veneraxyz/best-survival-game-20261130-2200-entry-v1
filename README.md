[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/veneraxyz/best-survival-game-20261130-2200-entry-v1/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/veneraxyz/best-survival-game-20261130-2200-entry-v1/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

# Emberwild — Survive the Hollow

A 2D top-down survival game, built from scratch in plain canvas JavaScript.
You are the last survivor in the Hollow, a pine wood that is gentle by day
and hungry by night.

## How to play

- **Move** with WASD or the arrow keys. **Click** anywhere to walk there;
  click a tree, rock or berry bush up close to gather from it, and click a
  wolf to swing your axe at it. **Space** swings at whatever is ahead.
- **Hunger** drains all the time, faster at night. Pick berries from bushes
  and press **Q** (or click the berries in your inventory) to eat.
- **Chop trees** for wood and **mine rocks** for stone. Before dark, press
  **1** to build a **campfire** (5 wood, 3 stone) — its light keeps the
  wolves at bay and heals you nearby — or **2** to pitch a **tent**
  (8 wood, 2 stone) for faster healing.
- **Wolves** spawn at dusk and hunt you through the night. They circle a
  lit campfire instead of charging through it, so a fire is both light and
  a wall. Dawn scores you a day survived; the pack melts away with the sun.
- **Score** is days survived, resources gathered, wolves slain and things
  built. Rain sometimes rolls in; fireflies come out at night.

## Run it

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome — the game loads nothing from the network:

```sh
python3 -m http.server 8123
# open http://localhost:8123/game/index.html
```

## Layout

- `game/index.html` — the page and its canvas
- `game/src/config.js` — every tuning number in one place
- `game/src/random.js` — the seeded RNG behind world generation
- `game/src/world.js` — the Hollow: resources, campfires, tents, the
  day/night clock, rain and particles
- `game/src/player.js` — the survivor: movement, the axe, hunger, health
- `game/src/enemies.js` — the wolves: spawning, chasing, circling fire
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — small synthesized sound effects (WebAudio, no files)
- `game/src/render.js` — everything drawn: world, night lighting, HUD
- `game/src/main.js` — the loop, the states, and the debug scenes used for
  the screenshots
- `main.ts` — the entry program: copies `game/` + `screenshots/` to the
  output dir and writes `dossier.json` (run with `MAKEFUN_OUTPUT_DIR=out
  node main.ts`)
