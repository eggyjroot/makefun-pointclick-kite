// 03-characters.js — Sinta (red scarf, readable silhouette) and Nenek Wulan, the kite maker.
// Walking answers the click at once: Sinta turns, steps off, and arrives to act.

'use strict';

const SINTA_HEIGHT = 196;
const NENEK_HEIGHT = 178;

function walkSintaTo(targetX, onArrive) {
  const clamped = Math.max(90, Math.min(1190, targetX));
  G.sinta.targetX = clamped;
  G.sinta.onArrive = onArrive || null;
  if (Math.abs(clamped - G.sinta.x) < 6) {
    G.sinta.walking = false;
    const cb = G.sinta.onArrive;
    G.sinta.onArrive = null;
    if (cb) cb();
    return;
  }
  G.sinta.facing = clamped > G.sinta.x ? 1 : -1;
  G.sinta.walking = true;
}

function stepSintaWalk(dt) {
  const s = G.sinta;
  if (!s.walking) return;
  const dx = s.targetX - s.x;
  const step = WALK_SPEED * dt;
  s.walkPhase += dt * 9;
  if (Math.abs(dx) <= step) {
    s.x = s.targetX;
    s.walking = false;
    const cb = s.onArrive;
    s.onArrive = null;
    if (cb) cb();
  } else {
    s.x += Math.sign(dx) * step;
  }
}

// Sinta drawn from layered shapes: dark bob hair, teal dress, and the long red scarf the wind lifts.
function drawSinta(ctx, x, groundY, facing, walkPhase, walking) {
  const bob = walking ? Math.abs(Math.sin(walkPhase)) * 5 : Math.sin(G.animT * 1.6) * 1.6;
  const hipY = groundY - 86 + bob * 0.4;
  const shoulderY = hipY - 58;
  const headY = shoulderY - 34;
  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(facing, 1);
  // legs
  ctx.strokeStyle = '#3a2c4a';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  const swing = walking ? Math.sin(walkPhase) * 16 : 0;
  ctx.beginPath(); ctx.moveTo(-4, hipY); ctx.lineTo(-6 + swing, groundY - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, hipY); ctx.lineTo(8 - swing, groundY - 4); ctx.stroke();
  // dress: a clean bell silhouette
  const dressGrad = ctx.createLinearGradient(0, shoulderY, 0, hipY + 26);
  dressGrad.addColorStop(0, '#1f7a8c');
  dressGrad.addColorStop(1, '#14586b');
  ctx.fillStyle = dressGrad;
  ctx.beginPath();
  ctx.moveTo(-17, shoulderY);
  ctx.quadraticCurveTo(-26, hipY + 18, -30, hipY + 30);
  ctx.lineTo(30, hipY + 30);
  ctx.quadraticCurveTo(24, hipY + 14, 16, shoulderY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(-29, hipY + 24, 58, 6);
  // arm reaching forward
  ctx.strokeStyle = '#14586b';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(10, shoulderY + 10); ctx.quadraticCurveTo(26, shoulderY + 26, 30, shoulderY + 44); ctx.stroke();
  ctx.strokeStyle = '#f2c49b';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(30, shoulderY + 44); ctx.lineTo(33, shoulderY + 52); ctx.stroke();
  // head + bob hair: the face stays visible, hair sweeps back
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(2, headY, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b1d33';
  ctx.beginPath();
  ctx.arc(-2, headY - 3, 20, Math.PI * 0.85, Math.PI * 2.02);
  ctx.quadraticCurveTo(10, headY - 10, 6, headY - 4);
  ctx.quadraticCurveTo(-4, headY - 12, -12, headY - 6);
  ctx.quadraticCurveTo(-19, headY + 8, -15, headY + 20);
  ctx.lineTo(-17, headY + 20);
  ctx.quadraticCurveTo(-21, headY + 6, -20, headY - 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a2c33';
  ctx.beginPath(); ctx.arc(11, headY + 1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a5a44';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(9, headY + 7, 5, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(14, headY - 12, 5, 0, Math.PI * 2); ctx.fill();
  // the red scarf: two flowing ribbons that answer the wind
  const flutter = Math.sin(G.animT * 3.1) * 6 + windGustNow() * 7;
  ctx.fillStyle = '#d63c2f';
  ctx.beginPath();
  ctx.moveTo(-6, shoulderY + 2);
  ctx.quadraticCurveTo(-44, shoulderY - 2 + flutter * 0.4, -72, shoulderY + 12 + flutter);
  ctx.quadraticCurveTo(-46, shoulderY + 16 + flutter * 0.5, -10, shoulderY + 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b02a20';
  ctx.beginPath();
  ctx.moveTo(-8, shoulderY + 10);
  ctx.quadraticCurveTo(-38, shoulderY + 20 + flutter * 0.5, -58, shoulderY + 34 + flutter);
  ctx.quadraticCurveTo(-34, shoulderY + 30, -8, shoulderY + 22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e85545';
  ctx.fillRect(-14, shoulderY - 2, 30, 12);
  ctx.restore();
}

// Nenek Wulan seated with her spool: grey bun, plum shawl, calm storyteller silhouette.
function drawNenekWulan(ctx, x, groundY) {
  const sway = Math.sin(G.animT * 1.2) * 1.5;
  const seatY = groundY - 52;
  ctx.save();
  ctx.translate(x + sway * 0.3, 0);
  // stool
  ctx.fillStyle = '#6e4a2f';
  ctx.fillRect(-30, seatY + 8, 60, 10);
  ctx.fillRect(-26, seatY + 18, 9, 34);
  ctx.fillRect(17, seatY + 18, 9, 34);
  // skirt + shawl body
  const bodyGrad = ctx.createLinearGradient(0, seatY - 80, 0, groundY);
  bodyGrad.addColorStop(0, '#7a3b5e');
  bodyGrad.addColorStop(1, '#4e2440');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-16, seatY - 78);
  ctx.quadraticCurveTo(-34, seatY - 20, -38, groundY - 2);
  ctx.lineTo(38, groundY - 2);
  ctx.quadraticCurveTo(32, seatY - 24, 15, seatY - 78);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#e8b4d0';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-16, seatY - 74); ctx.quadraticCurveTo(0, seatY - 56, 15, seatY - 74); ctx.stroke();
  // arms holding a thread spool
  ctx.strokeStyle = '#5e2c4a';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-12, seatY - 62); ctx.quadraticCurveTo(-24, seatY - 34, -8, seatY - 22); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12, seatY - 62); ctx.quadraticCurveTo(24, seatY - 34, 8, seatY - 22); ctx.stroke();
  ctx.fillStyle = '#c98d4b';
  ctx.fillRect(-11, seatY - 30, 22, 16);
  ctx.fillStyle = '#f3e2b3';
  ctx.fillRect(-11, seatY - 26, 22, 3);
  ctx.fillRect(-11, seatY - 20, 22, 3);
  // head, bun, kind face
  ctx.fillStyle = '#eec39f';
  ctx.beginPath(); ctx.arc(0, seatY - 96, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cfd3d8';
  ctx.beginPath(); ctx.arc(0, seatY - 108, 17, Math.PI, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-13, seatY - 116, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2c33';
  ctx.beginPath(); ctx.arc(-6, seatY - 94, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(7, seatY - 94, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a5a44';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, seatY - 88, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.restore();
}
