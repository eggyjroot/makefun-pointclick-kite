# The Kite Maker of Bukit Angin — brick-toy 3D point-and-click adventure

[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/eggyjroot/makefun-pointclick-kite/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/eggyjroot/makefun-pointclick-kite/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

A complete, original point-and-click adventure in a glossy brick-toy 3D world (Three.js, physically-based plastic materials, soft shadows, film tone mapping). Sinta must mend her grandfather's great kite, trade at the Bukit Angin market for coloured paper and glue, read the wind from three flags, fit the tail the wind demands, and fly it at the Wind Festival. Four scenes (workshop terrace, market, flag hill, sunset summit), 8 story quests with a journal and progress counter, 6+ inventory items with examine text and combining, NPC memory (Nenek Wulan remembers every trade and choice), causal tail feedback, achievements, epilogue variants, save/continue, hotspot toggle, synthesized audio, and a titled ending card. All names, lore, art and mechanics are original; the brick-toy style is generic and procedural, with no brand assets.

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

- Click: walk there and act · Double-click: hurry · Hover: verb label names what answers (Look / Talk / Use / Go)
- Space: advance dialogue · 1–3: pick a dialogue choice · H: hint · J: journal · Esc: close dialogue
