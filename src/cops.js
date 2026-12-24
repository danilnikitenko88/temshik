// Погоня. Патрульные знают только то, что видят: потеряли, едут на последнее место и рыщут.
// Чем дольше бегаешь, тем больше машин. С двух звёзд впереди кордон со щелью, с трёх улицу перекрывают целиком.
// Догнали: бьют в заднее крыло, чтобы развернуть. Спасение: двор и погашенные фары.
import { createCar } from './physics.js';
import { patrol, flash } from './cars.js';
import { LINES, EDGE } from './grid.js';
import { plow } from './snow.js';
import { drive, run, bump, clamp } from './ai.js';
// Двор: внутри квартала, подальше от улиц. Площадь в центре голая, там не спрячешься
export const yard = (x, z) => !(Math.abs(x) < 66 && Math.abs(z) < 66) && Math.min(...LINES.map(l => Math.abs(l - x))) > 13 && Math.min(...LINES.map(l => Math.abs(l - z))) > 13;
// С какого расстояния тебя видно
export const sight = me => { if (!me.dark) return 62; const r = yard(me.x, me.z) ? me.speed < 3 ? 13 : 26 : me.speed < 2 ? 30 : 46; return r + (me.brake > .1 && me.speed > .5 ? 14 : 0); };
export function createCops({ scene, solids, nav, ground, bank, onHit, say }) {
  const mk = () => { const v = patrol(); scene.add(v.root); return { v, c: createCar(), on: false, y: 0 }; }, list = Array.from({ length: 5 }, mk), wall = Array.from({ length: 6 }, mk), E = EDGE - 7;
  let t = 0, turn = 0, tf = 0, wallT = 0, last = null; const api = { on: false, time: 0, level: 1, caught: 0, hidden: 0, near: 999, seen: false, met: false, lurk: false, list, wall, start, stop, update, get all() { return [...list, ...wall].filter(p => p.on).map(p => p.c); } };
  const show = p => { const c = p.c; p.y += (ground(c.x, c.z) - p.y) * .2; p.v.root.position.set(c.x, p.y, c.z); p.v.root.rotation.set(c.pitch, -c.psi, c.roll, 'YXZ'); };
  function place(p, me, dist) {
    const F = nav.field(me.x, me.z, 50); let best = null; const h = Math.atan2(me.u * Math.sin(me.psi) + me.v * Math.cos(me.psi), me.u * Math.cos(me.psi) - me.v * Math.sin(me.psi));
    for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, d = dist * (.8 + Math.random() * .5), q = nav.free(clamp(me.x + Math.sin(a) * d, -E, E), clamp(me.z - Math.cos(a) * d, -E, E)); if (!q) continue; const dd = nav.dist(F, ...q), sees = nav.sees(me.x, me.z, ...q), s = (dd < 0 ? 999 : Math.abs(dd - dist * 1.25)) + (sees ? 40 : 0) + (list.some(o => o !== p && o.on && Math.hypot(o.c.x - q[0], o.c.z - q[1]) < 12) ? 99 : 0) - (me.speed > 6 ? Math.cos(a - h) * 14 : 0); if (!best || s < best[0]) best = [s, ...q]; }
    const [, x, z] = best, w = nav.path(F, x, z, 3).pop() || [me.x, me.z]; p.c = createCar(x, z, Math.atan2(w[0] - x, -(w[1] - z))); p.c.u = 10; p.c.wf = p.c.wr = 31; p.c.tune = p.c.health = 1; p.c.grip = 1.02; Object.assign(p, { on: true, daze: -9, back: 0, stuck: 0, far: 0, pit: 1.5, F: null, goal: null, y: ground(x, z) }); p.v.root.visible = true; show(p);
  }
  function start(me, level = 1) { stop(); api.on = true; api.time = api.caught = api.hidden = 0; api.met = false; api.level = api.base = level; last = { x: me.x, z: me.z, t: 0 }; wallT = 7; for (let i = 0; i <= level; i++) place(list[i], me, 55 + i * 18); }
  function stop() { api.on = false; for (const p of [...list, ...wall]) { p.on = false; p.v.root.visible = false; } }
  // Кордон поперёк дороги, с одной стороны щель
  function block(me, full) {
    const free = wall.filter(p => !p.on); if (free.length < (full ? 3 : 2)) return false;
    const s = Math.sin(me.psi), q = -Math.cos(me.psi), ax = Math.abs(s) > Math.abs(q), dir = Math.sign(ax ? s : q), line = LINES.reduce((a, b) => Math.abs(b - (ax ? me.z : me.x)) < Math.abs(a - (ax ? me.z : me.x)) ? b : a); if (Math.abs(line - (ax ? me.z : me.x)) > 7) return false;
    const pos = (ax ? me.x : me.z) + dir * (full ? 125 : 105); if (Math.abs(pos) > EDGE - 18 || LINES.some(l => Math.abs(l - pos) < 13)) return false; const side = Math.random() < .5 ? -1 : 1;
    free.slice(0, full ? 3 : 2).forEach((p, i) => { const off = full ? (i - 1) * 5.4 : side * (i ? .1 : 5.3); p.c = ax ? createCar(pos, line + off, 0) : createCar(line + off, pos, Math.PI / 2); p.on = true; p.v.root.visible = true; p.y = ground(p.c.x, p.c.z); show(p); }); say(full ? 'Улицу перекрыли! Уходи дворами' : 'Впереди кордон, ищи щель!'); return true;
  }
  function update(dt, me) {
    if (!api.on) return; t += dt; api.time += dt; flash(t); const lv = Math.min(4, api.base + (api.time / 34 | 0)); if (lv > api.level) { api.level = lv; say(lv >= 4 ? 'Подняли весь отдел!' : 'Подъехала подмога'); }
    for (let i = 0; i <= api.level; i++) if (!list[i].on) place(list[i], me, 95);
    api.near = 999; let seen = false, grab = false; const far = sight(me) * (api.clear || 1); api.lurk = !!me.dark && me.speed < 3 && yard(me.x, me.z);
    for (const p of list) { if (!p.on) continue; const c = p.c, dx = me.x - c.x, dz = me.z - c.z, d = Math.hypot(dx, dz); p.d = d; api.near = Math.min(api.near, d); const front = (dx * Math.sin(c.psi) - dz * Math.cos(c.psi)) / (d || 1); p.see = d < (me.dark ? 7 : 11) || d < far && (front > .25 || d < 18) && nav.sees(c.x, c.z, me.x, me.z); if (p.see) seen = true; if (d < 7) grab = true; }
    api.seen = seen; if (seen) { api.met = true; const s = Math.sin(me.psi), q = Math.cos(me.psi); last = { x: me.x, z: me.z, vx: me.u * s + me.v * q, vz: -me.u * q + me.v * s, t: 0 }; } else last.t += dt;
    // Цели: первый висит на хвосте, остальные режут путь
    tf += dt; if (tf > .13) { tf = 0; const on = list.filter(p => p.on), p = on[turn++ % on.length], i = list.indexOf(p); let x = last.x, z = last.z; if (seen) { const k = p.d < 26 ? 0 : i === 0 ? .4 : 1.2 + i * .8; x += (last.vx || 0) * k; z += (last.vz || 0) * k; } else if (last.t < 2.2) { x += (last.vx || 0) * 1.6; z += (last.vz || 0) * 1.6; } else { if (!p.roam || Math.hypot(p.roam[0] - p.c.x, p.roam[1] - p.c.z) < 12) { const r = 30 + last.t * 5; p.roam = [last.x + (last.vx || 0) * 3 + (Math.random() - .5) * 2 * r, last.z + (last.vz || 0) * 3 + (Math.random() - .5) * 2 * r]; } [x, z] = p.roam; } if (seen) p.roam = null; p.goal = { x: clamp(x, -E, E), z: clamp(z, -E, E) }; p.F = nav.field(p.goal.x, p.goal.z, 60); }
    const top = (21.5 + api.level * 1.3) * (me.spec?.pace || 1) * clamp(1 - (api.time - 90) / 160, .7, 1), ms = Math.sin(me.psi), mq = Math.cos(me.psi); let ram = null;
    for (const p of list) if (p.on) { p.pit -= dt; if (p.see && p.d < 13 && me.speed > 7 && p.pit < 0 && !(p.daze > 0) && (!ram || p.d < ram.d)) ram = p; }
    for (const p of list) {
      if (!p.on) continue; const c = p.c; c.bank = plow(c); let aim = p.see ? me : p.goal, sp = seen ? top : top * .75;
      // Удар в заднее крыло: сначала пристроиться сбоку, потом довернуть
      if (p === ram) { const dx = c.x - me.x, dz = c.z - me.z, f = dx * ms - dz * mq, r = dx * mq + dz * ms, sd = r < 0 ? -1 : 1, near = f > -5.5 && f < 2 && Math.abs(r) < 4.2, a = -1.5, b = near ? -sd * .6 : sd * 2.3; aim = { x: me.x + ms * a + mq * b, z: me.z - mq * a + ms * b, u: me.u, v: me.v, psi: me.psi }; sp = Math.min(top + 3, me.speed + (near ? 3 : 7)); }
      const inp = p.goal ? drive(p, c, aim, p.F, nav, sp, dt, 1) : { steer: 0, gas: .5, brake: 0, hand: 0 }; p.daze = (p.daze || 0) - dt; if (p.daze > 0) { inp.gas = 0; inp.brake = .5; } run(p, c, inp, dt, solids);
      const h = bump(c, me); if (h > .8) { me.hit = Math.max(me.hit, Math.min(1, h / 12)); onHit(h * .55); if (p === ram && h > .5) { const dx = c.x - me.x, dz = c.z - me.z, f = dx * ms - dz * mq, r = dx * mq + dz * ms; if (f < .8) { me.r += (r > 0 ? 1 : -1) * Math.min(1.1, .45 + h * .16); me.v -= Math.sign(r) * 1.2; } for (const o of list) o.pit = Math.max(o.pit, 4.5); p.pit = 7; p.daze = 1.4; api.rams = (api.rams || 0) + 1; } else if (h > 1.6 && p.daze < -2) p.daze = 1.1; } for (const o of list) if (o.on && o !== p && list.indexOf(o) > list.indexOf(p)) bump(c, o.c);
      p.far = p.d > 190 ? p.far + dt : 0; if (p.far > 3 && seen) place(p, me, 100); show(p);
    }
    for (const p of wall) if (p.on) { const c = p.c, h = bump(c, me); if (h > .8) { me.hit = Math.max(me.hit, Math.min(1, h / 12)); onHit(h); } run(p, c, { steer: 0, gas: 0, brake: 0, hand: 1 }, dt, solids); show(p); if (Math.hypot(c.x - me.x, c.z - me.z) > 170) { p.on = false; p.v.root.visible = false; } }
    wallT -= dt; if (api.level >= 2 && wallT < 0 && seen && me.speed > 11 ) { const full = api.level >= 3 && Math.random() < .55; wallT = block(me, full) ? 11 : 1; }
    api.caught = clamp(api.caught + (grab && me.speed < 2.5 ? dt / 2 : -dt / 1.8), 0, 1); api.hidden = clamp(api.hidden + (!seen && (api.met || api.time > 14) ? dt / (6 + api.level * 1.3) * (api.lurk ? 2.6 : me.dark ? 1.3 : 1) : -dt / 1.5), 0, 1);
  }
  return api;
}
