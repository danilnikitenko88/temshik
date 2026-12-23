// Сетка города: 7×7 кварталов по 130 м, между ними дороги по 16 м. В центре площадка.
export const CELL = 146, HALF = 65, R = 3, LINES = Array.from({ length: 2 * R + 2 }, (_, i) => (i - R - .5) * CELL), EDGE = LINES[2 * R + 1] + 8;
export const cells = []; for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) if (i || j) cells.push([i * CELL, j * CELL]);
export const cellOf = v => Math.round(v / CELL);
// Высота земли: кварталы приподняты на бордюр
export const ground = (x, z) => { const i = cellOf(x), j = cellOf(z); if (!i && !j || Math.abs(i) > R || Math.abs(j) > R) return 0; const d = HALF - Math.max(Math.abs(x - i * CELL), Math.abs(z - j * CELL)); return d > 0 ? Math.min(.12, d * .4) : 0; };
// Дома по клеткам: физике и камере не нужно перебирать весь город
export function index(solids, S = 24, pad = 9) {
  const M = new Map(), none = []; for (const s of solids) { const r = s.r || 0, x0 = s.x0 ?? s.x - r, x1 = s.x1 ?? s.x + r, z0 = s.z0 ?? s.z - r, z1 = s.z1 ?? s.z + r; for (let i = Math.floor((Math.max(x0, -560) - pad) / S); i <= Math.floor((Math.min(x1, 560) + pad) / S); i++) for (let j = Math.floor((Math.max(z0, -560) - pad) / S); j <= Math.floor((Math.min(z1, 560) + pad) / S); j++) { const k = i * 1000 + j; let l = M.get(k); if (!l) M.set(k, l = []); l.push(s); } }
  solids.cell = (x, z) => M.get(Math.floor(x / S) * 1000 + Math.floor(z / S)) || none; return solids;
}
// Луч до ближайшего дома: точное расстояние, без шагов
export function cast(list, x, z, dx, dz, max, pad = 0, low = 1.5) {
  let best = max; for (const s of list) {
    if (s.r || s.h <= low) continue; let a = 0, b = best;
    for (const [o, d, lo, hi] of [[x, dx, s.x0 - pad, s.x1 + pad], [z, dz, s.z0 - pad, s.z1 + pad]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { b = -1; break; } } else { const p = (lo - o) / d, q = (hi - o) / d; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } if (a > b) break; }
    if (a <= b && a < best) best = a;
  } return best;
}
