// 01-boot.js — game state, the story clock, and the main loop for The Kite Maker of Bukit Angin.
// Sinta must mend her grandfather's torn kite and fly it before the sunset Wind Festival.

'use strict';

const VIEW_W = 1280;
const VIEW_H = 720;
const GROUND_Y = 390;          // where feet stand in every scene: high enough that whole bodies clear the dialogue panel
const WALK_SPEED = 300;        // px per second: walking answers at once
const WIND_TODAY = 2;          // 1 lemah, 2 sedang, 3 kuat — read it from the flags, not from a menu

function makeSeededRandom(seed) {
  let s = seed >>> 0;
  return function nextRandom() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const grainRandom = makeSeededRandom(20261207);

function freshStoryState() {
  return {
    scene: 'workshop',            // workshop | flags | summit
    chapter: 1,
    objective: 'Perbaiki layangan Kakek',
    flags: {},                    // story memory: what Sinta did, what Nenek remembers
    inventory: [],                // item ids, in pickup order
    selectedItem: null,
    sinta: { x: 470, targetX: 470, facing: 1, walking: false, onArrive: null, walkPhase: 0 },
    dialogue: null,               // { speaker, text, choices, onDone } while a conversation is open
    toast: null,                  // { text, until } short narration line
    onboarding: true,
    ended: false,
    launchT: 0,                   // seconds since the kite left the ground
    tailLength: 0,                // 0 none, 1 pendek, 2 sedang, 3 panjang
    tailWobbleT: 0,               // >0 while the kite shakes from a wrong tail
    windSpoolCount: 0,            // helping Nenek wind thread, 0..3
    stats: { elapsed: 0, hints: 0, choices: [] },
    animT: 0,
    frozen: false,                // screenshot staging freezes the animation clock
    showLabels: false,            // screenshot staging pins hotspot labels on
    labelIds: null,               // staging may pin only these labels
    hover: null,                  // hotspot under the cursor
    mouse: { x: -100, y: -100 },
    clickRipple: null,
  };
}

const G = freshStoryState();

function setObjective(chapter, text) {
  G.chapter = chapter;
  G.objective = text;
}

function rememberChoice(label) {
  if (!G.stats.choices.includes(label)) G.stats.choices.push(label);
}

function sayToast(text, seconds) {
  G.toast = { text, until: G.animT + (seconds || 4.2) };
}

function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

// One simulation step: walking, the wobbling kite, the launch, timers. Rendering reads this state.
function stepGame(dt) {
  if (!G.frozen) G.animT += dt;
  if (!G.ended && !G.onboarding) G.stats.elapsed += dt;
  stepSintaWalk(dt);
  if (G.tailWobbleT > 0) G.tailWobbleT = Math.max(0, G.tailWobbleT - dt);
  if (G.flags.launched) {
    G.launchT += dt;
    if (G.launchT > 2.6) G.ended = true;
  }
  if (G.clickRipple) {
    G.clickRipple.t += dt;
    if (G.clickRipple.t > 0.45) G.clickRipple = null;
  }
  if (G.toast && G.animT > G.toast.until) G.toast = null;
}

function bootKiteGame() {
  const canvas = document.getElementById('game');
  initPaintedRenderer(canvas);
  initInputCursor(canvas);
  initAudioSynth();
  stageScreenshotIfAsked();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    stepGame(dt);
    drawPaintedFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('load', bootKiteGame);
