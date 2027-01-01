// World: noise, terrain height, airports, sky, and every shader that shares the same light and haze.
import * as THREE from 'three';
import { EARTH, start as earthStart, height as eh, runwayAt as erw, Mask, Aerial } from './earth.js';
{ const t = document.getElementById?.('loadt'); await earthStart(async s => { if (t) t.textContent = s; await new Promise(r => setTimeout(r, 0)); }); }
export { EARTH };

/* ---------- noise ---------- */
const P = new Uint8Array(512);
{ let s = 90210; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const a = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const GX = [], GY = []; for (let i = 0; i < 16; i++) { GX.push(Math.cos(i * Math.PI / 8)); GY.push(Math.sin(i * Math.PI / 8)); }
// gradient noise, about -1..1; per > 0 makes it tile
export function noise(x, y, per = 0) {
  let X = Math.floor(x), Y = Math.floor(y); const fx = x - X, fy = y - Y;
  let X1 = X + 1, Y1 = Y + 1;
  if (per) { X = ((X % per) + per) % per; Y = ((Y % per) + per) % per; X1 = (X + 1) % per; Y1 = (Y + 1) % per; }
  X &= 255; Y &= 255; X1 &= 255; Y1 &= 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = P[P[X] + Y] & 15, b = P[P[X1] + Y] & 15, c = P[P[X] + Y1] & 15, d = P[P[X1] + Y1] & 15;
  const n0 = GX[a] * fx + GY[a] * fy, n1 = GX[b] * (fx - 1) + GY[b] * fy;
  const n2 = GX[c] * fx + GY[c] * (fy - 1), n3 = GX[d] * (fx - 1) + GY[d] * (fy - 1);
  return (n0 + (n1 - n0) * u + (n2 - n0) * v + (n0 - n1 - n2 + n3) * u * v) * 1.5;
}
const fbm = (x, y, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.3; y = y * 2.03 - 9.1; a *= .5; } return s; };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

/* ---------- terrain ---------- */
function rawHeight(x, z) {
  const c = fbm(x / 21000 + 3.1, z / 21000 + 1.7, 4) + .17;
  const land = smooth(-.1, .12, c);
  if (land <= 0) return -60 + 40 * c;
  const m = smooth(-.02, .5, noise(x / 24000 + 40.2, z / 24000 - 8.4) + .15 * noise(x / 6000, z / 6000)) * smooth(0, .3, c);
  let h = 14 + c * 120 + fbm(x / 2600, z / 2600, 4) * 110 * smooth(0, .3, c);
  if (m > 0) {
    let s = 0, a = .55, w = 1, px = x / 8200, pz = z / 8200;
    for (let i = 0; i < 7; i++) { let n = 1 - Math.abs(noise(px, pz)); n *= n * w; w = clamp(n * 1.7, 0, 1); s += n * a; a *= .48; px = px * 2.07 + 5.2; pz = pz * 2.07 + 1.3; }
    h += m * s * s * 3000;
  }
  return lerp(-60 + 40 * c, h, land);
}
export const airports = [];
// put each airport on the flattest clear approach near the place it is wanted
const WANT = [['Harbour Field', 'HBF', 0, 0], ['Stonebridge', 'STB', 15000, -13000], ['Pinewood', 'PNW', -17000, 9000], ['Lakeside', 'LKS', 6000, 21000]];
for (const [name, code, wx, wz] of EARTH.on ? [] : WANT) {
  let best = null;
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
    const x = wx + i * 1000, z = wz + j * 1000, e = rawHeight(x, z);
    if (e < 8 || e > 420) continue;
    let bad = Math.hypot(i, j) * 4;
    for (let d = -7000; d <= 7000; d += 500) { const over = rawHeight(x, z + d) - e, k = Math.max(0, Math.abs(d) - 1200) * .03;
      bad += Math.max(0, over - k) * 1.5 + (Math.abs(d) < 1500 ? Math.abs(over) * .3 : 0);
      bad += Math.max(0, rawHeight(x - 1800, z + d) - e - 180) * .7; }
    if (!best || bad < best.bad) best = { bad, x, z, e };
  }
  if (!best) best = { x: wx, z: wz, e: 30 };
  airports.push({ name, code, x: best.x, z: best.z, e: Math.round(best.e) });
}
const baseHeight = (x, z) => { let h = rawHeight(x, z); for (const a of airports) { const dx = Math.max(0, Math.abs(x - a.x - 90) - 330), dz = Math.max(0, Math.abs(z - a.z) - 1250); if (dx > 1600 || dz > 1600) continue; h = lerp(a.e, h, smooth(0, 1500, Math.hypot(dx, dz))); } return h; };
// towns: flat ground with a street grid every 80 m. The first one is the city.
export const BLOCK = 80, towns = [];
{ const spots = EARTH.on ? [] : airports.map((a, i) => [a, i ? 240 : 560]).concat([[airports[1], 320], [airports[3], 240]]);
  for (const [a, half] of spots) { let best = null; for (let k = 0; k < 220; k++) { const an = k * 2.39996, d = 1900 + half + (k % 44) * 75, x = Math.round(a.x + Math.cos(an) * d), z = Math.round(a.z + Math.sin(an) * d); if (Math.abs(x - a.x) < 1100 + half || towns.some(t => Math.hypot(t.x - x, t.z - z) < t.half + half + 900)) continue; let lo = 1e9, hi = -1e9, sum = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const h = baseHeight(x + i * half * .55, z + j * half * .55); lo = Math.min(lo, h); hi = Math.max(hi, h); sum += h; } if (lo < 4) continue; const s = hi - lo + d * .004; if (!best || s < best.s) best = { s, x, z, half, e: Math.round(sum / 25) }; } if (best) towns.push({ x: best.x, z: best.z, half, e: best.e, city: half > 500 }); } }
while (towns.length < 6) towns.push({ x: 9e5, z: 9e5, half: 1, e: 0, none: true });
const townHeight = (x, z) => { let h = baseHeight(x, z); for (const t of towns) { const dx = Math.max(0, Math.abs(x - t.x) - t.half - 40), dz = Math.max(0, Math.abs(z - t.z) - t.half - 40); if (dx > 420 || dz > 420) continue; h = lerp(t.e, h, smooth(0, 400, Math.hypot(dx, dz))); } return h; };
/* ---------- roads: cheapest path over the land between every town and airport ---------- */
export const roads = []; const CELL = 64, cells = new Map(), ck = (i, j) => i * 65536 + j;
{ const nodes = [...airports.map(a => ({ x: a.x + 345, z: a.z + 90, e: a.e, ap: a, ports: [[345, 90]] })), ...towns.filter(t => !t.none).map(t => ({ x: t.x, z: t.z, e: t.e, t, ports: [[t.half, 0], [-t.half, 0], [0, t.half], [0, -t.half]] }))];
  const links = [], inT = new Set([0]); while (inT.size < nodes.length) { let b = null; for (const i of inT) nodes.forEach((n, j) => { if (inT.has(j)) return; const d = Math.hypot(n.x - nodes[i].x, n.z - nodes[i].z); if (!b || d < b[2]) b = [i, j, d]; }); links.push(b); inT.add(b[1]); }
  { const ex = []; nodes.forEach((a, i) => nodes.forEach((b, j) => { if (i < j && !links.some(l => l[0] === i && l[1] === j || l[0] === j && l[1] === i)) ex.push([i, j, Math.hypot(a.x - b.x, a.z - b.z)]); })); ex.sort((a, b) => a[2] - b[2]); links.push(...ex.filter(e => e[2] > 2500).slice(0, 2)); }
  const G = 160, hc = new Map(), H = (i, j) => { const k = ck(i + 9999, j + 9999); let h = hc.get(k); if (h === undefined) hc.set(k, h = townHeight(i * G, j * G)); return h; };
  const blocked = (x, z) => airports.some(a => Math.abs(x - a.x - 70) < 235 && Math.abs(z - a.z) < 1750) || towns.some(t => Math.abs(x - t.x) < t.half - 5 && Math.abs(z - t.z) < t.half - 5);
  for (const [a, b] of links) { const A = nodes[a], B = nodes[b], port = (n, m) => { if (n.ap) return [n.x, n.z, n.x + 120, n.z]; const p = n.ports.map(p => [n.x + p[0], n.z + p[1]]).sort((p, q) => Math.hypot(p[0] - m.x, p[1] - m.z) - Math.hypot(q[0] - m.x, q[1] - m.z))[0]; return [...p, p[0] + Math.sign(p[0] - n.x) * 130, p[1] + Math.sign(p[1] - n.z) * 130]; }; const p = port(A, B), q = port(B, A), s0 = [Math.round(p[2] / G), Math.round(p[3] / G)], g0 = [Math.round(q[2] / G), Math.round(q[3] / G)];
    const open = [], cost = new Map(), from = new Map(), push = (f, n) => { let i = open.length; open.push([f, n]); while (i) { const u = (i - 1) >> 1; if (open[u][0] <= f) break; open[i] = open[u]; i = u; } open[i] = [f, n]; }, pop = () => { const t = open[0], l = open.pop(); if (open.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[c][0] >= l[0]) break; open[i] = open[c]; i = c; } open[i] = l; } return t; }, K = n => ck(n[0] + 9999, n[1] + 9999); cost.set(K(s0), 0); push(0, s0); let end = null, it = 0;
    while (open.length && it++ < 60000) { const [, n] = pop(), k = K(n), c = cost.get(k); if (n[0] === g0[0] && n[1] === g0[1]) { end = n; break; } const h = H(...n); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { if (!i && !j) continue; const m = [n[0] + i, n[1] + j], L = Math.hypot(i, j); if (blocked(m[0] * G, m[1] * G) && !(m[0] === g0[0] && m[1] === g0[1])) continue; const hm = H(...m), sl = Math.abs(Math.max(hm, 5) - Math.max(h, 5)) / (L * G), w = L * (1 + sl * sl * 900 + (hm < 2 ? 5 : 0) + Math.max(0, hm - 500) * .004), nc = c + w, km = K(m); if (nc < (cost.get(km) ?? 1e9)) { cost.set(km, nc); from.set(km, n); push(nc + Math.hypot(m[0] - g0[0], m[1] - g0[1]), m); } } }
    if (!end) continue; let P = []; for (let n = end; n; n = from.get(K(n))) P.push([n[0] * G, n[1] * G]); P.reverse(); P = [[p[0], p[1]], [p[2], p[3]], ...P.slice(1, -1), [q[2], q[3]], [q[0], q[1]]]; for (let k = 0; k < 4; k++) { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) Q.push([P[i][0] * .75 + P[i + 1][0] * .25, P[i][1] * .75 + P[i + 1][1] * .25], [P[i][0] * .25 + P[i + 1][0] * .75, P[i][1] * .25 + P[i + 1][1] * .75]); Q.push(P.at(-1)); P = Q; }
    const R = [[...P[0]]]; let ac = 0; for (let i = 1; i < P.length; i++) { let [x, z] = P[i - 1]; const dx = P[i][0] - x, dz = P[i][1] - z, L = Math.hypot(dx, dz); let d = 12 - ac; while (d <= L) { R.push([x + dx * d / L, z + dz * d / L]); d += 12; } ac = L - (d - 12); } R.push([...P.at(-1)]);
    let y = R.map(([x, z]) => Math.max(townHeight(x, z), 6.5)); const n = y.length; for (let k = 0; k < 3; k++) { const S = [0]; for (const v of y) S.push(S.at(-1) + v); y = y.map((_, i) => { const w = Math.min(14, i, n - 1 - i); return (S[i + w + 1] - S[i - w]) / (2 * w + 1); }); } y[0] = A.e; y[n - 1] = B.e; for (let i = 1; i < 10; i++) { y[i] = lerp(A.e, y[i], i / 10); y[n - 1 - i] = lerp(B.e, y[n - 1 - i], i / 10); }
    const rd = { pts: R.map((q, i) => [q[0], y[i], q[1]]), a: A, b: B, id: roads.length }; roads.push(rd); for (let i = 0; i < n - 1; i++) { const u = rd.pts[i], v = rd.pts[i + 1], x0 = Math.floor((Math.min(u[0], v[0]) - 46) / CELL), x1 = Math.floor((Math.max(u[0], v[0]) + 46) / CELL), z0 = Math.floor((Math.min(u[2], v[2]) - 46) / CELL), z1 = Math.floor((Math.max(u[2], v[2]) + 46) / CELL); for (let X = x0; X <= x1; X++) for (let Z = z0; Z <= z1; Z++) { const k = ck(X + 9999, Z + 9999); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(u, v); } } } }
const RD = { d: 1e9, y: 0 };
if (EARTH.on) airports.push(...EARTH.airports); else for (const a of airports) Object.assign(a, { h: 0, c: 1, s: 0, len: 1800, w: 46 });
// add a strip of road that was built later; points are [x, y, z, half width, speed]
export function addStrip(P) { for (let i = 0; i < P.length - 1; i++) { const u = P[i], v = P[i + 1], x0 = Math.floor((Math.min(u[0], v[0]) - 14) / CELL), x1 = Math.floor((Math.max(u[0], v[0]) + 14) / CELL), z0 = Math.floor((Math.min(u[2], v[2]) - 14) / CELL), z1 = Math.floor((Math.max(u[2], v[2]) + 14) / CELL); for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) { const k = ck(a + 9999, b + 9999); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(u, v); } } }
export const inFrame = (a, x, z) => [(x - a.x) * a.c + (z - a.z) * a.s, -(x - a.x) * a.s + (z - a.z) * a.c], outFrame = (a, lx, lz) => [a.x + lx * a.c - lz * a.s, a.z + lx * a.s + lz * a.c];
export const runwayAt = (x, z) => { if (EARTH.on) return erw(x, z); for (const a of airports) if (Math.abs(x - a.x) < 23 && Math.abs(z - a.z) < 905) return { a, lx: x - a.x, lz: z - a.z }; return null; };
export const mask = EARTH.on ? new Mask((c, x, z, half) => { const t = U.eM.value; t.image = c; t.needsUpdate = true; U.eMc.value.set(x, z, half); }) : null;
export const wet = (x, z) => EARTH.on ? (mask.at(x, z)?.[0] > 128) : height(x, z) < -.9;
export function roadAt(x, z) { RD.d = 1e9; RD.w = RD.v = undefined; const c = cells.get(ck(Math.floor(x / CELL) + 9999, Math.floor(z / CELL) + 9999)); if (!c) return RD; for (let i = 0; i < c.length; i += 2) { const a = c[i], b = c[i + 1], ex = b[0] - a[0], ez = b[2] - a[2], t = clamp(((x - a[0]) * ex + (z - a[2]) * ez) / (ex * ex + ez * ez || 1), 0, 1), d = Math.hypot(x - a[0] - ex * t, z - a[2] - ez * t); if (d < RD.d) { RD.d = d; RD.w = a[3]; RD.v = a[4]; RD.y = a[1] + (b[1] - a[1]) * t; } } return RD; }
export const inTown = (x, z, m = 0) => towns.find(t => Math.abs(x - t.x) < t.half + m && Math.abs(z - t.z) < t.half + m);
export function height(x, z) { if (EARTH.on) return eh(x, z); let h = townHeight(x, z); const r = roadAt(x, z); if (r.d < 46 && h > r.y - 7 && h > .5) h = lerp(r.y - .06, h, smooth(7, 45, r.d)); return h; }
export const ground = (x, z) => Math.max(0, height(x, z));
// the surface wheels touch: land, or a road or bridge deck above it
export function surface(x, z, y = 1e9) { const h = height(x, z), r = roadAt(x, z); return r.d < (r.w || 5.2) && y > r.y - 2.5 ? Math.max(h, r.y + .02) : Math.max(h, 0); }
export function forest(x, z, h) {
  if (EARTH.on) { const m = mask.at(x, z); if (!m || m[0] > 60) return 0; const rd = roadAt(x, z); if (rd.d < (rd.w || 4) + 2.5) return 0; return m[1] > 200 ? .8 : m[1] > 60 ? .3 : m[2] > 60 ? .25 : .05; }
  if (h < 6 || h > 1250) return 0; const rd = roadAt(x, z).d; if (rd < 11 || inTown(x, z, 25)) return 0;
  let f = smooth(-.05, .18, fbm(x / 1500 + 9, z / 1500, 3) + smooth(150, 500, h) * .22 - smooth(950, 1250, h) * .6) * smooth(11, 30, rd);
  for (const a of airports) { const d = Math.hypot(Math.max(0, Math.abs(x - a.x - 60) - 300), Math.max(0, Math.abs(z - a.z) - 1500)); f *= smooth(0, 200, d); }
  return f;
}

/* ---------- sky: single scattering, worked out once per time of day ---------- */
const BR = [5.8e-6, 13.5e-6, 33.1e-6], BM = 5e-6, BO = [.65e-6, 1.88e-6, .085e-6];
const HR = 8000, HM = 1200, RE = 6371e3, RA = 6451e3, E0 = 20;
function depthTo(h, mu) { // optical depth from height h to space
  const r = RE + h, b = r * mu, disc = b * b - r * r + RA * RA; if (b * b - r * r + RE * RE > 0 && mu < 0) return null;
  const L = -b + Math.sqrt(disc), n = 10; let R = 0, M = 0;
  for (let i = 0; i < n; i++) { const t0 = (i / n) ** 2 * L, t1 = ((i + 1) / n) ** 2 * L, t = (t0 + t1) / 2, y = Math.sqrt(r * r + t * t + 2 * b * t) - RE; R += Math.exp(-y / HR) * (t1 - t0); M += Math.exp(-y / HM) * (t1 - t0); }
  return [R, M];
}
const LW = 96, LH = 64;
const lutData = new Uint16Array(LW * LH * 4);
export const skyTex = new THREE.DataTexture(lutData, LW, LH, THREE.RGBAFormat, THREE.HalfFloatType);
skyTex.minFilter = skyTex.magFilter = THREE.LinearFilter;
const noiseSize = 512, nd = new Uint8Array(noiseSize * noiseSize * 4);
{ const tf = (u, v, p, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(u * p, v * p, p); p *= 2; a *= .5; } return s; };
  const r = rng(7);
  for (let j = 0; j < noiseSize; j++) for (let i = 0; i < noiseSize; i++) { const u = i / noiseSize, v = j / noiseSize, k = (j * noiseSize + i) * 4;
    nd[k] = clamp(tf(u, v, 4, 6) * 190 + 128, 0, 255); nd[k + 1] = clamp(tf(u + .3, v + .7, 16, 4) * 190 + 128, 0, 255);
    nd[k + 2] = clamp(tf(u + .6, v + .1, 64, 2) * 210 + 128, 0, 255); nd[k + 3] = r() * 255; } }
export const noiseTex = new THREE.DataTexture(nd, noiseSize, noiseSize, THREE.RGBAFormat);
noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.magFilter = THREE.LinearFilter;
noiseTex.generateMipmaps = true; noiseTex.anisotropy = 8; noiseTex.needsUpdate = true;

function etex(rgb) { const t = new THREE.Texture(Object.assign(document.createElement('canvas'), { width: rgb ? 2048 : 1024, height: rgb ? 2048 : 1024 })); t.flipY = false; t.anisotropy = rgb ? 8 : 1; if (rgb) t.colorSpace = THREE.SRGBColorSpace; else t.minFilter = THREE.LinearFilter; t.generateMipmaps = rgb; return t; }
export const U = { // shared by every material
  sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, amb: { value: new THREE.Color() },
  skyT: { value: skyTex }, nT: { value: noiseTex }, camP: { value: new THREE.Vector3() }, haze: { value: 2.2e-5 }, time: { value: 0 },
  cover: { value: .4 }, cBase: { value: 1300 }, cTop: { value: 2300 }, cOff: { value: new THREE.Vector2() }, night: { value: 0 },
  treeR: { value: 3200 },
  gT: { value: null }, sunSh: { value: null }, sunM: { value: new THREE.Matrix4() }, sunOn: { value: 0 }, tw: { value: towns.map(t => new THREE.Vector4(t.x, t.z, t.none ? -99 : t.half, t.city ? 1 : 0)) },
  ap: { value: EARTH.on ? [1, 2, 3, 4].map(i => new THREE.Vector3(9e5 * i, 0, 9e5)) : airports.map(a => new THREE.Vector3(a.x, a.e, a.z)) },
  eT: { value: [0, 1, 2].map(() => etex(true)) }, eC: { value: [0, 1, 2].map(() => new THREE.Vector3(9e6, 9e6, 1)) }, eM: { value: etex(false) }, eMc: { value: new THREE.Vector3(9e6, 9e6, 1) }, eR: { value: new THREE.Vector2(Math.cos(EARTH.rot), Math.sin(EARTH.rot)) },
};
export function setSun(elev, azim) {
  const sd = U.sunDir.value.set(Math.cos(elev) * Math.sin(azim), Math.sin(elev), -Math.cos(elev) * Math.cos(azim));
  const night = smooth(.02, -.16, elev); U.night.value = night;
  const S = Math.sin(elev), g = .78, avg = [0, 0, 0]; let wsum = 0;
  const sunOD = []; for (let k = 0; k < 24; k++) sunOD.push(null);
  for (let j = 0; j < LH; j++) {
    const e = (j / (LH - 1)) ** 2 * Math.PI / 2, mu = Math.sin(e), ce = Math.cos(e), r0 = RE + 300;
    const L = -r0 * mu + Math.sqrt(r0 * r0 * mu * mu - r0 * r0 + RA * RA), N = 18;
    for (let i = 0; i < LW; i++) {
      const az = i / (LW - 1) * Math.PI, cs = ce * Math.cos(elev) * Math.cos(az) + mu * S;
      const pr = .0597 * (1 + cs * cs), pm = .0796 * (1 - g * g) / Math.pow(1 + g * g - 2 * g * cs, 1.5);
      let R = 0, M = 0; const c = [0, 0, 0];
      for (let s = 0; s < N; s++) {
        const t0 = (s / N) ** 2 * L, t1 = ((s + 1) / N) ** 2 * L, t = (t0 + t1) / 2, dt = t1 - t0;
        const px = t * ce * Math.cos(az), pz = t * ce * Math.sin(az), py = r0 + t * mu, pr_ = Math.hypot(px, py, pz), y = pr_ - RE;
        const dR = Math.exp(-y / HR) * dt, dM = Math.exp(-y / HM) * dt; R += dR; M += dM;
        const od = depthTo(Math.max(y, 0), (px * Math.cos(elev) + py * S) / pr_);
        for (let q = 0; q < 3; q++) {
          const tv = BR[q] * (R - dR / 2) + BM * 1.1 * (M - dM / 2) + BO[q] * (R - dR / 2);
          const ms = Math.exp(-tv * .6) * (BR[q] * dR + BM * dM) * .028 * smooth(-.12, .25, S); // light that has bounced more than once
          c[q] += ms; if (od) c[q] += Math.exp(-tv - BR[q] * od[0] - BM * 1.1 * od[1] - BO[q] * od[0]) * (BR[q] * pr * dR + BM * pm * dM);
        }
      }
      const k = (j * LW + i) * 4, w = mu * ce * Math.sqrt(e + .001);
      c[0] += .00035 * night; c[1] += .00055 * night; c[2] += .0011 * night;
      for (let q = 0; q < 3; q++) { c[q] *= E0; avg[q] += c[q] * w; lutData[k + q] = THREE.DataUtils.toHalfFloat(c[q]); }
      lutData[k + 3] = 15360; wsum += w;
    }
  }
  skyTex.needsUpdate = true;
  const od = depthTo(200, S), sc = [0, 1, 2].map(q => od ? E0 * Math.exp(-(BR[q] + BO[q]) * od[0] - BM * 1.1 * od[1]) * smooth(-.01, .02, elev) : 0);
  if (!od || sc[0] < .05) { U.sunCol.value.setRGB(.02, .03, .05); if (elev < -.03) sd.set(.3, .8, .4).normalize(); } else U.sunCol.value.setRGB(...sc);
  { const A = avg.map(v => v / wsum), L = A[0] * .25 + A[1] * .6 + A[2] * .15; U.amb.value.setRGB(...A.map(v => (v * .5 + L * .5) * 1.5)); } // light that has bounced around more than once is stronger and less blue
  return { elev };
}

/* ---------- shared shader code ---------- */
export const GL = `
uniform vec3 sunDir, sunCol, amb, camP; uniform sampler2D skyT, nT; uniform float haze, time, cover, cBase, cTop, night; uniform vec2 cOff;
vec3 sky(vec3 d){ vec2 s=normalize(sunDir.xz+1e-5), h=normalize(d.xz+1e-5); float u=acos(clamp(dot(s,h),-1.,1.))/3.14159265, v=sqrt(asin(clamp(d.y,0.,1.))/1.5707963);
  return texture(skyT, vec2(mix(.5/96.,1.-.5/96.,u), mix(.5/64.,1.-.5/64.,v))).rgb; }
vec3 hazeT(float L, float y){ float b=haze*mix(1.,.35,clamp(y/4000.,0.,1.)); return exp(-L*b*vec3(.55,.85,1.35))*exp(-pow(L/52000.,4.)); }
vec3 aerial(vec3 c, vec3 w){ vec3 d=w-camP; float L=length(d); d/=L; vec3 T=hazeT(L,.5*(w.y+camP.y)); return c*T+sky(normalize(vec3(d.x,max(d.y,.015),d.z)))*(1.-T); }
float cloudMap(vec2 p){ p=(p+cOff)/26000.; float a=texture(nT,p).r*.72+texture(nT,p*3.1+.37).r*.28; float lo=mix(.66,.28,cover); return smoothstep(lo,lo+.17,a); }
float cloudShade(vec3 w){ if(sunDir.y<.02) return 1.; vec3 q=w+sunDir*max(0.,(cBase+250.-w.y)/max(sunDir.y,.12)); return w.y>cBase+250.?1.:1.-.78*cloudMap(q.xz); }
`;
// a much cheaper way to light surfaces, used by the Fastest picture setting
{ const C = THREE.ShaderChunk, cut = (k, fn, body) => { const i = C[k].indexOf(fn); if (i < 0) throw Error('shader part missing: ' + fn); const j = C[k].indexOf('{', i) + 1; C[k] = C[k].slice(0, j) + '\n#ifdef FASTLIT\n' + body + '\n#else\n' + C[k].slice(j).replace(/\n\}/, '\n#endif\n}'); };
  cut('lights_physical_pars_fragment', 'void RE_Direct_Physical', 'float nl_=saturate(dot(geometryNormal,directLight.direction)); vec3 hv_=normalize(directLight.direction+geometryViewDir); float g_=1.-material.roughness; reflectedLight.directDiffuse+=nl_*directLight.color*BRDF_Lambert(material.diffuseColor); reflectedLight.directSpecular+=nl_*directLight.color*material.specularColor*g_*g_*pow(saturate(dot(geometryNormal,hv_)),8.+g_*120.)*.6;');
  cut('lights_physical_pars_fragment', 'void RE_IndirectSpecular_Physical', 'reflectedLight.indirectSpecular+=radiance*mix(material.specularColor,vec3(1.),.35*pow(1.-saturate(dot(geometryNormal,geometryViewDir)),4.)*(1.-material.roughness)); reflectedLight.indirectDiffuse+=material.diffuseColor*irradiance*RECIPROCAL_PI;');
  C.lights_fragment_maps = C.lights_fragment_maps.replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', '#ifdef FASTLIT\nif(material.roughness<.45) radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);\n#else\nradiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );\n#endif').replace('clearcoatRadiance += getIBLRadiance(', '#ifndef FASTLIT\nclearcoatRadiance += getIBLRadiance(').replace('material.clearcoatRoughness );', 'material.clearcoatRoughness );\n#endif'); }
export const FAST = { on: false }; export const fastLit = m => { if (!m || !/Standard|Physical/.test(m.type) || !!m.defines?.FASTLIT === FAST.on) return; m.defines = { ...m.defines }; if (FAST.on) m.defines.FASTLIT = 1; else delete m.defines.FASTLIT; m.needsUpdate = true; };
const LFB = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= cloudShade(vW);');
// give a built-in material the same haze and cloud shade
export function dress(m, extraVert = '') {
  m.fog = false; const old = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { old && old.call(m, s, r);
    for (const k of ['sunDir', 'sunCol', 'amb', 'camP', 'skyT', 'nT', 'haze', 'time', 'cover', 'cBase', 'cTop', 'night', 'cOff', 'treeR']) s.uniforms[k] = U[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform vec3 camP; uniform float treeR, time;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + extraVert)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp_=instanceMatrix*wp_;\n#endif\nvW=(modelMatrix*wp_).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', LFB).replace('#include <common>', '#include <common>\nvarying vec3 vW;\n' + GL)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=aerial(gl_FragColor.rgb,vW);');
  };
  return m;
}

/* ---------- ground material: land, farms, forest, sea and runways in one surface ---------- */
export const groundMat = new THREE.ShaderMaterial({
  uniforms: U, defines: EARTH.on ? { EARTH: 1 } : {}, vertexShader: `attribute vec3 dat; varying vec3 vW, vN, vD; void main(){ vD=dat; vN=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: '#include <packing>\n' + GL + `
varying vec3 vW, vN, vD; uniform sampler2D sunSh; uniform mat4 sunM; uniform float sunOn; uniform vec3 ap[4]; uniform vec4 tw[6]; uniform highp sampler2DArray gT;
#ifdef EARTH
uniform sampler2D eT[3], eM; uniform vec3 eC[3], eMc; uniform vec2 eR; vec2 eq(vec2 p, vec3 c){ vec2 q=p-c.xy; return vec2(q.x*eR.x-q.y*eR.y,q.y*eR.x+q.x*eR.y)/c.z; } float ein(vec2 q,float a){ vec2 e=abs(q); return 1.-smoothstep(a,.985,max(e.x,e.y)); }
#endif
vec3 ph(float k, vec2 p, float s){ return texture(gT,vec3(p/s,k)).rgb*2.857; }
vec3 ph2(float k, vec2 p, float s, float m){ vec2 r=mat2(.8,-.6,.6,.8)*p; return mix(ph(k,p,s),ph(k,r+17.,s*1.37),m); }
float box(vec2 p, vec2 c, vec2 h, float aa){ vec2 d=abs(p-c)-h; return (1.-smoothstep(-aa,aa,d.x))*(1.-smoothstep(-aa,aa,d.y)); }
float seg(vec2 p, vec2 a, vec2 b, float w, float aa){ vec2 q=p-a,e=b-a; float d=length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.)); return 1.-smoothstep(w-aa,w+aa,d); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){
  vec3 N=normalize(vN), V=camP-vW; float L=length(V); V/=L; vec2 p=vW.xz; float h=vD.x;
  vec4 a=texture(nT,p/5200.), b=texture(nT,p/830.), c=texture(nT,p/97.), d=texture(nT,p/9.);
  float near=exp(-L/260.), mid=exp(-L/2500.); vec3 col; float spec=0.;
  float sh=cloudShade(vW);
  if(sunOn>.5){ vec4 s=sunM*vec4(vW+N*.15,1.); if(all(greaterThan(s.xy,vec2(.005)))&&all(lessThan(s.xy,vec2(.995)))&&s.z<1.){ float k=0.; for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) k+=step(s.z-.00016,unpackRGBAToDepth(texture(sunSh,s.xy+vec2(i,j)/2048.))); vec2 e=abs(s.xy-.5)*2.; sh*=mix(1.,k/9.,1.-smoothstep(.85,.99,max(e.x,e.y))); } }
  float shore=h+(c.r-.5)*.8;
#ifdef EARTH
  vec2 mq=eq(p,eMc); if(max(abs(mq.x),abs(mq.y))<.99){ vec3 mk=texture(eM,mq*.5+.5).rgb; shore=mk.r>.5?-1.:1.; if(mk.r>.5) h=-9.; } else shore=h<-2.5?-1.:1.;
#endif
  if(shore<0.){ // sea
    float fd=1./(1.+L*.0012);
    vec2 w1=texture(nT,p/61.+time*.011).rg-.5, w2=texture(nT,p.yx/23.-time*.017).gb-.5, w3=texture(nT,p/340.-time*.003).rg-.5;
    vec3 n=normalize(vec3((w1.x+w2.x*.6)*fd*.42+w3.x*.12,1.,(w1.y+w2.y*.6)*fd*.42+w3.y*.12));
    float F=.02+.98*pow(1.-max(dot(n,V),0.),5.); F=min(F,.75); vec3 R=reflect(-V,n); R.y=abs(R.y)+.02;
    float dep=clamp(-h/22.,0.,1.); vec3 body=mix(vec3(.035,.13,.13),vec3(.006,.03,.055),sqrt(dep));
    col=body*(amb*.9+sunCol*max(sunDir.y,0.)*sh/3.14159*.9);
    vec3 H=normalize(sunDir+V); float ro=mix(.10,.05,fd), nh=max(dot(n,H),0.), a2=ro*ro; float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.));
    col=mix(col,sky(normalize(R)),F)+sunCol*sh*min(D*.25,14.)*F*step(0.,sunDir.y)*max(sunDir.y*2.,.25);
    float foam=smoothstep(-2.2,-.1,shore+sin(time*.7+c.g*9.)*.5)*smoothstep(.42,.62,c.b+d.r*.25); col=mix(col,(amb+sunCol*sh*.25)*.8,foam*.75);
    gl_FragColor=vec4(aerial(col,vW),1.); return;
  }
  float slope=1.-N.y;
#ifdef EARTH
  float sn=0.; col=vec3(.07,.085,.045); { vec2 q=eq(p,eC[2]); vec2 dx=dFdx(q)*.5, dy=dFdy(q)*.5; col=mix(col,textureGrad(eT[2],q*.5+.5,dx,dy).rgb,ein(q,.9)); q=eq(p,eC[1]); dx=dFdx(q)*.5; dy=dFdy(q)*.5; col=mix(col,textureGrad(eT[1],q*.5+.5,dx,dy).rgb,ein(q,.85)); q=eq(p,eC[0]); dx=dFdx(q)*.5; dy=dFdy(q)*.5; col=mix(col,textureGrad(eT[0],q*.5+.5,dx,dy).rgb,ein(q,.8)); }
  { float g=smoothstep(.0,.03,col.g-max(col.r,col.b)*.96); vec3 dt=mix(mix(ph2(7.,p,6.,c.r),ph2(5.,p,7.,c.r),.4),ph2(0.,p,6.,c.r),g); dt=mix(dt,ph(g>.5?0.:7.,p,1.7),.4*near); float lk=dot(dt,vec3(.33)); col=col*mix(1.,lk,exp(-L/220.)*.85)*1.12; float fo=smoothstep(.25,.6,vD.y); col=mix(col,col*vec3(.72,.8,.66),fo*.6); }
#else
  vec3 grass=mix(vec3(.052,.085,.022),vec3(.125,.125,.045),smoothstep(.3,.7,a.r*.6+b.g*.4)); grass*=.72+.56*b.b*.5+.5*c.g*.5+(d.r-.5)*.5*near;
  float gm=b.g; vec3 pg=mix(vec3(1.),ph2(mix(0.,0.,0.),p,7.,smoothstep(.4,.6,c.r)),mix(.35,1.,mid)*exp(-L/900.)); grass*=mix(pg,ph2(1.,p,9.,c.g),smoothstep(.45,.75,a.r)*.6); col=grass;
  float flat_=(1.-smoothstep(.006,.03,slope))*smoothstep(5.,14.,h)*(1.-smoothstep(260.,380.,h)); float farm=flat_*smoothstep(.45,.53,texture(nT,p/19000.+.2).g*.5+a.g*.5)*vD.z;
  if(farm>.01){ // patchwork fields with hedges
    float an=floor(texture(nT,floor(p/2100.)/37.).a*6.)*.52; mat2 R=mat2(cos(an),-sin(an),sin(an),cos(an)); vec2 q=R*p/vec2(310.,205.); q.x+=.5*mod(floor(q.y),2.)+hash(vec2(floor(q.y),3.))*.4;
    vec2 id=floor(q), f=fract(q); float r=hash(id), r2=hash(id+9.);
    vec3 crop=r<.28?vec3(.062,.115,.024):r<.5?vec3(.21,.175,.066):r<.66?vec3(.115,.077,.046):r<.86?vec3(.085,.125,.035):vec3(.25,.225,.05);
    vec2 e=min(f,1.-f)*vec2(310.,205.); float fw=max(1.,L*.0015);
    crop*=.85+.3*r2+.25*(c.r-.5); crop*=mix(vec3(1.),r>.5&&r<.66?ph2(2.,p,8.,c.g):ph2(9.,p,6.,c.g),exp(-L/700.)); crop*=1.-.16*mid*step(.5,fract((r2>.5?f.x*310.:f.y*205.)/7.)); col=mix(col,crop,farm);
    float hedge=1.-smoothstep(2.,3.5+fw,min(e.x,e.y)); col=mix(col,vec3(.022,.042,.012),hedge*farm*.85);
  }
  float fo=smoothstep(.25,.6,vD.y+(c.g-.5)*.5); vec3 wood=mix(vec3(.02,.042,.014),vec3(.045,.07,.02),b.r)*(.55+.9*c.b*mix(d.g+.5,1.,1.-mid)); col=mix(col,wood,fo);
  vec3 rock=mix(vec3(.14,.125,.11),vec3(.25,.235,.215),c.r*.6+b.b*.4)*(.72+.5*texture(nT,vec2(vW.y/70.+b.r*.5,(p.x+p.y)/900.)).g);
  float rk=smoothstep(.16,.34,slope+(b.g-.5)*.22+smoothstep(900.,1700.,h)*.12); rock*=mix(vec3(1.),ph2(3.,vec2(p.x+p.y*.6,vW.y*1.3+p.y*.4),38.,b.r),exp(-L/5000.))*mix(vec3(1.),ph(3.,vec2(p.x-p.y*.5,vW.y+p.y*.5),7.),near); col=mix(col,rock,rk);
  float sn=smoothstep(1350.,1700.,h+(b.r-.5)*700.+(c.r-.5)*160.)*(1.-smoothstep(.34,.55,slope)); col=mix(col,vec3(.82,.85,.9)*mix(vec3(1.),ph(6.,p,60.),.35*exp(-L/4000.)),sn);
  col=mix(vec3(.36,.31,.21)*(.85+.3*c.r)*mix(vec3(1.),ph(5.,p,9.),mid),col,smoothstep(1.,4.5,h+(b.g-.5)*3.));
  for(int i=0;i<6;i++){ vec2 q=p-tw[i].xy; float H=tw[i].z, m=max(abs(q.x),abs(q.y)); if(m>H+30.) continue; bool city=tw[i].w>.5; float aa=max(.06,L*.0008), sw=city?7.:4.2;
    float in_=1.-smoothstep(H+8.,H+12.,m); vec2 d2=abs(mod(q+40.,80.)-40.); float ds=min(d2.x,d2.y); vec2 cell=floor((q+40.)/80.); vec2 f=mod(q+40.,80.)-40.;
    vec3 yard=vec3(.085,.12,.04)*(.8+.5*c.g)*ph2(0.,p,6.,c.r), pave=vec3(.23,.22,.21)*ph2(8.,p,7.,c.r); float hs=hash(floor(q/80.)+3.); vec3 blk=city?(hs>.86?yard:mix(pave,vec3(.16)*ph(7.,p,9.),step(.5,hs)*.7)):mix(yard,pave,step(abs(mod(q.x,20.)-10.),1.6)*step(min(abs(mod(q.y+40.,80.)-40.),99.),16.));
    col=mix(col,blk,in_); col=mix(col,pave*1.15,in_*(1.-smoothstep(sw+2.6-aa,sw+2.6+aa,ds))); float st=1.-smoothstep(sw-aa,sw+aa,ds); vec3 as=vec3(.07,.07,.073)*ph2(7.,p,6.,c.r)*(.85+.3*c.g); col=mix(col,as,in_*st);
    float x=step(max(d2.x,d2.y),sw+6.); bool ns=d2.x<d2.y; float al=ns?q.y:q.x, ac=ns?d2.x:d2.y; float ln=(1.-smoothstep(.07,.07+aa,ac))*step(fract(al/6.),.5)*(1.-x); float o=max(d2.x,d2.y); ln=max(ln,step(sw+1.,o)*step(o,sw+4.)*step(ac,sw-.4)*step(.5,fract(ac/1.1))); ln=max(ln,step(sw+5.,o)*step(o,sw+5.5)*step(ac,sw-.3)); col=mix(col,vec3(.6),in_*st*ln*min(1.,.2/aa+.15)*.9); }
  vec3 gl=vec3(0.);
  for(int i=0;i<4;i++){ vec2 q=p-ap[i].xz; if(abs(q.x-60.)>330.||abs(q.y)>1300.) continue; float aa=max(.06,L*.0009);
    float lawn=box(q,vec2(90.,0.),vec2(300.,1150.),60.); vec3 gr=vec3(.075,.118,.032)*(.82+.25*c.g)*ph2(0.,p,5.,c.r)*(1.+.07*sign(sin(q.x*.16))*mid); col=mix(col,gr,lawn);
    float rw=box(q,vec2(0.),vec2(22.5,900.),aa), tx=max(max(box(q,vec2(110.,70.),vec2(7.5,787.),aa),box(q,vec2(60.,-710.),vec2(50.,7.5),aa)),max(box(q,vec2(60.,850.),vec2(50.,7.5),aa),box(q,vec2(60.,60.),vec2(50.,7.5),aa)));
    float apn=box(q,vec2(185.,60.),vec2(72.,210.),aa);
    vec3 asp=vec3(.058,.059,.062)*(.78+.3*c.g+.15*b.r)*ph2(7.,p,7.,c.r)*mix(vec3(1.),ph(7.,p,1.6),near), con=vec3(.20,.195,.185)*(.85+.2*c.g)*ph2(8.,p,6.,c.r);
    con*=1.-.25*mid*(1.-smoothstep(.05,.05+aa,min(abs(fract(q.x/12.)-.5),abs(fract(q.y/12.)-.5))*12.));
    col=mix(col,con,apn); col=mix(col,asp*1.25,tx); col=mix(col,asp,rw);
    float az=abs(q.y); // tyre marks, then paint
    col=mix(col,vec3(.018),rw*.55*exp(-pow((abs(q.x)-3.2)/2.4,2.))*exp(-pow((az-620.)/150.,2.))*(.6+.6*d.r));
    float w=0.; w=max(w,box(q,vec2(0.),vec2(.45,760.),aa)*step(fract(q.y/50.),.6));
    w=max(w,box(vec2(abs(q.x),az),vec2(21.6,450.),vec2(.45,450.),aa));
    w=max(w,box(vec2(abs(q.x),az),vec2(11.,875.),vec2(9.6,15.),aa)*(1.-smoothstep(.9-aa,.9+aa,abs(mod(abs(q.x)-1.4,3.5)-1.75))));
    w=max(w,box(vec2(abs(q.x),az),vec2(9.,600.),vec2(3.,22.),aa)); w=max(w,box(vec2(abs(q.x),az),vec2(9.5,750.),vec2(1.4,11.),aa));
    vec2 t=q.y>0.?q:-q; t.y=t.y-828.; // runway numbers, 36 from the south and 18 from the north
    if(abs(t.y)<12.){ float g=0.; if(q.y>0.){ vec2 k=t+vec2(4.2,0.); g=max(max(seg(k,vec2(-2.4,-9.),vec2(2.4,-9.),.7,aa),seg(k,vec2(2.4,-9.),vec2(2.4,9.),.7,aa)),max(seg(k,vec2(-2.4,9.),vec2(2.4,9.),.7,aa),seg(k,vec2(-1.2,0.),vec2(2.4,0.),.7,aa)));
        k=t-vec2(4.2,0.); g=max(g,max(max(seg(k,vec2(2.4,-9.),vec2(-2.4,-9.),.7,aa),seg(k,vec2(-2.4,-9.),vec2(-2.4,9.),.7,aa)),max(max(seg(k,vec2(-2.4,9.),vec2(2.4,9.),.7,aa),seg(k,vec2(2.4,9.),vec2(2.4,0.),.7,aa)),seg(k,vec2(2.4,0.),vec2(-2.4,0.),.7,aa)))); }
      else { g=seg(t+vec2(4.2,0.),vec2(0.,-9.),vec2(0.,9.),.7,aa); vec2 k=t-vec2(3.,0.); g=max(g,max(max(seg(k,vec2(-2.4,-9.),vec2(2.4,-9.),.7,aa),seg(k,vec2(-2.4,9.),vec2(2.4,9.),.7,aa)),max(seg(k,vec2(-2.4,0.),vec2(2.4,0.),.7,aa),max(seg(k,vec2(-2.4,-9.),vec2(-2.4,9.),.7,aa),seg(k,vec2(2.4,-9.),vec2(2.4,9.),.7,aa))))); } w=max(w,g*rw); }
    col=mix(col,vec3(.62)*(.75+.35*d.r),w*rw*.92);
    float y=max(seg(q,vec2(110.,850.),vec2(110.,-710.),.12,aa),max(seg(q,vec2(22.,850.),vec2(110.,850.),.12,aa),seg(q,vec2(22.,-710.),vec2(110.,-710.),.12,aa)));
    y=max(y,box(q,vec2(36.,850.),vec2(.6,7.),aa)); col=mix(col,vec3(.62,.42,.03),y*max(tx,apn)*min(1.,.25/aa+.1));
  }
#endif
  float bump=near*.35*(1.-sn*.6); N=normalize(N+vec3((c.g-.5)*.5*mid+(d.r-.5)*bump,0.,(c.b-.5)*.5*mid+(d.g-.5)*bump));
  float nl=max(dot(N,sunDir),0.);
  col=col*(sunCol*nl*sh/3.14159+amb*(.62+.38*N.y)+vec3(.05,.045,.03)*.2*sunCol.g/3.14*(1.-N.y));
  gl_FragColor=vec4(aerial(col,vW),1.);
}` });

/* ---------- photo textures ---------- */
export const texUrl = n => window.__tex?.[n] || 'tex/' + n;
// one lost picture should not stop the game: try each one up to four times
export const loadImg = (n, left = 3) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => left ? setTimeout(() => loadImg(n, left - 1).then(ok, no), 700 * (4 - left)) : no(new Error('Could not load ' + n)); i.src = texUrl(n); });
const TL = {}, IM = {}; export const texReady = () => Promise.all(Object.values(TL).map(t => t.ready)); export const preload = l => Promise.all(l.map(async n => { IM[n] = await loadImg(n); })); export const tex = (n, rep = 1, rgb = true) => { const k = n + rep; if (TL[k]) return TL[k]; const t = TL[k] = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; if (rgb) t.colorSpace = THREE.SRGBColorSpace; t.ready = (IM[n] ? { then(f) { f(IM[n]); } } : loadImg(n)).then(i => { t.image = i; t.needsUpdate = true; }); return t; };
export async function loadGround() { const i = await loadImg('ground.jpg'), n = 10, c = document.createElement('canvas'); c.width = 512; c.height = 512 * n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, 512, 512 * n).data.buffer), 512, 512, n); t.format = THREE.RGBAFormat; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.gT.value = t; }

/* ---------- terrain tiles ---------- */
const SEG = 32, ROOT = 16384, LEAF = 128, V1 = SEG + 1;
const index = (() => { const a = []; const id = (i, j) => j * V1 + i;
  for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) a.push(id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1));
  const edge = []; for (let i = 0; i < V1; i++) edge.push(id(i, 0)); for (let j = 1; j < V1; j++) edge.push(id(SEG, j)); for (let i = SEG - 1; i >= 0; i--) edge.push(id(i, SEG)); for (let j = SEG - 1; j > 0; j--) edge.push(id(0, j));
  const n = edge.length, base = V1 * V1; for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; a.push(edge[k], edge[k2], base + k, edge[k2], base + k2, base + k); }
  return { attr: new THREE.BufferAttribute(new Uint16Array(a), 1), edge }; })();
const hs = new Float32Array((SEG + 3) ** 2);
function buildTile(x0, z0, size) {
  const st = size / SEG, W = SEG + 3; let lo = 1e9, hi = 0;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) hs[j * W + i] = height(x0 + (i - 1) * st, z0 + (j - 1) * st);
  const n = V1 * V1 + index.edge.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), dat = new Float32Array(n * 3);
  for (let j = 0; j < V1; j++) for (let i = 0; i < V1; i++) { const k = (j * V1 + i) * 3, q = (j + 1) * W + i + 1, h = hs[q], y = Math.max(h, 0);
    pos[k] = i * st; pos[k + 1] = y; pos[k + 2] = j * st; if (y > hi) hi = y; if (y < lo) lo = y;
    const nx = hs[q - 1] - hs[q + 1], nz = hs[q - W] - hs[q + W], l = Math.hypot(nx, 2 * st, nz); nor[k] = nx / l; nor[k + 1] = 2 * st / l; nor[k + 2] = nz / l;
    dat[k] = h; dat[k + 1] = forest(x0 + i * st, z0 + j * st, h); let f = 1; for (const a of airports) if (Math.abs(x0 + i * st - a.x - 90) < 480 && Math.abs(z0 + j * st - a.z) < 1400) f = 0; dat[k + 2] = f; }
  index.edge.forEach((e, m) => { const k = (V1 * V1 + m) * 3; for (let q = 0; q < 3; q++) { pos[k + q] = pos[e * 3 + q]; nor[k + q] = nor[e * 3 + q]; dat[k + q] = dat[e * 3 + q]; } pos[k + 1] -= (size * .03 + 1); });
  const g = new THREE.BufferGeometry(); g.setIndex(index.attr); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('dat', new THREE.BufferAttribute(dat, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(size / 2, (lo + hi) / 2, size / 2), Math.hypot(size * .71, (hi - lo) / 2 + (size * .03 + 1))); 
  const m = new THREE.Mesh(g, groundMat); m.position.set(x0, 0, z0); m.matrixAutoUpdate = false; m.updateMatrix(); m.visible = false; return m;
}
export class Terrain {
  constructor(scene) { this.tiles = new Map(); this.group = new THREE.Group(); scene.add(this.group); this.frame = 0; this.detail = 1.5; }
  // ground inside this box has better data now: build it again, showing the old piece until then
  redo(x0, z0, x1, z1) { for (const t of this.tiles.values()) { const s = t.geometry.boundingSphere.center.x * 2, x = t.position.x, z = t.position.z; if (x < x1 && x + s > x0 && z < z1 && z + s > z0) t.stale = true; } }
  get(x, z, s, d) { const k = s + ':' + x + ':' + z; let t = this.tiles.get(k); if (!t || t.stale) { this.want.push({ k, x, z, s, d: t ? d + 1e5 : d, old: !!t }); if (!t) return null; } t.used = this.frame; return t; }
  visit(x, z, s, cam) {
    const t = this.get(x, z, s, 0); if (!t) return false;
    const dx = Math.max(Math.abs(cam.x - x - s / 2) - s / 2, 0), dz = Math.max(Math.abs(cam.z - z - s / 2) - s / 2, 0), d = Math.hypot(dx, dz, Math.max(0, cam.y - 600) * .7);
    if (s > LEAF && d < s * this.detail) { const h = s / 2; let ok = true; const ks = [[x, z], [x + h, z], [x, z + h], [x + h, z + h]];
      for (const [a, b] of ks) if (!this.get(a, b, h, d + h * .1)) ok = false;
      if (ok) { let all = true; const keep = this.draw.length; for (const [a, b] of ks) if (!this.visit(a, b, h, cam)) all = false; if (all) return true; this.draw.length = keep; } }
    this.draw.push(t); return true;
  }
  update(cam, budget) {
    this.frame++; this.want = []; this.draw = []; const cx = Math.floor(cam.x / ROOT), cz = Math.floor(cam.z / ROOT);
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) this.visit((cx + i) * ROOT, (cz + j) * ROOT, ROOT, cam);
    for (const t of this.shown || []) t.visible = false; for (const t of this.draw) t.visible = true; this.shown = this.draw;
    this.want.sort((a, b) => a.old - b.old || b.s - a.s || a.d - b.d); const t0 = performance.now(); let n = 0;
    for (const w of this.want) { if (n && performance.now() - t0 > budget) break; const o = this.tiles.get(w.k), m = buildTile(w.x, w.z, w.s); if (o) { m.visible = o.visible; if (this.shown.includes(o)) this.shown[this.shown.indexOf(o)] = m; this.group.remove(o); o.geometry.dispose(); } m.used = this.frame; this.tiles.set(w.k, m); this.group.add(m); n++; }
    if (this.tiles.size > 1100 && this.frame % 60 === 0) for (const [k, t] of this.tiles) if (this.frame - t.used > 300) { this.group.remove(t); t.geometry.dispose(); this.tiles.delete(k); }
    return this.want.length - n;
  }
}

/* ---------- sky dome, clouds and final picture ---------- */
const fsq = `varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.); }`;
const rayU = { iPV: { value: new THREE.Matrix4() } };
const RAY = `uniform mat4 iPV; vec3 ray(vec2 uv){ vec4 a=iPV*vec4(uv*2.-1.,1.,1.); return normalize(a.xyz/a.w-camP); }`;
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const full = m => { const o = new THREE.Mesh(tri, m); o.frustumCulled = false; return o; };
export const skyMesh = full(new THREE.ShaderMaterial({ uniforms: { ...U, ...rayU }, depthWrite: false, vertexShader: fsq, fragmentShader: GL + RAY + `varying vec2 vUv;
void main(){ vec3 d=ray(vUv); vec3 c=sky(normalize(vec3(d.x,max(d.y,.0),d.z))); float m=dot(d,sunDir); float day=1.-night;
  c+=sunCol*day*(smoothstep(.99996,.999985,m)*60.+pow(max(m,0.),1800.)*.9+pow(max(m,0.),220.)*.05);
  if(night>.05&&d.y>0.){ vec3 q=d*190.; vec3 i=floor(q); float r=fract(sin(dot(i,vec3(12.98,78.23,45.16)))*43758.5); float s=smoothstep(.45,.0,length(fract(q)-.5)); c+=vec3(.9,.95,1.)*s*step(.9965,r)*.25*night*smoothstep(0.,.25,d.y); }
  gl_FragColor=vec4(c,1.); }` })); skyMesh.renderOrder = 10;

function volume() { // tiling 3D noise that carves the clouds
  const n = 48, d = new Uint8Array(n * n * n * 4), r = rng(31), cell = k => { const a = []; for (let i = 0; i < k * k * k * 3; i++) a.push(r()); return a; };
  const c1 = cell(4), c2 = cell(8), c3 = cell(16);
  const wor = (x, y, z, k, c) => { x *= k; y *= k; z *= k; const X = x | 0, Y = y | 0, Z = z | 0; let m = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) { const i = (((X + a + k) % k) + ((Y + b + k) % k) * k + ((Z + e + k) % k) * k * k) * 3, u = X + a + c[i] - x, v = Y + b + c[i + 1] - y, w = Z + e + c[i + 2] - z, q = u * u + v * v + w * w; if (q < m) m = q; } return 1 - Math.sqrt(m); };
  for (let z = 0, k = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, k += 4) { const a = wor(x / n, y / n, z / n, 4, c1), b = wor(x / n, y / n, z / n, 8, c2), c = wor(x / n, y / n, z / n, 16, c3);
    d[k] = clamp((a * .6 + b * .28 + c * .12) * 255, 0, 255); d[k + 1] = clamp((b * .6 + c * .4) * 255, 0, 255); d[k + 3] = 255; }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
export class Picture {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.Camera();
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.ct = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.cu = { ...U, ...rayU, dT: { value: this.rt.depthTexture }, vT: { value: volume() }, nf: { value: new THREE.Vector2(1.2, 90000) }, steps: { value: 44 } };
    this.cm = full(new THREE.ShaderMaterial({ uniforms: this.cu, depthTest: false, depthWrite: false, vertexShader: fsq, fragmentShader: GL + RAY + `varying vec2 vUv; uniform sampler2D dT; uniform sampler3D vT; uniform vec2 nf; uniform int steps;
float dens(vec3 p, bool fine){ float k=(p.y-cBase)/(cTop-cBase); if(k<0.||k>1.) return 0.; float m=cloudMap(p.xz); if(m<.01) return 0.;
  float pr=smoothstep(0.,.09,k)*(1.-smoothstep(.25+.6*m,.45+.6*m,k)); vec3 q=(p+vec3(cOff.x,0.,cOff.y)*1.1)/2600.; float s=texture(vT,q).r; float d=m*pr-(1.-s)*.62; if(d<=0.) return 0.;
  if(fine) d-=(1.-texture(vT,q*5.3+.2).g)*.17*(1.-k*.4); return clamp(d*2.6,0.,1.); }
float hg(float c,float g){ return .0796*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5); }
void main(){ vec3 d=ray(vUv); float z=texture(dT,vUv).r, far=z>=1.?1e6:nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); 
  vec4 f=iPV*vec4(0.,0.,1.,1.); far/=max(.2,dot(d,normalize(f.xyz/f.w-camP)));
  float a=(cBase-camP.y)/d.y, b=(cTop-camP.y)/d.y; float t0=max(min(a,b),0.), t1=min(max(a,b),min(far,38000.)); if(camP.y>cBase&&camP.y<cTop) t0=0.;
  if(t1<=t0||cover<.01){ gl_FragColor=vec4(0.,0.,0.,1.); return; } t1=min(t1,t0+17000.);
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float T=1.; vec3 c=vec3(0.); float cs=dot(d,sunDir), ph=mix(hg(cs,.72),hg(cs,-.15),.45)+.035; float tw=0.,ws=0.;
  float n=float(steps), span=t1-t0, pt=t0; for(int i=0;i<steps;i++){ float u=(float(i)+j)/n, t=t0+span*mix(u,u*u,.6), dt=max(t-pt,1.); pt=t; vec3 p=camP+d*t; float q=dens(p,t<14000.); if(q<=.003) continue;
    float od=0., st=60.; for(int k=0;k<4;k++){ od+=dens(p+sunDir*st*.8,false)*st; st*=1.9; } float e=.016;
    vec3 li=sunCol*(exp(-od*e)*ph+.045*exp(-od*e*.18))*2.3+amb*(.55+.6*(p.y-cBase)/(cTop-cBase)); float s=q*e*dt, tr=exp(-s); float w=T*(1.-tr); c+=w*li; tw+=w*t; ws+=w; T*=tr; if(T<.015){ T=0.; break; } }
  if(ws>0.){ vec3 w=camP+d*(tw/ws); vec3 H=hazeT(tw/ws*.75,w.y); c=c*H+ws*sky(normalize(vec3(d.x,max(d.y,.015),d.z)))*(1.-H); } gl_FragColor=vec4(c,T); }` }));
    const mk = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); this.b = [mk(), mk(), mk(), mk()]; this.bu = { t: { value: null }, d: { value: new THREE.Vector2() }, th: { value: 0 } };
    this.bm = full(new THREE.ShaderMaterial({ uniforms: this.bu, depthTest: false, depthWrite: false, vertexShader: fsq, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 d; uniform float th; void main(){ vec3 c=vec3(0.); float w=0.; for(int i=-4;i<=4;i++){ float k=exp(-float(i*i)/8.); vec3 s=min(texture(t,vUv+d*float(i)).rgb,vec3(24.)); if(th>0.) s*=smoothstep(th,th*2.,max(s.r,max(s.g,s.b))); c+=s*k; w+=k; } gl_FragColor=vec4(c/w,1.); }` }));
    this.pu = { b1: { value: this.b[1].texture }, b2: { value: this.b[3].texture }, nf: this.cu.nf, ao: { value: 1 }, ...U, sT: { value: this.rt.texture }, cT: { value: this.ct.texture }, dT: { value: this.rt.depthTexture }, px: { value: new THREE.Vector2() }, sunUv: { value: new THREE.Vector3() }, fx: { value: 0 }, pt: { value: new THREE.Vector2(1, 1) }, asp: { value: 1 }, grey: { value: 0 } };
    this.pm = full(new THREE.ShaderMaterial({ uniforms: this.pu, depthTest: false, depthWrite: false, vertexShader: fsq, fragmentShader: GL + `varying vec2 vUv; uniform sampler2D sT,cT,dT,b1,b2; uniform vec2 px,nf; uniform float ao; float lz(vec2 u){ float z=texture(dT,u).r; return nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); } uniform vec3 sunUv; uniform float asp, grey;
uniform float fx; uniform vec2 pt; float lu(vec3 c){ float l=dot(c,vec3(.3,.59,.11)); return sqrt(l/(l+.6)); }
// quick edge smoothing along the direction of an edge
vec3 edge(vec2 u){ vec3 m=texture(sT,u).rgb; if(fx<.5) return m; float a=lu(texture(sT,u+vec2(-1.,-1.)*pt).rgb),b=lu(texture(sT,u+vec2(1.,-1.)*pt).rgb),c=lu(texture(sT,u+vec2(-1.,1.)*pt).rgb),d=lu(texture(sT,u+vec2(1.,1.)*pt).rgb),e=lu(m); float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d))); if(hi-lo<max(.02,hi*.08)) return m; vec2 r=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float q=1./(min(abs(r.x),abs(r.y))+max((a+b+c+d)*.03,.008)); r=clamp(r*q,-6.,6.)*pt; vec3 A=.5*(texture(sT,u-r*.1667).rgb+texture(sT,u+r*.1667).rgb), B=A*.5+.25*(texture(sT,u-r*.5).rgb+texture(sT,u+r*.5).rgb); float l=lu(B); return l<lo||l>hi?A:B; }
void main(){ vec3 c=edge(vUv); float z=lz(vUv); if(ao>.5&&z<260.){ float o=0.,j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283; for(int i=0;i<10;i++){ float a=j+float(i)*2.4, r=(float(i)+1.)/10.; vec2 u=vUv+vec2(cos(a),sin(a)*asp)*r*clamp(.9/z,.0015,.05); vec2 u2=vUv*2.-u; float d1=z-lz(u), d2=z-lz(u2), s=(d1+d2)*.5; o+=smoothstep(.012,.12,s/(.3+z*.02))*smoothstep(1.6,.4,max(d1,d2)/(.6+z*.01)); } c*=1.-min(o/10.*1.5,.72)*(1.-smoothstep(140.,260.,z)); } vec4 k=(texture(cT,vUv+px*vec2(.5,.5))+texture(cT,vUv+px*vec2(-.5,.5))+texture(cT,vUv+px*vec2(.5,-.5))+texture(cT,vUv-px*.5))*.25; c=c*k.a+k.rgb;
  if(sunUv.z>0.){ float v=0.; for(int i=0;i<5;i++){ vec2 o=vec2(mod(float(i),3.)-1.,floor(float(i)/3.)-.5)*.006; vec2 q=sunUv.xy+o; if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))) v+=step(1.,texture(dT,q).r)*texture(cT,q).a; } v*=.2; vec2 e=(vUv-sunUv.xy)*vec2(asp,1.); float r=length(e); c+=sunCol*v*(.022/(1.+r*r*90.)+.004*exp(-r*3.)); }
  c+=texture(b1,vUv).rgb*.10+texture(b2,vUv).rgb*.10; vec2 v=vUv-.5; c*=1.-dot(v,v)*.32; c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*.4,grey); gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5)/255.; }` }));
    this.q = new THREE.Scene();
  }
  samples(n) { if (this.rt.samples !== n) { this.rt.dispose(); this.rt.samples = n; } this.pu.fx.value = n ? 0 : 1; }
  size(w, h, cs) { this.pu.pt.value.set(1 / w, 1 / h); this.rt.setSize(w, h); this.ct.setSize(Math.max(2, w * cs | 0), Math.max(2, h * cs | 0)); this.b.forEach((t, i) => t.setSize(Math.max(2, w >> (i < 2 ? 2 : 4)), Math.max(2, h >> (i < 2 ? 2 : 4)))); this.pu.px.value.set(1 / this.ct.width, 1 / this.ct.height); this.pu.asp.value = w / h; }
  pass(m, t) { this.q.clear(); this.q.add(m); this.r.setRenderTarget(t); this.r.render(this.q, this.cam); }
  render(scene, cam) {
    cam.updateMatrixWorld(); U.camP.value.setFromMatrixPosition(cam.matrixWorld); rayU.iPV.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); this.cu.nf.value.set(cam.near, cam.far);
    const s = U.camP.value.clone().addScaledVector(U.sunDir.value, 5000).project(cam); const f = new THREE.Vector3(); cam.getWorldDirection(f);
    this.pu.sunUv.value.set(s.x * .5 + .5, s.y * .5 + .5, f.dot(U.sunDir.value) > 0 && U.night.value < .6 ? 1 : 0);
    this.r.setRenderTarget(this.rt); this.r.render(scene, cam); this.pass(this.cm, this.ct);
    const bl = (src, dst, x, y, th = 0) => { this.bu.t.value = src.texture; this.bu.d.value.set(x / dst.width, y / dst.height); this.bu.th.value = th; this.pass(this.bm, dst); }; bl(this.rt, this.b[0], 1, 0, this.thr || 4); bl(this.b[0], this.b[1], 0, 1); bl(this.b[1], this.b[2], 1.6, 0); bl(this.b[2], this.b[3], 0, 1.6);
    this.pass(this.pm, null);
  }
}
