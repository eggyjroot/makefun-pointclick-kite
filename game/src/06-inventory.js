// 06-inventory.js — the strip of story objects Sinta carries, and the one logical combination:
// a needle and thread become a sewing kit. Nothing else combines; the story decides, not the grid.

'use strict';

const ITEM_DEFS = {
  marbles: { name: 'Kelereng Biru', short: 'Kelereng' },
  needle: { name: 'Jarum', short: 'Jarum' },
  thread: { name: 'Benang', short: 'Benang' },
  sewingKit: { name: 'Set Jahit', short: 'Set Jahit' },
  tail: { name: 'Ekor Layangan', short: 'Ekor' },
  spool: { name: 'Gulungan Benang', short: 'Gulungan' },
};

function hasItem(id) {
  return G.inventory.includes(id);
}

function giveItem(id) {
  if (!hasItem(id)) G.inventory.push(id);
  playPickupSound();
}

function removeItem(id) {
  G.inventory = G.inventory.filter((x) => x !== id);
  if (G.selectedItem === id) G.selectedItem = null;
}

function itemDisplayName(id) {
  return ITEM_DEFS[id] ? ITEM_DEFS[id].name : id;
}

// Clicking an inventory slot: select it, combine it, or put it back down.
function clickInventoryItem(id) {
  playUiClickSound();
  if (G.selectedItem && G.selectedItem !== id) {
    if (tryCombineItems(G.selectedItem, id)) return;
    G.selectedItem = id;
    sayToast(itemDisplayName(id) + ' dipilih.');
    return;
  }
  if (G.selectedItem === id) {
    G.selectedItem = null;
    return;
  }
  G.selectedItem = id;
  sayToast(itemDisplayName(id) + ' dipilih. Klik benda lain untuk menggabungkan, atau klik hotspot untuk memakainya.');
}

function tryCombineItems(a, b) {
  const pair = [a, b].sort().join('+');
  if (pair === 'needle+thread') {
    removeItem('needle');
    removeItem('thread');
    giveItem('sewingKit');
    G.selectedItem = 'sewingKit';
    playSuccessSound();
    sayToast('Jarum + Benang = Set Jahit! Sekarang jahit layangan Kakek di meja.');
    return true;
  }
  sayToast(itemDisplayName(a) + ' dan ' + itemDisplayName(b) + ' tidak nyambung. Cerita ini tidak bekerja begitu.');
  return false;
}

// Using the held item on a hotspot: the story answers, right or wrong.
function useSelectedItemOnHotspot(hotspot) {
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
  if (item === 'marbles' && (hotspot.id === 'nenek')) {
    G.selectedItem = null;
    talkToNenek();
    return true;
  }
  sayToast(itemDisplayName(item) + ' tidak dipakai di situ.');
  return true;
}

// Inventory strip geometry, shared by the painter and the input handler.
function inventorySlotRect(index) {
  const slotW = 150;
  const startX = 24;
  return { x: startX + index * (slotW + 10), y: VIEW_H - 92, w: slotW, h: 76 };
}

function inventoryItemAt(x, y) {
  for (let i = 0; i < G.inventory.length; i += 1) {
    const r = inventorySlotRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return G.inventory[i];
  }
  return null;
}
