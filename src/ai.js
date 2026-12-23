// Водитель для патруля и соперников, плюс столкновения машин
import { CAR, stepCar, collide } from './physics.js';
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const RT = [1.15, 0, -1.15];
// st: состояние водителя, g: цель {x,z,u?,v?,psi?}, F: волна к цели
export function drive(st, c, g, F, nav, top, dt, ram = 0) {
  const d = Math.hypot(g.x - c.x, g.z - c.z); let gx, gz, look;
  if (d < 9 || nav.clear(c.x, c.z, g.x, g.z)) { const k = g.u === undefined ? 0 : clamp(d / 26, 0, 1.2), s = Math.sin(g.psi || 0), q = Math.cos(g.psi || 0); gx = g.x + ((g.u || 0) * s + (g.v || 0) * q) * k; gz = g.z + (-(g.u || 0) * q + (g.v || 0) * s) * k; look = Math.max(d, 16); }
  else { const w = F ? nav.path(F, c.x, c.z, 14) : []; gx = g.x; gz = g.z; look = 5; for (let i = w.length - 1; i >= 0; i--) if (i < 1 || nav.clear(c.x, c.z, w[i][0], w[i][1])) { [gx, gz] = w[i]; look = Math.hypot(gx - c.x, gz - c.z); break; } }
  const err = wrap(Math.atan2(gx - c.x, -(gz - c.z)) - c.psi), slow = ram && d < 9 && Math.hypot(g.u || 0, g.v || 0) < 4 ? 4 : 99, want = Math.min(slow, clamp((8 + look * .62) * (1 - .55 * clamp(Math.abs(err) / 1.1, 0, 1)), 6, top));
  if (st.back > 0) { st.back -= dt; return { steer: -Math.sign(err || 1) * .8, gas: 0, brake: 1, hand: 0 }; }
  st.stuck = c.speed < 1.2 && d > 7 ? (st.stuck || 0) + dt : 0; if (st.stuck > .9) { st.back = 1.2; st.stuck = 0; }
  return { steer: clamp(err * 1.9 - c.r * .22, -1, 1), gas: c.u < want ? clamp((want - c.u) / 3 + .3, 0, 1) : 0, brake: c.u > want + 2.5 ? .8 : 0, hand: 0 };
}
export function run(st, c, inp, dt, solids) { for (let i = 0, n = Math.max(1, Math.ceil(dt * 240 - .05)); i < n; i++) stepCar(c, inp, dt / n); return collide(c, solids); }
// Удар двух машин на полной физике. b.impact пишется для вмятин
export function bump(a, b, soft = .5) {
  if (Math.abs(a.x - b.x) > 5.4 || Math.abs(a.z - b.z) > 5.4) return 0; const sa = Math.sin(a.psi), ca = Math.cos(a.psi), sb = Math.sin(b.psi), cb = Math.cos(b.psi); let best = 0;
  for (const f of a.spec.hull) for (const g of b.spec.hull) {
    const dx = b.x + sb * g - a.x - sa * f, dz = b.z - cb * g - a.z + ca * f, d = Math.hypot(dx, dz), R = 1.8; if (d >= R || d < 1e-5) continue; const nx = dx / d, nz = dz / d, pen = (R - d) / 2; a.x -= nx * pen; a.z -= nz * pen; b.x += nx * pen; b.z += nz * pen;
    const na = [nx * sa - nz * ca, nx * ca + nz * sa], nb = [nx * sb - nz * cb, nx * cb + nz * sb], vn = (b.u * nb[0] + (b.v + b.r * g) * nb[1]) - (a.u * na[0] + (a.v + a.r * f) * na[1]); if (vn >= 0) continue;
    const aa = f * na[1], ab = g * nb[1], j = -1.2 * vn / (2 / CAR.mass + (aa * aa + ab * ab) / CAR.inertia); a.u -= j * na[0] / CAR.mass; a.v -= j * na[1] / CAR.mass; a.r -= j * aa / CAR.inertia; b.u += j * nb[0] / CAR.mass; b.v += j * nb[1] / CAR.mass; b.r += j * ab / CAR.inertia; b.r *= .85;
    if (-vn > best) { best = -vn; b.impact = { v: best * soft, fwd: g - nb[0] * .9, right: -nb[1] * .9, nu: nb[0], nv: nb[1], pole: false }; }
  }
  return best * soft;
}
// Удар о лёгкую машину трафика: у неё только скорость и вращение
export function shove(c, o, soft = .5) {
  if (Math.abs(c.x - o.x) > 5 || Math.abs(c.z - o.z) > 5) return 0; const s = Math.sin(c.psi), q = Math.cos(c.psi), so = Math.sin(o.psi), co = Math.cos(o.psi), MO = 1350; let best = 0;
  for (const g of c.spec.hull) for (const f of RT) {
    const dx = c.x + s * g - o.x - so * f, dz = c.z - q * g - o.z + co * f, d = Math.hypot(dx, dz), R = 1.78; if (d >= R || d < 1e-5) continue; const nx = dx / d, nz = dz / d; c.x += nx * (R - d) * .5; c.z += nz * (R - d) * .5; o.x -= nx * (R - d) * .5; o.z -= nz * (R - d) * .5;
    const nu = nx * s - nz * q, nv = nx * q + nz * s, vn = c.u * nu + (c.v + c.r * g) * nv - (o.vx * nx + o.vz * nz); if (vn >= 0) continue; const arm = g * nv, j = -1.2 * vn / (1 / CAR.mass + arm * arm / CAR.inertia + 1 / MO);
    c.u += j * nu / CAR.mass; c.v += j * nv / CAR.mass; c.r += j * arm / CAR.inertia; c.r *= .85; o.vx -= j * nx / MO; o.vz -= j * nz / MO; o.w += (so * f * nz + co * f * nx) * -j / 2600;
    if (-vn > best) { best = -vn; c.impact = { v: best * soft, fwd: g - nu * .9, right: -nv * .9, nu, nv, pole: false }; }
  }
  return best * soft;
}
