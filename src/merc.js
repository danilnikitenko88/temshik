// E55 AMG W211. Модель кузова и салона: «Mersedes-Benz E55 W211», автор Black Snow
// (sketchfab.com/BlackSnow02), лицензия CC Attribution 4.0. Облегчена и разобрана на узлы для игры.
import * as T from 'three';
import { LITE } from './perf.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lerp, box } from './car.js';
import { createCabin } from './cabin.js';
import { handGeo, skin, sleeve, watch } from './hands.js';
export const PAINTS55 = [['Серебро', '#a4aab0'], ['Обсидиан', '#08090b'], ['Белый', '#d5d6d6'], ['Тёмно-синий', '#0a1636'], ['Вишня', '#5e0713'], ['Графит', '#2f353c']];

export const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return [t, g, c]; };
// Гранёную деталь скругляю: общие нормали на пологих изломах и пара делений треугольников по дуге. Открытые края не двигаю, щелей нет
export function soften(g, use, crease = 62, passes = 2) {
  const src = g.index ? g.toNonIndexed() : g, p = src.attributes.position, V = T.Vector3, cos = Math.cos(crease * Math.PI / 180); let tri = []; const keep = [], n0 = src.attributes.normal;
  for (let i = 0; i < p.count; i += 3) { const a = [0, 1, 2].map(k => new V().fromBufferAttribute(p, i + k)); if (use(a)) { const f = a[1].clone().sub(a[0]).cross(a[2].clone().sub(a[0])); if (f.lengthSq() > 1e-16) tri.push({ a, f }); } else keep.push([a, [0, 1, 2].map(k => new V().fromBufferAttribute(n0, i + k))]); }
  const key = v => Math.round(v.x * 4000) + ',' + Math.round(v.y * 4000) + ',' + Math.round(v.z * 4000), at = new Map(); for (const t of tri) { t.u = t.f.clone().normalize(); for (const v of t.a) { const k = key(v); (at.get(k) || at.set(k, []).get(k)).push(t); } }
  let L = tri.map(t => [t.a, t.a.map(v => { const n = new V(); for (const q of at.get(key(v))) if (q.u.dot(t.u) > cos) n.add(q.f); return n.normalize(); })]);
  for (let s = 0; s < passes; s++) {
    const edge = new Map(), ek = (a, b) => { const x = key(a), y = key(b); return x < y ? x + '|' + y : y + '|' + x; }; for (const [a] of L) for (let i = 0; i < 3; i++) { const k = ek(a[i], a[(i + 1) % 3]); edge.set(k, (edge.get(k) || 0) + 1); }
    const mid = new Map(), out = []; for (const [a, n] of L) {
      const m = [], q = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, k = ek(a[i], a[j]), c = a[i].clone().add(a[j]).multiplyScalar(.5); if (edge.get(k) === 2) { let w = mid.get(k); if (!w) { w = c.clone().addScaledVector(n[i], -c.clone().sub(a[i]).dot(n[i]) * .375).addScaledVector(n[j], -c.clone().sub(a[j]).dot(n[j]) * .375); mid.set(k, w); } c.copy(w); } m.push(c); q.push(n[i].clone().add(n[j]).normalize()); }
      out.push([[a[0], m[0], m[2]], [n[0], q[0], q[2]]], [[m[0], a[1], m[1]], [q[0], n[1], q[1]]], [[m[2], m[1], a[2]], [q[2], q[1], n[2]]], [[m[0], m[1], m[2]], [q[0], q[1], q[2]]]);
    } L = out;
  }
  L.push(...keep); const P = new Float32Array(L.length * 9), Q = new Float32Array(L.length * 9); L.forEach(([a, n], i) => { for (let k = 0; k < 3; k++) { a[k].toArray(P, i * 9 + k * 3); n[k].toArray(Q, i * 9 + k * 3); } });
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(P, 3)); o.setAttribute('normal', new T.BufferAttribute(Q, 3)); return o;
}
// Диски и неон: имя, цвет, дальше шероховатость, металл, подсветка
export const RIMS = [['чёрные', '#0b0c0e', .3, .6], ['золотые', '#c8922e', .25, .9, '#2a1a04'], ['белые', '#e6e6e2', .45, .1], ['красные', '#a01612', .3, .5, '#1c0302']], NEON = [['синий', '#2a5cff'], ['фиолетовый', '#a020ff'], ['зелёный', '#18e060'], ['красный', '#ff2010'], ['белый', '#b8c4ff']];
// Половина детали рваная, вторая целая: собираю из целой и её отражения. Стык на оси, швов нет
export function twinHalf(g, s = 1) {
  const p = g.attributes.position, n = g.attributes.normal, ix = g.index.array, P = [], Q = []; for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (t.reduce((a, k) => a + p.getX(k), 0) * s < 0) continue; const v = t.map(k => [Math.max(0, p.getX(k) * s) * s, p.getY(k), p.getZ(k), n.getX(k), n.getY(k), n.getZ(k)]); for (const m of [1, -1]) for (const a of m > 0 ? v : [v[0], v[2], v[1]]) { const mid = Math.abs(a[0]) < 1e-5; P.push(a[0] * m, a[1], a[2]); Q.push(mid ? 0 : a[3] * m, a[4], a[5]); } }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(Q, 3)); return o;
}
// Выбросить треугольники, у которых все вершины подходят под условие
export function without(g, f) { const p = g.attributes.position, ix = g.index.array, o = []; for (let i = 0; i < ix.length; i += 3) if (![0, 1, 2].every(k => f(p.getX(ix[i + k]), p.getY(ix[i + k]), p.getZ(ix[i + k])))) o.push(ix[i], ix[i + 1], ix[i + 2]); g.setIndex(o); }
// Гладкая накладка на стойку: два края, низ и верх, выгиб внутрь салона
export function pillar(f0, f1, r0, r1, out, side) {
  const A = 10, B = 14, P = [], I = [], L = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); for (let j = 0; j <= B; j++) { const t = j / B, f = L(f0, f1, t), r = L(r0, r1, t), c = f.map((v, i) => (v + r[i]) / 2 + out[i]); for (let i = 0; i <= A; i++) { const u = i / A, q = [0, 1, 2].map(k => (1 - u) ** 2 * f[k] + 2 * u * (1 - u) * c[k] + u * u * r[k]); P.push(q[0] * side, q[1], q[2]); } }
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; side > 0 ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// S: описание машины (файл, места деталей, приборы). Каркас один на всех.
export async function loadCar(S) {
  const url = f => new URL('../assets/' + f, import.meta.url).href, TL = new T.TextureLoader();
  const tex = async (f, rep = 1) => { const t = await TL.loadAsync(url(f)); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.flipY = false; t.anisotropy = 4; return t; };
  const [gltf, leatherT, woodT, seatT] = await Promise.all([S.file().then(m => new GLTFLoader().parseAsync(Uint8Array.from(atob(m.default), c => c.charCodeAt(0)).buffer, '')), tex('leather.png'), tex('wood.png'), tex('seat.jpg')]);
  const std = (color, roughness, metalness = 0, more = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide, ...more });
  const glow = (map, color, k) => ({ map, emissiveMap: map, emissive: color, emissiveIntensity: k });
  const M = {
    paint: new T.MeshPhysicalMaterial({ color: S.paints[0][1], roughness: .34, metalness: .45, clearcoat: 1, clearcoatRoughness: .04, side: T.DoubleSide, envMapIntensity: 1.7 }),
    black: std('#0e0f11', .5, 0, { emissive: '#17181b', emissiveIntensity: .8 }), chrome: std('#b9bdc3', .16, 1, { envMapIntensity: 1.8 }),
    plastic: std('#77777d', .72, 0, glow(leatherT, '#b4b6c6', .85)), wood: std('#ffffff', .18, .05, glow(woodT, '#ffffff', .5)), seat: std('#8f8f96', .7, 0, glow(seatT, '#b4b6c6', .85)),
    console: std('#1a1b1e', .45, .1, { emissive: '#34363f', emissiveIntensity: .9 }), mats: std('#0d0d0f', 1), leather: std('#1f2024', .6, 0, { emissive: '#26262b', emissiveIntensity: .8 }), dash: std('#1b1c20', .8, 0, { emissive: '#26262b', emissiveIntensity: .8 }),
    rim: std('#b9bec5', .24, .9, { envMapIntensity: 1.8 }), rubber: std('#0c0c0d', .9), disc: std('#7a7e84', .32, .85), caliper: std('#9a9ea4', .4, .6),
    reflector: std('#aab0b8', .12, 1, { emissive: '#c8d4ea', emissiveIntensity: .05, envMapIntensity: 1.8 }), head: std('#ffffff', .1, 0, { emissive: '#eaf1ff', emissiveIntensity: 3.2 }), amber: std('#a04a08', .25, 0, { emissive: '#ff7a10', emissiveIntensity: .18 }),
    tail: std('#5a0308', .15, .1, { emissive: '#d00000', emissiveIntensity: .5, envMapIntensity: 1.5 }), tailOff: std('#2a0406', .4), rev: std('#b9b9bd', .2, .2, { emissive: '#ffffff', emissiveIntensity: .05 }),
    lens: new T.MeshStandardMaterial({ color: '#dfe8f2', roughness: .03, metalness: .1, transparent: true, opacity: .16, side: T.DoubleSide, depthWrite: false, envMapIntensity: 2 }),
    taillens: new T.MeshStandardMaterial({ color: '#c01018', roughness: .04, metalness: .1, transparent: true, opacity: .30, side: T.DoubleSide, depthWrite: false, envMapIntensity: 2 }),
    glass: new T.MeshStandardMaterial({ color: '#05080b', roughness: .05, metalness: .4, transparent: true, opacity: .55, side: T.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }),
  };
  if (S.id === 'e55') M.console = std('#2a2622', .6, 0, { emissive: '#ffb070', emissiveIntensity: .55 });   // подписи кнопок светятся
  S.mats?.(M, { std, glow, leatherT, woodT });
  const matOf = { derevo: M.wood, mike: M.mats, wind: M.glass, w_rim: M.rim, w_tyre: M.rubber, w_disc: M.disc, w_caliper: M.caliper, s_plastic: M.leather, s_chrome: M.chrome, scr: M.mats, pipe: M.steel, s_but: M.but, s_logo: M.logo, mir_l: M.mats, mir_r: M.mats, mir_c: M.mats };
  // Снег лежит на том, что смотрит вверх; на скорости его сдувает
  M.paint.userData.snow = { value: .45 }; const rust = { value: S.rust ? 1 : 0 };
  M.paint.onBeforeCompile = sh => {
    sh.uniforms.uSnow = M.paint.userData.snow; sh.uniforms.uRust = rust;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float dmg; varying float vD; varying vec3 vSp; varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSp = position; vUp = normal.y; vD = dmg;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vD; varying vec3 vSp; varying float vUp; uniform float uSnow, uRust;
float sh1(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(sh1(i), sh1(i+vec2(1,0)), f.x), mix(sh1(i+vec2(0,1)), sh1(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float n1 = sn(vSp.xz * 5.) * .6 + sn(vSp.xz * 17.) * .3 + sn(vSp.xz * 60.) * .1;
float lay = smoothstep(.80, .97, abs(vUp)) * smoothstep(.52, .82, n1 + uSnow * .42 - .06) * step(.6, vSp.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .84, .92), lay * .85);
float scr = smoothstep(.66, .98, vD * .70 + sn(vec2(vSp.y * 60., vSp.x * 7. + vSp.z * 7.)) * .42 * step(.04, vD) + sn(vSp.xy * 9. + vSp.z * 8.) * .22 * step(.04, vD) - .12); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .105, .115), scr * .75);
${S.rust ? `float rs = 0.; if (uRust > 0.) { rs = uRust * smoothstep(.62, .70, sn(vSp.xy * 6. + vSp.z * 7.) * .45 + sn(vSp.zy * 21. + vSp.x * 9.) * .20 + (${S.rust})); vec3 rc = mix(vec3(.045, .016, .008), vec3(.20, .070, .022), sn(vSp.zy * 55. + vSp.x * 40.)); diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .22 * uRust), rc, rs * (1. - lay)); scr = max(scr, rs); }` : ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .95, max(lay, scr * .7));').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - lay;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1. - max(lay, scr);');
  };

  // --- Сборка ---
  const mirrorT = new T.WebGLRenderTarget(LITE ? 384 : 512, LITE ? 96 : 128, { samples: 0 }), mirrorM = new T.MeshBasicMaterial({ map: mirrorT.texture, color: '#cfd4dc' }), mirrors = [];
  const root = new T.Group(), body = new T.Group(), cabin = new T.Group(); root.add(body); body.add(cabin); let tris = 0;
  gltf.scene.updateMatrixWorld(true); const N = {};
  gltf.scene.traverse(o => {
    if (!o.isMesh) return; const g = o.geometry, p = g.attributes.position, a = new Float32Array(p.count * 3), v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(a, i * 3); } g.setAttribute('position', new T.BufferAttribute(a, 3)); g.computeBoundingBox(); g.computeBoundingSphere();
    const name = o.name.includes('~') || o.name in matOf || o.name in M ? o.name : o.parent.name, mat = name.split('~').pop(), m = N[name] = new T.Mesh(g, matOf[mat] || M[mat]); m.name = name; tris += g.index.count / 3 * (name.startsWith('w_') ? 4 : 1);
  });
  const cabin2 = createCabin(N, S); for (const [k, g, z, f, a] of [['plastic', .55], ['dash', .55], ['leather', .5, .08, .05, 2.4], ['door', .5], ['seat', .4, .08], ['liner', .8, .05], ['console', 0, .1, S.id === 'e55' ? 1 : .05], ['but', .15], ['wood', 0, .1, .02], ['black', .2], ['mats', .7, .06], ['logo', 0, .1, 1, 3], ['chrome', 0, .1, .3, 2]]) if (M[k]) cabin2.use(M[k], g, z, f, a);
  // Накладки внутри дверей у модели покрашены кузовной краской: отдаю их пластику. Вершины общие, вмятины работают
  if (S.inner) { const g = N['body~paint'].geometry, p = g.attributes.position, ix = g.index.array, out = [], inn = []; for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; (t.every(k => S.inner(Math.abs(p.getX(k)), p.getY(k), p.getZ(k))) ? inn : out).push(...t); } g.setIndex(out); const q = new T.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(inn); body.add(new T.Mesh(q, M.black)); }
  if (S.soft) for (const [k, use] of Object.entries(S.soft)) N[k].geometry = soften(N[k].geometry, use);
  // Детали, которые живут отдельно: ось, центр, длина от центра машины
  const parts = {}; for (const [k, home, c, z] of S.parts) { const g = new T.Group(), inn = new T.Group(); g.position.set(...home); inn.position.set(...home.map(v => -v)); g.add(inn); body.add(g); parts[k] = { g, in: inn, home, c: new T.Vector3(...c), z }; }
  for (const k in N) { if (/^([ws]|mir)_/.test(k)) continue; (parts[S.own?.[k.split('~')[0]] || k.split('~')[0]]?.in || body).add(N[k]); if (/~(lens|taillens|glass)$/.test(k)) N[k].renderOrder = 3; } const wind = N['wind~glass'];
  S.fix?.(N, { M, std, cabin, use: cabin2.use, cv: canvasTex });
  if (S.trim) body.add(new T.Mesh(mergeGeometries(S.trim()), M.dash));
  // За бамперами: усилитель и радиатор, иначе в дыру видно пустоту
  const guts = [new T.Mesh(mergeGeometries(S.steel()), M.disc), new T.Mesh(mergeGeometries(S.fill()), M.mats)]; body.add(...guts);
  const cv = canvasTex;
  const [plateT] = cv(512, 112, (g, w, h) => { g.fillStyle = '#e9e9e4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#111'; g.font = 'bold 84px Arial'; g.textAlign = 'center'; g.fillText(S.plate.text, w / 2, 88); });
  const plateM = new T.MeshStandardMaterial({ map: plateT, roughness: .5, emissive: '#ffffff', emissiveMap: plateT, emissiveIntensity: .16 });
  const pf = new T.Mesh(new T.PlaneGeometry(.50, .108), plateM); pf.position.set(...S.plate.back); parts[S.plate.on].in.add(pf);
  const pr = new T.Mesh(pf.geometry, plateM); pr.position.set(...S.plate.front); pr.rotation.y = Math.PI; parts.bf.in.add(pr);
  const CL = S.cluster, [dialT] = cv(CL.px[0], CL.px[1], CL.draw);
  const cluster = new T.Group(); cluster.position.set(...CL.at); cluster.rotation.set(CL.tilt, CL.yaw || 0, 0, 'YXZ'); cabin.add(cluster); const CW = CL.w, CH = CW * CL.px[1] / CL.px[0]; cluster.add(new T.Mesh(new T.PlaneGeometry(CW, CH), new T.MeshBasicMaterial({ map: dialT, color: '#c9c4ba', alphaTest: .5 })));
  // Чёрная подложка прячет нарисованные в модели шкалы; лишнее закрывает козырёк
  if (CL.back) { const q = new T.Mesh(new T.ShapeGeometry(new T.Shape(CL.back.map(q => new T.Vector2(...q)))), new T.MeshBasicMaterial({ color: '#08080a' })); q.position.z = -.003; cluster.add(q); }
  const pos = (px, py) => [(px / CL.px[0] - .5) * CW, (.5 - py / CL.px[1]) * CH, .006], needle = (px, py, from, len) => { const g = new T.Group(); g.add(new T.Mesh(new T.BoxGeometry(len, .0034, .002).translate(from + len / 2, 0, 0), new T.MeshBasicMaterial({ color: CL.hand || '#f2300c' }))); g.position.set(...pos(px, py)); cluster.add(g); return g; };
  const nSpeed = needle(...CL.speed.slice(0, 4)), nRpm = needle(...CL.rpm.slice(0, 4));
  const [dispT, dg] = cv(256, 192, () => { }); const disp = new T.Mesh(new T.PlaneGeometry(CL.dw || .066, (CL.dw || .066) * .75), new T.MeshBasicMaterial({ map: dispT, transparent: true })); disp.position.set(...pos(...CL.disp)); disp.position.z = .003; cluster.add(disp); let dShown = '', dAt = 0;
  const [lampT] = cv(128, 64, (g) => { g.fillStyle = '#08080a'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#ffae20'; g.textAlign = 'center'; g.font = 'bold 27px Arial'; g.fillText(CL.esp, 64, 29); g.fillText('OFF', 64, 57); }); const lamp = new T.Mesh(new T.PlaneGeometry(.030, .015), new T.MeshBasicMaterial({ map: lampT })); lamp.position.set(...pos(...CL.lamp)); lamp.visible = false; cluster.add(lamp);
  const [radioT, rg] = cv(...S.radio.px, () => { }); const radio = new T.Mesh(new T.PlaneGeometry(...S.radio.size), new T.MeshBasicMaterial({ map: radioT })); radio.position.set(...S.radio.at); radio.rotation.set(S.radio.tilt, S.radio.yaw || 0, 0, 'YXZ'); cabin.add(radio);
  for (const q of [dispT, radioT]) { q.generateMipmaps = false; q.minFilter = T.LinearFilter; }
  const mirror = (g, u0, u1, x, y, s, rx, ry) => { const p = g.attributes.position, uv = g.attributes.uv || g.setAttribute('uv', new T.BufferAttribute(new Float32Array(p.count * 2), 2)).attributes.uv; g.computeBoundingBox(); const b = g.boundingBox; for (let i = 0; i < p.count; i++) uv.setXY(i, 1 - lerp(u0, u1, (p.getX(i) - b.min.x) / (b.max.x - b.min.x)), (p.getY(i) - b.min.y) / (b.max.y - b.min.y)); const m = new T.Mesh(g, mirrorM); m.position.set(x, y, -s); m.rotation.set(rx, ry, 0, 'ZYX'); body.add(m); mirrors.push(m); };
  S.mirrors(mirror, N);
  // Руль из модели, крутится вокруг своей оси
  const tilt = new T.Group(); tilt.position.set(...S.steer.at); tilt.rotation.x = S.steer.tilt; const sw = new T.Group(); sw.add(...S.steer.parts.map(k => N[k])); tilt.add(sw); cabin.add(tilt);
  const skinM = skin(.16), Z = new T.Vector3(0, 0, 1), hands = [-1, 1].map(d => {
    const h = new T.Group(), arm = sleeve(.55); h.add(new T.Mesh(d > 0 ? handGeo.right() : handGeo.left(), skinM)); if (d < 0) { const w = watch(); w.position.set(-.0560, -.0560, .0620); w.quaternion.setFromUnitVectors(Z, new T.Vector3(-.022, -.032, .032).normalize()); w.rotateZ(.35); h.add(w); } tilt.add(h, arm); return { d, h, arm, wr: new T.Vector3(d * .067, -.072, .078), elbow: new T.Vector3(d * .27, -.36, .34) };
  }), hv = new T.Vector3();
  const aim = rot => { for (const { d, h, arm, wr, elbow } of hands) { const a = (d > 0 ? .22 : Math.PI - .22) + Math.max(-.85, Math.min(.85, rot)); h.position.set(Math.cos(a) * .186, Math.sin(a) * .186, 0); h.rotation.z = a - (d > 0 ? 0 : Math.PI); arm.position.copy(wr).applyEuler(h.rotation).add(h.position); arm.quaternion.setFromUnitVectors(Z, hv.copy(elbow).sub(arm.position).normalize()); } };
  for (const { h, arm } of hands) for (const q of [h, arm]) q.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial && !o.material.userData.cab) { o.material.userData.cab = 1; cabin2.use(o.material, o.material === skinM ? .12 : .25, .05, .04); } });
  aim(0);

  // --- Колёса ---
  if (S.wheel) for (const [k, g] of Object.entries(S.wheel())) { N[k] = new T.Mesh(g, matOf[k]); tris += g.attributes.position.count / 3 * 4; }
  const wheels = [], WL = S.axle;
  for (const front of [true, false]) for (const d of [-1, 1]) {
    const pivot = new T.Group(), hub = new T.Group(), spin = new T.Group(), g = (n) => new T.Mesh(N[n].geometry, N[n].material); pivot.position.set(d * WL.track, WL.y, front ? WL.front : WL.rear); if (d > 0) hub.rotation.y = Math.PI;
    spin.add(g('w_tyre'), g('w_rim'), g('w_disc')); const cal = g('w_caliper'); if ((d > 0) === front) cal.rotation.set(0, 0, 0); hub.add(spin, cal); pivot.add(hub); root.add(pivot); wheels.push({ pivot, spin, front, d });
  }

  // --- Свет ---
  const dot = cv(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.18, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); })[0];
  const flare = (color, x, y, s, size) => { const f = new T.Sprite(new T.SpriteMaterial({ map: dot, color, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); f.position.set(x, y, -s); f.scale.setScalar(size); body.add(f); return f; };
  const headF = [-.57, .57].map(x => flare('#cfe0ff', x, S.glow.hy, S.glow.hz, .42)), tailF = [-.62, .62].map(x => flare('#ff1a0a', x, S.glow.ty, -S.glow.tz, .6));
  // Тюнинг на вид: посадка, диски, тонировка, неон под днищем
  let low = 0, tint = false; const rim0 = [M.rim.color.clone(), M.rim.roughness, M.rim.metalness, M.rim.emissive.clone()], [glowT] = cv(64, 128, g => { g.translate(32, 64); g.scale(1, 2); const r = g.createRadialGradient(0, 0, 6, 0, 0, 32); r.addColorStop(0, '#fff'); r.addColorStop(.45, '#888'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(-32, -32, 64, 64); });
  const neon = new T.Mesh(new T.PlaneGeometry(3.5, 6.6).rotateX(-Math.PI / 2).translate(0, .05, 0), new T.MeshBasicMaterial({ map: glowT, transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); neon.visible = false; neon.renderOrder = 3; root.add(neon);
  const OFF = { hl: 0, hr: 0, tl: 0, tr: 0 }; let hE = null;
  const spot = new T.SpotLight('#eef2ff', 290, 95, .60, .8, 1.6); spot.position.set(0, .70, S.dim.nose - .33); spot.target.position.set(0, -.55, -16); body.add(spot, spot.target);
  // Красный отсвет стопов: на телефоне это пятно на снегу, а не ещё одна лампа для каждой точки экрана
  let brakeL; if (LITE) { const q = new T.Mesh(new T.PlaneGeometry(4.2, 4.4).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: dot, color: '#ff2a14', transparent: true, blending: T.AdditiveBlending, depthWrite: false })); q.position.set(0, .05, S.dim.tail + 1.1); q.renderOrder = 3; root.add(q); brakeL = { set intensity(v) { q.visible = !cab; q.material.opacity = Math.min(.42, v * .055); } }; }
  else { brakeL = new T.PointLight('#ff2010', 1.2, 7, 1.6); brakeL.position.set(0, .55, S.dim.tail + 1.02); body.add(brakeL); }
  const shT = cv(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 10, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.95)'); r.addColorStop(.6, 'rgba(0,0,0,.75)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); })[0];
  const shadow = new T.Mesh(new T.PlaneGeometry(2.6, S.dim.tail - S.dim.nose + 1.05).rotateX(-Math.PI / 2).translate(0, 0, S.shade || 0), new T.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false })); shadow.position.y = .025; shadow.renderOrder = 2; root.add(shadow);
  let radioText = '', cab = false, fresh = false; const prime = M.primer?.color.clone(); const ang = (f, a0, a1) => -Math.PI * lerp(a0, a1, Math.max(0, Math.min(1, f)));
  // Из салона не рисуем то, чего водитель не видит: бамперы, фары и всё, что позади него. Голова не поворачивается дальше 90 градусов
  let front = null; const gone = () => [...guts, ...['bf', 'br'].flatMap(k => { const l = []; parts[k].in.traverse(o => o.isMesh && l.push(o)); return l; }), ...Object.keys(N).filter(k => /^[ht][lr]~|^body~(amber|pipe)$/.test(k) || k === 'seat' && !S.seen?.seat).map(k => N[k])];
  function unseen(on) {
    if (on && !front) front = Object.keys(N).filter(k => !/^([wsht]|mir)[lr]?[_~]|^b[fr]~|^trunk~|~glass$/.test(k) && N[k].isMesh).map(k => {
      const o = N[k], g = o.geometry, p = g.attributes.position, n = g.index ? g.index.count : p.count, at = i => g.index ? g.index.getX(i) : i; if (n < 3000) return null; const l = [], z = S.eye[2] + .15;
      for (let i = 0; i < n; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2); if (Math.min(p.getZ(a), p.getZ(b), p.getZ(c)) < z) l.push(a, b, c); } if (l.length > n * .9) return null;
      const q = new T.BufferGeometry(); for (const m in g.attributes) q.setAttribute(m, g.attributes[m]); q.setIndex(new T.BufferAttribute(p.count > 65535 ? new Uint32Array(l) : new Uint16Array(l), 1)); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; return [o, g, q];
    }).filter(Boolean);
    for (const [o, all, near] of front || []) o.geometry = on ? near : all;
    for (const o of gone()) if (on ? o.layers.isEnabled(1) : o.layers.isEnabled(3)) o.layers.set(on ? 3 : 1);
  }
  const api = {
    root, body, tris, M, N, parts, wheels, lamp: { hl: 1, hr: 1, tl: 1, tr: 1 }, mirrorT, mirrors, id: S.id, dim: { ...S.dim, front: -WL.front, rear: WL.rear, track: WL.track }, paints: S.paints, look: S.look, eye: new T.Vector3(...S.eye),
    style(q) { rust.value = S.rust && !q.fresh ? 1 : 0; if (M.primer) { fresh = !!q.fresh; M.primer.color.copy(fresh ? M.paint.color : prime); M.primer.roughness = fresh ? .34 : .85; } low = q.low ? .038 : 0; tint = !!q.tint; if (!cab) M.glass.opacity = tint ? .97 : LITE ? .80 : .62; const R = RIMS[q.rims - 1]; if (R) { M.rim.color.set(R[1]); M.rim.roughness = R[2]; M.rim.metalness = R[3]; M.rim.emissive.set(R[4] || '#000000'); } else { M.rim.color.copy(rim0[0]); M.rim.roughness = rim0[1]; M.rim.metalness = rim0[2]; M.rim.emissive.copy(rim0[3]); } neon.visible = !!q.neon; if (q.neon) neon.material.color.set(NEON[q.neon - 1][1]); },
    paint(hex) { M.paint.color.set(hex); if (fresh) M.primer.color.set(hex); }, holdPhone(on) { hands[1].h.visible = hands[1].arm.visible = !on && cab; }, cockpit(on) { cab = on; unseen(on); for (const w of wheels) w.pivot.visible = !on; for (const k in N) if (k.startsWith('trunk~')) N[k].visible = !on; for (const q of hands) q.h.visible = q.arm.visible = on; if (LITE) for (const k of ['console', 'but', 'mike', 'plastic', 'dash', 'door']) if (N[k]) N[k].visible = on; wind.visible = !on; M.glass.opacity = on ? .10 : tint ? .97 : LITE ? .80 : .62; },
    setRadio(text) { if (text === radioText) return; radioText = text; S.radio.draw(rg, text); radioT.needsUpdate = true; },
    sync(c, y) {
      root.position.set(c.x, y, c.z); root.rotation.y = -c.psi; body.rotation.set(c.pitch, 0, c.roll); body.position.y = -Math.abs(c.roll) * .12 - low; cabin2.sync(body);
      for (const w of wheels) { if (w.front) w.pivot.rotation.y = -c.delta; w.spin.rotation.x = (w.front ? c.spinF : c.spinR) * -w.d; }
      lamp.visible = !c.dsc && !c.spec.raw || (c.dscWork > .4 && performance.now() % 240 < 130); if (cab) { sw.rotation.z = -c.delta * 7.5; aim(-c.delta * 2.2); } M.paint.userData.snow.value += ((c.speed < 3 ? .62 : c.speed < 14 ? .42 : .12) - M.paint.userData.snow.value) * .0016;
      nSpeed.rotation.z = ang(c.speed * 3.6 / CL.speed[4], ...CL.speed[5]); nRpm.rotation.z = ang(c.rpm / 7000, ...CL.rpm[4]);
      const t = Math.round(c.speed * 3.6) + '|' + (c.reversing ? 'R' : (c.manual ? 'M' : 'D') + c.gear); if (cab && t !== dShown && performance.now() - dAt > 110) { dShown = t; dAt = performance.now(); const [a, b] = t.split('|'); dg.clearRect(0, 0, 256, 192); dg.fillStyle = CL.ink || '#fff'; dg.textAlign = 'center'; dg.font = 'bold 84px Arial'; dg.fillText(a, 128, 92); dg.font = 'bold 50px Arial'; dg.fillStyle = CL.ink || '#ffd6a0'; dg.fillText(b, 128, 160); dispT.needsUpdate = true; }
      const br = c.reversing ? 0 : c.brake, Lm = c.dark ? OFF : api.lamp; if (hE === null) hE = M.head.emissiveIntensity; M.head.emissiveIntensity = c.dark ? 0 : hE; headF[0].visible = !cab && !!Lm.hl; headF[1].visible = !cab && !!Lm.hr; tailF[0].visible = !cab && !!Lm.tl; tailF[1].visible = !cab && !!Lm.tr;
      { const one = Lm.hl + Lm.hr, x = one === 1 ? (Lm.hl ? -.55 : .55) : 0; spot.intensity = [0, 150, 290][one]; spot.position.x = x; spot.target.position.x = x * 1.6; } M.tail.emissiveIntensity = (c.dark ? 0 : .45) + 1.9 * br; M.rev.emissiveIntensity = c.reversing ? 3 : .05; brakeL.intensity = ((cab ? 0 : 1) * 1.2 + (cab ? 1.5 : 7) * br) * (Lm.tl + Lm.tr) / 2; for (const f of tailF) f.scale.setScalar(.5 + .7 * br);
    },
  };
  api.setRadio('ТЕМА FM'); api.cockpit(false); return api;
}

// Звезда на багажнике: при облегчении модели её смяло. Вырезаем остатки и ставим ровную: кольцо и три гранёных луча
function restar(m) {
  const g = m.geometry, p = g.attributes.position, q = g.attributes.normal, P = [], Q = [], I = [], v = new T.Vector3(), own = i => Math.abs(p.getX(i)) < .08 && p.getY(i) > .915;
  for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); Q.push(q.getX(i), q.getY(i), q.getZ(i)); }
  for (let i = 0; i < g.index.count; i += 3) { const t = [0, 1, 2].map(k => g.index.getX(i + k)); if (!t.every(own)) I.push(...t); }
  const R = .0375, star = new T.BufferGeometry(), f = [], at = i => { const a = Math.PI / 2 + i * Math.PI / 3, r = i % 2 ? .0078 : R; return [Math.cos(a) * r, Math.sin(a) * r, i % 2 ? .0005 : .0015]; };
  for (let i = 0; i < 6; i++) f.push(0, 0, .0065, ...at(i), ...at((i + 1) % 6)); star.setAttribute('position', new T.Float32BufferAttribute(f, 3)); star.computeVertexNormals();
  const ring = new T.TorusGeometry(R, .0034, 8, 40).toNonIndexed(); ring.deleteAttribute('uv');
  for (const k of [star, ring]) { k.rotateX(-.32).translate(0, .963, 2.4155); const a = k.attributes; for (let i = 0; i < a.position.count; i++) { I.push(P.length / 3); P.push(...v.fromBufferAttribute(a.position, i)); Q.push(...v.fromBufferAttribute(a.normal, i)); } }
  const n = new T.BufferGeometry(); n.setAttribute('position', new T.Float32BufferAttribute(P, 3)); n.setAttribute('normal', new T.Float32BufferAttribute(Q, 3)); n.setIndex(I); n.computeBoundingSphere(); m.geometry = n;
}
const E55 = {
  id: 'e55', paints: PAINTS55, file: () => import('../assets/e55-model.js'), eye: [-.385, 1.152, .250], look: -.140, dim: { nose: -2.14, tail: 2.48, hw: .87, axle: 1.38, steam: 1.75 }, axle: { track: .722, y: .345, front: -1.36, rear: 1.395 },
  parts: [['bf', [0, .45, -1.95], [0, .44, -1.95], -1.95], ['br', [0, .48, 2.15], [0, .48, 2.15], 2.15], ['hood', [0, .985, -.74], [0, .9, -1.4], -1.4], ['trunk', [0, 1.05, 1.82], [0, .9, 2.1], 2.1]],
  steel: () => [box(1.34, .11, .07, .02).translate(0, .50, -1.90), box(1.30, .11, .07, .02).translate(0, .50, 2.24)], fill: () => [box(1.12, .34, .05).translate(0, .55, -1.80), box(1.04, .40, .05).translate(0, .54, 2.12), box(1.2, .10, 1.0).translate(0, .62, -1.35)],
  // Кожух рулевой колонки и заглушка под приборами: у модели там дыра с голыми тягами
  inner: (x, y, z) => (x < .785 && y > .45 && y < .93 || x < .779 && y >= .90 && y < .952) && z > -.70 && z < 1.3,
  trim: () => [box(.215, .150, .03, .012).rotateX(-.28).translate(-.385, .815, -.462), new T.CylinderGeometry(.050, .064, .20, 24).toNonIndexed().rotateX(Math.PI / 2).rotateX(-.275).translate(-.385, .826, -.395)], glowIn: ['#d8d4ff', '#8f86e0'],
  plate: { text: 'ТЕМА 055', back: [0, .80, 2.44], front: [0, .45, -2.17], on: 'trunk' }, glow: { hy: .655, hz: 2.10, ty: .84, tz: 2.44 }, steer: { at: [-.385, .872, -.275], tilt: -.275, parts: ['s_plastic', 's_chrome'] },
  // Приборы: белые шкалы, сиреневый экран в центре
  cluster: { at: [-.397, .938, -.550], tilt: 0, yaw: -.065, w: .31, back: [[-.175, -.06], [.175, -.06], [.160, .010], [.135, .036], [.105, .052], [.06, .062], [-.06, .062], [-.105, .052], [-.135, .036], [-.160, .010]], dw: .062, px: [1024, 400], speed: [512, 200, .034, .022, 320, [.75, 2.25]], rpm: [836, 210, 0, .038, [.75, 2.05]], disp: [512, 200], lamp: [690, 45], esp: 'ESP', draw(g, w, h) {
    g.clearRect(0, 0, w, h);
    const dial = (cx, cy, r, vals, a0, a1, inner, fs) => { g.fillStyle = '#e9e6dc'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#c9ccd2'; g.stroke(); const n = vals.length - 1; for (let i = 0; i <= n * 2; i++) { const a = Math.PI * lerp(a0, a1, i / (n * 2)), big = i % 2 === 0, l = big ? 18 : 10; g.strokeStyle = '#15151a'; g.lineWidth = big ? 5 : 2.5; g.beginPath(); g.moveTo(cx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5)); g.lineTo(cx + Math.cos(a) * (r - 5 - l), cy + Math.sin(a) * (r - 5 - l)); g.stroke(); if (big) { g.fillStyle = '#15151a'; g.font = `bold ${fs}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(vals[i / 2], cx + Math.cos(a) * (r - 24 - fs * .7), cy + Math.sin(a) * (r - 24 - fs * .7)); } } if (inner) { g.fillStyle = '#4a3a9c'; g.beginPath(); g.arc(cx, cy, inner, 0, 7); g.fill(); g.strokeStyle = '#bfc3ca'; g.lineWidth = 4; g.stroke(); } };
    dial(512, 200, 186, [0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320], .75, 2.25, 100, 21); dial(188, 210, 128, ['12', '', '3', '', '6', '', '9', '', ''], 1.5, 3.5, 0, 24); dial(836, 210, 138, [0, 1, 2, 3, 4, 5, 6, 7], .75, 2.05, 0, 27);
    g.fillStyle = '#c02010'; g.lineWidth = 9; g.strokeStyle = '#d02818'; g.beginPath(); g.arc(836, 210, 126, Math.PI * (.75 + 1.3 * 6.4 / 7), Math.PI * 2.05); g.stroke(); g.fillStyle = '#333'; g.font = '17px Arial'; g.fillText('×1000/мин', 836, 285); g.strokeStyle = '#16161a'; g.lineCap = 'round'; for (const [a, l, q] of [[-.6, 60, 8], [1.1, 88, 5]]) { g.lineWidth = q; g.beginPath(); g.moveTo(188, 210); g.lineTo(188 + Math.cos(a) * l, 210 + Math.sin(a) * l); g.stroke(); }
  } },
  radio: { px: [512, 256], size: [.165, .0825], at: [-.005, .753, -.397], tilt: -.19, draw(rg, text) { rg.fillStyle = '#0d0b18'; rg.fillRect(0, 0, 512, 256); rg.fillStyle = '#e9e4ff'; rg.textBaseline = 'middle'; rg.font = 'bold 52px Arial'; rg.fillText(text.slice(0, 16), 24, 104); rg.font = '30px Arial'; rg.fillStyle = '#8f83d8'; rg.fillText('AUDIO    FM    CD', 24, 38); rg.fillText('Громкость ▮▮▮▮▮▮▯▯', 24, 206); } },
  fix(N, { M, std, cabin, use, cv }) {
    restar(N['trunk~chrome']);
    N.s_plastic.geometry = twinHalf(N.s_plastic.geometry);
    // Решётка у стекла в модели собрана треугольником и смотрится дырой: ровная крышка и мелкая перфорация
    const top = (x, y, z) => Math.abs(x) < .166 && y > .940 && y < 1.010 && z > -.780 && z < -.546 && y > .9395 + (-.546 - z) * .275 - .012; without(N.plastic.geometry, top);
    const rr = (w, h, r) => { const s = new T.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s; };
    const lay = (m, w, h, r, t, d, lift) => { const g = new T.ExtrudeGeometry(rr(w - d, h - d, r), { depth: t, bevelEnabled: true, bevelThickness: d / 2, bevelSize: d / 2, bevelSegments: 3, curveSegments: 8 }), q = new T.Mesh(g, m); q.position.set(0, .9775 + lift, -.661); q.rotation.x = -Math.PI / 2 + .264; cabin.add(q); return q; };
    const uv = (g, k) => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * k, p.getY(i) * k); return g; };
    uv(lay(M.plastic, .362, .246, .022, .003, .004, -.0025).geometry, 5);
    const [dots] = cv(32, 32, g => { g.fillStyle = '#8a8a90'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#0a0a0b'; for (const [x, y] of [[8, 8], [24, 24]]) { g.beginPath(); g.arc(x, y, 5.2, 0, 7); g.fill(); } }); dots.wrapS = dots.wrapT = T.RepeatWrapping;
    uv(lay(use(std('#3c3c40', .8, 0, { map: dots, emissive: '#26262b', emissiveIntensity: .8 }), 0), .250, .128, .018, .0012, .0016, .0025).geometry, 130);
    // Стойки: между кусками обшивки у модели щель на улицу
    const pm = use(std('#4b4742', .85, 0, { emissive: '#2a2826', emissiveIntensity: .8 }), .35, .05); for (const s of [-1, 1]) cabin.add(new T.Mesh(pillar([.664, .955, -.705], [.536, 1.330, -.170], [.722, .955, -.470], [.612, 1.318, -.085], [-.050, 0, .030], s), pm));
  },
  mirrors(mirror) {
  mirror(new T.PlaneGeometry(.236, .054), .22, .78, .003, 1.3125, .0930, .04, -.28);
  for (const d of [1, -1]) { const g = new T.CircleGeometry(1, 40), a = g.attributes.position; for (let i = 1; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), k = 1 / Math.pow(x ** 4 + y ** 4, .25); a.setXY(i, x * k * .083, y * k * .056); } mirror(g, d < 0 ? 0 : .64, d < 0 ? .36 : 1, d * .888, .992, .421, 0, -d * .475); }
  },
};
export const loadE55 = () => loadCar(E55);
