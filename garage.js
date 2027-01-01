// The garage: real car models, their real figures, and how they are loaded and shown.
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { dress, clamp } from './world.js';
import { glowT } from './hangar.js';
import { SHAPES } from './shapes.js';
/* one row per version: shape, maker and model, hp, kg, driven wheels (f r 4, e = electric 4, x = electric rear), gears, red line, top speed km/h, drag, grip */
const ROWS = `corolla|Toyota Corolla 1.8|140|1310|f|6|6400|195|.28|.98
corolla|Toyota Corolla Hybrid|122|1370|f|6|5500|180|.28|.96
corolla|Toyota Corolla 1.33|99|1235|f|6|6300|180|.28|.95
tmy|Tesla Model Y Long Range|507|1979|e|1|16000|217|.23|1.1
tmy|Tesla Model Y Performance|534|1995|e|1|16000|250|.23|1.16
tmy|Tesla Model Y Rear-Wheel Drive|299|1909|x|1|16000|217|.23|1.06
troad|Tesla Roadster|1000|2000|e|1|18000|400|.22|1.4
cyber|Tesla Cybertruck All-Wheel Drive|600|2995|e|1|16000|180|.34|1.0
cyber|Tesla Cyberbeast|845|3104|e|1|16000|209|.34|1.04
p911|Porsche 911 Carrera|350|1380|r|7|7400|289|.29|1.28
p911|Porsche 911 Carrera S|400|1395|r|7|7400|304|.29|1.3
p911|Porsche 911 Carrera 4S|400|1445|4|7|7400|299|.29|1.32
turbos|Porsche 911 Turbo|580|1640|4|8|7000|320|.33|1.38
turbos|Porsche 911 Turbo S|650|1640|4|8|7000|330|.33|1.42
gt2rs|Porsche 911 GT2 RS|700|1470|r|7|7200|340|.35|1.55
p930|Porsche 911 Turbo 3.3 (930)|300|1300|r|4|6800|260|.39|1.02
must|Ford Mustang GT|435|1691|r|6|6800|250|.35|1.12
must|Ford Mustang EcoBoost|310|1598|r|6|6500|233|.34|1.08
must|Ford Mustang V6|300|1602|r|6|6800|210|.34|1.05
raptor|Ford Ranger Raptor|213|2510|4|10|4200|170|.44|.92
chal|Dodge Challenger R/T|375|1900|r|8|6000|249|.37|1.05
chal|Dodge Challenger SRT 392|485|1920|r|8|6400|293|.38|1.1
chal|Dodge Challenger SRT Hellcat|717|2015|r|8|6200|320|.38|1.12
chal|Dodge Challenger SRT Demon|840|1940|r|8|6500|270|.4|1.3
c7|Chevrolet Corvette Stingray (C7)|455|1499|r|7|6600|290|.29|1.26
c7|Chevrolet Corvette Grand Sport (C7)|460|1554|r|7|6600|290|.32|1.36
c7|Chevrolet Corvette Z06 (C7)|650|1598|r|7|6600|315|.34|1.42
m3c|BMW M3 (G80)|480|1705|r|6|7200|290|.34|1.2
m3c|BMW M3 Competition xDrive|510|1780|4|8|7200|290|.34|1.25
m4f82|BMW M4 (F82)|431|1572|r|7|7600|280|.34|1.2
m4f82|BMW M4 Competition (F82)|450|1570|r|7|7600|280|.34|1.24
m4f82|BMW M4 CS (F82)|460|1580|r|7|7600|280|.34|1.32
c63|Mercedes-Benz C 63 AMG|457|1730|r|7|7200|280|.32|1.15
c63|Mercedes-Benz C 63 AMG Black Series|517|1710|r|7|7200|300|.34|1.3
a45|Mercedes-AMG A 45|381|1555|4|7|6700|270|.35|1.16
a45|Mercedes-Benz A 250|218|1445|f|7|6200|240|.3|1.05
amggt|Mercedes-AMG GT S|522|1645|r|7|7000|310|.36|1.34
amggt|Mercedes-AMG GT R|585|1630|r|7|7000|318|.36|1.44
amggt|Mercedes-AMG GT Black Series|730|1615|r|7|7200|325|.4|1.56
xc60|Volvo XC60 B5|250|1881|4|8|5700|180|.34|1.0
xc60|Volvo XC60 Recharge T8|455|2150|4|8|6000|180|.34|1.02
evoque|Range Rover Evoque|240|1670|4|9|6000|217|.35|1.0
evoque|Range Rover Evoque SD4|190|1675|4|9|4500|195|.35|.98
rrs|Range Rover Sport V6|340|2144|4|8|6500|209|.37|1.0
rrs|Range Rover Sport SVR|575|2335|4|8|6700|283|.38|1.1
fd2|Honda Civic Type R (FD2)|225|1270|f|6|8600|240|.33|1.16
supra|Toyota Supra Turbo (A80)|320|1565|r|6|6800|285|.32|1.16
supra|Toyota Supra SZ (A80)|220|1410|r|5|6800|230|.31|1.08
ae86|Toyota Sprinter Trueno (AE86)|130|940|r|5|7600|195|.35|1.02
r34|Nissan Skyline GT-R (R32)|276|1430|4|5|7800|250|.4|1.14
gtr|Nissan GT-R (R35)|565|1752|4|6|7000|315|.26|1.36
gtr|Nissan GT-R Nismo (R35)|600|1720|4|6|7000|315|.26|1.48
pista|Ferrari 488 GTB|670|1475|r|7|8000|330|.32|1.42
pista|Ferrari 488 Pista|720|1385|r|7|8000|340|.33|1.52
f40|Ferrari F40|478|1235|r|5|7700|324|.34|1.3
rev|Lamborghini Revuelto|1001|1890|4|8|9500|350|.33|1.5
avent|Lamborghini Aventador|700|1725|4|7|8250|350|.33|1.42
avent|Lamborghini Aventador SV|750|1675|4|7|8400|350|.34|1.5
720s|McLaren 720S|720|1419|r|7|8200|341|.32|1.5
senna|McLaren Senna|800|1374|r|7|8200|335|.4|1.65
chiron|Bugatti Chiron|1500|1996|4|7|6900|420|.35|1.45
chiron|Bugatti Chiron Super Sport|1600|1995|4|7|7100|440|.33|1.46
fh|Volvo FH 750 truck|750|8200|r|12|2100|130|.6|.8`.split('\n').map(r => r.split('|'));
/* seat position and window line by kind of body, scaled to each car: [windscreen base and top from the nose line, roof, belt, eye] */
const KIND = { cyber: 'suv', raptor: 'suv', xc60: 'suv', evoque: 'suv', rrs: 'suv', tmy: 'suv', fh: 'cab' };
const LOW = new Set(['troad', 'pista', 'f40', 'rev', 'avent', '720s', 'senna', 'chiron']);
const FIRST = { pista: '#b01018' }; // showroom colour where the model came plain black
export const TINT = new Set(['raptor', 'evoque', 'avent']); // painted in one picture, so the colour is fixed
const gears = (n, max, v, r) => { const top = max * .97 / (v / 3.6 / r * 9.549), low = max / ((20 + v * .15) / 3.6 / r * 9.549); return n === 1 ? [top * 1.03 / 3.5] : [...Array(n)].map((_, i) => low * Math.pow(top / low, (i / (n - 1)) ** .86) / 3.5); };
export const GARAGE = ROWS.map(([sh, name, hp, m, dr, n, max, v, cd, grip]) => {
  const s = SHAPES[sh], [len, h, hw, w] = s, k = KIND[sh], low = LOW.has(sh), a = -len / 2, b = len / 2, ev = dr === 'e' || dr === 'x'; let wz = s[7]; if (wz == null || wz < -len * .28 || wz > -len * .1) wz = -len * (low ? .25 : k ? .23 : .19);
  const belt = h * (k === 'cab' ? .52 : k ? .66 : .67), top = h - .07, rake = k === 'cab' ? .25 : k ? .62 : .8, e = k === 'cab' ? [-.62, h * .68, -len * .33] : [-.37, h - (low ? .25 : k ? .34 : .3), wz + rake + .34]; if (k === 'cab') wz = -len * .47;
  const end = Math.min(b - .5, e[2] + (low ? 1.0 : 1.55));
  return { id: sh + '-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), sh, name, like: `${hp} hp, ${v} km/h`, maker: name.split(' ')[0], col: FIRST[sh] || s[5] || '#c8ccd0', m: +m, hp: +hp, drive: dr === 'f' ? 0 : dr === '4' || dr === 'e' ? 2 : 1, max: +max, gears: gears(+n, +max, +v, w[2]), fd: 3.5, cd: +cd, grip: +grip, ev: ev ? 1 : 0, vmax: +v, belt, boxy: k ? 1 : 0, w,
    L: [[a, h * .42, .25, hw * .7], [a + .1, h * .5, .2, hw * .9], [a + .6, belt * .95, .16, hw], [wz - .05, belt, .16, hw], [wz + rake, top, .16, hw * .96], [end - .4, top, .16, hw * .96], [b - .1, belt, .2, hw * .9], [b, belt * .9, .35, hw * .8]], win: [[wz, belt + .04], [wz + rake, top - .06], [end - .5, top - .07], [end, belt + .05]], post: k === 'cab' ? [e[2] + .5] : [e[2] + .22], eye: e };
});
// old names still work for people who saved a car in an earlier version
const ALIAS = { hatch: 'a45', sedan: 'm3c', ev: 'tmy', super: 'pista', suv: 'rrs', coupe: 'p911', muscle: 'must', pickup: 'raptor', van: 'xc60', gt3: 'gt2rs' };
export const carId = id => GARAGE.some(c => c.id === id) || id === 'truck' ? id : GARAGE.find(c => c.sh === ALIAS[id])?.id || GARAGE.find(c => c.sh === 'p911').id;
/* ---------- loading ---------- */
const DIR = 'models/', got = new Map(); let gl = null;
export const loader = () => gl ||= (async () => { const l = new GLTFLoader(); let d; try { d = (await import('./lib/meshopt.js')).MeshoptDecoder; if (!d.supported) throw 0; await d.ready; } catch { d = (await import('./lib/meshopt_plain.js')).MeshoptDecoder; } l.setMeshoptDecoder(d); return l; })();
const load = f => { let p = got.get(f); if (!p) { p = loader().then(l => l.loadAsync(DIR + f + '.glb')).then(g => { g.scene.updateMatrixWorld(true); return g.scene; }); p.catch(() => got.delete(f)); got.set(f, p); } return p; };
const bake = o => { const g = o.geometry, n = new THREE.BufferGeometry(), w = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), v = new THREE.Vector3(); for (const k of ['position', 'normal', 'color']) { const a = g.attributes[k]; if (!a) continue; const f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (k === 'position') v.applyMatrix4(o.matrixWorld); else if (k === 'normal') v.applyMatrix3(w).normalize(); v.toArray(f, i * 3); } n.setAttribute(k, new THREE.BufferAttribute(f, 3)); } n.setIndex(g.index); return n; };
const FM = {}; const farMat = k => FM[k] ||= dress(new THREE.MeshStandardMaterial({ shadowSide: 2, ...(k === 'trim' ? { vertexColors: true, roughness: .5, metalness: .1 } : k === 'glass' ? { color: '#0b0f12', roughness: .06, metalness: .5 } : { roughness: .26, metalness: .3 }) }));
const farGot = {}; // plain shapes for traffic and distant cars: { paint, trim, glass } ready for instancing
export const far = sh => farGot[sh] ||= load(sh + '_far').then(s => { const o = {}; s.traverse(m => { if (m.isMesh) o[m.parent?.name in { paint: 1, trim: 1, glass: 1 } ? m.parent.name : m.name] = bake(m); }); got.delete(sh + '_far'); return o; });
export const farMaterial = farMat;
// a lighter version of a shape: points that share a small cube become one point
export function coarse(g, s) { const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, ix = g.index, H = new Map(), P = [], N = [], K = [], W = [], id = new Uint32Array(p.count); for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) / s)},${Math.round(p.getY(i) / s)},${Math.round(p.getZ(i) / s)}` + (n ? (Math.abs(n.getY(i)) > .7 ? 'y' : Math.abs(n.getX(i)) > .7 ? 'x' : 'z') : ''); let j = H.get(k); if (j === undefined) { H.set(k, j = W.length); W.push(0); P.push(0, 0, 0); N.push(0, 0, 0); if (c) K.push(0, 0, 0); } W[j]++; id[i] = j; for (let a = 0; a < 3; a++) { P[j * 3 + a] += p.getComponent(i, a); if (n) N[j * 3 + a] += n.getComponent(i, a); if (c) K[j * 3 + a] += c.getComponent(i, a); } } for (let j = 0; j < W.length; j++) { const l = Math.hypot(N[j * 3], N[j * 3 + 1], N[j * 3 + 2]) || 1; for (let a = 0; a < 3; a++) { P[j * 3 + a] /= W[j]; N[j * 3 + a] /= l; if (c) K[j * 3 + a] /= W[j]; } } const I = [], seen = new Set(); for (let i = 0; i < ix.count; i += 3) { const a = id[ix.getX(i)], b = id[ix.getX(i + 1)], d = id[ix.getX(i + 2)]; if (a === b || b === d || a === d) continue; const k = [a, b, d].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); I.push(a, b, d); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); if (c) o.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); o.setIndex(I); return o; }
const shade = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: 2 }); // only casts the car's shadow
const ready = new Map(); // materials of a model are prepared once and shared by every copy
function prep(sh, s) { if (ready.has(sh)) return ready.get(sh); const P = SHAPES[sh][4], M = new Map(); s.traverse(o => { if (!o.isMesh) return; const m = o.material; if (M.has(m)) return; let n = m; if (m.name === P) { n = new THREE.MeshPhysicalMaterial({ name: m.name, map: m.map, normalMap: m.normalMap, color: m.color.clone(), roughness: .3, metalness: .32, clearcoat: 1, clearcoatRoughness: .03 }); n.userData.paint = true; } else { if ('transmission' in m) m.transmission = 0; if (m.transparent) { m.opacity = clamp(m.opacity, .18, .92); m.depthWrite = false; if (/glass|window|wind/i.test(m.name)) m.roughness = Math.min(m.roughness, .08); } if (/tail|rear.*l(ight|amp)|brake.?l|red|stop|light|lamp/i.test(m.name) && !/window|interior|calip/i.test(m.name) && m.color.r > .2 && m.color.g < .08 && m.color.b < .08) n.userData.lens = true; } n.shadowSide = 2; dress(n); M.set(m, n); }); ready.set(sh, M); return M; }
const PT = {}; const paintFor = (sh, base, col) => { const k = sh + (col || ''); if (PT[k]) return PT[k]; if (!col) return PT[k] = base; const m = dress(base.clone()); m.color.set(col); if (base.map) m.color.lerp(new THREE.Color('#fff'), .0); return PT[k] = m; };
const glow = (c, x, y, z, s) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); o.position.set(x, y, z); o.scale.setScalar(s); o.userData.glow = 1; return o; };
export function buildReal(C, color) {
  const g = new THREE.Group(), lod = new THREE.LOD(), full = new THREE.Group(), away = new THREE.Group(), hood = new THREE.Group(), [len, h, hw, w] = SHAPES[C.sh], P = { C, wheels: [], real: true, lens: null, paint: { emissiveIntensity: 0 } }, col = TINT.has(C.sh) ? '' : color || FIRST[C.sh]; lod.addLevel(full, 0); lod.addLevel(away, 70); hood.visible = false; g.add(lod, hood);
  P.hl = [-1, 1].map(s => glow(new THREE.Color(9, 9.4, 10), s * hw * .7, h * (C.boxy ? .55 : .5), -len / 2 - .02, .8)); P.tl = [-1, 1].map(s => glow(new THREE.Color(8, .3, .2), s * hw * .7, h * .6, len / 2 + .04, .45)); g.add(...P.hl, ...P.tl); for (const s of [...P.hl, ...P.tl]) s.visible = false;
  { const q = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.66, h * .34, len * .9), shade), r = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.2, h * .3, len * .3), shade); q.position.y = h * .42; r.position.set(0, h * .72, len * .04); q.castShadow = r.castShadow = true; g.add(q, r); }
  P.cockpit = on => { lod.visible = !on; hood.visible = on; };
  P.ready = Promise.all([far(C.sh).then(f => { for (const k in f) { const m = k === 'paint' ? dress(new THREE.MeshStandardMaterial({ shadowSide: 2, roughness: .26, metalness: .3, color: col || C.col })) : farMat(k); const o = new THREE.Mesh(f[k], m); o.receiveShadow = true; away.add(o); const q = new THREE.Mesh(f[k], shade); q.castShadow = true; q.scale.setScalar(.95); q.position.y = h * .025; g.add(q); } if (!P.wheels.length) for (const c of away.children) full.add(c.clone()); P.stand = full.children.slice(); }).catch(() => {}),
    load(C.sh).then(s => { const M = prep(C.sh, s), put = (o, to) => { const m = new THREE.Mesh(o.geometry, M.get(o.material)); if (m.material.userData.paint) m.material = paintFor(C.sh, m.material, col); if (m.material.userData.lens) { P.lens = m.material; if (!P.lens.emissiveMap) P.lens.emissive.set('#ff1408'); } m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); m.receiveShadow = true; to.add(m); return m; }; full.clear(); P.wheels.length = 0;
      for (const n of s.children) { const W = /^wheel_(.)(.)/.exec(n.name), list = []; n.traverse(o => { if (o.isMesh) list.push(o); }); if (!W) { for (const o of list) { const m = put(o, full), G = o.geometry, ix = G.index, at = G.attributes.position, out = [], v = new THREE.Vector3(), cut = C.win[0][0] + .12, ok = new Uint8Array(at.count); for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld); ok[i] = v.z < cut && v.y > h * .3 || Math.abs(v.x) > hw - .17 && v.z < C.eye[2] && v.y > C.belt - .05 ? 1 : 0; } for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (ok[a] && ok[b] && ok[c]) out.push(a, b, c); } if (out.length && !/interior|seat|leather|dash|steer/i.test(o.material.name)) { const q = new THREE.BufferGeometry(); for (const k in G.attributes) q.setAttribute(k, G.attributes[k]); q.setIndex(out); q.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); const k = new THREE.Mesh(q, m.material); k.matrixAutoUpdate = false; k.matrix.copy(o.matrixWorld); k.receiveShadow = true; hood.add(k); } } continue; }
        const q = new THREE.Group(), sp = new THREE.Group(), c = new THREE.Box3().setFromObject(n).getCenter(new THREE.Vector3()); q.position.copy(c); for (const o of list) { const m = put(o, sp); m.matrix.premultiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)); } q.add(sp); q.userData = { sp, front: W[1] === 'f' }; full.add(q); P.wheels.push(q); } P.loaded = true; })]).catch(e => { P.failed = true; console.warn('car model did not load', C.sh, e); });
  g.userData = P; return g;
}
