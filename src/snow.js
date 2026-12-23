// Живой снег: сугробы проминаются под машиной и остаются промятыми, колёса оставляют колею.
import * as T from 'three';
import { LITE } from './perf.js';
import { CELL, HALF, R, EDGE, cells, cellOf, ground } from './grid.js';
const GAP = 11, G = 2, ON = Math.ceil((EDGE + 8) * 2 * G), OO = -(EDGE + 8), worn = new Uint8Array(ON * ON), piles = new Map(), blocks = new Map(), key = (i, j) => (i + 9) * 32 + j + 9;
const at = (x, z) => { const i = (x - OO) * G | 0, j = (z - OO) * G | 0; return i < 0 || j < 0 || i >= ON || j >= ON ? -1 : j * ON + i; };
function raw(x, z) {
  const i = cellOf(x), j = cellOf(z); if (Math.abs(i) > R || Math.abs(j) > R) return 0; const ax = Math.abs(x - i * CELL), az = Math.abs(z - j * CELL), d = HALF - Math.max(ax, az), t = Math.min(ax, az); let v = 0;
  if (d > -.5 && d < 2.6 && t >= (i || j ? GAP : 22)) v = Math.sin(Math.PI * (d + .5) / 3.1);
  const l = piles.get(key(i, j)); if (l) for (const p of l) { const q = Math.hypot(x - p[0], z - p[1]) / p[2]; if (q < 1) v = Math.max(v, 1 - q * q); } return v;
}
// Глубина снега 0..1 с учётом уже промятого
export const bank = (x, z) => { const v = raw(x, z); if (!v) return 0; const k = at(x, z); return k < 0 ? v : v * (1 - worn[k] / 255); };

const PROF = [[-.6, 0], [-.1, .36], [.5, .74], [1.1, .86], [1.7, .72], [2.3, .36], [2.8, -.02]], PN = PROF.length;
export function buildSnow(scene, heaps, rnd) {
  for (const [x, z, r] of heaps) { const k = key(cellOf(x), cellOf(z)); if (!piles.has(k)) piles.set(k, []); piles.get(k).push([x, z, r]); }
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), out = [];
  for (const [cx, cz] of [...cells, [0, 0]]) {
    const pos = [], ix = [], gp = cx || cz ? GAP : 22, k = key(cellOf(cx), cellOf(cz));
    const ridge = (a, b, side, turn) => {
      const n = Math.round((b - a) / .85), base = pos.length / 3;
      for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n, end = Math.min(1, Math.min(i, n - i) / 3.5), f = end * (.74 + .26 * Math.sin(t * 1.3 + cx) * Math.sin(t * .47 + cz)); for (const [d, h] of PROF) { const o = side * (HALF - d + .14 * Math.sin(t * 2.1 + d * 4)), x = cx + (turn ? t : o), z = cz + (turn ? o : t); pos.push(x, h > 0 ? h * f * (.88 + rnd() * .24) + ground(x, z) * .6 : -.02, z); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < PN - 1; j++) { const q = base + i * PN + j; ix.push(q, q + PN, q + 1, q + PN, q + PN + 1, q + 1); }
    };
    for (const s of [-1, 1]) for (const turn of [false, true]) { ridge(-HALF + 1, -gp, s, turn); ridge(gp, HALF - 1, s, turn); }
    for (const [x, z, r] of piles.get(k) || []) { const A = 16, B = 6, base = pos.length / 3; for (let b = 0; b <= B; b++) for (let a = 0; a < A; a++) { const q = b / B, u = a / A * 6.2832, w = r * q * (1 + .10 * Math.sin(a * 2.3 + x)), px = x + Math.cos(u) * w, pz = z + Math.sin(u) * w; pos.push(px, ground(px, pz) + (b === B ? -.04 : r * .36 * (1 - q * q) * (.86 + rnd() * .2)), pz); } for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) { const p = base + b * A + a, q = base + b * A + (a + 1) % A; ix.push(p, q, p + A, q, q + A, p + A); } }
    const g = new T.BufferGeometry(), P = new Float32Array(pos), C = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { const v = .60 + rnd() * .07; C[i] = v; C[i + 1] = v * 1.015; C[i + 2] = v * 1.08; }
    g.setAttribute('position', new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(C, 3).setUsage(T.DynamicDrawUsage)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere();
    const buck = new Map(); for (let i = 0; i < P.length / 3; i++) { const q = Math.floor(P[i * 3] / 2) * 4096 + Math.floor(P[i * 3 + 2] / 2); let l = buck.get(q); if (!l) buck.set(q, l = []); l.push(i); }
    const m = new T.Mesh(g, mat); m.matrixAutoUpdate = false; m.userData.far = 260; scene.add(m); out.push(m); blocks.set(k, { g, P, C, y: Float32Array.from({ length: P.length / 3 }, (_, i) => P[i * 3 + 1]), buck, dirty: 0 });
  }
  return out;
}
// Машина едет: сколько снега перед ней, и промять под собой
let wait = null, tk = 0; const flush = B => { B.g.attributes.position.needsUpdate = B.g.attributes.color.needsUpdate = true; B.g.computeVertexNormals(); wait = null; };
export function plow(c) {
  tk++; if (wait && tk % (LITE ? 4 : 2) === 0) flush(wait);
  const s = Math.sin(c.psi), q = Math.cos(c.psi), W = (f, r) => [c.x + s * f + q * r, c.z - q * f + s * r]; let any = false; for (const [f, r] of [[0, 0], [2.6, .9], [2.6, -.9], [-2.6, .9], [-2.6, -.9], [0, 1.1], [0, -1.1]]) if (raw(...W(f, r)) > 0) { any = true; break; } if (!any) return 0;
  const v = Math.hypot(c.u, c.v), a = v > .3 ? c.u / v : 1, b = v > .3 ? c.v / v : 0, e = 2.55 * Math.abs(a) + 1.15 * Math.abs(b); let d = 0; for (const k of [-.75, 0, .75]) d += bank(...W(a * e - b * k, b * e + a * k)); d /= 3; if (v < .3) return d;
  for (let f = -2.35; f <= 2.35; f += .36) for (let r = -1; r <= 1; r += .33) { const k = at(...W(f, r)); if (k >= 0 && worn[k] < 225) worn[k] = 225; }
  const B = blocks.get(key(cellOf(c.x), cellOf(c.z))); if (!B) return d; let ch = false; const x0 = Math.floor((c.x - 3.4) / 2), x1 = Math.floor((c.x + 3.4) / 2), z0 = Math.floor((c.z - 3.4) / 2), z1 = Math.floor((c.z + 3.4) / 2);
  for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) for (const n of B.buck.get(i * 4096 + j) || []) {
    const dx = B.P[n * 3] - c.x, dz = B.P[n * 3 + 2] - c.z, f = Math.abs(dx * s - dz * q), r = Math.abs(dx * q + dz * s); if (f > 2.75 || r > 1.75) continue; const g = ground(B.P[n * 3], B.P[n * 3 + 2]);
    if (f < 2.4 && r < 1.08) { const y = r > .5 ? g - .03 : g + .035; if (B.P[n * 3 + 1] > y) { B.P[n * 3 + 1] = y; B.C[n * 3] = B.C[n * 3 + 1] = .40; B.C[n * 3 + 2] = .45; B.y[n] = -9; ch = true; } }
    // Край борозды выдавливает вверх
    else if (B.y[n] > g + .1 && B.P[n * 3 + 1] <= B.y[n]) { B.P[n * 3 + 1] = B.y[n] * 1.16 + .05; B.C[n * 3] = B.C[n * 3 + 1] = B.C[n * 3 + 2] = .74; ch = true; }
  }
  if (ch) { if (wait && wait !== B) flush(wait); wait = B; }
  return d;
}

// Колея: лента с рисунком протектора и светлыми валиками по краям, на рыхлом снегу глубже
// Лента порезана на куски: на ходу меняется только маленький последний, а куски за кадром не рисуются
export function createTracks(scene, M = LITE ? 14 : 36) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), im = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const u = Math.abs(x - 63.5) / 63.5, k = (y * 128 + x) * 4; let v, a; if (u > .70) { const e = (u - .70) / .30; v = 205; a = Math.sin(Math.PI * e) * .62; } else { const chev = ((y + u * 44) % 21) < 9 || u > .30 && u < .37 || u < .05; v = chev ? 46 : 92; a = u > .62 ? 1 - (u - .62) / .08 * .5 : .95; } im.data.set([v, v * 1.02, v * 1.1, a * 255], k); } g.putImageData(im, 0, 0);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  const N = 160, ix = new Uint16Array(N * 6), Q = new Float32Array(N * 12); for (let i = 0; i < N; i++) { ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6); for (let k = 0; k < 4; k++) Q[i * 12 + k * 3 + 1] = 1; }
  const mat = new T.MeshLambertMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }), I = new T.BufferAttribute(ix, 1), no = new T.BufferAttribute(Q, 3);
  const parts = Array.from({ length: M }, () => { const b = new T.BufferGeometry(), A = (k, s) => { const q = new T.BufferAttribute(new Float32Array(N * 4 * s), s).setUsage(T.DynamicDrawUsage); b.setAttribute(k, q); return q; }, p = { b, ap: A('position', 3), ac: A('color', 4), au: A('uv', 2), n: 0, x0: 0, x1: 0, z0: 0, z1: 0 }; b.setAttribute('normal', no); b.setIndex(I); b.setDrawRange(0, 0); b.boundingSphere = new T.Sphere(new T.Vector3(), 1); const m = new T.Mesh(b, mat); m.matrixAutoUpdate = false; m.renderOrder = 2; scene.add(m); return p; });
  let cur = 0, last = null, run = 0;
  return { cut() { last = null; }, add(c, dim) {
    const s = Math.sin(c.psi), q = Math.cos(c.psi), loose = clamp01((ground(c.x, c.z) - .02) / .09), slide = clamp01((c.slipR - .8) / 4), turn = Math.sin(c.delta || 0);
    const now = [[-dim.rear, -1, slide], [-dim.rear, 1, slide], [dim.front, -1, clamp01((c.slipF - .8) / 4)], [dim.front, 1, clamp01((c.slipF - .8) / 4)]].map(([f, d, k], i) => { const x = c.x + s * f + q * d * dim.track, z = c.z - q * f + s * d * dim.track; return { x, z, a: Math.min(.95, .30 + loose * .45 + k * .4) * (i > 1 ? .8 : 1), w: .19 + loose * .03 + k * .05 }; });
    if (!last) { last = now; return; } const d = Math.hypot(now[0].x - last[0].x, now[0].z - last[0].z), d2 = Math.hypot(now[2].x - last[2].x, now[2].z - last[2].z), D = Math.max(d, d2); if (D < .42 + c.speed * .028) return; if (D < 4) { let p = parts[cur]; if (p.n + 4 > N) { cur = (cur + 1) % M; p = parts[cur]; p.n = 0; } if (!p.n) { p.x0 = p.z0 = 1e9; p.x1 = p.z1 = -1e9; } const P = p.ap.array, C = p.ac.array, U = p.au.array, from = p.n; let n = from; const v0 = run; run += D / .62; now.forEach((e, i) => {
      const l = last[i], dx = e.x - l.x, dz = e.z - l.z, L = Math.hypot(dx, dz); if (L < .05) { return; } const px = -dz / L, pz = dx / L; e.px = px; e.pz = pz; const ox = l.px ?? px, oz = l.pz ?? pz, h0 = ground(l.x, l.z) + .016, h1 = ground(e.x, e.z) + .016;
      P.set([l.x - ox * l.w, h0, l.z - oz * l.w, l.x + ox * l.w, h0, l.z + oz * l.w, e.x - px * e.w, h1, e.z - pz * e.w, e.x + px * e.w, h1, e.z + pz * e.w], n * 12); C.set([1, 1, 1, l.a, 1, 1, 1, l.a, 1, 1, 1, e.a, 1, 1, 1, e.a], n * 16); U.set([0, v0, 1, v0, 0, run, 1, run], n * 8);
      n++; p.x0 = Math.min(p.x0, l.x, e.x); p.x1 = Math.max(p.x1, l.x, e.x); p.z0 = Math.min(p.z0, l.z, e.z); p.z1 = Math.max(p.z1, l.z, e.z); }); if (run > 4000) run -= 4000; if (n === from) { last = now; return; }
      for (const [q, k] of [[p.ap, 12], [p.ac, 16], [p.au, 8]]) { q.addUpdateRange(from * k, (n - from) * k); q.needsUpdate = true; } p.n = n; p.b.setDrawRange(0, n * 6); p.b.boundingSphere.center.set((p.x0 + p.x1) / 2, 0, (p.z0 + p.z1) / 2); p.b.boundingSphere.radius = Math.hypot(p.x1 - p.x0, p.z1 - p.z0) / 2 + 1; }
    last = now;
  } };
}
const clamp01 = x => Math.max(0, Math.min(1, x));
