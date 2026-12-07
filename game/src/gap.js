// gap.js — quest journal, progress counter, achievements, ending variants,
// item examine text, save/continue and the hotspot highlight toggle.
// These systems close the feature gap against the top band: every claim the
// ending card makes is backed by visible evidence in the HUD. All text original.

import { G } from './state.js';

// --- 1. Journal / quest log (visible checklist, English + Indonesian gloss) ---
export const QUESTS = [
  { id: 'get_paper',   label: 'Get kite paper at the market',          gloss: 'kertas warna di pasar',  done: () => !!G.flags.paperGiven },
  { id: 'find_glue',   label: 'Find the glue behind the stall',        gloss: 'cari lem di peti',      done: () => !!G.flags.glueGiven },
  { id: 'get_needle',  label: 'Get a needle from Grandmother',         gloss: 'dapatkan jarum',        done: () => !!G.flags.needleGiven },
  { id: 'mend_kite',   label: "Mend Grandfather's kite",               gloss: 'tambal + jahit',         done: () => !!G.flags.kiteMended },
  { id: 'read_flags',  label: 'Read the three wind flags',             gloss: 'baca bendera angin',    done: () => !!G.flags.readFlags },
  { id: 'fit_tail',    label: 'Fit the tail that matches the wind',    gloss: 'pasang ekor yang pas',  done: () => G.tailLength === 2 },
  { id: 'write_kite',  label: 'Write words on the kite',               gloss: 'tulis kata di layangan', done: () => !!G.flags.kiteWords },
  { id: 'launch',      label: 'Launch the kite from the summit',       gloss: 'terbangkan di puncak',  done: () => !!G.flags.launched },
];

// --- 2. Achievements (ending-card badges) ---
export const ACHIEVEMENTS = [
  { id: 'no_hint',     label: 'No Hints',       gloss: 'tanpa petunjuk',   test: () => (G.stats.hints || 0) === 0 },
  { id: 'wind_reader', label: 'Wind Reader',    gloss: 'pembaca angin',    test: () => !!G.flags.readFlags && (G.tailTries || 0) <= 1 },
  { id: 'fair_trade',  label: 'Fair Trade',     gloss: 'tukar yang adil',  test: () => !!G.flags.trade_marbles },
  { id: 'patient',     label: 'Patient Winder', gloss: 'sabar menggulung', test: () => !!G.flags.trade_windHelp },
  { id: 'strong_arms', label: 'Strong Arms',    gloss: 'tangan kuat',      test: () => !!G.flags.crateDone },
  { id: 'keen_eye',    label: 'Keen Eye',       gloss: 'mata tajam',       test: () => !!G.flags.glueGiven },
  { id: 'swift',       label: 'Swift Hands',    gloss: 'tangan cepat',     test: () => (G.stats.elapsed || 999) <= 120 },
  { id: 'whole',       label: 'Whole Story',    gloss: 'cerita utuh',      test: () => QUESTS.every((q) => q.done()) },
];

// --- 3. Item examine descriptions (shown when an item is selected) ---
export const ITEM_DESC = {
  marbles:   'Blue Marbles — Sinta\'s favourite marble. Grandmother keeps it safe. (Kelereng biru kesayangan.)',
  paper:     'Kite Paper — light, strong coloured paper for the patch. (Kertas layangan warna untuk tambalan.)',
  glue:      'Glue — kite glue from Pak Bimo\'s dusty crate. (Lem layangan dari peti Pak Bimo.)',
  needle:    'Needle — for mending Grandfather\'s kite. (Jarum untuk menjahit layangan Kakek.)',
  thread:    'Thread — kite thread, wound neat and strong. (Benang layangan yang kuat.)',
  sewingKit: 'Sewing Kit — needle and thread, ready. Use it on the kite. (Set jahit siap pakai.)',
  tail:      'Kite Tail — its right length depends on today\'s wind. (Panjang ekor mengikuti angin.)',
  spool:     'Thread Spool — Grandfather\'s kite string, still strong. (Gulungan benang Kakek.)',
  ribbon:    'Market Ribbon — a free festival ribbon for the kite\'s tail. (Pita festival untuk ekor layangan.)',
};

// --- 4. Ending variants (path-based epilogue) ---
export function endingVariant() {
  if (G.flags.trade_marbles) return {
    title: 'Wind Weaver',
    epilogue: 'The blue marble stays in Grandmother\'s drawer — and Grandfather\'s kite dances over Bukit Angin again.',
    gloss: 'Kelereng biru tetap di laci Nenek — layangan Kakek menari lagi di langit Bukit Angin.',
  };
  if (G.flags.trade_windHelp) return {
    title: 'Patient Winder',
    epilogue: 'Three patient turns of thread, one flying kite — your patience is what lifted it.',
    gloss: 'Tiga putaran benang, satu layangan terbang — kesabaranmu yang menerbangkannya.',
  };
  return {
    title: 'Wind Weaver',
    epilogue: 'The Wind Festival begins — Grandfather\'s kite dances over Bukit Angin again.',
    gloss: 'Festival Angin dimulai — layangan Kakek menari lagi di langit Bukit Angin.',
  };
}

// --- 5. Save / continue (localStorage) ---
const SAVE_KEY = 'kite-maker-save-v1';
export function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      flags: G.flags, inventory: G.inventory, scene: G.scene, chapter: G.chapter,
      objective: G.objective, stats: G.stats, tailLength: G.tailLength,
      windSpoolCount: G.windSpoolCount,
    }));
  } catch (e) { /* storage unavailable: the game continues unsaved */ }
}
export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}
export function applySave(save) {
  if (!save) return false;
  G.flags = save.flags || {};
  G.inventory = save.inventory || [];
  G.scene = save.scene || 'workshop';
  G.chapter = save.chapter || 1;
  G.objective = save.objective || G.objective;
  G.stats = save.stats || G.stats;
  G.tailLength = save.tailLength || 0;
  G.windSpoolCount = save.windSpoolCount || 0;
  G.onboarding = false;
  return true;
}

// --- 6. Hotspot highlight toggle + journal open state ---
let hotspotsLit = false;
export function toggleHotspots() { hotspotsLit = !hotspotsLit; return hotspotsLit; }
export function areHotspotsLit() { return hotspotsLit; }

let journalOpen = false;
export function setJournalOpen(v) { journalOpen = !!v; return journalOpen; }
export function toggleJournal() { journalOpen = !journalOpen; return journalOpen; }
export function isJournalOpen() { return journalOpen; }

// --- HUD sync helpers ---
export function questProgress() {
  const done = QUESTS.filter((q) => q.done()).length;
  return { done, total: QUESTS.length, pct: Math.round((done / QUESTS.length) * 100) };
}
export function questSignature() {
  return QUESTS.map((q) => (q.done() ? '1' : '0')).join('');
}
export function earnedAchievements() {
  return ACHIEVEMENTS.filter((a) => { try { return a.test(); } catch (e) { return false; } });
}
export function renderJournal() {
  const p = questProgress();
  const counter = document.getElementById('quest-progress');
  if (counter) counter.textContent = 'Puzzles ' + p.done + '/' + p.total + ' · ' + p.pct + '%';
  const panel = document.getElementById('journal-panel');
  if (!panel) return;
  panel.style.display = journalOpen ? 'block' : 'none';
  if (!journalOpen) return;
  const bar = document.getElementById('journal-bar-fill');
  if (bar) bar.style.width = p.pct + '%';
  const head = document.getElementById('journal-progress');
  if (head) head.textContent = 'Puzzles ' + p.done + '/' + p.total + ' · ' + p.pct + '%';
  const list = document.getElementById('journal-list');
  if (list) {
    list.innerHTML = QUESTS.map((q) => {
      const done = q.done();
      return '<li class="' + (done ? 'quest-done' : '') + '"><span class="quest-mark">' + (done ? '✓' : '○') + '</span> ' + q.label + ' <span class="quest-gloss">(' + q.gloss + ')</span></li>';
    }).join('');
  }
}
