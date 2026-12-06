// 04-dialogue.js — conversations with choices. Nenek Wulan remembers what Sinta chose:
// a traded marble or an hour of patient thread-winding both come back in her final words.

'use strict';

function openDialogue(speaker, text, choices, onDone) {
  G.dialogue = { speaker, text, choices: choices || null, onDone: onDone || null, memoryText: null };
  playUiClickSound();
  announceStatus(speaker + ': ' + text);
}

// Nenek Wulan's memory: every trade Sinta makes is stored, named, and spoken back later.
function rememberTrade(kind) {
  G.flags['trade_' + kind] = true;
  if (kind === 'marbles') rememberChoice('Menukar kelereng biru kesayangan');
  if (kind === 'windHelp') rememberChoice('Membantu Nenek menggulung benang');
}

function wulanMemoryBadge() {
  if (G.flags.trade_marbles) return 'menukar kelereng biru';
  if (G.flags.trade_windHelp) return 'membantu menggulung benang';
  return null;
}

// The exact line Nenek speaks for each moment, chosen by what she remembers.
function wulanLineFor(moment) {
  if (moment === 'tail') {
    if (G.flags.trade_marbles) return 'Rapi sekali jahitanmu... Kelereng birumu masih Nenek simpan di laci, Nak. Sekarang bagian terpenting: ekor layangan. Angin hari ini yang menentukan panjangnya.';
    if (G.flags.trade_windHelp) return 'Rapi sekali jahitanmu... Benang yang kau gulung sendiri memang tidak kusut. Sekarang bagian terpenting: ekor layangan. Angin hari ini yang menentukan panjangnya.';
    return 'Rapi sekali jahitanmu... persis tangan Kakekmu. Sekarang bagian terpenting: ekor layangan. Angin hari ini yang menentukan panjangnya.';
  }
  if (moment === 'summit') {
    if (G.flags.trade_marbles) return 'Kau menukar kelereng birumu demi layangan ini, Nak. Kakekmu pasti bangga. Tulis sesuatu di layangan itu.';
    if (G.flags.trade_windHelp) return 'Tanganmu sabar menggulung benang tadi, Nak. Kakekmu dulu juga begitu. Tulis sesuatu di layangan itu.';
    return 'Kau menjahit layangan ini dengan tanganmu sendiri, Nak. Kakekmu pasti bangga. Tulis sesuatu di layangan itu.';
  }
  return '';
}

function closeDialogue() {
  const done = G.dialogue ? G.dialogue.onDone : null;
  G.dialogue = null;
  if (done) done();
}

function chooseDialogueOption(index) {
  if (!G.dialogue || !G.dialogue.choices) return;
  const choice = G.dialogue.choices[index];
  if (!choice) return;
  playUiClickSound();
  G.dialogue = null;
  choice.run();
}

function advanceDialogue() {
  if (!G.dialogue) return;
  if (G.dialogue.choices) return; // a choice must be picked, never skipped past
  closeDialogue();
}

function announceStatus(text) {
  const el = document.getElementById('status');
  if (el) el.textContent = text;
}

// --- Nenek Wulan: one conversation tree whose branches the story remembers ---

function talkToNenek() {
  if (G.scene === 'summit') return summitFinalConversation();
  if (G.flags.kiteMended && !G.flags.tailGiven) return nenekGivesTailAndSpool();
  if (G.flags.tailGiven) return nenekEncouragesAtFlags();
  if (G.flags.needleGiven) return nenekWaitsForMending();
  if (G.flags.askedNeedle) return nenekTradeOffer();
  return nenekFirstMeeting();
}

function nenekFirstMeeting() {
  openDialogue('Nenek Wulan', 'Sinta, Nak. Layangan Kakekmu sudah kau ambil dari loteng? Festival Angin sore ini, lho.', [
    {
      text: '"Nek, layangan Kakek sobek di tengah..."',
      run: () => {
        G.flags.askedNeedle = true;
        openDialogue('Nenek Wulan', 'Sobek? Sini Nenek lihat... Benangnya putus, kainnya robek. Bisa dijahit. Nenek punya jarumnya — tapi benang yang bagus harus digulung rapi dulu.', [
          { text: '"Aku bisa membantu, Nek."', run: nenekTradeOffer },
          { text: '"Nanti aku kembali, Nek."', run: () => sayToast('Nenek menunggu. Layangan sobek itu tidak akan menjahit dirinya sendiri.') },
        ]);
      },
    },
    {
      text: '"Nek, ceritakan tentang Kakek lagi."',
      run: () => openDialogue('Nenek Wulan', 'Kakekmu menerbangkan layangan merah itu di tiap Festival Angin sejak ia seumurmu. Katanya, layangan yang dijahit dengan sabar tidak pernah jatuh.', [
        { text: '"Layangan itu sobek, Nek..."', run: () => { G.flags.askedNeedle = true; nenekTradeOffer(); } },
      ]),
    },
  ]);
}

function nenekTradeOffer() {
  const choices = [];
  if (hasItem('marbles')) {
    choices.push({
      text: '"Tukar dengan kelereng biruku, Nek."',
      run: () => {
        removeItem('marbles');
        G.flags.gaveMarbles = true;
        G.flags.needleGiven = true;
        giveItem('needle');
        rememberTrade('marbles');
        openDialogue('Nenek Wulan', 'Kelereng biru kesayanganmu? Kau serius sekali, Nak. Baik — ini jarumnya. Benangnya ada di gulungan di meja; ambil yang sudah Nenek gulung rapi.', [
          { text: '"Terima kasih, Nek!"', run: () => { giveItem('thread'); sayToast('Dapat: Jarum + Benang. Gabungkan keduanya di tas untuk membuat Set Jahit.'); } },
        ]);
      },
    });
  }
  choices.push({
    text: '"Aku bantu menggulung benang, Nek."',
    run: () => {
      G.flags.helpingWind = true;
      G.windSpoolCount = 0;
      openDialogue('Nenek Wulan', 'Anak baik. Gulung benang di meja itu tiga kali putaran penuh, pelan-pelan saja. Nenek siapkan jarumnya.', [
        { text: '"Siap, Nek."', run: () => sayToast('Klik Gulungan Benang di meja — 3 putaran. (' + G.windSpoolCount + '/3)') },
      ]);
    },
  });
  choices.push({
    text: '"Nanti saja, Nek."',
    run: () => sayToast('Nenek mengangguk. "Nenek di sini saja, Nak."'),
  });
  openDialogue('Nenek Wulan', 'Nenek tidak memberi jarum begitu saja — layangan Kakekmu dulu juga harus diperjuangkan. Bagaimana, Nak?', choices);
}

function nenekWaitsForMending() {
  openDialogue('Nenek Wulan', 'Jarum dan benang sudah di tanganmu. Gabungkan jadi Set Jahit, lalu jahit layangan Kakekmu di meja itu, Nak.');
}

function nenekGivesTailAndSpool() {
  openDialogue('Nenek Wulan', wulanLineFor('tail'), [
    {
      text: '"Bagaimana caranya tahu, Nek?"',
      run: () => {
        G.flags.tailGiven = true;
        giveItem('tail');
        giveItem('spool');
        setObjective(2, 'Baca bendera angin, lalu pasang ekor yang tepat');
        openDialogue('Nenek Wulan', 'Baca tiga bendera di teras: miring sedang berarti angin sedang. Pasang ekor yang cocok, Nak.', [
          { text: '"Aku ke teras bendera, Nek."', run: () => sayToast('Pergi ke Pintu Teras Bendera di kanan. Dapat: Ekor Layangan + Gulungan Benang.') },
        ]);
        G.dialogue.memoryText = wulanMemoryBadge();
      },
    },
  ]);
  G.dialogue.memoryText = wulanMemoryBadge();
}

function nenekEncouragesAtFlags() {
  if (G.tailLength === WIND_TODAY) {
    openDialogue('Nenek Wulan', 'Ekornya pas, layangannya tenang. Naiklah ke puncak, Nak. Matahari tidak menunggu.');
  } else {
    openDialogue('Nenek Wulan', 'Perhatikan benderanya baik-baik, Nak. Angin hari ini tidak lemah, tapi juga tidak ganas.');
  }
}

// --- The final conversation: Nenek proves she remembers, then Sinta chooses the kite's words ---

function summitFinalConversation() {
  if (G.flags.launched) {
    openDialogue('Nenek Wulan', 'Lihat itu, Nak... layangan Kakekmu menari lagi di langit Bukit Angin.');
    return;
  }
  if (G.flags.kiteWords) {
    openDialogue('Nenek Wulan', 'Tulisannya sudah bagus. Sekarang terbangkan, Nak — pegang gulungannya erat-erat.');
    return;
  }
  openDialogue('Nenek Wulan', wulanLineFor('summit'), [
    { text: 'Tulis: "Untuk Kakek"', run: () => chooseKiteWords('Untuk Kakek') },
    { text: 'Tulis: "Bukit Angin Selamanya"', run: () => chooseKiteWords('Bukit Angin Selamanya') },
    { text: 'Tulis: "Terbang, Sinta!"', run: () => chooseKiteWords('Terbang, Sinta!') },
  ]);
  G.dialogue.memoryText = wulanMemoryBadge();
}

function chooseKiteWords(words) {
  G.flags.kiteWords = words;
  rememberChoice('Menulis "' + words + '" di layangan');
  openDialogue('Sinta', '"' + words + '"... bagus. Sekarang, angin — bawa layangan Kakek pulang ke langit.', [
    { text: 'Luncurkan layangan!', run: launchTheKite },
  ]);
}
