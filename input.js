// Yoke, throttle quadrant, pedals, steering wheel, gamepad and keyboard. Each control remembers which USB device it came from.
const logi = id => /c24f|c260|c262|c266|c267|c26e|c294|c299|c29b|G29|G920|G923|G27|G25|Driving Force/i.test(id), wheelId = id => logi(id) || /Vendor: (346e|0eb7)|Product: (b65d|b65e|b66d|b66e|b677|b67f|b689|b692|b696|b69a|b69b|b664|b668|b669|b605|b651|b653|b65a|b68f)|moza|fanatec|podium|csl |simagic|simucube|cammus|asetek|vrs direct|steering|racing wheel|wheel base|wheelbase|ffb wheel|T150|T248|T300|T500|T818|TMX|T80|T128|TS-PC|TS-XW|TX racing/i.test(id), xboxWheel = id => /c262|c26e|G920|Xbox/i.test(id);
export const isWheel = wheelId;
// what is printed on the button
const PSB = ['✕', '□', '○', '△', 'right paddle', 'left paddle', 'R2', 'L2', 'Share', 'Options', 'R3', 'L3', 'gear 1', 'gear 2', 'gear 3', 'gear 4', 'gear 5', 'gear 6', 'reverse gear', '+', '−', 'dial right', 'dial left', 'dial press', 'PS'], XBB = ['A', 'B', 'X', 'Y', 'right paddle', 'left paddle', 'Menu', 'View', 'RSB', 'LSB', 'Xbox', '', 'gear 1', 'gear 2', 'gear 3', 'gear 4', 'gear 5', 'gear 6', 'reverse gear'], PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'left stick press', 'right stick press', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Xbox'];
const isX = id => xboxWheel(id) && !/c267|c266|c24f/i.test(id);
export const btnName = (p, i) => { const t = p.mapping === 'standard' ? PAD : logi(p.id) ? isX(p.id) ? XBB : PSB : null; return t?.[i] || 'button ' + (i + 1); };
export const CONTROLS = { walk: [['use', 'Get in or out, open doors', 'btn', 'X'], ['jump', 'Jump', 'btn', 'Space'], ['pause', 'Pause', 'btn', 'P']],
 fly: [
  ['roll', 'Yoke left and right', 'axis', 'Arrow keys'], ['pitch', 'Yoke push and pull', 'axis', 'Arrow keys'], ['thr', 'Throttle lever', 'axis', 'Keys W and S'], ['yaw', 'Rudder pedals', 'axis', 'Keys Q and E'],
  ['brake', 'Wheel brakes', 'btn', 'Space'], ['flapDn', 'Flaps down a notch', 'btn', 'F'], ['flapUp', 'Flaps up a notch', 'btn', 'G'], ['gear', 'Landing gear', 'btn', 'L'], ['sb', 'Speed brake', 'btn', 'B'], ['view', 'Change view', 'btn', 'C'],
  ['trimUp', 'Trim nose up', 'btn', 'Page Down'], ['trimDn', 'Trim nose down', 'btn', 'Page Up'], ['ap', 'Autopilot on and off', 'btn', 'Z'], ['use', 'Get out', 'btn', 'X'], ['pause', 'Pause', 'btn', 'P']],
 drive: [
  ['steer', 'Steering wheel', 'axis', 'Arrow keys or A, D'], ['gas', 'Accelerator pedal', 'axis', 'Up arrow or W'], ['brk', 'Brake pedal', 'axis', 'Down arrow or S'], ['clutch', 'Clutch pedal', 'axis', 'Left Shift'],
  ['up', 'Right paddle: gear up', 'btn', 'E'], ['dn', 'Left paddle: gear down', 'btn', 'Q'], ['ap', 'Autopilot on and off (Tesla)', 'btn', 'Z'], ['apUp', 'Autopilot or cruise faster', 'btn', '+'], ['apDn', 'Autopilot or cruise slower', 'btn', '-'], ['cruise', 'Cruise control on and off', 'btn', 'V'], ['hand', 'Handbrake', 'btn', 'Space'], ['use', 'Get out', 'btn', 'X'], ['horn', 'Horn', 'btn', 'F'], ['view', 'Change view', 'btn', 'C'], ['pause', 'Pause', 'btn', 'P'],
  ...[1, 2, 3, 4, 5, 6].map(n => ['g' + n, `Gear stick: ${n}`, 'btn', '']), ['gR', 'Gear stick: reverse', 'btn', '']] };
const KEY = { walk: 'walk-bindings-v1', fly: 'yoke-bindings-v1', drive: 'wheel-bindings-v1' }, cl = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
export class Input {
  constructor() {
    this.keys = new Set(); this.all = { fly: {}, drive: {}, walk: {} }; this.mode = 'fly'; this.seen = {}; this.prev = {}; this.kb = { roll: 0, pitch: 0, yaw: 0, steer: 0, gas: 0, brk: 0 }; this.blocked = false; this.expo = .35; this.range = 540; this.lock = 900; this.list = [];
    for (const k in KEY) try { this.all[k] = JSON.parse(localStorage.getItem(KEY[k])) || {}; } catch {}
    addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (/^(Arrow|Space|Page)/.test(e.code) && e.target.tagName !== 'BUTTON') e.preventDefault(); this.keys.add(e.code); });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
  }
  get b() { return this.all[this.mode]; }
  save() { try { localStorage.setItem(KEY[this.mode], JSON.stringify(this.b)); } catch {} }
  pads() { try { const l = [...navigator.getGamepads()].filter(Boolean); this.blocked = false; return l; } catch { this.blocked = true; return []; } }
  poll() { // remember which axes have really moved: browsers report 0 until the first movement
    this.list = this.pads(); for (const p of this.list) { const s = this.seen[p.id] ||= { a: [], hat: [] }; p.axes.forEach((v, i) => { if (v !== 0) s.a[i] = true; if (Math.abs(v) > 1.01) s.hat[i] = true; }); } return this.list;
  }
  wheel() { return this.list.find(p => wheelId(p.id)); }
  def(k) { // sensible first guess until setup has been done
    const w = this.wheel(), y = this.list.find(p => !wheelId(p.id) && p.mapping !== 'standard') , g = this.list.find(p => p.mapping === 'standard'), A = (p, i, c, f) => ({ id: p.id, i, c, f }), B = (p, btn) => ({ id: p.id, btn }), Vv = (p, bv) => ({ id: p.id, bv });
    if (this.mode === 'walk') { const s = g || w; if (!s) return null; const std = s.mapping === 'standard', x = isX(s.id); return { use: B(s, std ? 2 : x ? 8 : 10), jump: B(s, 0), pause: B(s, std ? 9 : x ? 6 : 9) }[k] || null; }
    if (this.mode === 'fly') { if (y) return { roll: A(y, 0, 0, 1), pitch: A(y, 1, 0, 1), thr: A(y, 2, 1, -1) }[k] || null; if (g) return { roll: A(g, 0, 0, 1), pitch: A(g, 1, 0, 1), yaw: A(g, 2, 0, 1), brake: B(g, 1), flapDn: B(g, 0), flapUp: B(g, 3), gear: B(g, 2), ap: B(g, 5), use: B(g, 11), view: B(g, 8), pause: B(g, 9) }[k] || null; if (w) { const x = isX(w.id); return { roll: A(w, 0, 0, .4), ap: B(w, 0), view: B(w, 3), use: B(w, x ? 8 : 10), pause: B(w, x ? 6 : 9), flapDn: B(w, 5), flapUp: B(w, 4), gear: B(w, 1) }[k] || null; } return null; }
    if (w && !logi(w.id) && w.mapping !== 'standard') return k === 'steer' ? A(w, 0, 0, 1) : null; if (w && w.mapping !== 'standard') { const x = isX(w.id); return { steer: A(w, 0, 0, 1), gas: A(w, x ? 1 : 2, 1, -1), brk: A(w, x ? 2 : 5, 1, -1), clutch: A(w, x ? 5 : 1, 1, -1), up: B(w, 4), dn: B(w, 5), horn: B(w, x ? 2 : 1), hand: B(w, x ? 1 : 2), ap: B(w, 0), cruise: B(w, x ? 9 : 11), view: B(w, 3), use: B(w, x ? 8 : 10), apUp: x ? null : B(w, 19), apDn: x ? null : B(w, 20), pause: B(w, x ? 6 : 9), ...({ g1: B(w, 12), g2: B(w, 13), g3: B(w, 14), g4: B(w, 15), g5: B(w, 16), g6: B(w, 17), gR: B(w, 18) }) }[k] || null; }
    const s = w || g; if (s) return { steer: A(s, 0, 0, 1), gas: Vv(s, 7), brk: Vv(s, 6), up: B(s, 5), dn: B(s, 4), ap: B(s, 0), hand: B(s, 1), horn: B(s, 2), view: B(s, 3), cruise: B(s, 10), use: B(s, 11), apUp: B(s, 12), apDn: B(s, 13), pause: B(s, 9) }[k] || null;
    if (y) { const f = this.all.fly, r = f.roll || A(y, 0, 0, 1), p = f.pitch || A(y, 1, 0, 1); return { steer: r, gas: { ...p, f: 2 * p.c - p.f }, brk: p }[k] || null; } return null;
  }
  get(k) { return this.b[k] && this.list.some(p => p.id === this.b[k].id) ? this.b[k] : this.def(k); }
  axis(k) { const b = this.get(k); if (!b || b.btn != null) return null; const p = this.list.find(p => p.id === b.id); if (!p) return null; if (b.bv != null) return p.buttons[b.bv]?.value || 0; if (!this.seen[p.id].a[b.i]) return null; return (p.axes[b.i] - b.c) / (b.f - b.c); }
  held(k) { const b = this.get(k); if (!b) return false; const p = this.list.find(p => p.id === b.id); if (!p) return false; return b.btn != null ? !!p.buttons[b.btn]?.pressed : b.hat != null ? Math.abs(p.axes[b.hat] - b.v) < .1 : b.bv != null ? p.buttons[b.bv]?.value > .5 : this.seen[p.id].a[b.i] && (p.axes[b.i] - b.c) / (b.f - b.c) > .5; }
  hit(k, code) { if (this.tap === k) { this.tap = null; return true; } const d = this.held(k) || this.keys.has(code), r = d && !this.prev[k]; this.prev[k] = d; return r; }
  // words for a control: the button's own name when something is connected, otherwise the key
  label(k, key) { const b = this.get(k), p = b && this.list.find(p => p.id === b.id), t = p ? b.btn != null ? btnName(p, b.btn) : b.hat != null ? 'D-pad' : '' : ''; return t ? `${t} (or key ${key})` : key; }
  walk(dt) { const K = (...c) => c.some(q => this.keys.has(q)) ? 1 : 0; let f = K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown'), s = K('KeyD') - K('KeyA'), yaw = K('ArrowRight', 'KeyE') - K('ArrowLeft', 'KeyQ'), pitch = 0, run = K('ShiftLeft', 'ShiftRight'); const dz = v => Math.abs(v) < .15 ? 0 : v; for (const p of this.list) { if (p.mapping === 'standard' && !wheelId(p.id)) { f -= dz(p.axes[1]); s += dz(p.axes[0]); yaw += dz(p.axes[2]) * 1.3; pitch -= dz(p.axes[3]); if (p.buttons[10]?.pressed || p.buttons[7]?.value > .4) run = 1; } else { const [x, y] = this.look(); f += Math.round(y); yaw += Math.round(x); } } return { f: cl(f), s: cl(s), yaw, pitch, run, jump: this.held('jump') || K('Space') }; }
  look() { for (const p of this.list || []) { const i = this.seen[p.id].hat.indexOf(true); if (i >= 0 && Math.abs(p.axes[i]) <= 1.01) { const a = (p.axes[i] + 1) / (2 / 7) * Math.PI / 4; return [Math.sin(a), Math.cos(a)]; } if (p.mapping === 'standard') { const g = n => p.buttons[n]?.value || 0, x = g(15) - g(14), y = g(12) - g(13); if (x || y) return [x, y]; } } return [0, 0]; }
  read(dt) {
    const K = c => this.keys.has(c) ? 1 : 0, shape = v => { const d = .015, s = Math.sign(v), a = Math.min(Math.max(Math.abs(v) - d, 0) / (1 - d), 1); return s * (a * (1 - this.expo) + a * a * a * this.expo); };
    const t = { roll: K('ArrowRight') - K('ArrowLeft'), pitch: K('ArrowDown') - K('ArrowUp'), yaw: K('KeyE') - K('KeyQ') }; for (const k in t) this.kb[k] += Math.max(-dt * 2.2, Math.min(dt * 2.2, t[k] * .75 - this.kb[k]));
    const g = k => { const v = this.axis(k); return (v == null ? 0 : shape(cl(v))) + this.kb[k]; }, l = this.axis('thr');
    return { roll: cl(g('roll')), pitch: cl(g('pitch')), yaw: cl(g('yaw')), lever: l == null ? null : cl(l * 1.04 - .02, 0, 1), dThr: K('KeyW') - K('KeyS'), brake: this.held('brake') || K('Space') ? 1 : 0, trim: (this.held('trimUp') || K('PageDown') ? 1 : 0) - (this.held('trimDn') || K('PageUp') ? 1 : 0) };
  }
  // steering, pedals and gears. kmh tames the keyboard at speed; a real wheel is passed straight through
  drive(dt, kmh) {
    const K = (...c) => c.some(q => this.keys.has(q)) ? 1 : 0, lim = Math.max(.12, 1 / (1 + (kmh / 62) ** 1.6)), ts = (K('ArrowRight', 'KeyD') - K('ArrowLeft', 'KeyA')) * lim; const sp = ts ? 1.5 : 3; this.kb.steer += cl(ts - this.kb.steer, -dt * sp, dt * sp); for (const [k, v] of [['gas', K('ArrowUp', 'KeyW')], ['brk', K('ArrowDown', 'KeyS')]]) this.kb[k] += cl(v - this.kb[k], -dt * 6, dt * 2.6);
    const raw = this.axis('steer'), b = this.get('steer'), wh = b && (b.wheel || wheelId(b.id)), ped = k => { const v = this.axis(k); return v == null ? 0 : cl((v - .03) / .94, 0, 1); }; const st = raw == null ? 0 : wh ? cl(raw * this.lock / this.range) : cl(Math.sign(raw) * Math.max(Math.abs(raw) - .04, 0) ** 1.5) * Math.max(.3, 1 / (1 + (kmh / 130) ** 2));
    let gear = null; for (let i = 1; i <= 6; i++) if (this.held('g' + i)) gear = i; if (this.held('gR')) gear = -1; const stick = this._st = this._st || gear != null;
    return { steer: cl(st + this.kb.steer), wheel: wh ? raw * this.lock / 2 / 57.3 : cl(st + this.kb.steer) * 2.6, gas: Math.max(ped('gas'), this.kb.gas), brake: Math.max(ped('brk'), this.kb.brk), kb: this.kb.gas > .02 || this.kb.brk > .02, clutch: Math.max(ped('clutch'), K('ShiftLeft')), hand: this.held('hand') || K('Space') ? 1 : 0, horn: this.held('horn') || K('KeyF'), gear: stick ? gear : undefined };
  }
  /* learning: call begin(kind) then poll learn() each frame until it returns a binding */
  begin(mode) { this.L = { mode, t: 0, p: new Map() }; for (const p of this.pads()) this.L.p.set(p.id, this.snap(p)); }
  snap(p) { return { base: [...p.axes], min: [...p.axes], max: [...p.axes], last: [...p.axes], still: p.axes.map(() => 0), btn: p.buttons.map(b => b.pressed), bm: p.buttons.map(() => 0) }; }
  learn(dt) {
    const L = this.L; let best = null; for (const p of this.list) { let s = L.p.get(p.id); if (!s) L.p.set(p.id, s = this.snap(p));
      if (L.mode === 'btn') { for (let i = 0; i < p.buttons.length; i++) { if (p.buttons[i].pressed && !s.btn[i]) return { id: p.id, btn: i }; s.btn[i] = p.buttons[i].pressed; } for (let i = 0; i < p.axes.length; i++) if (this.seen[p.id].hat[i] && Math.abs(p.axes[i]) <= 1.01 && Math.abs(p.axes[i] - s.base[i]) > .1) return { id: p.id, hat: i, v: p.axes[i] }; continue; }
      if (L.mode === 'spring') for (let i = 0; i < p.buttons.length; i++) { const v = p.buttons[i].value; if (v > .08 && v < .92) s.bm[i] = Math.max(s.bm[i], v); if (s.bm[i] > .5 && v < .05) return { id: p.id, bv: i }; } // triggers and pedals reported as buttons
      p.axes.forEach((v, i) => { if (this.seen[p.id].hat[i]) return; if (s.base[i] === 0 && s.last[i] === 0 && v !== 0 && L.mode !== 'lever2' && L.mode !== 'turn') s.base[i] = s.min[i] = s.max[i] = Math.abs(v) > .6 ? Math.sign(v) : v; // first real report, not a movement
        s.still[i] = Math.abs(v - s.last[i]) < .004 ? s.still[i] + dt : 0; s.last[i] = v; s.min[i] = Math.min(s.min[i], v); s.max[i] = Math.max(s.max[i], v); const d = Math.max(s.max[i] - s.base[i], s.base[i] - s.min[i]); if (!best || d > best.d) best = { d, s, p, i, v }; }); }
    if (!best) return null; const { d, s, p, i, v } = best, ext = s.max[i] - s.base[i] > s.base[i] - s.min[i] ? s.max[i] : s.min[i]; L.prog = Math.min(1, L.mode === 'turn' ? d * 5 : d);
    if (L.mode === 'turn' && Math.abs(v - s.base[i]) > .18 && s.still[i] > .25) return { id: p.id, i, c: 0, f: v > s.base[i] ? -1 : 1 }; // turned left, so right is the other way
    if (L.mode === 'spring' && d > .45 && Math.abs(v - s.base[i]) < .2 * d && s.still[i] > .12) return { id: p.id, i, c: s.base[i], f: ext }; if (L.mode === 'lever2' && d > .8 && Math.abs(v - s.base[i]) > .8 && s.still[i] > .5) return { id: p.id, i, c: s.base[i], f: v }; return null;
  }
}
/* ---------- force feedback for the PlayStation-type G29 and G923, straight over USB ---------- */
export class Force {
  get ok() { return !!window.desktop?.ffb || !!navigator.hid; }
  async connect() { if (window.desktop?.ffb) { const n = await window.desktop.ffb.start(); if (n) { this.name = n; this.d = { helper: true }; this.sign = 0; this.cal = { t: 0 }; return true; } } if (!navigator.hid) return false; const d = (await navigator.hid.requestDevice({ filters: [{ vendorId: 0x46d, productId: 0xc24f }, { vendorId: 0x46d, productId: 0xc266 }, { vendorId: 0x46d, productId: 0xc267 }] }))[0]; if (!d) return false; if (!d.opened) await d.open(); this.d = d; await this.raw([0xf5]); this.sign = 0; this.cal = { t: 0 }; return true; }
  raw(a) { if (this.d?.helper) return Promise.resolve(window.desktop.ffb.set(a[0] === 0x11 ? Math.round((a[2] - 128) / 127 * 10000) : 0, a[0] === 0x11 ? 1500 : 0)); const b = new Uint8Array(7); b.set(a); return this.d.sendReport(0, b).catch(() => { this.d = null; }); }
  // f: -1..1, pushing right. The first half second tests which way the motor turns, so it can never push the wrong way
  set(f, axis, dt) { if (!this.d) return; if (this.cal) { const c = this.cal; c.t += dt; c.x0 ??= axis; f = .22; if (c.t > .5) { const m = (axis ?? 0) - (c.x0 ?? 0); this.sign = Math.abs(m) < .004 ? 0 : Math.sign(m); this.cal = null; f = 0; if (!this.sign) { this.off(); this.failed = true; return; } } } else f = Math.max(-.7, Math.min(.7, f)) * this.sign; this.w = (this.w || 0) + dt; const v = Math.round(128 + f * 127); if (v === this.last || this.w < .012) return; this.w = 0; this.last = v; this.raw([0x11, 0x08, Math.max(0, Math.min(255, v)), 0x80]); }
  off() { if (this.d) this.raw([0x13]); this.d = null; }
}
