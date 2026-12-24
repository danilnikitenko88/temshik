// Навигатор: ведёт только по улицам, как настоящий. Во двор сворачивает в самом конце, срезать игрок может сам.
import { LINES } from './grid.js';
const A0 = LINES[0], A1 = LINES[LINES.length - 1], clamp = (x, a, b) => Math.max(a, Math.min(b, x)), hyp = Math.hypot;
const lineOf = v => LINES.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
// Ближайшая точка улицы. axis: вдоль какой оси идёт улица. ax: какую предпочесть на перекрёстке
export function snap(x, z, ax) { const lx = lineOf(x), lz = lineOf(z), dx = Math.abs(x - lx), dz = Math.abs(z - lz), axis = dx < 10 && dz < 10 && ax ? ax : dx < dz ? 'z' : 'x'; return axis === 'z' ? { axis, x: lx, z: clamp(z, A0, A1), off: dx } : { axis, x: clamp(x, A0, A1), z: lz, off: dz }; }
// От точки на улице до точки на улице, сворачивая только на перекрёстках. dir: куда едем, [dx, dz]
export function streets(p, a, dir) {
  const same = p.axis === a.axis && (p.axis === 'z' ? p.x === a.x : p.z === a.z); if (same) return [[a.x, a.z]];
  const along = p.axis === 'z' ? p.z : p.x, i = clamp(LINES.findIndex(l => l >= along), 1, LINES.length - 1); let best = null;
  for (const l of [LINES[i - 1], LINES[i]]) {
    const n = p.axis === 'z' ? [p.x, l] : [l, p.z], d = l - along, back = dir ? (p.axis === 'z' ? dir[1] : dir[0]) * Math.sign(d) < -.4 && Math.abs(d) > 9 : false, cost = Math.abs(d) + Math.abs(n[0] - a.x) + Math.abs(n[1] - a.z) + (back ? 120 : 0);
    if (!best || cost < best.cost - .01) best = { n, cost };
  }
  const o = [best.n], n = best.n;   // последний отрезок обязан идти по улице цели
  if (a.axis === 'z') { if (n[0] !== a.x) o.push([a.x, n[1]]); } else if (n[1] !== a.z) o.push([n[0], a.z]);
  o.push([a.x, a.z]); return o;
}
export function createGuide(nav) {
  const seeds = []; for (const l of LINES) for (let t = A0; t <= A1; t += 5) seeds.push([l, t], [t, l]); const home = nav.field(0, 0, 9999, seeds); let T = null;
  // Где съезжать с улицы: ближайшая к цели точка любой улицы
  function set(x, z, F = nav.field(x, z)) { let b = 1e9, a = null; for (const l of LINES) for (let t = A0; t <= A1; t += 5) for (const q of [{ axis: 'z', x: l, z: t }, { axis: 'x', x: t, z: l }]) { const d = nav.dist(F, q.x, q.z); if (d >= 0 && d < b) { b = d; a = q; } } const s = snap(x, z); if (s.off < 9) { a = s; b = s.off; } const tail = !a || b < 9 ? [] : nav.path(F, a.x, a.z, 80); T = { x, z, F, a, b, tail }; return F; }
  function route(c, vx = Math.sin(c.psi), vz = -Math.cos(c.psi)) {
    if (!T) return []; const s = snap(c.x, c.z, Math.abs(vx) > Math.abs(vz) ? 'x' : 'z'), end = [T.x, T.z], d = nav.dist(T.F, c.x, c.z);
    if (!T.a || d >= 0 && (d < 26 || s.off > 9 && d < T.b + 45)) return [...nav.path(T.F, c.x, c.z, 60), end];   // уже во дворе цели
    let head = [], p = s; if (s.off > 9) { head = nav.path(home, c.x, c.z, 60); const e = head[head.length - 1] || [s.x, s.z]; p = snap(...e); head.push([p.x, p.z]); }
    return [...head, ...streets(p, T.a, s.off > 9 ? null : [vx, vz]), ...T.tail, end];
  }
  return { set, route, get T() { return T; } };
}
export const length = (c, r) => { let x = c.x, z = c.z, s = 0; for (const p of r) { s += hyp(p[0] - x, p[1] - z); x = p[0]; z = p[1]; } return s; };
// Ровный шаг по ломаной, начиная от машины
export function resample(c, r, step, max) { const o = []; let x = c.x, z = c.z, left = step; for (const p of r) { let d = hyp(p[0] - x, p[1] - z); while (d >= left && o.length < max) { x += (p[0] - x) * left / d; z += (p[1] - z) * left / d; o.push([x, z]); d -= left; left = step; } left -= d; x = p[0]; z = p[1]; } return o; }
// Ближайший поворот: [метров до него, 'налево' | 'направо']
export function turn(c, r) { let x = c.x, z = c.z, s = 0, a = null; for (let i = 0; i < r.length; i++) { const p = r[i], d = hyp(p[0] - x, p[1] - z); if (d > 4) { const b = Math.atan2(p[0] - x, -(p[1] - z)); if (a !== null) { const t = Math.atan2(Math.sin(b - a), Math.cos(b - a)); if (Math.abs(t) > .7) return [s, t > 0 ? 'направо' : 'налево']; } a = b; } s += d; x = p[0]; z = p[1]; } return null; }
