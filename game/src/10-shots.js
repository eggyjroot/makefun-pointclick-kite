// 10-shots.js — screenshot staging and the automated playthrough test.
// Every shot is reached by playing the real game: walk, talk, trade, mend, read, fit, launch.

'use strict';

const SIM_STEP = 1 / 60;

function simSeconds(seconds) {
  const steps = Math.round(seconds / SIM_STEP);
  for (let i = 0; i < steps; i += 1) stepGame(SIM_STEP);
}

function simUntilSettled(maxSeconds) {
  let guard = Math.round((maxSeconds || 12) / SIM_STEP);
  while (G.sinta.walking && guard > 0) {
    stepGame(SIM_STEP);
    guard -= 1;
  }
}

function stageClickHotspot(id) {
  const hotspot = hotspotsForScene(G.scene).find((h) => h.id === id);
  if (!hotspot) throw new Error('hotspot not in scene: ' + id);
  activateHotspot(hotspot);
  simUntilSettled(12);
}

function stageChoose(index) {
  chooseDialogueOption(index);
  simUntilSettled(4);
}

function stageAdvance() {
  advanceDialogue();
  simUntilSettled(4);
}

// The shared road every shot walks: mend the kite with Nenek's remembered trade.
function stagePlayToCover() {
  G.onboarding = false;
  simSeconds(1.2);
  stageClickHotspot('marbles');            // take the blue marbles
  stageClickHotspot('kite');               // see the tear
  stageAdvance();
  stageClickHotspot('nenek');              // first meeting
  stageChoose(0);                          // "Nek, layangan Kakek sobek..."
  stageChoose(0);                          // "Aku bisa membantu, Nek."
  stageChoose(0);                          // trade: the blue marbles
  stageChoose(0);                          // "Terima kasih, Nek!" -> needle + thread
  clickInventoryItem('needle');
  clickInventoryItem('thread');            // combine -> sewing kit
  stageClickHotspot('kite');               // mend the kite
  stageChoose(0);                          // "Jahit layangan Kakek"
  stageChoose(0);                          // "Tunjukkan ke Nenek"
  stageClickHotspot('nenek');              // Nenek remembers, gives tail + spool
  stageChoose(0);                          // "Bagaimana caranya tahu, Nek?"
  // Now: Bab 2/3, inventory = tail + spool, memory badge on the flags dialogue.
}

function stagePlayToFlags() {
  stagePlayToCover();
  stageChoose(0);                          // "Aku ke teras bendera, Nek."
  stageClickHotspot('toFlags');
  stageClickHotspot('flags');              // read the wind: SEDANG
  stageAdvance();
  stageClickHotspot('kiteStand');          // fit a tail
  stageChoose(0);                          // Ekor Pendek -> wobble + causal feedback
  G.tailWobbleT = 2.0;
}

function stagePlayToDialogue() {
  stagePlayToFlags();
  stageAdvance();                          // close the wobble feedback
  stageClickHotspot('kiteStand');
  stageChoose(1);                          // Ekor Sedang -> fits the wind
  stageChoose(0);                          // "Ke Jalan Puncak"
  askForHint();
  simSeconds(7);
  stageClickHotspot('toSummit');
  stageClickHotspot('nenekSummit');        // the memory conversation
}

function stagePlayToLaunch() {
  stagePlayToDialogue();
  stageChoose(0);                          // write "Untuk Kakek"
  stageChoose(0);                          // launch!
  simSeconds(4.2);
}

function freezeShotFrame(animT, mouseX, mouseY, hoverId, labelIds) {
  G.frozen = true;
  G.animT = animT;
  G.mouse.x = mouseX;
  G.mouse.y = mouseY;
  G.showLabels = true;
  G.labelIds = labelIds;
  G.hover = hoverId ? hotspotsForScene(G.scene).find((h) => h.id === hoverId) || null : null;
}

function stageShotCover() {
  stagePlayToCover();
  G.sinta.x = 790;
  G.sinta.targetX = 790;
  G.sinta.facing = 1;
  freezeShotFrame(12.5, 490, 265, 'kite', ['kite', 'nenek', 'toFlags']);
}

function stageShotFlags() {
  stagePlayToFlags();
  freezeShotFrame(7.17, 255, 268, 'kiteStand', ['flags', 'kiteStand', 'nenekFlags']);
}

function stageShotDialogue() {
  stagePlayToDialogue();
  const r = dialogueChoiceRect(0);
  freezeShotFrame(15.3, r ? r.x + 120 : 640, r ? r.y + 22 : 500, null, ['launchKite', 'nenekSummit']);
}

function stageShotLaunch() {
  stagePlayToLaunch();
  // Sinta steps clear of the ending card, holding the string under the flown kite
  G.sinta.x = 760;
  G.sinta.targetX = 760;
  G.sinta.facing = 1;
  freezeShotFrame(21.4, 400, 574, null, null);
}

function stageScreenshotIfAsked() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot === 'cover') stageShotCover();
  else if (shot === 'flags') stageShotFlags();
  else if (shot === 'dialogue') stageShotDialogue();
  else if (shot === 'launch') stageShotLaunch();
  if (params.get('test') === '1') runAutomatedPlaythroughTest();
}

// The full solution, played through the real input path, with assertions at every story beat.
function runAutomatedPlaythroughTest() {
  const errors = [];
  window.addEventListener('error', (e) => errors.push(String(e.message || e)));
  const checks = [];
  const check = (name, ok) => checks.push({ name, ok: !!ok });
  try {
    stagePlayToCover();
    check('chapter 2 after mending', G.chapter === 2);
    check('kite mended', G.flags.kiteMended);
    check('inventory holds tail + spool', hasItem('tail') && hasItem('spool'));
    check('Nenek remembers the marble trade', G.flags.trade_marbles === true);
    check('memory badge text present', wulanMemoryBadge() === 'menukar kelereng biru');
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
    check('stats non-zero time', G.stats.elapsed > 10);
    check('choices remembered >= 2', G.stats.choices.length >= 2);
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
}

// A small public handle so the maker can drive the game from devtools or a test page.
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
