// Story: items, dialogue, quests.
import {
	G, WIND_TODAY, setObjective, rememberChoice, sayToast, announceStatus,
	playUiClickSound, playPickupSound, playSuccessSound, playChimeSound,
	playWindGustSound, playWobbleSound, playLaunchSound
} from './state.js';
import { walkSintaTo } from './characters.js';
import { ITEM_DESC } from './gap.js';
export const ITEM_DEFS = {
	marbles: {name: 'Blue Marbles', short: 'Marbles'},
	paper: {name: 'Kite Paper', short: 'Paper'},
	glue: {name: 'Glue', short: 'Glue'},
	needle: {name: 'Needle', short: 'Needle'},
	thread: {name: 'Thread', short: 'Thread'},
	sewingKit: {name: 'Sewing Kit', short: 'Sew Kit'},
	tail: {name: 'Kite Tail', short: 'Tail'},
	spool: {name: 'Thread Spool', short: 'Spool'},
	ribbon: {name: 'Market Ribbon', short: 'Ribbon'}
};
export function hasItem(id) {
	return G.inventory.includes(id);
}
export function giveItem(id) {
	if (!hasItem(id)) G.inventory.push(id);
	G.freshItem = id;
	G.freshUntil = G.animT+3;
	sayToast('★ '+itemDisplayName(id)+' added to inventory');
	playPickupSound();
}
export function removeItem(id) {
	G.inventory = G.inventory.filter((x) => x !== id);
	if (G.selectedItem === id) G.selectedItem = null;
}
export function itemDisplayName(id) {
	return ITEM_DEFS[id] ? ITEM_DEFS[id].name : id;
}
export function examineItemText(id) {
	return ITEM_DESC[id] || itemDisplayName(id);
}
export function clickInventoryItem(id) {
	playUiClickSound();
	if (G.selectedItem && G.selectedItem !== id) {
		if (tryCombineItems(G.selectedItem, id)) return;
		G.selectedItem = id;
		sayToast(examineItemText(id),5);
		return;
	}
	if (G.selectedItem === id) {
		G.selectedItem = null;
		sayToast(examineItemText(id),5);
		return;
	}
	G.selectedItem = id;
	sayToast(examineItemText(id)+' Click a hotspot to use it, or another item to combine.',6);
}
function tryCombineItems(a, b) {
	const pair = [a, b].sort().join('+');
	if (pair === 'needle+thread') {
		removeItem('needle'); removeItem('thread');
		giveItem('sewingKit');
		G.selectedItem = 'sewingKit';
		playSuccessSound();
		sayToast('Jarum + Benang = Set Jahit! Sekarang jahit layangan Kakek di meja.');
		return true;
	}
	sayToast(itemDisplayName(a)+' dan '+itemDisplayName(b)+' tidak nyambung. Cerita ini tidak bekerja begitu.');
	return false;
}
export function useSelectedItemOnHotspot(hotspot) {
	const item = G.selectedItem;
	if (!item) return false;
	if (item === 'sewingKit' && hotspot.id === 'kite') {
		G.selectedItem = null;
		examineOrMendKite();
		return true;
	}
	if (item === 'tail' && hotspot.id === 'kiteStand') {
		G.selectedItem = null;
		fitKiteTail();
		return true;
	}
	if (item === 'marbles' && hotspot.id === 'nenek') {
		G.selectedItem = null;
		talkToNenek();
		return true;
	}
	if (item === 'marbles' && hotspot.id === 'merchant') {
		G.selectedItem = null;
		talkToMerchant();
		return true;
	}
	if ((item === 'paper' || item === 'glue') && hotspot.id === 'kite') {
		G.selectedItem = null;
		examineOrMendKite();
		return true;
	}
	sayToast(itemDisplayName(item)+' tidak dipakai di situ.');
	return true;
}
export function openDialogue(speaker, text, choices, onDone) {
	G.dialogue = {speaker, text, choices: choices || null, onDone: onDone || null, memoryText: null};
	playUiClickSound();
	announceStatus(speaker+': '+text);
}
export function rememberTrade(kind) {
	G.flags['trade_'+kind] = true;
	if (kind === 'marbles') rememberChoice('Menukar kelereng biru kesayangan');
	if (kind === 'windHelp') rememberChoice('Membantu Nenek menggulung benang');
}
export function wulanMemoryBadge() {
	if (G.flags.trade_marbles) return 'traded her blue marbles';
	if (G.flags.trade_windHelp) return 'helped wind the thread';
	return null;
}
export function wulanLineFor(moment) {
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
export function closeDialogue() {
	const done = G.dialogue ? G.dialogue.onDone : null;
	G.dialogue = null;
	if (done) done();
}
export function chooseDialogueOption(index) {
	if (!G.dialogue || !G.dialogue.choices) return;
	const choice = G.dialogue.choices[index];
	if (!choice) return;
	playUiClickSound();
	G.dialogue = null;
	choice.run();
}
export function advanceDialogue() {
	if (!G.dialogue) return;
	if (G.dialogue.choices) return;
	closeDialogue();
}
export function talkToNenek() {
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
					{text: '"Aku bisa membantu, Nek."', run: nenekTradeOffer},
					{text: '"Nanti aku kembali, Nek."', run: () => sayToast('Nenek menunggu. Layangan sobek itu tidak akan menjahit dirinya sendiri.')}
				]);
			}
		},
		{
			text: '"Nek, ceritakan tentang Kakek lagi."',
			run: () => openDialogue('Nenek Wulan', 'Kakekmu menerbangkan layangan merah itu di tiap Festival Angin sejak ia seumurmu. Katanya, layangan yang dijahit dengan sabar tidak pernah jatuh.', [
				{text: '"Layangan itu sobek, Nek..."', run: () => { G.flags.askedNeedle = true; nenekTradeOffer(); }}
			])
		}
	]);
}
function nenekTradeOffer() {
	const choices = [];
	if (hasItem('marbles')) {
		choices.push({
			text: '"Tukar dengan kelereng biruku, Nek."',
			run: () => {
				removeItem('marbles');
				G.flags.gaveMarbles = true; G.flags.needleGiven = true;
				giveItem('needle');
				rememberTrade('marbles');
				openDialogue('Nenek Wulan', 'Kelereng biru kesayanganmu? Kau serius sekali, Nak. Baik — ini jarumnya. Benangnya ada di gulungan di meja; ambil yang sudah Nenek gulung rapi.', [
					{text: '"Terima kasih, Nek!"', run: () => { giveItem('thread'); sayToast('Dapat: Jarum + Benang. Gabungkan keduanya di tas untuk membuat Set Jahit.'); }}
				]);
			}
		});
	}
	choices.push({
		text: '"Aku bantu menggulung benang, Nek."',
		run: () => {
			G.flags.helpingWind = true; G.windSpoolCount = 0;
			openDialogue('Nenek Wulan', 'Anak baik. Gulung benang di meja itu tiga kali putaran penuh, pelan-pelan saja. Nenek siapkan jarumnya.', [
				{text: '"Siap, Nek."', run: () => sayToast('Klik Gulungan Benang di meja — 3 putaran. ('+G.windSpoolCount+'/3)')}
			]);
		}
	});
	choices.push({
		text: '"Lihat layangannya dulu, Nek." (Show her the torn kite)',
		run: showKiteToNenek
	});
	choices.push({
		text: '"Nanti saja, Nek."',
		run: () => sayToast('Nenek mengangguk. "Nenek di sini saja, Nak."')
	});
	openDialogue('Nenek Wulan', 'Nenek tidak memberi jarum begitu saja — layangan Kakekmu dulu juga harus diperjuangkan. Bagaimana, Nak?', choices);
}
function showKiteToNenek() {
	G.flags.showedKite = true;
	const hasPaperGlue = hasItem('paper') && hasItem('glue');
	openDialogue('Nenek Wulan', hasPaperGlue
		? 'Nah, kertas dan lemnya sudah kau dapat dari pasar. Tinggal dijahit kuat-kuat, Nak — tambal dulu, baru jahit kelilingnya.'
		: 'Sobekannya di tengah, benangnya putus. Jahitan saja tidak cukup, Nak — tambal dulu dengan kertas layangan dan lem dari Pasar Bukit Angin, baru jahit kelilingnya. Pak Bimo menjual kertas warna; lemnya ia simpan di peti belakang warung.', [
		{text: '"Baik, Nek. Aku ke pasar."', run: () => sayToast('Pergi ke Pasar Bukit Angin lewat jalan di kiri bengkel. (Market: coloured paper + glue.)')},
		{text: '"Soal jarumnya, Nek..."', run: nenekTradeOffer}
	]);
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
				giveItem('tail'); giveItem('spool');
				setObjective(2,'Read the wind flags, then fit the right tail');
				openDialogue('Nenek Wulan', 'Baca tiga bendera di teras: miring sedang berarti angin sedang. Pasang ekor yang cocok, Nak.', [
					{text: '"Aku ke teras bendera, Nek."', run: () => sayToast('Pergi ke Pintu Teras Bendera di kanan. Dapat: Ekor Layangan + Gulungan Benang.')}
				]);
				G.dialogue.memoryText = wulanMemoryBadge();
			}
		}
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
		{text: 'Tulis: "Untuk Kakek"', run: () => chooseKiteWords('Untuk Kakek')},
		{text: 'Tulis: "Bukit Angin Selamanya"', run: () => chooseKiteWords('Bukit Angin Selamanya')},
		{text: 'Tulis: "Terbang, Sinta!"', run: () => chooseKiteWords('Terbang, Sinta!')}
	]);
	G.dialogue.memoryText = wulanMemoryBadge();
}
function chooseKiteWords(words) {
	G.flags.kiteWords = words;
	rememberChoice('Menulis "'+words+'" di layangan');
	openDialogue('Sinta', '"'+words+'"... bagus. Sekarang, angin — bawa layangan Kakek pulang ke langit. (Now, wind — carry Grandfather\'s kite home to the sky.)', [
		{text: 'Siapkan peluncuran', run: prepareLaunch}
	]);
}
export const TAIL_NAMES = {1: 'Ekor Pendek', 2: 'Ekor Sedang', 3: 'Ekor Panjang'};
export function windName(strength) {
	return strength === 1 ? 'LEMAH (gentle)' : strength === 3 ? 'KUAT (strong)' : 'SEDANG (steady)';
}
export function windAt() {
	return WIND_TODAY;
}
export function tailNeededForWind(strength) {
	return strength;
}
export function windGustNow() {
	return 0.5+0.5*Math.sin(G.animT*0.7)*Math.sin(G.animT*0.23+1.7);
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
			G.flags.helpedWind = true; G.flags.needleGiven = true;
			rememberTrade('windHelp');
			openDialogue('Nenek Wulan', 'Rapi. Tiga putaran penuh, tidak kusut sama sekali. Ini jarumnya, Nak — dan benang yang kau gulung sendiri.', [
				{text: '"Terima kasih, Nek!"', run: () => { giveItem('needle'); giveItem('thread'); sayToast('Dapat: Jarum + Benang. Gabungkan keduanya di tas untuk membuat Set Jahit.'); }}
			]);
		} else {
			sayToast('Memutar gulungan... ('+G.windSpoolCount+'/3)');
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
		if (!hasItem('paper') || !hasItem('glue')) {
			const missing = !hasItem('paper') && !hasItem('glue') ? 'kertas layangan dan lem' : !hasItem('paper') ? 'kertas layangan' : 'lem';
			openDialogue('Sinta', 'Set jahit sudah siap, tapi sobekan sebesar ini harus ditambal dulu. Aku masih butuh '+missing+' dari Pasar Bukit Angin. (Patch first: paper + glue, then stitch.)');
			return;
		}
		openDialogue('Sinta', 'Kertas '+(G.flags.paperColorName || 'warna')+', lem, dan set jahit sudah lengkap. Tambal dan jahit sobekan layangan Kakek sekarang?', [
			{
				text: 'Tambal + jahit layangan Kakek',
				run: () => {
					removeItem('sewingKit'); removeItem('paper'); removeItem('glue');
					G.flags.kiteMended = true;
					playSuccessSound();
					openDialogue('Sinta', 'Lem kertasnya... satu jahitan... dua... selesai! Tambalannya kuat dan rapi. Nenek harus lihat ini. (Glue the paper… one stitch… two… done! Strong and neat. Grandmother must see this.)', [
						{text: 'Tunjukkan ke Nenek', run: () => sayToast('Bicara dengan Nenek Wulan. (Show Grandmother the mended kite.)')}
					]);
				}
			},
			{text: 'Nanti dulu', run: () => {}}
		]);
		return;
	}
	if (hasItem('needle') || hasItem('thread')) {
		openDialogue('Sinta', 'Sobek di tengah, benangnya putus. Gabungkan Jarum dan Benang di tas jadi Set Jahit — dan jangan lupa kertas + lem dari pasar untuk tambalannya.');
		return;
	}
	G.flags.sawTear = true;
	setObjective(1,"Get kite paper + glue at the market, and a needle from Grandmother");
	openDialogue('Sinta', 'Layangan Kakek sobek di tengah... benangnya putus. Aku butuh kertas layangan dan lem dari pasar, plus jarum dan benang dari Nenek. (Paper + glue at the market; needle from Grandmother.)');
}
function readWindFlags() {
	G.flags.readFlags = true;
	playWindGustSound();
	openDialogue('Sinta', 'Tiga bendera berkibar miring sedang — tidak landai, tidak mendatar. Angin hari ini: SEDANG (steady). Ekor layangan harus yang sedang juga. (Three flags stream at a steady tilt — not drooping, not flat. Today\'s wind is STEADY, so the tail must be medium too.)');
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
	const choices = [
		{text: 'Pasang Ekor Pendek', run: () => attachTail(1)},
		{text: 'Pasang Ekor Sedang', run: () => attachTail(2)},
		{text: 'Pasang Ekor Panjang', run: () => attachTail(3)}
	];
	if (hasItem('ribbon') && !G.flags.ribbonTied) {
		choices.push({text: 'Ikat pita pasar ke ekor layangan', run: tieRibbon});
	}
	openDialogue('Sinta', 'Angin hari ini SEDANG. Ekor mana yang kupasang ke layangan Kakek? (Today\'s wind is STEADY. Which tail do I fit?)', choices);
}
function tieRibbon() {
	G.flags.ribbonTied = true;
	removeItem('ribbon');
	playSuccessSound();
	rememberChoice('Mengikat pita pasar ke ekor layangan');
	openDialogue('Sinta', 'Pita pasar terikat di ekor layangan — warnanya berkibar seperti bendera kecil. Sekarang pasang ekor yang cocok dengan angin. (The market ribbon is tied to the tail. Now fit the tail that matches the wind.)', [
		{text: 'Pasang ekor', run: fitKiteTail}
	]);
}
function attachTail(length) {
	G.tailLength = length;
	if (length === WIND_TODAY) {
		playSuccessSound();
		setObjective(3,'Climb to the summit and launch the kite');
		openDialogue('Sinta', 'Pas! Layangannya tegak dan tenang, ekornya menari mengikuti angin. Ke puncak sekarang — matahari hampir tenggelam. (Perfect — upright and calm, the tail dancing with the wind. To the summit now.)', [
			{text: 'Ke Jalan Puncak', run: () => sayToast('Pergi lewat Jalan ke Puncak di kanan.')}
		]);
		return;
	}
	G.tailWobbleT = 2.2; G.tailTries = (G.tailTries || 0)+1;
	playWobbleSound();
	if (length < WIND_TODAY) {
		openDialogue('Sinta', 'Layangan berputar-putar! Ekor PENDEK tidak sanggup menahan angin '+windName(WIND_TODAY)+'. Bendera tadi benar — pasang ekor yang lebih panjang. (It spins — a SHORT tail cannot hold a '+windName(WIND_TODAY)+' wind. Fit a longer tail.)');
	} else {
		openDialogue('Sinta', 'Hidung layangan menunduk berat... ekor PANJANG memberatkan angin '+windName(WIND_TODAY)+'. Bendera tadi benar — pasang ekor yang lebih pendek. (Its nose dives — a LONG tail drags in a '+windName(WIND_TODAY)+' wind. Fit a shorter tail.)');
	}
}
function climbToSummit() {
	if (G.tailLength !== WIND_TODAY) {
		openDialogue('Sinta', 'Belum. Ekor layangan harus pas dulu, kalau tidak layangan Kakek akan jatuh di depan semua orang.');
		return;
	}
	goToScene('summit',-9.5,1.8);
}
function prepareLaunch() {
	if (G.flags.launched) return;
	if (!G.flags.kiteWords) {
		openDialogue('Sinta', 'Sebentar. Nenek bilang tulis sesuatu dulu di layangan ini, seperti Kakek dulu. Bicara dengan Nenek. (Write on the kite first — talk to Grandmother.)');
		return;
	}
	if (G.flags.gustCaught) { gustReleaseStep(); return; }
	openDialogue('Sinta', 'Di puncak, angin datang bergelombang: jeda tenang, lalu hembusan naik, lalu puncaknya. Kakek selalu melepas layangan saat hembusan naik — tidak terlalu awal, tidak terlalu keras. Rasakan dulu ritmenya. (At the summit the wind comes in waves: a lull, then a rising gust, then its peak. Grandfather always released on the rising gust.)', [
		{text: 'Rasakan ritme angin', run: gustTimingStep},
		{text: 'Tunggu sebentar', run: () => {}}
	]);
}
function gustTimingStep() {
	openDialogue('Sinta', 'Daun-daun bergetar... jeda... sekarang hembusan mulai naik, puncaknya sebentar lagi. Kapan kulepas layangannya? (The leaves stir… a lull… now the gust is rising, its peak close behind. When do I release?)', [
		{text: 'Lepas saat jeda tenang', run: () => gustMiss('jeda')},
		{text: 'Lepas saat hembusan naik', run: gustCaught},
		{text: 'Lepas tepat di puncak hembusan', run: () => gustMiss('puncak')}
	]);
}
function gustMiss(kind) {
	G.flags.gustTries = (G.flags.gustTries || 0)+1;
	playWobbleSound();
	const line = kind === 'jeda'
		? 'Layangan tenggelam — jeda tenang tidak cukup kuat mengangkatnya. Tunggu hembusan yang sedang naik. (It sinks — a lull cannot lift it. Wait for the rising gust.)'
		: 'Benangnya menegang keras — puncak hembusan terlalu kasar, layangan nyaris terbalik. Lepas sedikit lebih awal, saat hembusan naik. (Too harsh — the peak nearly flips it. Release earlier, on the rise.)';
	openDialogue('Sinta', line, [
		{text: 'Coba lagi — rasakan ritmenya', run: gustTimingStep}
	]);
}
function gustCaught() {
	G.flags.gustCaught = true;
	playSuccessSound();
	openDialogue('Sinta', 'Pas! Hembusan naik menangkap layangan dan mengangkatnya mulus. Sekarang benangnya — bagaimana kuulur? (Caught it — the rising gust lifts the kite smoothly. Now, how do I feed the string?)', [
		{text: 'Tarik benang keras-keras', run: () => gustStringMiss('tarik')},
		{text: 'Ukur benang perlahan dan stabil', run: launchTheKite},
		{text: 'Pegang erat, jangan diulur', run: () => gustStringMiss('tahan')}
	]);
}
function gustReleaseStep() {
	openDialogue('Sinta', 'Hembusan naik sudah kutangkap. Ulur benangnya perlahan dan stabil — terbangkan layangan Kakek sekarang? (The rising gust is caught. Feed the string out slowly and steadily?)', [
		{text: 'Ukur benang perlahan — terbangkan!', run: launchTheKite},
		{text: 'Tunggu sebentar', run: () => {}}
	]);
}
function gustStringMiss(kind) {
	G.flags.gustTries = (G.flags.gustTries || 0)+1;
	playWobbleSound();
	const line = kind === 'tarik'
		? 'Layangan tersentak turun — benang tidak boleh ditarik keras. Ulur perlahan dan stabil. (It jerks down — never yank. Feed the string out steadily.)'
		: 'Layangan tertahan dan goyah — benang harus diulur agar ia bisa naik. Ulur perlahan dan stabil. (Held tight, it stalls. Let the string out steadily so it can climb.)';
	openDialogue('Sinta', line, [
		{text: 'Ukur benang perlahan dan stabil', run: launchTheKite}
	]);
}
export function launchTheKite() {
	G.flags.launched = true; G.launchT = 0;
	playLaunchSound();
	setObjective(3,"Grandfather's kite is flying! The festival begins");
	sayToast('Layangan Kakek terbang!',5);
}
export function currentHintText() {
	if (G.ended) return 'Layangan Kakek sudah terbang. Festival Angin dimulai!';
	if (G.scene === 'summit') {
		if (!G.flags.kiteWords) return 'Bicara dengan Nenek Wulan — ia ingin kau menulis sesuatu di layangan.';
		if (!G.flags.gustCaught) return 'Klik layangan: rasakan ritme angin, lalu lepas tepat saat hembusan naik — bukan saat jeda, bukan di puncak hembusan.';
		return 'Klik layangan Kakek untuk meluncurkannya.';
	}
	if (G.tailLength === WIND_TODAY) return 'Ekor sudah pas. Pergi lewat Jalan ke Puncak di kanan teras bendera.';
	if (G.flags.tailGiven) {
		if (!G.flags.readFlags) return 'Klik Bendera Angin di teras untuk membaca angin hari ini.';
		return 'Angin hari ini SEDANG. Pasang Ekor Sedang di layangan.';
	}
	if (G.flags.kiteMended) return 'Tunjukkan layangan yang sudah dijahit ke Nenek Wulan.';
	if (hasItem('sewingKit') && hasItem('paper') && hasItem('glue')) return 'Klik layangan Kakek di meja: tambal, lem, lalu jahit.';
	if (G.flags.crateJob && !G.flags.crateDone) return 'Susun peti Pak Bimo: kecil → sedang → besar. (Sudah '+(G.crateStep || 0)+'/3)';
	if (G.flags.glueClue && !G.flags.glueGiven) return 'Klik peti kecil berdebu di belakang warung Pak Bimo.';
	if (G.flags.glueHint && !G.flags.glueGiven) return 'Periksa peti-peti di belakang warung Pak Bimo — lemnya di bawah tali.';
	if (G.flags.sawTear && !hasItem('paper')) return 'Ke Pasar Bukit Angin (jalan di kiri bengkel): kertas warna dari Pak Bimo — tukar kelereng atau bantu menyusun peti.';
	if (G.flags.sawTear && !hasItem('glue')) return 'Tanya Pak Bimo soal lem, lalu periksa peti di belakang warungnya.';
	if (hasItem('sewingKit')) return 'Set jahit siap — tapi tambalannya butuh kertas + lem dari pasar dulu.';
	if (hasItem('needle') && hasItem('thread')) return 'Klik Jarum di tas, lalu klik Benang — keduanya jadi Set Jahit.';
	if (G.flags.helpingWind && !G.flags.helpedWind) return 'Klik Gulungan Benang di meja tiga kali. ('+G.windSpoolCount+'/3)';
	if (G.flags.askedNeedle) return 'Bicara dengan Nenek: tukar kelereng biru, atau bantu menggulung benang.';
	if (!G.flags.tookMarbles) return 'Klik layangan Kakek untuk melihat sobekannya. Kelereng biru di bangku mungkin berguna.';
	return 'Bicara dengan Nenek Wulan tentang layangan yang sobek.';
}
export function askForHint() {
	G.stats.hints += 1;
	playUiClickSound();
	sayToast('Hint · Petunjuk: '+currentHintText(),6);
}
export const SCENE_NAMES = {
	workshop: 'Kite Workshop Terrace',
	market: 'Bukit Angin Market',
	flags: 'Wind Flag Terrace',
	summit: 'Launch Summit'
};
export function goToScene(scene, arriveX, arriveZ) {
	G.scene = scene;
	G.sinta.x = arriveX; G.sinta.z = arriveZ;
	G.sinta.tx = arriveX; G.sinta.tz = arriveZ;
	G.sinta.walking = false; G.hover = null;
	playWindGustSound();
	announceStatus(SCENE_NAMES[scene]+'. '+G.objective);
}
export function activateHotspot(hotspot) {
	walkSintaTo(hotspot.stand[0], hotspot.stand[1], () => runHotspotStory(hotspot.id));
}
function runHotspotStory(id) {
	if (id === 'kite') return examineOrMendKite();
	if (id === 'nenek' || id === 'nenekFlags' || id === 'nenekSummit') return talkToNenek();
	if (id === 'marbles') return takeMarbles();
	if (id === 'spool') return windThreadSpool();
	if (id === 'photo') return lookAtGrandfatherPhoto();
	if (id === 'chime') return listenToWindChime();
	if (id === 'toFlags') return goToScene('flags',-9.5,1.6);
	if (id === 'toWorkshop') return goToScene('workshop',9.8,1.4);
	if (id === 'flags') return readWindFlags();
	if (id === 'kiteStand') return fitKiteTail();
	if (id === 'valley') return lookOverTerracedValley();
	if (id === 'toSummit') return climbToSummit();
	if (id === 'toFlagsBack') return goToScene('flags',9.8,1.4);
	if (id === 'launchKite') return prepareLaunch();
	if (id === 'sunset') return watchSunset();
	if (id === 'toMarket') return goToScene('market',-9.5,1.6);
	if (id === 'toWorkshopM') return goToScene('workshop',-9.8,1.4);
	if (id === 'merchant') return talkToMerchant();
	if (id === 'paperStall') return talkToMerchant();
	if (id === 'crateSmall') return clickCrate(1);
	if (id === 'crateMedium') return clickCrate(2);
	if (id === 'crateLarge') return clickCrate(3);
	if (id === 'backCrates') return examineBackCrates();
	if (id === 'glueCrate') return takeGlue();
	if (id === 'ribbonStall') return takeRibbon();
	if (id === 'marketSign') return lookAtMarketSign();
}
function lookAtGrandfatherPhoto() {
	const lines = [
		'Foto Kakek muda, memegang layangan merah ini. Senyumnya lebar sekali.',
		'Di belakang foto tertulis: "Angin sore selalu pulang ke Bukit Angin."',
		'Nenek bilang Kakek menerbangkan layangan ini tiap Festival Angin, tanpa pernah absen.'
	];
	G.flags.photoSeen = ((G.flags.photoSeen || 0)+1);
	openDialogue('Sinta', lines[(G.flags.photoSeen-1)%lines.length]);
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
export const PAPER_COLORS = [
	{id: 'brick', name: 'Merah Bata', en: 'brick red', hex: '#c0392b'},
	{id: 'gold', name: 'Kuning Kunyit', en: 'turmeric gold', hex: '#e6a817'},
	{id: 'sky', name: 'Biru Langit', en: 'sky blue', hex: '#3a7bd5'}
];
function updateMarketObjective() {
	if (hasItem('paper') && hasItem('glue')) {
		setObjective(1,"Mend the kite: patch it, glue it, stitch it");
	} else if (hasItem('paper')) {
		setObjective(1,'Find the glue behind Pak Bimo\'s stall');
	} else if (hasItem('glue')) {
		setObjective(1,'Get coloured kite paper from Pak Bimo');
	}
}
function choosePaperColor() {
	openDialogue('Pak Bimo', 'Kertas layangan warna-warni, kuat dan ringan. Pilih warnanya, Nak — tambalanmu akan terlihat dari jauh nanti. (Coloured kite paper, strong and light. Choose a colour — your patch will show from far away.)', PAPER_COLORS.map((c) => ({
		text: 'Kertas '+c.name+' ('+c.en+')',
		run: () => {
			G.flags.paperColor = c.hex; G.flags.paperColorName = c.name;
			G.flags.paperGiven = true;
			giveItem('paper');
			rememberChoice('Memilih kertas '+c.name);
			playSuccessSound();
			updateMarketObjective();
			sayToast('Dapat: Kertas Layangan '+c.name+'. '+(hasItem('glue') ? 'Bahan tambalan lengkap — kembali ke bengkel!' : 'Sekarang cari lemnya.'));
		}
	})));
}
export function talkToMerchant() {
	if (G.flags.paperGiven && G.flags.glueGiven) {
		openDialogue('Pak Bimo', 'Kertas dan lem sudah lengkap, Nak. Cepat jahit layangan Kakekmu — festival tidak menunggu matahari.');
		return;
	}
	const choices = [];
	if (!G.flags.paperGiven && hasItem('marbles')) {
		choices.push({
			text: '"Tukar kelereng biruku dengan kertas warna, Pak." (Barter: blue marbles for kite paper)',
			run: () => {
				removeItem('marbles'); G.flags.paperBarter = true;
				rememberChoice('Menukar kelereng biru di pasar');
				openDialogue('Pak Bimo', 'Kelereng biru! Anakku mengoleksinya. Adil — kertasnya untukmu, Nak.', [
					{text: '"Terima kasih, Pak!"', run: choosePaperColor}
				]);
			}
		});
	}
	if (!G.flags.paperGiven && !G.flags.crateDone) {
		choices.push({
			text: '"Aku bantu menyusun peti, Pak." (Help stack the crates)',
			run: () => {
				G.flags.crateJob = true; G.crateStep = 0; G.crateTries = 0;
				openDialogue('Pak Bimo', 'Wah, terima kasih! Susun petinya di samping warung: mulai dari yang paling kecil, lalu sedang, terakhir yang besar. Salah urutan, tumpukannya goyang. (Stack the crates beside the stall: smallest first, then medium, largest last — wrong order and the stack wobbles.)', [
					{text: '"Siap, Pak."', run: () => sayToast('Klik peti: kecil → sedang → besar. (Stack: small → medium → large.)')}
				]);
			}
		});
	}
	if (!G.flags.glueGiven) {
		choices.push({
			text: '"Lemnya disimpan di mana, Pak?" (Ask where the glue is)',
			run: () => {
				G.flags.glueHint = true;
				openDialogue('Pak Bimo', 'Lem layangan? Ada di peti kecil di belakang warung, di bawah gulungan tali. Ambil saja, Nak — petinya berdebu, hati-hati.', [
					{text: '"Aku cari, Pak."', run: () => sayToast('Periksa peti-peti di belakang warung. (Check the crates behind the stall.)')}
				]);
			}
		});
	}
	choices.push({
		text: '"Lihat layangan Kakek yang sobek, Pak." (Show the torn kite)',
		run: () => {
			G.flags.showedKiteMarket = true;
			openDialogue('Pak Bimo', 'Wah, sobek di tengah... ini layangan merah Kakekmu yang legendaris itu! Tambal dengan kertas warna dan lem, lalu jahit kelilingnya — kuat lagi seperti dulu.', [
				{text: '"Itu rencanaku, Pak."', run: talkToMerchant}
			]);
		}
	});
	choices.push({
		text: '"Nanti saja, Pak."',
		run: () => sayToast('Pak Bimo melambai. "Warung Bimo selalu buka, Nak."')
	});
	openDialogue('Pak Bimo', 'Selamat datang di Pasar Bukit Angin, Nak Sinta! Kertas layangan, lem, pita festival — semua ada. Butuh apa?', choices);
}
export function clickCrate(size) {
	const names = {1: 'kecil', 2: 'sedang', 3: 'besar'};
	if (G.flags.crateDone) {
		openDialogue('Sinta', 'Tumpukan petinya rapi: kecil, sedang, besar. Pak Bimo senang sekali.');
		return;
	}
	if (!G.flags.crateJob) {
		openDialogue('Sinta', 'Peti-peti dagangan Pak Bimo, tiga ukuran. Menyusunnya tanpa diminta rasanya tidak sopan — bicara dengan Pak Bimo dulu.');
		return;
	}
	const expected = (G.crateStep || 0)+1;
	if (size === expected) {
		G.crateStep = expected;
		playPickupSound();
		if (expected >= 3) {
			G.flags.crateDone = true;
			playSuccessSound();
			openDialogue('Pak Bimo', 'Rapi sekali! Kecil, sedang, besar — tumpukannya kokoh. Sesuai janji: kertas layangan untukmu, Nak.', [
				{text: '"Terima kasih, Pak!"', run: choosePaperColor}
			]);
		} else {
			sayToast('Peti '+names[size]+' terangkat. ('+expected+'/3) Berikutnya: peti '+names[expected+1]+'.');
		}
		return;
	}
	G.crateTries = (G.crateTries || 0)+1;
	playWobbleSound();
	sayToast('Goyang! Urutannya salah — mulai dari peti paling kecil, lalu sedang, terakhir besar. (Small → medium → large.)');
}
function examineBackCrates() {
	if (G.flags.glueGiven) {
		openDialogue('Sinta', 'Peti kecilnya sudah kosong. Lemnya sudah di tasku.');
		return;
	}
	if (!G.flags.glueHint) {
		openDialogue('Sinta', 'Peti-peti di belakang warung Pak Bimo. Mengintip tanpa izin itu tidak sopan — tanya Pak Bimo dulu soal lemnya.');
		return;
	}
	if (!G.flags.glueClue) {
		G.flags.glueClue = true;
		playChimeSound();
		openDialogue('Sinta', 'Di bawah gulungan tali... ada peti kecil berdebu. Ini pasti yang Pak Bimo maksud. Klik peti kecil itu.');
		return;
	}
	openDialogue('Sinta', 'Peti kecil berdebu di bawah tali. Klik peti itu untuk mengambil lemnya.');
}
function takeGlue() {
	if (G.flags.glueGiven) return;
	G.flags.glueGiven = true;
	giveItem('glue');
	playSuccessSound();
	updateMarketObjective();
	sayToast('Dapat: Lem Layangan. '+(hasItem('paper') ? 'Bahan tambalan lengkap — kembali ke bengkel!' : 'Sekarang kertas warnanya dari Pak Bimo.'));
}
function takeRibbon() {
	if (G.flags.tookRibbon) {
		openDialogue('Sinta', 'Pita festivalnya sudah kupakai untuk ekor layangan nanti.');
		return;
	}
	G.flags.tookRibbon = true;
	giveItem('ribbon');
	sayToast('Dapat: Pita Festival — gratis untuk anak yang mau menerbangkan layangan. Ikatkan di ekor nanti.');
}
function lookAtMarketSign() {
	openDialogue('Sinta', '"Pasar Bukit Angin — kertas, lem, pita, dan layangan terbaik se-lembah." Kakek pasti sering ke sini dulu.');
}
