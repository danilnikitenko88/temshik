// Кисти, рукава и часы. Сами сетки лежат в assets/hands.js
import * as T from 'three';
import { WHEEL, PHONE } from '../assets/hands.js';
const raw = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
function geo(d, mirror) {
  const q = raw(d.p, Int16Array), n = raw(d.n, Int8Array), c = raw(d.c, Uint8Array), ix = raw(d.i, Uint16Array), p = new Float32Array(q.length), co = new Float32Array(c.length); for (let i = 0; i < q.length; i++) p[i] = q[i] / 1e5; for (let i = 0; i < c.length; i++) co[i] = Math.pow(c[i] / 255, 2.2);
  if (mirror) { for (let i = 0; i < p.length; i += 3) { p[i] *= -1; n[i] *= -1; } for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3, true)); g.setAttribute('color', new T.BufferAttribute(co, 3)); g.setIndex(new T.BufferAttribute(ix, 1)); return g;
}
export const handGeo = { right: () => geo(WHEEL), left: () => geo(WHEEL, true), phone: () => geo(PHONE) };
export const skin = glow => new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, emissive: '#5a3524', emissiveIntensity: glow });
// Рукав пуховика: манжета и мягкие складки, идёт от запястья вдоль +z
export function sleeve(glow) {
  const N = 28, L = 46, p = [], ix = [], c = []; for (let j = 0; j <= L; j++) { const t = j / L, z = t * .44 - .012, cuff = z < .026; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, puff = cuff ? .0305 + .0009 * Math.sin(a * 34) : .037 + t * .024 + .0065 * Math.pow(Math.abs(Math.sin((z - .026) * 58 + Math.sin(a * 2) * .25)), .6) + .0014 * Math.sin(a * 5 + z * 60); const r = j === 0 ? .024 : puff; p.push(Math.cos(a) * r, Math.sin(a) * r, z); const k = cuff ? .55 : 1; c.push(k, k, k); } }
  for (let j = 0; j < L; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return new T.Mesh(g, new T.MeshStandardMaterial({ color: '#23262e', vertexColors: true, roughness: .55, side: T.DoubleSide, emissive: '#1a1d26', emissiveIntensity: glow }));
}
export function watch() {
  const g = new T.Group(), gold = new T.MeshStandardMaterial({ color: '#d9a534', metalness: .9, roughness: .28, emissive: '#5a3c08', emissiveIntensity: .5 });
  for (const z of [-.006, 0, .006]) g.add(new T.Mesh(new T.TorusGeometry(.0262, .0036, 6, 26), gold).translateZ(z)); const f = new T.Group(); f.position.y = .029; f.add(new T.Mesh(new T.CylinderGeometry(.0165, .0175, .007, 26), gold)); const d = new T.Mesh(new T.CircleGeometry(.0138, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#0c1a3a' })); d.position.y = .0038; f.add(d);
  for (const [a, l] of [[.6, .0105], [2.6, .0075]]) { const h = new T.Mesh(new T.BoxGeometry(.0012, .0006, l).translate(0, .0044, -l / 2), new T.MeshBasicMaterial({ color: '#ffe9b0' })); h.rotation.y = a; f.add(h); } g.add(f); return g;
}
