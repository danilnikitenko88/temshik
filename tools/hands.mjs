// Лепит кисти из капсул с мягким слиянием и пишет assets/hands.js. Запуск: node tools/hands.mjs
import { writeFileSync } from 'node:fs';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cl = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const cone = (p, a, b, ra, rb) => { const pa = sub(p, a), ba = sub(b, a), h = cl(dot(pa, ba) / dot(ba, ba), 0, 1); return Math.hypot(pa[0] - ba[0] * h, pa[1] - ba[1] * h, pa[2] - ba[2] * h) - mix(ra, rb, h); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
function hand({ wrist, fore, mcp, fingers, thumb, nailUp }) {
  const palm = p => { let d = cone(p, fore, wrist, .0265, .0235); for (const m of mcp) d = smin(d, cone(p, wrist, m, .0165, .0112), .014); d = smin(d, cone(p, thumb[0], thumb[1], .0165, .0135), .016); return d; };
  const chain = (p, c, r) => { let d = 9; for (let i = 0; i + 1 < c.length; i++) d = smin(d, cone(p, c[i], c[i + 1], r[i], r[i + 1]), .003); return d; };
  const R = [.0108, .0098, .0088, .0074], TR = [.0135, .0118, .0112, .0088];
  const f = p => { let d = palm(p), fd = 9; fingers.forEach((c, i) => { fd = Math.min(fd, chain(p, c, R.map(r => r * [1, 1.04, 1, .87][i]))); }); d = smin(d, fd, .007); d = smin(d, chain(p, thumb, TR), .009);
    for (const c of [...fingers, thumb]) for (const j of c.slice(1, -1)) { const q = sub(p, j), n = Math.hypot(...q); if (n < .016) d += .0005 * Math.cos(n * 1500) * (1 - n / .016); } return d; };
  const tip = thumb[3], prev = thumb[2], ax = sub(tip, prev), al = Math.hypot(...ax), A = ax.map(v => v / al), k = dot(nailUp, A), U = nailUp.map((v, i) => v - A[i] * k), ul = Math.hypot(...U).valueOf(), N = U.map(v => v / ul), S = [A[1] * N[2] - A[2] * N[1], A[2] * N[0] - A[0] * N[2], A[0] * N[1] - A[1] * N[0]], nc = tip.map((v, i) => v + A[i] * .001 + N[i] * .0062);
  const nail = p => { const q = sub(p, nc), a = dot(q, A) / .0085, s = dot(q, S) / .0066, u = dot(q, N) / .0034; return (Math.pow(Math.abs(a) ** 3 + Math.abs(s) ** 3 + Math.abs(u) ** 3, 1 / 3) - 1) * .0034; };
  const joints = [...fingers.flatMap(c => c.slice(0, 3)), thumb[2]], tips = [...fingers.map(c => c[3]), tip];
  const col = p => { if (nail(p) < .0004 && nail(p) < f(p) + .0002) return [230, 168, 148]; let c = [214, 158, 128]; const w = (pt, r) => Math.max(0, 1 - Math.hypot(...sub(p, pt)) / r); let j = 0; for (const t of joints) j = Math.max(j, w(t, .016)); for (const t of tips) j = Math.max(j, w(t, .015) * .8); const n = 1 + .035 * Math.sin(p[0] * 610 + p[1] * 370) * Math.sin(p[2] * 530 + p[1] * 710); return [(c[0] + 6 * j) * n, (c[1] - 34 * j) * n, (c[2] - 32 * j) * n]; };
  return { f: p => Math.min(f(p), nail(p)), col, pts: [wrist, fore, ...mcp, ...fingers.flat(), ...thumb] };
}
function mesh(H, s) {
  const lo = [0, 1, 2].map(i => Math.min(...H.pts.map(p => p[i])) - .034), n = [0, 1, 2].map(i => Math.ceil((Math.max(...H.pts.map(p => p[i])) + .034 - lo[i]) / s) + 1), id = (x, y, z) => x + n[0] * (y + n[1] * z), D = new Float32Array(n[0] * n[1] * n[2]);
  for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) D[id(x, y, z)] = H.f([lo[0] + x * s, lo[1] + y * s, lo[2] + z * s]);
  const V = new Int32Array(D.length).fill(-1), P = [], I = [];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) { let c = 0, a = [0, 0, 0]; const v = k => D[id(x + (k & 1), y + (k >> 1 & 1), z + (k >> 2))]; for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) { const p = v(i), q = v(i | b); if (p < 0 !== q < 0) { const t = p / (p - q); a[0] += (i & 1) + (b === 1 ? t : 0); a[1] += (i >> 1 & 1) + (b === 2 ? t : 0); a[2] += (i >> 2) + (b === 4 ? t : 0); c++; } } if (c) { V[id(x, y, z)] = P.length; P.push([lo[0] + (x + a[0] / c) * s, lo[1] + (y + a[1] / c) * s, lo[2] + (z + a[2] / c) * s]); } }
  const st = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) for (let e = 0; e < 3; e++) { const a = D[id(x, y, z)], b = D[id(x + st[e][0], y + st[e][1], z + st[e][2])]; if (a < 0 === b < 0) continue; const u = st[(e + 1) % 3], w = st[(e + 2) % 3], g = (i, j) => V[id(x - u[0] * i - w[0] * j, y - u[1] * i - w[1] * j, z - u[2] * i - w[2] * j)], q = [g(0, 0), g(1, 0), g(1, 1), g(0, 1)]; if (a < 0) I.push(q[0], q[1], q[2], q[0], q[2], q[3]); else I.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  const h = 4e-4, grad = p => { const g = st.map(d => H.f(p.map((v, i) => v + d[i] * h)) - H.f(p.map((v, i) => v - d[i] * h))), l = Math.hypot(...g) || 1; return g.map(v => v / l); };
  const pos = new Int16Array(P.length * 3), nor = new Int8Array(P.length * 3), co = new Uint8Array(P.length * 3); P.forEach((p, i) => { for (let k = 0; k < 2; k++) { const g = grad(p), d = H.f(p); p = p.map((v, j) => v - g[j] * d * .8); } const g = grad(p), c = H.col(p); for (let j = 0; j < 3; j++) { pos[i * 3 + j] = Math.round(p[j] * 1e5); nor[i * 3 + j] = Math.round(g[j] * 127); co[i * 3 + j] = cl(Math.round(c[j]), 0, 255); } });
  console.log('вершин', P.length, 'треуг', I.length / 3); const b = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'); return { p: b(pos), n: b(nor), c: b(co), i: b(new Uint16Array(I)) };
}
// Хват руля: обод идёт по y, радиально наружу +x, к водителю +z. Правая рука
const ys = [.031, .0105, -.010, -.029];
const wheel = hand({ wrist: [.052, -.050, .056], fore: [.074, -.082, .088], mcp: ys.map((y, i) => [.0395 - i * .0008, y, .004 + i * .002]), fingers: ys.map((y, i) => [[.0395, y, .002], [.024, y - .001, -.0275], [-.0105, y - .002, -.0255], [-.0255, y - .002, -.0055]]), thumb: [[.040, -.034, .046], [.021, .002, .031], [.006, .029, .0275], [-.004, .049, .0245]], nailUp: [.1, .1, 1] });
// Хват телефона, лежащего боком: экран к +z, правый торец у x=.0735
const yp = [.027, .007, -.013, -.031];
const phone = hand({ wrist: [.121, -.066, .004], fore: [.150, -.108, .010], mcp: yp.map((y, i) => [.0905 - i * .001, y, -.013]), fingers: yp.map((y, i) => [[.0905, y, -.014], [.064, y + .003, -.0225], [.036, y + .005, -.0185], [.017, y + .006, -.0135]]), thumb: [[.107, -.040, .008], [.0905, -.017, .0165], [.0775, .006, .0175], [.0700, .0245, .0145]], nailUp: [0, 0, 1] });
writeFileSync('assets/hands.js', '// Собрано tools/hands.mjs\nexport const WHEEL = ' + JSON.stringify(mesh(wheel, .0027)) + ';\nexport const PHONE = ' + JSON.stringify(mesh(phone, .0024)) + ';\n');
