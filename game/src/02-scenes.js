// 02-scenes.js — the three painted places of Bukit Angin and every hotspot that answers a click.
// Each hotspot says its verb up front (Lihat / Bicara / Pakai / Pergi) so the cursor can teach it.

'use strict';

const SCENE_NAMES = {
  workshop: 'Teras Bengkel Layangan',
  flags: 'Teras Bendera Angin',
  summit: 'Puncak Peluncuran',
};

function workshopHotspots() {
  return [
    { id: 'kite', x: 360, y: 135, w: 260, h: 240, standX: 480, verb: 'Lihat', label: 'Layangan Kakek', useVerb: 'Pakai' },
    { id: 'nenek', x: 880, y: 200, w: 190, h: 190, standX: 850, verb: 'Bicara', label: 'Nenek Wulan' },
    { id: 'marbles', x: 150, y: 325, w: 130, h: 65, standX: 300, verb: 'Ambil', label: 'Kelereng Biru' },
    { id: 'spool', x: 660, y: 310, w: 120, h: 80, standX: 700, verb: 'Pakai', label: 'Gulungan Benang' },
    { id: 'photo', x: 90, y: 180, w: 150, h: 170, standX: 300, verb: 'Lihat', label: 'Foto Kakek' },
    { id: 'chime', x: 1080, y: 120, w: 120, h: 170, standX: 1010, verb: 'Lihat', label: 'Lonceng Angin' },
    { id: 'toFlags', x: 1150, y: 245, w: 120, h: 145, standX: 1120, verb: 'Pergi', label: 'Pintu ke Teras Bendera', labelY: 400 },
  ];
}

function flagsHotspots() {
  return [
    { id: 'flags', x: 400, y: 110, w: 440, h: 250, standX: 640, verb: 'Lihat', label: 'Bendera Angin' },
    { id: 'kiteStand', x: 130, y: 150, w: 250, h: 235, standX: 405, verb: 'Pakai', label: 'Layangan di Penyangga' },
    { id: 'nenekFlags', x: 950, y: 210, w: 180, h: 180, standX: 900, verb: 'Bicara', label: 'Nenek Wulan' },
    { id: 'valley', x: 540, y: 405, w: 260, h: 90, standX: 640, verb: 'Lihat', label: 'Lembah Terasering' },
    { id: 'toWorkshop', x: 10, y: 290, w: 100, h: 100, standX: 140, verb: 'Pergi', label: 'Kembali ke Bengkel' },
    { id: 'toSummit', x: 1150, y: 290, w: 120, h: 100, standX: 1120, verb: 'Pergi', label: 'Jalan ke Puncak' },
  ];
}

function summitHotspots() {
  return [
    { id: 'launchKite', x: 400, y: 150, w: 240, h: 210, standX: 680, verb: 'Pakai', label: 'Layangan Kakek' },
    { id: 'nenekSummit', x: 790, y: 210, w: 180, h: 180, standX: 700, verb: 'Bicara', label: 'Nenek Wulan' },
    { id: 'sunset', x: 190, y: 180, w: 220, h: 160, standX: 330, verb: 'Lihat', label: 'Matahari Terbenam' },
    { id: 'toFlagsBack', x: 10, y: 290, w: 100, h: 100, standX: 140, verb: 'Pergi', label: 'Turun ke Teras Bendera' },
  ];
}

function hotspotsForScene(scene) {
  if (scene === 'flags') return flagsHotspots();
  if (scene === 'summit') return summitHotspots();
  return workshopHotspots();
}

function hotspotVisible(hotspot) {
  if (hotspot.id === 'marbles' && G.flags.tookMarbles) return false;
  if (G.flags.launched && (hotspot.id === 'launchKite')) return false;
  return true;
}

function findHotspotAt(x, y) {
  const list = hotspotsForScene(G.scene);
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const h = list[i];
    if (!hotspotVisible(h)) continue;
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

function goToScene(scene, arriveX) {
  G.scene = scene;
  G.sinta.x = arriveX;
  G.sinta.targetX = arriveX;
  G.sinta.walking = false;
  G.hover = null;
  playWindGustSound();
  announceStatus(SCENE_NAMES[scene] + '. ' + G.objective);
}

// The one door every click walks through: walk to the hotspot first, then let the story answer.
function activateHotspot(hotspot) {
  walkSintaTo(hotspot.standX, () => runHotspotStory(hotspot.id));
}

function runHotspotStory(id) {
  if (id === 'kite') return examineOrMendKite();
  if (id === 'nenek' || id === 'nenekFlags' || id === 'nenekSummit') return talkToNenek();
  if (id === 'marbles') return takeMarbles();
  if (id === 'spool') return windThreadSpool();
  if (id === 'photo') return lookAtGrandfatherPhoto();
  if (id === 'chime') return listenToWindChime();
  if (id === 'toFlags') return goToScene('flags', 180);
  if (id === 'toWorkshop') return goToScene('workshop', 1080);
  if (id === 'flags') return readWindFlags();
  if (id === 'kiteStand') return fitKiteTail();
  if (id === 'valley') return lookOverTerracedValley();
  if (id === 'toSummit') return climbToSummit();
  if (id === 'toFlagsBack') return goToScene('flags', 1080);
  if (id === 'launchKite') return prepareLaunch();
  if (id === 'sunset') return watchSunset();
}

function lookAtGrandfatherPhoto() {
  const lines = [
    'Foto Kakek muda, memegang layangan merah ini. Senyumnya lebar sekali.',
    'Di belakang foto tertulis: "Angin sore selalu pulang ke Bukit Angin."',
    'Nenek bilang Kakek menerbangkan layangan ini tiap Festival Angin, tanpa pernah absen.',
  ];
  G.flags.photoSeen = ((G.flags.photoSeen || 0) + 1);
  openDialogue('Sinta', lines[(G.flags.photoSeen - 1) % lines.length]);
}

function listenToWindChime() {
  playChimeSound();
  openDialogue('Sinta', 'Lonceng angin berdenting pelan. Angin sore sudah mulai naik dari lembah.');
}

function lookOverTerracedValley() {
  openDialogue('Sinta', 'Sawah terasering berkilau keemasan. Di bawah sana, anak-anak sudah menyiapkan layangan mereka untuk festival.');
}

function watchSunset() {
  openDialogue('Sinta', 'Matahari hampir menyentuh bukit seberang. Festival dimulai saat langit berwarna tembaga — tidak lama lagi.');
}
