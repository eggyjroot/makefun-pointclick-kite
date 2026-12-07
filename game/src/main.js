// main.js — boot The Kite Maker of Bukit Angin (3D): renderer, input, staging, main loop.

import { G, stepGame, initAudioSynth } from './state.js';
import { stepSintaWalk } from './characters.js';
import { initRenderer, renderFrame } from './render.js';
import { initInput } from './input.js';
import { stageScreenshotIfAsked } from './shots.js';

function bootKiteGame() {
  const canvas = document.getElementById('game');
  initRenderer(canvas);
  initInput(canvas);
  initAudioSynth();
  stageScreenshotIfAsked();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // a staged screenshot freezes the clock; once its frame is ready, stop rendering
    if (!(G.frozen && window.__SHOT_READY)) {
      stepGame(dt, stepSintaWalk);
      renderFrame(dt);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('load', bootKiteGame);
