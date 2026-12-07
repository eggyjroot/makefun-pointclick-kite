// world.js — the three 3D dioramas of Bukit Angin: the kite workshop terrace,
// the wind-flag terrace above the terraced valley, and the launch summit at sunset.
// Everything is procedural Three.js geometry with canvas-painted textures: no assets fetched.

import * as THREE from 'three';
import { G, decorRandom } from './state.js';
import { buildSinta, buildNenek, buildMerchant, makeRibbon, waveRibbon } from './characters.js';
import { windGustNow } from './story.js';

export const W = {
  scenes: {}, // name -> { group, hotspots: [{def, hitMesh}], anim: {...} }
  sinta: null,
  nenek: {}, // scene -> group
  sky: null,
  sun: null,
  hemi: null,
  clouds: [],
};

// Brick-toy plastic everywhere: glossy physical material, light clearcoat.
// Materials and geometries are cached/shared so hundreds of bricks stay fast.
const matCache = new Map();
function mat(color, rough, extra) {
  const key = color + '|' + (rough || '') + '|' + JSON.stringify(extra || {});
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshPhysicalMaterial(Object.assign({
      color, roughness: Math.min(rough === undefined ? 0.3 : rough, 0.36), metalness: 0.0,
      clearcoat: 0.55, clearcoatRoughness: 0.32,
    }, extra || {})));
  }
  return matCache.get(key);
}

// One toy brick: a box plus a row of round studs on top.
function brick(w, h, d, color, x, y, z, studs) {
  const g = new THREE.Group();
  const m = mat(color, 0.3);
  g.add(box(w, h, d, m, 0, 0, 0));
  if (studs !== 0) {
    const nx = Math.max(1, Math.round(w / 0.55));
    const nz = Math.max(1, Math.round(d / 0.55));
    for (let i = 0; i < nx; i += 1) {
      for (let j = 0; j < nz; j += 1) {
        const sx = nx === 1 ? 0 : -w / 2 + (i + 0.5) * (w / nx);
        const sz = nz === 1 ? 0 : -d / 2 + (j + 0.5) * (d / nz);
        g.add(cyl(0.13, 0.13, 0.09, m, sx, h / 2 + 0.045, sz, 14));
      }
    }
  }
  g.position.set(x || 0, y || 0, z || 0);
  return g;
}

// A studded baseplate field (instanced studs) laid over a ground slab.
function baseplateStuds(w, d, color, y, step) {
  const s = step || 0.8;
  const nx = Math.floor(w / s);
  const nz = Math.floor(d / s);
  const geo = new THREE.CylinderGeometry(0.17, 0.17, 0.1, 14);
  const inst = new THREE.InstancedMesh(geo, mat(color, 0.3), nx * nz);
  const m4 = new THREE.Matrix4();
  let k = 0;
  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < nz; j += 1) {
      m4.makeTranslation(-w / 2 + (i + 0.5) * s, y, -d / 2 + (j + 0.5) * s);
      inst.setMatrixAt(k, m4);
      k += 1;
    }
  }
  inst.receiveShadow = true;
  return inst;
}

// Environment reflections land softly on cloth and wood, stronger on metal.
export function applyEnvIntensity(root) {
  root.traverse((o) => {
    if (o.material && o.material.isMeshStandardMaterial) {
      o.material.envMapIntensity = o.material.metalness > 0.4 ? 0.95 : 0.42;
    }
  });
}

// Additive radial glow sprite: the cheap, honest stand-in for bloom around lamps and windows.
let glowTex = null;
export function makeGlow(color, scale, opacity) {
  if (!glowTex) {
    glowTex = canvasTexture(128, 128, (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    });
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  s.scale.setScalar(scale);
  return s;
}

function mesh(geo, material, x, y, z) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x || 0, y || 0, z || 0);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Rounded-edge box: vertices clamped to an inner box and pushed out by the corner
// radius, then smooth normals — toy bricks never have knife-sharp edges.
const geoCache = new Map();
function roundedBoxGeo(w, h, d, r) {
  const key = w + '|' + h + '|' + d + '|' + r.toFixed(3);
  if (geoCache.has(key)) return geoCache.get(key);
  const seg = 2;
  const geo = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  const pos = geo.attributes.position;
  const ix = Math.max(w / 2 - r, 0.001);
  const iy = Math.max(h / 2 - r, 0.001);
  const iz = Math.max(d / 2 - r, 0.001);
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    c.set(
      Math.max(-ix, Math.min(ix, v.x)),
      Math.max(-iy, Math.min(iy, v.y)),
      Math.max(-iz, Math.min(iz, v.z)),
    );
    const diff = v.clone().sub(c);
    if (diff.lengthSq() > 1e-8) {
      v.copy(c).add(diff.normalize().multiplyScalar(r));
      pos.setXYZ(i, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  geoCache.set(key, geo);
  return geo;
}

function box(w, h, d, material, x, y, z) {
  const r = Math.min(0.045, Math.min(w, h, d) * 0.22);
  return mesh(roundedBoxGeo(w, h, d, r), material, x, y, z);
}

function cyl(rt, rb, h, material, x, y, z, seg) {
  const key = 'c' + rt + '|' + rb + '|' + h + '|' + (seg || 14);
  if (!geoCache.has(key)) geoCache.set(key, new THREE.CylinderGeometry(rt, rb, h, seg || 14));
  return mesh(geoCache.get(key), material, x, y, z);
}

function sph(r, material, x, y, z, w, h) {
  return mesh(new THREE.SphereGeometry(r, w || 18, h || 14), material, x, y, z);
}

// --- Procedural canvas textures ---

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Brick-plate texture: glossy plastic tiles with a stud grid + seams.
function plateTexture(base, stud, seam) {
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    const cell = 64;
    for (let y = 0; y < h; y += cell) {
      for (let x = 0; x < w; x += cell) {
        ctx.fillStyle = stud;
        ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, 17, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.arc(x + cell / 2 - 5, y + cell / 2 - 6, 6, 0, 7); ctx.fill();
        ctx.strokeStyle = seam; ctx.lineWidth = 3;
        ctx.strokeRect(x + 1.5, y + 1.5, cell - 3, cell - 3);
      }
    }
  });
}

export function woodTexture() {
  return plateTexture('#b5824a', '#a5743e', 'rgba(90,58,26,0.55)');
}

export function stoneTexture() {
  return plateTexture('#a8a29a', '#98928a', 'rgba(80,74,64,0.5)');
}

export function grassTexture() {
  return plateTexture('#58a83c', '#4c9a34', 'rgba(40,100,30,0.45)');
}

export function plasterTexture() {
  // cream brick courses: staggered rectangles with seams, glossy plastic shading
  return canvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f2e2c0'; ctx.fillRect(0, 0, w, h);
    const bh = 32; const bw = 86;
    for (let r = 0; r < h / bh; r += 1) {
      const off = r % 2 ? bw / 2 : 0;
      for (let x = -bw; x < w + bw; x += bw) {
        ctx.fillStyle = (r + Math.round(x / bw)) % 2 ? '#eed9b4' : '#f6e8c8';
        ctx.fillRect(x + off + 2, r * bh + 2, bw - 4, bh - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fillRect(x + off + 5, r * bh + 4, bw - 10, 4);
      }
    }
    ctx.fillStyle = 'rgba(122,79,42,0.85)';
    ctx.fillRect(0, 10, w, 9);
    ctx.fillRect(0, h * 0.52, w, 7);
    ctx.fillStyle = 'rgba(122,79,42,0.5)';
    ctx.fillRect(0, h - 22, w, 22);
  });
}

export function roofTileTexture() {
  // brick slope courses: stepped horizontal bands with seams
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c23b2a'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      ctx.fillStyle = (y / 32) % 2 ? '#b53424' : '#cf4632';
      ctx.fillRect(0, y, w, 30);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(0, y + 2, w, 5);
      ctx.strokeStyle = 'rgba(90,30,16,0.55)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, y + 31); ctx.lineTo(w, y + 31); ctx.stroke();
      ctx.lineWidth = 2;
      for (let x = ((y / 32) % 2) * 32; x < w; x += 64) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke();
      }
    }
  });
}

export function rugTexture() {
  return canvasTexture(256, 160, (ctx, w, h) => {
    ctx.fillStyle = '#a34a52'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 5; ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.strokeStyle = '#7fc8bc'; ctx.lineWidth = 3; ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.fillStyle = '#ffd98a';
    for (let i = 0; i < 5; i += 1) {
      const cx = 48 + i * 40; const cy = h / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 14); ctx.lineTo(cx + 10, cy); ctx.lineTo(cx, cy + 14); ctx.lineTo(cx - 10, cy);
      ctx.closePath(); ctx.fill();
    }
  });
}

export function signTexture() {
  return canvasTexture(512, 96, (ctx, w, h) => {
    ctx.fillStyle = '#6e4a2f'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 4; ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('BENGKEL LAYANGAN', w / 2, h / 2 + 2);
  });
}

export function marketSignTexture() {
  return canvasTexture(640, 120, (ctx, w, h) => {
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 5; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('PASAR BUKIT ANGIN', w / 2, h / 2 + 2);
  });
}

export function mountainTexture(warm) {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (warm) { grad.addColorStop(0, '#a87a8e'); grad.addColorStop(0.45, '#8a5f74'); grad.addColorStop(1, '#6e4a5e'); }
    else { grad.addColorStop(0, '#9db98a'); grad.addColorStop(0.45, '#7d9c6c'); grad.addColorStop(1, '#5d7f56'); }
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i += 1) {
      ctx.fillStyle = decorRandom() > 0.5 ? 'rgba(255,240,200,0.10)' : 'rgba(40,60,40,0.12)';
      ctx.fillRect(decorRandom() * w, decorRandom() * h, 3, 3);
    }
    ctx.strokeStyle = 'rgba(60,50,40,0.20)'; ctx.lineWidth = 2;
    for (let i = 0; i < 14; i += 1) {
      const x = decorRandom() * w;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (decorRandom() - 0.5) * 40, h); ctx.stroke();
    }
  });
}

export function flagTexture(c1, c2) {
  return canvasTexture(256, 160, (ctx, w, h) => {
    ctx.fillStyle = c1; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = c2; ctx.fillRect(0, h * 0.42, w, h * 0.2);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, w - 4, h - 4);
  });
}

// Grandfather's kite fabric: red diamond, gold sun, stitched border.
// The tear shows until mended; Sinta's chosen words are painted on at the summit.
export function kiteTexture() {
  return canvasTexture(512, 640, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#e85545');
    grad.addColorStop(0.55, '#d63c2f');
    grad.addColorStop(1, '#b02a20');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(w / 2, 6); ctx.lineTo(w - 8, h * 0.42); ctx.lineTo(w / 2, h - 6); ctx.lineTo(8, h * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 5; ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 26); ctx.lineTo(w - 28, h * 0.42); ctx.lineTo(w / 2, h - 26); ctx.lineTo(28, h * 0.42);
    ctx.closePath(); ctx.stroke();
    ctx.setLineDash([]);
    // gold sun with rays at the kite's heart
    const cx = w / 2; const cy = h * 0.42;
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 62, cy + Math.sin(a) * 62);
      ctx.lineTo(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(cx, cy, 52, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8a83e';
    ctx.beginPath(); ctx.arc(cx, cy, 40, 0, 7); ctx.fill();
    // the tear, or its stitching once mended
    if (!G.flags.kiteMended) {
      ctx.strokeStyle = '#5a1408'; ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - 70, cy + 70);
      ctx.lineTo(cx - 30, cy + 95); ctx.lineTo(cx + 5, cy + 82); ctx.lineTo(cx + 45, cy + 108); ctx.lineTo(cx + 78, cy + 92);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,230,200,0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 70, cy + 76); ctx.lineTo(cx + 78, cy + 98); ctx.stroke();
    } else {
      // the market paper patch in the colour Sinta chose, stitched all round
      ctx.fillStyle = G.flags.paperColor || '#e6a817';
      ctx.beginPath();
      ctx.roundRect(cx - 92, cy + 52, 184, 78, 14);
      ctx.fill();
      ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 4; ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.roundRect(cx - 84, cy + 60, 168, 62, 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 70, cy + 70);
      ctx.lineTo(cx - 30, cy + 95); ctx.lineTo(cx + 5, cy + 82); ctx.lineTo(cx + 45, cy + 108); ctx.lineTo(cx + 78, cy + 92);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (G.flags.kiteWords) {
      ctx.fillStyle = '#fff3d6';
      ctx.font = 'bold 44px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(90,20,8,0.55)'; ctx.shadowBlur = 4;
      ctx.fillText(G.flags.kiteWords, cx, cy + 185);
    }
  });
}

export function photoTexture() {
  return canvasTexture(256, 320, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#f7c98a'); sky.addColorStop(1, '#e8875a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#7a4a6e';
    ctx.beginPath(); ctx.moveTo(0, h * 0.72); ctx.lineTo(w * 0.4, h * 0.5); ctx.lineTo(w * 0.7, h * 0.68); ctx.lineTo(w, h * 0.55); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
    // grandfather holding the red kite
    ctx.fillStyle = '#d63c2f';
    ctx.beginPath();
    ctx.moveTo(w * 0.62, h * 0.12); ctx.lineTo(w * 0.86, h * 0.34); ctx.lineTo(w * 0.62, h * 0.58); ctx.lineTo(w * 0.38, h * 0.34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(w * 0.62, h * 0.34, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath(); ctx.arc(w * 0.3, h * 0.52, 17, 0, 7); ctx.fill();
    ctx.fillStyle = '#2b1d33';
    ctx.beginPath(); ctx.arc(w * 0.3, h * 0.47, 18, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14586b';
    ctx.fillRect(w * 0.3 - 20, h * 0.58, 40, 70);
    ctx.strokeStyle = '#14586b'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(w * 0.3 + 16, h * 0.62); ctx.lineTo(w * 0.55, h * 0.5); ctx.stroke();
    ctx.fillStyle = 'rgba(255,243,214,0.9)';
    ctx.font = 'italic 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('Festival Angin, dulu', w / 2, h - 12);
  });
}

// --- Shared builders ---

export function makeKite(scale) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.7); shape.lineTo(1.25, 0.28); shape.lineTo(0, -1.7); shape.lineTo(-1.25, 0.28);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 4);
  // remap UVs to the diamond's bounding box so the painted fabric lands correctly
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, (pos.getX(i) + 1.25) / 2.5, (pos.getY(i) + 1.7) / 3.4);
  }
  const fabric = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({
    map: kiteTexture(), roughness: 0.52, side: THREE.DoubleSide, transparent: true, alphaTest: 0.4,
    sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffd98a),
    clearcoat: 0.12, clearcoatRoughness: 0.6,
  }));
  fabric.castShadow = true;
  g.add(fabric);
  // brick-bar frame: tan bars with a stud hub at the crossing
  const barM = mat(0xd9a44a, 0.3);
  g.add(box(0.09, 3.4, 0.06, barM, 0, 0, -0.03));
  g.add(box(2.5, 0.09, 0.06, barM, 0, 0.28, -0.03));
  const hub = cyl(0.11, 0.11, 0.09, mat(0xc98d4b, 0.3), 0, 0.28, 0.02, 14);
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  // tail: chained ribbons whose count follows the fitted tail length
  const tail = new THREE.Group();
  tail.position.set(0, -1.68, 0.07);
  const ribbons = [];
  const tailColors = [0xffd98a, 0xe85545, 0x7fc8bc, 0xf6f0ff];
  for (let i = 0; i < 12; i += 1) {
    const r = makeRibbon(0.33, 0.42, tailColors[i % 4], 4);
    r.position.y = -i * 0.35;
    r.rotation.y = 0.35;
    r.rotation.x = 0.12;
    tail.add(r);
    ribbons.push(r);
  }
  g.add(tail);
  g.scale.setScalar(scale || 1);
  g.userData = { fabric, tail, ribbons };
  return g;
}

export function refreshKiteTextures() {
  for (const name of Object.keys(W.scenes)) {
    const a = W.scenes[name].anim;
    for (const key of ['kiteWorkshop', 'kiteFlags', 'kiteSummit']) {
      const k = a[key];
      if (k) {
        k.userData.fabric.material.map.dispose();
        k.userData.fabric.material.map = kiteTexture();
        k.userData.fabric.material.needsUpdate = true;
      }
    }
  }
}

function makeTree(scale, hue) {
  // brick tree: stacked trunk cylinders + stepped foliage discs with studs
  const g = new THREE.Group();
  const greens = [0x3f9e2e, 0x58b03c, 0x2f8a26];
  const c = greens[hue % 3];
  g.add(cyl(0.2, 0.24, 0.5, mat(0x8a5a2e, 0.3), 0, 0.25, 0, 14));
  g.add(cyl(0.16, 0.19, 0.5, mat(0x9a6836, 0.3), 0, 0.72, 0, 14));
  const tiers = [[1.15, 1.25], [0.92, 1.75], [0.66, 2.2], [0.4, 2.6]];
  tiers.forEach(([r, y], i) => {
    g.add(cyl(r, r * 1.04, 0.34, mat(i % 2 ? greens[(hue + 1) % 3] : c, 0.3), 0, y, 0, 20));
    g.add(cyl(0.13, 0.13, 0.09, mat(c, 0.3), r * 0.45, y + 0.21, r * 0.2, 12));
    g.add(cyl(0.13, 0.13, 0.09, mat(c, 0.3), -r * 0.4, y + 0.21, -r * 0.25, 12));
  });
  g.add(cyl(0.13, 0.13, 0.1, mat(0xffd98a, 0.3), 0, 2.82, 0, 12));
  g.scale.setScalar(scale);
  return g;
}

function makeHouse(w, h, d, wallC, roofC) {
  // brick house: studded walls, stepped slope roof, glowing window bricks
  const g = new THREE.Group();
  g.add(brick(w, h, d, wallC, 0, h / 2, 0));
  const steps = 3;
  for (let i = 0; i < steps; i += 1) {
    const sw = w * (1.14 - i * 0.26);
    const sd = d * (1.14 - i * 0.26);
    g.add(brick(sw, h * 0.2, sd, roofC, 0, h + h * 0.1 + i * h * 0.19, 0));
  }
  const winM = mat(0xffd98a, 0.3, { emissive: 0xffb84d, emissiveIntensity: 0.65 });
  g.add(box(w * 0.2, h * 0.24, 0.07, winM, -w * 0.22, h * 0.55, d / 2 + 0.03));
  g.add(box(w * 0.2, h * 0.24, 0.07, winM, w * 0.22, h * 0.55, d / 2 + 0.03));
  g.add(box(w * 0.16, h * 0.4, 0.07, mat(0x7a4f2a, 0.3), 0, h * 0.2, d / 2 + 0.03));
  return g;
}

function makeBunting(from, to, sag) {
  const g = new THREE.Group();
  const mid = from.clone().lerp(to, 0.5); mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
  const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24));
  g.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x5a4030 })));
  const colors = [0xd63c2f, 0xffd98a, 0x1f7a8c, 0x7a3b5e, 0xf6f0ff, 0x58b03c];
  for (let i = 1; i < 14; i += 1) {
    const p = curve.getPoint(i / 14);
    // brick flag plates hanging from the string
    const f = brick(0.3, 0.34, 0.05, colors[i % 6], 0, 0, 0, 0);
    f.position.copy(p);
    f.position.y -= 0.17;
    g.add(f);
  }
  return g;
}

function makeGate(width, height, signColor) {
  const g = new THREE.Group();
  const woodM = mat(0x7a4f2a, 0.85);
  g.add(box(0.28, height, 0.28, woodM, -width / 2, height / 2, 0));
  g.add(box(0.28, height, 0.28, woodM, width / 2, height / 2, 0));
  g.add(box(width + 0.9, 0.3, 0.34, woodM, 0, height + 0.1, 0));
  g.add(box(width * 0.62, 0.5, 0.08, mat(signColor, 0.8), 0, height - 0.42, 0.16));
  const roof = box(width + 1.5, 0.14, 1.1, mat(0xa8442e, 0.85), 0, height + 0.42, 0);
  roof.rotation.z = 0.0;
  g.add(roof);
  return g;
}

function makePottedPlant(scale) {
  const g = new THREE.Group();
  g.add(cyl(0.22, 0.16, 0.34, mat(0xb0562f, 0.85), 0, 0.17, 0, 12));
  const greens = [0x4e8f3e, 0x5da34a];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    const leaf = sph(0.16, mat(greens[i % 2], 0.95, { flatShading: true }), Math.cos(a) * 0.14, 0.48 + (i % 2) * 0.08, Math.sin(a) * 0.14, 8, 6);
    leaf.scale.set(1, 0.75, 1);
    g.add(leaf);
  }
  g.scale.setScalar(scale || 1);
  return g;
}

function makeSpool(scale) {
  const g = new THREE.Group();
  g.add(cyl(0.16, 0.16, 0.34, mat(0xf3e2b3, 0.9), 0, 0, 0, 16));
  g.add(cyl(0.22, 0.22, 0.05, mat(0xc98d4b, 0.5, { metalness: 0.35 }), 0, 0.19, 0, 16));
  g.add(cyl(0.22, 0.22, 0.05, mat(0xc98d4b, 0.5, { metalness: 0.35 }), 0, -0.19, 0, 16));
  const thread = mesh(new THREE.TorusGeometry(0.165, 0.02, 6, 20), mat(0xd63c2f, 0.8), 0, 0.05, 0);
  thread.rotation.x = Math.PI / 2;
  g.add(thread);
  g.scale.setScalar(scale || 1);
  return g;
}

function makeChime() {
  const g = new THREE.Group();
  g.add(cyl(0.34, 0.34, 0.05, mat(0x7a4f2a, 0.8), 0, 0, 0, 14));
  const tubeM = mat(0xc9cfd6, 0.35, { metalness: 0.75 });
  const tubes = [];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    const len = 0.5 + (i % 3) * 0.14;
    const t = cyl(0.035, 0.035, len, tubeM, Math.cos(a) * 0.24, -len / 2 - 0.06, Math.sin(a) * 0.24, 8);
    g.add(t);
    tubes.push(t);
  }
  const sail = box(0.3, 0.42, 0.03, mat(0xd63c2f, 0.85), 0, -0.85, 0);
  g.add(sail);
  g.userData = { tubes, sail };
  return g;
}

// A brick bush: rounded green bricks with flower studs.
function makeBush(scale) {
  const g = new THREE.Group();
  const greens = [0x3f9e2e, 0x58b03c, 0x2f8a26];
  const blobs = [[0, 0.3, 0, 0.55], [-0.4, 0.22, 0.15, 0.4], [0.42, 0.24, -0.1, 0.42], [0.05, 0.52, 0.05, 0.38]];
  blobs.forEach(([x, y, z, r], i) => {
    const b = sph(r, mat(greens[i % 3], 0.3), x, y, z, 14, 10);
    b.scale.y = 0.78;
    g.add(b);
  });
  const flowerCols = [0xe85545, 0xffd98a, 0xf2a0b5, 0xf6f0ff];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    g.add(cyl(0.07, 0.07, 0.06, mat(flowerCols[i % 4], 0.3), Math.cos(a) * 0.42, 0.52 + (i % 2) * 0.14, Math.sin(a) * 0.3, 10));
  }
  g.scale.setScalar(scale || 1);
  return g;
}

// A short brick fence run (posts + two rails).
function makeFence(length, color) {
  const g = new THREE.Group();
  const m = mat(color || 0x9a6836, 0.3);
  const posts = Math.max(2, Math.round(length / 0.9));
  for (let i = 0; i < posts; i += 1) {
    const x = -length / 2 + (i / (posts - 1)) * length;
    g.add(brick(0.16, 0.85, 0.16, color || 0x9a6836, x, 0.42, 0));
  }
  g.add(box(length, 0.11, 0.09, m, 0, 0.68, 0));
  g.add(box(length, 0.11, 0.09, m, 0, 0.32, 0));
  return g;
}

// A flat plate path across a baseplate (stepping plates in a contrasting tone).
function makePath(x0, z0, x1, z1, color, width) {
  // a readable brick footpath: warm studded plates in two alternating tones,
  // never a pale plank strip lost against the ground
  const g = new THREE.Group();
  const dx = x1 - x0; const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const steps = Math.max(2, Math.round(len / 0.95));
  const tones = [0xb5793a, 0x9c652e];
  for (let i = 0; i < steps; i += 1) {
    const t = (i + 0.5) / steps;
    const p = brick(width || 1.5, 0.09, 0.85, tones[i % 2], x0 + dx * t, 0.1, z0 + dz * t);
    p.rotation.y = -Math.atan2(dz, dx);
    g.add(p);
  }
  return g;
}

// Small distant bird silhouettes drifting across the sky.
function makeBirdFlock(count, warm) {
  const g = new THREE.Group();
  const m = mat(warm ? 0x5a2c3a : 0x3a4a5e, 0.4);
  for (let i = 0; i < count; i += 1) {
    const bird = new THREE.Group();
    const w1 = box(0.85, 0.07, 0.16, m, -0.4, 0, 0);
    const w2 = box(0.85, 0.07, 0.16, m, 0.4, 0, 0);
    w1.rotation.z = 0.42; w2.rotation.z = -0.42;
    bird.add(w1, w2);
    bird.position.set(-26 + i * 6.5 + (i % 2) * 2, 11.2 + (i % 3) * 1.2, -34 - (i % 2) * 7);
    bird.scale.setScalar(1.15);
    g.add(bird);
  }
  return g;
}

// Distant terraced hills + mountains that ring every diorama.
function makeBackdrop(warm) {
  const g = new THREE.Group();
  const mtnTex = mountainTexture(warm);
  mtnTex.wrapS = THREE.RepeatWrapping; mtnTex.repeat.set(3, 1);
  // plain glossy plastic slabs read cleaner as toy mountains than scratched textures
  const hillM = mat(warm ? 0x9a6a72 : 0x7fae56, 0.3);
  const hillM2 = mat(warm ? 0x7d5f72 : 0x6c9a4e, 0.3);
  // far ridge: stepped brick mountains (stacked slabs shrinking to a stud peak)
  const peaks = [[-36, -48, 19, 19], [-10, -56, 26, 25], [18, -52, 22, 21], [44, -44, 17, 16], [-58, -36, 16, 14], [62, -32, 15, 13], [2, -64, 30, 27]];
  const slabMats = warm
    ? [mat(0x9a6a72, 0.3), mat(0x8a5f6a, 0.3), mat(0xa87a72, 0.3), mat(0x7d5f72, 0.3)]
    : [mat(0x7fae56, 0.3), mat(0x6c9a4e, 0.3), mat(0x8fbf62, 0.3), mat(0x5d8a46, 0.3)];
  peaks.forEach(([x, z, r, h], i) => {
    const stepsN = 6;
    for (let sIdx = 0; sIdx < stepsN; sIdx += 1) {
      const k = 1 - sIdx / stepsN;
      const slab = box(r * 1.7 * k, h / stepsN, r * 1.1 * k, slabMats[(i + sIdx) % 4], x + (decorRandom() - 0.5) * 1.5, -3 + (sIdx + 0.5) * (h / stepsN), z);
      slab.castShadow = false;
      g.add(slab);
    }
    const cap = cyl(r * 0.09, r * 0.09, 0.8, mat(0xf6f0ff, 0.3), x, h - 2.6, z, 12);
    cap.castShadow = false;
    g.add(cap);
  });
  // mid rolling hills: low stepped brick mounds
  const midM = mat(warm ? 0xb98a72 : 0x8fbf62, 0.3);
  for (const [x, z, r, h] of [[-24, -36, 21, 4.6], [6, -39, 25, 5.2], [32, -35, 18, 4.2]]) {
    for (let sIdx = 0; sIdx < 3; sIdx += 1) {
      const k = 1 - sIdx / 3;
      const slab = box(r * 1.8 * k, h / 3, r * 0.8 * k, midM, x, -2.4 + (sIdx + 0.5) * (h / 3), z);
      slab.castShadow = false;
      g.add(slab);
    }
  }
  // terraced steps sweeping behind the terrace, water mirrors catching the sky
  const waterM = warm
    ? mat(0xf7c98a, 0.25, { metalness: 0.5, emissive: 0xcf8a3a, emissiveIntensity: 0.3 })
    : mat(0xcfe4ee, 0.22, { metalness: 0.45, emissive: 0x8ab6cc, emissiveIntensity: 0.1 });
  for (let i = 0; i < 5; i += 1) {
    const w = 70 - i * 6;
    const step = box(w, 1.1, 5.5, slabMats[i % 4], (i % 2 ? -2 : 2), -1.1 - i * 1.05, -17 - i * 4.6);
    step.castShadow = false;
    g.add(step);
    const water = box(w * 0.92, 0.06, 3.4, waterM, (i % 2 ? -2 : 2), -0.52 - i * 1.05, -17 - i * 4.6);
    water.castShadow = false;
    g.add(water);
  }
  // life on the terraces: brick trees, tiny glowing village houses, fence lines
  const terraceTrees = [[-21, -19.5, 0.9], [-9, -21, 1.1], [7, -20, 0.95], [19, -22, 1.15], [-15, -26, 1.25], [13, -27, 1.2], [26, -24, 1.0], [-27, -25, 1.05]];
  terraceTrees.forEach(([tx, tz, s], i) => {
    const t = makeTree(s, i % 3);
    t.position.set(tx, -1.6 - Math.abs(tz + 17) * 0.16, tz);
    t.traverse((o) => { o.castShadow = false; });
    g.add(t);
  });
  const village = [[-17, -23.5, 0xa8442e], [-4, -25, 0x7a3b5e], [10, -24, 0x3f6d8e], [22, -26.5, 0xa8442e], [-24, -28, 0x3f6d8e]];
  village.forEach(([hx, hz, roofC]) => {
    const house = makeHouse(2.3, 1.8, 2.0, 0xf0e2c4, roofC);
    house.position.set(hx, -2.4 - Math.abs(hz + 17) * 0.14, hz);
    house.traverse((o) => { o.castShadow = false; });
    g.add(house);
  });
  for (const [fx, fz, fl] of [[-14, -16.2, 7], [12, -16.2, 8], [-2, -21.5, 6]]) {
    const fence = makeFence(fl, 0x8a5f36);
    fence.position.set(fx, -0.9 - Math.abs(fz + 17) * 0.12, fz);
    fence.traverse((o) => { o.castShadow = false; });
    g.add(fence);
  }
  g.add(makeBirdFlock(6, warm));
  return g;
}

function makeCloudCluster(scale) {
  // brick cloud: stacked white plates with studs
  const g = new THREE.Group();
  const plates = [[3.4, 0.5, 1.8, 0, 0, 0], [2.2, 0.5, 1.4, -0.5, 0.5, 0.1], [1.6, 0.45, 1.1, 0.9, 0.48, -0.1], [1.1, 0.4, 0.8, -1.3, 0.45, -0.15]];
  for (const [w, h, d, x, y, z] of plates) {
    const b = brick(w, h, d, 0xffffff, x, y, z);
    b.traverse((o) => { o.castShadow = false; });
    g.add(b);
  }
  g.scale.setScalar(scale);
  return g;
}

export function buildEnvironment(scene) {
  // gradient sky dome
  const skyGeo = new THREE.SphereGeometry(160, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x5ea9e6) },
      mid: { value: new THREE.Color(0xbfe0f2) },
      bot: { value: new THREE.Color(0xffd9a3) },
      sunDir: { value: new THREE.Vector3(0.5, 0.45, 0.35).normalize() },
      sunCol: { value: new THREE.Color(0xffe3ae) },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: [
      'varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol;',
      'void main(){ float h = clamp(vP.y, -1.0, 1.0);',
      ' vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.75, h)) : mix(bot, mid, smoothstep(-0.25, 0.12, h));',
      ' float s = pow(max(dot(normalize(vP), sunDir), 0.0), 220.0);',
      ' float glow = pow(max(dot(normalize(vP), sunDir), 0.0), 6.0);',
      ' c += sunCol * (s * 1.4 + glow * 0.35);',
      ' gl_FragColor = vec4(c, 1.0); }',
    ].join('\n'),
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);
  W.sky = sky;

  const sun = new THREE.DirectionalLight(0xffd9a0, 2.7);
  sun.position.set(16, 20, 11);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -20; sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20;
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 70;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);
  W.sun = sun;

  const hemi = new THREE.HemisphereLight(0xbfe3ff, 0x8a6a42, 0.85);
  scene.add(hemi);
  W.hemi = hemi;

  // soft warm fill from the camera side so shaded faces never go murky
  const fill = new THREE.DirectionalLight(0xffe8c8, 0.5);
  fill.position.set(-9, 7, 14);
  scene.add(fill);
  scene.add(fill.target);
  W.fill = fill;

  // cool rim light from behind-left: edges of characters and props catch the sky
  const rim = new THREE.DirectionalLight(0x9fd4ff, 0.95);
  rim.position.set(-14, 9, -18);
  rim.target.position.set(0, 2, 0);
  scene.add(rim);
  scene.add(rim.target);
  W.rim = rim;

  // sun glow sprite riding the sky shader's sun direction
  const sunGlow = makeGlow(0xffe3ae, 55, 0.55);
  sunGlow.position.set(70, 63, 49);
  scene.add(sunGlow);
  W.sunGlow = sunGlow;

  scene.fog = new THREE.Fog(0xf6cf9e, 38, 125);

  // layered brick clouds at three depths so the sky never reads empty
  const cloudLayers = [
    { n: 5, y: 8.8, z: -26, s: 1.1 },
    { n: 6, y: 11.2, z: -42, s: 1.9 },
    { n: 5, y: 15.2, z: -62, s: 3.0 },
  ];
  for (const layer of cloudLayers) {
    for (let i = 0; i < layer.n; i += 1) {
      const c = makeCloudCluster(layer.s * (0.8 + decorRandom() * 0.5));
      c.position.set(-55 + (i / layer.n) * 110 + decorRandom() * 8, layer.y + decorRandom() * 2, layer.z - decorRandom() * 8);
      c.userData.speed = 0.2 + decorRandom() * 0.35;
      scene.add(c);
      W.clouds.push(c);
    }
  }
}

export function applySceneMood(name) {
  const u = W.sky.material.uniforms;
  if (name === 'summit') {
    u.top.value.set(0x7a7fd0); u.mid.value.set(0xf2a56b); u.bot.value.set(0xffb36b);
    u.sunDir.value.set(-0.62, 0.16, -0.55).normalize();
    u.sunCol.value.set(0xffb36b);
    W.sun.position.set(-22, 9, -16);
    W.sun.color.set(0xffa95e); W.sun.intensity = 2.6;
    W.hemi.color.set(0xf2b98a); W.hemi.intensity = 0.72;
    W.fill.intensity = 0.8; W.fill.color.set(0xffd9b0);
    W.rim.color.set(0xffc49a); W.rim.intensity = 1.15;
    W.sunGlow.position.set(-87, 22, -77);
    W.sunGlow.material.color.set(0xffb36b); W.sunGlow.material.opacity = 0.7;
  } else if (name === 'flags') {
    u.top.value.set(0x5ea9e6); u.mid.value.set(0xcfe8f5); u.bot.value.set(0xffd9a3);
    u.sunDir.value.set(0.45, 0.5, 0.3).normalize();
    u.sunCol.value.set(0xffe3ae);
    W.sun.position.set(11, 19, 15);
    W.sun.color.set(0xffd9a0); W.sun.intensity = 2.9;
    W.rim.color.set(0x9fd4ff); W.rim.intensity = 0.95;
    W.sunGlow.position.set(70, 63, 49);
    W.sunGlow.material.color.set(0xffe3ae); W.sunGlow.material.opacity = 0.55;
    W.hemi.color.set(0xbfe3ff); W.hemi.intensity = 0.85;
  } else {
    u.top.value.set(0x5ea9e6); u.mid.value.set(0xbfe0f2); u.bot.value.set(0xffd9a3);
    u.sunDir.value.set(0.5, 0.45, 0.35).normalize();
    u.sunCol.value.set(0xffe3ae);
    W.sun.position.set(11, 19, 15);
    W.sun.color.set(0xffd9a0); W.sun.intensity = 2.9;
    W.rim.color.set(0x9fd4ff); W.rim.intensity = 0.95;
    W.sunGlow.position.set(70, 63, 49);
    W.sunGlow.material.color.set(0xffe3ae); W.sunGlow.material.opacity = 0.55;
    W.hemi.color.set(0xbfe3ff); W.hemi.intensity = 0.85;
  }
}

// --- Hotspot definitions (3D anchors + where Sinta stands) ---

export const HOTSPOTS = {
  workshop: [
    { id: 'kite', verb: 'Look', label: "Grandfather's Kite", useVerb: 'Use', anchor: [-6.6, 4.8, -1.9], stand: [-3.6, 0.9], hit: [-3.9, 1.9, -1.7, 1.5] },
    { id: 'nenek', verb: 'Talk', label: 'Grandmother Wulan', anchor: [6.6, 2.45, -1.1], stand: [4.0, -0.2], hit: [5.2, 1.0, -1.1, 0.95] },
    { id: 'marbles', verb: 'Take', label: 'Blue Marbles', anchor: [-9.3, 1.5, 0.8], stand: [-8.1, 1.5], hit: [-9.3, 0.7, 0.8, 0.85] },
    { id: 'spool', verb: 'Use', label: 'Thread Spool', anchor: [-0.9, 2.4, -1.3], stand: [0.3, 0.7], hit: [0.1, 1.3, -1.3, 0.7] },
    { id: 'photo', verb: 'Look', label: "Grandfather's Photo", anchor: [-8.6, 4.4, -6.8], stand: [-8.4, -4.6], hit: [-8.6, 3.1, -6.8, 1.1] },
    { id: 'chime', verb: 'Look', label: 'Wind Chime', anchor: [9.3, 5.1, -4.6], stand: [8.8, -2.6], hit: [9.3, 4.2, -4.6, 0.9] },
    { id: 'toFlags', verb: 'Go', label: 'Gate to Flag Terrace', anchor: [12.6, 3.9, -0.4], stand: [11.6, -0.2], hit: [12.6, 1.8, -0.4, 1.3] },
    { id: 'toMarket', verb: 'Go', label: 'Path to the Market', anchor: [-12.6, 3.9, 2.2], stand: [-11.6, 2.2], hit: [-12.6, 1.8, 2.2, 1.3] },
  ],
  market: [
    { id: 'merchant', verb: 'Talk', label: 'Pak Bimo, Merchant', anchor: [2.6, 3.1, -1.6], stand: [1.2, 0.4], hit: [2.6, 1.2, -1.6, 1.0] },
    { id: 'paperStall', verb: 'Look', label: 'Kite Paper Stall', anchor: [0.2, 3.6, -3.4], stand: [0.2, -0.9], hit: [0.2, 1.6, -3.4, 1.7] },
    { id: 'crateSmall', verb: 'Use', label: 'Small Crate', anchor: [6.2, 1.7, -1.2], stand: [5.2, 0.4], hit: [6.2, 0.6, -1.2, 0.75] },
    { id: 'crateMedium', verb: 'Use', label: 'Medium Crate', anchor: [7.6, 2.0, -1.2], stand: [6.4, 0.4], hit: [7.6, 0.75, -1.2, 0.85] },
    { id: 'crateLarge', verb: 'Use', label: 'Large Crate', anchor: [9.2, 2.4, -1.2], stand: [8.2, 0.4], hit: [9.2, 0.9, -1.2, 0.95] },
    { id: 'backCrates', verb: 'Look', label: 'Crates Behind Stall', anchor: [-3.8, 2.0, -4.6], stand: [-4.2, -2.6], hit: [-4.5, 0.9, -4.6, 1.3] },
    { id: 'glueCrate', verb: 'Take', label: 'Dusty Little Crate', anchor: [-3.1, 1.5, -4.3], stand: [-3.4, -2.7], hit: [-3.1, 0.55, -4.3, 0.7] },
    { id: 'ribbonStall', verb: 'Take', label: 'Festival Ribbons', anchor: [10.4, 2.6, 2.4], stand: [9.2, 3.2], hit: [10.4, 1.2, 2.4, 1.1] },
    { id: 'marketSign', verb: 'Look', label: 'Market Sign', anchor: [-1.2, 5.2, -6.2], stand: [-1.2, -4.4], hit: [-1.2, 4.6, -6.2, 1.4] },
    { id: 'toWorkshopM', verb: 'Go', label: 'Back to the Workshop', anchor: [-12.6, 3.9, 1.4], stand: [-11.6, 1.6], hit: [-12.6, 1.8, 1.4, 1.3] },
  ],
  flags: [
    { id: 'flags', verb: 'Look', label: 'Wind Flags', anchor: [-4.9, 4.9, -4.4], stand: [0.2, -2.2], hit: [0.2, 5.4, -4.3, 3.4] },
    { id: 'kiteStand', verb: 'Use', label: 'Kite on its Stand', anchor: [-7.6, 4.55, -1.2], stand: [-6.0, 0.4], hit: [-7.6, 2.0, -1.2, 1.5] },
    { id: 'nenekFlags', verb: 'Talk', label: 'Grandmother Wulan', anchor: [6.9, 3.1, -1.4], stand: [5.3, -0.3], hit: [6.6, 1.1, -1.4, 0.95] },
    { id: 'valley', verb: 'Look', label: 'Terraced Valley', anchor: [0.5, 1.6, -7.6], stand: [0.5, -5.2], hit: [0.5, 0.6, -7.6, 2.4] },
    { id: 'toWorkshop', verb: 'Go', label: 'Back to the Workshop', anchor: [-12.6, 3.9, 0.6], stand: [-11.6, 0.8], hit: [-12.6, 1.8, 0.6, 1.3] },
    { id: 'toSummit', verb: 'Go', label: 'Path to the Summit', anchor: [12.4, 3.9, -0.2], stand: [11.4, 0.2], hit: [12.4, 1.8, -0.2, 1.3] },
  ],
  summit: [
    { id: 'launchKite', verb: 'Use', label: "Grandfather's Kite", anchor: [-1.2, 4.6, -1.2], stand: [-0.2, 0.6], hit: [-1.6, 2.2, -1.2, 1.6] },
    { id: 'nenekSummit', verb: 'Talk', label: 'Grandmother Wulan', anchor: [6.0, 2.5, -2.0], stand: [4.8, -0.9], hit: [6.0, 1.1, -2.0, 0.95] },
    { id: 'sunset', verb: 'Look', label: 'The Sunset', anchor: [-8.5, 3.4, -6.5], stand: [-6.8, -3.4], hit: [-8.5, 2.0, -6.5, 2.2] },
    { id: 'toFlagsBack', verb: 'Go', label: 'Down to Flag Terrace', anchor: [-11.5, 3.6, 1.2], stand: [-10.6, 1.4], hit: [-11.5, 1.7, 1.2, 1.3] },
  ],
};

export function hotspotVisible(def) {
  if (def.id === 'marbles' && G.flags.tookMarbles) return false;
  if (def.id === 'launchKite' && G.flags.launched) return false;
  if (def.id === 'glueCrate' && (!G.flags.glueClue || G.flags.glueGiven)) return false;
  if (def.id === 'ribbonStall' && G.flags.tookRibbon) return false;
  return true;
}

function registerHotspots(group, sceneName) {
  const list = [];
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  for (const def of HOTSPOTS[sceneName]) {
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(def.hit[3], def.hit[3], Math.max(1.6, def.hit[3] * 2.2), 10), hitMat);
    hit.position.set(def.hit[0], def.hit[1], def.hit[2]);
    hit.userData.hotspot = def;
    group.add(hit);
    // a soft golden ring on the ground marks where interaction lives
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.68, 28),
      new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(def.stand[0], 0.03, def.stand[1]);
    group.add(ring);
    list.push({ def, hitMesh: hit, ring });
  }
  return list;
}

// --- Scene builders ---

function buildWorkshop() {
  const g = new THREE.Group();
  const anim = {};
  const woodTex = woodTexture(); woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.repeat.set(3, 2);
  const deck = box(27, 0.5, 16, new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.35, bumpMap: woodTex, bumpScale: 0.03 }), 0, -0.25, 0);
  g.add(deck);
  g.add(baseplateStuds(26.4, 15.4, 0xb5824a, 0.05));
  const skirt = cyl(19, 13, 3.4, mat(0x6f9e4a, 1, { flatShading: true }), 0, -2.2, 0, 9);
  skirt.castShadow = false;
  g.add(skirt);

  // house wall + gable roof + windows (wall kept low so sky and ridge show above it)
  const wallTex = plasterTexture(); wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.set(3, 1);
  g.add(box(27, 6.4, 0.6, new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.92, bumpMap: wallTex, bumpScale: 0.02 }), 0, 3.2, -7.4));
  const tileTex = roofTileTexture(); tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping; tileTex.repeat.set(9, 2);
  const roofM = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.8, bumpMap: tileTex, bumpScale: 0.06 });
  const roofFront = box(28.6, 0.22, 3.6, roofM, 0, 7.05, -6.05);
  roofFront.rotation.x = 0.42;
  g.add(roofFront);
  const roofBack = box(28.6, 0.22, 3.6, roofM, 0, 7.05, -8.75);
  roofBack.rotation.x = -0.42;
  g.add(roofBack);
  g.add(box(28.6, 0.3, 0.5, mat(0x7a4f2a, 0.85), 0, 7.78, -7.4));
  g.add(box(28.6, 0.32, 0.42, mat(0x7a4f2a, 0.85), 0, 6.28, -4.55));
  const winGlow = mat(0xffd98a, 0.35, { emissive: 0xffb84d, emissiveIntensity: 0.7 });
  for (const wx of [-11.5, 3.2, 8.6]) {
    g.add(box(2.0, 2.4, 0.14, mat(0x7a4f2a, 0.8), wx, 3.5, -7.05));
    g.add(box(1.7, 2.1, 0.08, winGlow, wx, 3.5, -6.98));
    g.add(box(0.09, 2.1, 0.1, mat(0x7a4f2a, 0.8), wx, 3.5, -6.95));
    g.add(box(1.7, 0.09, 0.1, mat(0x7a4f2a, 0.8), wx, 3.5, -6.95));
    const winGlowSprite = makeGlow(0xffc46b, 2.6, 0.32);
    winGlowSprite.position.set(wx, 3.5, -6.8);
    g.add(winGlowSprite);
    // flower box under each window
    g.add(box(1.9, 0.3, 0.4, mat(0x6e4a2f, 0.85), wx, 2.18, -6.9));
    for (let f = 0; f < 4; f += 1) {
      g.add(sph(0.11, mat([0xe85545, 0xf2a0b5, 0xffd98a, 0xe85545][f], 0.8), wx - 0.6 + f * 0.4, 2.42, -6.9, 8, 6));
      g.add(sph(0.13, mat(0x5da34a, 1, { flatShading: true }), wx - 0.4 + f * 0.4, 2.36, -6.86, 7, 5));
    }
  }
  // workshop door + hanging kite papers + sign, so the wall reads as a kite maker's home
  g.add(box(1.9, 3.4, 0.16, mat(0x6e4a2f, 0.8), 11.6, 1.7, -7.02));
  g.add(box(1.5, 3.0, 0.1, mat(0x1f7a8c, 0.8), 11.6, 1.6, -6.96));
  g.add(sph(0.09, mat(0xffd98a, 0.3, { metalness: 0.85 }), 11.05, 1.6, -6.88, 10, 8));
  const wallKiteCols = [0x7fc8bc, 0xf2a0b5, 0xffd98a];
  wallKiteCols.forEach((c, i) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.62); shape.lineTo(0.45, 0.1); shape.lineTo(0, -0.62); shape.lineTo(-0.45, 0.1); shape.closePath();
    const wk = mesh(new THREE.ShapeGeometry(shape), mat(c, 0.85, { side: THREE.DoubleSide }), -5.6 + i * 1.35, 4.5, -7.02);
    wk.rotation.z = (i - 1) * 0.14;
    g.add(wk);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.86), new THREE.MeshStandardMaterial({ map: signTexture(), roughness: 0.8 }));
  sign.position.set(-3.4, 5.55, -7.04);
  g.add(sign);

  // grandfather's photo in a wooden frame
  const photoG = new THREE.Group();
  photoG.position.set(-8.6, 2.9, -7.02);
  photoG.add(box(1.85, 2.3, 0.1, mat(0x6e4a2f, 0.75), 0, 0, 0));
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.0), new THREE.MeshStandardMaterial({ map: photoTexture(), roughness: 0.6 }));
  photo.position.z = 0.06;
  photoG.add(photo);
  g.add(photoG);

  // workbench + the great kite leaning on easels
  const benchM = mat(0x8a5f36, 0.85);
  const table = new THREE.Group();
  table.position.set(-3.4, 0, -1.4);
  table.add(brick(5.2, 0.16, 2.5, 0x9a6836, 0, 1.02, 0));
  for (const [lx, lz] of [[-2.4, -1.05], [2.4, -1.05], [-2.4, 1.05], [2.4, 1.05]]) {
    table.add(box(0.18, 1.0, 0.18, benchM, lx, 0.5, lz));
  }
  table.add(box(4.8, 0.12, 2.1, mat(0x7a4f2a, 0.9), 0, 0.3, 0));
  g.add(table);
  const kite = makeKite(1.05);
  kite.position.set(-4.1, 3.05, -1.9);
  kite.rotation.x = -0.18;
  g.add(kite);
  anim.kiteWorkshop = kite;
  const easelM = mat(0x6e4a2f, 0.85);
  for (const ex of [-5.0, -3.2]) {
    const leg = box(0.09, 2.6, 0.09, easelM, ex, 2.0, -2.35);
    leg.rotation.x = 0.3;
    g.add(leg);
  }
  g.add(box(2.2, 0.09, 0.12, easelM, -4.1, 1.22, -1.75));
  const spool = makeSpool(1.15);
  spool.position.set(0.1, 1.32, -1.3);
  g.add(spool);
  anim.spoolWorkshop = spool;
  // kite papers + bamboo poles + scissors-ish props on the bench
  const paperCols = [0xf6f0ff, 0xffd98a, 0x7fc8bc, 0xf2a0b5];
  paperCols.forEach((c, i) => {
    const p = box(0.9, 0.02, 0.65, mat(c, 0.9), -1.6 + i * 0.06, 1.12 + i * 0.025, -0.85 + i * 0.03);
    p.rotation.y = i * 0.22;
    g.add(p);
  });
  for (let i = 0; i < 3; i += 1) {
    const pole = cyl(0.03, 0.03, 3.4, mat(0xc9a15a, 0.7), 2.6 + i * 0.16, 1.6, -6.6, 8);
    pole.rotation.z = 0.24;
    g.add(pole);
  }

  // bench with the blue marbles
  const bench = new THREE.Group();
  bench.position.set(-9.3, 0, 0.8);
  bench.add(box(2.3, 0.14, 0.95, benchM, 0, 0.52, 0));
  bench.add(box(0.16, 0.5, 0.8, benchM, -1.0, 0.26, 0));
  bench.add(box(0.16, 0.5, 0.8, benchM, 1.0, 0.26, 0));
  const bowlPts = [new THREE.Vector2(0.02, 0), new THREE.Vector2(0.34, 0.03), new THREE.Vector2(0.48, 0.12), new THREE.Vector2(0.5, 0.2), new THREE.Vector2(0.44, 0.22)];
  bench.add(mesh(new THREE.LatheGeometry(bowlPts, 20), mat(0x8a5f36, 0.7), 0, 0.59, 0));
  const marbleM = new THREE.MeshPhysicalMaterial({ color: 0x2e7fd9, roughness: 0.12, clearcoat: 0.7, clearcoatRoughness: 0.15 });
  const marblesG = new THREE.Group();
  [[-0.12, 0.78, 0.05], [0.1, 0.78, -0.08], [0, 0.78, 0.14], [0.05, 0.9, 0.02], [-0.06, 0.9, -0.1]].forEach(([x, y, z]) => {
    marblesG.add(sph(0.085, marbleM, x, y, z, 14, 10));
  });
  bench.add(marblesG);
  anim.marbles = marblesG;
  g.add(bench);

  // wind chime under the eaves beam
  const chime = makeChime();
  chime.position.set(9.3, 4.95, -4.6);
  g.add(chime);
  g.add(cyl(0.015, 0.015, 1.35, mat(0x5a4030, 0.9), 9.3, 5.62, -4.6, 6));
  anim.chime = chime;

  // gate to the flag terrace + bunting + plants + rug
  const gate = makeGate(2.6, 3.1, 0x1f7a8c);
  gate.position.set(12.6, 0, -0.4);
  gate.rotation.y = -Math.PI / 2;
  g.add(gate);
  // gate down the hill to Bukit Angin Market
  const marketGate = makeGate(2.6, 3.1, 0xb5793a);
  marketGate.position.set(-12.6, 0, 2.2);
  marketGate.rotation.y = Math.PI / 2;
  g.add(marketGate);
  g.add(makePath(-11.8, 2.2, -6.5, 1.2, 0xb5793a, 1.6));
  g.add(makeBunting(new THREE.Vector3(-11.5, 5.7, -6.9), new THREE.Vector3(11.5, 5.7, -6.9), 0.9));
  g.add(makeBunting(new THREE.Vector3(-11.5, 5.7, -6.9), new THREE.Vector3(-12.8, 4.2, 2.5), 0.7));
  const rug = mesh(new THREE.PlaneGeometry(5.2, 3.1), new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 0.95 }), 2.2, 0.02, 0.2);
  rug.rotation.x = -Math.PI / 2;
  rug.receiveShadow = true;
  g.add(rug);
  for (const [px, pz, s] of [[-11.8, -5.6, 1.2], [11.6, -5.4, 1.0], [-6.2, 4.6, 0.9], [7.8, 4.4, 1.1], [2.2, -6.2, 0.85]]) {
    const p = makePottedPlant(s);
    p.position.set(px, 0, pz);
    g.add(p);
  }
  const bucket = cyl(0.3, 0.24, 0.5, mat(0x3f6d8e, 0.45, { metalness: 0.65 }), -6.8, 0.25, -5.8, 14);
  g.add(bucket);
  // ground life: plate path gate→table, flower bushes along the wall, front fences
  g.add(makePath(11.8, -0.3, 2.2, 0.1, 0xd9b06a, 1.6));
  g.add(makePath(2.2, 0.1, -2.2, -0.6, 0xd9b06a, 1.6));
  for (const [bx, bz, s] of [[-12.2, -6.4, 1.15], [-5.8, -6.5, 0.95], [5.6, -6.5, 1.05], [12.1, -6.3, 1.0], [-12.4, 3.8, 1.0], [12.3, 4.2, 1.1]]) {
    const b = makeBush(s);
    b.position.set(bx, 0, bz);
    g.add(b);
  }
  const fenceL = makeFence(6.5, 0x9a6836);
  fenceL.position.set(-9.6, 0, 6.6);
  g.add(fenceL);
  const fenceR = makeFence(6.5, 0x9a6836);
  fenceR.position.set(9.6, 0, 6.6);
  g.add(fenceR);
  for (const [lx, lz] of [[-8.2, 5.6], [8.2, 5.6]]) {
    const lan = new THREE.Group();
    lan.position.set(lx, 0, lz);
    lan.add(brick(0.5, 0.85, 0.5, 0xa8a29a, 0, 0.42, 0));
    lan.add(box(0.38, 0.32, 0.38, mat(0xffd98a, 0.3, { emissive: 0xffb84d, emissiveIntensity: 0.9 }), 0, 1.02, 0));
    const lg = makeGlow(0xffc46b, 1.6, 0.45);
    lg.position.set(0, 1.02, 0);
    lan.add(lg);
    lan.add(brick(0.62, 0.16, 0.62, 0x6e675c, 0, 1.26, 0));
    g.add(lan);
  }

  // backdrop: hills, village houses, trees
  g.add(makeBackdrop(false));
  const house1 = makeHouse(3.2, 2.6, 2.8, 0xe8d3ae, 0xa8442e); house1.position.set(-19, -0.9, -16); g.add(house1);
  const house2 = makeHouse(2.6, 2.2, 2.4, 0xf0e2c4, 0x7a3b5e); house2.position.set(17, -1.1, -19); g.add(house2);
  const house3 = makeHouse(2.2, 1.9, 2.0, 0xe8d3ae, 0x3f6d8e); house3.position.set(-24, -1.5, -8); g.add(house3);
  for (const [tx, tz, s, hue] of [[-13.2, -7.8, 1.3, 0], [13.4, -8, 1.4, 1], [-17, 3, 1.3, 2], [18, 2, 1.4, 0], [-13, -12, 1.9, 1], [13.5, -13, 1.8, 2]]) {
    const t = makeTree(s, hue);
    t.position.set(tx, -0.6, tz);
    g.add(t);
  }

  const nenek = buildNenek(true);
  nenek.position.set(5.2, 0, -1.1);
  nenek.rotation.y = -0.55;
  g.add(nenek);
  W.nenek.workshop = nenek;

  const hotspots = registerHotspots(g, 'workshop');
  return { group: g, hotspots, anim };
}

function makeFlagPole(height, tex) {
  // brick column pole: stacked round bricks on a studded base, gold stud finial
  const g = new THREE.Group();
  const poleM = mat(0xb5824a, 0.3);
  const segs = Math.max(4, Math.round(height / 0.9));
  for (let i = 0; i < segs; i += 1) {
    g.add(cyl(0.11, 0.11, height / segs, poleM, 0, (i + 0.5) * (height / segs), 0, 14));
  }
  g.add(cyl(0.13, 0.13, 0.12, mat(0xffd98a, 0.3), 0, height + 0.06, 0, 14));
  g.add(brick(1.1, 0.3, 1.1, 0xa8a29a, 0, 0.15, 0));
  const clothGeo = new THREE.PlaneGeometry(2.4, 1.4, 18, 8);
  clothGeo.translate(1.2, 0, 0);
  const cloth = new THREE.Mesh(clothGeo, new THREE.MeshPhysicalMaterial({
    map: tex, roughness: 0.72, side: THREE.DoubleSide,
    sheen: 0.55, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xfff3d6),
    bumpMap: tex, bumpScale: 0.015,
  }));
  cloth.position.set(0.08, height - 0.85, 0);
  cloth.castShadow = true;
  cloth.userData.base = clothGeo.attributes.position.array.slice();
  g.add(cloth);
  g.userData = { cloth };
  return g;
}

function waveFlag(cloth, t, phase) {
  const pos = cloth.geometry.attributes.position;
  const base = cloth.userData.base;
  const wind = 2; // SEDANG: a clear mid-strength billow, flags flying at a moderate angle
  for (let i = 0; i < pos.count; i += 1) {
    const x = base[i * 3];
    const y = base[i * 3 + 1];
    const k = x / 2.4;
    pos.array[i * 3 + 2] = Math.sin(x * 2.6 - t * 7 + phase + y * 1.3) * 0.16 * k * (0.5 + wind * 0.3)
      + Math.sin(x * 5.2 - t * 11 + phase) * 0.05 * k;
    pos.array[i * 3 + 1] = y - (3 - wind) * 0.14 * k * k;
  }
  pos.needsUpdate = true;
  cloth.geometry.computeVertexNormals();
}

// One market stall: counter bricks, corner poles and a striped brick awning.
function makeStall(w, awnA, awnB) {
  const g = new THREE.Group();
  const woodM = mat(0x8a5f36, 0.3);
  g.add(brick(w, 0.16, 1.7, 0x9a6836, 0, 1.02, 0));
  g.add(brick(w - 0.3, 0.85, 1.4, 0x7a4f2a, 0, 0.45, -0.1));
  for (const [px, pz] of [[-w / 2 + 0.15, 0.75], [w / 2 - 0.15, 0.75], [-w / 2 + 0.15, -0.85], [w / 2 - 0.15, -0.85]]) {
    g.add(cyl(0.07, 0.07, 3.1, woodM, px, 1.55, pz, 10));
  }
  const stripes = Math.max(4, Math.round(w / 0.62));
  for (let i = 0; i < stripes; i += 1) {
    const s = brick(w / stripes + 0.02, 0.09, 2.5, i % 2 ? awnA : awnB, -w / 2 + (i + 0.5) * (w / stripes), 3.12, -0.05, 0);
    s.rotation.x = 0.16;
    g.add(s);
  }
  return g;
}

// A wooden market crate with frame edges and a studded lid.
function makeCrate(size) {
  const g = new THREE.Group();
  const h = size * 0.82;
  g.add(brick(size, h, size, 0xa8743c, 0, h / 2, 0));
  const edgeM = mat(0x7a4f2a, 0.3);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(box(0.09, h, 0.09, edgeM, sx * (size / 2 - 0.045), h / 2, sz * (size / 2 - 0.045)));
    }
  }
  g.add(box(size + 0.04, 0.08, size + 0.04, edgeM, 0, h - 0.04, 0));
  g.userData.height = h;
  return g;
}

function buildMarket() {
  const g = new THREE.Group();
  const anim = { crates: [], ribbons: [] };
  const stoneTex = stoneTexture(); stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping; stoneTex.repeat.set(3, 2);
  g.add(box(27, 0.5, 16, new THREE.MeshPhysicalMaterial({ map: stoneTex, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.35, bumpMap: stoneTex, bumpScale: 0.03 }), 0, -0.25, 0));
  g.add(baseplateStuds(26.4, 15.4, 0xc9a15a, 0.05));
  const skirt = cyl(19, 13, 3.4, mat(0x6f9e4a, 1, { flatShading: true }), 0, -2.2, 0, 9);
  skirt.castShadow = false;
  g.add(skirt);
  g.add(makePath(-11.8, 1.4, 0.2, -0.6, 0xb5793a, 1.7));
  g.add(makePath(0.2, -0.6, 7.6, -0.4, 0xb5793a, 1.5));

  // market sign arch across the back of the plaza
  const archM = mat(0x7a4f2a, 0.3);
  g.add(cyl(0.11, 0.11, 5.4, archM, -4.6, 2.7, -6.2, 12));
  g.add(cyl(0.11, 0.11, 5.4, archM, 2.2, 2.7, -6.2, 12));
  g.add(brick(7.6, 0.24, 0.3, 0x8a5f36, -1.2, 5.45, -6.2));
  const mSign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.05), new THREE.MeshStandardMaterial({ map: marketSignTexture(), roughness: 0.8 }));
  mSign.position.set(-1.2, 4.6, -6.05);
  g.add(mSign);
  g.add(makeBunting(new THREE.Vector3(-4.6, 5.2, -6.1), new THREE.Vector3(2.2, 5.2, -6.1), 0.55));

  // Pak Bimo's kite-paper stall, centre of the plaza
  const stall = makeStall(4.6, 0x1f7a8c, 0xf3e2b3);
  stall.position.set(0.2, 0, -3.4);
  g.add(stall);
  const paperCols = [0xc0392b, 0xe6a817, 0x3a7bd5, 0x7fc8bc, 0xf2a0b5];
  paperCols.forEach((c, i) => {
    const p = brick(0.85, 0.05, 0.62, c, -1.5 + i * 0.72, 1.16 + (i % 2) * 0.05, -3.05, 0);
    p.rotation.y = (i - 2) * 0.13;
    g.add(p);
  });
  for (let i = 0; i < 3; i += 1) {
    const jar = cyl(0.13, 0.13, 0.3, mat([0xffd98a, 0xe85545, 0x7fc8bc][i], 0.25, { metalness: 0.2 }), 1.35 + i * 0.34, 1.26, -3.7, 12);
    g.add(jar);
  }
  const stallKite = makeKite(0.55);
  stallKite.position.set(-2.9, 2.1, -4.3);
  stallKite.rotation.set(-0.1, 0.4, 0.12);
  g.add(stallKite);
  anim.stallKite = stallKite;

  const merchant = buildMerchant();
  merchant.position.set(2.6, 0, -1.6);
  merchant.rotation.y = -0.3;
  g.add(merchant);
  W.merchant = merchant;

  // crates beside the stall + the stacking pad behind them
  const pad = brick(2.2, 0.14, 2.2, 0xa8a29a, 7.8, 0.07, -3.6);
  g.add(pad);
  const crateDefs = [
    { size: 0.85, home: [6.2, -1.2] },
    { size: 1.1, home: [7.6, -1.2] },
    { size: 1.35, home: [9.2, -1.2] },
  ];
  crateDefs.forEach((cd, i) => {
    const c = makeCrate(cd.size);
    c.position.set(cd.home[0], 0, cd.home[1]);
    g.add(c);
    anim.crates.push({ g: c, home: cd.home, height: c.userData.height, stackIndex: i });
  });

  // back crates with a rope coil; the dusty little crate hides the glue
  const back1 = makeCrate(1.05); back1.position.set(-5.2, 0, -4.8); g.add(back1);
  const back2 = makeCrate(0.9); back2.position.set(-4.3, 0, -5.1); back2.rotation.y = 0.3; g.add(back2);
  const back3 = makeCrate(0.8); back3.position.set(-4.8, 0.88, -4.9); back3.rotation.y = -0.2; g.add(back3);
  const rope = mesh(new THREE.TorusGeometry(0.34, 0.09, 10, 22), mat(0xc9a15a, 0.5), -3.7, 0.32, -4.5);
  rope.rotation.x = Math.PI / 2 - 0.25;
  g.add(rope);
  const glueCrate = makeCrate(0.62);
  glueCrate.position.set(-3.1, 0, -4.3);
  g.add(glueCrate);
  anim.glueCrate = glueCrate;
  const glueJar = cyl(0.11, 0.11, 0.24, mat(0xffd98a, 0.25, { emissive: 0xffb84d, emissiveIntensity: 0.35 }), -3.1, 0.62, -4.3, 12);
  g.add(glueJar);
  anim.glueJar = glueJar;

  // festival ribbon stall, front right
  const rStall = makeStall(2.6, 0xe85545, 0xf3e2b3);
  rStall.position.set(10.4, 0, 2.4);
  rStall.rotation.y = -0.5;
  g.add(rStall);
  const ribbonCols = [0xe85545, 0xffd98a, 0x7fc8bc, 0xf2a0b5, 0x3a7bd5];
  ribbonCols.forEach((c, i) => {
    const r = makeRibbon(0.17, 0.95, c, 8);
    r.position.set(9.55 + i * 0.42, 2.75, 2.95 - i * 0.12);
    g.add(r);
    anim.ribbons.push(r);
  });
  anim.ribbonStall = rStall;

  // a fruit stall for village life, back left
  const fStall = makeStall(3.2, 0xe6a817, 0xf3e2b3);
  fStall.position.set(-9.2, 0, -3.6);
  fStall.rotation.y = 0.35;
  g.add(fStall);
  for (let i = 0; i < 7; i += 1) {
    g.add(sph(0.16, mat(i % 2 ? 0xe8875a : 0xe85545, 0.3), -10.1 + (i % 4) * 0.42, 1.24 + Math.floor(i / 4) * 0.2, -3.2 + (i % 2) * 0.15, 12, 9));
  }
  for (let i = 0; i < 5; i += 1) {
    g.add(sph(0.15, mat(0x58b03c, 0.3), -8.6 + (i % 3) * 0.4, 1.24 + Math.floor(i / 3) * 0.2, -3.0, 12, 9));
  }

  // gate back to the workshop, bunting, lanterns, plants
  const gate = makeGate(2.6, 3.1, 0xb5793a);
  gate.position.set(-12.6, 0, 1.4);
  gate.rotation.y = Math.PI / 2;
  g.add(gate);
  g.add(makeBunting(new THREE.Vector3(-4.6, 5.2, -6.1), new THREE.Vector3(-9.2, 3.4, -3.4), 0.7));
  g.add(makeBunting(new THREE.Vector3(2.2, 5.2, -6.1), new THREE.Vector3(7.8, 3.2, -3.4), 0.7));
  for (const [lx, lz] of [[-6.4, 2.8], [5.2, 3.4], [-1.8, -5.6]]) {
    const lan = new THREE.Group();
    lan.position.set(lx, 0, lz);
    lan.add(brick(0.5, 0.85, 0.5, 0xa8a29a, 0, 0.42, 0));
    lan.add(box(0.38, 0.32, 0.38, mat(0xffd98a, 0.3, { emissive: 0xffb84d, emissiveIntensity: 0.9 }), 0, 1.02, 0));
    const lg = makeGlow(0xffc46b, 1.6, 0.45);
    lg.position.set(0, 1.02, 0);
    lan.add(lg);
    lan.add(brick(0.62, 0.16, 0.62, 0x6e675c, 0, 1.26, 0));
    g.add(lan);
  }
  for (const [px, pz, s] of [[-11.6, -5.8, 1.1], [11.8, -5.6, 1.0], [-7.4, 4.8, 0.9], [3.4, 5.2, 1.05]]) {
    const p = makePottedPlant(s);
    p.position.set(px, 0, pz);
    g.add(p);
  }
  for (const [bx, bz, s] of [[-12.2, 4.4, 1.0], [12.3, 5.0, 1.05], [6.8, -6.4, 0.95]]) {
    const b = makeBush(s);
    b.position.set(bx, 0, bz);
    g.add(b);
  }
  const fence = makeFence(7, 0x9a6836);
  fence.position.set(6.5, 0, 6.8);
  g.add(fence);

  g.add(makeBackdrop(false));
  const house1 = makeHouse(3.0, 2.5, 2.6, 0xe8d3ae, 0xa8442e); house1.position.set(-18, -0.9, -15); g.add(house1);
  const house2 = makeHouse(2.6, 2.2, 2.4, 0xf0e2c4, 0x3f6d8e); house2.position.set(18, -1.1, -17); g.add(house2);
  for (const [tx, tz, s, hue] of [[-13.4, -7.6, 1.35, 0], [13.6, -8, 1.4, 1], [-16, 2, 1.3, 2], [17, 1, 1.35, 0], [0.5, -13, 1.8, 1]]) {
    const t = makeTree(s, hue);
    t.position.set(tx, -0.6, tz);
    g.add(t);
  }

  const hotspots = registerHotspots(g, 'market');
  return { group: g, hotspots, anim };
}

function buildFlags() {
  const g = new THREE.Group();
  const anim = { flagCloths: [] };
  const stoneTex = stoneTexture(); stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping; stoneTex.repeat.set(3, 2);
  g.add(box(27, 0.5, 16, new THREE.MeshPhysicalMaterial({ map: stoneTex, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.35, bumpMap: stoneTex, bumpScale: 0.03 }), 0, -0.25, 0));
  g.add(baseplateStuds(26.4, 15.4, 0xa8a29a, 0.05));
  const skirt = cyl(19, 12, 3.6, mat(0x7d7466, 1, { flatShading: true }), 0, -2.3, 0, 9);
  skirt.castShadow = false;
  g.add(skirt);
  // low stone border at the valley edge
  for (let i = 0; i < 9; i += 1) {
    g.add(box(2.6, 0.55, 0.5, mat(0x968d7d, 0.95), -11.5 + i * 2.9, 0.27, -7.4));
  }

  const flagTexes = [flagTexture('#d63c2f', '#f6f0ff'), flagTexture('#1f7a8c', '#ffd98a'), flagTexture('#7a3b5e', '#f3e2b3')];
  [-3.2, 0.2, 3.6].forEach((fx, i) => {
    const pole = makeFlagPole(7.2 - (i === 1 ? 0 : 0.5), flagTexes[i]);
    pole.position.set(fx, 0, -4.3 - (i === 1 ? 0.7 : 0));
    g.add(pole);
    anim.flagCloths.push({ cloth: pole.userData.cloth, phase: i * 1.7 });
  });

  // kite stand with the great kite upright
  const stand = new THREE.Group();
  stand.position.set(-7.6, 0, -1.2);
  const woodM = mat(0x7a4f2a, 0.85);
  for (const sx of [-0.85, 0.85]) {
    const legA = box(0.1, 3.0, 0.1, woodM, sx, 1.5, 0.25); legA.rotation.x = 0.28;
    const legB = box(0.1, 3.0, 0.1, woodM, sx, 1.5, -0.25); legB.rotation.x = -0.28;
    stand.add(legA, legB);
  }
  stand.add(box(2.1, 0.12, 0.12, woodM, 0, 0.55, 0));
  stand.add(box(2.1, 0.12, 0.12, woodM, 0, 2.75, 0));
  g.add(stand);
  const kite = makeKite(0.95);
  kite.position.set(-7.6, 2.55, -1.05);
  kite.rotation.x = -0.1;
  g.add(kite);
  anim.kiteFlags = kite;

  const nenek = buildNenek(false);
  nenek.position.set(6.6, 0, -1.4);
  nenek.rotation.y = -0.45;
  g.add(nenek);
  W.nenek.flags = nenek;

  const gateL = makeGate(2.6, 3.1, 0xd63c2f);
  gateL.position.set(-12.6, 0, 0.6);
  gateL.rotation.y = Math.PI / 2;
  g.add(gateL);
  // stone steps up to the summit path
  const steps = new THREE.Group();
  steps.position.set(12.4, 0, -0.2);
  for (let i = 0; i < 3; i += 1) {
    steps.add(box(1.6, 0.35, 2.6, mat(0x968d7d, 0.95), i * 0.55, 0.18 + i * 0.35, 0));
  }
  const post1 = box(0.24, 3.1, 0.24, woodM, 0.9, 1.55, -1.5);
  const post2 = box(0.24, 3.1, 0.24, woodM, 0.9, 1.55, 1.5);
  steps.add(post1, post2, box(0.3, 0.26, 3.6, woodM, 0.9, 3.2, 0));
  g.add(steps);
  g.add(makeBunting(new THREE.Vector3(-12.4, 4.4, 0.6), new THREE.Vector3(-4, 5.6, -4.2), 0.7));
  g.add(makeBunting(new THREE.Vector3(12.2, 4.6, -0.2), new THREE.Vector3(4.2, 5.8, -4.4), 0.7));
  // ground life: plate path across the terrace, bushes, extra lanterns
  g.add(makePath(-11.4, 0.7, 11.2, 0.1, 0xd9c9a3, 1.7));
  g.add(makePath(0.2, 0.2, 0.2, -3.4, 0xd9c9a3, 1.7));
  for (const [bx, bz, s] of [[-12.1, -6.2, 1.05], [12.0, -6.4, 1.1], [-9.8, 5.9, 0.95], [9.9, 6.0, 1.0], [5.4, 5.4, 0.85]]) {
    const b = makeBush(s);
    b.position.set(bx, 0, bz);
    g.add(b);
  }
  for (const [lx, lz] of [[-3.4, 5.2], [3.6, 5.2]]) {
    const lan = new THREE.Group();
    lan.position.set(lx, 0, lz);
    lan.add(brick(0.5, 0.85, 0.5, 0xa8a29a, 0, 0.42, 0));
    lan.add(box(0.38, 0.32, 0.38, mat(0xffd98a, 0.3, { emissive: 0xffb84d, emissiveIntensity: 0.9 }), 0, 1.02, 0));
    const lg = makeGlow(0xffc46b, 1.6, 0.45);
    lg.position.set(0, 1.02, 0);
    lan.add(lg);
    lan.add(brick(0.62, 0.16, 0.62, 0x6e675c, 0, 1.26, 0));
    g.add(lan);
  }
  for (const [px, pz, s] of [[-11.6, -5.8, 1.1], [11.4, -5.6, 1.0], [9.6, 4.2, 0.9], [-10.8, 4.4, 1.0]]) {
    const p = makePottedPlant(s);
    p.position.set(px, 0, pz);
    g.add(p);
  }
  // stone lanterns
  for (const [lx, lz] of [[-6.4, 3.2], [6.4, 3.2]]) {
    const lan = new THREE.Group();
    lan.position.set(lx, 0, lz);
    lan.add(cyl(0.16, 0.2, 0.9, mat(0x8d8578, 0.95), 0, 0.45, 0, 8));
    lan.add(box(0.42, 0.34, 0.42, mat(0xffd98a, 0.4, { emissive: 0xffb84d, emissiveIntensity: 0.85 }), 0, 1.05, 0));
    const lanGlow = makeGlow(0xffc46b, 1.5, 0.45);
    lanGlow.position.set(0, 1.05, 0);
    lan.add(lanGlow);
    lan.add(mesh(new THREE.ConeGeometry(0.42, 0.3, 4), mat(0x6e675c, 0.95, { flatShading: true }), 0, 1.38, 0));
    g.add(lan);
  }

  // the terraced valley below: stepped fields, water mirrors, village houses
  g.add(makeBackdrop(false));
  for (let i = 0; i < 4; i += 1) {
    const hx = -16 + i * 9 + (i % 2) * 2;
    const house = makeHouse(2.4, 1.9, 2.1, 0xf0e2c4, [0xa8442e, 0x7a3b5e, 0x3f6d8e][i % 3]);
    house.position.set(hx, -1.55 - i * 0.28, -20.5 - i * 1.2);
    house.scale.setScalar(1.0);
    g.add(house);
  }
  for (const [tx, tz, s, hue] of [[-10.5, -7, 1.3, 1], [10.2, -7.5, 1.3, 0], [-18, 3, 1.4, 2], [17.5, 3, 1.5, 1]]) {
    const t = makeTree(s, hue);
    t.position.set(tx, -0.8, tz);
    g.add(t);
  }

  const hotspots = registerHotspots(g, 'flags');
  return { group: g, hotspots, anim };
}

function buildSummit() {
  const g = new THREE.Group();
  const anim = { birds: [] };
  const grassTex = grassTexture(); grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(4, 4);
  const hill = cyl(14.5, 10, 3.2, new THREE.MeshPhysicalMaterial({ map: grassTex, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.35, bumpMap: grassTex, bumpScale: 0.02 }), 0, -1.6, 0, 36);
  g.add(hill);
  g.add(baseplateStuds(22, 14, 0x58a83c, 0.05));
  // stone launch circle
  const circle = mesh(new THREE.RingGeometry(2.6, 3.1, 36), mat(0xd9c9a3, 0.9), -1.6, 0.02, -1.2);
  circle.rotation.x = -Math.PI / 2;
  circle.receiveShadow = true;
  g.add(circle);
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    g.add(sph(0.17, mat(0x968d7d, 0.95, { flatShading: true }), -1.6 + Math.cos(a) * 2.85, 0.1, -1.2 + Math.sin(a) * 2.85, 7, 6));
  }
  // grass tufts + flowers
  for (let i = 0; i < 46; i += 1) {
    const a = decorRandom() * Math.PI * 2;
    const r = 3.6 + decorRandom() * 9.5;
    const tuft = mesh(new THREE.ConeGeometry(0.16, 0.42, 6), mat(0x5da34a, 1, { flatShading: true }), Math.cos(a) * r, 0.2, Math.sin(a) * r * 0.62 - 0.6);
    tuft.castShadow = false;
    g.add(tuft);
  }
  for (let i = 0; i < 16; i += 1) {
    const a = decorRandom() * Math.PI * 2;
    const r = 4 + decorRandom() * 8.5;
    g.add(sph(0.07, mat([0xffd98a, 0xf2a0b5, 0xf6f0ff][i % 3], 0.8), Math.cos(a) * r, 0.22, Math.sin(a) * r * 0.62 - 0.6, 8, 6));
  }

  // launch stand + kite
  const woodM = mat(0x7a4f2a, 0.85);
  const stand = new THREE.Group();
  stand.position.set(-1.6, 0, -1.2);
  for (const sx of [-0.9, 0.9]) {
    const legA = box(0.1, 3.3, 0.1, woodM, sx, 1.65, 0.3); legA.rotation.x = 0.3;
    const legB = box(0.1, 3.3, 0.1, woodM, sx, 1.65, -0.3); legB.rotation.x = -0.3;
    stand.add(legA, legB);
  }
  stand.add(box(2.2, 0.12, 0.12, woodM, 0, 1.1, 0));
  g.add(stand);
  anim.summitStand = stand;
  const kite = makeKite(1.05);
  kite.position.set(-1.6, 2.6, -1.05);
  kite.rotation.x = -0.12;
  g.add(kite);
  anim.kiteSummit = kite;
  anim.kiteHome = kite.position.clone();

  // string from kite to Sinta's spool (shown once launched)
  const stringGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const stringLine = new THREE.Line(stringGeo, new THREE.LineBasicMaterial({ color: 0xfff3d6 }));
  stringLine.visible = false;
  g.add(stringLine);
  anim.stringLine = stringLine;
  const handSpool = makeSpool(0.9);
  handSpool.visible = false;
  g.add(handSpool);
  anim.handSpool = handSpool;

  const nenek = buildNenek(false);
  nenek.position.set(6.0, 0, -2.0);
  nenek.rotation.y = -0.5;
  g.add(nenek);
  W.nenek.summit = nenek;

  // path down
  const steps = new THREE.Group();
  steps.position.set(-11.5, 0, 1.2);
  for (let i = 0; i < 3; i += 1) {
    steps.add(box(1.6, 0.35, 2.6, mat(0x968d7d, 0.95), -i * 0.55, 0.18 + i * 0.35, 0));
  }
  steps.add(box(0.24, 3.0, 0.24, woodM, -0.9, 1.5, -1.5), box(0.24, 3.0, 0.24, woodM, -0.9, 1.5, 1.5), box(0.3, 0.26, 3.6, woodM, -0.9, 3.1, 0));
  g.add(steps);
  g.add(makeBunting(new THREE.Vector3(-11.3, 4.2, 1.2), new THREE.Vector3(-3.5, 5.4, -3.4), 0.8));
  g.add(makeBunting(new THREE.Vector3(4.6, 5.2, -3.6), new THREE.Vector3(11.5, 4.0, 1.8), 0.8));
  for (const [px, pz, s] of [[7.6, 2.8, 1.1], [-7.8, 3.4, 1.0], [9.8, -3.8, 0.9]]) {
    const p = makePottedPlant(s);
    p.position.set(px, 0, pz);
    g.add(p);
  }
  for (const [tx, tz, s, hue] of [[-11.2, -7, 1.5, 0], [11.2, -7.5, 1.7, 2],  [12.5, 6.5, 1.3, 1]]) {
    const t = makeTree(s, hue);
    t.position.set(tx, -0.4, tz);
    g.add(t);
  }
  // ground life: dirt plate path steps→launch circle, bushes, village light dots below
  g.add(makePath(-10.4, 1.3, -3.4, -0.6, 0xd9b06a, 1.6));
  g.add(makePath(3.4, 0.4, 8.6, 2.2, 0xd9b06a, 1.4));
  for (const [bx, bz, s] of [[-8.6, -4.4, 1.1], [8.8, -4.6, 1.15], [-6.4, 4.6, 0.95], [7.0, 4.8, 1.0], [11.6, 0.6, 0.9]]) {
    const b = makeBush(s);
    b.position.set(bx, 0, bz);
    g.add(b);
  }
  const fenceS = makeFence(7, 0x9a6836);
  fenceS.position.set(6.8, 0, -6.4);
  g.add(fenceS);
  // festival lanterns on poles
  for (const [lx, lz] of [[-5.4, 2.6], [5.6, 2.4], [-3.2, 4.8], [8.9, -1.4], [-9.2, -2.2]]) {
    const pole = cyl(0.05, 0.07, 3.2, woodM, lx, 1.6, lz, 8);
    g.add(pole);
    const lamp = sph(0.3, mat(0xffc46b, 0.5, { emissive: 0xff9d3c, emissiveIntensity: 1.15 }), lx, 3.35, lz, 14, 10);
    lamp.scale.y = 0.82;
    g.add(lamp);
    const lampGlow = makeGlow(0xffb36b, 2.0, 0.5);
    lampGlow.position.set(lx, 3.35, lz);
    g.add(lampGlow);
  }

  // birds that cross the sunset once the kite flies
  const birdM = mat(0x3a2c4a, 1, { flatShading: true });
  for (let i = 0; i < 5; i += 1) {
    const bird = new THREE.Group();
    const w1 = mesh(new THREE.ConeGeometry(0.13, 0.8, 4), birdM, -0.38, 0, 0);
    const w2 = mesh(new THREE.ConeGeometry(0.13, 0.8, 4), birdM, 0.38, 0, 0);
    w1.rotation.z = 1.25; w2.rotation.z = -1.25;
    bird.add(w1, w2);
    bird.userData = { w1, w2, phase: i * 1.3, radius: 6.5 + i * 0.8, height: 6.2 + i * 0.35 };
    bird.visible = false;
    g.add(bird);
    anim.birds.push(bird);
  }

  g.add(makeBackdrop(true));
  const hotspots = registerHotspots(g, 'summit');
  return { group: g, hotspots, anim };
}

// Scenes build lazily on first visit so the game boots fast on modest hardware.
const SCENE_BUILDERS = { workshop: buildWorkshop, market: buildMarket, flags: buildFlags, summit: buildSummit };

export function ensureScene(name) {
  if (!W.scenes[name]) {
    W.scenes[name] = SCENE_BUILDERS[name]();
    W.scenes[name].group.visible = false;
    applyEnvIntensity(W.scenes[name].group);
    W.sceneRoot.add(W.scenes[name].group);
  }
  return W.scenes[name];
}

export function buildAllScenes(scene) {
  W.sceneRoot = scene;
  ensureScene(G.scene);
  W.scenes[G.scene].group.visible = true;
  W.sinta = buildSinta();
  applyEnvIntensity(W.sinta);
  scene.add(W.sinta);
}

export function showScene(name) {
  ensureScene(name);
  for (const n of Object.keys(W.scenes)) {
    W.scenes[n].group.visible = n === name;
  }
  applySceneMood(name);
}

// Per-frame world animation: flags billow, tails dance, the kite wobbles or soars.
export function animateWorld(t, dt) {
  for (const c of W.clouds) {
    c.position.x += c.userData.speed * dt;
    if (c.position.x > 85) c.position.x = -85;
  }
  const gust = windGustNow();

  const wa = W.scenes.workshop && W.scenes.workshop.anim;
  if (wa && wa.chime) {
    wa.chime.rotation.z = Math.sin(t * 1.4) * 0.06 * (0.5 + gust);
    wa.chime.rotation.x = Math.sin(t * 1.1 + 1) * 0.04;
    wa.chime.userData.sail.rotation.y = Math.sin(t * 2.2) * 0.5;
  }
  if (wa && wa.spoolWorkshop) wa.spoolWorkshop.rotation.y = G.flags.helpingWind && !G.flags.helpedWind ? t * 2.4 : t * 0.15;
  if (wa && wa.marbles) wa.marbles.visible = !G.flags.tookMarbles;
  if (wa) poseKite(wa.kiteWorkshop, t, false);

  const fa = W.scenes.flags && W.scenes.flags.anim;
  if (fa) {
    for (const f of fa.flagCloths) waveFlag(f.cloth, t, f.phase);
    fa.kiteFlags.visible = !!G.flags.tailGiven;
    poseKite(fa.kiteFlags, t, true);
  }

  const ma = W.scenes.market && W.scenes.market.anim;
  if (ma) {
    // crates glide onto the stacking pad in the order Sinta lifted them
    const k = dt === 0 ? 1 : Math.min(1, dt * 3.2);
    let stackY = 0.14;
    ma.crates.forEach((c, i) => {
      const stacked = (G.crateStep || 0) > i;
      const tx = stacked ? 7.8 : c.home[0];
      const tz = stacked ? -3.6 : c.home[1];
      const ty = stacked ? stackY : 0;
      if (stacked) stackY += c.height;
      c.g.position.x += (tx - c.g.position.x) * k;
      c.g.position.y += (ty - c.g.position.y) * k;
      c.g.position.z += (tz - c.g.position.z) * k;
    });
    if (ma.glueJar) ma.glueJar.visible = !G.flags.glueGiven;
    ma.ribbons.forEach((r, i) => {
      r.visible = !G.flags.tookRibbon;
      if (r.visible) waveRibbon(r, t, 0.8 + gust * 0.4, i * 0.9);
    });
    if (ma.stallKite) poseKite(ma.stallKite, t, false);
  }

  const sa = W.scenes.summit && W.scenes.summit.anim;
  if (!sa) return;
  poseSummitKite(sa, t);
  for (const bird of sa.birds) {
    bird.visible = !!G.flags.launched;
    if (!bird.visible) continue;
    const u = bird.userData;
    const a = t * 0.16 + u.phase;
    bird.position.set(Math.cos(a) * u.radius, u.height + Math.sin(t * 0.9 + u.phase) * 0.5, -6 + Math.sin(a) * u.radius * 0.45);
    bird.rotation.y = -a;
    const flap = Math.sin(t * 9 + u.phase * 3) * 0.55;
    u.w1.rotation.z = 1.25 + flap;
    u.w2.rotation.z = -1.25 - flap;
  }
}

function poseKite(kite, t, withTail) {
  if (!kite) return;
  const u = kite.userData;
  const wob = G.tailWobbleT > 0 ? Math.sin(t * 17) * 0.22 * Math.min(1, G.tailWobbleT) : 0;
  kite.rotation.z = wob + Math.sin(t * 1.3) * 0.02;
  kite.rotation.y = Math.sin(t * 0.9) * 0.03; // gentle idle sway, never stiff
  const showTail = withTail ? G.tailLength : 0;
  u.tail.visible = showTail > 0;
  layoutTail(u, true);
  u.ribbons.forEach((r, i) => {
    r.visible = i < showTail * 4;
    if (r.visible) waveRibbon(r, t, 0.8 + windGustNow() * 0.5, i * 0.7);
  });
  u.tail.rotation.x = 0.1 + windGustNow() * 0.12;
}

// On a stand the tail drapes forward and rests; in flight it streams straight.
function layoutTail(u, draped) {
  u.ribbons.forEach((r, i) => {
    if (draped) {
      r.position.y = -0.35 * i + 0.038 * i * i;
      r.position.z = 0.05 * i * i;
      r.rotation.x = 0.12 + i * 0.16;
    } else {
      r.position.y = -0.35 * i;
      r.position.z = 0;
      r.rotation.x = 0.12;
    }
  });
}

function poseSummitKite(sa, t) {
  const kite = sa.kiteSummit;
  const u = kite.userData;
  if (!G.flags.launched) {
    kite.position.copy(sa.kiteHome);
    kite.rotation.set(-0.12, 0, Math.sin(t * 1.3) * 0.012);
    sa.stringLine.visible = false;
    sa.handSpool.visible = false;
    sa.summitStand.visible = true;
    u.tail.visible = G.tailLength > 0;
    layoutTail(u, true);
    u.tail.rotation.x = 0.08;
    u.ribbons.forEach((r, i) => {
      r.visible = i < G.tailLength * 4;
      if (r.visible) waveRibbon(r, t, 0.9, i * 0.7);
    });
    return;
  }
  const lt = G.launchT;
  const rise = Math.min(1, lt / 2.6);
  const ease = 1 - Math.pow(1 - rise, 3);
  kite.position.set(
    sa.kiteHome.x + ease * 7.4 + Math.sin(t * 0.9) * 0.5 * ease,
    sa.kiteHome.y + ease * 5.0 + Math.sin(t * 1.4) * 0.3 * ease,
    sa.kiteHome.z - ease * 5.2,
  );
  kite.rotation.set(-0.35 * ease, Math.sin(t * 0.7) * 0.18 * ease, Math.sin(t * 1.1) * 0.14 * ease);
  u.tail.visible = true;
  layoutTail(u, false);
  u.ribbons.forEach((r, i) => {
    r.visible = i < Math.max(G.tailLength, 2) * 4;
    if (r.visible) waveRibbon(r, t, 1.3, i * 0.7);
  });
  u.tail.rotation.x = 0.5;
  sa.summitStand.visible = false;
  // string from Sinta's hands to the kite's bridle
  const fx = Math.sin(G.sinta.angle);
  const fz = Math.cos(G.sinta.angle);
  const hand = new THREE.Vector3(G.sinta.x + fx * 0.5 - fz * 0.18, 1.18, G.sinta.z + fz * 0.5 + fx * 0.18);
  const pts = sa.stringLine.geometry.attributes.position;
  pts.setXYZ(0, hand.x, hand.y, hand.z);
  pts.setXYZ(1, kite.position.x, kite.position.y - 1.1, kite.position.z);
  pts.needsUpdate = true;
  sa.stringLine.visible = true;
  sa.handSpool.visible = true;
  sa.handSpool.position.copy(hand);
  sa.handSpool.rotation.z = 0.5;
}
