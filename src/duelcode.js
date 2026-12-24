// Заезд целиком в ссылке, без сервера. Координаты каждые 0,3 с: храним изменение скорости, по байту на ось.
export const STEP = .3, MAXN = 500;
const VER = 1, Q = 10, lim = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
export const cleanName = s => [...String(s ?? '').replace(/[\p{C}\p{Z}]+/gu, ' ').trim()].slice(0, 14).join('').trim();
const sum = (b, n) => { let a = 7; for (let i = 0; i < n; i++) a = (a * 31 + b[i]) & 65535; return a; };
// r: { track, car, cs, pts, name, path: [[x, z, psi], ...] }
export function encode(r) {
  const name = new TextEncoder().encode(cleanName(r.name) || 'Темщик'), n = Math.min(MAXN, r.path.length), o = [VER, r.track, r.car], w = v => o.push(v >> 8 & 255, v & 255); w(lim(Math.round(r.cs), 0, 65535)); w(lim(Math.round(r.pts), 0, 65535)); o.push(name.length, ...name); w(n);
  let x = Math.round(r.path[0][0] * Q), z = Math.round(r.path[0][1] * Q), vx = 0, vz = 0; w(x & 65535); w(z & 65535);
  for (let i = 0; i < n; i++) { const p = r.path[i]; if (i) { const ax = lim(Math.round(p[0] * Q) - x - vx, -127, 127), az = lim(Math.round(p[1] * Q) - z - vz, -127, 127); vx += ax; vz += az; x += vx; z += vz; o.push(ax & 255, az & 255); } o.push(Math.round(p[2] / TAU * 256) & 255); }
  w(sum(o, o.length)); let s = ''; for (const b of o) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// Ссылка приходит от чужого человека: всё сомнительное даёт null
export function decode(code) {
  try {
    if (typeof code !== 'string' || code.length > 2400 || !/^[\w-]+$/.test(code)) return null; const b = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); let i = 0; const u = () => { if (i >= b.length) throw 0; return b[i++]; }, w = () => u() << 8 | u(), s8 = () => u() << 24 >> 24, s16 = () => w() << 16 >> 16;
    if (b.length < 20 || (b[b.length - 2] << 8 | b[b.length - 1]) !== sum(b, b.length - 2) || u() !== VER) return null;
    const track = u(), car = u(), cs = w(), pts = w(), nl = u(), name = cleanName(new TextDecoder().decode(b.slice(i, i += nl))) || 'Темщик', n = w(); if (n < 10 || n > MAXN || car > 2 || b.length !== i + 4 + n * 3 - 2 + 2 || Math.abs(cs / 100 - (n - 1) * STEP) > .7) return null;
    let x = s16(), z = s16(), vx = 0, vz = 0; const path = []; for (let k = 0; k < n; k++) { if (k) { vx += s8(); vz += s8(); x += vx; z += vz; } if (Math.abs(x) > 6000 || Math.abs(z) > 6000) return null; path.push([x / Q, z / Q, u() / 256 * TAU]); }
    return { track, car, cs, pts, name, path, code };
  } catch { return null; }
}
// Где призрак в момент t: плавная кривая через точки
export function at(path, t, o = {}) {
  const f = lim(t / STEP, 0, path.length - 1.0001), i = Math.floor(f), k = f - i, p = j => path[lim(j, 0, path.length - 1)], a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2), h = m => b[m] + .5 * k * (c[m] - a[m] + k * (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m] + k * (3 * (b[m] - c[m]) + d[m] - a[m])));
  o.x = h(0); o.z = h(1); o.psi = b[2] + Math.atan2(Math.sin(c[2] - b[2]), Math.cos(c[2] - b[2])) * k; return o;
}
// Когда призрак прошёл каждые ворота. null, если проехал не всю трассу
export function splits(r, gates, R = 10) { const o = [], q = {}, end = r.cs / 100; let g = 0; for (let t = 0; t <= end + .35 && g < gates.length; t += .05) { at(r.path, t, q); if (Math.hypot(q.x - gates[g][0], q.z - gates[g][1]) < R + .6) { o.push(Math.min(t, end)); g++; } } if (g < gates.length) return null; o[g - 1] = end; return o; }
export const clockText = cs => { cs = Math.round(cs); const m = Math.floor(cs / 6000), s = cs % 6000; return `${m ? m + ':' + String(Math.floor(s / 100)).padStart(2, '0') : Math.floor(s / 100)},${String(s % 100).padStart(2, '0')}`; };
