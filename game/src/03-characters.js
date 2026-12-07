// 03-characters.js — Sinta (red scarf, readable silhouette) and Nenek Wulan, the kite maker.
// Walking answers the click at once: Sinta turns, steps off, and arrives to act.
// R3 painterly pass: the same silhouettes, anchors and walk logic, drawn with shaded skin,
// strand-level hair, folded cloth and warm rim light from the scene's sun.

'use strict';

const SINTA_HEIGHT = 196;
const NENEK_HEIGHT = 178;

// The sun sits right in the workshop and on the flag terrace, left on the summit:
// rim light and cast shadows follow it so every scene is lit by the same golden hour.
function sceneLightDir() {
  return G.scene === 'summit' ? -1 : 1;
}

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

// A soft contact shadow: a radial-gradient ellipse, denser at the core, feathered at the edge.
function paintSoftShadow(ctx, x, y, rx, ry, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
  g.addColorStop(0, 'rgba(32,18,28,' + alpha + ')');
  g.addColorStop(0.62, 'rgba(32,18,28,' + alpha * 0.55 + ')');
  g.addColorStop(1, 'rgba(32,18,28,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Skin lit from the sun side: bright where the golden hour lands, warm shadow opposite.
function skinGradient(ctx, cx, cy, r, lightLocal) {
  const g = ctx.createRadialGradient(cx + lightLocal * r * 0.45, cy - r * 0.4, r * 0.2, cx, cy, r * 1.25);
  g.addColorStop(0, '#ffe0b8');
  g.addColorStop(0.55, '#f2c49b');
  g.addColorStop(1, '#dd9f72');
  return g;
}

// Sinta: dark bob hair with strand light, a folded teal dress, and the long red scarf the wind lifts.
function drawSinta(ctx, x, groundY, facing, walkPhase, walking) {
  const bob = walking ? Math.abs(Math.sin(walkPhase)) * 5 : Math.sin(G.animT * 1.6) * 1.6;
  const hipY = groundY - 86 + bob * 0.4;
  const shoulderY = hipY - 58;
  const headY = shoulderY - 34;
  const lightLocal = sceneLightDir() * facing; // sun side in Sinta's local (facing-flipped) space
  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(facing, 1);
  const swing = walking ? Math.sin(walkPhase) * 16 : 0;
  // far arm, behind the dress
  ctx.strokeStyle = '#124f61';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-9, shoulderY + 12); ctx.quadraticCurveTo(-21, shoulderY + 28, -19, shoulderY + 44); ctx.stroke();
  ctx.fillStyle = '#e8b184';
  ctx.beginPath(); ctx.ellipse(-19, shoulderY + 47, 4.6, 5.6, 0.2, 0, Math.PI * 2); ctx.fill();
  // legs in shaded trousers, shoes planted on the ground line
  ctx.strokeStyle = '#332540';
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(-4, hipY); ctx.lineTo(-6 + swing, groundY - 5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, hipY); ctx.lineTo(8 - swing, groundY - 5); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,214,170,0.20)';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(-6 + lightLocal * 2, hipY + 6); ctx.lineTo(-8 + swing + lightLocal * 2, groundY - 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4 + lightLocal * 2, hipY + 6); ctx.lineTo(6 - swing + lightLocal * 2, groundY - 8); ctx.stroke();
  for (const fx of [-6 + swing, 8 - swing]) {
    ctx.fillStyle = '#5a3a20';
    ctx.beginPath(); ctx.ellipse(fx + 2, groundY - 3.4, 9.5, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a4e2a';
    ctx.beginPath(); ctx.ellipse(fx + 2, groundY - 5.4, 8.6, 3.2, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,230,190,0.55)';
    ctx.beginPath(); ctx.ellipse(fx + 5, groundY - 6.4, 3.2, 1.3, -0.3, 0, Math.PI * 2); ctx.fill();
  }
  // dress: a clean bell silhouette with cloth folds, a sash and a patterned hem
  const dressPath = () => {
    ctx.beginPath();
    ctx.moveTo(-17, shoulderY);
    ctx.quadraticCurveTo(-26, hipY + 18, -30, hipY + 30);
    ctx.lineTo(30, hipY + 30);
    ctx.quadraticCurveTo(24, hipY + 14, 16, shoulderY);
    ctx.closePath();
  };
  const dressGrad = ctx.createLinearGradient(-30, shoulderY, 30, hipY + 30);
  dressGrad.addColorStop(0, lightLocal > 0 ? '#175d6e' : '#2f97ab');
  dressGrad.addColorStop(0.5, '#1f7a8c');
  dressGrad.addColorStop(1, lightLocal > 0 ? '#2f97ab' : '#124f61');
  ctx.fillStyle = dressGrad;
  dressPath(); ctx.fill();
  ctx.save();
  dressPath(); ctx.clip();
  ctx.strokeStyle = 'rgba(8,38,48,0.19)';
  ctx.lineCap = 'round';
  for (const [fx, fw] of [[-19, 5.2], [-7, 3.6], [6, 4.6], [18, 3.4]]) {
    ctx.lineWidth = fw;
    ctx.beginPath();
    ctx.moveTo(fx * 0.55, shoulderY + 16);
    ctx.quadraticCurveTo(fx * 0.85, hipY + 8, fx, hipY + 29);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(190,240,255,0.11)';
  ctx.lineWidth = 2.6;
  for (const fx of [-13, 0, 12]) {
    ctx.beginPath();
    ctx.moveTo(fx * 0.55 + 2, shoulderY + 18);
    ctx.quadraticCurveTo(fx * 0.85 + 2, hipY + 8, fx + 2, hipY + 28);
    ctx.stroke();
  }
  // warm bounce from the sunlit ground onto the hem
  const bounce = ctx.createLinearGradient(0, hipY + 8, 0, hipY + 30);
  bounce.addColorStop(0, 'rgba(255,190,110,0)');
  bounce.addColorStop(1, 'rgba(255,190,110,0.20)');
  ctx.fillStyle = bounce;
  ctx.fillRect(-32, hipY + 6, 64, 26);
  ctx.restore();
  dressPath();
  ctx.strokeStyle = 'rgba(10,34,44,0.45)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // gold hem band with a woven diamond row
  const hemGrad = ctx.createLinearGradient(-29, 0, 29, 0);
  hemGrad.addColorStop(0, '#d99a35'); hemGrad.addColorStop(0.5, '#ffd98a'); hemGrad.addColorStop(1, '#d99a35');
  ctx.fillStyle = hemGrad;
  ctx.fillRect(-29, hipY + 24, 58, 6);
  ctx.fillStyle = '#8a5a1f';
  for (let dx = -24; dx <= 24; dx += 12) {
    ctx.beginPath();
    ctx.moveTo(dx, hipY + 25.4); ctx.lineTo(dx + 3.4, hipY + 27); ctx.lineTo(dx, hipY + 28.6); ctx.lineTo(dx - 3.4, hipY + 27);
    ctx.closePath(); ctx.fill();
  }
  // waist sash in scarf-red with a small gold buckle
  const sashGrad = ctx.createLinearGradient(-19, 0, 19, 0);
  sashGrad.addColorStop(0, '#a52a1e'); sashGrad.addColorStop(0.55, '#c93428'); sashGrad.addColorStop(1, '#e85545');
  ctx.fillStyle = sashGrad;
  ctx.fillRect(-19, hipY - 3, 38, 7);
  ctx.fillStyle = 'rgba(80,12,8,0.35)';
  ctx.fillRect(-19, hipY + 2, 38, 2);
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(3, hipY - 2.2, 8, 5.4);
  // collar
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.moveTo(-8, shoulderY + 1); ctx.lineTo(2, shoulderY + 10); ctx.lineTo(11, shoulderY + 1);
  ctx.quadraticCurveTo(2, shoulderY - 2, -8, shoulderY + 1);
  ctx.closePath(); ctx.fill();
  // near arm reaching forward, gold cuff, a hand with fingers
  ctx.strokeStyle = '#175d6e';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(10, shoulderY + 10); ctx.quadraticCurveTo(26, shoulderY + 26, 30, shoulderY + 44); ctx.stroke();
  ctx.strokeStyle = 'rgba(190,240,255,0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(13, shoulderY + 13); ctx.quadraticCurveTo(27, shoulderY + 27, 31, shoulderY + 42); ctx.stroke();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(28, shoulderY + 39); ctx.lineTo(31, shoulderY + 46); ctx.stroke();
  ctx.fillStyle = skinGradient(ctx, 33, shoulderY + 50, 7, lightLocal);
  ctx.beginPath(); ctx.ellipse(33, shoulderY + 51, 4.8, 6.2, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(150,95,60,0.6)';
  ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(31, shoulderY + 54); ctx.lineTo(31.5, shoulderY + 57); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(34, shoulderY + 54); ctx.lineTo(34.5, shoulderY + 57); ctx.stroke();
  // neck first, so the head sits on the shoulders instead of floating above the scarf
  ctx.fillStyle = skinGradient(ctx, 1, headY + 20, 9, lightLocal);
  ctx.fillRect(-4, headY + 10, 11, shoulderY - headY - 2);
  ctx.fillStyle = 'rgba(170,105,70,0.35)';
  ctx.fillRect(-4, headY + 13, 11, 4);
  // head: shaded skin, an ear with a gold stud, a face that catches the light
  ctx.fillStyle = skinGradient(ctx, 2, headY, 19, lightLocal);
  ctx.beginPath(); ctx.arc(2, headY, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8b184';
  ctx.beginPath(); ctx.ellipse(-13, headY + 3, 3.6, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(-13, headY + 8, 1.9, 0, Math.PI * 2); ctx.fill();
  // bob hair: layered strands with a warm rim where the sun strikes, falling to the scarf
  const hairPath = () => {
    ctx.beginPath();
    ctx.arc(-2, headY - 3, 20, Math.PI * 0.85, Math.PI * 2.02);
    ctx.quadraticCurveTo(10, headY - 10, 6, headY - 4);
    ctx.quadraticCurveTo(-4, headY - 12, -12, headY - 6);
    ctx.quadraticCurveTo(-20, headY + 10, -16, headY + 27);
    ctx.lineTo(-18.5, headY + 27);
    ctx.quadraticCurveTo(-22, headY + 8, -20, headY - 4);
    ctx.closePath();
  };
  const hairGrad = ctx.createLinearGradient(-20, headY - 22, 16, headY + 20);
  hairGrad.addColorStop(0, '#3d2745');
  hairGrad.addColorStop(0.6, '#2b1d33');
  hairGrad.addColorStop(1, '#1e1426');
  ctx.fillStyle = hairGrad;
  hairPath(); ctx.fill();
  ctx.save();
  hairPath(); ctx.clip();
  ctx.strokeStyle = 'rgba(150,110,175,0.20)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 5; i += 1) {
    const sx = -14 + i * 5.4;
    ctx.beginPath();
    ctx.moveTo(sx, headY - 17 + Math.abs(i - 2) * 1.8);
    ctx.quadraticCurveTo(sx - 4, headY - 2, sx - 5.5, headY + 16);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(232,163,61,0.5)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(-2, headY - 3, 19.4, lightLocal > 0 ? -0.9 : Math.PI + 0.35, lightLocal > 0 ? 0.5 : Math.PI + 1.5);
  ctx.stroke();
  ctx.restore();
  // a front side-lock frames the cheek, clear of the eye
  ctx.fillStyle = '#2b1d33';
  ctx.beginPath();
  ctx.moveTo(15, headY - 9);
  ctx.quadraticCurveTo(20, headY + 2, 17.5, headY + 15);
  ctx.quadraticCurveTo(15.5, headY + 6, 14.5, headY - 3);
  ctx.closePath(); ctx.fill();
  // face
  ctx.strokeStyle = '#5a3a2c';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(11, headY - 5.5, 4.6, Math.PI * 1.08, Math.PI * 1.72); ctx.stroke();
  ctx.fillStyle = '#fff6e8';
  ctx.beginPath(); ctx.ellipse(11, headY + 1, 2.9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2c33';
  ctx.beginPath(); ctx.arc(11.6, headY + 1.2, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(12.3, headY + 0.3, 0.75, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(150,95,60,0.75)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(16.5, headY + 3); ctx.quadraticCurveTo(17.6, headY + 5.4, 16.2, headY + 6.6); ctx.stroke();
  const blush = ctx.createRadialGradient(13.5, headY + 7, 0.5, 13.5, headY + 7, 5.5);
  blush.addColorStop(0, 'rgba(240,130,110,0.34)');
  blush.addColorStop(1, 'rgba(240,130,110,0)');
  ctx.fillStyle = blush;
  ctx.beginPath(); ctx.arc(13.5, headY + 7, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b85a48';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(9, headY + 7, 5, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  // the gold hair flower
  ctx.fillStyle = '#ffd98a';
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 - 0.4;
    ctx.beginPath();
    ctx.ellipse(14 + Math.cos(a) * 3.6, headY - 12 + Math.sin(a) * 3.6, 3, 2.1, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e8a33d';
  ctx.beginPath(); ctx.arc(14, headY - 12, 2.1, 0, Math.PI * 2); ctx.fill();
  // the red scarf: two flowing ribbons that answer the wind, folded and fringed
  const flutter = Math.sin(G.animT * 3.1) * 6 + windGustNow() * 7;
  const scarfGrad = ctx.createLinearGradient(-72, shoulderY, 16, shoulderY + 34);
  scarfGrad.addColorStop(0, '#b02a20');
  scarfGrad.addColorStop(0.55, '#d63c2f');
  scarfGrad.addColorStop(1, '#e85545');
  ctx.fillStyle = scarfGrad;
  // upper ribbon: narrow, S-curved, tapering to a soft point
  ctx.beginPath();
  ctx.moveTo(-6, shoulderY + 1);
  ctx.quadraticCurveTo(-38, shoulderY - 5 + flutter * 0.3, -64, shoulderY + 3 + flutter * 0.8);
  ctx.quadraticCurveTo(-70, shoulderY + 5 + flutter * 0.85, -73, shoulderY + 9 + flutter);
  ctx.quadraticCurveTo(-46, shoulderY + 12 + flutter * 0.5, -10, shoulderY + 13);
  ctx.closePath(); ctx.fill();
  // lower ribbon: shorter and slimmer, trailing below
  ctx.beginPath();
  ctx.moveTo(-8, shoulderY + 11);
  ctx.quadraticCurveTo(-34, shoulderY + 18 + flutter * 0.5, -54, shoulderY + 28 + flutter * 0.9);
  ctx.quadraticCurveTo(-34, shoulderY + 27 + flutter * 0.4, -8, shoulderY + 21);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(96,14,10,0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-14, shoulderY + 7); ctx.quadraticCurveTo(-40, shoulderY + 3 + flutter * 0.4, -64, shoulderY + 8 + flutter * 0.85); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-14, shoulderY + 16); ctx.quadraticCurveTo(-34, shoulderY + 21 + flutter * 0.5, -50, shoulderY + 27 + flutter * 0.85); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,196,150,0.5)';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-8, shoulderY + 2); ctx.quadraticCurveTo(-38, shoulderY - 4 + flutter * 0.3, -66, shoulderY + 4 + flutter * 0.8); ctx.stroke();
  ctx.strokeStyle = 'rgba(143,31,22,0.85)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-72 + i * 1.4, shoulderY + 8 + flutter + i * 0.6);
    ctx.lineTo(-75 + i * 1.4, shoulderY + 11 + flutter + i * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-53 + i * 1.4, shoulderY + 28 + flutter * 0.9 - i * 0.3);
    ctx.lineTo(-56 + i * 1.4, shoulderY + 31 + flutter * 0.9 - i * 0.3);
    ctx.stroke();
  }
  // neck wrap with a shadow under the chin, meeting the hair above it
  const wrapGrad = ctx.createLinearGradient(-14, shoulderY - 6, 16, shoulderY + 10);
  wrapGrad.addColorStop(0, '#c93428'); wrapGrad.addColorStop(1, '#e85545');
  ctx.fillStyle = wrapGrad;
  ctx.fillRect(-14, shoulderY - 6, 30, 16);
  ctx.fillStyle = 'rgba(96,14,10,0.35)';
  ctx.fillRect(-14, shoulderY + 7, 30, 3);
  ctx.fillStyle = 'rgba(255,196,150,0.4)';
  ctx.fillRect(-14, shoulderY - 6, 30, 2.4);
  ctx.restore();
}

// Nenek Wulan seated with her spool: grey bun with strands, an embroidered plum shawl,
// hands that hold the thread, and a kind face the golden hour finds first.
function drawNenekWulan(ctx, x, groundY) {
  const sway = Math.sin(G.animT * 1.2) * 1.5;
  const seatY = groundY - 52;
  const light = sceneLightDir();
  paintSoftShadow(ctx, x - light * 9, groundY + 3, 52, 10, 0.34);
  ctx.save();
  ctx.translate(x + sway * 0.3, 0);
  // stool in grained wood
  const stoolGrad = ctx.createLinearGradient(-30, seatY + 8, 30, seatY + 18);
  stoolGrad.addColorStop(0, '#7a5233'); stoolGrad.addColorStop(0.5, '#8a5f3a'); stoolGrad.addColorStop(1, '#5e3d22');
  ctx.fillStyle = stoolGrad;
  ctx.fillRect(-30, seatY + 8, 60, 10);
  ctx.strokeStyle = 'rgba(52,32,16,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-26, seatY + 12); ctx.quadraticCurveTo(0, seatY + 10.4, 26, seatY + 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-26, seatY + 15.4); ctx.quadraticCurveTo(0, seatY + 14, 26, seatY + 15.4); ctx.stroke();
  ctx.fillStyle = '#6e4a2f';
  ctx.fillRect(-26, seatY + 18, 9, 34);
  ctx.fillRect(17, seatY + 18, 9, 34);
  ctx.fillStyle = '#5e3d22';
  ctx.fillRect(-24, seatY + 36, 48, 5);
  ctx.fillStyle = 'rgba(255,220,170,0.28)';
  ctx.fillRect(-30, seatY + 8, 60, 2.2);
  // skirt + shawl body with folds and a patterned hem
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(-16, seatY - 78);
    ctx.quadraticCurveTo(-34, seatY - 20, -38, groundY - 2);
    ctx.lineTo(38, groundY - 2);
    ctx.quadraticCurveTo(32, seatY - 24, 15, seatY - 78);
    ctx.closePath();
  };
  const bodyGrad = ctx.createLinearGradient(-38, seatY - 80, 38, groundY);
  bodyGrad.addColorStop(0, light > 0 ? '#5e2c4a' : '#8a4668');
  bodyGrad.addColorStop(0.5, '#7a3b5e');
  bodyGrad.addColorStop(1, light > 0 ? '#8a4668' : '#472038');
  ctx.fillStyle = bodyGrad;
  bodyPath(); ctx.fill();
  ctx.save();
  bodyPath(); ctx.clip();
  ctx.strokeStyle = 'rgba(30,10,24,0.32)';
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  for (const fx of [-26, -12, 2, 16, 28]) {
    ctx.beginPath();
    ctx.moveTo(fx * 0.5, seatY - 34);
    ctx.quadraticCurveTo(fx * 0.85, seatY + 6, fx, groundY - 4);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,205,225,0.14)';
  ctx.lineWidth = 2.8;
  for (const fx of [-19, -5, 9, 22]) {
    ctx.beginPath();
    ctx.moveTo(fx * 0.5 + 2, seatY - 32);
    ctx.quadraticCurveTo(fx * 0.85 + 2, seatY + 6, fx + 2, groundY - 5);
    ctx.stroke();
  }
  const bounce = ctx.createLinearGradient(0, groundY - 34, 0, groundY);
  bounce.addColorStop(0, 'rgba(255,190,110,0)');
  bounce.addColorStop(1, 'rgba(255,190,110,0.16)');
  ctx.fillStyle = bounce;
  ctx.fillRect(-40, groundY - 36, 80, 36);
  // woven hem band
  ctx.fillStyle = 'rgba(232,180,208,0.28)';
  ctx.fillRect(-40, groundY - 18, 80, 9);
  ctx.fillStyle = '#ffd98a';
  for (let dx = -33; dx <= 33; dx += 11) {
    ctx.beginPath();
    ctx.moveTo(dx, groundY - 16.6); ctx.lineTo(dx + 3, groundY - 13.6); ctx.lineTo(dx, groundY - 10.6); ctx.lineTo(dx - 3, groundY - 13.6);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  bodyPath();
  ctx.strokeStyle = 'rgba(28,10,22,0.4)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // shawl wrap: an embroidered V with a dot row and fringe
  ctx.strokeStyle = '#e8b4d0';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-16, seatY - 74); ctx.quadraticCurveTo(0, seatY - 56, 15, seatY - 74); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,240,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-15, seatY - 70); ctx.quadraticCurveTo(0, seatY - 53, 14, seatY - 70); ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  for (let i = 0; i <= 6; i += 1) {
    const t = i / 6;
    const dx = -15 + t * 30;
    const dy = seatY - 71 + Math.sin(t * Math.PI) * 13.5;
    ctx.beginPath(); ctx.arc(dx, dy + 3.4, 1.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#e8b4d0';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-4 + i * 2.2, seatY - 54);
    ctx.lineTo(-4.6 + i * 2.2, seatY - 49);
    ctx.stroke();
  }
  // arms holding a thread spool, hands with fingers
  ctx.strokeStyle = '#5e2c4a';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-12, seatY - 62); ctx.quadraticCurveTo(-24, seatY - 34, -8, seatY - 22); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12, seatY - 62); ctx.quadraticCurveTo(24, seatY - 34, 8, seatY - 22); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,205,225,0.2)';
  ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.moveTo(-14, seatY - 60); ctx.quadraticCurveTo(-25, seatY - 36, -10, seatY - 25); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, seatY - 60); ctx.quadraticCurveTo(22, seatY - 36, 6, seatY - 25); ctx.stroke();
  // the spool in her hands: flanged wood, wrapped thread
  ctx.fillStyle = '#8a5a2f';
  ctx.fillRect(-13, seatY - 32, 26, 4.4);
  ctx.fillRect(-13, seatY - 16.4, 26, 4.4);
  const wrapGrad = ctx.createLinearGradient(-11, 0, 11, 0);
  wrapGrad.addColorStop(0, '#e8d3a3'); wrapGrad.addColorStop(0.5, '#f7ecd0'); wrapGrad.addColorStop(1, '#d9bd85');
  ctx.fillStyle = wrapGrad;
  ctx.fillRect(-11, seatY - 28, 22, 12);
  ctx.strokeStyle = 'rgba(150,115,60,0.55)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath(); ctx.moveTo(-11, seatY - 26 + i * 3); ctx.lineTo(11, seatY - 27.4 + i * 3); ctx.stroke();
  }
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(11, seatY - 24); ctx.quadraticCurveTo(19, seatY - 18, 16, seatY - 9); ctx.stroke();
  ctx.fillStyle = skinGradient(ctx, -9, seatY - 21, 6, light);
  ctx.beginPath(); ctx.ellipse(-9.5, seatY - 21, 4.4, 5.4, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = skinGradient(ctx, 9, seatY - 21, 6, light);
  ctx.beginPath(); ctx.ellipse(9.5, seatY - 21, 4.4, 5.4, -0.4, 0, Math.PI * 2); ctx.fill();
  // head, bun, kind face
  ctx.fillStyle = skinGradient(ctx, 0, seatY - 96, 18, light);
  ctx.beginPath(); ctx.arc(0, seatY - 96, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(-16.5, seatY - 88, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(16.5, seatY - 88, 1.9, 0, Math.PI * 2); ctx.fill();
  const bunGrad = ctx.createRadialGradient(-4, seatY - 112, 2, -8, seatY - 110, 16);
  bunGrad.addColorStop(0, '#eef1f4'); bunGrad.addColorStop(0.6, '#cfd3d8'); bunGrad.addColorStop(1, '#9aa1a9');
  ctx.fillStyle = bunGrad;
  ctx.beginPath(); ctx.arc(0, seatY - 108, 17, Math.PI, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-13, seatY - 116, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(120,128,138,0.6)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.arc(0, seatY - 106, 15 - i * 2.2, Math.PI * (1.08 + i * 0.06), Math.PI * (1.92 - i * 0.06));
    ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(-13, seatY - 116, 5.4, 0.4, Math.PI * 1.5); ctx.stroke();
  ctx.strokeStyle = '#e8a33d';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-19, seatY - 120); ctx.lineTo(-8, seatY - 112); ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(-19.4, seatY - 120.4, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(232,163,61,0.5)';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, seatY - 107, 16.6, light > 0 ? -0.7 : Math.PI + 0.4, light > 0 ? 0.35 : Math.PI + 1.35); ctx.stroke();
  // face: brows, eyes with light in them, smile lines earned over years
  ctx.strokeStyle = '#8a9099';
  ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.arc(-6, seatY - 99.5, 3.8, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
  ctx.beginPath(); ctx.arc(7, seatY - 99.5, 3.8, Math.PI * 1.3, Math.PI * 1.9); ctx.stroke();
  for (const ex of [-6, 7]) {
    ctx.fillStyle = '#fff6e8';
    ctx.beginPath(); ctx.ellipse(ex, seatY - 94, 3.1, 3.7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2c33';
    ctx.beginPath(); ctx.arc(ex + 0.4, seatY - 93.8, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ex + 1.1, seatY - 94.8, 0.75, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(150,95,60,0.7)';
  ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(0.5, seatY - 91); ctx.quadraticCurveTo(1.6, seatY - 88.6, 0.2, seatY - 87.4); ctx.stroke();
  ctx.strokeStyle = 'rgba(170,115,82,0.5)';
  ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(-8.5, seatY - 87, 3.4, Math.PI * 0.15, Math.PI * 0.75); ctx.stroke();
  ctx.beginPath(); ctx.arc(8.5, seatY - 87, 3.4, Math.PI * 0.25, Math.PI * 0.85); ctx.stroke();
  const blush = ctx.createRadialGradient(-10, seatY - 89, 0.5, -10, seatY - 89, 5);
  blush.addColorStop(0, 'rgba(240,130,110,0.26)');
  blush.addColorStop(1, 'rgba(240,130,110,0)');
  ctx.fillStyle = blush;
  ctx.beginPath(); ctx.arc(-10, seatY - 89, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(11, seatY - 89, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b85a48';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, seatY - 88, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.restore();
}
