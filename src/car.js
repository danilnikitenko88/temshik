// Тачка целиком собрана кодом: кузов по сечениям, салон, колёса, свет.
// В описании точек s смотрит вперёд (в three это -z), x вправо, y вверх.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const lerp = (a, b, t) => a + (b - a) * t;
export const curve = keys => s => {
  if (s <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (s <= keys[i][0]) {
    const [a, p] = keys[i - 1], [b, q] = keys[i], t = (s - a) / (b - a);
    return lerp(p, q, t * t * (3 - 2 * t) * 0.35 + t * 0.65);
  }
  return keys[keys.length - 1][1];
};
export const PAINTS = [['Вишня', '#8c0c1c'], ['Мокрый асфальт', '#454c55'], ['Белая', '#c9ccd0'], ['Баклажан', '#4a1a70'], ['Изумруд', '#075a48'], ['Чёрная', '#07080a']];

// Плавная сетка по функции от двух параметров
export function patch(fn, nu, nv) {
  const p = [], ix = [], uv = [];
  const U = Array.isArray(nu) ? nu : Array.from({ length: nu + 1 }, (_, i) => i / nu);
  for (const u of U) for (let j = 0; j <= nv; j++) { const [x, y, s] = fn(u, j / nv); p.push(x, y, -s); uv.push(u, j / nv); }
  for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(ix); g.computeVertexNormals(); return g;
}
export const at = (g, x, y, s, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, -s); return g; };
export const box = (w, h, d, r = 0.012) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

export function buildCar() {
  const std = (color, roughness, metalness = 0, more = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide, ...more });
  const M = {
    paint: new T.MeshPhysicalMaterial({ color: PAINTS[0][1], roughness: 0.42, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, side: T.DoubleSide, envMapIntensity: 1.5 }),
    black: std('#0b0c0e', 0.55), gap: std('#020203', 1), chrome: std('#b9bec6', 0.16, 1, { envMapIntensity: 1.6 }),
    rubber: std('#0c0c0d', 0.88), rim: std('#a9afb8', 0.28, 0.9, { envMapIntensity: 1.7 }), disc: std('#5c6066', 0.4, 0.8), caliper: std('#a81414', 0.45),
    head: std('#dfe9ff', 0.1, 0, { emissive: '#e8f0ff', emissiveIntensity: 3.2 }),
    tail: std('#3a0103', 0.25, 0, { emissive: '#e00000', emissiveIntensity: 0.9 }),
    rev: std('#cfcfcf', 0.3, 0, { emissive: '#ffffff', emissiveIntensity: 0.05 }), amber: std('#8a3c04', 0.3, 0, { emissive: '#ff7a10', emissiveIntensity: 0.35 }),
    glass: new T.MeshStandardMaterial({ color: '#05080b', roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.62, side: T.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }),
    dash: std('#17181b', 0.82, 0, { emissive: '#2a1d14', emissiveIntensity: 0.6 }), leather: std('#1d1a19', 0.62, 0, { emissive: '#33200f', emissiveIntensity: 0.6 }),
    liner: std('#34343a', 0.95, 0, { emissive: '#0c0c10', emissiveIntensity: 0.5 }), glow: new T.MeshBasicMaterial({ color: '#ff7b22' }),
  };
  const parts = {}, inner = {};
  let bag = parts;
  const add = (m, g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); (bag[m] ??= []).push(g); };

  // --- Обводы ---
  const W = curve([[-2.34, .745], [-2.27, .80], [-2.05, .848], [-1.4, .868], [0, .875], [1.4, .864], [1.92, .846], [2.12, .80], [2.2, .735]]);
  const S = curve([[-2.34, .895], [-2.2, .935], [-1.7, .952], [-.5, .932], [.8, .915], [1.5, .872], [2.05, .797], [2.2, .755]]);
  const SILL = .235, AY = .335, AR = .372, AX = [1.40, -1.36];
  const low = s => { let y = SILL; for (const c of AX) { const d = Math.abs(s - c); if (d < AR) y = Math.max(y, AY + Math.sqrt(AR * AR - d * d)); } return y; };
  const side = (s, y) => { const t = (y - SILL) / (S(s) - SILL); return W(s) - (t < .4 ? .05 * (1 - t / .4) ** 2 : t > .74 ? .040 * ((t - .74) / .26) ** 2 : .007 * Math.max(0, 1 - Math.abs(t - .57) / .05)); };
  let st = []; for (let i = 0; i <= 46; i++) st.push(lerp(-2.34, 2.2, i / 46));
  for (const c of AX) for (let i = 0; i <= 22; i++) st.push(c + AR * Math.cos(Math.PI * i / 22));
  st = st.filter(s => !AX.some(c => Math.abs(Math.abs(s - c) - AR) < .02 && Math.abs(Math.abs(s - c) - AR) > 1e-6)); st = [...new Set(st.map(s => +s.toFixed(4)))].sort((a, b) => a - b);
  const top = (x, s, crown) => { const k = x / (W(s) - .04); return S(s) + crown * (1 - k * k); };
  const P = (sd, s, t, out = 0) => [sd * (lerp(.80, .615, t) + .016 * Math.sin(Math.PI * t) + out), lerp(.938, 1.345, t), s];
  const sf = t => lerp(.78, .06, t), sb = t => lerp(-1.66, -1.12, t), gb = t => lerp(-1.25, -.88, t);

  for (const d of [1, -1]) {
    add('paint', patch((s, t) => { const y = lerp(low(s), S(s), t); return [d * side(s, y), y, s]; }, st, 14));
    add('paint', patch((s, t) => { const q = P(d, s, 0); return [lerp(d * (W(s) - .04), q[0], t), lerp(S(s), q[1], t), s]; }, st.filter(s => s < .82 && s > -1.7), 1));
    // Стойки, рамки, стёкла
    add('paint', patch((u, t) => P(d, lerp(sf(t), sf(t) - .065, u), t), 1, 10));
    add('paint', patch((u, t) => P(d, lerp(gb(t), sb(t), u), t), 5, 10));
    add('paint', patch((u, v) => P(d, lerp(sf(1), sb(1), u), lerp(.93, 1, v)), 10, 2));
    add('black', patch((u, t) => P(d, lerp(-.27, -.36, u) - .04 * t, t * .94, .003), 1, 6));
    add('black', patch((u, v) => P(d, lerp(.72, -1.25, u), v * .035, .007), 12, 1));
    add('black', patch((u, v) => P(d, lerp(sf(.93) - .06, gb(.93), u), lerp(.915, .94, v), .006), 10, 1));
    add('black', patch((u, t) => P(d, gb(t * .93) + lerp(.03, 0, u), t * .93, .005), 1, 8));
    add('black', patch((u, t) => P(d, lerp(sf(t * .3) - .06, lerp(.52, .5, t), u), t * .3, .004), 1, 3));
    add('glass', patch((u, t) => P(d, lerp(sf(t) - .06, gb(t), u), t * .94, -.006), 10, 6));
    add('black', patch((u, t) => { const k = lerp(.955, 1, u) * d; return [k * lerp(.795, .612, t), lerp(.935, 1.345, t) + (1 - k * k) * .04 + .003, lerp(.785, .066, t) + (1 - k * k) * .1]; }, 1, 8));
    // Стыки дверей, капота, багажника
    for (const g of [.66, -.31, -.965]) add('gap', patch((u, t) => { const y = lerp(.25, S(g) - .004, t); return [d * (side(g, y) + .0018), y, g + u * .008]; }, 1, 12));
    add('gap', patch((v, u) => { const s = lerp(.86, 2.19, v), x = d * lerp(.705, .711, u) * W(s) / .87; return [x, top(x, s, .035) + .002, s]; }, 18, 1));
    add('gap', patch((v, u) => { const s = lerp(-1.76, -2.33, v), x = d * lerp(.715, .722, u); return [x, top(x, s, .018) + .002, s]; }, 8, 1));
    // Ребро на капоте
    add('paint', patch((v, u) => { const s = lerp(.98, 2.18, v), x = d * lerp(.33, .39, u) * lerp(1.1, .82, v); return [x, top(x, s, .035) + .010 * Math.sin(Math.PI * u) - .0005, s]; }, 16, 4));
    // Молдинг и порог
    add('black', patch((u, v) => { const s = lerp(1.0, -.97, u), y = lerp(.555, .615, v); return [d * (side(s, y) + .013 * Math.sin(Math.PI * Math.min(1, Math.max(0, v))) + .004), y, s]; }, 14, 4));
    add('black', patch((u, v) => { const s = lerp(1.02, -.98, u), y = lerp(.30, .17, v); return [d * (W(s) - .035 + .03 * Math.sin(Math.PI * v)), y, s]; }, 8, 5));
    for (const s of [-.17, -.83]) { add('black', at(box(.026, .036, .17), d * (side(s, .80) + .008), .80, s)); }
    // Зеркало
    add('paint', at(box(.20, .125, .10, .035), d * .965, 1.0, .53, 0, d * .16)); add('black', at(box(.09, .035, .06), d * .85, .965, .55)); add('chrome', at(box(.165, .095, .006, .003), d * .968, 1.0, .476, 0, d * .16));
    // Арки
    for (const c of AX) {
      add('paint', at(new T.TorusGeometry(AR + .002, .013, 6, 26, Math.PI), d * (W(c) - .005), AY, c, 0, Math.PI / 2));
      add('gap', patch((u, v) => { const a = Math.PI * u; return [d * lerp(.858, .52, v), AY + (AR + .004) * Math.sin(a), c + (AR + .004) * Math.cos(a)]; }, 18, 1));
    }
    // Фары: две круглые в чёрной маске
    for (const [x, r] of [[.585, .080], [.405, .070]]) {
      add('chrome', at(new T.TorusGeometry(r + .006, .009, 8, 28), d * x, .655, 2.222)); add('head', at(new T.SphereGeometry(r, 20, 8, 0, 7, 0, .9), d * x, .655, 2.222 - r * .62, -Math.PI / 2));
    }
    add('amber', at(box(.17, .05, .03), d * .60, .465, 2.352, 0, -d * .22)); add('head', at(box(.12, .045, .02), d * .47, .33, 2.366, 0, -d * .1));
    // Задние фонари
    add('gap', at(box(.425, .185, .03, .01), d * .505, .765, -2.342)); add('tail', at(box(.255, .155, .04, .012), d * .575, .765, -2.348)); add('tail', at(box(.13, .07, .04, .01), d * .372, .808, -2.348));
    add('rev', at(box(.13, .07, .04, .01), d * .372, .723, -2.348)); add('amber', at(box(.255, .03, .046, .01), d * .575, .83, -2.349));
  }
  add('paint', patch((v, u) => { const k = u * 2 - 1, s = lerp(.76 + (1 - k * k) * .12, 2.2, v), x = k * (W(s) - .04); return [x, top(x, s, .035), s]; }, 26, 18));
  add('paint', patch((v, u) => { const k = u * 2 - 1, s = lerp(-1.64 - (1 - k * k) * .09, -2.34, v), x = k * (W(s) - .04); return [x, top(x, s, .018), s]; }, 14, 16));
  add('paint', patch((v, u) => { const k = u * 2 - 1, a = .06 + (1 - k * k) * .07, b = -1.12 - (1 - k * k) * .05; return [k * .615, 1.345 + (1 - k * k) * .042 + .016 * Math.sin(Math.PI * v) * (1 - k ** 8), lerp(a, b, v)]; }, 14, 16));
  add('gap', patch((v, u) => { const k = u * 2 - 1, x = k * .715, s = -1.745 - (1 - k * k) * .08 - v * .007; return [x, top(x, s, .018) + .002, s]; }, 1, 14));
  add('black', patch((v, u) => { const k = u * 2 - 1; return [k * .74, lerp(.957, .935, v) + (1 - k * k) * .012, .80 + (1 - k * k) * .125 + v * .045]; }, 1, 12));   // жабо
  // Морда и корма
  add('black', patch((u, v) => { const k = u * 2 - 1; return [k * .70, lerp(.755, .46, v) + (v < .01 ? (1 - k * k) * .03 : 0), 2.2 + .012 * v]; }, 10, 4));
  add('paint', patch((u, v) => { const k = u * 2 - 1; return [k * .705, lerp(.895, .46, v) + (v < .01 ? (1 - k * k) * .016 : 0), -2.34 + .02 * v]; }, 10, 6));
  add('chrome', at(box(.57, .012, .025, .004), 0, .735, 2.222)); add('chrome', at(box(.57, .012, .025, .004), 0, .578, 2.222));
  for (const x of [-.28, .28, 0]) add('chrome', at(box(.012, .165, .025, .004), x, .656, 2.222));
  for (let i = 0; i < 6; i++) add('gap', at(box(.55, .009, .03, .003), 0, .597 + i * .024, 2.218));
  add('paint', at(box(1.36, .022, .11, .01), 0, .935, -2.30, -.22));     // спойлер
  // Бамперы: профиль протянут вдоль дуги
  const sweep = (path, prof, n = 40) => {
    const full = [...path, ...path.slice(0, -1).reverse().map(([x, s]) => [-x, s])], c = new T.CatmullRomCurve3(full.map(([x, s]) => new T.Vector3(x, 0, s)), false, 'centripetal');
    const sg = Math.sign(path[path.length - 1][1]);
    return patch((u, v) => { const p = c.getPoint(u), t = c.getTangent(u), i = Math.min(prof.length - 2, Math.floor(v * (prof.length - 1))), f = v * (prof.length - 1) - i, o = lerp(prof[i][0], prof[i + 1][0], f); return [p.x + t.z * sg * o, lerp(prof[i][1], prof[i + 1][1], f), p.z - t.x * sg * o]; }, n, (prof.length - 1) * 2);
  };
  const FP = [[.868, 1.79], [.872, 1.95], [.858, 2.11], [.80, 2.225], [.68, 2.298], [.40, 2.338], [0, 2.35]], RP = [[.868, -1.75], [.872, -1.95], [.858, -2.24], [.795, -2.37], [.66, -2.432], [.35, -2.458], [0, -2.464]];
  for (const p of [FP, RP]) {
    add('paint', sweep(p, [[-.10, .565], [-.01, .568], [.012, .555], [.018, .50], [.018, .42], [.010, .33], [-.01, .265], [-.06, .25]]));
    add('black', sweep(p, [[.014, .548], [.030, .540], [.030, .505], [.014, .497]])); add('black', sweep(p, [[-.02, .275], [.012, .235], [.004, .195], [-.10, .19]]));
  }
  add('gap', at(box(.78, .10, .02), 0, .335, 2.364)); for (let i = 0; i < 3; i++) add('black', at(box(.78, .008, .02, .002), 0, .305 + i * .03, 2.372));
  add('black', at(box(1.16, .14, 4.2, .02), 0, .25, 0)); add('black', at(box(1.5, .1, 1.9, .02), 0, .235, .02));
  for (const x of [-.52, -.44]) { add('chrome', at(new T.CylinderGeometry(.034, .034, .16, 16, 1, true), x, .245, -2.44, Math.PI / 2)); add('gap', at(new T.CircleGeometry(.032, 14), x, .245, -2.46)); }
  // Заднее стекло
  add('glass', patch((u, t) => { const k = u * 2 - 1; return [k * lerp(.795, .612, t), lerp(.945, 1.345, t) + (1 - k * k) * .035, lerp(-1.655, -1.12, t) - (1 - k * k) * lerp(.09, .05, t)]; }, 12, 6));
  const shield = patch((u, t) => { const k = u * 2 - 1; return [k * lerp(.795, .612, t), lerp(.935, 1.345, t) + (1 - k * k) * .04, lerp(.78, .06, t) + (1 - k * k) * lerp(.12, .07, t)]; }, 14, 8);

  // --- Салон ---
  bag = inner;
  const dashProf = [[.86, .925], [.62, .942], [.42, .935], [.345, .905], [.335, .86], [.36, .72], [.44, .56], [.5, .42]];
  add('dash', patch((u, v) => { const i = Math.min(6, Math.floor(v * 7)), f = v * 7 - i; return [lerp(-.77, .77, u), lerp(dashProf[i][1], dashProf[i + 1][1], f), lerp(dashProf[i][0], dashProf[i + 1][0], f)]; }, 10, 28));
  add('dash', patch((u, v) => { const a = Math.PI * u, x = -.36 + .215 * Math.cos(a) * (1 + .05 * v); return [x, .84 + .142 * Math.sin(a) ** .45, lerp(.245, .60, v)]; }, 56, 6));   // козырёк приборов
  add('dash', at(box(.26, .56, .30, .03), 0, .60, .42, -.12)); add('dash', at(box(.25, .20, .95, .03), 0, .42, -.12)); add('leather', at(box(.19, .09, .36, .03), 0, .555, -.46));
  for (const x of [-.70, .20, .70, -.075, .075]) { const w = Math.abs(x) < .1 ? .125 : .11, y = Math.abs(x) < .1 ? .885 : .872; add('gap', at(box(w, .052, .02, .006), x, y, .333, -.1)); for (let i = 0; i < 3; i++) add('dash', at(box(w - .01, .004, .012, .001), x, y - .015 + i * .015, .322)); }
  add('gap', patch((u, v) => [lerp(-.8, .8, u), lerp(.3, .945, v), .87], 1, 1));
  add('leather', at(box(.46, .15, .05, .02), .47, .70, .345, -.12));       // бардачок
  for (let i = 0; i < 5; i++) add('glow', at(box(.012, .004, .004, .001), -.08 + i * .04, .722, .293));
  for (let i = 0; i < 3; i++) add('chrome', at(new T.CylinderGeometry(.017, .019, .02, 18), -.07 + i * .07, .67, .30, Math.PI / 2));
  add('chrome', at(new T.CylinderGeometry(.007, .009, .17, 10), 0, .60, .06, .2)); add('leather', at(new T.ConeGeometry(.055, .09, 14), 0, .545, .07)); add('leather', at(new T.SphereGeometry(.026, 14, 10), 0, .69, .045));
  for (const d of [1, -1]) {
    add('liner', patch((u, v) => [d * (.772 - .02 * Math.sin(Math.PI * v)), lerp(.36, .935, v), lerp(.72, -1.3, u)], 6, 6)); add('leather', at(box(.075, .05, .62, .02), d * .735, .70, .02)); add('dash', at(box(.05, .035, 2.0, .015), d * .765, .935, -.27)); add('chrome', at(box(.012, .02, .11, .005), d * .738, .80, .28));
    add('liner', patch((u, t) => P(d, lerp(sf(t) + .05, sf(t) - .09, u), t, -.022 - .02 * u), 2, 8));
    add('liner', patch((u, t) => P(d, lerp(sf(t) + .004, sf(t) - .07, u), t, -.004), 2, 10)); add('liner', patch((u, v) => P(d, lerp(sf(1), sb(1), u), lerp(.92, 1, v), -.004), 10, 2));
    add('leather', at(box(.50, .15, .52, .055), d * .36, .47, -.30, .1)); add('leather', at(box(.47, .60, .13, .055), d * .36, .80, -.64, .28)); add('leather', at(box(.25, .17, .09, .04), d * .36, 1.155, -.765, .2));
    for (const x of [-.2, .2]) add('leather', at(box(.075, .48, .17, .035), d * .36 + x, .78, -.60, .28));
    add('liner', at(box(.32, .13, .022, .01), d * .33, 1.342, -.03, 1.52));   // козырёк от солнца
  }
  add('leather', at(box(1.3, .16, .46, .05), 0, .47, -1.12)); add('leather', at(box(1.3, .5, .13, .05), 0, .74, -1.40, .3)); add('liner', at(box(1.5, .02, .4, .008), 0, .925, -1.60));
  add('liner', at(box(1.5, .03, 2.4, .01), 0, .31, -.4));
  add('liner', patch((v, u) => { const k = u * 2 - 1; return [k * .60, 1.325 + (1 - k * k) * .038, lerp(.05 + (1 - k * k) * .07, -1.1, v)]; }, 6, 10));
  add('dash', at(box(.25, .068, .03, .015), 0, 1.262, .10, -.08, .12)); add('gap', at(box(.232, .052, .004, .002), .002, 1.262, .083, -.08, .12)); add('dash', at(box(.02, .08, .02), 0, 1.32, .12));

  const root = new T.Group(), body = new T.Group(), cabin = new T.Group(); root.add(body); body.add(cabin);
  let tris = 0;
  const emit = (src, dst) => { for (const k in src) { const g = mergeGeometries(src[k]); tris += g.attributes.position.count / 3; const m = new T.Mesh(g, M[k]); m.name = k; if (k === 'glass') m.renderOrder = 3; dst.add(m); } };
  emit(parts, body); emit(inner, cabin);
  const wind = new T.Mesh(shield, M.glass); wind.renderOrder = 3; body.add(wind);

  // Номер
  const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return [t, g, c]; };
  const [plateT] = cv(512, 112, (g, w, h) => { g.fillStyle = '#e9e9e4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#111'; g.font = 'bold 84px Arial'; g.textAlign = 'center'; g.fillText('ТЕМА 001', w / 2, 88); });
  const plateM = new T.MeshStandardMaterial({ map: plateT, roughness: .5, emissive: '#ffffff', emissiveMap: plateT, emissiveIntensity: .16 });
  const pr = new T.Mesh(new T.PlaneGeometry(.52, .112), plateM); pr.position.set(0, .665, 2.358); body.add(pr);
  const pf = pr.clone(); pf.position.set(0, .445, -2.376); pf.rotation.y = Math.PI; body.add(pf);

  // Приборы: тёплая подсветка, живые стрелки
  const [dialT] = cv(1024, 384, (g, w, h) => {
    g.fillStyle = '#050506'; g.fillRect(0, 0, w, h);
    const dial = (cx, cy, r, max, stepN, red, label) => {
      g.strokeStyle = '#3a1c0a'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, r + 8, 0, 7); g.stroke();
      const n = max / stepN;
      for (let i = 0; i <= n * 2; i++) { const a = Math.PI * (.75 + 1.5 * i / (n * 2)), big = i % 2 === 0; g.strokeStyle = red && i / 2 * stepN >= red ? '#ff2a1a' : '#ffa860'; g.lineWidth = big ? 6 : 3; g.beginPath(); g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a) * (r - (big ? 22 : 12)), cy + Math.sin(a) * (r - (big ? 22 : 12))); g.stroke(); if (big) { g.fillStyle = '#ffb878'; g.font = 'bold 25px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i / 2 * stepN, cx + Math.cos(a) * (r - 46), cy + Math.sin(a) * (r - 46)); } }
      g.fillStyle = '#c56a2a'; g.font = '21px Arial'; g.fillText(label, cx, cy + r * .52);
    };
    dial(330, 192, 160, 220, 20, 0, 'км/ч'); dial(694, 192, 160, 8, 1, 6.5, '×1000');
    g.fillStyle = '#ffa860'; g.font = '20px Arial'; g.fillText('топливо', 85, 300); g.fillText('темп.', 940, 300); g.strokeStyle = '#ffa860'; g.lineWidth = 4; for (const x of [85, 940]) { g.beginPath(); g.arc(x, 230, 56, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.beginPath(); g.moveTo(x, 230); g.lineTo(x + 25, 190); g.stroke(); }
  });
  const cluster = new T.Group(); cluster.position.set(-.36, .892, -.318); cluster.rotation.x = -.34; cabin.add(cluster);
  cluster.add(new T.Mesh(new T.PlaneGeometry(.392, .147), new T.MeshBasicMaterial({ map: dialT })));
  const needle = x => { const g = new T.Group(), n = new T.Mesh(new T.BoxGeometry(.049, .0026, .002).translate(.018, 0, 0), new T.MeshBasicMaterial({ color: '#ff4a18' })), cap = new T.Mesh(new T.CylinderGeometry(.008, .008, .005, 16).rotateX(Math.PI / 2), M.black); g.add(n, cap); g.position.set(x, 0, .006); cluster.add(g); return g; };
  const nSpeed = needle((330 / 1024 - .5) * .392), nRpm = needle((694 / 1024 - .5) * .392);
  // Лампа DSC между шкалами
  const [lampT] = cv(128, 64, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#ffae20'; g.textAlign = 'center'; g.font = 'bold 27px Arial'; g.fillText('DSC', 64, 29); g.fillText('OFF', 64, 57); });
  const lamp = new T.Mesh(new T.PlaneGeometry(.034, .017), new T.MeshBasicMaterial({ map: lampT })); lamp.position.set(0, -.050, .004); lamp.visible = false; cluster.add(lamp);
  // Магнитола
  const [radioT, rg, rc] = cv(512, 128, () => { });
  const radio = new T.Mesh(new T.PlaneGeometry(.196, .049), new T.MeshBasicMaterial({ map: radioT })); radio.position.set(0, .79, -.284); radio.rotation.x = -.12; cabin.add(radio);
  // Руль
  const wheelTilt = new T.Group(); wheelTilt.position.set(-.36, .835, -.145); wheelTilt.rotation.x = -.38; const sw = new T.Group(); wheelTilt.add(sw); cabin.add(wheelTilt);
  const hub = box(.15, .12, .045, .025), sp = [at(box(.15, .034, .02, .008), .10, -.005, .012), at(box(.15, .034, .02, .008), -.10, -.005, .012), at(box(.034, .15, .02, .008), 0, -.10, .012)];
  sw.add(new T.Mesh(new T.TorusGeometry(.182, .0155, 12, 56), M.leather), new T.Mesh(hub, M.leather), new T.Mesh(mergeGeometries(sp), M.dash));
  sw.add(new T.Mesh(new T.TorusGeometry(.022, .003, 8, 24).translate(0, 0, .026), M.chrome), new T.Mesh(new T.BoxGeometry(.012, .012, .034).translate(0, .182, 0), M.glow));
  const stalk = new T.Mesh(mergeGeometries([at(box(.15, .013, .015, .005), -.10, -.02, .045), at(box(.15, .013, .015, .005), .10, -.02, .045)]), M.black); wheelTilt.add(stalk);
  // Ручник
  const lever = new T.Group(); lever.position.set(.085, .53, .30); const lv = new T.Mesh(box(.03, .034, .25, .014).translate(0, 0, -.12), M.leather); lever.add(lv); cabin.add(lever);

  // --- Колёса ---
  const tyreG = new T.LatheGeometry([[.205, -.100], [.255, -.112], [.292, -.110], [.311, -.092], [.315, -.05], [.315, .05], [.311, .092], [.292, .110], [.255, .112], [.205, .100]].map(p => new T.Vector2(...p)), 40).rotateZ(Math.PI / 2);
  const rimP = [new T.LatheGeometry([[.222, -.102], [.216, -.09], [.198, -.07], [.194, .05], [.215, .10]].map(p => new T.Vector2(...p)), 40).rotateZ(-Math.PI / 2)];
  for (let i = 0; i < 14; i++) for (const k of [-1, 1]) { const g = box(.016, .155, .011, .004); g.rotateZ(.10); g.rotateX(k * .13); g.translate(.080, .125, 0); g.rotateX(i / 14 * Math.PI * 2 + k * .025); rimP.push(g); }
  rimP.push(new T.CylinderGeometry(.05, .058, .03, 20).rotateZ(-Math.PI / 2).translate(.078, 0, 0));
  const rimG = mergeGeometries(rimP.map(g => (g.index ? g.toNonIndexed() : g)));
  const discG = new T.CylinderGeometry(.155, .155, .018, 30).rotateZ(Math.PI / 2).translate(.01, 0, 0), calG = box(.055, .15, .075, .015).translate(.015, .02, .125);
  const wheels = [];
  for (const [front, c] of [[true, AX[0]], [false, AX[1]]]) for (const d of [-1, 1]) {
    const pivot = new T.Group(), hubG = new T.Group(), spin = new T.Group(); pivot.position.set(d * .752, .315, -c); if (d < 0) hubG.rotation.y = Math.PI;
    spin.add(new T.Mesh(tyreG, M.rubber), new T.Mesh(rimG, M.rim), new T.Mesh(discG, M.disc)); hubG.add(spin, new T.Mesh(calG, M.caliper)); pivot.add(hubG); root.add(pivot); wheels.push({ pivot, spin, front, d });
  }

  // --- Свет ---
  const dot = cv(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.18, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); })[0];
  const flare = (color, x, y, s, size) => { const f = new T.Sprite(new T.SpriteMaterial({ map: dot, color, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); f.position.set(x, y, -s); f.scale.setScalar(size); body.add(f); return f; };
  const headF = [-.5, .5].map(x => flare('#cfe0ff', x, .655, 2.34, .5)), tailF = [-.55, .55].map(x => flare('#ff1a0a', x, .765, -2.44, .7));
  const spot = new T.SpotLight('#ffeccc', 260, 95, .60, .8, 1.6); spot.position.set(0, .72, -2.1); spot.target.position.set(0, -.55, -16); body.add(spot, spot.target);
  const brakeL = new T.PointLight('#ff2010', 1.2, 7, 1.6); brakeL.position.set(0, .55, 3.4); body.add(brakeL);
  // Тень-пятно под машиной
  const shT = cv(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 10, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.95)'); r.addColorStop(.6, 'rgba(0,0,0,.75)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); })[0];
  const shadow = new T.Mesh(new T.PlaneGeometry(2.5, 5.5).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false })); shadow.position.y = .025; shadow.renderOrder = 2; root.add(shadow);

  let radioText = '', cab = false;
  const api = {
    root, body, tris, M, wheels,
    eye: new T.Vector3(-.36, 1.165, .30),
    paint(hex) { M.paint.color.set(hex); },
    cockpit(on) { cab = on; wind.visible = !on; M.glass.opacity = on ? .10 : .62; for (const f of [...headF, ...tailF]) f.visible = !on; },
    setRadio(text) {
      if (text === radioText) return; radioText = text; rg.fillStyle = '#0a0503'; rg.fillRect(0, 0, 512, 128); rg.fillStyle = '#ff8a30'; rg.textBaseline = 'middle'; rg.font = 'bold 46px monospace'; rg.fillText(text.slice(0, 17), 18, 48); rg.font = '24px monospace'; rg.fillStyle = '#a34d14'; rg.fillText('FM  STEREO   VOL ||||||||', 18, 100); radioT.needsUpdate = true;
    },
    sync(c, y) {
      root.position.set(c.x, y, c.z); root.rotation.y = -c.psi; body.rotation.set(c.pitch, 0, c.roll); body.position.y = -Math.abs(c.roll) * .12;
      for (const w of wheels) { if (w.front) w.pivot.rotation.y = -c.delta; w.spin.rotation.x = (w.front ? c.spinF : c.spinR) * -w.d; }
      lamp.visible = !c.dsc || (c.dscWork > .4 && performance.now() % 240 < 130);
      sw.rotation.z = -c.delta * 7.5; lever.rotation.x = .08 + c.hand * .42;
      const ang = f => Math.PI * (-.75 - 1.5 * Math.min(1, f)); nSpeed.rotation.z = ang(c.speed * 3.6 / 220); nRpm.rotation.z = ang(c.rpm / 8000);
      M.tail.emissiveIntensity = .55 + 1.9 * (c.reversing ? 0 : c.brake); M.rev.emissiveIntensity = c.reversing ? 3 : .05; brakeL.intensity = (cab ? 0 : 1) * 1.2 + (cab ? 1.5 : 7) * (c.reversing ? 0 : c.brake); for (const f of tailF) f.scale.setScalar(.6 + .7 * (c.reversing ? 0 : c.brake));
    },
  };
  api.setRadio('ТЕМА FM'); api.cockpit(false);
  return api;
}
