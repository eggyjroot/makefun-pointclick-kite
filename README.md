# The Kite Maker of Bukit Angin — 4 scenes · 9 puzzles · 3 endings · RANK S

[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/eggyjroot/makefun-pointclick-kite/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/eggyjroot/makefun-pointclick-kite/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

A complete 3D point-and-click adventure in the browser across four scenes: Sinta must mend her grandfather's torn red kite before the sunset Wind Festival. Buy coloured kite paper and find glue at Bukit Angin Market (barter with Pak Bimo or stack his crates small→medium→large), trade or help Grandmother Wulan (she remembers your choice), patch and sew the tear, read the wind from three flags, fit the right tail length, climb the hill, write words on the kite, and launch it into the sunset. A quest journal tracks 9 puzzles (plus 6 sub-steps and a "Choices remembered" list) with a progress counter; the ninth puzzle catches the rising summit gust (release on the lull and the kite sinks, on the peak it nearly flips). The ending card grades the run RANK S/A/B, awards 10 achievements, and numbers three full endings (1 Wind Weaver, 2 Patient Winder, 3 Ribbon Dancer — tie the market ribbon to the tail). Game feel: hover glow with pulsing stand ring, click destination marker with particles, "added to inventory" pickup toasts with a glowing item chip, and animated journal ticks.

Built with Three.js (vendored, MIT) and original procedural geometry, canvas textures, and synthesized audio. No network access at runtime; every asset is generated in code. The whole world is a generic brick-toy diorama: minifigure characters with painted faces, studded baseplates, rounded-edge bricks, brick trees, stepped brick mountains, layered brick clouds and a terraced village backdrop — all built procedurally in code, no branded assets.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with `node serve.ts`).

- **Hover** a person or object: a floating label shows the verb — **Look**, **Talk**, **Use**, **Take**, **Go** — and a golden ring marks where Sinta will stand. **Tab** highlights every hotspot at once.
- **Click**: Sinta walks there in 3D and acts. **Double-click**: she hurries. Click empty ground to walk there.
- **Inventory** (9 items): click an item to examine + select it, then click a hotspot to use it. Click two items to combine them (needle + thread → sewing kit). Dialogue offers a **show-the-kite** option with both Grandmother and Pak Bimo.
- **Dialogue**: click or press **Space** to continue; press **1–3** or click to choose an answer.
- **J**: quest journal (8 quests ✓/○ + progress %). **H**: contextual hint. **M**/button: sound on/off. **Esc**: close/deselect. Progress auto-saves; the start screen offers **Continue**.
- The wind ribbon (top center) always shows today's wind: **WIND 2 · STEADY**, agreeing with the flag terrace. Location chips track Workshop / Market / Flag Terrace / Summit.

## Solution

1. Take the **Blue Marbles** on the bench; examine the **kite** on the workbench — the tear needs a paper patch, glue, and stitching.
2. Go down the path to **Bukit Angin Market**. **Pak Bimo** sells coloured kite paper: barter the blue marbles, or help him stack his crates **small → medium → large**. Choose a paper colour (brick red / turmeric gold / sky blue) — it becomes the patch on the kite. Ask Pak Bimo about glue, check the crates behind his stall, and take the glue from the dusty little crate. Pick up the free **festival ribbon** too.
3. Back at the workshop, talk to **Grandmother Wulan**: either give her the marbles, or help her wind the thread spool three times. She remembers which you chose and says so later (memory badge in dialogue). Either way she gives you a **needle** and **thread**.
4. Combine needle + thread → **Sewing Kit**. With paper + glue + kit, mend the kite: patch, glue, stitch.
5. Show the mended kite to Grandmother; she gives you the **Kite Tail** and **Spool**. Go through the gate to the flag terrace.
6. Read the **three wind flags**: they stream tilted and steady = wind **STEADY (2)**. Fit the tail: short spins out of control, long nose-dives, **medium fits**.
7. Climb to the summit. Grandmother recalls your earlier choice; choose the words to paint on the kite, then launch it. The ending card grades your run: title + path epilogue, 8 achievements, time, hints, tail-vs-wind, patch colour, remembered choices.

## Architecture

| File | Role |
| --- | --- |
| `game/index.html` | Page shell: canvas, HUD (objective card, wind ribbon, dialogue panel, inventory, ending card), import map |
| `game/style.css` | HUD styling: parchment-dark cards, large readable type, verb labels |
| `game/src/main.js` | Boot: renderer, input, screenshot staging, main loop |
| `game/src/state.js` | Game state, objectives, seeded decoration randomness, WebAudio synth (UI, pickup, chime, wind, wobble, launch) |
| `game/src/story.js` | Inventory + combining + examine, Grandmother + merchant dialogue trees with memory and show-item options, market puzzles (crate stacking, glue hunt, paper colour), wind-flag puzzle, scene travel, hints, launch |
| `game/src/gap.js` | Quest journal (8 quests ✓/○), progress counter, 8 achievements, path-based ending variants, item examine text, save/continue, hotspot highlight |
| `game/src/characters.js` | Sinta + Grandmother Wulan + Pak Bimo brick minifigures (rounded bricks, C-arms, painted face decals), walk cycle, idle sway, scarf ribbons |
| `game/src/world.js` | Four brick-toy dioramas (workshop terrace, Bukit Angin Market, flag terrace, launch hill): sky shader, sun + soft shadows, studded baseplates, rounded-edge bricks, brick-plate textures, kite fabric with coloured patch, flags, signs, market stalls + crates, layered backdrop (stepped mountains, terraced village, brick clouds, birds), hotspot registry |
| `game/src/render.js` | WebGL renderer (ACES tone mapping, PCF-soft shadows), cinematic camera with dialogue lean, 3D→screen hotspot labels, HUD sync |
| `game/src/input.js` | Raycast picking, click-to-walk, double-click hurry, keyboard verbs |
| `game/src/shots.js` | Screenshot staging (plays the real game to each shot) + automated playthrough test |
| `game/vendor/three.module.min.js` | Three.js r160 (MIT), vendored unmodified |

Scenes are dioramas on a hill: a kite-workshop terrace with a tiled-roof house, sign, workbench and easel kite; Bukit Angin Market with striped stalls, a crate-stacking pad and a ribbon stall; a stone flag terrace with three waving wind flags over terraced fields; a grassy launch hill at sunset with festival lanterns and birds. The camera leans toward conversations; hotspot labels are projected from 3D anchors every frame.

Rendering is maxed for a browser toy diorama: 1.5x supersampling over MSAA, image-based lighting from a PMREM sky set, glossy physical plastic materials with clearcoat on every brick, rounded-edge brick geometry with smooth normals, a warm sun with PCF-soft shadows plus hemisphere, fill and cool rim lights, emissive windows and lanterns with additive glow sprites for a bloom feel, ACES filmic tone mapping, warm fog for depth, and a subtle cinematic vignette. Animations stay soft: idle sway, waving flags, flowing kite tails, smooth camera leans. Scenes build lazily on first visit so the game boots fast.

## Verification

- Automated playthrough (`?test=1`): **TEST PASS 28/28** — market reached, crate sequence stacked, paper held with colour chosen, glue found, ribbon taken, kite mended with paper+glue consumed, tail + spool held, Grandmother's memory of the marble trade (badge text), flags read as wind 2, short tail wobbles, medium tail fits, summit reached, summit memory line spoken, kite words chosen, launched, ending reached, quest progress 9/9, ending 3 of 3 on the ribbon path, run rank graded, ≥5 achievements earned, non-zero time, ≥3 remembered choices. Zero console errors.
- Screenshots (`?shot=cover|market|flags|launch`): each staged by playing the real game (market barter path, crate stacking, glue hunt, mend, read, fit, launch), then freezing the animation clock with a pinned camera. Frame 1 is the launch proof (RANK S, Puzzles 9/9, proof strip "4 SCENES · 9 PUZZLES · 9 ITEMS · 3 ENDINGS"); the cover shows the pickup toast, hover glow and destination marker; the market shot shows the open quest journal with sub-steps and remembered choices. 1920×1080 JPEG, each under 256 KiB.
- Dossier: `node main.ts` writes a complete dossier — all sources fit under the 163,840-byte text cap with no cut (Three.js is vendored and listed, not counted as source text).

## Hand-in

`node main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library. Outside the grader: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
