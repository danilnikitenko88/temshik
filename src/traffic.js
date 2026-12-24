// Трафик: ездит по полосам, тормозит, сигналит, отлетает от удара. Патрули на темках «тихо» едут тем же способом.
import * as T from 'three';
import { fleet, KINDS, patrol } from './cars.js';
import { LINES } from './grid.js';
import { shove, wrap, clamp } from './ai.js';
const COL = ['#8a8f98', '#23262c', '#b9bdc4', '#7a1c1c', '#24466e', '#d8d4c8', '#3c5a44', '#c98a1e'], N = 20, L = LINES.length;
export function createTraffic({ scene, nav, ground, solids, onHit, onHonk }) {
  const fl = Object.fromEntries(KINDS.map(k => [k, fleet(scene, k, N)])), cars = Array.from({ length: N }, (_, i) => ({ i, kind: KINDS[[0, 1, 0, 2, 0, 1][i % 6]], on: false, x: 0, z: 0, psi: 0, v: 0, vx: 0, vz: 0, w: 0 })), pats = [0, 1, 2].map(i => { const p = { i, pol: patrol(), on: false, x: 0, z: 0, psi: 0, v: 0, vx: 0, vz: 0, w: 0 }; p.pol.lights.visible = false; p.pol.cone.visible = true; scene.add(p.pol.root); return p; });
  cars.forEach(c => fl[c.kind].color(c.i, COL[c.i * 5 % COL.length])); const o3 = new T.Object3D(); let near = 0;
  const seg = (a, b) => { const dx = Math.sign(b[0] - a[0]), dz = Math.sign(b[1] - a[1]), rx = -dz * 3.3, rz = dx * 3.3; return [[LINES[a[0]] + dx * 11 + rx, LINES[a[1]] + dz * 11 + rz], [LINES[b[0]] - dx * 11 + rx, LINES[b[1]] - dz * 11 + rz]]; };
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]], ok = n => n[0] >= 0 && n[1] >= 0 && n[0] < L && n[1] < L;
  let tries = 0;   // на ходу ищем место понемногу, а не всем потоком за один кадр
  function place(c, me, first, around) { for (let t = 0; t < 24; t++) { if (!first && --tries < 0) break; const cx = around ? around[0] : me.x, cz = around ? around[1] : me.z, i = clamp(Math.round((cx - LINES[0]) / 146 + (Math.random() - .5) * (around ? 1.2 : 3)), 0, L - 1), j = clamp(Math.round((cz - LINES[0]) / 146 + (Math.random() - .5) * (around ? 1.2 : 3)), 0, L - 1), d = D[Math.random() * 4 | 0], a = [i, j], b = [i + d[0], j + d[1]]; if (!ok(b)) continue; const [p, q] = seg(a, b), k = Math.random() * .8, x = p[0] + (q[0] - p[0]) * k, z = p[1] + (q[1] - p[1]) * k, dm = Math.hypot(x - me.x, z - me.z); if (dm < (first ? 26 : 80) || dm > 190 || !first && dm < 130 && nav.sees(x, z, me.x, me.z) || [...cars, ...pats].some(o => o !== c && o.on && Math.hypot(o.x - x, o.z - z) < 12)) continue; Object.assign(c, { on: true, x, z, psi: Math.atan2(q[0] - p[0], -(q[1] - p[1])), v: 9, vx: 0, vz: 0, w: 0, a, b, wp: [q], ko: 0, wait: 0, cd: 0, top: c.pol ? 8.5 : 9 + Math.random() * 5 }); return true; } c.on = false; return false; }
  function next(c) { const back = [c.a[0] - c.b[0], c.a[1] - c.b[1]], o = D.filter(d => (d[0] !== back[0] || d[1] !== back[1]) && ok([c.b[0] + d[0], c.b[1] + d[1]])), st = o.find(d => d[0] === -back[0] && d[1] === -back[1]), d = st && Math.random() < .55 ? st : o[Math.random() * o.length | 0]; const n = [c.b[0] + d[0], c.b[1] + d[1]]; c.a = c.b; c.b = n; c.wp = seg(c.a, c.b); }
  function move(c, dt, all, me) {
    if (c.ko > 0) { c.ko -= dt; const q = Math.exp(-dt * 1.4); c.vx *= q; c.vz *= q; c.w *= Math.exp(-dt * 1.8); const nx = c.x + c.vx * dt, nz = c.z + c.vz * dt; if (solids.some(s => s.r ? Math.hypot(nx - s.x, nz - s.z) < 1 + s.r : nx > s.x0 - 1 && nx < s.x1 + 1 && nz > s.z0 - 1 && nz < s.z1 + 1)) { c.vx *= -.3; c.vz *= -.3; } else { c.x = nx; c.z = nz; } c.psi += c.w * dt; c.v = 0; return; }
    if (c.dead) return; let w = c.wp[0]; if (Math.hypot(w[0] - c.x, w[1] - c.z) < 4.5) { c.wp.shift(); if (!c.wp.length) next(c); w = c.wp[0]; }
    const err = wrap(Math.atan2(w[0] - c.x, -(w[1] - c.z)) - c.psi); let want = Math.abs(err) > .3 ? 5.5 : c.top; const s = Math.sin(c.psi), q = Math.cos(c.psi); let block = null;
    for (const o of all) { if (o === c || !o || o.on === false) continue; const dx = o.x - c.x, dz = o.z - c.z; if (Math.abs(dx) > 18 || Math.abs(dz) > 18) continue; const f = dx * s - dz * q, r = dx * q + dz * s; if (f > 0 && f < 5.5 + c.v * .8 && Math.abs(r) < 1.9) { block = o; break; } }
    if (block && (c.wait < 3.5 || block === me)) { want = 0; c.wait += dt; if (block === me && c.wait > .5 && c.cd <= 0) { c.cd = 2.5; onHonk(c); } } else if (!block) c.wait = 0; c.cd -= dt;
    c.v += clamp(want - c.v, -11 * dt, 3.5 * dt); c.psi += clamp(err, -1.7 * dt, 1.7 * dt) * Math.min(1, c.v / 3); c.vx = Math.sin(c.psi) * c.v; c.vz = -Math.cos(c.psi) * c.v; c.x += c.vx * dt; c.z += c.vz * dt;
  }
  const api = {
    cars, pats, miss: 0,
    // На вызове улицы пустые: у обоих одинаковые условия
    empty(v, me) { api.off = v; api.hidePatrols(); for (const c of cars) { c.on = false; fl[c.kind].set(c.i, null); } for (const k in fl) fl[k].flush(); if (!v) api.fill(me); },
    fill(me) { cars.forEach(c => place(c, me, true)); },
    patrols(n, pts) { pats.forEach((p, i) => { p.dead = 0; p.on = false; if (i < n) for (let t = 0; t < 6 && !p.on; t++) place(p, api.me || { x: 0, z: 0 }, true, pts[(i + 1) * pts.length / (n + 1) | 0]); p.pol.root.visible = p.on; }); },
    hidePatrols() { pats.forEach(p => { p.on = false; p.pol.root.visible = false; }); },
    update(dt, me, others) {
      api.me = me; api.miss = 0; tries = 3; if (api.off) return; const all = [me, ...others, ...cars, ...pats];
      for (const c of cars) {
        if (!c.on || Math.hypot(c.x - me.x, c.z - me.z) > 215) { c.dead = 0; place(c, me); } if (!c.on) { fl[c.kind].set(c.i, null); continue; } move(c, dt, all, me);
        const h = shove(me, c); if (h > .4) { if (h > 1.5) { c.ko = 5; c.dead = 1; } onHit(h, c); c.near = 9; } for (const o of others) if (shove(o, c) > 1.5) { c.ko = 5; c.dead = 1; }
        const d = Math.hypot(c.x - me.x, c.z - me.z); if (d < 3.1 && me.speed > 13 && !c.dead && c.near !== 9) c.near = 1; else if (d > 6) { if (c.near === 1) api.miss++; c.near = 0; }
        o3.position.set(c.x, ground(c.x, c.z), c.z); o3.rotation.set(0, -c.psi, 0); o3.updateMatrix(); fl[c.kind].set(c.i, o3.matrix);
      }
      for (const k in fl) fl[k].flush();
      for (const p of pats) { if (!p.on) continue; move(p, dt, all, me); const h = shove(me, p); if (h > .4) { onHit(h, p); if (h > 1.5) { p.ko = 3; p.dead = 1; p.hit = 1; } } p.pol.root.position.set(p.x, ground(p.x, p.z), p.z); p.pol.root.rotation.y = -p.psi; }
    },
  };
  return api;
}
