// 09-input-cursor.js — mouse and keyboard. The cursor always says what answers back:
// hover names the verb, a click walks and acts at once, a double-click hurries.

'use strict';

let lastClickAt = 0;
let lastClickTarget = null;

function canvasPoint(event) {
  const rect = event.target.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW_W / rect.width),
    y: (event.clientY - rect.top) * (VIEW_H / rect.height),
  };
}

function cursorVerbFor(hotspot) {
  if (!hotspot) return null;
  if (G.selectedItem) return 'Pakai ' + itemDisplayName(G.selectedItem);
  return hotspot.verb;
}

function pointInRect(x, y, r) {
  return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function walkToHotspot(hotspot) {
  G.clickRipple = { x: hotspot.standX, y: GROUND_Y - 8, t: 0 };
  activateHotspot(hotspot);
}

function hurryWalk() {
  if (!G.sinta.walking) return;
  G.sinta.x = G.sinta.targetX;
  G.sinta.walking = false;
  const cb = G.sinta.onArrive;
  G.sinta.onArrive = null;
  if (cb) cb();
}

function handleCanvasClick(x, y) {
  ensureAudio();
  if (G.onboarding) {
    if (pointInRect(x, y, onboardingButtonRect())) {
      G.onboarding = false;
      playUiClickSound();
      sayToast('Klik layangan Kakek di meja untuk melihat sobekannya.');
    }
    return;
  }
  if (G.ended) {
    if (pointInRect(x, y, endingButtonRect())) restartStory();
    return;
  }
  if (pointInRect(x, y, hintButtonRect())) { askForHint(); return; }
  if (pointInRect(x, y, muteButtonRect())) {
    toggleMute();
    sayToast(isMuted() ? 'Suara dimatikan.' : 'Suara dinyalakan.');
    return;
  }
  if (G.dialogue) {
    if (G.dialogue.choices) {
      for (let i = 0; i < G.dialogue.choices.length; i += 1) {
        if (pointInRect(x, y, dialogueChoiceRect(i))) { chooseDialogueOption(i); return; }
      }
    } else {
      advanceDialogue();
    }
    return;
  }
  const item = inventoryItemAt(x, y);
  if (item) { clickInventoryItem(item); return; }
  const hotspot = findHotspotAt(x, y);
  if (hotspot) {
    const now = performance.now();
    if (lastClickTarget === hotspot.id && now - lastClickAt < 380) {
      hurryWalk();
      lastClickTarget = null;
      return;
    }
    lastClickAt = now;
    lastClickTarget = hotspot.id;
    if (G.selectedItem && useSelectedItemOnHotspot(hotspot)) return;
    walkToHotspot(hotspot);
    return;
  }
  // open ground: just walk there
  G.clickRipple = { x, y: GROUND_Y - 8, t: 0 };
  walkSintaTo(x, null);
}

function restartStory() {
  const keepMuted = isMuted();
  Object.assign(G, freshStoryState());
  G.onboarding = false;
  if (keepMuted !== isMuted()) toggleMute();
  sayToast('Sore baru di Bukit Angin. Layangan Kakek menunggu di meja.');
}

function initInputCursor(canvas) {
  canvas.style.cursor = 'none';
  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    G.mouse.x = p.x;
    G.mouse.y = p.y;
    G.hover = (G.dialogue || G.onboarding || G.ended) ? null : findHotspotAt(p.x, p.y);
  });
  canvas.addEventListener('mouseleave', () => {
    G.mouse.x = -100;
    G.mouse.y = -100;
    G.hover = null;
  });
  canvas.addEventListener('click', (event) => {
    const p = canvasPoint(event);
    handleCanvasClick(p.x, p.y);
  });
  canvas.addEventListener('touchstart', (event) => {
    const t = event.touches[0];
    const p = canvasPoint(t);
    G.mouse.x = p.x;
    G.mouse.y = p.y;
    handleCanvasClick(p.x, p.y);
    event.preventDefault();
  }, { passive: false });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (G.onboarding) { G.onboarding = false; return; }
      if (G.dialogue && !G.dialogue.choices) { closeDialogue(); return; }
      if (G.selectedItem) { G.selectedItem = null; return; }
    }
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (G.onboarding) { G.onboarding = false; return; }
      advanceDialogue();
      return;
    }
    if (event.key === 'h' || event.key === 'H') { askForHint(); return; }
    if (event.key === 'm' || event.key === 'M') { toggleMute(); return; }
    if (G.dialogue && G.dialogue.choices && ['1', '2', '3'].includes(event.key)) {
      chooseDialogueOption(Number(event.key) - 1);
    }
  });
}
