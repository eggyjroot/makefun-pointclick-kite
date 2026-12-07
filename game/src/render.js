// Renderer, camera, HUD.
import * as THREE from 'three';
import { G, formatClock, toggleMute, isMuted } from './state.js';
import { W, HOTSPOTS, hotspotVisible, buildEnvironment, buildAllScenes, showScene, animateWorld, refreshKiteTextures } from './world.js';
import { poseSinta, poseNenek, poseMerchant, stepSintaWalk } from './characters.js';
import { ITEM_DEFS, clickInventoryItem, chooseDialogueOption, advanceDialogue, askForHint, SCENE_NAMES } from './story.js';
import {
	ACHIEVEMENTS, renderJournal, questSignature, earnedAchievements, endingVariant, runRank,
	toggleJournal, toggleHotspots, areHotspotsLit, isJournalOpen, saveGame, loadGame, applySave
} from './gap.js';
export const CAMERA_PRESETS = {
	workshop: {pos: [-0.4,4.4,12.4], target: [0,1.7,-1.6]},
	market: {pos: [0,4.6,12.6], target: [0.2,1.9,-1.9]},
	flags: {pos: [0,5.1,12.8], target: [0,2.1,-1.9]},
	summit: {pos: [0.6,4.4,12.4], target: [0.4,2.0,-1.9]}
};
let renderer = null;
let scene = null;
let camera = null;
const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();
const camPosGoal = new THREE.Vector3();
const camTargetGoal = new THREE.Vector3();
let camOverride = null;
const labelEls = new Map();
let lastDialogueKey = '';
let lastInventoryKey = '';
let lastHudKey = '';
const VERB_ICONS = {
	'Look': '<svg viewBox="0 0 24 24"><path d="M12 5C6 5 2.5 9.5 1 12c1.5 2.5 5 7 11 7s9.5-4.5 11-7C21.5 9.5 18 5 12 5z"/><circle cx="12" cy="12" r="3.2"/></svg>',
	'Talk': '<svg viewBox="0 0 24 24"><path d="M4 4h16v11H9l-5 4z"/><circle cx="8.5" cy="9.5" r="1.3"/><circle cx="12.5" cy="9.5" r="1.3"/><circle cx="16.5" cy="9.5" r="1.3"/></svg>',
	'Use': '<svg viewBox="0 0 24 24"><path d="M8 21V9.5a1.8 1.8 0 0 1 3.6 0V5a1.8 1.8 0 0 1 3.6 0v4.5a1.8 1.8 0 0 1 3.6 0V11c0 5-2.6 10-7.2 10S8 18 8 21z"/></svg>',
	'Take': '<svg viewBox="0 0 24 24"><path d="M8 21V9.5a1.8 1.8 0 0 1 3.6 0V5a1.8 1.8 0 0 1 3.6 0v4.5a1.8 1.8 0 0 1 3.6 0V11c0 5-2.6 10-7.2 10S8 18 8 21z"/></svg>',
	'Go': '<svg viewBox="0 0 24 24"><path d="M3 11h13V6l7 6-7 6v-5H3z"/></svg>'
};
const ITEM_ICONS = {
	marbles: '<svg viewBox="0 0 24 24"><circle cx="9" cy="14" r="5"/><circle cx="16" cy="9" r="4"/></svg>',
	needle: '<svg viewBox="0 0 24 24"><path d="M4 20L17 7l3-3-1 4L7 20z"/><circle cx="17.5" cy="6.5" r="1.6"/></svg>',
	thread: '<svg viewBox="0 0 24 24"><path d="M7 4h10v3H7zM7 17h10v3H7zM8 7c4 2 4 8 8 10M16 7c-4 2-4 8-8 10"/></svg>',
	sewingKit: '<svg viewBox="0 0 24 24"><path d="M4 20L17 7l3-3-1 4L7 20z"/><path d="M6 16c3 1 6-1 8-4"/></svg>',
	tail: '<svg viewBox="0 0 24 24"><path d="M12 3v4M8 7h8l-1.5 4h-5zM9.5 11h5L13 15h-2zM10.5 15h3L12.7 19h-1.4z"/></svg>',
	spool: '<svg viewBox="0 0 24 24"><path d="M7 4h10v3H7zM7 17h10v3H7zM8 7c4 2 4 8 8 10M16 7c-4 2-4 8-8 10"/></svg>',
	paper: '<svg viewBox="0 0 24 24"><path d="M12 3l6 7-6 11L6 10z"/><path d="M6 10h12M12 3v18"/></svg>',
	glue: '<svg viewBox="0 0 24 24"><path d="M10 3h4v3h-4zM9 6h6l1 4v9a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-9z"/><path d="M12 12c1.6 2 1.6 4 0 5-1.6-1-1.6-3 0-5z"/></svg>',
	ribbon: '<svg viewBox="0 0 24 24"><path d="M8 3c3 2 5 6 4 10l-3 8-2-4-3 3 1-7c-1-4 0-8 3-10z"/><path d="M16 3c-2 3-2 7 0 10l3 6 2-4 2 3-2-8c0-3-2-6-5-7z"/></svg>'
};
export function initRenderer(canvas) {
	renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
	renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1)*1.5,2));
	renderer.setSize(window.innerWidth,window.innerHeight);
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFSoftShadowMap;
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.18;
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	scene = new THREE.Scene();
	camera = new THREE.PerspectiveCamera(46,window.innerWidth/window.innerHeight,0.1,400);
	buildEnvironment(scene);
	const pmrem = new THREE.PMREMGenerator(renderer);
	const envScene = new THREE.Scene();
	envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50,16,12),new THREE.MeshBasicMaterial({side: THREE.BackSide, color: 0xbfd9ea})));
	const envSun = new THREE.Mesh(new THREE.SphereGeometry(6,12,8),new THREE.MeshBasicMaterial({color: 0xffe3ae}));
	envSun.position.set(18,22,12);
	envScene.add(envSun);
	const envGround = new THREE.Mesh(new THREE.CircleGeometry(48,24),new THREE.MeshBasicMaterial({color: 0x8a6a42}));
	envGround.rotation.x = -Math.PI/2;
	envGround.position.y = -4;
	envScene.add(envGround);
	scene.environment = pmrem.fromScene(envScene,0.04).texture;
	buildAllScenes(scene);
	applyCameraPreset(G.scene,true);
	buildLabelLayer();
	buildHud();
	window.addEventListener('resize',() => {
		camera.aspect = window.innerWidth/window.innerHeight;
		camera.updateProjectionMatrix();
		renderer.setSize(window.innerWidth,window.innerHeight);
	});
	return {renderer, scene, camera};
}
export function getCamera() { return camera; }
export function getRenderer() { return renderer; }
export function applyCameraPreset(name, snap) {
	const p = CAMERA_PRESETS[name];
	camPosGoal.set(p.pos[0], p.pos[1], p.pos[2]);
	camTargetGoal.set(p.target[0], p.target[1], p.target[2]);
	if (snap) {
		camPos.copy(camPosGoal);
		camTarget.copy(camTargetGoal);
	}
}
export function setCameraOverride(pos, target) {
	camOverride = pos ? {pos: new THREE.Vector3(pos[0], pos[1], pos[2]), target: new THREE.Vector3(target[0], target[1], target[2])} : null;
	if (camOverride) {
		camPos.copy(camOverride.pos);
		camTarget.copy(camOverride.target);
	}
}
function buildLabelLayer() {
	const layer = document.getElementById('labels');
	for (const sceneName of Object.keys(HOTSPOTS)) {
		for (const def of HOTSPOTS[sceneName]) {
			const el = document.createElement('div');
			el.className = 'hotspot-label';
			el.dataset.id = def.id;
			el.innerHTML = '<span class="verb-icon">'+(VERB_ICONS[def.verb] || '')+'</span><span class="verb-text">'+def.verb+': '+def.label+'</span>';
			layer.appendChild(el);
			labelEls.set(def.id, el);
		}
	}
}
function buildHud() {
	document.getElementById('btn-hint').addEventListener('click', () => askForHint());
	document.getElementById('btn-journal').addEventListener('click', () => {
		toggleJournal();
		syncHud(true);
	});
	document.getElementById('btn-hotspots').addEventListener('click', () => {
		toggleHotspots();
		syncHud(true);
	});
	document.getElementById('btn-sound').addEventListener('click', () => {
		toggleMute();
		syncHud(true);
	});
	document.getElementById('dialogue-panel').addEventListener('click', (e) => {
		if (e.target.closest('.choice-btn')) return;
		advanceDialogue();
	});
	document.getElementById('onboarding').addEventListener('click', () => {
		G.onboarding = false;
		syncHud(true);
	});
	const save = loadGame();
	const contBtn = document.getElementById('onboarding-continue');
	if (save && save.flags && Object.keys(save.flags).length) {
		contBtn.style.display = 'inline-block';
		contBtn.addEventListener('click', (e) => {
			e.stopPropagation();
			if (applySave(save)) syncHud(true);
		});
	}
}
let lastQuestSig = '';
function syncHud(force) {
	const key = [G.scene, G.chapter, G.objective, G.flags.readFlags ? 1 : 0, isMuted() ? 1 : 0, G.onboarding ? 1 : 0, questSignature(), areHotspotsLit() ? 1 : 0, isJournalOpen() ? 1 : 0].join('|');
	if (!force && key === lastHudKey) return;
	lastHudKey = key;
	document.getElementById('objective-scene').textContent = 'Chapter '+G.chapter+'/3 · '+SCENE_NAMES[G.scene];
	document.getElementById('objective-text').textContent = 'Goal: '+G.objective;
	document.getElementById('wind-bars').innerHTML = [1,2,3].map((n) => '<span class="wind-bar'+(n <= 2 ? ' lit' : '')+'" style="height:'+(8+n*5)+'px"></span>').join('');
	document.getElementById('btn-sound').textContent = isMuted() ? 'Sound ✗' : 'Sound ✓';
	document.getElementById('onboarding').style.display = G.onboarding ? 'flex' : 'none';
	document.querySelectorAll('.loc-chip').forEach((chip) => {
		chip.classList.toggle('current', chip.dataset.scene === G.scene);
	});
	renderJournal();
	const sig = questSignature();
	if (sig !== lastQuestSig) {
		lastQuestSig = sig;
		if (!G.onboarding) saveGame();
	}
}
function syncDialogue() {
	const panel = document.getElementById('dialogue-panel');
	const d = G.dialogue;
	const toast = G.toast;
	const key = d ? d.speaker+'|'+d.text+'|'+(d.choices ? d.choices.map((c) => c.text).join('~') : '')+'|'+(d.memoryText || '') : (toast ? 'toast|'+toast.text : '');
	if (key === lastDialogueKey) return;
	lastDialogueKey = key;
	if (!d && (!toast || G.ended)) {
		panel.style.display = 'none';
		return;
	}
	panel.style.display = 'block';
	if (d) {
		document.getElementById('dlg-speaker').textContent = d.speaker;
		document.getElementById('dlg-speaker').style.display = 'inline-block';
		const mem = document.getElementById('dlg-memory');
		if (d.memoryText) {
			mem.textContent = '♥ Grandmother remembers: '+d.memoryText;
			mem.style.display = 'inline-block';
		} else {
			mem.style.display = 'none';
		}
		document.getElementById('dlg-text').textContent = d.text;
		const choicesEl = document.getElementById('dlg-choices');
		choicesEl.innerHTML = '';
		if (d.choices) {
			d.choices.forEach((c, i) => {
				const b = document.createElement('button');
				b.className = 'choice-btn';
				b.textContent = (i+1)+'. '+c.text;
				b.addEventListener('click', () => chooseDialogueOption(i));
				choicesEl.appendChild(b);
			});
		}
	} else {
		document.getElementById('dlg-speaker').style.display = 'none';
		document.getElementById('dlg-memory').style.display = 'none';
		document.getElementById('dlg-text').textContent = toast.text;
		document.getElementById('dlg-choices').innerHTML = '';
	}
}
function syncInventory() {
	const fresh = G.animT < (G.freshUntil || 0) ? (G.freshItem || '') : '';
	const key = G.inventory.join(',')+'|'+(G.selectedItem || '')+'|'+fresh;
	if (key === lastInventoryKey) return;
	lastInventoryKey = key;
	const strip = document.getElementById('inventory');
	strip.innerHTML = '';
	for (const id of G.inventory) {
		const chip = document.createElement('button');
		chip.className = 'inv-chip'+(G.selectedItem === id ? ' selected' : '')+(fresh === id ? ' fresh' : '');
		chip.innerHTML = '<span class="inv-icon">'+(ITEM_ICONS[id] || '')+'</span><span>'+ITEM_DEFS[id].short+'</span>';
		chip.title = ITEM_DEFS[id].name;
		chip.addEventListener('click', () => clickInventoryItem(id));
		strip.appendChild(chip);
	}
	strip.style.display = G.inventory.length ? 'flex' : 'none';
}
function syncEnding() {
	const card = document.getElementById('ending-card');
	if (!G.ended) {
		card.style.display = 'none';
		return;
	}
	card.style.display = 'block';
	const tailOk = G.tailLength === 2;
	const variant = endingVariant();
	const grade = G.stats.hints === 0 ? 'Legendary Kite Maker' : G.stats.hints <= 2 ? variant.title : 'Festival Friend';
	const earned = earnedAchievements();
	const earnedIds = new Set(earned.map((a) => a.id));
	document.getElementById('ending-badges').innerHTML =
		ACHIEVEMENTS.map((a) => '<span class="ach-badge'+(earnedIds.has(a.id) ? '' : ' locked')+'">'+(earnedIds.has(a.id) ? '★ ' : '☆ ')+a.label+'</span>').join('')+
		'<span class="ach-badge locked">Achievements '+earned.length+'/'+ACHIEVEMENTS.length+'</span>';
	document.getElementById('ending-stats').innerHTML =
		'<div class="proof-strip">4 SCENES · 9 PUZZLES · 9 ITEMS · 3 ENDINGS</div>' +
		'<div><span class="rank-badge">RANK '+runRank()+'</span> <b>Puzzles 9/9 · 100%</b> · Ending <b>'+variant.n+' of 3</b> — '+variant.title+'</div>' +
		'<div>Title: <b>'+grade+'</b> · Time: <b>'+formatClock(G.stats.elapsed)+'</b> · Hints: <b>'+G.stats.hints+'</b></div>' +
		'<div>Tail vs wind: <b>'+(tailOk ? 'Medium tail = steady wind ✓' : 'not fitted')+'</b>' +
		' · Gust: <b>'+(G.flags.gustCaught ? 'rising gust caught ✓' : 'not caught')+'</b>' +
		(G.flags.paperColorName ? ' · Patch: <b>'+G.flags.paperColorName+'</b>' : '')+
		(G.flags.ribbonTied ? ' · Market ribbon tied ✓' : '')+'</div>' +
		'<div>Grandmother remembers: <b>'+(G.stats.choices.join(' · ') || '-')+'</b></div>' +
		'<div>Words on the kite: <b>"'+(G.flags.kiteWords || '')+'"</b></div>';
	document.getElementById('ending-sub').textContent = variant.epilogue;
	document.getElementById('ending-gloss').textContent = variant.gloss;
}
const projV = new THREE.Vector3();
function syncLabels() {
	const w = window.innerWidth;
	const h = window.innerHeight;
	const current = W.scenes[G.scene];
	for (const entry of current.hotspots) {
		const def = entry.def;
		const el = labelEls.get(def.id);
		const visible = hotspotVisible(def);
		entry.hitMesh.visible = visible;
		const pinned = (G.showLabels && (!G.labelIds || G.labelIds.includes(def.id))) || areHotspotsLit();
		const hovered = G.hover === def;
		entry.ring.material.opacity = G.ended ? 0.0 : hovered ? 0.95 : pinned ? 0.4 : 0.0;
		entry.ring.scale.setScalar(hovered ? 1+0.16*Math.sin(G.animT*6) : 1);
		if (!visible || (!pinned && !hovered) || G.onboarding || G.ended) {
			el.style.display = 'none';
			continue;
		}
		el.classList.toggle('hotspot-lit',areHotspotsLit());
		projV.set(def.anchor[0],def.anchor[1],def.anchor[2]).project(camera);
		if (projV.z > 1) {
			el.style.display = 'none';
			continue;
		}
		el.style.display = 'flex';
		if (!el._halfW) el._halfW = el.offsetWidth/2+8;
		el.style.left = Math.max(el._halfW,Math.min(w-el._halfW,(projV.x*0.5+0.5)*w))+'px';
		el.style.top = Math.max(108,Math.min(h-60,(-projV.y*0.5+0.5)*h))+'px';
		el.classList.toggle('hovered',hovered);
	}
	for (const sceneName of Object.keys(HOTSPOTS)) {
		if (sceneName === G.scene) continue;
		for (const def of HOTSPOTS[sceneName]) {
			const el = labelEls.get(def.id);
			if (el) el.style.display = 'none';
		}
	}
}
let fxGroup = null;
let fxRing = null;
let fxPts = null;
function ensureFx() {
	if (fxGroup || !scene) return;
	fxGroup = new THREE.Group();
	fxRing = new THREE.Mesh(new THREE.RingGeometry(0.32,0.46,28),new THREE.MeshBasicMaterial({color: 0xffd98a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false}));
	fxRing.rotation.x = -Math.PI/2;
	fxRing.position.y = 0.06;
	fxGroup.add(fxRing);
	const pos = new Float32Array(14*3);
	const geo = new THREE.BufferGeometry();
	geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
	fxPts = new THREE.Points(geo,new THREE.PointsMaterial({color: 0xffc766, size: 0.16, transparent: true, opacity: 0.95, depthWrite: false}));
	fxGroup.add(fxPts);
	fxGroup.visible = false;
	scene.add(fxGroup);
}
function syncFx() {
	ensureFx();
	if (!fxGroup) return;
	const fx = G.fx;
	const age = fx ? G.animT-fx.t0 : 99;
	if (!fx || age < 0 || age > 1.1 || G.ended) { fxGroup.visible = false; return; }
	fxGroup.visible = true;
	fxGroup.position.set(fx.x,0,fx.z);
	const pulse = 1+age*1.6;
	fxRing.scale.setScalar(pulse);
	fxRing.material.opacity = 0.95*(1-age/1.1);
	const attr = fxPts.geometry.getAttribute('position');
	for (let i = 0; i < 14; i += 1) {
		const a = (i/14)*Math.PI*2;
		attr.setXYZ(i,Math.cos(a)*0.34*pulse,0.1+age*(0.5+(i%4)*0.16),Math.sin(a)*0.34*pulse);
	}
	attr.needsUpdate = true;
	fxPts.material.opacity = 0.95*(1-age/1.1);
}
let lastScene = G.scene;
let lastMended = false;
let lastWords = null;
export function renderFrame(dt) {
	if (G.scene !== lastScene) {
		lastScene = G.scene;
		showScene(G.scene);
		applyCameraPreset(G.scene,false);
	}
	if (G.flags.kiteMended !== lastMended || G.flags.kiteWords !== lastWords) {
		lastMended = G.flags.kiteMended;
		lastWords = G.flags.kiteWords;
		refreshKiteTextures();
	}
	if (!camOverride) {
		const p = CAMERA_PRESETS[G.scene];
		camPosGoal.set(p.pos[0],p.pos[1],p.pos[2]);
		camTargetGoal.set(p.target[0],p.target[1],p.target[2]);
		if (G.dialogue && G.camFocus) {
			camTargetGoal.lerp(new THREE.Vector3(G.camFocus.x,G.camFocus.y,G.camFocus.z),0.45);
			camPosGoal.lerp(new THREE.Vector3(G.camFocus.x*0.6,p.pos[1]-1.1,p.pos[2]-2.6),0.4);
		}
		const sway = G.frozen ? 0 : Math.sin(G.animT*0.22)*0.35;
		camPosGoal.x += sway;
		const k = G.frozen ? 1 : Math.min(1,dt*2.6);
		camPos.lerp(camPosGoal,k);
		camTarget.lerp(camTargetGoal,k);
	}
	camera.position.copy(camPos);
	camera.lookAt(camTarget);
	poseSinta(W.sinta,G.animT);
	for (const name of Object.keys(W.nenek)) {
		if (name === G.scene) poseNenek(W.nenek[name],G.animT);
	}
	if (W.merchant && G.scene === 'market') poseMerchant(W.merchant,G.animT);
	animateWorld(G.animT,G.frozen ? 0 : dt);
	syncFx();
	renderer.render(scene, camera);
	syncHud(false);
	syncDialogue();
	syncInventory();
	syncEnding();
	syncLabels();
}
export { stepSintaWalk };
