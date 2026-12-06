// 07-audio.js — every sound is synthesized live with WebAudio: hill wind, a small chime,
// kite flaps, soft UI clicks. No audio files, nothing fetched.

'use strict';

let audioCtx = null;
let windGain = null;
let audioMuted = false;
let audioUnlocked = false;

function initAudioSynth() {
  // The context is created on the first real pointer press, as browsers require.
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

function playUiClickSound() { if (ensureAudio()) tone(660, 0.07, 'triangle', 0.08); }
function playPickupSound() { if (ensureAudio()) { tone(520, 0.09, 'sine', 0.1); tone(780, 0.12, 'sine', 0.09, 0.06); } }
function playSuccessSound() { if (ensureAudio()) { tone(523, 0.16, 'sine', 0.12); tone(659, 0.16, 'sine', 0.12, 0.1); tone(784, 0.24, 'sine', 0.12, 0.2); } }
function playChimeSound() { if (ensureAudio()) { tone(1318, 0.5, 'sine', 0.07); tone(1760, 0.4, 'sine', 0.05, 0.12); tone(1046, 0.6, 'sine', 0.05, 0.24); } }
function playWindGustSound() { if (ensureAudio()) noiseBurst(0.7, 600, 0.12); }
function playWobbleSound() { if (ensureAudio()) { tone(180, 0.14, 'sawtooth', 0.06); tone(150, 0.18, 'sawtooth', 0.06, 0.12); noiseBurst(0.2, 900, 0.08, 0.05); } }
function playLaunchSound() {
  if (!ensureAudio()) return;
  noiseBurst(0.3, 1200, 0.14);
  noiseBurst(0.25, 1500, 0.12, 0.18);
  tone(523, 0.3, 'sine', 0.12, 0.1);
  tone(659, 0.3, 'sine', 0.12, 0.25);
  tone(784, 0.5, 'sine', 0.13, 0.4);
  tone(1046, 0.7, 'sine', 0.11, 0.6);
}

function toggleMute() {
  audioMuted = !audioMuted;
  if (windGain) windGain.gain.value = audioMuted ? 0 : 0.05;
  return audioMuted;
}

function isMuted() { return audioMuted; }
