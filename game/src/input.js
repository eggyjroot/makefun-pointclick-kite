// input.js — raycast hotspot picking, click-to-walk, double-click to hurry,
// keyboard verbs. The cursor always teaches the verb before the click lands.

import * as THREE from 'three';
import { G, RUN_SPEED, WALK_SPEED, toggleMute } from './state.js';
import { toggleJournal, toggleHotspots } from './gap.js';
import { W, hotspotVisible } from './world.js';
import { getCamera } from './render.js';
import { activateHotspot, useSelectedItemOnHotspot, advanceDialogue, chooseDialogueOption, askForHint } from './story.js';
import { walkSintaTo } from './characters.js';

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const groundHit = new THREE.Vector3();
let lastClickAt = 0;
let lastClickHotspot = null;

function pickHotspot(clientX, clientY) {
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, getCamera());
  const current = W.scenes[G.scene];
  const meshes = current.hotspots.filter((h) => hotspotVisible(h.def)).map((h) => h.hitMesh);
  const hits = raycaster.intersectObjects(meshes, false);
  return hits.length ? hits[0].object.userData.hotspot : null;
}

function pickGround(clientX, clientY) {
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, getCamera());
  return raycaster.ray.intersectPlane(groundPlane, groundHit) ? groundHit : null;
}

export function initInput(canvas) {
  canvas.addEventListener('pointermove', (e) => {
    G.mouse.x = e.clientX;
    G.mouse.y = e.clientY;
    if (G.onboarding || G.dialogue) {
      G.hover = null;
      return;
    }
    G.hover = pickHotspot(e.clientX, e.clientY);
    canvas.style.cursor = G.hover ? 'pointer' : 'default';
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (G.onboarding) {
      G.onboarding = false;
      return;
    }
    if (G.dialogue) {
      if (!G.dialogue.choices) advanceDialogue();
      return;
    }
    const now = performance.now();
    const hotspot = pickHotspot(e.clientX, e.clientY);
    const isDouble = now - lastClickAt < 380 && hotspot && hotspot === lastClickHotspot;
    lastClickAt = now;
    lastClickHotspot = hotspot;
    if (hotspot) {
      G.sinta.speed = isDouble ? RUN_SPEED : WALK_SPEED;
      G.camFocus = { x: hotspot.anchor[0], y: Math.min(hotspot.anchor[1], 2.2), z: hotspot.anchor[2] };
      if (G.selectedItem && useSelectedItemOnHotspot(hotspot)) return;
      activateHotspot(hotspot);
      return;
    }
    const ground = pickGround(e.clientX, e.clientY);
    if (ground) {
      G.sinta.speed = WALK_SPEED;
      G.camFocus = null;
      walkSintaTo(ground.x, ground.z, null);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (G.onboarding) {
      G.onboarding = false;
      return;
    }
    if (e.key === 'h' || e.key === 'H') askForHint();
    if (e.key === 'j' || e.key === 'J') toggleJournal();
    if (e.key === 'm' || e.key === 'M') toggleMute();
    if (e.key === 'Tab') { e.preventDefault(); toggleHotspots(); }
    if (e.key === ' ') {
      e.preventDefault();
      advanceDialogue();
    }
    if (e.key === '1' || e.key === '2' || e.key === '3') chooseDialogueOption(Number(e.key) - 1);
    if (e.key === 'Escape') {
      if (G.dialogue && !G.dialogue.choices) advanceDialogue();
      G.selectedItem = null;
    }
  });
}
