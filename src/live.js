// Живой город: погода сама меняется, иногда на площади собирается сходка
import * as T from 'three';
import { oneCar } from './cars.js';
import { shove } from './ai.js';
import { PAX } from './pax.js';
import { figure, skin } from './people.js';
// sky: четыре цвета неба сверху вниз. fog: цвет и густота. grip: сцепление. sight: как далеко видят мусора
export const MOODS = {
  night: { n: 'Ночь', sky: ['#0d0f1a', '#171927', '#2c2937', '#493a42'], fog: '#262838', d: .0068, up: '#8e94ac', dn: '#57505a', h: 1.45, sun: '#b9c2de', s: .65, snow: .55, wind: 1, grip: 1, sight: 1, txt: 'Метель стихла. Обычная ночь' },
  storm: { n: 'Метель', sky: ['#15171f', '#20232d', '#2e313c', '#3c3d48'], fog: '#353947', d: .0150, up: '#9298ac', dn: '#5c5862', h: 1.5, sun: '#a9b2cc', s: .3, snow: 1, wind: 5, grip: .93, sight: .62, txt: 'Метель. Ни черта не видно, мусорам тоже' },
  dawn: { n: 'Утро', sky: ['#2b3a63', '#5a6890', '#c08a85', '#eeb07c'], fog: '#857f8d', d: .0062, up: '#bcc5e2', dn: '#86716e', h: 2.3, sun: '#ffc28f', s: 1.4, snow: .16, wind: .6, grip: 1, sight: 1.2, txt: 'Светает. Красиво, но и тебя видно дальше' },
  ice: { n: 'Гололёд', sky: ['#070a16', '#0d1424', '#1b2a3c', '#2c4250'], fog: '#1b2633', d: .0060, up: '#8fa6c4', dn: '#4c5563', h: 1.5, sun: '#cfe0ff', s: 1, snow: .05, wind: .3, grip: .76, sight: 1, txt: 'Гололёд. Тормози заранее, шипы помогут' },
};
const NUM = ['d', 'h', 's', 'snow', 'wind', 'sight'], COL = ['fog', 'up', 'dn', 'sun'];
export function createMoods(world, say, changed) {
  const mk = k => { const q = { ...MOODS[k] }; for (const c of COL) q[c] = new T.Color(q[c]); q.sky = q.sky.map(c => new T.Color(c)); return q; }, now = mk('night'); let from = mk('night'), to = from, id = 'night', k = 1, left = 130, tick = 0;
  const api = {
    now, get id() { return id; }, get grip() { return MOODS[id].grip; }, get icy() { return id === 'ice'; },
    set(n, fast, quiet) { if (n === id) return; from = mk('night'); for (const q of NUM) from[q] = now[q]; for (const q of COL) from[q].copy(now[q]); from.sky.forEach((c, i) => c.copy(now.sky[i])); const was = id; id = n; to = mk(n); k = fast ? .999 : 0; left = 150 + Math.random() * 90; changed(); if (!quiet) say(n === 'night' && was !== 'storm' ? 'Снова ночь. Дорога нормальная' : MOODS[n].txt); },
    update(dt, hold) {
      if (!hold && (left -= dt) < 0) { const o = Object.keys(MOODS).filter(q => q !== id && (id === 'night' || q === 'night' || Math.random() < .4)); api.set(o[Math.random() * o.length | 0]); }
      if (k >= 1) return; k = Math.min(1, k + dt / 9); if (k < 1 && tick++ % 4) return; const e = k * k * (3 - 2 * k); for (const q of NUM) now[q] = from[q] + (to[q] - from[q]) * e; for (const q of COL) now[q].lerpColors(from[q], to[q], e); now.sky.forEach((c, i) => c.lerpColors(from.sky[i], to.sky[i], e)); world.mood(now);
    },
  };
  return api;
}

// Сходка: круг на площади, толпа, машины. 45 секунд на то, чтобы всех удивить
const NAMES = ['Вован Пятак', 'Саня Литьё', 'Рустик 95', 'Лёха Донат', 'Дэн Выхлоп', 'Мага Тонер', 'Костян Валит'];
export function createMeet({ scene, ground, nav, sound, say }) {
  const g = new T.Group(); g.visible = false; scene.add(g); const looks = ['tolyan', 'krisa', 'major', 'kouch'], P = 7, mobs = looks.map(k => { const m = new T.InstancedMesh(figure(PAX[k].look), skin, P); m.frustumCulled = false; g.add(m); return m; });
  const cars = [['sedan', '#7a1c1c'], ['hatch', '#d8d4c8'], ['sedan', '#23262c'], ['hatch', '#24466e'], ['sedan', '#c98a1e']].map(([k, c]) => { const r = oneCar(k, c); r.visible = true; g.add(r); return { r, x: 0, z: 0, psi: 0, vx: 0, vz: 0, w: 0 }; }), o = new T.Object3D(); let folk = [], t = 0, cheer = 0;
  const m = {
    on: false, live: false, x: 0, z: 0, wait: 95, left: 0, score: 0, rivals: [], R: 21,
    open() { const s = Math.random() < .5 ? -22 : 24; Object.assign(m, { on: true, live: false, x: s, z: 0, left: 110, score: 0 }); folk = Array.from({ length: P * looks.length }, (_, i) => { const a = i / (P * looks.length) * 6.283 + Math.random() * .12, r = m.R + .4 + Math.random() * 2.2; return { a, r, d: 0, h: Math.random() * 6, x: m.x + Math.sin(a) * r, z: m.z + Math.cos(a) * r }; }).map(p => nav.near(p.x, p.z, .6) ? { ...p, hide: true } : p); cars.forEach((c, i) => { const a = i * 1.2566 + .5, r = m.R + 7; Object.assign(c, { x: m.x + Math.sin(a) * r, z: m.z + Math.cos(a) * r, psi: Math.PI - a + Math.PI / 2 - Math.PI / 2, vx: 0, vz: 0, w: 0 }); c.r.visible = !nav.near(c.x, c.z, 2); }); g.visible = true; },
    begin(rep) { m.live = true; m.left = 45; m.score = 0; const k = 1 + Math.max(0, Math.min(80, rep)) / 130; m.rivals = [...NAMES].sort(() => Math.random() - .5).slice(0, 3).map((n, i) => ({ n, s: Math.round((500 + i * 550 + Math.random() * 650) * k / 10) * 10 })).sort((a, b) => b.s - a.s); },
    // Очки только в кругу. Пятак вокруг своей оси дороже
    drift(n, me) { if (!m.live) return; if (Math.hypot(me.x - m.x, me.z - m.z) > m.R + 1) return; m.score += n * (Math.abs(me.r) > 1.4 ? 1.6 : 1); if (m.score > cheer) { cheer = m.score + 380; sound(); } },
    get place() { return 1 + m.rivals.filter(r => r.s > m.score).length; },
    close() { m.on = m.live = g.visible = false; cheer = 0; m.wait = 230 + Math.random() * 130; },
    update(dt, me, onHit) {
      if (!m.on) return; t += dt; m.left -= dt; const hot = m.live ? Math.min(1, m.score / 1500) : .15;
      folk.forEach((p, i) => { const dx = p.x + Math.sin(p.a) * p.d - me.x, dz = p.z + Math.cos(p.a) * p.d - me.z, d = Math.hypot(dx, dz), near = d < 4.2 + me.speed * .22; p.d += ((near ? 6 : 0) - p.d) * Math.min(1, dt * (near ? 9 : .8)); const x = p.x + Math.sin(p.a) * p.d, z = p.z + Math.cos(p.a) * p.d, up = Math.max(0, Math.sin(t * (5 + p.h * .4) + p.h)) * .28 * hot; o.position.set(x, ground(x, z) + up, z); o.rotation.set(0, Math.atan2(x - me.x, z - me.z), Math.sin(t * 3 + p.h) * .04); o.scale.setScalar(p.hide ? 0 : 1); o.updateMatrix(); mobs[i % looks.length].setMatrixAt(i / looks.length | 0, o.matrix); }); for (const q of mobs) q.instanceMatrix.needsUpdate = true;
      for (const c of cars) { if (!c.r.visible) continue; const h = shove(me, c); if (h > .4) onHit(h); const q = Math.exp(-dt * 1.8); c.x += c.vx * dt; c.z += c.vz * dt; c.psi += c.w * dt; c.vx *= q; c.vz *= q; c.w *= q; c.r.position.set(c.x, ground(c.x, c.z), c.z); c.r.rotation.y = -c.psi; }
    },
  };
  return m;
}
