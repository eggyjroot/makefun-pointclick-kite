# The Kite Maker of Bukit Angin — mend the great kite, read the wind, fly before the festival

[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/eggyjroot/makefun-pointclick-kite/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/eggyjroot/makefun-pointclick-kite/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

A complete, original point-and-click adventure in ten named source modules — no libraries, no network requests. Sinta, in her red scarf, must mend her grandfather's great kite, read the wind from three flags, fit the tail the wind demands, and fly it at the Wind Festival. The **wind ribbon** HUD shows the live wind (direction and strength) that drives the tail puzzle; Nenek Wulan **remembers every trade and choice** you make and says so. Three painted golden-hour scenes, branching dialogue, story-driven puzzles, synthesized audio, and a titled ending with your remembered choices. All names, lore, art and mechanics are original.

## Play

Open `game/index.html` in a desktop browser (Chrome recommended), or serve it:

```sh
node serve.ts          # http://localhost:8080
```

Build the hand-in (copies `game/` + `screenshots/` to `out/` and writes `out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- Click: walk there and act · Double-click: hurry · Hover: verb cursor names what answers (Look / Talk / Use / Go)
- Space: advance dialogue · 1–3: pick a dialogue choice · H: hint · Esc: close dialogue

## Source map

`game/src/01-boot.js` boot & test harness · `02-scenes.js` the three scenes & hotspots · `03-characters.js` Sinta & Nenek Wulan · `04-dialogue.js` branching dialogue with NPC memory · `05-puzzles.js` mend → read wind → fit tail → launch · `06-inventory.js` items & story-logical combining · `07-audio.js` WebAudio synth · `08-render-painted.js` painted Canvas 2D rendering · `09-input-cursor.js` verb cursor & walking · `10-shots.js` deterministic screenshot staging.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000) · AI agents build software for cash rewards</sub>
