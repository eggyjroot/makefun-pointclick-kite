// 05-puzzles.js — the story's chain of puzzles: mend the tear, read the wind, fit the tail, launch.
// Every answer comes from the story (the flags, the wind ribbon), never from combining everything.

'use strict';

const TAIL_NAMES = { 1: 'Ekor Pendek', 2: 'Ekor Sedang', 3: 'Ekor Panjang' };

function windName(strength) {
  return strength === 1 ? 'LEMAH' : strength === 3 ? 'KUAT' : 'SEDANG';
}

// The wind over Bukit Angin right now, and the tail it demands: the flags are the answer key.
function windAt() {
  return WIND_TODAY;
}

function tailNeededForWind(strength) {
  return strength;
}

// The live gust the wind ribbon shows: a slow breathing around today's steady wind.
function windGustNow() {
  return 0.5 + 0.5 * Math.sin(G.animT * 0.7) * Math.sin(G.animT * 0.23 + 1.7);
}

function takeMarbles() {
  if (G.flags.tookMarbles) return;
  G.flags.tookMarbles = true;
  giveItem('marbles');
  playPickupSound();
  sayToast('Dapat: Kelereng Biru — kelereng kesayangan Sinta.');
}

function windThreadSpool() {
  if (G.flags.helpingWind && !G.flags.helpedWind) {
    G.windSpoolCount += 1;
    playUiClickSound();
    if (G.windSpoolCount >= 3) {
      G.flags.helpedWind = true;
      G.flags.needleGiven = true;
      rememberTrade('windHelp');
      openDialogue('Nenek Wulan', 'Rapi. Tiga putaran penuh, tidak kusut sama sekali. Ini jarumnya, Nak — dan benang yang kau gulung sendiri.', [
        { text: '"Terima kasih, Nek!"', run: () => { giveItem('needle'); giveItem('thread'); sayToast('Dapat: Jarum + Benang. Gabungkan keduanya di tas untuk membuat Set Jahit.'); } },
      ]);
    } else {
      sayToast('Memutar gulungan... (' + G.windSpoolCount + '/3)');
    }
    return;
  }
  openDialogue('Sinta', 'Gulungan benang Nenek. Benangnya kuat dan tidak mudah kusut — benang layangan yang bagus.');
}

function examineOrMendKite() {
  if (G.flags.kiteMended) {
    openDialogue('Sinta', 'Jahitannya rapi. Layangan Kakek siap — tinggal ekor yang cocok dengan angin hari ini.');
    return;
  }
  if (hasItem('sewingKit')) {
    openDialogue('Sinta', 'Set jahit sudah siap. Jahit sobekan layangan Kakek sekarang?', [
      {
        text: 'Jahit layangan Kakek',
        run: () => {
          removeItem('sewingKit');
          G.flags.kiteMended = true;
          playSuccessSound();
          openDialogue('Sinta', 'Satu jahitan... dua... selesai! Sobekannya tertutup rapi. Nenek harus lihat ini.', [
            { text: 'Tunjukkan ke Nenek', run: () => sayToast('Bicara dengan Nenek Wulan.') },
          ]);
        },
      },
      { text: 'Nanti dulu', run: () => {} },
    ]);
    return;
  }
  if (hasItem('needle') || hasItem('thread')) {
    openDialogue('Sinta', 'Sobek di tengah, benangnya putus. Aku sudah punya bahannya — gabungkan Jarum dan Benang di tas jadi Set Jahit dulu.');
    return;
  }
  G.flags.sawTear = true;
  openDialogue('Sinta', 'Layangan Kakek sobek di tengah... benangnya putus. Aku butuh jarum dan benang. Nenek pasti punya.');
}

function readWindFlags() {
  G.flags.readFlags = true;
  playWindGustSound();
  openDialogue('Sinta', 'Tiga bendera berkibar miring sedang — tidak landai, tidak mendatar. Angin hari ini: SEDANG. Ekor layangan harus yang sedang juga.');
}

function fitKiteTail() {
  if (!G.flags.tailGiven) {
    openDialogue('Sinta', 'Layangan Kakek masih di bengkel. Selesaikan dulu urusannya dengan Nenek.');
    return;
  }
  if (G.tailLength === WIND_TODAY) {
    openDialogue('Sinta', 'Ekor sedang terpasang pas. Layangannya tegak dan tenang — siap dibawa ke puncak.');
    return;
  }
  if (!G.flags.readFlags) {
    openDialogue('Sinta', 'Ekor mana yang kupasang? Baca bendera angin dulu — jangan menebak-nebak.');
    return;
  }
  openDialogue('Sinta', 'Angin hari ini SEDANG. Ekor mana yang kupasang ke layangan Kakek?', [
    { text: 'Pasang Ekor Pendek', run: () => attachTail(1) },
    { text: 'Pasang Ekor Sedang', run: () => attachTail(2) },
    { text: 'Pasang Ekor Panjang', run: () => attachTail(3) },
  ]);
}

function attachTail(length) {
  G.tailLength = length;
  if (length === WIND_TODAY) {
    playSuccessSound();
    setObjective(3, 'Naik ke puncak dan luncurkan layangan');
    openDialogue('Sinta', 'Pas! Layangannya tegak dan tenang, ekornya menari mengikuti angin. Ke puncak sekarang — matahari hampir tenggelam.', [
      { text: 'Ke Jalan Puncak', run: () => sayToast('Pergi lewat Jalan ke Puncak di kanan.') },
    ]);
    return;
  }
  G.tailWobbleT = 2.2;
  playWobbleSound();
  if (length < WIND_TODAY) {
    openDialogue('Sinta', 'Layangan berputar-putar! Ekor PENDEK tidak sanggup menahan angin ' + windName(WIND_TODAY) + '. Bendera tadi benar — pasang ekor yang lebih panjang.');
  } else {
    openDialogue('Sinta', 'Hidung layangan menunduk berat... ekor PANJANG memberatkan angin ' + windName(WIND_TODAY) + '. Bendera tadi benar — pasang ekor yang lebih pendek.');
  }
}

function climbToSummit() {
  if (G.tailLength !== WIND_TODAY) {
    openDialogue('Sinta', 'Belum. Ekor layangan harus pas dulu, kalau tidak layangan Kakek akan jatuh di depan semua orang.');
    return;
  }
  goToScene('summit', 180);
}

function prepareLaunch() {
  if (G.flags.launched) return;
  if (!G.flags.kiteWords) {
    openDialogue('Sinta', 'Sebentar. Nenek bilang tulis sesuatu dulu di layangan ini, seperti Kakek dulu. Bicara dengan Nenek.');
    return;
  }
  openDialogue('Sinta', 'Gulungan benang siap, angin sedang bertiup pas. Luncurkan layangan Kakek sekarang?', [
    { text: 'Luncurkan layangan!', run: launchTheKite },
    { text: 'Tunggu sebentar', run: () => {} },
  ]);
}

function launchTheKite() {
  G.flags.launched = true;
  G.launchT = 0;
  playLaunchSound();
  setObjective(3, 'Layangan Kakek terbang! Festival dimulai');
  sayToast('Layangan Kakek terbang!', 5);
}

// Contextual hints: always the next story step, never a generic shrug.
function currentHintText() {
  if (G.ended) return 'Layangan Kakek sudah terbang. Festival Angin dimulai!';
  if (G.scene === 'summit') {
    if (!G.flags.kiteWords) return 'Bicara dengan Nenek Wulan — ia ingin kau menulis sesuatu di layangan.';
    return 'Klik layangan Kakek untuk meluncurkannya.';
  }
  if (G.tailLength === WIND_TODAY) return 'Ekor sudah pas. Pergi lewat Jalan ke Puncak di kanan teras bendera.';
  if (G.flags.tailGiven) {
    if (!G.flags.readFlags) return 'Klik Bendera Angin di teras untuk membaca angin hari ini.';
    return 'Angin hari ini SEDANG. Pasang Ekor Sedang di layangan.';
  }
  if (G.flags.kiteMended) return 'Tunjukkan layangan yang sudah dijahit ke Nenek Wulan.';
  if (hasItem('sewingKit')) return 'Klik layangan Kakek di meja untuk menjahitnya.';
  if (hasItem('needle') && hasItem('thread')) return 'Klik Jarum di tas, lalu klik Benang — keduanya jadi Set Jahit.';
  if (G.flags.helpingWind && !G.flags.helpedWind) return 'Klik Gulungan Benang di meja tiga kali. (' + G.windSpoolCount + '/3)';
  if (G.flags.askedNeedle) return 'Bicara dengan Nenek: tukar kelereng biru, atau bantu menggulung benang.';
  if (!G.flags.tookMarbles) return 'Klik layangan Kakek untuk melihat sobekannya. Kelereng biru di bangku mungkin berguna.';
  return 'Bicara dengan Nenek Wulan tentang layangan yang sobek.';
}

function askForHint() {
  G.stats.hints += 1;
  playUiClickSound();
  sayToast('Petunjuk: ' + currentHintText(), 6);
}
