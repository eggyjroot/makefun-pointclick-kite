// state.js — game state, the story clock, and shared helpers for The Kite Maker of Bukit Angin (3D).
// Sinta must mend her grandfather's torn kite and fly it before the sunset Wind Festival.

export const WIND_TODAY = 2; // 1 lemah, 2 sedang, 3 kuat — read it from the flags, not from a menu
export const WALK_SPEED = 3.4; // world units per second: walking answers at once
export const RUN_SPEED = 6.2;

export function makeSeededRandom(seed) {
  let s = seed >>> 0;
  return function nextRandom() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export const decorRandom = makeSeededRandom(20261207);

function freshStoryState() {
  return {
    scene: 'workshop', // workshop | flags | summit
    chapter: 1,
    objective: "Mend Grandfather's torn kite",
    flags: {}, // story memory: what Sinta did, what Nenek remembers
    inventory: [], // item ids, in pickup order
    selectedItem: null,
    sinta: { x: -1.2, z: 2.2, tx: -1.2, tz: 2.2, angle: 0.4, walking: false, onArrive: null, walkPhase: 0, speed: WALK_SPEED },
    dialogue: null, // { speaker, text, choices, onDone, memoryText } while a conversation is open
    toast: null, // { text, until } short narration line
    onboarding: true,
    ended: false,
    launchT: 0, // seconds since the kite left the ground
    tailLength: 0, // 0 none, 1 pendek, 2 sedang, 3 panjang
    tailWobbleT: 0, // >0 while the kite shakes from a wrong tail
    windSpoolCount: 0, // helping Nenek wind thread, 0..3
    stats: { elapsed: 0, hints: 0, choices: [] },
    animT: 0,
    frozen: false, // screenshot staging freezes the animation clock
    showLabels: false, // screenshot staging pins hotspot labels on
    labelIds: null, // staging may pin only these labels
    hover: null, // hotspot under the cursor
    mouse: { x: -100, y: -100 },
    camFocus: null, // {x,y,z} the camera leans toward while talking
  };
}

export const G = freshStoryState();

export function setObjective(chapter, text) {
  G.chapter = chapter;
  G.objective = text;
}

export function rememberChoice(label) {
  if (!G.stats.choices.includes(label)) G.stats.choices.push(label);
}

export function sayToast(text, seconds) {
  G.toast = { text, until: G.animT + (seconds || 4.2) };
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

export function announceStatus(text) {
  const el = document.getElementById('status');
  if (el) el.textContent = text;
}

// One simulation step: walking, the wobbling kite, the launch, timers. Rendering reads this state.
export function stepGame(dt, stepWalk) {
  if (!G.frozen) G.animT += dt;
  if (!G.ended && !G.onboarding) G.stats.elapsed += dt;
  stepWalk(dt);
  if (G.tailWobbleT > 0) G.tailWobbleT = Math.max(0, G.tailWobbleT - dt);
  if (G.flags.launched) {
    G.launchT += dt;
    if (G.launchT > 2.6) G.ended = true;
  }
  if (G.toast && G.animT > G.toast.until) G.toast = null;
}

// --- Audio: every sound synthesized live with WebAudio. No audio files, nothing fetched. ---
let audioCtx = null;
let windGain = null;
let audioMuted = false;
let audioUnlocked = false;

export function initAudioSynth() {
  window.addEventListener('pointerdown', () => { audioUnlocked = true; ensureAudio(); }, { once: false });
}

function ensureAudio() {
  if (!audioUnlocked) return false;
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return true;
  }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    return false;
  }
  startWindLoop();
  return true;
}

function startWindLoop() {
  const len = audioCtx.sampleRate * 2;
  const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  windGain = audioCtx.createGain();
  windGain.gain.value = audioMuted ? 0 : 0.05;
  src.connect(filter).connect(windGain).connect(audioCtx.destination);
  src.start();
}

function tone(freq, dur, type, gainValue, delay) {
  if (!audioCtx || audioMuted) return;
  const t0 = audioCtx.currentTime + (delay || 0);
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(gainValue || 0.12, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(audioCtx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, freq, gainValue, delay) {
  if (!audioCtx || audioMuted) return;
  const t0 = audioCtx.currentTime + (delay || 0);
  const len = Math.floor(audioCtx.sampleRate * dur);
  const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = audioCtx.createGain();
  g.gain.value = gainValue;
  src.connect(filter).connect(g).connect(audioCtx.destination);
  src.start(t0);
}

export function playUiClickSound() { if (ensureAudio()) tone(660, 0.07, 'triangle', 0.08); }
export function playPickupSound() { if (ensureAudio()) { tone(520, 0.09, 'sine', 0.1); tone(780, 0.12, 'sine', 0.09, 0.06); } }
export function playSuccessSound() { if (ensureAudio()) { tone(523, 0.16, 'sine', 0.12); tone(659, 0.16, 'sine', 0.12, 0.1); tone(784, 0.24, 'sine', 0.12, 0.2); } }
export function playChimeSound() { if (ensureAudio()) { tone(1318, 0.5, 'sine', 0.07); tone(1760, 0.4, 'sine', 0.05, 0.12); tone(1046, 0.6, 'sine', 0.05, 0.24); } }
export function playWindGustSound() { if (ensureAudio()) noiseBurst(0.7, 600, 0.12); }
export function playWobbleSound() { if (ensureAudio()) { tone(180, 0.14, 'sawtooth', 0.06); tone(150, 0.18, 'sawtooth', 0.06, 0.12); noiseBurst(0.2, 900, 0.08, 0.05); } }
export function playLaunchSound() {
  if (!ensureAudio()) return;
  noiseBurst(0.3, 1200, 0.14);
  noiseBurst(0.25, 1500, 0.12, 0.18);
  tone(523, 0.3, 'sine', 0.12, 0.1);
  tone(659, 0.3, 'sine', 0.12, 0.25);
  tone(784, 0.5, 'sine', 0.13, 0.4);
  tone(1046, 0.7, 'sine', 0.11, 0.6);
}

export function toggleMute() {
  audioMuted = !audioMuted;
  if (windGain) windGain.gain.value = audioMuted ? 0 : 0.05;
  return audioMuted;
}

export function isMuted() { return audioMuted; }
