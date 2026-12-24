// Навигатор: сетка 5 м, волна от цели. Один и тот же для стрелок на снегу и для полиции.
import { EDGE, cast } from './grid.js';
const S = 5, N = Math.ceil((EDGE + 4) * 2 / S), O = -N * S / 2;
export function createNav(solids, bank) {
  const wall = new Uint8Array(N * N), id = (x, z) => { const i = Math.floor((x - O) / S), j = Math.floor((z - O) / S); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; }, cx = k => O + (k % N + .5) * S, cz = k => O + ((k / N | 0) + .5) * S;
  const near = (x, z, r) => solids.some(s => s.r ? Math.hypot(x - s.x, z - s.z) < r + s.r : x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r);
  for (let k = 0; k < N * N; k++) wall[k] = bank(cx(k), cz(k)) > .2 ? 1 : 0;
  for (const s of solids) { const r = 1.9, e = (s.r || 0) + r, x0 = s.r ? s.x - e : s.x0 - r, x1 = s.r ? s.x + e : s.x1 + r, z0 = s.r ? s.z - e : s.z0 - r, z1 = s.r ? s.z + e : s.z1 + r, c = v => Math.max(0, Math.min(N - 1, v)); for (let i = c(Math.floor((x0 - O) / S)); i <= c(Math.floor((x1 - O) / S)); i++) for (let j = c(Math.floor((z0 - O) / S)); j <= c(Math.floor((z1 - O) / S)); j++) { const k = j * N + i, x = cx(k), z = cz(k); if (s.r ? Math.hypot(x - s.x, z - s.z) < e : x > x0 && x < x1 && z > z0 && z < z1) wall[k] = 1; } }
  const free = (x, z) => { let k = id(x, z); if (k >= 0 && !wall[k]) return k; for (let r = 1; r < 7; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = id(x + i * S, z + j * S); if (q >= 0 && !wall[q]) return q; } return -1; };
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], Q = new Int32Array(N * N);
  for (let i = 0; i < N; i++) wall[i] = wall[(N - 1) * N + i] = wall[i * N] = wall[i * N + N - 1] = 1; // край закрыт, дальше границы можно не проверять
  function field(x, z, max = 9999, seeds) {
    const d = new Int16Array(N * N).fill(-1), s = free(x, z); if (s < 0 && !seeds) return d; let a = 0, b = 0; if (seeds) { for (const [p, q] of seeds) { const k = id(p, q); if (k >= 0 && !wall[k] && d[k]) { d[k] = 0; Q[b++] = k; } } } else { Q[b++] = s; d[s] = 0; }
    while (a < b) {
      const k = Q[a++], v = d[k] + 1; if (v > max) break; const r = !wall[k + 1], l = !wall[k - 1], u = !wall[k + N], o = !wall[k - N];
      if (r && d[k + 1] < 0) { d[k + 1] = v; Q[b++] = k + 1; } if (l && d[k - 1] < 0) { d[k - 1] = v; Q[b++] = k - 1; } if (u && d[k + N] < 0) { d[k + N] = v; Q[b++] = k + N; } if (o && d[k - N] < 0) { d[k - N] = v; Q[b++] = k - N; }
      if (r && u && !wall[k + N + 1] && d[k + N + 1] < 0) { d[k + N + 1] = v; Q[b++] = k + N + 1; } if (r && o && !wall[k - N + 1] && d[k - N + 1] < 0) { d[k - N + 1] = v; Q[b++] = k - N + 1; }
      if (l && u && !wall[k + N - 1] && d[k + N - 1] < 0) { d[k + N - 1] = v; Q[b++] = k + N - 1; } if (l && o && !wall[k - N - 1] && d[k - N - 1] < 0) { d[k - N - 1] = v; Q[b++] = k - N - 1; }
    }
    return d;
  }
  function path(d, x, z, len) { let k = free(x, z); const o = []; if (k < 0 || d[k] < 0) return o; for (let t = 0; t < len && d[k] > 0; t++) { const i = k % N, j = k / N | 0; for (const [p, q] of D) { const u = i + p, v = j + q; if (u < 0 || v < 0 || u >= N || v >= N) continue; const n = v * N + u; if (d[n] === d[k] - 1 && !(p && q && (wall[j * N + u] || wall[v * N + i]))) { k = n; break; } } o.push([cx(k), cz(k)]); } return o; }
  const clear = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2); for (let i = 1; i <= n; i++) { const k = id(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); if (k < 0 || wall[k]) return false; } return true; };
  // Видно ли: мешают только дома, а не столбы и сугробы
  const big = solids.filter(s => !s.r && s.h > 1.5), sees = (x0, z0, x1, z1) => { const d = Math.hypot(x1 - x0, z1 - z0) || 1; return cast(big, x0, z0, (x1 - x0) / d, (z1 - z0) / d, d) >= d; };
  return { field, path, clear, sees, free: (x, z) => { const k = free(x, z); return k < 0 ? null : [cx(k), cz(k)]; }, dist: (d, x, z) => { const k = free(x, z); return k < 0 || d[k] < 0 ? -1 : d[k] * S * 1.12; }, near };
}
