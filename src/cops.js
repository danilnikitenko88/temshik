// Погоня. Патрульные знают только то, что видят: потеряли, едут на последнее место и рыщут.
// Чем дольше бегаешь, тем больше машин, а с двух звёзд впереди ставят кордон.
import { createCar } from './physics.js';
import { patrol, flash } from './cars.js';
import { LINES, EDGE } from './grid.js';
import { plow } from './snow.js';
import { drive, run, bump, clamp } from './ai.js';
export function createCops({ scene, solids, nav, ground, bank, onHit, say }) {
  const mk = () => { const v = patrol(); scene.add(v.root); return { v, c: createCar(), on: false, y: 0 }; }, list = Array.from({ length: 5 }, mk), wall = [mk(), mk()], E = EDGE - 7;
  let t = 0, turn = 0, tf = 0, wallT = 0, last = null; const api = { on: false, time: 0, level: 1, caught: 0, hidden: 0, near: 999, seen: false, met: false, list, wall, start, stop, update, get all() { return [...list, ...wall].filter(p => p.on).map(p => p.c); } };
  const show = p => { const c = p.c; p.y += (ground(c.x, c.z) - p.y) * .2; p.v.root.position.set(c.x, p.y, c.z); p.v.root.rotation.set(c.pitch, -c.psi, c.roll, 'YXZ'); };
  function place(p, me, dist) {
    const F = nav.field(me.x, me.z, 50); let best = null; const h = Math.atan2(me.u * Math.sin(me.psi) + me.v * Math.cos(me.psi), me.u * Math.cos(me.psi) - me.v * Math.sin(me.psi));
    for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, d = dist * (.8 + Math.random() * .5), q = nav.free(clamp(me.x + Math.sin(a) * d, -E, E), clamp(me.z - Math.cos(a) * d, -E, E)); if (!q) continue; const dd = nav.dist(F, ...q), sees = nav.sees(me.x, me.z, ...q), s = (dd < 0 ? 999 : Math.abs(dd - dist * 1.25)) + (sees ? 40 : 0) + (list.some(o => o !== p && o.on && Math.hypot(o.c.x - q[0], o.c.z - q[1]) < 12) ? 99 : 0) - (me.speed > 6 ? Math.cos(a - h) * 14 : 0); if (!best || s < best[0]) best = [s, ...q]; }
    const [, x, z] = best, w = nav.path(F, x, z, 3).pop() || [me.x, me.z]; p.c = createCar(x, z, Math.atan2(w[0] - x, -(w[1] - z))); p.c.u = 10; p.c.wf = p.c.wr = 31; p.c.tune = p.c.health = 1; p.c.grip = 1.02; Object.assign(p, { on: true, daze: -9, back: 0, stuck: 0, far: 0, F: null, goal: null, y: ground(x, z) }); p.v.root.visible = true; show(p);
  }
  function start(me, level = 1) { stop(); api.on = true; api.time = api.caught = api.hidden = 0; api.met = false; api.level = api.base = level; last = { x: me.x, z: me.z, t: 0 }; wallT = 10; for (let i = 0; i <= level; i++) place(list[i], me, 55 + i * 18); }
  function stop() { api.on = false; for (const p of [...list, ...wall]) { p.on = false; p.v.root.visible = false; } }
  // Кордон поперёк дороги, с одной стороны щель
  function block(me) {
    const s = Math.sin(me.psi), q = -Math.cos(me.psi), ax = Math.abs(s) > Math.abs(q), dir = Math.sign(ax ? s : q), line = LINES.reduce((a, b) => Math.abs(b - (ax ? me.z : me.x)) < Math.abs(a - (ax ? me.z : me.x)) ? b : a); if (Math.abs(line - (ax ? me.z : me.x)) > 7) return false;
    const pos = (ax ? me.x : me.z) + dir * 105; if (Math.abs(pos) > EDGE - 18 || LINES.some(l => Math.abs(l - pos) < 13)) return false; const side = Math.random() < .5 ? -1 : 1;
    wall.forEach((p, i) => { const off = side * (i ? .1 : 5.3); p.c = ax ? createCar(pos, line + off, 0) : createCar(line + off, pos, Math.PI / 2); p.on = true; p.v.root.visible = true; p.y = ground(p.c.x, p.c.z); show(p); }); say('Впереди кордон, ищи щель!'); return true;
  }
  function update(dt, me) {
    if (!api.on) return; t += dt; api.time += dt; flash(t); const lv = Math.min(4, api.base + (api.time / 42 | 0)); if (lv > api.level) { api.level = lv; say(lv >= 4 ? 'Подняли весь отдел!' : 'Подъехала подмога'); }
    for (let i = 0; i <= api.level; i++) if (!list[i].on) place(list[i], me, 95);
    api.near = 999; let seen = false, grab = false;
    for (const p of list) { if (!p.on) continue; const c = p.c, dx = me.x - c.x, dz = me.z - c.z, d = Math.hypot(dx, dz); p.d = d; api.near = Math.min(api.near, d); const front = (dx * Math.sin(c.psi) - dz * Math.cos(c.psi)) / (d || 1); p.see = d < 11 || d < 72 && (front > .25 || d < 18) && nav.sees(c.x, c.z, me.x, me.z); if (p.see) seen = true; if (d < 7) grab = true; }
    api.seen = seen; if (seen) { api.met = true; const s = Math.sin(me.psi), q = Math.cos(me.psi); last = { x: me.x, z: me.z, vx: me.u * s + me.v * q, vz: -me.u * q + me.v * s, t: 0 }; } else last.t += dt;
    // Цели: первый висит на хвосте, остальные режут путь
    tf += dt; if (tf > .13) { tf = 0; const on = list.filter(p => p.on), p = on[turn++ % on.length], i = list.indexOf(p); let x = last.x, z = last.z; if (seen) { const k = p.d < 26 ? 0 : i === 0 ? .4 : 1.2 + i * .8; x += (last.vx || 0) * k; z += (last.vz || 0) * k; } else if (last.t < 2.2) { x += (last.vx || 0) * 1.6; z += (last.vz || 0) * 1.6; } else { if (!p.roam || Math.hypot(p.roam[0] - p.c.x, p.roam[1] - p.c.z) < 12) { const r = 30 + last.t * 5; p.roam = [last.x + (last.vx || 0) * 3 + (Math.random() - .5) * 2 * r, last.z + (last.vz || 0) * 3 + (Math.random() - .5) * 2 * r]; } [x, z] = p.roam; } if (seen) p.roam = null; p.goal = { x: clamp(x, -E, E), z: clamp(z, -E, E) }; p.F = nav.field(p.goal.x, p.goal.z, 60); }
    const top = (24.5 + api.level * 1.2) * clamp(1 - (api.time - 85) / 110, .5, 1);
    for (const p of list) {
      if (!p.on) continue; const c = p.c; c.bank = plow(c); const inp = p.goal ? drive(p, c, p.see ? me : p.goal, p.F, nav, seen ? top : top * .75, dt, 1) : { steer: 0, gas: .5, brake: 0, hand: 0 }; p.daze = (p.daze || 0) - dt; if (p.daze > 0) { inp.gas = 0; inp.brake = .5; } run(p, c, inp, dt, solids);
      const h = bump(c, me); if (h > .8) { me.hit = Math.max(me.hit, Math.min(1, h / 12)); onHit(h * .55); if (h > 1.6 && p.daze < -2) p.daze = 1.3; } for (const o of list) if (o.on && o !== p && list.indexOf(o) > list.indexOf(p)) bump(c, o.c);
      p.far = p.d > 190 ? p.far + dt : 0; if (p.far > 3 && seen) place(p, me, 100); show(p);
    }
    for (const p of wall) if (p.on) { const c = p.c, h = bump(c, me); if (h > .8) { me.hit = Math.max(me.hit, Math.min(1, h / 12)); onHit(h); } run(p, c, { steer: 0, gas: 0, brake: 0, hand: 1 }, dt, solids); show(p); if (Math.hypot(c.x - me.x, c.z - me.z) > 170) { p.on = false; p.v.root.visible = false; } }
    wallT -= dt; if (api.level >= 2 && wallT < 0 && seen && me.speed > 11 && !wall.some(p => p.on)) wallT = block(me) ? 15 : 1;
    api.caught = clamp(api.caught + (grab && me.speed < 2.5 ? dt / 2.4 : -dt / 1.6), 0, 1); api.hidden = clamp(api.hidden + (!seen && (api.met || api.time > 14) ? dt / (5 + api.level) : -dt / 2), 0, 1);
  }
  return api;
}
