// Заезды: в темке решает то, как ты едешь. perf 0..1 потом двигает шансы.
import * as T from 'three';
import { createCar } from './physics.js';
import { oneCar } from './cars.js';
import { drive, run as step, bump, clamp, wrap } from './ai.js';
import { EDGE } from './grid.js';
import { plow } from './snow.js';
import { PAX, createMood } from './pax.js';
// тип: [совет, множитель времени]
export const KIND = { cargo: ['Вези нежно: удары и занос портят груз', 1.15], drops: ['Раскидай по точкам, можно не останавливаться', 1], race: ['Кто первый приедет, тот и прав', 1], drift: ['Вали боком, пассажиру надо красиво', 1.5], catch: ['Догони и прижми', 1], stealth: ['Мимо патрулей тихо: до 60 и без заноса', 1.7], sweep: ['Снеси все сугробы', 1], ride: ['Вези, как просит пассажир', 1.35] };
export const NAME = { cargo: 'хрупкое', drops: 'развоз', race: 'гонка', drift: 'дрифт', catch: 'догонялки', stealth: 'тихо', sweep: 'уборка', ride: 'пассажир' };
export function createRuns({ scene, nav, ground, solids, bank, traffic, onHit, say, ping }) {
  const riv = { v: { sedan: oneCar('sedan', '#6a1fd0'), van: oneCar('van', '#d8a21c') }, c: null, on: false }; for (const k in riv.v) scene.add(riv.v[k]);
  const hg = new T.SphereGeometry(1.7, 12, 6, 0, 6.3, 0, 1.5).scale(1, .75, 1), heaps = new T.InstancedMesh(hg, new T.MeshLambertMaterial({ color: '#e4e9f4', emissive: '#5a6480', emissiveIntensity: .35 }), 10); heaps.frustumCulled = false; heaps.visible = false; scene.add(heaps); const o3 = new T.Object3D();
  let R = null; const E = EDGE - 10;
  function rival(kind, x, z, psi, tune) { riv.c = createCar(x, z, psi); riv.c.health = riv.c.tune = tune; riv.c.grip = 1.05; riv.on = true; riv.kind = kind; Object.assign(riv, { back: 0, stuck: 0, F: null, tf: 9, y: ground(x, z) }); for (const k in riv.v) riv.v[k].visible = k === kind; }
  function moveRival(dt, me, goal, top) { const c = riv.c; c.bank = plow(c); step(riv, c, drive(riv, c, goal, riv.F, nav, top * (me.spec?.pace || 1), dt), dt, solids); const h = bump(c, me, .4); if (h > .6) onHit(h); riv.y += (ground(c.x, c.z) - riv.y) * .2; const g = riv.v[riv.kind]; g.position.set(c.x, riv.y, c.z); g.rotation.set(c.pitch, -c.psi, c.roll, 'YXZ'); return h; }
  function stop() { R = null; riv.on = false; for (const k in riv.v) riv.v[k].visible = false; heaps.visible = false; traffic.hidePatrols(); }
  function start(type, me, to, road = 0, who = null) {
    stop(); const F = nav.field(to.x, to.z), len = Math.max(road, nav.dist(F, me.x, me.z)), way = nav.path(F, me.x, me.z, 400), pace = me.spec?.pace || 1; R = { type, to, F, len, perf: 1, text: '', bar: 1, point: null, time: Math.round((len / 12.5 / pace + 14) * KIND[type][1]), over: false };
    if (type === 'cargo') R.hp = 100;
    if (type === 'ride') { R.p = PAX[who]; R.mood = createMood(R.p); R.time = Math.round(R.time * (R.p.hurry || 1)); }
    if (type === 'drops') { R.pts = [.12, .36, .6, .82].map(k => { const p = way[Math.min(way.length - 1, k * way.length | 0)] || [to.x, to.z]; let q = null; for (let i = 0; i < 14 && !q; i++) { const c = nav.free(clamp(p[0] + (Math.random() - .5) * 110, -E, E), clamp(p[1] + (Math.random() - .5) * 110, -E, E)); if (c && nav.dist(F, ...c) > 0 && !nav.near(c[0], c[1], 2.6)) q = c; } return q || p; }); R.n = 0; R.point = { x: R.pts[0][0], z: R.pts[0][1], n: 'Точка 1 из 4' }; R.time += 26; }
    if (type === 'race') { const s = Math.sin(me.psi), q = Math.cos(me.psi), p = [[3.2, 0], [-3.2, 0], [0, 7], [0, -7]].map(([r, b]) => [me.x + q * r - s * b, me.z + s * r + q * b]).find(p => !nav.near(p[0], p[1], 1.6)) || [me.x, me.z]; rival('sedan', p[0], p[1], me.psi, 1.02); riv.F = F; R.wait = 1.6; }
    if (type === 'drift') { R.need = Math.round(clamp(len * 2.6, 600, 1200) / 50) * 50; R.got = 0; }
    if (type === 'catch') { const w = way[7] || way[way.length - 1] || [me.x + 30, me.z], w2 = way[9] || w; rival('van', w[0], w[1], Math.atan2(w2[0] - w[0], -(w2[1] - w[1])), .92); R.hp = 1; R.time = 90; R.cd = 0; }
    if (type === 'stealth') { R.sus = R.max = 0; const pts = way.length ? way : [[to.x, to.z]]; traffic.me = me; traffic.patrols(3, pts); }
    if (type === 'sweep') { R.h = []; for (let i = 0; i < 200 && R.h.length < 10; i++) { const x = to.x + (Math.random() - .5) * 96, z = to.z + (Math.random() - .5) * 84; if (!nav.near(x, z, 4) && !R.h.some(h => Math.hypot(h[0] - x, h[1] - z) < 11)) R.h.push([x, z, 1]); } R.time = Math.round(len / 13 + 48); heaps.visible = true; paint(); }
    return R;
  }
  function paint() { for (let i = 0; i < 10; i++) { const h = R.h[i]; o3.position.set(h ? h[0] : 0, h ? ground(h[0], h[1]) : -9, h ? h[1] : 0); o3.scale.setScalar(h ? h[2] : 0); o3.updateMatrix(); heaps.setMatrixAt(i, o3.matrix); } heaps.instanceMatrix.needsUpdate = true; }
  function update(dt, me, left) {
    if (!R) return; const t = R.type;
    if (t === 'cargo') { const g = Math.abs(me.ay), b = Math.abs(me.beta); if (me.speed > 3) R.hp -= (Math.max(0, g - 7) * 3 + (b > .22 ? 7 : 0) + me.bank * me.speed * .6) * dt; R.hp = Math.max(0, R.hp); R.perf = R.hp / 100; R.bar = R.perf; R.text = `Груз цел на ${Math.round(R.hp)}%`; }
    if (t === 'ride') { const m = R.mood; m.update(dt, me, traffic.miss); if (left < 0) m.v = Math.max(0, m.v - dt * .02); R.perf = R.bar = m.v; R.bad = m.v < .35; R.text = `Пассажир ${m.word}`; if (m.line) { R.line = m.line; m.line = null; } if (m.bail) R.bail = true; }
    if (t === 'drops') { if (R.point && Math.hypot(me.x - R.point.x, me.z - R.point.z) < 6.5) { R.n++; ping(); const p = R.pts[R.n]; R.point = p ? { x: p[0], z: p[1], n: `Точка ${R.n + 1} из 4` } : null; R.moved = true; } R.perf = R.n / 4 * (left < 0 ? .5 : 1); R.bar = R.n / 4; R.text = `Раскидал ${R.n} из 4`; }
    if (t === 'race') { const my = nav.dist(R.F, me.x, me.z), his = nav.dist(R.F, riv.c.x, riv.c.z); R.wait -= dt; if (!R.lost && !R.won && Math.hypot(me.x - R.to.x, me.z - R.to.z) < 9) { R.won = true; ping(); say('Первый! Паркуйся красиво'); } if (!R.lost && !R.won) { if (R.wait < 0) moveRival(dt, me, R.to, clamp(20.5 + (his - my) / 14, 15, 27)); if (Math.hypot(riv.c.x - R.to.x, riv.c.z - R.to.z) < 8) { R.lost = true; say('Он приехал первым. Теперь только уболтать'); } } R.perf = R.lost ? .08 : 1; R.bar = clamp(.5 + (his - my) / 120, 0, 1); R.text = R.lost ? 'Приехал вторым' : R.won ? 'Приехал первым' : his >= my ? `Ты впереди на ${Math.round(his - my)} м` : `Отстаёшь на ${Math.round(my - his)} м`; }
    if (t === 'drift') { R.perf = Math.min(1, R.got / R.need); R.bar = R.perf; R.text = `Занос ${Math.round(Math.min(R.got, R.need))} из ${R.need}`; }
    if (t === 'catch' && !R.done) {
      const c = riv.c; riv.tf += dt; if (!R.goal || riv.tf > 9 || Math.hypot(c.x - R.goal.x, c.z - R.goal.z) < 16) { let b = null; for (let i = 0; i < 14; i++) { const q = nav.free((Math.random() - .5) * 2 * E, (Math.random() - .5) * 2 * E); if (!q) continue; const d = Math.hypot(q[0] - c.x, q[1] - c.z), a = Math.abs(wrap(Math.atan2(q[0] - c.x, -(q[1] - c.z)) - Math.atan2(me.x - c.x, -(me.z - c.z)))), s = a * 40 - Math.abs(d - 150) * .3; if (!b || s > b[0]) b = [s, ...q]; } R.goal = { x: b[1], z: b[2] }; riv.F = nav.field(b[1], b[2]); riv.tf = 0; }
      const h = moveRival(dt, me, R.goal, 14.5 - (1 - R.hp) * 5), d = Math.hypot(c.x - me.x, c.z - me.z); R.cd -= dt; if (h > 1 && R.cd <= 0) { R.hp -= .18 + h * .05; R.cd = .5; } if (d < 12) R.hp -= dt * .12; R.point = { x: c.x, z: c.z, n: 'Прижми фургон', live: true }; R.bar = Math.max(0, R.hp); R.text = `Держится на ${Math.max(0, Math.round(R.hp * 100))}%`;
      if (R.hp <= 0 || left <= 0) { R.done = true; R.perf = R.hp <= 0 ? .65 + .35 * clamp(left / 50, 0, 1) : .08; R.point = null; R.moved = true; R.text = R.hp <= 0 ? 'Прижал' : 'Ушёл, зараза'; R.bar = R.perf; R.extra = Math.round(nav.dist(R.F, me.x, me.z) / 12 + 14); say(R.hp <= 0 ? 'Прижал! Теперь вези' : 'Ушёл. Едь объясняться'); }
    }
    if (t === 'stealth') {
      let see = false; const loud = me.speed > 17.2 || Math.abs(me.beta) > .24 && me.speed > 4; for (const p of traffic.pats) { if (!p.on || p.dead) { p.pol.cone.visible = false; continue; } const dx = me.x - p.x, dz = me.z - p.z, d = Math.hypot(dx, dz), a = Math.abs(wrap(Math.atan2(dx, -dz) - p.psi)), s = d < 38 && (a < .6 || d < 6) && nav.sees(p.x, p.z, me.x, me.z); p.pol.cone.visible = true; p.pol.cone.material.color.set(s ? loud ? '#ff2a1a' : '#ffb020' : '#4a86ff'); if (s) see = true; if (p.hit) { p.hit = 0; R.sus = 1; } }
      R.sus = clamp(R.sus + (see ? dt * (loud ? .75 : .09) : -dt * .12), 0, 1); R.max = Math.max(R.max, R.sus); R.perf = R.caught ? .4 : 1 - R.max * .5; R.bar = R.sus; R.bad = true; R.text = see ? loud ? 'Сбавь, смотрят!' : 'Проезжай спокойно' : 'Подозрение'; if (R.sus >= 1 && !R.caught) { R.caught = true; R.spotted = true; traffic.hidePatrols(); }
      if (R.caught) { R.text = 'Уже спалился'; R.bar = 0; }
    }
    if (t === 'sweep') { let n = 0, d = false; for (const h of R.h) { if (h[2] > 0 && Math.hypot(h[0] - me.x, h[1] - me.z) < 2.9 && me.speed > 3) { h[2] = 0; d = true; me.u *= .93; ping(); } if (!h[2]) n++; } if (d) paint(); R.perf = n / R.h.length; R.bar = R.perf; R.text = `Снёс ${n} из ${R.h.length}`; if (n === R.h.length || left <= 0) R.over = true; }
  }
  return { start, stop, update, riv, hit(h) { if (R?.type === 'cargo' && h > 1) R.hp -= h * 4.5; }, drift(n) { if (R?.type === 'drift') R.got += n; }, get now() { return R; }, get cars() { return riv.on ? [riv.c] : []; } };
}
