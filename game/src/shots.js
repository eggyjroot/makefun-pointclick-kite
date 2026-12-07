// shots.js — screenshot staging and the automated playthrough test.
// Every shot is reached by playing the real game: walk, talk, trade, mend, read, fit, launch.
// Staging then pins the camera and freezes the animation clock for a deterministic frame.

import { G, stepGame, formatClock, announceStatus } from './state.js';
import { stepSintaWalk } from './characters.js';
import { HOTSPOTS } from './world.js';
import { activateHotspot, chooseDialogueOption, advanceDialogue, askForHint, clickInventoryItem, hasItem, wulanMemoryBadge, windAt, tailNeededForWind } from './story.js';
import { setCameraOverride } from './render.js';
import { setJournalOpen, questProgress, earnedAchievements } from './gap.js';

const SIM_STEP = 1 / 60;

export function simSeconds(seconds) {
  const steps = Math.round(seconds / SIM_STEP);
  for (let i = 0; i < steps; i += 1) stepGame(SIM_STEP, stepSintaWalk);
}

function simUntilSettled(maxSeconds) {
  let guard = Math.round((maxSeconds || 12) / SIM_STEP);
  while (G.sinta.walking && guard > 0) {
    stepGame(SIM_STEP, stepSintaWalk);
    guard -= 1;
  }
}

export function stageClickHotspot(id) {
  const hotspot = HOTSPOTS[G.scene].find((h) => h.id === id);
  if (!hotspot) throw new Error('hotspot not in scene: ' + id);
  activateHotspot(hotspot);
  simUntilSettled(12);
}

export function stageChoose(index) {
  chooseDialogueOption(index);
  simUntilSettled(4);
}

export function stageAdvance() {
  advanceDialogue();
  simUntilSettled(4);
}

function stagePlayToMarketDialogue() {
  G.onboarding = false;
  simSeconds(1.2);
  stageClickHotspot('marbles');
  stageClickHotspot('kite');
  stageAdvance();
  stageClickHotspot('toMarket');
  stageClickHotspot('merchant');
  stageChoose(1); // help stack the crates
  stageChoose(0); // "Siap, Pak."
  stageClickHotspot('crateSmall');
  stageClickHotspot('crateMedium');
  stageClickHotspot('crateLarge');
  stageChoose(0); // merchant thanks -> paper colour choice
  stageChoose(1); // Kuning Kunyit (turmeric gold)
  stageClickHotspot('merchant'); // dialogue open: glue / show kite / later
}

function stagePlayToMarket() {
  stagePlayToMarketDialogue();
  stageChoose(0); // ask where the glue is
  stageChoose(0); // "Aku cari, Pak."
  stageClickHotspot('backCrates');
  stageAdvance();
  stageClickHotspot('glueCrate');
  stageClickHotspot('ribbonStall');
}

function stagePlayToCover() {
  stagePlayToMarket();
  stageClickHotspot('toWorkshopM');
  stageClickHotspot('nenek');
  stageChoose(0);
  stageChoose(0);
  stageChoose(0);
  stageChoose(0);
  clickInventoryItem('needle');
  clickInventoryItem('thread');
  stageClickHotspot('kite');
  stageChoose(0);
  stageChoose(0);
  stageClickHotspot('nenek');
  stageChoose(0);
}

function stagePlayToFlags() {
  stagePlayToCover();
  stageChoose(0);
  stageClickHotspot('toFlags');
  stageClickHotspot('flags');
  stageAdvance();
  stageClickHotspot('kiteStand');
  stageChoose(0);
  G.tailWobbleT = 2.0;
}

function stagePlayToDialogue() {
  stagePlayToFlags();
  stageAdvance();
  stageClickHotspot('kiteStand');
  stageChoose(1);
  stageChoose(0);
  askForHint();
  simSeconds(7);
  stageClickHotspot('toSummit');
  stageClickHotspot('nenekSummit');
}

function stagePlayToLaunch() {
  stagePlayToDialogue();
  stageChoose(0);
  stageChoose(0);
  simSeconds(4.2);
}

function freezeShotFrame(animT, camPos, camTarget, hoverId, labelIds) {
  G.frozen = true;
  G.animT = animT;
  G.showLabels = true;
  G.labelIds = labelIds;
  G.hover = hoverId ? HOTSPOTS[G.scene].find((h) => h.id === hoverId) || null : null;
  setCameraOverride(camPos, camTarget);
}

function placeSinta(x, z, angle) {
  G.sinta.x = x; G.sinta.z = z; G.sinta.tx = x; G.sinta.tz = z;
  G.sinta.angle = angle;
  G.sinta.walking = false;
}

function stageShotCover() {
  stagePlayToCover();
  setJournalOpen(false);
  placeSinta(2.9, 0.9, 0.18);
  freezeShotFrame(12.5, [-0.6, 4.2, 11.8], [-0.2, 1.5, -1.7], 'kite', ['kite', 'nenek', 'spool']);
}

function stageShotMarket() {
  stagePlayToMarketDialogue();
  setJournalOpen(true);
  placeSinta(0.4, 0.6, 0.15);
  freezeShotFrame(9.5, [-0.4, 4.5, 12.3], [0.2, 1.9, -2.0], 'merchant', ['merchant', 'crateLarge', 'backCrates']);
}

function stageShotFlags() {
  stagePlayToFlags();
  placeSinta(-5.6, 0.2, -0.25); // 3/4 to camera so her face reads at judging size
  freezeShotFrame(7.17, [-0.2, 4.9, 12.2], [-0.4, 2.0, -1.9], 'kiteStand', ['flags', 'kiteStand', 'nenekFlags']);
}

function stageShotDialogue() {
  stagePlayToDialogue();
  placeSinta(3.2, -1.2, 0.2);
  freezeShotFrame(15.3, [0.5, 4.0, 11.6], [0.4, 1.8, -1.8], null, ['launchKite', 'nenekSummit']);
}

function stageShotLaunch() {
  stagePlayToLaunch();
  placeSinta(-3.4, 2.2, -0.5); // left of the ending card: whole figure + face readable
  freezeShotFrame(23.1, [0.4, 4.8, 13.6], [0.8, 3.1, -2.2], null, []);
}

export function stageScreenshotIfAsked() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot === 'cover') stageShotCover();
  else if (shot === 'market') stageShotMarket();
  else if (shot === 'flags') stageShotFlags();
  else if (shot === 'dialogue') stageShotDialogue();
  else if (shot === 'launch') stageShotLaunch();
  if (shot) {
    requestAnimationFrame(() => requestAnimationFrame(() => { window.__SHOT_READY = true; }));
  }
  if (params.get('test') === '1') runAutomatedPlaythroughTest();
}

function runAutomatedPlaythroughTest() {
  const errors = [];
  window.addEventListener('error', (e) => errors.push(String(e.message || e)));
  const checks = [];
  const check = (name, ok) => checks.push({ name, ok: !!ok });
  try {
    stagePlayToMarket();
    check('reached market scene', G.scene === 'market');
    check('crate sequence stacked', G.flags.crateDone === true && G.crateStep === 3);
    check('paper held, colour chosen', hasItem('paper') && G.flags.paperColorName === 'Kuning Kunyit');
    check('glue found behind stall', hasItem('glue') && G.flags.glueGiven === true);
    check('ribbon taken', hasItem('ribbon'));
    stageClickHotspot('toWorkshopM');
    stageClickHotspot('nenek');
    stageChoose(0);
    stageChoose(0);
    stageChoose(0);
    stageChoose(0);
    clickInventoryItem('needle');
    clickInventoryItem('thread');
    stageClickHotspot('kite');
    stageChoose(0);
    stageChoose(0);
    stageClickHotspot('nenek');
    stageChoose(0);
    check('chapter 2 after mending', G.chapter === 2);
    check('kite mended, paper+glue consumed', G.flags.kiteMended && !hasItem('paper') && !hasItem('glue'));
    check('inventory holds tail + spool', hasItem('tail') && hasItem('spool'));
    check('Nenek remembers the marble trade', G.flags.trade_marbles === true);
    check('memory badge text present', wulanMemoryBadge() === 'traded her blue marbles');
    stageChoose(0);
    stageClickHotspot('toFlags');
    check('reached flags scene', G.scene === 'flags');
    stageClickHotspot('flags');
    check('flags read: wind SEDANG', G.flags.readFlags && windAt() === 2);
    stageAdvance();
    stageClickHotspot('kiteStand');
    stageChoose(0);
    check('short tail wobbles', G.tailWobbleT > 0 && G.tailLength === 1);
    stageAdvance();
    stageClickHotspot('kiteStand');
    stageChoose(1);
    check('medium tail fits', G.tailLength === tailNeededForWind(windAt()));
    stageChoose(0);
    stageClickHotspot('toSummit');
    check('reached summit', G.scene === 'summit');
    stageClickHotspot('nenekSummit');
    check('summit memory line spoken', G.dialogue && G.dialogue.text.includes('kelereng biru'));
    stageChoose(2);
    check('kite words chosen', G.flags.kiteWords === 'Terbang, Sinta!');
    stageChoose(0);
    simSeconds(4.2);
    check('kite launched', G.flags.launched);
    check('ending reached', G.ended === true);
    check('quest progress 8/8', questProgress().done === 8);
    check('achievements earned >= 5', earnedAchievements().length >= 5);
    check('stats non-zero time', G.stats.elapsed > 10);
    check('choices remembered >= 3', G.stats.choices.length >= 3);
  } catch (err) {
    errors.push(String(err && err.stack || err));
  }
  const failed = checks.filter((c) => !c.ok);
  const verdict = failed.length === 0 && errors.length === 0 ? 'TEST PASS' : 'TEST FAIL';
  const detail = verdict + ' | checks ' + (checks.length - failed.length) + '/' + checks.length
    + (failed.length ? ' | failed: ' + failed.map((c) => c.name).join('; ') : '')
    + (errors.length ? ' | errors: ' + errors.join('; ') : '')
    + ' | elapsed=' + formatClock(G.stats.elapsed) + ' hints=' + G.stats.hints + ' choices=' + G.stats.choices.join(', ');
  document.title = detail;
  announceStatus(detail);
  const marker = document.createElement('div');
  marker.id = 'test-result';
  marker.textContent = detail;
  document.body.appendChild(marker);
  // the verdict is in: freeze rendering so the page idles at near-zero cost
  G.frozen = true;
  window.__SHOT_READY = true;
}

window.KITE = {
  state: G,
  clickHotspot: stageClickHotspot,
  choose: stageChoose,
  advance: stageAdvance,
  simSeconds,
  summary() {
    return {
      scene: G.scene,
      chapter: G.chapter,
      inventory: [...G.inventory],
      tailLength: G.tailLength,
      ended: G.ended,
      elapsed: formatClock(G.stats.elapsed),
      choices: [...G.stats.choices],
    };
  },
};
