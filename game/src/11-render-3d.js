// 11-render-3d.js — the 3D HD stage of Bukit Angin: a small WebGL2 engine written for this game.
// Golden-hour directional light with soft shadows, textured wood/cloth/skin, hazed depth,
// drifting dust, a gently breathing camera and a depth-of-field post pass. The 2D overlay
// (08-render-painted.js) still owns every hotspot, label and line of dialogue; if WebGL is
// unavailable this module steps aside and the painted 2D scenes take over.

'use strict';

// ---------- tiny mat4 (column-major) ----------
function mIdentity() { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); }
function mMul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
function mPerspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  const o = new Float32Array(16);
  o[0] = f / aspect; o[5] = f;
  o[10] = (far + near) / (near - far); o[11] = -1;
  o[14] = (2 * far * near) / (near - far);
  return o;
}
function mOrtho(l, r, b, t, n, f) {
  const o = new Float32Array(16);
  o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n);
  o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1;
  return o;
}
function vNorm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
function vCross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function mLookAt(eye, center, up) {
  const z = vNorm([eye[0] - center[0], eye[1] - center[1], eye[2] - center[2]]);
  const x = vNorm(vCross(up, z));
  const y = vCross(z, x);
  const o = mIdentity();
  o[0] = x[0]; o[4] = x[1]; o[8] = x[2];
  o[1] = y[0]; o[5] = y[1]; o[9] = y[2];
  o[2] = z[0]; o[6] = z[1]; o[10] = z[2];
  o[12] = -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]);
  o[13] = -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]);
  o[14] = -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]);
  return o;
}
function mCompose(px, py, pz, rx, ry, rz, sx, sy, sz) {
  const cx = Math.cos(rx), sxn = Math.sin(rx), cy = Math.cos(ry), syn = Math.sin(ry), cz = Math.cos(rz), szn = Math.sin(rz);
  // M = T * Rz * Ry * Rx * S
  const o = new Float32Array(16);
  o[0] = cz * cy * sx; o[1] = szn * cy * sx; o[2] = -syn * sx;
  o[4] = (cz * syn * sxn - szn * cx) * sy; o[5] = (szn * syn * sxn + cz * cx) * sy; o[6] = cy * sxn * sy;
  o[8] = (cz * syn * cx + szn * sxn) * sz; o[9] = (szn * syn * cx - cz * sxn) * sz; o[10] = cy * cx * sz;
  o[12] = px; o[13] = py; o[14] = pz; o[15] = 1;
  return o;
}
function mInvert(m) {
  const a = m; const o = new Float32Array(16);
  const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4];
  const b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
  const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12];
  const b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!det) return mIdentity();
  det = 1 / det;
  o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * det;
  o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * det;
  o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * det;
  o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * det;
  o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * det;
  o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * det;
  o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * det;
  o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * det;
  o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * det;
  o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * det;
  o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * det;
  o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * det;
  o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * det;
  o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * det;
  o[14] = (a[13] * b01 - a[12] * b03 - a[15] * b00) * det;
  o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * det;
  return o;
}
function mApply(m, v) {
  const x = v[0], y = v[1], z = v[2];
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [
    (m[0] * x + m[4] * y + m[8] * z + m[12]) / w,
    (m[1] * x + m[5] * y + m[9] * z + m[13]) / w,
    (m[2] * x + m[6] * y + m[10] * z + m[14]) / w,
  ];
}

// ---------- GL state ----------
const R3 = {
  gl: null, ok: false, canvas: null,
  prog: {}, tex: {}, mesh: {}, sceneCache: {},
  fbo: null, colorTex: null, depthTex: null, shadowFbo: null, shadowTex: null,
  W: 1920, H: 1080, kiteTexKey: '', frame: 0,
};
const CAM = { fov: 0.628, pos: [0, 3.4, 24], look: [0, 0.66, 0], near: 0.5, far: 220 };

function camMatrices(parallax) {
  const mx = parallax ? (G.mouse.x - 640) / 640 : 0;
  const my = parallax ? (G.mouse.y - 360) / 360 : 0;
  const drift = Math.sin(G.animT * 0.11) * 0.12;
  const eye = [CAM.pos[0] + mx * 0.4 + drift, CAM.pos[1] - my * 0.22, CAM.pos[2]];
  const look = [CAM.look[0] + mx * 0.22 + drift * 0.6, CAM.look[1] - my * 0.1, CAM.look[2]];
  const view = mLookAt(eye, look, [0, 1, 0]);
  const proj = mPerspective(CAM.fov, VIEW_W / VIEW_H, CAM.near, CAM.far);
  return { eye, view, proj, vp: mMul(proj, view) };
}

// World position whose projection lands on screen pixel (px, py) at depth plane z.
function unprojectAt(px, py, z) {
  const { eye, vp } = camMatrices(false);
  const inv = mInvert(vp);
  const ndc = [(px / VIEW_W) * 2 - 1, 1 - (py / VIEW_H) * 2, 0];
  const p0 = mApply(inv, [ndc[0], ndc[1], -1]);
  const p1 = mApply(inv, [ndc[0], ndc[1], 1]);
  const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const t = (z - eye[2]) / d[2];
  return [eye[0] + d[0] * t, eye[1] + d[1] * t, z];
}
function pxPerWorld(z) {
  const a = unprojectAt(640, 360, z);
  const b = unprojectAt(740, 360, z);
  return 100 / Math.abs(b[0] - a[0]);
}
function sunDirForScene() {
  const s = G.scene === 'summit' ? [300, 270] : G.scene === 'flags' ? [1080, 200] : [1060, 210];
  const p = unprojectAt(s[0], s[1], -30);
  return vNorm([p[0], p[1] - 1.2, p[2]]);
}

// ---------- shaders ----------
function makeProgram(gl, vsSrc, fsSrc) {
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  };
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const uni = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i += 1) { const info = gl.getActiveUniform(p, i); uni[info.name] = gl.getUniformLocation(p, info.name); }
  return { p, uni };
}

const VS_MAIN = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec2 aUv;
layout(location=3) in vec3 aCol;
uniform mat4 uModel, uView, uProj, uShadowMat;
uniform float uTime, uWaveAmp, uWaveFreq, uWaveSpeed, uWaveMode;
out vec3 vWorld, vNorm, vCol;
out vec2 vUv;
out vec4 vShadow;
void main(){
  vec3 pos = aPos; vec3 nrm = aNorm;
  if (uWaveMode > 0.5 && uWaveMode < 1.5) { // cloth: ripple grows along uv.x
    float ph = aUv.x * uWaveFreq - uTime * uWaveSpeed;
    pos.z += sin(ph) * uWaveAmp * aUv.x;
    pos.y += cos(ph * 0.7) * uWaveAmp * 0.35 * aUv.x;
    nrm = normalize(vec3(-cos(ph) * uWaveAmp * uWaveFreq * aUv.x * 0.35, 0.0, 1.0));
  } else if (uWaveMode > 1.5) { // grass: sway grows with height (uv.y)
    pos.x += sin(uTime * 1.7 + aPos.x * 1.3 + aPos.z * 0.9) * uWaveAmp * aUv.y;
  }
  vec4 world = uModel * vec4(pos, 1.0);
  vWorld = world.xyz;
  vNorm = normalize(mat3(uModel) * nrm);
  vUv = aUv; vCol = aCol;
  vShadow = uShadowMat * world;
  gl_Position = uProj * uView * world;
}`;

const FS_MAIN = `#version 300 es
precision highp float;
in vec3 vWorld, vNorm, vCol;
in vec2 vUv;
in vec4 vShadow;
uniform sampler2D uTex, uShadowMap;
uniform vec3 uColor, uSunDir, uSunColor, uHemiSky, uHemiGround, uCamPos, uFogColor, uRimColor;
uniform float uUseTex, uSpec, uEmissive, uFogDensity, uAlpha, uShadowTexel, uTexAlpha;
out vec4 outColor;
float unpackDepth(vec4 p){ return dot(p, vec4(1.0, 1.0/255.0, 1.0/65025.0, 1.0/16581375.0)); }
float shadowFactor(){
  vec3 sc = vShadow.xyz / vShadow.w;
  sc = sc * 0.5 + 0.5;
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0) return 1.0;
  float sum = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    float d = unpackDepth(texture(uShadowMap, sc.xy + vec2(float(x), float(y)) * uShadowTexel));
    sum += (sc.z - 0.0016 <= d) ? 1.0 : 0.0;
  }
  return sum / 9.0;
}
void main(){
  vec4 texel = uUseTex > 0.5 ? texture(uTex, vUv) : vec4(1.0);
  vec3 base = uColor * vCol * texel.rgb;
  vec3 N = normalize(vNorm);
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(uCamPos - vWorld);
  float sh = shadowFactor();
  float wrap = clamp((dot(N, L) + 0.55) / 1.55, 0.0, 1.0);
  vec3 hemi = mix(uHemiGround, uHemiSky, N.y * 0.5 + 0.5);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 42.0) * uSpec * sh;
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 col = base * (hemi * 0.62 + uSunColor * wrap * (0.25 + 0.75 * sh));
  col += uSunColor * spec;
  col += uRimColor * rim * (0.35 + 0.65 * sh) * 0.55;
  col += base * uEmissive;
  float dist = length(uCamPos - vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor, clamp(fog, 0.0, 1.0));
  outColor = vec4(col, uAlpha * mix(1.0, texel.a, uTexAlpha));
}`;

const VS_DEPTH = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=2) in vec2 aUv;
uniform mat4 uModel, uShadowVP;
uniform float uTime, uWaveAmp, uWaveFreq, uWaveSpeed, uWaveMode;
void main(){
  vec3 pos = aPos;
  if (uWaveMode > 0.5 && uWaveMode < 1.5) {
    float ph = aUv.x * uWaveFreq - uTime * uWaveSpeed;
    pos.z += sin(ph) * uWaveAmp * aUv.x;
    pos.y += cos(ph * 0.7) * uWaveAmp * 0.35 * aUv.x;
  }
  gl_Position = uShadowVP * uModel * vec4(pos, 1.0);
}`;
const FS_DEPTH = `#version 300 es
precision highp float;
out vec4 outColor;
void main(){
  float d = gl_FragCoord.z;
  vec4 p = fract(d * vec4(1.0, 255.0, 65025.0, 16581375.0));
  p -= p.yzww * vec4(1.0/255.0, 1.0/255.0, 1.0/255.0, 0.0);
  outColor = p;
}`;

const VS_SKY = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uView, uProj;
out vec3 vDir;
void main(){
  vDir = aPos;
  vec4 p = uProj * uView * vec4(aPos, 1.0);
  gl_Position = p.xyww;
}`;
const FS_SKY = `#version 300 es
precision highp float;
in vec3 vDir;
uniform vec3 uSunDir;
out vec4 outColor;
void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.25, 1.0);
  vec3 col = mix(vec3(0.98, 0.62, 0.34), vec3(0.85, 0.47, 0.45), smoothstep(0.0, 0.18, h));
  col = mix(col, vec3(0.55, 0.42, 0.66), smoothstep(0.14, 0.42, h));
  col = mix(col, vec3(0.22, 0.28, 0.52), smoothstep(0.38, 0.85, h));
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  col += vec3(1.0, 0.78, 0.45) * pow(s, 24.0) * 0.55;
  col += vec3(1.0, 0.85, 0.55) * pow(s, 220.0) * 0.9;
  col += vec3(1.0, 0.96, 0.82) * smoothstep(0.9993, 0.9997, s) * 1.6;
  col += vec3(1.0, 0.72, 0.4) * pow(s, 4.0) * (1.0 - smoothstep(0.0, 0.35, h)) * 0.35;
  outColor = vec4(col, 1.0);
}`;

const VS_QUAD = `#version 300 es
layout(location=0) in vec2 aPos;
out vec2 vUv;
void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;
const FS_POST = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uColor, uDepth;
uniform float uTime, uNear, uFar, uFocus;
uniform vec2 uRes;
out vec4 outColor;
float linDepth(float d){ return (2.0 * uNear * uFar) / (uFar + uNear - (d * 2.0 - 1.0) * (uFar - uNear)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  float depth = linDepth(texture(uDepth, vUv).r);
  float coc = clamp(abs(depth - uFocus) / 26.0, 0.0, 1.0);
  vec2 px = vec2(1.0 / uRes.x, 1.0 / uRes.y) * (1.0 + coc * 5.0);
  vec3 col = texture(uColor, vUv).rgb * 0.28;
  vec2 taps[8];
  taps[0]=vec2(1.0,0.0); taps[1]=vec2(-1.0,0.0); taps[2]=vec2(0.0,1.0); taps[3]=vec2(0.0,-1.0);
  taps[4]=vec2(0.7,0.7); taps[5]=vec2(-0.7,0.7); taps[6]=vec2(0.7,-0.7); taps[7]=vec2(-0.7,-0.7);
  for (int i = 0; i < 8; i++) col += texture(uColor, vUv + taps[i] * px).rgb * 0.09;
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(luma), col, 1.12);
  col *= vec3(1.05, 1.0, 0.94);
  vec2 c = vUv - 0.5;
  col *= 1.0 - dot(c, c) * 0.42;
  col += (hash(vUv * uRes + fract(uTime) * 7.0) - 0.5) * 0.028;
  outColor = vec4(col, 1.0);
}`;

const VS_POINTS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in float aSeed;
uniform mat4 uView, uProj;
uniform float uTime;
out float vTw;
void main(){
  vec3 p = aPos;
  p.x += sin(uTime * 0.24 + aSeed * 17.0) * 0.35;
  p.y += cos(uTime * 0.19 + aSeed * 23.0) * 0.28;
  vec4 mv = uView * vec4(p, 1.0);
  gl_Position = uProj * mv;
  gl_PointSize = clamp(160.0 / -mv.z, 2.0, 9.0);
  vTw = 0.5 + 0.5 * sin(uTime * 0.8 + aSeed * 29.0);
}`;
const FS_POINTS = `#version 300 es
precision highp float;
in float vTw;
out vec4 outColor;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.05, length(c)) * (0.10 + 0.22 * vTw);
  outColor = vec4(vec3(1.0, 0.9, 0.68), a);
}`;

// ---------- geometry builders (pos / norm / uv / color, indexed) ----------
function geoNew() { return { pos: [], norm: [], uv: [], col: [], idx: [] }; }
function geoPush(g, p, n, uv, c) {
  g.pos.push(p[0], p[1], p[2]); g.norm.push(n[0], n[1], n[2]);
  g.uv.push(uv[0], uv[1]); g.col.push(c[0], c[1], c[2]);
  return g.pos.length / 3 - 1;
}
function geoQuad(g, a, b, c, d, col) { // a-b-c-d counter-clockwise seen from the normal side
  const n = vNorm(vCross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]));
  const i0 = geoPush(g, a, n, [0, 0], col), i1 = geoPush(g, b, n, [1, 0], col);
  const i2 = geoPush(g, c, n, [1, 1], col), i3 = geoPush(g, d, n, [0, 1], col);
  g.idx.push(i0, i1, i2, i0, i2, i3);
}
function geoBox(w, h, d, col) {
  const g = geoNew(); const x = w / 2, y = h / 2, z = d / 2; const c = col || [1, 1, 1];
  geoQuad(g, [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z], c);
  geoQuad(g, [x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z], c);
  geoQuad(g, [x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z], c);
  geoQuad(g, [-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z], c);
  geoQuad(g, [-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z], c);
  geoQuad(g, [-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], c);
  return g;
}
function geoPlane(w, h, segX, segY, col) {
  const g = geoNew(); const c = col || [1, 1, 1];
  for (let j = 0; j <= segY; j += 1) for (let i = 0; i <= segX; i += 1) {
    geoPush(g, [(i / segX - 0.5) * w, (j / segY - 0.5) * h, 0], [0, 0, 1], [i / segX, j / segY], c);
  }
  for (let j = 0; j < segY; j += 1) for (let i = 0; i < segX; i += 1) {
    const a = j * (segX + 1) + i, b = a + 1, d = a + segX + 1, e = d + 1;
    g.idx.push(a, b, e, a, e, d);
  }
  return g;
}
function geoSphere(r, segW, segH, col, faceWindow) {
  const g = geoNew(); const c = col || [1, 1, 1];
  for (let j = 0; j <= segH; j += 1) {
    const v = j / segH, theta = v * Math.PI;
    for (let i = 0; i <= segW; i += 1) {
      const u = i / segW, phi = (u - 0.5) * Math.PI * 2;
      const p = [r * Math.sin(theta) * Math.sin(phi), r * Math.cos(theta), r * Math.sin(theta) * Math.cos(phi)];
      geoPush(g, p, vNorm(p), [u, 1 - v], c);
    }
  }
  for (let j = 0; j < segH; j += 1) for (let i = 0; i < segW; i += 1) {
    const a = j * (segW + 1) + i, b = a + 1, d = a + segW + 1, e = d + 1;
    if (faceWindow) { // hair cap: skip faces in the front-lower face window
      const u = (i + 0.5) / segW, v = (j + 0.5) / segH;
      const phi = (u - 0.5) * Math.PI * 2, theta = v * Math.PI;
      const nz = Math.sin(theta) * Math.cos(phi), ny = Math.cos(theta);
      if (nz > 0.30 && ny < 0.28) continue;
    }
    g.idx.push(a, d, b, b, d, e);
  }
  return g;
}
function geoCylinder(rTop, rBot, h, seg, col, open) {
  const g = geoNew(); const c = col || [1, 1, 1];
  for (let i = 0; i <= seg; i += 1) {
    const u = i / seg, phi = u * Math.PI * 2;
    const s = Math.sin(phi), co = Math.cos(phi);
    geoPush(g, [rBot * s, -h / 2, rBot * co], vNorm([s, (rBot - rTop) / h, co]), [u, 0], c);
    geoPush(g, [rTop * s, h / 2, rTop * co], vNorm([s, (rBot - rTop) / h, co]), [u, 1], c);
  }
  for (let i = 0; i < seg; i += 1) {
    const a = i * 2, b = a + 1, d = a + 2, e = a + 3;
    g.idx.push(a, d, b, b, d, e);
  }
  if (!open) {
    const topC = geoPush(g, [0, h / 2, 0], [0, 1, 0], [0.5, 0.5], c);
    const botC = geoPush(g, [0, -h / 2, 0], [0, -1, 0], [0.5, 0.5], c);
    for (let i = 0; i < seg; i += 1) {
      g.idx.push(topC, i * 2 + 3, i * 2 + 1);
      g.idx.push(botC, i * 2, i * 2 + 2);
    }
  }
  return g;
}
function geoLathe(points, seg, col) { // points: [radius, y] bottom→top
  const g = geoNew(); const c = col || [1, 1, 1];
  for (let j = 0; j < points.length; j += 1) {
    const [r, y] = points[j];
    const [r2, y2] = points[Math.min(j + 1, points.length - 1)];
    const [r0, y0] = points[Math.max(j - 1, 0)];
    for (let i = 0; i <= seg; i += 1) {
      const u = i / seg, phi = u * Math.PI * 2;
      const s = Math.sin(phi), co = Math.cos(phi);
      geoPush(g, [r * s, y, r * co], vNorm([s * (y2 - y0), -(r2 - r0), co * (y2 - y0)]), [u, j / (points.length - 1)], c);
    }
  }
  for (let j = 0; j < points.length - 1; j += 1) for (let i = 0; i < seg; i += 1) {
    const a = j * (seg + 1) + i, b = a + 1, d = a + seg + 1, e = d + 1;
    g.idx.push(a, d, b, b, d, e);
  }
  return g;
}
function geoTorus(r, tube, segR, segT, col) {
  const g = geoNew(); const c = col || [1, 1, 1];
  for (let j = 0; j <= segT; j += 1) {
    const v = j / segT, tv = v * Math.PI * 2;
    for (let i = 0; i <= segR; i += 1) {
      const u = i / segR, tu = u * Math.PI * 2;
      const cx = Math.cos(tu) * r, cz = Math.sin(tu) * r;
      const p = [cx + Math.cos(tu) * tube * Math.cos(tv), tube * Math.sin(tv), cz + Math.sin(tu) * tube * Math.cos(tv)];
      geoPush(g, p, vNorm([p[0] - cx, p[1], p[2] - cz]), [u, v], c);
    }
  }
  for (let j = 0; j < segT; j += 1) for (let i = 0; i < segR; i += 1) {
    const a = j * (segR + 1) + i, b = a + 1, d = a + segR + 1, e = d + 1;
    g.idx.push(a, d, b, b, d, e);
  }
  return g;
}
// The grandfather kite cloth: a billowed diamond grid; UV spans the diamond for the fabric texture.
function geoKite(w, h) {
  const g = geoNew(); const segX = 14, segY = 18;
  for (let j = 0; j <= segY; j += 1) {
    const v = j / segY; // 0 bottom tip → 1 top tip
    const halfW = (w / 2) * Math.sin(Math.PI * Math.pow(v, 0.82)) * (v < 0.5 ? 0.86 + v * 0.28 : 1.0);
    const y = (v - 0.5) * h;
    for (let i = 0; i <= segX; i += 1) {
      const u = i / segX;
      const x = (u - 0.5) * 2 * halfW;
      const billow = Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * h * 0.045;
      const n = vNorm([-Math.cos(Math.PI * u) * 0.5, 0.12, 1]);
      geoPush(g, [x, y, billow], n, [u, v], [1, 1, 1]);
    }
  }
  for (let j = 0; j < segY; j += 1) for (let i = 0; i < segX; i += 1) {
    const a = j * (segX + 1) + i, b = a + 1, d = a + segX + 1, e = d + 1;
    g.idx.push(a, b, e, a, e, d);
  }
  return g;
}
// A ridge silhouette: a vertical curtain whose crest follows seeded sine bumps.
function geoRidge(width, baseH, amp, seed, col) {
  const g = geoNew(); const seg = 40; const rng = makeSeededRandom(seed);
  const bumps = [rng() * 6.28, rng() * 6.28, rng() * 6.28];
  const crest = (x) => baseH + Math.sin(x * 0.11 + bumps[0]) * amp + Math.sin(x * 0.23 + bumps[1]) * amp * 0.5 + Math.sin(x * 0.045 + bumps[2]) * amp * 0.7;
  for (let i = 0; i <= seg; i += 1) {
    const x = (i / seg - 0.5) * width;
    geoPush(g, [x, -4, 0], [0, 0.25, 1], [i / seg, 0], col);
    geoPush(g, [x, crest(x), 0], [0, 0.25, 1], [i / seg, 1], col);
  }
  for (let i = 0; i < seg; i += 1) {
    const a = i * 2, b = a + 1, d = a + 2, e = a + 3;
    g.idx.push(a, d, b, b, d, e);
  }
  return g;
}
function geoGrassField(x0, x1, z0, z1, count, seed, yAt) {
  const g = geoNew(); const rng = makeSeededRandom(seed);
  for (let i = 0; i < count; i += 1) {
    const x = x0 + rng() * (x1 - x0), z = z0 + rng() * (z1 - z0);
    const y = yAt(x, z);
    const h = 0.22 + rng() * 0.3, w = 0.05 + rng() * 0.04;
    const tone = 0.75 + rng() * 0.5;
    const c = [0.42 * tone, 0.62 * tone, 0.28 * tone];
    const lean = (rng() - 0.5) * 0.14;
    const a = geoPush(g, [x - w, y, z], [0, 0.4, 1], [0, 0], c);
    const b = geoPush(g, [x + w, y, z], [0, 0.4, 1], [1, 0], c);
    const t = geoPush(g, [x + lean, y + h, z], [0, 0.4, 1], [0.5, 1], [c[0] * 1.25, c[1] * 1.25, c[2] * 1.1]);
    g.idx.push(a, b, t);
    if (rng() > 0.9) { // a wildflower dot on a stem
      const fc = rng() > 0.5 ? [1, 0.85, 0.5] : [0.95, 0.65, 0.72];
      const f0 = geoPush(g, [x + lean - 0.05, y + h, z], [0, 0, 1], [0, 1], fc);
      const f1 = geoPush(g, [x + lean + 0.05, y + h, z], [0, 0, 1], [1, 1], fc);
      const f2 = geoPush(g, [x + lean, y + h + 0.09, z], [0, 0, 1], [0.5, 1], fc);
      g.idx.push(f0, f1, f2);
    }
  }
  return g;
}

function uploadMesh(gl, geo) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const mk = (data, loc, size) => {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  };
  mk(geo.pos, 0, 3); mk(geo.norm, 1, 3); mk(geo.uv, 2, 2); mk(geo.col, 3, 3);
  const ib = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.idx), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, count: geo.idx.length };
}

// ---------- canvas textures: every material is painted in code ----------
function makeTex(gl, w, h, painter, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  painter(c.getContext('2d'), w, h);
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
function texWood(ctx, w, h, seed, vertical, base, dark, light) {
  const grad = ctx.createLinearGradient(0, 0, vertical ? w : 0, vertical ? 0 : h);
  grad.addColorStop(0, light); grad.addColorStop(0.5, base); grad.addColorStop(1, dark);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  const rng = makeSeededRandom(seed);
  const planks = 6;
  for (let p = 0; p < planks; p += 1) {
    const t0 = (p / planks) * (vertical ? w : h), tw = (vertical ? w : h) / planks;
    ctx.fillStyle = 'rgba(60,36,16,' + (0.05 + rng() * 0.1) + ')';
    if (vertical) ctx.fillRect(t0, 0, tw, h); else ctx.fillRect(0, t0, w, tw);
    ctx.strokeStyle = 'rgba(46,26,10,0.65)'; ctx.lineWidth = 3;
    ctx.beginPath();
    if (vertical) { ctx.moveTo(t0, 0); ctx.lineTo(t0, h); } else { ctx.moveTo(0, t0); ctx.lineTo(w, t0); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,226,170,0.20)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (vertical) { ctx.moveTo(t0 + 2.4, 0); ctx.lineTo(t0 + 2.4, h); } else { ctx.moveTo(0, t0 + 2.4); ctx.lineTo(w, t0 + 2.4); }
    ctx.stroke();
    for (let i = 0; i < 9; i += 1) {
      const g0 = t0 + rng() * tw;
      ctx.strokeStyle = rng() > 0.4 ? 'rgba(52,30,14,' + (0.1 + rng() * 0.14) + ')' : 'rgba(255,222,170,' + (0.06 + rng() * 0.09) + ')';
      ctx.lineWidth = 1 + rng() * 1.8;
      ctx.beginPath();
      if (vertical) { ctx.moveTo(g0, 0); ctx.quadraticCurveTo(g0 + (rng() - 0.5) * 9, h / 2, g0 + (rng() - 0.5) * 6, h); }
      else { ctx.moveTo(0, g0); ctx.quadraticCurveTo(w / 2, g0 + (rng() - 0.5) * 8, w, g0 + (rng() - 0.5) * 5); }
      ctx.stroke();
    }
    if (rng() > 0.45) {
      const kx = vertical ? t0 + tw / 2 : rng() * w, ky = vertical ? rng() * h : t0 + tw / 2;
      ctx.strokeStyle = 'rgba(52,30,14,0.3)'; ctx.lineWidth = 1.6;
      for (let r = 3; r <= 8; r += 2.4) { ctx.beginPath(); ctx.ellipse(kx, ky, r * 1.4, r, 0.3, 0, Math.PI * 2); ctx.stroke(); }
    }
    ctx.fillStyle = 'rgba(36,22,12,0.8)';
    const nx = vertical ? t0 + 9 : 12, ny = vertical ? 12 : t0 + 9;
    ctx.beginPath(); ctx.arc(nx, ny, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(vertical ? t0 + 9 : w - 12, vertical ? h - 12 : t0 + 9, 2.6, 0, Math.PI * 2); ctx.fill();
  }
}
function texWeave(ctx, w, h, base, hi, lo, seed) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  const rng = makeSeededRandom(seed);
  ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 3) {
    ctx.strokeStyle = (y / 3) % 2 ? hi : lo;
    ctx.globalAlpha = 0.10 + rng() * 0.05;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  for (let x = 0; x < w; x += 3) {
    ctx.strokeStyle = (x / 3) % 2 ? lo : hi;
    ctx.globalAlpha = 0.07 + rng() * 0.04;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function texFace(ctx, w, h, opts) {
  // sphere UV: face centred at u=0.5 (front +Z), v measured from the top of the canvas
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, opts.skinHi); grad.addColorStop(0.6, opts.skin); grad.addColorStop(1, opts.skinLo);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  const cx = w * 0.5, cy = h * 0.46;
  const blush = ctx.createRadialGradient(cx - w * 0.09, cy + h * 0.07, 2, cx - w * 0.09, cy + h * 0.07, w * 0.055);
  blush.addColorStop(0, 'rgba(240,130,110,0.4)'); blush.addColorStop(1, 'rgba(240,130,110,0)');
  ctx.fillStyle = blush;
  ctx.beginPath(); ctx.arc(cx - w * 0.09, cy + h * 0.07, w * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + w * 0.09, cy + h * 0.07, w * 0.055, 0, Math.PI * 2); ctx.fill();
  for (const s of [-1, 1]) {
    const ex = cx + s * w * 0.062;
    ctx.fillStyle = '#fff6e8';
    ctx.beginPath(); ctx.ellipse(ex, cy, w * 0.02, h * 0.03, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2c33';
    ctx.beginPath(); ctx.arc(ex + s * 1, cy + 1, w * 0.012, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ex + s * 2.2, cy - 1.6, w * 0.005, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = opts.brow; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ex, cy - h * 0.045, w * 0.026, Math.PI * 1.12, Math.PI * 1.78); ctx.stroke();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(cx + s * w * 0.145, cy + h * 0.075, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(150,95,60,0.8)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(cx, cy + h * 0.03); ctx.quadraticCurveTo(cx + 3, cy + h * 0.06, cx, cy + h * 0.075); ctx.stroke();
  ctx.strokeStyle = '#b85a48'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(cx, cy + h * 0.085, w * 0.034, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
  if (opts.smileLines) {
    ctx.strokeStyle = 'rgba(170,115,82,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx - w * 0.055, cy + h * 0.085, w * 0.02, Math.PI * 0.1, Math.PI * 0.7); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + w * 0.055, cy + h * 0.085, w * 0.02, Math.PI * 0.3, Math.PI * 0.9); ctx.stroke();
  }
}
function texKiteFabric(ctx, w, h, state) {
  const grad = ctx.createLinearGradient(0, h, w, 0);
  grad.addColorStop(0, '#a52a1e'); grad.addColorStop(0.5, '#d63c2f'); grad.addColorStop(1, '#f0684f');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  texWeave(ctx, w, h, 'rgba(0,0,0,0)', '#ffffff', '#5e0f0a', 7101);
  // panel creases from the spar crossing (canvas y down = kite v up: crossing at v 0.52)
  const cx = w / 2, cy = h * 0.48;
  ctx.strokeStyle = 'rgba(96,14,10,0.3)'; ctx.lineWidth = 5;
  for (const [ex, ey] of [[cx, 6], [w - 8, cy], [cx, h - 6], [8, cy], [w * 0.8, h * 0.16], [w * 0.2, h * 0.84]]) {
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
  }
  // golden sun motif
  const sy = h * 0.42;
  const glow = ctx.createRadialGradient(cx, sy, 4, cx, sy, w * 0.3);
  glow.addColorStop(0, 'rgba(255,226,150,0.5)'); glow.addColorStop(1, 'rgba(255,226,150,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, sy, w * 0.3, 0, Math.PI * 2); ctx.fill();
  const sg = ctx.createRadialGradient(cx - 12, sy - 12, 4, cx, sy, w * 0.15);
  sg.addColorStop(0, '#fff3c4'); sg.addColorStop(0.7, '#ffd98a'); sg.addColorStop(1, '#e8a33d');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, sy, w * 0.145, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e8a33d'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * w * 0.175, sy + Math.sin(a) * w * 0.175);
    ctx.lineTo(cx + Math.cos(a) * w * 0.235, sy + Math.sin(a) * w * 0.235);
    ctx.stroke();
  }
  // border: gold rim + cream stitch (drawn as the diamond edge the UVs will trace)
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);
  ctx.strokeStyle = 'rgba(255,243,196,0.8)'; ctx.lineWidth = 4; ctx.setLineDash([12, 9]);
  ctx.strokeRect(24, 24, w - 48, h - 48);
  ctx.setLineDash([]);
  const tear = [[0.2, 0.55], [0.4, 0.44], [0.55, 0.52], [0.7, 0.4], [0.84, 0.48]];
  if (state.torn) {
    ctx.strokeStyle = 'rgba(40,20,20,0.55)'; ctx.lineWidth = 10;
    ctx.beginPath(); tear.forEach(([tx, ty], i) => (i ? ctx.lineTo(tx * w, ty * h + 3) : ctx.moveTo(tx * w, ty * h + 3))); ctx.stroke();
    ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 7;
    ctx.beginPath(); tear.forEach(([tx, ty], i) => (i ? ctx.lineTo(tx * w, ty * h) : ctx.moveTo(tx * w, ty * h))); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,224,0.85)'; ctx.lineWidth = 2.4;
    for (const [tx, ty] of tear) { ctx.beginPath(); ctx.moveTo(tx * w, ty * h); ctx.lineTo(tx * w + 5, ty * h + 10); ctx.stroke(); }
  } else if (state.mended) {
    ctx.strokeStyle = 'rgba(96,14,10,0.18)'; ctx.lineWidth = 6;
    ctx.beginPath(); tear.forEach(([tx, ty], i) => (i ? ctx.lineTo(tx * w, ty * h + 2) : ctx.moveTo(tx * w, ty * h + 2))); ctx.stroke();
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 4.4; ctx.setLineDash([11, 8]);
    ctx.beginPath(); tear.forEach(([tx, ty], i) => (i ? ctx.lineTo(tx * w, ty * h) : ctx.moveTo(tx * w, ty * h))); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (state.words) {
    ctx.font = 'bold 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(46,24,14,0.55)';
    ctx.fillText(state.words, cx + 2.4, h * 0.72 + 2.4);
    ctx.fillStyle = '#fff3c4';
    ctx.fillText(state.words, cx, h * 0.72);
    ctx.textAlign = 'left';
  }
}

// ---------- renderer setup ----------
function init3DRenderer(canvas) {
  if (!canvas) return false;
  let gl = null;
  try { gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, stencil: false }); } catch (e) { gl = null; }
  if (!gl) return false;
  R3.gl = gl; R3.canvas = canvas;
  canvas.width = R3.W; canvas.height = R3.H;
  try {
    R3.prog.main = makeProgram(gl, VS_MAIN, FS_MAIN);
    R3.prog.depth = makeProgram(gl, VS_DEPTH, FS_DEPTH);
    R3.prog.sky = makeProgram(gl, VS_SKY, FS_SKY);
    R3.prog.post = makeProgram(gl, VS_QUAD, FS_POST);
    R3.prog.points = makeProgram(gl, VS_POINTS, FS_POINTS);
  } catch (e) { return false; }
  // colour + depth framebuffer for the post pass
  R3.colorTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, R3.colorTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, R3.W, R3.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  R3.depthTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, R3.depthTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, R3.W, R3.H, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  R3.fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, R3.fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R3.colorTex, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R3.depthTex, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false;
  // shadow map: packed depth in colour, hardware depth for the test
  R3.shadowTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, R3.shadowTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1024, 1024, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const shadowDepth = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, shadowDepth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, 1024, 1024);
  R3.shadowFbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, R3.shadowFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R3.shadowTex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, shadowDepth);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  buildTextures(gl);
  buildMeshes(gl);
  // fullscreen quad for the post pass
  const quad = gl.createVertexArray();
  gl.bindVertexArray(quad);
  const qb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  R3.quadVao = quad;
  // dust motes: seeded points in the light around the stage
  const rng = makeSeededRandom(9917);
  const pts = []; const seeds = [];
  for (let i = 0; i < 130; i += 1) {
    pts.push(-11 + rng() * 22, 0.3 + rng() * 5.4, -4 + rng() * 7);
    seeds.push(rng());
  }
  const pvao = gl.createVertexArray();
  gl.bindVertexArray(pvao);
  const pb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  const sb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, sb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(seeds), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0);
  R3.pointsVao = pvao; R3.pointsCount = 130;
  R3.ok = true;
  return true;
}

function buildTextures(gl) {
  const T = R3.tex;
  T.floorWood = makeTex(gl, 512, 512, (c, w, h) => texWood(c, w, h, 4101, false, '#8a5a33', '#6e4527', '#a87242'), true);
  T.wallWood = makeTex(gl, 512, 512, (c, w, h) => texWood(c, w, h, 4102, true, '#8a5a3b', '#6e4527', '#a06a3f'), true);
  T.darkWood = makeTex(gl, 256, 256, (c, w, h) => texWood(c, w, h, 4103, false, '#6e4a2f', '#4e3018', '#7a5233'), true);
  T.weaveWhite = makeTex(gl, 256, 256, (c, w, h) => texWeave(c, w, h, '#f4f1ea', '#ffffff', '#c9c2b4', 4104), true);
  T.grass = makeTex(gl, 512, 512, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#8fb45c'); grad.addColorStop(1, '#5e7f3a');
    c.fillStyle = grad; c.fillRect(0, 0, w, h);
    const rng = makeSeededRandom(4105);
    c.lineCap = 'round';
    for (let i = 0; i < 2600; i += 1) {
      const x = rng() * w, y = rng() * h;
      c.strokeStyle = rng() > 0.5 ? 'rgba(52,84,32,' + (0.12 + rng() * 0.2) + ')' : 'rgba(190,220,140,' + (0.08 + rng() * 0.14) + ')';
      c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rng() - 0.5) * 5, y - 3 - rng() * 5); c.stroke();
    }
  }, true);
  T.terrace = makeTex(gl, 512, 256, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#a8c46a'); grad.addColorStop(0.6, '#7fa653'); grad.addColorStop(1, '#57763a');
    c.fillStyle = grad; c.fillRect(0, 0, w, h);
    const rng = makeSeededRandom(4106);
    c.strokeStyle = 'rgba(255,246,200,0.5)'; c.lineWidth = 2;
    for (let i = 0; i < 40; i += 1) {
      const x = rng() * w, y = rng() * h;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 12 + rng() * 22, y); c.stroke();
    }
    c.strokeStyle = 'rgba(46,66,30,0.35)';
    for (let i = 0; i < 26; i += 1) {
      const x = rng() * w, y = rng() * h;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 16 + rng() * 26, y + 2); c.stroke();
    }
  }, true);
  T.thread = makeTex(gl, 256, 256, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#d9bd85'); grad.addColorStop(0.35, '#f7ecd0'); grad.addColorStop(0.62, '#efe0ba'); grad.addColorStop(1, '#c9a86a');
    c.fillStyle = grad; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(150,115,60,0.5)'; c.lineWidth = 2;
    for (let y = 4; y < h; y += 9) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y - 6); c.stroke(); }
  }, true);
  T.dress = makeTex(gl, 256, 256, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#2f97ab'); grad.addColorStop(0.6, '#1f7a8c'); grad.addColorStop(1, '#124f61');
    c.fillStyle = grad; c.fillRect(0, 0, w, h);
    const rng = makeSeededRandom(4107);
    for (let i = 0; i < 12; i += 1) {
      const x = (i / 12) * w + rng() * 6;
      c.strokeStyle = 'rgba(8,38,48,0.22)'; c.lineWidth = 5 + rng() * 4;
      c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 4, h / 2, x + 2, h); c.stroke();
      c.strokeStyle = 'rgba(190,240,255,0.10)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x + 7, 0); c.quadraticCurveTo(x + 11, h / 2, x + 9, h); c.stroke();
    }
    c.fillStyle = '#ffd98a'; c.fillRect(0, h - 22, w, 12);
    c.fillStyle = '#8a5a1f';
    for (let x = 8; x < w; x += 21) {
      c.beginPath(); c.moveTo(x, h - 20); c.lineTo(x + 6, h - 16); c.lineTo(x, h - 12); c.lineTo(x - 6, h - 16); c.closePath(); c.fill();
    }
  }, true);
  T.shawl = makeTex(gl, 256, 256, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#8a4668'); grad.addColorStop(0.55, '#7a3b5e'); grad.addColorStop(1, '#472038');
    c.fillStyle = grad; c.fillRect(0, 0, w, h);
    const rng = makeSeededRandom(4108);
    for (let i = 0; i < 10; i += 1) {
      const x = (i / 10) * w + rng() * 6;
      c.strokeStyle = 'rgba(30,10,24,0.24)'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 4, h / 2, x + 2, h); c.stroke();
    }
    c.fillStyle = 'rgba(232,180,208,0.35)'; c.fillRect(0, h - 26, w, 14);
    c.fillStyle = '#ffd98a';
    for (let x = 8; x < w; x += 20) {
      c.beginPath(); c.moveTo(x, h - 24); c.lineTo(x + 5, h - 19); c.lineTo(x, h - 14); c.lineTo(x - 5, h - 19); c.closePath(); c.fill();
    }
    c.strokeStyle = '#e8b4d0'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(w * 0.36, 6); c.quadraticCurveTo(w * 0.5, h * 0.3, w * 0.64, 6); c.stroke();
    c.fillStyle = '#ffd98a';
    for (let i = 0; i <= 6; i += 1) {
      const t = i / 6;
      c.beginPath(); c.arc(w * (0.37 + t * 0.26), 12 + Math.sin(t * Math.PI) * h * 0.2, 3, 0, Math.PI * 2); c.fill();
    }
  }, true);
  T.hair = makeTex(gl, 256, 256, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#3d2745'); grad.addColorStop(0.6, '#2b1d33'); grad.addColorStop(1, '#1e1426');
    c.fillStyle = grad; c.fillRect(0, 0, w, h);
    const rng = makeSeededRandom(4109);
    for (let i = 0; i < 60; i += 1) {
      const x = rng() * w;
      c.strokeStyle = rng() > 0.5 ? 'rgba(150,110,175,0.20)' : 'rgba(10,6,16,0.3)';
      c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + (rng() - 0.5) * 8, h / 2, x + (rng() - 0.5) * 6, h); c.stroke();
    }
  }, true);
  T.greyHair = makeTex(gl, 256, 256, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#eef1f4'); grad.addColorStop(0.6, '#cfd3d8'); grad.addColorStop(1, '#9aa1a9');
    c.fillStyle = grad; c.fillRect(0, 0, w, h);
    const rng = makeSeededRandom(4110);
    for (let i = 0; i < 60; i += 1) {
      const x = rng() * w;
      c.strokeStyle = rng() > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(120,128,138,0.3)';
      c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + (rng() - 0.5) * 8, h / 2, x + (rng() - 0.5) * 6, h); c.stroke();
    }
  }, true);
  T.faceSinta = makeTex(gl, 512, 256, (c, w, h) => texFace(c, w, h, { skinHi: '#ffe0b8', skin: '#f2c49b', skinLo: '#dd9f72', brow: '#5a3a2c' }), false);
  T.faceNenek = makeTex(gl, 512, 256, (c, w, h) => texFace(c, w, h, { skinHi: '#ffe2c0', skin: '#eec39f', skinLo: '#d9a878', brow: '#8a9099', smileLines: true }), false);
  T.portrait = makeTex(gl, 256, 300, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#f7e8c0'); grad.addColorStop(1, '#e8cf96');
    c.fillStyle = grad; c.fillRect(0, 0, w, h);
    c.fillStyle = '#7a4a2f';
    c.beginPath(); c.moveTo(58, h); c.quadraticCurveTo(66, 196, 116, 190); c.quadraticCurveTo(166, 196, 174, h); c.closePath(); c.fill();
    c.fillStyle = '#f3e2b3';
    c.beginPath(); c.moveTo(104, 192); c.lineTo(116, 206); c.lineTo(128, 192); c.lineTo(122, 188); c.lineTo(110, 188); c.closePath(); c.fill();
    const fg = c.createRadialGradient(108, 118, 6, 116, 128, 58);
    fg.addColorStop(0, '#e8b184'); fg.addColorStop(1, '#c98d4b');
    c.fillStyle = fg; c.beginPath(); c.arc(116, 128, 52, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#3a2c22'; c.beginPath(); c.arc(116, 116, 54, Math.PI, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(90,64,44,0.7)'; c.lineWidth = 2.4;
    for (let i = 0; i < 5; i += 1) { c.beginPath(); c.arc(116, 120, 48 - i * 7, Math.PI * 1.06, Math.PI * 1.94); c.stroke(); }
    c.fillStyle = '#3a2c33';
    c.beginPath(); c.arc(98, 132, 4, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(134, 132, 4, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#7a4a2f'; c.lineWidth = 3.4;
    c.beginPath(); c.arc(116, 148, 14, Math.PI * 0.2, Math.PI * 0.8); c.stroke();
    const mg = c.createLinearGradient(180, 80, 240, 180);
    mg.addColorStop(0, '#e85545'); mg.addColorStop(1, '#b02a20');
    c.fillStyle = mg;
    c.beginPath(); c.moveTo(212, 78); c.lineTo(240, 128); c.lineTo(212, 178); c.lineTo(184, 128); c.closePath(); c.fill();
    c.strokeStyle = '#ffd98a'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(212, 120, 11, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5a3a20'; c.font = 'bold 27px Georgia, serif';
    c.fillText('Kakek &', 66, 252);
    c.fillText('layangannya', 44, 282);
    const glint = c.createLinearGradient(0, 0, w, h);
    glint.addColorStop(0.3, 'rgba(255,255,255,0)'); glint.addColorStop(0.45, 'rgba(255,255,255,0.18)'); glint.addColorStop(0.58, 'rgba(255,255,255,0)');
    c.fillStyle = glint; c.fillRect(0, 0, w, h);
  }, false);
  T.doorSunset = makeTex(gl, 256, 256, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#9a6fae'); grad.addColorStop(0.5, '#f5a65e'); grad.addColorStop(1, '#ffd98a');
    c.fillStyle = grad; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,240,185,0.95)';
    c.beginPath(); c.arc(w * 0.72, h * 0.34, 30, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#6e5a6e';
    c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.72); c.quadraticCurveTo(w * 0.5, h * 0.58, w, h * 0.74); c.lineTo(w, h); c.closePath(); c.fill();
    c.fillStyle = '#57763a';
    c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.84); c.quadraticCurveTo(w * 0.5, h * 0.74, w, h * 0.86); c.lineTo(w, h); c.closePath(); c.fill();
  }, false);
  T.flag = makeTex(gl, 256, 128, (c, w, h) => {
    texWeave(c, w, h, '#f4f1ea', '#ffffff', '#c9c2b4', 4111);
    c.strokeStyle = 'rgba(90,70,50,0.55)'; c.lineWidth = 3; c.setLineDash([9, 6]);
    c.strokeRect(9, 9, w - 18, h - 18);
    c.setLineDash([]);
  }, false);
  T.cloud = makeTex(gl, 256, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const rng = makeSeededRandom(4112);
    for (let i = 0; i < 9; i += 1) {
      const x = 34 + (i / 8) * (w - 68), y = h * 0.52 + (rng() - 0.5) * 16;
      const r = 26 + Math.sin((i / 8) * Math.PI) * 22;
      const g = c.createRadialGradient(x, y - r * 0.3, 2, x, y, r);
      g.addColorStop(0, 'rgba(255,240,220,0.85)');
      g.addColorStop(0.55, 'rgba(250,205,190,0.42)');
      g.addColorStop(1, 'rgba(240,170,150,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
  }, false);
  T.miniKiteA = makeTex(gl, 128, 128, (c, w, h) => miniKiteTex(c, w, h, '#e8a33d', '#d63c2f'), false);
  T.miniKiteB = makeTex(gl, 128, 128, (c, w, h) => miniKiteTex(c, w, h, '#3d8fa8', '#ffd98a'), false);
  T.miniKiteC = makeTex(gl, 128, 128, (c, w, h) => miniKiteTex(c, w, h, '#7fa653', '#e85545'), false);
}
function miniKiteTex(c, w, h, a, b) {
  c.clearRect(0, 0, w, h);
  const grad = c.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, b); grad.addColorStop(0.5, a); grad.addColorStop(1, a);
  c.fillStyle = grad;
  c.beginPath(); c.moveTo(w / 2, 4); c.lineTo(w - 14, h / 2); c.lineTo(w / 2, h - 4); c.lineTo(14, h / 2); c.closePath(); c.fill();
  c.fillStyle = b;
  c.beginPath(); c.moveTo(w / 2, 4); c.lineTo(w - 14, h / 2); c.lineTo(w / 2, h / 2); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(60,40,50,0.6)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(w / 2, 4); c.lineTo(w / 2, h - 4); c.stroke();
  c.beginPath(); c.moveTo(14, h / 2); c.lineTo(w - 14, h / 2); c.stroke();
  c.strokeStyle = 'rgba(255,243,196,0.7)'; c.lineWidth = 2.4; c.setLineDash([6, 5]);
  c.beginPath(); c.moveTo(w / 2, 14); c.lineTo(w - 22, h / 2); c.lineTo(w / 2, h - 14); c.lineTo(22, h / 2); c.closePath(); c.stroke();
  c.setLineDash([]);
}
function kiteTexture(gl) {
  const state = { torn: !G.flags.kiteMended, mended: !!G.flags.kiteMended, words: G.flags.kiteWords || '' };
  const key = (state.torn ? 't' : 'm') + '|' + state.words;
  if (R3.kiteTexKey === key && R3.tex.kite) return R3.tex.kite;
  R3.kiteTexKey = key;
  if (R3.tex.kite) gl.deleteTexture(R3.tex.kite);
  R3.tex.kite = makeTex(gl, 512, 512, (c, w, h) => texKiteFabric(c, w, h, state), false);
  return R3.tex.kite;
}

function geoScaleUv(g, sx, sy) {
  for (let i = 0; i < g.uv.length; i += 2) { g.uv[i] *= sx; g.uv[i + 1] *= sy; }
  return g;
}
function geoTranslate(g, dx, dy, dz) {
  for (let i = 0; i < g.pos.length; i += 3) { g.pos[i] += dx; g.pos[i + 1] += dy; g.pos[i + 2] += dz; }
  return g;
}
function buildMeshes(gl) {
  const M = R3.mesh;
  M.box = uploadMesh(gl, geoBox(1, 1, 1));
  M.plane = uploadMesh(gl, geoPlane(1, 1, 1, 1));
  M.planeSeg = uploadMesh(gl, geoPlane(1, 1, 24, 4));
  M.ribbon = uploadMesh(gl, geoTranslate(geoPlane(1, 1, 20, 2), -0.5, 0, 0));
  M.sphere = uploadMesh(gl, geoSphere(1, 28, 20));
  M.sphereLow = uploadMesh(gl, geoSphere(1, 16, 12));
  M.hairCap = uploadMesh(gl, geoSphere(1, 28, 20, null, true));
  M.cylinder = uploadMesh(gl, geoCylinder(1, 1, 1, 18));
  M.cone = uploadMesh(gl, geoCylinder(0.02, 1, 1, 18));
  M.torus = uploadMesh(gl, geoTorus(1, 0.32, 22, 10));
  M.kite = uploadMesh(gl, geoKite(1, 1));
  M.dress = uploadMesh(gl, geoLathe([[0.78, 0], [0.72, 0.3], [0.55, 0.75], [0.44, 1.15], [0.42, 1.5]], 26));
  M.skirt = uploadMesh(gl, geoLathe([[1.0, 0], [0.94, 0.35], [0.72, 0.9], [0.5, 1.35], [0.44, 1.6]], 26));
  M.bowl = uploadMesh(gl, geoLathe([[0.12, 0], [0.5, 0.06], [0.72, 0.22], [0.78, 0.34]], 22));
  M.sky = uploadMesh(gl, geoSphere(1, 24, 16));
  M.bow = uploadMesh(gl, (() => {
    const g = geoNew();
    const a = geoPush(g, [0, 0, 0], [0, 0, 1], [0.5, 0.5], [1, 1, 1]);
    const l0 = geoPush(g, [-0.5, -0.28, 0], [0, 0, 1], [0, 0], [1, 1, 1]);
    const l1 = geoPush(g, [-0.5, 0.28, 0], [0, 0, 1], [0, 1], [1, 1, 1]);
    const r0 = geoPush(g, [0.5, -0.28, 0], [0, 0, 1], [1, 0], [1, 1, 1]);
    const r1 = geoPush(g, [0.5, 0.28, 0], [0, 0, 1], [1, 1], [1, 1, 1]);
    g.idx.push(a, l0, l1, a, r1, r0);
    return g;
  })());
  M.triangle = uploadMesh(gl, (() => {
    const g = geoNew();
    const a = geoPush(g, [-0.5, 0.5, 0], [0, 0, 1], [0, 1], [1, 1, 1]);
    const b = geoPush(g, [0.5, 0.5, 0], [0, 0, 1], [1, 1], [1, 1, 1]);
    const c = geoPush(g, [0, -0.5, 0], [0, 0, 1], [0.5, 0], [1, 1, 1]);
    g.idx.push(a, b, c);
    return g;
  })());
  // dynamic strip (strings): preallocated, rewritten per frame
  R3.stripMax = 24;
  const svao = gl.createVertexArray();
  gl.bindVertexArray(svao);
  const mkDyn = (loc, size, count) => {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, count * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    return buf;
  };
  R3.stripBufs = {
    pos: mkDyn(0, 3, R3.stripMax * 2 * 3),
    norm: mkDyn(1, 3, R3.stripMax * 2 * 3),
    uv: mkDyn(2, 2, R3.stripMax * 2 * 2),
    col: mkDyn(3, 3, R3.stripMax * 2 * 3),
  };
  const sib = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sib);
  const sidx = [];
  for (let i = 0; i < R3.stripMax - 1; i += 1) {
    const a = i * 2;
    sidx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(sidx), gl.STATIC_DRAW);
  R3.stripVao = svao;
}
function drawStrip(gl, points, width, color) {
  // points: array of [x,y,z]; builds a camera-facing ribbon
  const n = Math.min(points.length, R3.stripMax);
  if (n < 2) return;
  const pos = new Float32Array(R3.stripMax * 2 * 3);
  const norm = new Float32Array(R3.stripMax * 2 * 3);
  const uv = new Float32Array(R3.stripMax * 2 * 2);
  const col = new Float32Array(R3.stripMax * 2 * 3);
  for (let i = 0; i < R3.stripMax; i += 1) {
    const p = points[Math.min(i, n - 1)];
    const q = points[Math.min(i + 1, n - 1)];
    const r = points[Math.max(i - 1, 0)];
    let dx = q[0] - r[0], dy = q[1] - r[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l; dy /= l;
    const ox = -dy * width / 2, oy = dx * width / 2;
    pos.set([p[0] - ox, p[1] - oy, p[2], p[0] + ox, p[1] + oy, p[2]], i * 6);
    norm.set([0, 0, 1, 0, 0, 1], i * 6);
    uv.set([0, i / (n - 1), 1, i / (n - 1)], i * 4);
    col.set([...color, ...color], i * 6);
  }
  gl.bindVertexArray(R3.stripVao);
  const upd = (buf, data) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); };
  upd(R3.stripBufs.pos, pos); upd(R3.stripBufs.norm, norm); upd(R3.stripBufs.uv, uv); upd(R3.stripBufs.col, col);
  setMainUniforms({ tex: null, color: [1, 1, 1], spec: 0, emissive: 0.06, alpha: 1, texAlpha: 0, wave: null });
  gl.uniformMatrix4fv(R3.prog.main.uni.uModel, false, mIdentity());
  gl.drawElements(gl.TRIANGLES, (n - 1) * 6, gl.UNSIGNED_INT, 0);
}

// ---------- drawing ----------
function setMainUniforms(o) {
  const gl = R3.gl, u = R3.prog.main.uni;
  gl.uniform3fv(u.uColor, o.color || [1, 1, 1]);
  gl.uniform1f(u.uUseTex, o.tex ? 1 : 0);
  gl.uniform1f(u.uTexAlpha, o.texAlpha || 0);
  if (o.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.uniform1i(u.uTex, 0); }
  gl.uniform1f(u.uSpec, o.spec || 0);
  gl.uniform1f(u.uEmissive, o.emissive || 0);
  gl.uniform1f(u.uAlpha, o.alpha != null ? o.alpha : 1);
  gl.uniform3fv(u.uRimColor, o.rim || [1.0, 0.75, 0.45]);
  const w = o.wave || { mode: 0, amp: 0, freq: 0, speed: 0 };
  gl.uniform1f(u.uWaveMode, w.mode); gl.uniform1f(u.uWaveAmp, w.amp);
  gl.uniform1f(u.uWaveFreq, w.freq); gl.uniform1f(u.uWaveSpeed, w.speed);
}
function drawItem(item) {
  const gl = R3.gl;
  if (item.ds) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
  setMainUniforms(item);
  gl.uniformMatrix4fv(R3.prog.main.uni.uModel, false, item.m);
  gl.bindVertexArray(item.mesh.vao);
  gl.drawElements(gl.TRIANGLES, item.mesh.count, gl.UNSIGNED_INT, 0);
}
function item(mesh, o) {
  return {
    mesh, tex: o.tex || null, color: o.color || [1, 1, 1],
    m: mCompose(o.x || 0, o.y || 0, o.z || 0, o.rx || 0, o.ry || 0, o.rz || 0, o.sx != null ? o.sx : 1, o.sy != null ? o.sy : 1, o.sz != null ? o.sz : 1),
    spec: o.spec || 0, emissive: o.emissive || 0, alpha: o.alpha, texAlpha: o.texAlpha || 0,
    rim: o.rim, wave: o.wave || null, cast: !!o.cast, ds: !!o.ds, transparent: !!o.transparent,
  };
}
function knollY(x, z) {
  let y = z >= 0 ? -0.03 * Math.pow(z, 1.6) : -0.0085 * z * z - 0.045 * (-z);
  const side = Math.max(0, Math.abs(x) - 20);
  y -= 0.02 * Math.pow(side, 1.3);
  return y;
}

function buildCommonBackdrop(gl, items, withValley) {
  const M = R3.mesh, T = R3.tex;
  items.push(item(uploadMesh(gl, geoRidge(130, 3.4, 0.9, 5101, [0.58, 0.45, 0.62])), { x: 0, y: 0.4, z: -30, emissive: 0.22 }));
  items.push(item(uploadMesh(gl, geoRidge(120, 2.5, 0.65, 5102, [0.5, 0.36, 0.52])), { x: 0, y: 0.1, z: -23, emissive: 0.16 }));
  items.push(item(uploadMesh(gl, geoRidge(110, 1.8, 0.5, 5103, [0.42, 0.31, 0.44])), { x: 0, y: -0.1, z: -17, emissive: 0.1 }));
  if (withValley) {
    const rng = makeSeededRandom(5104);
    const baseY = G.scene === 'summit' ? -1.1 : -0.25;
    for (let i = 0; i < 7; i += 1) {
      const z = -9.5 - i * 2.7, y = baseY - i * 0.52;
      items.push(item(M.box, { tex: T.terrace, x: 0, y: y - 0.28, z, sx: 115, sy: 0.56, sz: 2.75 }));
      if (i >= 1 && i <= 5) {
        for (let k = 0; k < 3; k += 1) {
          const hx = -34 + rng() * 68;
          items.push(item(M.box, { color: [0.32, 0.25, 0.21], x: hx, y: y + 0.18, z: z + (rng() - 0.5), sx: 0.55, sy: 0.36, sz: 0.42 }));
          items.push(item(M.cone, { color: [0.24, 0.17, 0.14], x: hx, y: y + 0.48, z: z, sx: 0.5, sy: 0.3, sz: 0.42, ry: Math.PI / 4 }));
          items.push(item(M.plane, { color: [1, 0.82, 0.5], emissive: 0.9, x: hx, y: y + 0.18, z: z + 0.22, sx: 0.13, sy: 0.13 }));
        }
        for (let k = 0; k < 5; k += 1) {
          const tx = -40 + rng() * 80;
          items.push(item(M.cylinder, { color: [0.3, 0.2, 0.12], x: tx, y: y + 0.14, z: z + (rng() - 0.5) * 1.4, sx: 0.05, sy: 0.28, sz: 0.05 }));
          items.push(item(M.sphereLow, { color: [0.24, 0.4, 0.2], x: tx, y: y + 0.42, z: z + (rng() - 0.5) * 1.4, sx: 0.3, sy: 0.26, sz: 0.3 }));
        }
      }
    }
  }
}
function buildCloudItems() {
  const rng = makeSeededRandom(5201);
  const clouds = [];
  for (let i = 0; i < 11; i += 1) {
    clouds.push({
      x: -34 + rng() * 68, y: 7.5 + rng() * 7, z: -42 - rng() * 22,
      w: 13 + rng() * 15, speed: 0.05 + rng() * 0.09, alpha: 0.5 + rng() * 0.3,
    });
  }
  return clouds;
}

function buildWorkshop(gl) {
  const M = R3.mesh, T = R3.tex;
  const items = [];
  buildCommonBackdrop(gl, items, false);
  const floorGeo = geoScaleUv(geoPlane(36, 14, 1, 1), 4, 2);
  items.push(item(uploadMesh(gl, floorGeo), { tex: T.floorWood, x: 0, y: 0, z: 0.5, rx: -Math.PI / 2 }));
  items.push(item(M.plane, { color: [0.36, 0.3, 0.36], x: 0, y: -0.06, z: -13, rx: -Math.PI / 2, sx: 90, sy: 18 }));
  const wallL = unprojectAt(0, 390, -3), wallR = unprojectAt(320, 390, -3), wallTop = unprojectAt(160, 110, -3);
  const wallW = wallR[0] - wallL[0], wallCx = (wallL[0] + wallR[0]) / 2, wallH = wallTop[1] + 0.6;
  items.push(item(M.box, { tex: T.wallWood, x: wallCx, y: wallH / 2 - 0.3, z: -3, sx: wallW, sy: wallH, sz: 0.5, cast: true }));
  items.push(item(M.box, { tex: T.darkWood, x: wallCx + 0.4, y: wallTop[1] + 0.28, z: -2.95, sx: wallW + 1.4, sy: 0.55, sz: 0.75, cast: true }));
  // hanging plant at the near corner
  const pot = unprojectAt(30, 126, -2.6);
  items.push(item(M.cylinder, { tex: T.darkWood, x: pot[0], y: pot[1], z: -2.6, sx: 0.42, sy: 0.4, sz: 0.42, cast: true }));
  items.push(item(M.sphereLow, { color: [0.36, 0.52, 0.24], x: pot[0], y: pot[1] + 0.3, z: -2.6, sx: 0.5, sy: 0.34, sz: 0.5 }));
  const leafRng = makeSeededRandom(5301);
  for (let i = 0; i < 9; i += 1) {
    const lx = pot[0] - 0.35 + leafRng() * 0.7, lz = -2.6 + (leafRng() - 0.5) * 0.3;
    const len = 0.8 + leafRng() * 0.8;
    items.push(item(M.cylinder, { color: [0.3, 0.46, 0.22], x: lx, y: pot[1] - len / 2, z: lz, sx: 0.03, sy: len, sz: 0.03, rz: (leafRng() - 0.5) * 0.3 }));
    items.push(item(M.sphereLow, { color: [0.4, 0.58, 0.28], x: lx, y: pot[1] - len, z: lz, sx: 0.13, sy: 0.09, sz: 0.13 }));
    items.push(item(M.sphereLow, { color: [0.34, 0.5, 0.24], x: lx + 0.08, y: pot[1] - len * 0.55, z: lz, sx: 0.11, sy: 0.08, sz: 0.11 }));
  }
  // photo frame + portrait
  const ph = unprojectAt(165, 265, -2.72);
  items.push(item(M.box, { tex: T.darkWood, x: ph[0], y: ph[1], z: -2.72, sx: 3.15, sy: 3.6, sz: 0.18, cast: true }));
  items.push(item(M.plane, { tex: T.portrait, x: ph[0], y: ph[1], z: -2.62, sx: 2.75, sy: 3.2 }));
  // small wall kites
  const smallKites = [[70, 300, 90, T.miniKiteA], [270, 280, 76, T.miniKiteB], [240, 322, 54, T.miniKiteC]];
  for (const [kx, ky, ks, kt] of smallKites) {
    const p = unprojectAt(kx, ky, -2.7);
    const s = ks / pxPerWorld(-2.7);
    items.push(item(M.plane, { tex: kt, texAlpha: 1, x: p[0], y: p[1], z: -2.7, sx: s * 0.72, sy: s, cast: true, ds: true, transparent: true }));
  }
  // bunting: string segments + cloth triangles
  const buntA = unprojectAt(320, 118, -2.5), buntB = unprojectAt(1180, 112, -2.5);
  const buntCols = [[0.91, 0.33, 0.27], [1, 0.85, 0.54], [0.24, 0.56, 0.66], [0.5, 0.65, 0.33], [0.91, 0.64, 0.24]];
  let prev = null;
  for (let i = 0; i <= 13; i += 1) {
    const t = i / 13;
    const x = buntA[0] + (buntB[0] - buntA[0]) * t;
    const y = buntA[1] + (buntB[1] - buntA[1]) * t - Math.sin(t * Math.PI) * 0.85;
    if (prev) {
      const mx = (x + prev[0]) / 2, my = (y + prev[1]) / 2;
      const len = Math.hypot(x - prev[0], y - prev[1]);
      items.push(item(M.cylinder, { color: [0.35, 0.2, 0.16], x: mx, y: my, z: -2.5, sx: 0.022, sy: len, sz: 0.022, rz: Math.atan2(y - prev[1], x - prev[0]) - Math.PI / 2 }));
    }
    if (i < 13) {
      items.push(item(M.triangle, {
        tex: T.weaveWhite, color: buntCols[i % 5], x: x + 0.32, y: y - 0.34, z: -2.5, sx: 0.62, sy: 0.72,
        wave: { mode: 1, amp: 0.05, freq: 7, speed: 3.2 }, ds: true, cast: true,
      }));
    }
    prev = [x, y];
  }
  // work table
  const tabTop = unprojectAt(490, 366, -1.6);
  items.push(item(M.box, { tex: T.darkWood, x: tabTop[0], y: tabTop[1] - 0.11, z: -1.6, sx: 7.3, sy: 0.22, sz: 1.7, cast: true }));
  for (const dx of [-3.3, 3.3]) for (const dz of [-0.65, 0.65]) {
    items.push(item(M.box, { tex: T.darkWood, x: tabTop[0] + dx, y: tabTop[1] / 2 - 0.1, z: -1.6 + dz, sx: 0.34, sy: tabTop[1] - 0.1, sz: 0.34, cast: true }));
  }
  // bench + bowl
  const bench = unprojectAt(215, 365, -2.2);
  items.push(item(M.box, { tex: T.darkWood, x: bench[0], y: bench[1] - 0.12, z: -2.2, sx: 3.7, sy: 0.24, sz: 0.9, cast: true }));
  for (const dx of [-1.55, 1.55]) items.push(item(M.box, { tex: T.darkWood, x: bench[0] + dx, y: bench[1] / 2 - 0.12, z: -2.2, sx: 0.26, sy: bench[1] - 0.12, sz: 0.7, cast: true }));
  const bowlP = unprojectAt(215, 352, -2.2);
  items.push(item(M.bowl, { color: [0.24, 0.56, 0.66], spec: 0.45, x: bowlP[0], y: bowlP[1], z: -2.2, sx: 1.05, sy: 0.9, sz: 1.05, cast: true }));
  // spool stool + spool
  const stool = unprojectAt(721, 380, -1.4);
  items.push(item(M.box, { tex: T.darkWood, x: stool[0], y: stool[1] - 0.1, z: -1.4, sx: 2.2, sy: 0.2, sz: 1.0, cast: true }));
  for (const dx of [-0.9, 0.9]) items.push(item(M.box, { tex: T.darkWood, x: stool[0] + dx, y: stool[1] / 2 - 0.1, z: -1.4, sx: 0.22, sy: stool[1] - 0.1, sz: 0.8, cast: true }));
  const spoolP = unprojectAt(721, 350, -1.4);
  items.push(item(M.cylinder, { tex: T.thread, x: spoolP[0], y: spoolP[1], z: -1.4, sx: 0.62, sy: 1.15, sz: 0.62, cast: true }));
  items.push(item(M.cylinder, { tex: T.darkWood, x: spoolP[0], y: spoolP[1] + 0.66, z: -1.4, sx: 0.78, sy: 0.16, sz: 0.78, cast: true }));
  items.push(item(M.cylinder, { tex: T.darkWood, x: spoolP[0], y: spoolP[1] - 0.66, z: -1.4, sx: 0.78, sy: 0.16, sz: 0.78, cast: true }));
  // door with its sunset and sign board (text rides the 2D overlay)
  const door = unprojectAt(1214, 320, -2.6);
  items.push(item(M.box, { tex: T.darkWood, x: door[0], y: door[1], z: -2.6, sx: 2.9, sy: 3.5, sz: 0.32, cast: true }));
  items.push(item(M.plane, { tex: T.doorSunset, emissive: 0.55, x: door[0], y: door[1], z: -2.42, sx: 2.3, sy: 3.05 }));
  const sign = unprojectAt(1214, 296, -2.4);
  items.push(item(M.box, { tex: T.darkWood, x: sign[0], y: sign[1], z: -2.4, sx: 2.45, sy: 1.18, sz: 0.12, cast: true }));
  return items;
}

function buildFlags(gl) {
  const M = R3.mesh, T = R3.tex;
  const items = [];
  buildCommonBackdrop(gl, items, true);
  const deckGeo = geoScaleUv(geoPlane(36, 12, 1, 1), 4, 2);
  items.push(item(uploadMesh(gl, deckGeo), { tex: T.floorWood, x: 0, y: 0, z: 1.2, rx: -Math.PI / 2 }));
  items.push(item(M.box, { tex: T.darkWood, x: 0, y: 0.98, z: -3.3, sx: 32, sy: 0.2, sz: 0.3, cast: true }));
  items.push(item(M.box, { tex: T.darkWood, x: 0, y: 0.52, z: -3.3, sx: 32, sy: 0.13, sz: 0.2 }));
  for (let x = -15; x <= 15; x += 2.14) {
    items.push(item(M.box, { tex: T.darkWood, x, y: 0.5, z: -3.3, sx: 0.22, sy: 1.05, sz: 0.22, cast: true }));
  }
  // kite stand A-frame
  const stand = unprojectAt(255, 345, -1.5);
  items.push(item(M.box, { tex: T.darkWood, x: stand[0] - 0.75, y: stand[1], z: -1.5, sx: 0.2, sy: 2.3, sz: 0.2, rz: 0.42, cast: true }));
  items.push(item(M.box, { tex: T.darkWood, x: stand[0] + 0.75, y: stand[1], z: -1.5, sx: 0.2, sy: 2.3, sz: 0.2, rz: -0.42, cast: true }));
  items.push(item(M.box, { tex: T.darkWood, x: stand[0], y: stand[1] - 0.2, z: -1.5, sx: 1.7, sy: 0.16, sz: 0.16 }));
  // three wind-flag poles; cloth waves in the shader, lean is the answer key
  const flagCols = [[0.91, 0.33, 0.27], [1, 0.85, 0.54], [0.24, 0.56, 0.66]];
  const lean = WIND_TODAY === 1 ? 0.62 : WIND_TODAY === 3 ? 0.06 : 0.34;
  [515, 645, 775].forEach((fx, i) => {
    const base = unprojectAt(fx + 4, 390, -2.2);
    items.push(item(M.cylinder, { tex: T.darkWood, x: base[0], y: 2.2, z: -2.2, sx: 0.11, sy: 4.4, sz: 0.11, cast: true }));
    items.push(item(M.sphereLow, { color: [1, 0.85, 0.54], spec: 0.75, x: base[0], y: 4.48, z: -2.2, sx: 0.2, sy: 0.2, sz: 0.2, cast: true }));
    const flagGeo = geoTranslate(geoPlane(1, 1, 24, 4), 0.5, 0, 0);
    items.push(item(uploadMesh(gl, flagGeo), {
      tex: T.flag, color: flagCols[i], x: base[0] + 0.1, y: 4.18, z: -2.2, sx: 3.1, sy: 0.66, rz: -lean,
      wave: { mode: 1, amp: 0.17, freq: 9, speed: 6.2 }, ds: true, cast: true,
    }));
  });
  // signposts (text rides the 2D overlay)
  for (const sx of [57, 1211]) {
    const p = unprojectAt(sx, 345, -1.8);
    items.push(item(M.cylinder, { tex: T.darkWood, x: p[0], y: 1.1, z: -1.8, sx: 0.12, sy: 2.2, sz: 0.12, cast: true }));
    items.push(item(M.box, { tex: T.darkWood, x: p[0], y: p[1], z: -1.8, sx: 2.9, sy: 0.85, sz: 0.14, cast: true }));
  }
  return items;
}

function buildSummit(gl) {
  const M = R3.mesh, T = R3.tex;
  const items = [];
  buildCommonBackdrop(gl, items, true);
  const knollGeo = geoPlane(110, 52, 56, 26);
  for (let i = 0; i < knollGeo.pos.length; i += 3) {
    const x = knollGeo.pos[i], y = knollGeo.pos[i + 1];
    const z = y - 12; // world z runs -38..14; knollY is evaluated in world space
    knollGeo.pos[i + 2] = z;
    knollGeo.pos[i + 1] = knollY(x, z);
    knollGeo.norm[i] = 0; knollGeo.norm[i + 1] = 1; knollGeo.norm[i + 2] = 0.12;
  }
  geoScaleUv(knollGeo, 12, 6);
  items.push(item(uploadMesh(gl, knollGeo), { tex: T.grass, x: 0, y: 0, z: 0 }));
  const grass = geoGrassField(-21, 21, -9, 5.5, 520, 5401, (x, z) => knollY(x, z));
  items.push(item(uploadMesh(gl, grass), { wave: { mode: 2, amp: 0.06, freq: 0, speed: 0 }, ds: true }));
  const grassFore = geoGrassField(-16, 16, 4.2, 6.4, 160, 5402, (x, z) => knollY(x, z));
  items.push(item(uploadMesh(gl, grassFore), { wave: { mode: 2, amp: 0.08, freq: 0, speed: 0 }, ds: true }));
  return items;
}

// ---------- 3D characters & kite ----------
function place(base, ry, o) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const lx = o.x || 0, lz = o.z || 0;
  return item(o.mesh, {
    ...o,
    x: base[0] + lx * c + lz * s,
    y: base[1] + (o.y || 0),
    z: base[2] - lx * s + lz * c,
    ry: ry + (o.ry || 0),
  });
}
function drawSinta3D(items) {
  const M = R3.mesh, T = R3.tex;
  const base = unprojectAt(G.sinta.x, GROUND_Y, 0);
  const facing = G.sinta.facing;
  const ry = facing * 0.34;
  const bob = G.sinta.walking ? Math.abs(Math.sin(G.sinta.walkPhase)) * 0.09 : Math.sin(G.animT * 1.6) * 0.03;
  base[1] += bob;
  const swing = G.sinta.walking ? Math.sin(G.sinta.walkPhase) * 0.38 : 0;
  const skin = [0.95, 0.77, 0.61];
  // legs + shoes
  for (const s of [-1, 1]) {
    const a = swing * s;
    items.push(place(base, ry, { mesh: M.cylinder, color: [0.22, 0.16, 0.29], x: s * 0.16, y: 0.93, z: 0, rz: a, sx: 0.12, sy: 1.86, sz: 0.12, cast: true }));
    const fx = s * 0.16 + Math.sin(a) * 1.8, fy = 1.86 - Math.cos(a) * 1.8;
    items.push(place(base, ry, { mesh: M.sphereLow, color: [0.35, 0.23, 0.13], spec: 0.3, x: fx, y: Math.max(0.07, fy), z: 0.06, sx: 0.16, sy: 0.09, sz: 0.26, cast: true }));
  }
  // dress, sash, torso, collar
  items.push(place(base, ry, { mesh: M.dress, tex: T.dress, x: 0, y: 1.22, z: 0, sx: 0.85, sy: 1.27, sz: 0.85, cast: true }));
  items.push(place(base, ry, { mesh: M.cylinder, tex: T.weaveWhite, color: [0.79, 0.2, 0.16], x: 0, y: 2.62, z: 0, sx: 0.4, sy: 0.17, sz: 0.4, cast: true }));
  items.push(place(base, ry, { mesh: M.box, color: [1, 0.85, 0.54], spec: 0.6, x: 0.08, y: 2.62, z: 0.38, sx: 0.16, sy: 0.12, sz: 0.05 }));
  items.push(place(base, ry, { mesh: M.sphere, tex: T.dress, x: 0, y: 3.02, z: 0, sx: 0.46, sy: 0.42, sz: 0.38, cast: true }));
  items.push(place(base, ry, { mesh: M.torus, color: [1, 0.85, 0.54], x: 0, y: 3.3, z: 0.02, rx: Math.PI / 2.3, sx: 0.24, sy: 0.24, sz: 0.24 }));
  // arms + hands; returns the near hand's world position for the kite string
  let handWorld = null;
  for (const s of [-1, 1]) {
    const rz = s * 0.3 + (G.sinta.walking ? -swing * s * 0.5 : Math.sin(G.animT * 1.6 + s) * 0.04);
    items.push(place(base, ry, { mesh: M.cylinder, tex: T.dress, x: s * 0.44, y: 2.62, z: 0.04, rz, sx: 0.11, sy: 1.05, sz: 0.11, cast: true }));
    const hx = s * 0.44 - Math.sin(rz) * 0.55, hy = 2.62 - Math.cos(rz) * 0.55;
    items.push(place(base, ry, { mesh: M.sphereLow, color: skin, x: hx, y: hy, z: 0.1, sx: 0.13, sy: 0.15, sz: 0.13, cast: true }));
    if (s === 1) {
      const c = Math.cos(ry), sn = Math.sin(ry);
      handWorld = [base[0] + hx * c + 0.1 * sn, base[1] + hy, base[2] - hx * sn + 0.1 * c];
    }
  }
  // neck, head, hair, flower
  items.push(place(base, ry, { mesh: M.cylinder, color: skin, x: 0, y: 3.42, z: 0, sx: 0.13, sy: 0.3, sz: 0.13 }));
  items.push(place(base, ry, { mesh: M.sphere, tex: T.faceSinta, spec: 0.18, x: 0, y: 3.86, z: 0, sx: 0.42, sy: 0.44, sz: 0.42, cast: true }));
  items.push(place(base, ry, { mesh: M.hairCap, tex: T.hair, spec: 0.35, x: 0, y: 3.93, z: -0.035, sx: 0.465, sy: 0.48, sz: 0.465, cast: true, ds: true }));
  for (const s of [-1, 1]) {
    items.push(place(base, ry, { mesh: M.box, tex: T.hair, x: s * 0.4, y: 3.68, z: 0.06, sx: 0.13, sy: 0.52, sz: 0.22, cast: true }));
  }
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    items.push(place(base, ry, { mesh: M.sphereLow, color: [1, 0.85, 0.54], x: 0.33 + Math.cos(a) * 0.09, y: 4.16 + Math.sin(a) * 0.09, z: 0.3, sx: 0.07, sy: 0.07, sz: 0.05 }));
  }
  items.push(place(base, ry, { mesh: M.sphereLow, color: [0.91, 0.64, 0.24], x: 0.33, y: 4.16, z: 0.32, sx: 0.05, sy: 0.05, sz: 0.04 }));
  // scarf: neck wrap + two wind ribbons trailing behind the facing
  items.push(place(base, ry, { mesh: M.torus, tex: T.weaveWhite, color: [0.84, 0.24, 0.19], x: 0, y: 3.36, z: 0, rx: Math.PI / 2, sx: 0.3, sy: 0.3, sz: 0.3, cast: true }));
  const trailRy = facing > 0 ? 0 : Math.PI;
  items.push(place(base, ry, {
    mesh: M.ribbon, tex: T.weaveWhite, color: [0.84, 0.24, 0.19], x: -0.05 * facing, y: 3.34, z: -0.06,
    ry: trailRy, rz: -0.1, sx: 1.75, sy: 0.3, wave: { mode: 1, amp: 0.13, freq: 8, speed: 5.2 }, ds: true, cast: true,
  }));
  items.push(place(base, ry, {
    mesh: M.ribbon, tex: T.weaveWhite, color: [0.72, 0.18, 0.15], x: -0.05 * facing, y: 3.18, z: -0.1,
    ry: trailRy, rz: -0.3, sx: 1.35, sy: 0.24, wave: { mode: 1, amp: 0.11, freq: 9, speed: 5.8 }, ds: true, cast: true,
  }));
  return handWorld;
}
function drawNenek3D(items, px) {
  const M = R3.mesh, T = R3.tex;
  const base = unprojectAt(px, GROUND_Y, -0.8);
  base[0] += Math.sin(G.animT * 1.2) * 0.04;
  const ry = -0.12;
  const skin = [0.93, 0.76, 0.62];
  items.push(place(base, ry, { mesh: M.box, tex: T.darkWood, x: 0, y: 1.02, z: 0, sx: 1.35, sy: 0.16, sz: 0.8, cast: true }));
  for (const dx of [-0.55, 0.55]) for (const dz of [-0.28, 0.28]) {
    items.push(place(base, ry, { mesh: M.box, tex: T.darkWood, x: dx, y: 0.48, z: dz, sx: 0.15, sy: 0.95, sz: 0.15, cast: true }));
  }
  items.push(place(base, ry, { mesh: M.skirt, tex: T.shawl, x: 0, y: 0.02, z: 0, sx: 0.92, sy: 1.18, sz: 0.92, cast: true }));
  items.push(place(base, ry, { mesh: M.sphere, tex: T.shawl, x: 0, y: 2.12, z: 0, sx: 0.5, sy: 0.48, sz: 0.42, cast: true }));
  for (const s of [-1, 1]) {
    items.push(place(base, ry, { mesh: M.cylinder, tex: T.shawl, x: s * 0.42, y: 2.02, z: 0.16, rz: s * 0.55, rx: -0.5, sx: 0.11, sy: 0.95, sz: 0.11, cast: true }));
    items.push(place(base, ry, { mesh: M.sphereLow, color: skin, x: s * 0.2, y: 1.92, z: 0.44, sx: 0.12, sy: 0.14, sz: 0.12, cast: true }));
  }
  items.push(place(base, ry, { mesh: M.cylinder, tex: T.thread, x: 0, y: 1.95, z: 0.46, sx: 0.2, sy: 0.34, sz: 0.2, cast: true }));
  items.push(place(base, ry, { mesh: M.cylinder, tex: T.darkWood, x: 0, y: 2.14, z: 0.46, sx: 0.26, sy: 0.07, sz: 0.26 }));
  items.push(place(base, ry, { mesh: M.cylinder, tex: T.darkWood, x: 0, y: 1.76, z: 0.46, sx: 0.26, sy: 0.07, sz: 0.26 }));
  items.push(place(base, ry, { mesh: M.cylinder, color: skin, x: 0, y: 2.62, z: 0, sx: 0.12, sy: 0.26, sz: 0.12 }));
  items.push(place(base, ry, { mesh: M.sphere, tex: T.faceNenek, spec: 0.18, x: 0, y: 3.02, z: 0, sx: 0.4, sy: 0.42, sz: 0.4, cast: true }));
  items.push(place(base, ry, { mesh: M.hairCap, tex: T.greyHair, spec: 0.3, x: 0, y: 3.09, z: -0.03, sx: 0.44, sy: 0.46, sz: 0.44, cast: true, ds: true }));
  items.push(place(base, ry, { mesh: M.sphereLow, tex: T.greyHair, x: -0.16, y: 3.38, z: -0.2, sx: 0.2, sy: 0.18, sz: 0.2, cast: true }));
  items.push(place(base, ry, { mesh: M.cylinder, color: [0.91, 0.64, 0.24], spec: 0.6, x: -0.24, y: 3.4, z: -0.2, rz: 0.9, sx: 0.025, sy: 0.34, sz: 0.025 }));
  items.push(place(base, ry, { mesh: M.sphereLow, color: [1, 0.85, 0.54], x: -0.36, y: 3.47, z: -0.2, sx: 0.045, sy: 0.045, sz: 0.045 }));
}
function drawKite3D(items, strips, cxPx, cyPx, z, sizePx, opts) {
  const M = R3.mesh;
  const o = opts || {};
  const c = unprojectAt(cxPx, cyPx, z);
  const h = sizePx / pxPerWorld(z), w = h * 0.62;
  const tilt = (o.tilt || 0) + (o.wobble ? Math.sin(G.animT * 16) * 0.16 * Math.min(1, G.tailWobbleT) : 0);
  const rx = o.rx || 0;
  items.push(item(M.kite, { tex: kiteTexture(R3.gl), x: c[0], y: c[1], z: c[2], rx, rz: tilt, sx: w, sy: h, sz: 1, ds: true, cast: true, spec: 0.12 }));
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  const rot = (lx, ly) => [c[0] + lx * ct - ly * st, c[1] + lx * st + ly * ct, c[2] + 0.05];
  items.push(item(M.cylinder, { color: [0.35, 0.16, 0.12], x: c[0], y: c[1], z: c[2] + 0.06, rz: tilt, sx: 0.022, sy: h, sz: 0.022, cast: true }));
  items.push(item(M.cylinder, { color: [0.35, 0.16, 0.12], x: c[0], y: c[1], z: c[2] + 0.06, rz: tilt + Math.PI / 2, sx: 0.022, sy: w, sz: 0.022, cast: true }));
  const bottom = rot(0, -h / 2);
  const tailLen = o.tailLength || 0;
  if (tailLen > 0) {
    const bows = tailLen === 1 ? 4 : tailLen === 2 ? 8 : 13;
    const step = h * (o.tailStep || 0.085);
    const drift = (o.tailDrift || 38) / pxPerWorld(z);
    const pts = [bottom];
    for (let i = 1; i <= bows; i += 1) {
      const t = i / bows;
      const p = [bottom[0] + Math.sin(G.animT * 2.2 + i * 0.9) * 0.3 * t - t * drift, bottom[1] - i * step, bottom[2] - 0.04 * t];
      pts.push(p);
      items.push(item(M.bow, {
        tex: R3.tex.weaveWhite, color: i % 2 ? [1, 0.85, 0.54] : [0.91, 0.33, 0.27],
        x: p[0], y: p[1], z: p[2], rz: Math.sin(G.animT * 2.2 + i * 0.9) * 0.2, sx: 0.5, sy: 0.36, ds: true, cast: true,
      }));
    }
    strips.push({ points: pts, width: 0.035, color: [0.24, 0.16, 0.2] });
  }
  return { center: c, bottom, top: rot(0, h / 2) };
}
function stringPoints(a, b, sag) {
  const pts = [];
  for (let i = 0; i <= 12; i += 1) {
    const t = i / 12;
    pts.push([
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag,
      a[2] + (b[2] - a[2]) * t,
    ]);
  }
  return pts;
}

function collectDynamics() {
  const M = R3.mesh, T = R3.tex;
  const items = []; const strips = [];
  let hand = null;
  if (G.scene === 'workshop') {
    drawKite3D(items, strips, 490, 265, -1.7, 225, { tilt: -0.06, rx: -0.3, tailLength: 0 });
    if (!G.flags.tookMarbles) {
      const bowlP = unprojectAt(215, 340, -2.2);
      const cols = [[0.18, 0.44, 0.84], [0.3, 0.62, 1], [0.12, 0.31, 0.66], [0.49, 0.72, 1]];
      cols.forEach((col, i) => {
        items.push(item(M.sphereLow, { color: col, spec: 0.9, x: bowlP[0] - 0.42 + i * 0.3, y: bowlP[1] + (i % 2) * 0.08, z: -2.2, sx: 0.17, sy: 0.17, sz: 0.17, cast: true }));
      });
    }
    const ch = unprojectAt(1150, 138, -2.4);
    const sway = Math.sin(G.animT * 2) * 0.05;
    items.push(item(M.box, { tex: T.darkWood, x: ch[0], y: ch[1], z: -2.4, sx: 1.3, sy: 0.14, sz: 0.2, rz: sway, cast: true }));
    for (let i = 0; i < 4; i += 1) {
      items.push(item(M.cylinder, { color: [0.82, 0.86, 0.9], spec: 0.85, x: ch[0] - 0.45 + i * 0.3 + Math.sin(G.animT * 2 + i) * 0.03, y: ch[1] - 0.62 - i * 0.07, z: -2.4, sx: 0.075, sy: 1.0 + i * 0.12, sz: 0.075, cast: true }));
    }
    items.push(item(M.box, { tex: T.weaveWhite, color: [0.84, 0.24, 0.19], x: ch[0], y: ch[1] - 1.35, z: -2.4, sx: 0.26, sy: 0.5, sz: 0.04, rz: sway * 1.6 }));
    hand = drawSinta3D(items);
    drawNenek3D(items, 975);
  } else if (G.scene === 'flags') {
    drawKite3D(items, strips, 255, 268, -1.6, 225, { tilt: G.tailWobbleT > 0 ? 0 : -0.04, rx: -0.12, wobble: G.tailWobbleT > 0, tailLength: G.tailLength });
    hand = drawSinta3D(items);
    drawNenek3D(items, 1040);
  } else {
    const festTex = [T.miniKiteA, T.miniKiteB, T.miniKiteC];
    for (let i = 0; i < 7; i += 1) {
      const kx = 140 + i * 150 + Math.sin(G.animT * 0.8 + i * 2) * 10;
      const ky = 240 + (i % 3) * 30 + Math.cos(G.animT * 0.6 + i) * 6;
      const p = unprojectAt(kx, ky, -12);
      const s = (34 + (i % 3) * 8) / pxPerWorld(-12);
      items.push(item(M.plane, { tex: festTex[i % 3], texAlpha: 1, x: p[0], y: p[1], z: -12, sx: s * 0.72, sy: s, rz: Math.sin(G.animT * 1.3 + i) * 0.12, ds: true, transparent: true, emissive: 0.15 }));
    }
    hand = drawSinta3D(items);
    drawNenek3D(items, 880);
    if (!G.flags.launched) {
      const k = drawKite3D(items, strips, 520, 260, -0.6, 210, { tilt: -0.05, rx: -0.08, tailLength: G.tailLength || 2, tailStep: 0.04, tailDrift: 96 });
      if (hand) strips.push({ points: stringPoints([k.center[0], k.center[1] - 0.6, k.center[2]], hand, 0.18), width: 0.03, color: [0.24, 0.16, 0.2] });
    } else {
      const t = Math.min(1, G.launchT / 2.4);
      const ease = 1 - Math.pow(1 - t, 3);
      const kx = 520 + ease * 490 + Math.sin(G.animT * 1.4) * 8;
      const ky = 260 - ease * 50 + Math.cos(G.animT * 1.1) * 6;
      const size = 210 + ease * 60;
      const k = drawKite3D(items, strips, kx, ky, -0.6 - ease * 1.8, size, { tilt: Math.sin(G.animT * 1.4) * 0.07, rx: -0.05, tailLength: 2, tailStep: 0.045, tailDrift: 96 });
      if (hand) strips.push({ points: stringPoints(hand, [k.center[0], k.center[1] - size / pxPerWorld(-1) * 0.2, k.center[2]], 0.5), width: 0.03, color: [0.24, 0.16, 0.2] });
    }
  }
  return { items, strips };
}

// ---------- frame ----------
function render3DScene() {
  if (!R3.ok) return false;
  const gl = R3.gl;
  R3.frame += 1;
  const sunDir = sunDirForScene();
  const sunPos = [sunDir[0] * 42, sunDir[1] * 42 + 6, sunDir[2] * 42];
  const shadowVP = mMul(mOrtho(-19, 19, -19, 19, 8, 100), mLookAt(sunPos, [0, 1, 0], [0, 1, 0]));
  const cam = camMatrices(true);
  if (!R3.sceneCache[G.scene]) {
    R3.sceneCache[G.scene] = G.scene === 'flags' ? buildFlags(gl) : G.scene === 'summit' ? buildSummit(gl) : buildWorkshop(gl);
  }
  const statics = R3.sceneCache[G.scene];
  if (!R3.clouds) R3.clouds = buildCloudItems();
  const dyn = collectDynamics();
  const casters = [...statics.filter((i) => i.cast), ...dyn.items.filter((i) => i.cast)];
  // shadow pass
  gl.bindFramebuffer(gl.FRAMEBUFFER, R3.shadowFbo);
  gl.viewport(0, 0, 1024, 1024);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
  gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(R3.prog.depth.p);
  gl.uniformMatrix4fv(R3.prog.depth.uni.uShadowVP, false, shadowVP);
  gl.uniform1f(R3.prog.depth.uni.uTime, G.animT);
  for (const it of casters) {
    gl.uniformMatrix4fv(R3.prog.depth.uni.uModel, false, it.m);
    const w = it.wave || { mode: 0, amp: 0, freq: 0, speed: 0 };
    gl.uniform1f(R3.prog.depth.uni.uWaveMode, w.mode); gl.uniform1f(R3.prog.depth.uni.uWaveAmp, w.amp);
    gl.uniform1f(R3.prog.depth.uni.uWaveFreq, w.freq); gl.uniform1f(R3.prog.depth.uni.uWaveSpeed, w.speed);
    if (it.ds) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(it.mesh.vao);
    gl.drawElements(gl.TRIANGLES, it.mesh.count, gl.UNSIGNED_INT, 0);
  }
  // colour pass
  gl.bindFramebuffer(gl.FRAMEBUFFER, R3.fbo);
  gl.viewport(0, 0, R3.W, R3.H);
  gl.clearColor(0.85, 0.55, 0.4, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // sky
  gl.useProgram(R3.prog.sky.p);
  const viewRot = new Float32Array(cam.view); viewRot[12] = 0; viewRot[13] = 0; viewRot[14] = 0;
  gl.uniformMatrix4fv(R3.prog.sky.uni.uView, false, viewRot);
  gl.uniformMatrix4fv(R3.prog.sky.uni.uProj, false, cam.proj);
  gl.uniform3fv(R3.prog.sky.uni.uSunDir, sunDir);
  gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.disable(gl.CULL_FACE);
  gl.bindVertexArray(R3.mesh.sky.vao);
  gl.uniformMatrix4fv(R3.prog.sky.uni.uView, false, viewRot);
  gl.drawElements(gl.TRIANGLES, R3.mesh.sky.count, gl.UNSIGNED_INT, 0);
  gl.depthMask(true); gl.depthFunc(gl.LESS);
  // main pass uniforms
  gl.useProgram(R3.prog.main.p);
  const u = R3.prog.main.uni;
  gl.uniformMatrix4fv(u.uView, false, cam.view);
  gl.uniformMatrix4fv(u.uProj, false, cam.proj);
  gl.uniformMatrix4fv(u.uShadowMat, false, shadowVP);
  gl.uniform3fv(u.uSunDir, sunDir);
  gl.uniform3fv(u.uSunColor, [1.18, 0.94, 0.62]);
  gl.uniform3fv(u.uHemiSky, [0.42, 0.4, 0.62]);
  gl.uniform3fv(u.uHemiGround, [0.4, 0.29, 0.2]);
  gl.uniform3fv(u.uCamPos, cam.eye);
  gl.uniform3fv(u.uFogColor, [0.93, 0.66, 0.45]);
  gl.uniform1f(u.uFogDensity, 0.015);
  gl.uniform1f(u.uTime, G.animT);
  gl.uniform1f(u.uShadowTexel, 1 / 1024);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, R3.shadowTex);
  gl.uniform1i(u.uShadowMap, 1);
  gl.disable(gl.BLEND);
  const opaque = [...statics.filter((i) => !i.transparent), ...dyn.items.filter((i) => !i.transparent)];
  const transparent = [...statics.filter((i) => i.transparent), ...dyn.items.filter((i) => i.transparent)];
  for (const it of opaque) drawItem(it);
  for (const s of dyn.strips) drawStrip(gl, s.points, s.width, s.color);
  // transparents: clouds billboarded, mini kites, then dust
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);
  for (const it of transparent) drawItem(it);
  for (const cl of R3.clouds) {
    const cx = cl.x + Math.sin(G.animT * cl.speed + cl.z) * 1.4;
    const ry = Math.atan2(cam.eye[0] - cx, cam.eye[2] - cl.z);
    drawItem(item(R3.mesh.plane, { tex: R3.tex.cloud, texAlpha: 1, color: [1, 0.96, 0.9], emissive: 0.85, alpha: cl.alpha, x: cx, y: cl.y, z: cl.z, ry, sx: cl.w, sy: cl.w * 0.42, ds: true, transparent: true }));
  }
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.useProgram(R3.prog.points.p);
  gl.uniformMatrix4fv(R3.prog.points.uni.uView, false, cam.view);
  gl.uniformMatrix4fv(R3.prog.points.uni.uProj, false, cam.proj);
  gl.uniform1f(R3.prog.points.uni.uTime, G.animT);
  gl.bindVertexArray(R3.pointsVao);
  gl.drawArrays(gl.POINTS, 0, R3.pointsCount);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  // post pass: depth of field, warm grade, vignette, grain
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, R3.W, R3.H);
  gl.disable(gl.DEPTH_TEST);
  gl.useProgram(R3.prog.post.p);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, R3.colorTex);
  gl.uniform1i(R3.prog.post.uni.uColor, 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, R3.depthTex);
  gl.uniform1i(R3.prog.post.uni.uDepth, 1);
  gl.uniform1f(R3.prog.post.uni.uTime, G.animT);
  gl.uniform1f(R3.prog.post.uni.uNear, CAM.near);
  gl.uniform1f(R3.prog.post.uni.uFar, CAM.far);
  gl.uniform1f(R3.prog.post.uni.uFocus, 24.5);
  gl.uniform2f(R3.prog.post.uni.uRes, R3.W, R3.H);
  gl.bindVertexArray(R3.quadVao);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return true;
}
