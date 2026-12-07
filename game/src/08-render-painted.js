// 08-render-painted.js — the 2D overlay and painted fallback of Bukit Angin.
// The 3D stage (11-render-3d.js) paints the world; this module owns everything the player
// reads and clicks: hotspot markers, verb cursor, wind ribbon HUD, dialogue, inventory,
// story cards — plus compact painted scenes that take over if WebGL is unavailable.

'use strict';

let paintCtx = null;
let grainPattern = null;
let fiberPattern = null;
const RENDER_SCALE = 2; // backing-store supersampling: layout stays 1280x720, strokes render HD

function initPaintedRenderer(canvas) {
  paintCtx = canvas.getContext('2d');
  canvas.width = VIEW_W * RENDER_SCALE;
  canvas.height = VIEW_H * RENDER_SCALE;
  paintCtx.scale(RENDER_SCALE, RENDER_SCALE);
  const grain = document.createElement('canvas');
  grain.width = 256; grain.height = 256;
  const g = grain.getContext('2d');
  const img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(grainRandom() * 255);
    img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 13;
  }
  g.putImageData(img, 0, 0);
  grainPattern = paintCtx.createPattern(grain, 'repeat');
  grainPattern.setTransform(new DOMMatrix().scale(0.5));
  const fiber = document.createElement('canvas');
  fiber.width = 256; fiber.height = 256;
  const f = fiber.getContext('2d');
  const frng = makeSeededRandom(77031);
  f.lineCap = 'round';
  for (let i = 0; i < 420; i += 1) {
    const x = frng() * 256; const y = frng() * 256;
    const a = frng() * Math.PI; const len = 3 + frng() * 7;
    f.strokeStyle = frng() > 0.5 ? 'rgba(255,246,224,0.05)' : 'rgba(40,26,40,0.05)';
    f.lineWidth = 1;
    f.beginPath(); f.moveTo(x, y); f.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); f.stroke();
  }
  fiberPattern = paintCtx.createPattern(fiber, 'repeat');
  fiberPattern.setTransform(new DOMMatrix().scale(0.5));
  init3DRenderer(document.getElementById('game3d'));
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapTextLines(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
  const lines = wrapTextLines(ctx, text, maxWidth);
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
  return lines.length;
}

function fillTextShadow(ctx, text, x, y) {
  ctx.fillStyle = 'rgba(46,24,14,0.55)';
  ctx.fillText(text, x + 1.7, y + 1.7);
  ctx.fillStyle = '#fff3c4';
  ctx.fillText(text, x, y);
}

function paintPanel(ctx, x, y, w, h, r, topColor, bottomColor, borderColor, borderWidth) {
  ctx.fillStyle = 'rgba(10,6,18,0.38)';
  roundRectPath(ctx, x + 3, y + 5, w, h, r); ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, topColor);
  grad.addColorStop(1, bottomColor);
  ctx.fillStyle = grad;
  roundRectPath(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,224,0.20)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x + r, y + 1.6); ctx.lineTo(x + w - r, y + 1.6); ctx.stroke();
  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = borderWidth || 2.4;
    roundRectPath(ctx, x, y, w, h, r); ctx.stroke();
  }
}

function paintWoodGrain(ctx, x, y, w, h, seed, vertical) {
  const rng = makeSeededRandom(seed);
  ctx.lineCap = 'round';
  const lines = Math.max(4, Math.floor((vertical ? w : h) / 9));
  for (let i = 0; i < lines; i += 1) {
    const t = (i + 0.5) / lines;
    const dark = rng() > 0.42;
    ctx.strokeStyle = dark ? 'rgba(52,30,14,' + (0.10 + rng() * 0.13) + ')' : 'rgba(255,222,170,' + (0.06 + rng() * 0.08) + ')';
    ctx.lineWidth = 1 + rng() * 1.6;
    ctx.beginPath();
    if (vertical) {
      const gx = x + t * w;
      ctx.moveTo(gx, y);
      ctx.quadraticCurveTo(gx + (rng() - 0.5) * 7, y + h * 0.5, gx + (rng() - 0.5) * 5, y + h);
    } else {
      const gy = y + t * h;
      ctx.moveTo(x, gy);
      ctx.quadraticCurveTo(x + w * 0.5, gy + (rng() - 0.5) * 6, x + w, gy + (rng() - 0.5) * 4);
    }
    ctx.stroke();
  }
}

function paintPlankSurface(ctx, x, y, w, h, seed, vertical, light, dark) {
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, light);
  grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  paintWoodGrain(ctx, x, y, w, h, seed, vertical);
  const plank = vertical ? 53 : 58;
  ctx.strokeStyle = 'rgba(48,28,12,0.55)';
  ctx.lineWidth = 2.6;
  if (vertical) {
    for (let px = x + plank; px < x + w; px += plank) { ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(px, y + h); ctx.stroke(); }
  } else {
    for (let py = y + plank; py < y + h; py += plank) { ctx.beginPath(); ctx.moveTo(x, py); ctx.lineTo(x + w, py); ctx.stroke(); }
  }
  ctx.restore();
}

function paintPlankFloor(ctx, topY, sunPoolX) {
  const floorGrad = ctx.createLinearGradient(0, topY, 0, VIEW_H);
  floorGrad.addColorStop(0, '#a87242');
  floorGrad.addColorStop(0.5, '#8a5a33');
  floorGrad.addColorStop(1, '#6e4527');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, topY, VIEW_W, VIEW_H - topY);
  ctx.strokeStyle = 'rgba(70,42,20,0.55)';
  ctx.lineWidth = 3;
  for (let x = -100; x < VIEW_W + 100; x += 110) {
    ctx.beginPath(); ctx.moveTo(x, topY); ctx.lineTo(x - 60, VIEW_H); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, topY); ctx.lineTo(VIEW_W, topY); ctx.stroke();
  const pool = ctx.createRadialGradient(sunPoolX, topY + 130, 20, sunPoolX, topY + 130, 430);
  pool.addColorStop(0, 'rgba(255,214,140,0.20)');
  pool.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, topY, VIEW_W, VIEW_H - topY);
}

function paintSpool(ctx, x, y, w, h, seed) {
  const flangeGrad = ctx.createLinearGradient(x, y, x + w, y);
  flangeGrad.addColorStop(0, '#7a4e2a');
  flangeGrad.addColorStop(0.5, '#a06a3f');
  flangeGrad.addColorStop(1, '#6e4527');
  ctx.fillStyle = flangeGrad;
  ctx.fillRect(x - w * 0.11, y, w * 1.22, h * 0.15);
  ctx.fillRect(x - w * 0.11, y + h * 0.85, w * 1.22, h * 0.15);
  const wrapGrad = ctx.createLinearGradient(x, y, x + w, y);
  wrapGrad.addColorStop(0, '#d9bd85');
  wrapGrad.addColorStop(0.35, '#f7ecd0');
  wrapGrad.addColorStop(0.62, '#efe0ba');
  wrapGrad.addColorStop(1, '#c9a86a');
  ctx.fillStyle = wrapGrad;
  ctx.fillRect(x, y + h * 0.15, w, h * 0.7);
  ctx.strokeStyle = 'rgba(150,115,60,0.5)';
  ctx.lineWidth = 1.3;
  const wraps = Math.max(4, Math.floor(h / 7));
  for (let i = 0; i < wraps; i += 1) {
    const wy = y + h * 0.17 + (i / wraps) * h * 0.66;
    ctx.beginPath(); ctx.moveTo(x, wy); ctx.lineTo(x + w, wy - h * 0.03); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,252,240,0.5)';
  ctx.fillRect(x + w * 0.3, y + h * 0.15, w * 0.14, h * 0.7);
  ctx.strokeStyle = 'rgba(60,38,16,0.55)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x - w * 0.11, y, w * 1.22, h * 0.15);
  ctx.strokeRect(x - w * 0.11, y + h * 0.85, w * 1.22, h * 0.15);
}

// ---------- painted fallback scenes (used only when WebGL is unavailable) ----------

function paintSkyAndHills(ctx, sunX, sunY) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#33497e');
  sky.addColorStop(0.3, '#7a639e');
  sky.addColorStop(0.55, '#d97e74');
  sky.addColorStop(0.78, '#ffd98a');
  sky.addColorStop(1, '#f7b267');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 340);
  glow.addColorStop(0, 'rgba(255,236,170,0.95)');
  glow.addColorStop(0.25, 'rgba(255,205,120,0.55)');
  glow.addColorStop(1, 'rgba(255,180,100,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,226,200,0.5)';
  for (const [cx, cy, w] of [[210, 110, 130], [520, 70, 100], [860, 130, 150], [1140, 80, 110]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, w, 17, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + w * 0.4, cy + 8, w * 0.6, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [baseY, color, amp] of [[345, '#8a5a7d', 26], [378, '#6e5a6e', 20]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    ctx.lineTo(0, baseY);
    for (let x = 0; x <= VIEW_W; x += 80) {
      ctx.quadraticCurveTo(x + 40, baseY - amp - Math.sin(x * 0.011 + baseY) * amp * 0.5, x + 80, baseY - Math.sin(x * 0.007) * 8);
    }
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.closePath();
    ctx.fill();
  }
}

function paintTerracedValley(ctx, topY) {
  const bands = ['#7fa653', '#93b95e', '#a8c46a', '#7fa653', '#8fb45c'];
  for (let i = 0; i < bands.length; i += 1) {
    const y = topY + i * 30;
    ctx.fillStyle = bands[i];
    ctx.beginPath();
    ctx.moveTo(0, y + 34);
    for (let x = 0; x <= VIEW_W; x += 90) {
      ctx.quadraticCurveTo(x + 45, y + Math.sin(x * 0.01 + i * 2) * 7, x + 90, y + 6);
    }
    ctx.lineTo(VIEW_W, y + 40);
    ctx.lineTo(0, y + 40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,190,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 90) {
      const yy = y + 6 + Math.sin(x * 0.01 + i * 2) * 3;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
}

function drawGrandfatherKite(ctx, cx, cy, size, opts) {
  const o = opts || {};
  ctx.save();
  ctx.translate(cx, cy);
  if (o.wobble) ctx.rotate(Math.sin(G.animT * 16) * 0.16 * Math.min(1, G.tailWobbleT));
  if (o.tilt) ctx.rotate(o.tilt);
  const w = size * 0.62;
  const h = size;
  const tailLen = o.tailLength || 0;
  if (tailLen > 0) {
    const bows = tailLen === 1 ? 4 : tailLen === 2 ? 8 : 13;
    const tailStep = size * (o.tailStep || 0.085);
    const tailDrift = o.tailDrift || 38;
    ctx.strokeStyle = 'rgba(60,40,50,0.8)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5);
    for (let i = 1; i <= bows; i += 1) {
      const t = i / bows;
      ctx.lineTo(Math.sin(G.animT * 2.2 + i * 0.9) * 14 * t - t * tailDrift, h * 0.5 + i * tailStep);
    }
    ctx.stroke();
    for (let i = 1; i <= bows; i += 1) {
      const t = i / bows;
      const bx = Math.sin(G.animT * 2.2 + i * 0.9) * 14 * t - t * tailDrift;
      const by = h * 0.5 + i * tailStep;
      ctx.fillStyle = i % 2 ? '#ffd98a' : '#e85545';
      ctx.beginPath();
      ctx.moveTo(bx, by); ctx.lineTo(bx - 11, by - 6); ctx.lineTo(bx - 11, by + 6); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx, by); ctx.lineTo(bx + 11, by - 6); ctx.lineTo(bx + 11, by + 6); ctx.closePath(); ctx.fill();
    }
  }
  const bodyGrad = ctx.createLinearGradient(-w * 0.5, -h * 0.5, w * 0.5, h * 0.5);
  bodyGrad.addColorStop(0, '#8f1f16');
  bodyGrad.addColorStop(0.5, '#d63c2f');
  bodyGrad.addColorStop(1, '#f0684f');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.5);
  ctx.quadraticCurveTo(w * 0.55, -h * 0.18, w * 0.5, 0);
  ctx.quadraticCurveTo(w * 0.3, h * 0.3, 0, h * 0.5);
  ctx.quadraticCurveTo(-w * 0.3, h * 0.3, -w * 0.5, 0);
  ctx.quadraticCurveTo(-w * 0.55, -h * 0.18, 0, -h * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = Math.max(3, size * 0.02);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,40,30,0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, -h * 0.5); ctx.lineTo(0, h * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-w * 0.5, 0); ctx.lineTo(w * 0.5, 0); ctx.stroke();
  const sg = ctx.createRadialGradient(-size * 0.04, -h * 0.12, 2, 0, -h * 0.08, size * 0.13);
  sg.addColorStop(0, '#fff3c4'); sg.addColorStop(1, '#e8a33d');
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.arc(0, -h * 0.08, size * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e8a33d';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + G.animT * 0.15;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * size * 0.16, -h * 0.08 + Math.sin(a) * size * 0.16);
    ctx.lineTo(Math.cos(a) * size * 0.21, -h * 0.08 + Math.sin(a) * size * 0.21);
    ctx.stroke();
  }
  const tearPath = () => {
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, -h * 0.05);
    ctx.lineTo(-w * 0.1, h * 0.06); ctx.lineTo(w * 0.05, -h * 0.02);
    ctx.lineTo(w * 0.2, h * 0.1); ctx.lineTo(w * 0.34, h * 0.02);
  };
  if (o.torn) {
    ctx.strokeStyle = '#fff6e0';
    ctx.lineWidth = Math.max(3, size * 0.022);
    tearPath(); ctx.stroke();
  }
  if (o.mended) {
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 5]);
    tearPath(); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (o.words) {
    ctx.font = 'bold ' + Math.round(size * 0.085) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    fillTextShadow(ctx, o.words, 0, h * 0.22);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function drawSmallWallKite(ctx, cx, cy, size, colorA, colorB) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(G.animT * 1.3 + cx) * 0.05);
  ctx.fillStyle = colorA;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.5); ctx.lineTo(size * 0.34, 0); ctx.lineTo(0, size * 0.5); ctx.lineTo(-size * 0.34, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = colorB;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.5); ctx.lineTo(size * 0.34, 0); ctx.lineTo(0, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,50,0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, size * 0.5); ctx.quadraticCurveTo(8, size * 0.8, 2, size * 1.05); ctx.stroke();
  ctx.restore();
}

function paintWorkshopScene(ctx) {
  paintSkyAndHills(ctx, 1060, 210);
  paintPlankSurface(ctx, 0, 110, 320, GROUND_Y - 110, 3301, true, '#96683f', '#6e4527');
  ctx.fillStyle = '#5a3a20';
  ctx.fillRect(0, 96, 350, 22);
  drawSmallWallKite(ctx, 70, 300, 90, '#e8a33d', '#d63c2f');
  drawSmallWallKite(ctx, 270, 280, 76, '#3d8fa8', '#ffd98a');
  drawSmallWallKite(ctx, 240, 322, 54, '#7fa653', '#e85545');
  ctx.fillStyle = '#3a2c1e';
  ctx.fillRect(96, 186, 138, 158);
  ctx.fillStyle = '#f3e2b3';
  ctx.fillRect(104, 194, 122, 142);
  ctx.fillStyle = '#c98d4b';
  ctx.beginPath(); ctx.arc(165, 246, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a4a2f';
  ctx.beginPath(); ctx.arc(165, 240, 27, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d63c2f';
  ctx.beginPath();
  ctx.moveTo(210, 214); ctx.lineTo(226, 242); ctx.lineTo(210, 270); ctx.lineTo(194, 242);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3a20';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('Kakek &', 128, 312);
  ctx.fillText('layangannya', 112, 330);
  ctx.strokeStyle = 'rgba(90,50,40,0.7)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(320, 118); ctx.quadraticCurveTo(760, 168, 1180, 112); ctx.stroke();
  const buntColors = ['#e85545', '#ffd98a', '#3d8fa8', '#7fa653', '#e8a33d'];
  for (let i = 0; i < 14; i += 1) {
    const t = i / 13;
    const bx = 330 + t * 840;
    const by = 120 + Math.sin(t * Math.PI) * 34;
    ctx.fillStyle = buntColors[i % buntColors.length];
    ctx.beginPath();
    ctx.moveTo(bx, by); ctx.lineTo(bx + 26, by + 2); ctx.lineTo(bx + 13, by + 30);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#8a8f96';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(1150, 96); ctx.lineTo(1150, 140); ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const cx = 1128 + i * 15 + Math.sin(G.animT * 2 + i) * 2;
    ctx.fillStyle = '#cfd6dd';
    ctx.fillRect(cx, 142, 7, 44 + i * 5);
  }
  ctx.fillStyle = '#d63c2f';
  ctx.fillRect(1144, 196, 12, 26);
  paintPlankFloor(ctx, 368, 940);
  ctx.fillStyle = '#5a3a20';
  ctx.fillRect(340, 374, 300, 8);
  ctx.fillRect(356, 382, 16, 8);
  ctx.fillRect(608, 382, 16, 8);
  ctx.fillStyle = '#7a4e2a';
  ctx.fillRect(340, 366, 300, 10);
  paintSoftShadow(ctx, 478, 372, 92, 7, 0.3);
  drawGrandfatherKite(ctx, 490, 265, 225, { torn: !G.flags.kiteMended, mended: !!G.flags.kiteMended, tailLength: 0, tilt: -0.06 });
  ctx.fillStyle = '#5a3a20';
  ctx.fillRect(140, 362, 150, 14);
  ctx.fillRect(152, 376, 12, 16);
  ctx.fillRect(266, 376, 12, 16);
  ctx.fillStyle = '#3d8fa8';
  ctx.beginPath(); ctx.ellipse(215, 358, 44, 13, 0, 0, Math.PI); ctx.fill();
  ctx.fillRect(171, 346, 88, 12);
  if (!G.flags.tookMarbles) {
    ['#2f6fd6', '#4d9fff', '#1f4fa8', '#7db8ff'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(196 + i * 14, 342 - (i % 2) * 4, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(193 + i * 14, 339 - (i % 2) * 4, 2.6, 0, Math.PI * 2); ctx.fill();
    });
  }
  ctx.fillStyle = '#5a3a20';
  ctx.fillRect(676, 376, 90, 12);
  ctx.fillRect(688, 388, 10, 6);
  ctx.fillRect(744, 388, 10, 6);
  paintSpool(ctx, 694, 318, 54, 64, 3308);
  ctx.fillStyle = '#4e3018';
  ctx.fillRect(1156, 250, 116, 140);
  const doorGlow = ctx.createLinearGradient(1168, 262, 1260, 390);
  doorGlow.addColorStop(0, 'rgba(255,220,150,0.9)');
  doorGlow.addColorStop(1, 'rgba(240,150,90,0.9)');
  ctx.fillStyle = doorGlow;
  ctx.fillRect(1168, 262, 92, 128);
  ctx.fillStyle = '#7a4e2a';
  ctx.fillRect(1164, 272, 100, 48);
  ctx.strokeStyle = '#5a3a20';
  ctx.lineWidth = 3;
  ctx.strokeRect(1164, 272, 100, 48);
  drawNenekWulan(ctx, 975, GROUND_Y);
}

function paintFlagsScene(ctx) {
  paintSkyAndHills(ctx, 1080, 200);
  paintTerracedValley(ctx, 300);
  paintPlankFloor(ctx, 374, 980);
  ctx.fillStyle = '#6e4527';
  ctx.fillRect(0, 362, VIEW_W, 12);
  for (let x = 30; x < VIEW_W; x += 90) ctx.fillRect(x, 334, 10, 40);
  ctx.fillRect(0, 330, VIEW_W, 9);
  ctx.strokeStyle = '#5a3a20';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(190, 390); ctx.lineTo(255, 305); ctx.lineTo(320, 390); ctx.stroke();
  drawGrandfatherKite(ctx, 255, 268, 225, { mended: true, tailLength: G.tailLength, wobble: G.tailWobbleT > 0, tilt: G.tailWobbleT > 0 ? 0 : -0.04 });
  const flagData = [
    { x: 515, name: 'Angin Timur', color: '#e85545' },
    { x: 645, name: 'Angin Lembah', color: '#ffd98a' },
    { x: 775, name: 'Angin Festival', color: '#3d8fa8' },
  ];
  for (const flag of flagData) {
    ctx.fillStyle = '#5a3a20';
    ctx.fillRect(flag.x, 165, 9, 225);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(flag.x + 4, 159, 8, 0, Math.PI * 2); ctx.fill();
    const lean = WIND_TODAY === 1 ? 0.62 : WIND_TODAY === 3 ? 0.06 : 0.34;
    const wave = Math.sin(G.animT * 3 + flag.x) * 0.05 + windGustNow() * 0.05;
    ctx.fillStyle = flag.color;
    ctx.beginPath();
    const fx = flag.x + 9;
    const fy = 177;
    ctx.moveTo(fx, fy);
    for (let i = 1; i <= 4; i += 1) {
      const t = i / 4;
      ctx.lineTo(fx + Math.cos(lean + wave * t) * 128 * t, fy + Math.sin(lean + wave * t) * 128 * t + Math.sin(G.animT * 5 + t * 4 + flag.x) * 4 * t);
    }
    for (let i = 4; i >= 1; i -= 1) {
      const t = i / 4;
      ctx.lineTo(fx + Math.cos(lean + wave * t) * 128 * t, fy + Math.sin(lean + wave * t) * 128 * t + 26 + Math.sin(G.animT * 5 + t * 4 + flag.x) * 4 * t);
    }
    ctx.closePath(); ctx.fill();
  }
  drawNenekWulan(ctx, 1040, GROUND_Y);
}

function paintSummitScene(ctx) {
  paintSkyAndHills(ctx, 300, 270);
  paintTerracedValley(ctx, 320);
  const knoll = ctx.createLinearGradient(0, 380, 0, VIEW_H);
  knoll.addColorStop(0, '#8fb45c');
  knoll.addColorStop(1, '#5e7f3a');
  ctx.fillStyle = knoll;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  ctx.lineTo(0, 430);
  ctx.quadraticCurveTo(640, 320, VIEW_W, 430);
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,190,0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 430); ctx.quadraticCurveTo(640, 320, VIEW_W, 430); ctx.stroke();
  for (let i = 0; i < 7; i += 1) {
    const kx = 140 + i * 150 + Math.sin(G.animT * 0.8 + i * 2) * 10;
    const ky = 240 + (i % 3) * 30 + Math.cos(G.animT * 0.6 + i) * 6;
    drawSmallWallKite(ctx, kx, ky, 34 + (i % 3) * 8, ['#e8a33d', '#3d8fa8', '#7fa653'][i % 3], '#ffd98a');
  }
  if (!G.flags.launched) {
    drawGrandfatherKite(ctx, 520, 260, 210, { mended: true, tailLength: G.tailLength || 2, tailStep: 0.04, tailDrift: 96, words: G.flags.kiteWords || null, tilt: -0.05 });
    ctx.strokeStyle = 'rgba(60,40,50,0.8)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(520, 300);
    ctx.quadraticCurveTo(600, 320, G.sinta.x + 30, GROUND_Y - 130);
    ctx.stroke();
  } else {
    const t = Math.min(1, G.launchT / 2.4);
    const ease = 1 - Math.pow(1 - t, 3);
    const kx = 520 + ease * 490 + Math.sin(G.animT * 1.4) * 8;
    const ky = 260 - ease * 50 + Math.cos(G.animT * 1.1) * 6;
    const size = 210 + ease * 60;
    ctx.strokeStyle = 'rgba(60,40,50,0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(G.sinta.x + 32, GROUND_Y - 128);
    ctx.quadraticCurveTo((G.sinta.x + kx) / 2, (GROUND_Y + ky) / 2 + 60, kx, ky + size * 0.3);
    ctx.stroke();
    drawGrandfatherKite(ctx, kx, ky, size, { mended: true, tailLength: 2, tailStep: 0.045, tailDrift: 96, words: G.flags.kiteWords || null, tilt: Math.sin(G.animT * 1.4) * 0.07 });
  }
  drawNenekWulan(ctx, 880, GROUND_Y);
}

// Scene texts that ride the overlay in 3D mode (the fallback scenes paint them in place):
// door sign, spool counter, flag name tags, tail status, signposts — same pixels as ever.
function drawSceneTextOverlays(ctx) {
  if (G.scene === 'workshop') {
    ctx.font = 'bold 16px Georgia, serif';
    fillTextShadow(ctx, 'TERAS', 1190, 294);
    fillTextShadow(ctx, 'BENDERA →', 1172, 314);
    if (G.flags.helpingWind && !G.flags.helpedWind) {
      ctx.font = 'bold 26px Georgia, serif';
      fillTextShadow(ctx, G.windSpoolCount + '/3', 706, 308);
    }
  } else if (G.scene === 'flags') {
    const tags = [[515, 'Angin Timur', 285], [645, 'Angin Lembah', 330], [775, 'Angin Festival', 285]];
    for (const [fx, name, tagY] of tags) {
      paintPanel(ctx, fx - 80, tagY, 170, 38, 9, 'rgba(46,36,58,0.92)', 'rgba(24,18,32,0.92)', 'rgba(255,217,138,0.55)', 1.8);
      ctx.fillStyle = '#fff3c4';
      ctx.font = 'bold 22px Georgia, serif';
      ctx.fillText(name, fx - 66, tagY + 26);
    }
    if (G.tailLength > 0) {
      paintPanel(ctx, 285, 402, 270, 40, 10, 'rgba(46,36,58,0.92)', 'rgba(24,18,32,0.92)', 'rgba(255,217,138,0.55)', 1.8);
      ctx.fillStyle = '#ffd98a';
      ctx.font = 'bold 24px Georgia, serif';
      ctx.fillText(TAIL_NAMES[G.tailLength] + ' terpasang', 301, 430);
    }
    ctx.font = 'bold 20px Georgia, serif';
    fillTextShadow(ctx, '← Bengkel', 18, 354);
    fillTextShadow(ctx, 'Puncak →', 1166, 354);
  }
}
// --- HUD: chapter, objective, the wind ribbon, and two honest buttons ---

function hintButtonRect() { return { x: 1006, y: 12, w: 128, h: 52 }; }
function muteButtonRect() { return { x: 1144, y: 12, w: 124, h: 52 }; }
function onboardingButtonRect() { return { x: 490, y: 470, w: 300, h: 60 }; }
function endingButtonRect() { return { x: 250, y: 548, w: 300, h: 52 }; }

function drawHudButton(ctx, rect, label) {
  const hovered = G.mouse.x >= rect.x && G.mouse.x <= rect.x + rect.w && G.mouse.y >= rect.y && G.mouse.y <= rect.y + rect.h;
  if (hovered) paintPanel(ctx, rect.x, rect.y, rect.w, rect.h, 12, '#ffe9a8', '#f2c96a', '#ffd98a', 2.4);
  else paintPanel(ctx, rect.x, rect.y, rect.w, rect.h, 12, 'rgba(52,42,66,0.9)', 'rgba(26,20,36,0.9)', '#ffd98a', 2.4);
  ctx.fillStyle = hovered ? '#3a2c1e' : '#fff3c4';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + 35);
  ctx.textAlign = 'left';
}

function drawWindRibbon(ctx) {
  const x = 452; const y = 8; const w = 368; const h = 64;
  paintPanel(ctx, x, y, w, h, 14, 'rgba(52,42,66,0.92)', 'rgba(26,20,36,0.92)', '#ffd98a', 2.4);
  // the ribbon itself: a flowing strip whose wave height breathes with the gust
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 12, y + 8, 150, h - 16); ctx.clip();
  const ribbonPath = (dy, phase, amp) => {
    ctx.beginPath();
    for (let i = 0; i <= 30; i += 1) {
      const t = i / 30;
      const rx = x + 16 + t * 142;
      const ry = y + h / 2 + dy + Math.sin(t * 9 - G.animT * 6 + phase) * amp * t;
      if (i === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
    }
  };
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(125,184,255,0.28)';
  ctx.lineWidth = 12;
  ribbonPath(0, 0, 4 + windGustNow() * 7); ctx.stroke();
  ctx.strokeStyle = '#7db8ff';
  ctx.lineWidth = 7;
  ribbonPath(0, 0, 4 + windGustNow() * 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(240,250,255,0.75)';
  ctx.lineWidth = 2.2;
  ribbonPath(-1.6, 0, 4 + windGustNow() * 7); ctx.stroke();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 3;
  ribbonPath(9, 1.2, 3 + windGustNow() * 5); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('ANGIN', x + 170, y + 28);
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText(String(WIND_TODAY), x + 170, y + 62);
  // a clear gap between the number, the wind name, and the strength bars
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText(windName(WIND_TODAY), x + 208, y + 60);
  for (let i = 0; i < 3; i += 1) {
    const bx = x + 322 + i * 15;
    const by = y + 40 - i * 8;
    const bh = 16 + i * 8;
    if (i < WIND_TODAY) {
      const barGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
      barGrad.addColorStop(0, '#bfe0ff'); barGrad.addColorStop(1, '#4d9fff');
      ctx.fillStyle = barGrad;
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
    }
    ctx.fillRect(bx, by, 11, bh);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(bx, by, 11, 2);
  }
}

function drawTopHud(ctx) {
  paintPanel(ctx, 12, 8, 428, 96, 14, 'rgba(52,42,66,0.92)', 'rgba(26,20,36,0.92)', 'rgba(255,217,138,0.7)', 2);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('Bab ' + G.chapter + '/3 · ' + SCENE_NAMES[G.scene], 28, 34);
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 24px Georgia, serif';
  drawWrappedText(ctx, 'Tujuan: ' + G.objective, 28, 64, 396, 28);
  drawWindRibbon(ctx);
  drawHudButton(ctx, hintButtonRect(), 'Petunjuk');
  drawHudButton(ctx, muteButtonRect(), isMuted() ? 'Suara ✕' : 'Suara ✓');
}

// --- Hotspots: a soft glow, a verb icon, and a label that teaches the cursor ---

function drawVerbIcon(ctx, verb, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#fff3c4';
  ctx.strokeStyle = '#3a2c1e';
  ctx.lineWidth = 2;
  if (verb === 'Lihat') {
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2c1e';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(1.4, -1.4, 1.3, 0, Math.PI * 2); ctx.fill();
  } else if (verb === 'Bicara') {
    roundRectPath(ctx, -13, -9, 26, 17, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(-8, 15); ctx.lineTo(3, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2c1e';
    [-6, 0, 6].forEach((dx) => { ctx.beginPath(); ctx.arc(dx, -1, 2, 0, Math.PI * 2); ctx.fill(); });
  } else if (verb === 'Pergi') {
    ctx.beginPath();
    ctx.moveTo(-12, -5); ctx.lineTo(4, -5); ctx.lineTo(4, -11); ctx.lineTo(14, 0); ctx.lineTo(4, 11); ctx.lineTo(4, 5); ctx.lineTo(-12, 5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else { // Pakai / Ambil: a hand
    ctx.beginPath();
    ctx.moveTo(-7, 12); ctx.lineTo(-7, -2);
    ctx.quadraticCurveTo(-7, -12, -3, -12); ctx.quadraticCurveTo(0, -12, 0, -4);
    ctx.lineTo(1, -11); ctx.quadraticCurveTo(5, -12, 5, -5);
    ctx.lineTo(6, -9); ctx.quadraticCurveTo(10, -9, 9, -3);
    ctx.quadraticCurveTo(11, 4, 7, 10); ctx.quadraticCurveTo(3, 14, -3, 13);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawHotspotMarkers(ctx) {
  if (G.onboarding || G.ended) return;
  const pulse = 0.5 + 0.5 * Math.sin(G.animT * 2.6);
  const placedLabels = [];
  for (const h of hotspotsForScene(G.scene)) {
    if (!hotspotVisible(h)) continue;
    const isHover = G.hover === h;
    ctx.strokeStyle = isHover ? 'rgba(255,217,138,0.95)' : 'rgba(255,243,196,' + (0.35 + pulse * 0.25) + ')';
    ctx.lineWidth = isHover ? 4 : 2.6;
    roundRectPath(ctx, h.x, h.y, h.w, h.h, 16);
    ctx.stroke();
    if (isHover) {
      ctx.strokeStyle = 'rgba(255,226,170,0.3)';
      ctx.lineWidth = 8;
      roundRectPath(ctx, h.x, h.y, h.w, h.h, 16);
      ctx.stroke();
    }
    // verb badge at the hotspot's top-left corner, a small lit disc
    paintSoftShadow(ctx, h.x + 22, h.y + 27, 17, 5, 0.3);
    const badgeGrad = ctx.createRadialGradient(h.x + 16, h.y + 15, 2, h.x + 22, h.y + 22, 19);
    if (isHover) { badgeGrad.addColorStop(0, '#fff3c4'); badgeGrad.addColorStop(1, '#f2c96a'); }
    else { badgeGrad.addColorStop(0, '#4a3c5e'); badgeGrad.addColorStop(1, '#241c30'); }
    ctx.fillStyle = badgeGrad;
    ctx.beginPath(); ctx.arc(h.x + 22, h.y + 22, 19, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(h.x + 22, h.y + 22, 19, 0, Math.PI * 2); ctx.stroke();
    drawVerbIcon(ctx, h.verb, h.x + 22, h.y + 22);
    if (isHover || (G.showLabels && (!G.labelIds || G.labelIds.includes(h.id)))) drawHotspotLabel(ctx, h, placedLabels);
  }
}

function hotspotVerbText(h) {
  if (G.selectedItem) return 'Pakai ' + itemDisplayName(G.selectedItem) + ': ' + h.label;
  return h.verb + ': ' + h.label;
}

function drawHotspotLabel(ctx, h, placedLabels) {
  const text = hotspotVerbText(h);
  ctx.font = 'bold 27px Georgia, serif';
  const tw = ctx.measureText(text).width;
  const lx = Math.max(10, Math.min(VIEW_W - tw - 34, h.x + h.w / 2 - tw / 2 - 14));
  // labels sit below the top HUD (its panels end at y=104) unless a hotspot pins its own label row
  let ly = h.labelY != null ? h.labelY : Math.max(108, h.y - 52);
  // labels never collide: shift up until this one clears the labels already placed
  const placed = placedLabels || [];
  let guard = 6;
  while (guard > 0 && placed.some((r) => lx < r.x + r.w && lx + tw + 28 > r.x && ly < r.y + r.h && ly + 42 > r.y)) {
    ly -= 48;
    guard -= 1;
  }
  placed.push({ x: lx, y: ly, w: tw + 28, h: 42 });
  paintPanel(ctx, lx, ly, tw + 28, 42, 12, 'rgba(52,42,66,0.96)', 'rgba(26,20,36,0.96)', '#ffd98a', 2.2);
  ctx.fillStyle = '#fff3c4';
  ctx.fillText(text, lx + 14, ly + 30);
}

// --- Inventory strip: big icons, short labels, always on screen ---

function drawItemIcon(ctx, id, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  if (id === 'marbles') {
    [['#2f6fd6', -12, 4], ['#4d9fff', 8, -4], ['#7db8ff', 2, 10]].forEach(([c, dx, dy]) => {
      const mg = ctx.createRadialGradient(dx - 3.4, dy - 3.4, 1, dx, dy, 11.4);
      mg.addColorStop(0, '#eaf6ff'); mg.addColorStop(0.35, c); mg.addColorStop(1, '#16305e');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(dx, dy, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.arc(dx - 3.6, dy - 3.8, 2.8, 0, Math.PI * 2); ctx.fill();
    });
  } else if (id === 'needle') {
    ctx.strokeStyle = '#c9d4de';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-16, 14); ctx.lineTo(14, -14); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-15, 12.6); ctx.lineTo(13, -13); ctx.stroke();
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(11, -11, 5, 3, -0.7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13, -9); ctx.quadraticCurveTo(20, -2, 15, 5); ctx.stroke();
  } else if (id === 'thread') {
    paintSpool(ctx, -13, -17, 26, 34, 6601);
  } else if (id === 'sewingKit') {
    paintSpool(ctx, -20, -14, 20, 28, 6602);
    ctx.strokeStyle = '#c9d4de';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(2, 12); ctx.lineTo(18, -12); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(3, 11); ctx.lineTo(17, -11); ctx.stroke();
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(16, -10); ctx.quadraticCurveTo(6, -16, -4, -8); ctx.stroke();
  } else if (id === 'tail') {
    ctx.strokeStyle = 'rgba(255,243,196,0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-16, -14); ctx.quadraticCurveTo(0, 0, 14, 14); ctx.stroke();
    [[-9, -7], [1, 2], [10, 10]].forEach(([dx, dy], i) => {
      const bg = ctx.createLinearGradient(dx - 10, dy - 5, dx + 10, dy + 5);
      if (i % 2) { bg.addColorStop(0, '#ffe9a8'); bg.addColorStop(1, '#e8a33d'); }
      else { bg.addColorStop(0, '#f0684f'); bg.addColorStop(1, '#b02a20'); }
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(dx, dy); ctx.lineTo(dx - 10, dy - 5); ctx.lineTo(dx - 10, dy + 5); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(dx, dy); ctx.lineTo(dx + 10, dy - 5); ctx.lineTo(dx + 10, dy + 5); ctx.closePath(); ctx.fill();
    });
  } else if (id === 'spool') {
    paintSpool(ctx, -15, -20, 30, 40, 6603);
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(15, -6); ctx.quadraticCurveTo(24, 2, 20, 12); ctx.stroke();
  }
  ctx.restore();
}

function drawInventoryStrip(ctx) {
  const stripGrad = ctx.createLinearGradient(0, VIEW_H - 100, 0, VIEW_H);
  stripGrad.addColorStop(0, '#2c2238');
  stripGrad.addColorStop(1, '#171021');
  ctx.fillStyle = stripGrad;
  ctx.fillRect(0, VIEW_H - 100, VIEW_W, 100);
  ctx.strokeStyle = 'rgba(255,217,138,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, VIEW_H - 100); ctx.lineTo(VIEW_W, VIEW_H - 100); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,246,224,0.14)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(0, VIEW_H - 97.4); ctx.lineTo(VIEW_W, VIEW_H - 97.4); ctx.stroke();
  if (G.inventory.length === 0) {
    ctx.fillStyle = 'rgba(255,243,196,0.55)';
    ctx.font = '24px Georgia, serif';
    ctx.fillText('Tas masih kosong — klik benda di scene untuk mengambilnya.', 24, VIEW_H - 44);
  }
  G.inventory.forEach((id, i) => {
    const r = inventorySlotRect(i);
    const selected = G.selectedItem === id;
    if (selected) paintPanel(ctx, r.x, r.y, r.w, r.h, 12, '#ffe9a8', '#f2c96a', '#fff3c4', 3.4);
    else paintPanel(ctx, r.x, r.y, r.w, r.h, 12, 'rgba(255,243,196,0.10)', 'rgba(255,243,196,0.04)', 'rgba(255,217,138,0.6)', 2);
    drawItemIcon(ctx, id, r.x + r.w / 2, r.y + 26);
    ctx.fillStyle = selected ? '#3a2c1e' : '#fff3c4';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(ITEM_DEFS[id].short, r.x + r.w / 2, r.y + 68);
    ctx.textAlign = 'left';
  });
  // verb legend, bottom right: what the cursor can do
  ctx.fillStyle = 'rgba(255,243,196,0.75)';
  ctx.font = '22px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText('Arahkan kursor: ikon menunjukkan Lihat · Bicara · Pakai', VIEW_W - 24, VIEW_H - 58);
  ctx.fillText('Klik: berjalan & bertindak · Klik 2×: bergegas · H: petunjuk', VIEW_W - 24, VIEW_H - 28);
  ctx.textAlign = 'left';
}

// --- Dialogue: speaker plate, big text, choices, and Nenek's memory badge ---

// Choice geometry: three short choices share one row (measured, big type) so the panel stays
// low and the speakers above it stay whole; longer sets fall back to a two-column grid.
function dialogueChoiceGrid(ctx) {
  const d = G.dialogue;
  if (!d || !d.choices) return null;
  const innerW = VIEW_W - 80 - 56;
  if (d.choices.length === 3) {
    ctx.font = 'bold 25px Georgia, serif';
    const widths = d.choices.map((c, i) => ctx.measureText((i + 1) + '. ' + c.text).width + 36);
    const total = widths[0] + widths[1] + widths[2] + 24;
    if (total <= innerW) return { rows: 1, widths };
  }
  return { rows: d.choices.length >= 3 ? Math.ceil(d.choices.length / 2) : d.choices.length, widths: null };
}

function dialogueLayout(ctx) {
  const d = G.dialogue;
  if (!d) return null;
  ctx.font = '28px Georgia, serif';
  const lines = wrapTextLines(ctx, d.text, 1060);
  const grid = dialogueChoiceGrid(ctx);
  const height = 50 + lines.length * 33 + (grid ? grid.rows * 46 + 10 : 30);
  const bottom = VIEW_H - 104;
  return { x: 40, y: bottom - height, w: VIEW_W - 80, h: height, lines, bottom, grid };
}

function dialogueChoiceRect(index) {
  const layout = dialogueLayout(paintCtx);
  if (!layout || !G.dialogue.choices) return null;
  const startY = layout.y + 50 + layout.lines.length * 33 + 6;
  if (layout.grid && layout.grid.widths) {
    let x = layout.x + 28;
    for (let i = 0; i < index; i += 1) x += layout.grid.widths[i] + 12;
    return { x, y: startY, w: layout.grid.widths[index], h: 40 };
  }
  if (G.dialogue.choices.length >= 3) {
    const colW = (layout.w - 56 - 16) / 2;
    const col = index % 2;
    const row = Math.floor(index / 2);
    return { x: layout.x + 28 + col * (colW + 16), y: startY + row * 46, w: colW, h: 40 };
  }
  return { x: layout.x + 28, y: startY + index * 46, w: layout.w - 56, h: 40 };
}

function drawDialogueBox(ctx) {
  const d = G.dialogue;
  if (!d) return;
  const layout = dialogueLayout(ctx);
  paintPanel(ctx, layout.x, layout.y, layout.w, layout.h, 18, 'rgba(48,38,62,0.97)', 'rgba(22,16,32,0.97)', '#ffd98a', 3);
  // speaker plate
  if (d.speaker === 'Nenek Wulan') paintPanel(ctx, layout.x + 24, layout.y + 10, 250, 36, 10, '#8a4668', '#5e2c4a', null, 0);
  else paintPanel(ctx, layout.x + 24, layout.y + 10, 250, 36, 10, '#1f7a8c', '#124f61', null, 0);
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText(d.speaker, layout.x + 42, layout.y + 36);
  // memory badge: proof the NPC remembers
  if (d.memoryText) {
    paintPanel(ctx, layout.x + 292, layout.y + 10, 560, 36, 10, '#ffe9a8', '#f2c96a', null, 0);
    ctx.fillStyle = '#3a2c1e';
    ctx.font = 'bold 23px Georgia, serif';
    ctx.fillText('♥ Nenek mengingat: ' + d.memoryText, layout.x + 310, layout.y + 35);
  }
  ctx.fillStyle = '#fff6e0';
  ctx.font = '28px Georgia, serif';
  layout.lines.forEach((line, i) => ctx.fillText(line, layout.x + 30, layout.y + 74 + i * 33));
  if (d.choices) {
    d.choices.forEach((choice, i) => {
      const r = dialogueChoiceRect(i);
      const hovered = G.mouse.x >= r.x && G.mouse.x <= r.x + r.w && G.mouse.y >= r.y && G.mouse.y <= r.y + r.h;
      if (hovered) paintPanel(ctx, r.x, r.y, r.w, r.h, 11, '#ffe9a8', '#f2c96a', 'rgba(255,217,138,0.8)', 2);
      else paintPanel(ctx, r.x, r.y, r.w, r.h, 11, 'rgba(255,243,196,0.13)', 'rgba(255,243,196,0.06)', 'rgba(255,217,138,0.8)', 2);
      ctx.fillStyle = hovered ? '#3a2c1e' : '#fff3c4';
      ctx.font = 'bold 25px Georgia, serif';
      ctx.fillText((i + 1) + '. ' + choice.text, r.x + 18, r.y + 29);
    });
  } else {
    ctx.fillStyle = 'rgba(255,217,138,0.85)';
    ctx.font = 'bold 23px Georgia, serif';
    ctx.fillText('Klik / Spasi untuk lanjut ▸', layout.x + layout.w - 330, layout.y + layout.h - 14);
  }
}

function drawToast(ctx) {
  if (!G.toast || G.dialogue || G.ended) return;
  ctx.font = 'bold 26px Georgia, serif';
  const lines = wrapTextLines(ctx, G.toast.text, 900);
  const w = Math.min(960, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 48);
  const h = lines.length * 34 + 26;
  const x = (VIEW_W - w) / 2;
  const y = VIEW_H - 118 - h;
  paintPanel(ctx, x, y, w, h, 14, 'rgba(48,38,62,0.95)', 'rgba(22,16,32,0.95)', '#7db8ff', 2.4);
  ctx.fillStyle = '#fff3c4';
  lines.forEach((line, i) => ctx.fillText(line, x + 24, y + 36 + i * 34));
}

function drawClickRipple(ctx) {
  if (!G.clickRipple) return;
  const t = G.clickRipple.t / 0.45;
  ctx.strokeStyle = 'rgba(255,217,138,' + (1 - t) + ')';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(G.clickRipple.x, G.clickRipple.y, 8 + t * 26, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,246,220,' + (0.6 * (1 - t)) + ')';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(G.clickRipple.x, G.clickRipple.y, 4 + t * 15, 0, Math.PI * 2); ctx.stroke();
  // dotted path from Sinta to the click: walking answers at once
  ctx.strokeStyle = 'rgba(255,243,196,0.55)';
  ctx.setLineDash([3, 9]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(G.sinta.x, GROUND_Y - 6);
  ctx.lineTo(G.clickRipple.x, GROUND_Y - 6);
  ctx.stroke();
  ctx.setLineDash([]);
}

// Small gold corner diamonds dress the two story cards without touching their text.
function paintCardCorners(ctx, x, y, w, h) {
  ctx.fillStyle = '#e8a33d';
  for (const [cx, cy] of [[x + 26, y + 26], [x + w - 26, y + 26], [x + 26, y + h - 26], [x + w - 26, y + h - 26]]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8); ctx.lineTo(cx + 6, cy); ctx.lineTo(cx, cy + 8); ctx.lineTo(cx - 6, cy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(cx, cy, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8a33d';
  }
}

function drawOnboarding(ctx) {
  if (!G.onboarding) return;
  ctx.fillStyle = 'rgba(20,16,30,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  paintPanel(ctx, 290, 120, 700, 420, 22, 'rgba(48,38,62,0.98)', 'rgba(22,16,32,0.98)', '#ffd98a', 3.4);
  ctx.strokeStyle = 'rgba(255,217,138,0.35)';
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, 300, 130, 680, 400, 18); ctx.stroke();
  paintCardCorners(ctx, 290, 120, 700, 420);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('The Kite Maker of Bukit Angin', 640, 182);
  ctx.fillStyle = '#fff3c4';
  ctx.font = '27px Georgia, serif';
  ctx.fillText('Sore ini Festival Angin. Layangan Kakek sobek —', 640, 232);
  ctx.fillText('jahit, baca anginnya, dan terbangkan sebelum matahari tenggelam.', 640, 268);
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillStyle = '#7db8ff';
  ctx.fillText('Klik hotspot: Sinta berjalan & bertindak', 640, 330);
  ctx.fillText('Arahkan kursor: ikon menunjukkan Lihat · Bicara · Pakai', 640, 370);
  ctx.fillText('Klik 2×: bergegas · H: petunjuk · Spasi: lanjut dialog', 640, 410);
  const r = onboardingButtonRect();
  const hovered = G.mouse.x >= r.x && G.mouse.x <= r.x + r.w && G.mouse.y >= r.y && G.mouse.y <= r.y + r.h;
  if (hovered) paintPanel(ctx, r.x, r.y, r.w, r.h, 14, '#fff3c4', '#ffd98a', null, 0);
  else paintPanel(ctx, r.x, r.y, r.w, r.h, 14, '#ffe9a8', '#f2c96a', null, 0);
  ctx.fillStyle = '#3a2c1e';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('Mulai Bermain', 640, r.y + 40);
  ctx.textAlign = 'left';
}

function drawEndingCard(ctx) {
  if (!G.ended) return;
  ctx.fillStyle = 'rgba(20,16,30,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // the card hugs the left so Sinta, Nenek, and the flown kite all stay whole beside it
  paintPanel(ctx, 120, 110, 560, 500, 22, 'rgba(48,38,62,0.98)', 'rgba(22,16,32,0.98)', '#ffd98a', 3.4);
  ctx.strokeStyle = 'rgba(255,217,138,0.35)';
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, 130, 120, 540, 480, 18); ctx.stroke();
  paintCardCorners(ctx, 120, 110, 560, 500);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('LAYANGAN TERBANG!', 400, 176);
  ctx.fillStyle = '#fff3c4';
  ctx.font = '26px Georgia, serif';
  ctx.fillText('Layangan Kakek menari lagi di langit Bukit Angin.', 400, 214);
  ctx.fillText('Festival Angin dimulai — dan Sinta adalah', 400, 246);
  ctx.fillText('pembuat layangannya.', 400, 278);
  ctx.fillStyle = '#e8a33d';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText('Gelar: Pembuat Layangan Bukit Angin', 400, 316);
  ctx.font = 'bold 29px Georgia, serif';
  ctx.fillStyle = '#7db8ff';
  ctx.fillText('Waktu: ' + formatClock(G.stats.elapsed) + '   ·   Petunjuk dipakai: ' + G.stats.hints, 400, 358);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('Pilihan yang diingat Nenek Wulan:', 400, 400);
  ctx.fillStyle = '#fff3c4';
  ctx.font = '25px Georgia, serif';
  G.stats.choices.forEach((c, i) => ctx.fillText('♥ ' + c, 400, 438 + i * 36));
  ctx.fillStyle = '#7db8ff';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText(TAIL_NAMES[G.tailLength] + ' · Angin ' + WIND_TODAY + ' ' + windName(WIND_TODAY) + ' — pas!', 400, 520);
  const r = endingButtonRect();
  const hovered = G.mouse.x >= r.x && G.mouse.x <= r.x + r.w && G.mouse.y >= r.y && G.mouse.y <= r.y + r.h;
  if (hovered) paintPanel(ctx, r.x, r.y, r.w, r.h, 14, '#fff3c4', '#ffd98a', null, 0);
  else paintPanel(ctx, r.x, r.y, r.w, r.h, 14, '#ffe9a8', '#f2c96a', null, 0);
  ctx.fillStyle = '#3a2c1e';
  ctx.font = 'bold 29px Georgia, serif';
  ctx.fillText('Main Lagi', 400, r.y + 36);
  ctx.textAlign = 'left';
}

// The cursor itself carries the verb: eye, hand, speech bubble, or arrow.
function drawVerbCursor(ctx) {
  if (G.mouse.x < 0) return;
  const { x, y } = G.mouse;
  ctx.save();
  ctx.translate(x, y);
  if (G.hover) {
    paintSoftShadow(ctx, 2, 5, 17, 5, 0.32);
    const disc = ctx.createRadialGradient(-6, -7, 2, 0, 0, 21);
    disc.addColorStop(0, '#fff3c4');
    disc.addColorStop(1, '#f2c96a');
    ctx.fillStyle = disc;
    ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a2c1e';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.stroke();
    drawVerbIcon(ctx, G.hover.verb, 0, 0);
  } else {
    ctx.fillStyle = 'rgba(30,18,24,0.35)';
    ctx.beginPath();
    ctx.moveTo(2, 3); ctx.lineTo(2, 27); ctx.lineTo(9, 21); ctx.lineTo(13, 30); ctx.lineTo(17, 28); ctx.lineTo(13, 19); ctx.lineTo(21, 19);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.strokeStyle = '#3a2c1e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, 24); ctx.lineTo(7, 18); ctx.lineTo(11, 27); ctx.lineTo(15, 25); ctx.lineTo(11, 16); ctx.lineTo(19, 16);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}


function drawPaintedFrame() {
  const ctx = paintCtx;
  window.__r3frames = (window.__r3frames || 0) + 1;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const used3d = render3DScene();
  if (!used3d) {
    if (G.scene === 'flags') paintFlagsScene(ctx);
    else if (G.scene === 'summit') paintSummitScene(ctx);
    else paintWorkshopScene(ctx);
    const light = sceneLightDir();
    paintSoftShadow(ctx, G.sinta.x - light * 13, GROUND_Y + 4, 44, 9, 0.30);
    paintSoftShadow(ctx, G.sinta.x - light * 5, GROUND_Y + 4, 27, 6.4, 0.34);
    drawSinta(ctx, G.sinta.x, GROUND_Y, G.sinta.facing, G.sinta.walkPhase, G.sinta.walking);
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    const grade = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
    grade.addColorStop(0, 'rgba(90,70,160,0.55)');
    grade.addColorStop(0.55, 'rgba(255,190,120,0.4)');
    grade.addColorStop(1, 'rgba(255,150,80,0.55)');
    ctx.fillStyle = grade;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }
  drawSceneTextOverlays(ctx);
  drawClickRipple(ctx);
  drawHotspotMarkers(ctx);
  drawTopHud(ctx);
  drawToast(ctx);
  drawDialogueBox(ctx);
  drawInventoryStrip(ctx);
  drawOnboarding(ctx);
  drawEndingCard(ctx);
  // painterly grain, paper fibre and a soft vignette over everything painted
  ctx.fillStyle = fiberPattern;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = grainPattern;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const vig = ctx.createRadialGradient(640, 360, 400, 640, 360, 880);
  vig.addColorStop(0, 'rgba(26,16,36,0)');
  vig.addColorStop(0.72, 'rgba(26,16,36,0.08)');
  vig.addColorStop(1, 'rgba(26,16,36,0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawVerbCursor(ctx);
}
