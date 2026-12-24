// Зимний ночной город: 7×7 кварталов, около километра в поперечнике, в центре пустая площадка под дрифт.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELL, HALF, R, EDGE, LINES, cells, index } from './grid.js';
import { buildSnow } from './snow.js';
import { KIT, MIX, LOTS, SIGNS } from './city.js';
import { fleet, KINDS } from './cars.js';
import { PLACES } from './temki.js';
import { LITE, twin, rear } from './perf.js';
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const canvas = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
const GAP = 11;
export function buildWorld(scene) {
  const solids = [], sky = new T.Color('#262838');
  scene.fog = new T.FogExp2(sky, 0.0068); scene.background = sky; rear.fog = new T.FogExp2('#2a2836', .010); rear.background = new T.Color('#2a2836');
  const hemi = new T.HemisphereLight('#8e94ac', '#57505a', 1.45); scene.add(hemi);
  const moon = new T.DirectionalLight('#b9c2de', .65); moon.position.set(-60, 90, 40); scene.add(moon);
  const mirrored = new T.Group(); mirrored.scale.y = -1; scene.add(mirrored);
  const both = m => { m.geometry.isBufferGeometry && m.geometry.attributes.position.count > 400 && !m.isPoints && !m.isInstancedMesh && m.material.side !== T.BackSide ? m.userData.city = 330 : m.userData.far ??= 260; scene.add(m); if (!LITE) { const k = m.clone(); k.renderOrder = -1; mirrored.add(k); } return m; };
  const seen = m => { m.userData.rear = 1; return m; };   // видно в зеркалах

  // Небо с заревом города
  const skyT = canvas(4, 256, (g) => { const r = g.createLinearGradient(0, 0, 0, 256); r.addColorStop(0, '#0d0f1a'); r.addColorStop(.5, '#171927'); r.addColorStop(.82, '#2c2937'); r.addColorStop(1, '#493a42'); g.fillStyle = r; g.fillRect(0, 0, 4, 256); });
  const skies = []; { const m = new T.Mesh(new T.SphereGeometry(700, 24, 12, 0, 7, 0, Math.PI / 2), new T.MeshBasicMaterial({ map: skyT, side: T.BackSide, fog: false, depthWrite: false })); m.frustumCulled = false; const k = m.clone(); k.renderOrder = -1; scene.add(m); if (!LITE) mirrored.add(k); skies.push(m, k); }

  // Снег с пятнами наледи: лёд полупрозрачный, снизу лежит отражённый город
  const snowTex = (base, dirt) => canvas(512, 512, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) { const x = rnd() * 512, y = rnd() * 512, q = 14 + rnd() * 60, w = rnd() < .5; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { if (x + ox < -q || x + ox > 512 + q || y + oy < -q || y + oy > 512 + q) continue; const k = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); k.addColorStop(0, w ? 'rgba(225,232,245,.16)' : `rgba(${dirt},.20)`); k.addColorStop(1, w ? 'rgba(225,232,245,0)' : `rgba(${dirt},0)`); g.fillStyle = k; g.fillRect(x + ox - q, y + oy - q, 2 * q, 2 * q); } }
    for (let i = 0; i < 15000; i++) { g.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.17)' : 'rgba(60,66,88,.15)'; g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2, 1 + rnd() * 2); }
  });
  const asphalt = snowTex('#a3a7b0', '62,64,78');
  asphalt.repeat.set(141, 141);
  const wet = canvas(512, 512, (g) => { g.fillStyle = 'rgb(252,252,252)'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26; i++) { const x = rnd() * 512, y = rnd() * 512, r = 18 + rnd() * 62, k = 165 + rnd() * 50 | 0; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { g.save(); g.translate(x + ox, y + oy); g.rotate(i); g.scale(1, .5); const q = g.createRadialGradient(0, 0, r * .35, 0, 0, r); q.addColorStop(0, `rgba(${k},${k},${k},.95)`); q.addColorStop(1, `rgba(${k},${k},${k},0)`); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); } } }, false);
  wet.repeat.set(21, 21);
  const road = new T.Mesh(new T.PlaneGeometry(1700, 1700).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: asphalt, alphaMap: wet, transparent: true}));
  // На телефоне отражения города нет: наледь просто темнее, зато город рисуется один раз, а не два
  if (LITE) { const m = road.material; m.transparent = false; m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <alphamap_fragment>', 'float iceA = texture2D(alphaMap, vAlphaMapUv).g;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = mix(vec3(.024,.022,.036), gl_FragColor.rgb, iceA);'); }; }
  scene.add(road); twin(road).frustumCulled = false;

  // Разметка
  const flat = (w, d, x, z, y = .012, a = 0) => new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2).rotateY(a).translate(x, y, z);
  const marks = [];
  for (const c of LINES) for (let k = -513; k < 513; k += 9) { const near = LINES.some(q => Math.abs(k - q) < 11); if (!near) marks.push(flat(.16, 3.6, c, k), flat(3.6, .16, k, c)); }
  for (const x of LINES.slice(1, -1)) for (const z of LINES.slice(1, -1)) for (let i = -6; i <= 6; i++) for (const s of [-10.5, 10.5]) marks.push(flat(.5, 3, x + i * 1.15, z + s), flat(3, .5, x + s, z + i * 1.15));
  for (let i = -9; i <= 9; i++) for (const s of [-1, 1]) marks.push(flat(.12, 5.2, i * 2.9 - 12, s * 56));
  marks.push(new T.RingGeometry(15.6, 15.85, 80).rotateX(-Math.PI / 2).translate(-22, .012, 0), new T.RingGeometry(15.6, 15.85, 80).rotateX(-Math.PI / 2).translate(24, .012, 0), new T.RingGeometry(3.8, 4, 40).rotateX(-Math.PI / 2).translate(-22, .012, 0), new T.RingGeometry(3.8, 4, 40).rotateX(-Math.PI / 2).translate(24, .012, 0));
  const markM = new T.MeshLambertMaterial({ color: '#a9a79c', transparent: true, opacity: .26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const mk = new T.Mesh(mergeGeometries(marks), markM); mk.renderOrder = 1; mk.userData.city = 200; scene.add(mk);

  // Дорога: тёмный укатанный асфальт в снежной каше, две полосы, колея
  const rutT = canvas(256, 256, (g) => { g.clearRect(0, 0, 256, 256); const e = g.createLinearGradient(0, 0, 256, 0); for (const [k, a] of [[0, 0], [.07, .50], [.44, .56], [.5, .30], [.56, .56], [.93, .50], [1, 0]]) e.addColorStop(k, `rgba(44,47,58,${a})`); g.fillStyle = e; g.fillRect(0, 0, 256, 256); for (const x of [38, 88, 168, 218]) { const k = g.createLinearGradient(x - 17, 0, x + 17, 0); k.addColorStop(0, 'rgba(24,26,34,0)'); k.addColorStop(.5, 'rgba(24,26,34,.66)'); k.addColorStop(1, 'rgba(24,26,34,0)'); g.fillStyle = k; g.fillRect(x - 17, 0, 34, 256); } g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * .28})`; g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 5, 6 + rnd() * 26); } });
  const ruts = [], lanes = [], strip = (cx, cz, len, turn, w = 14, y = .008) => { const n = Math.max(1, Math.round(len / 73)), L = len / n; for (let q = 0; q < n; q++) { const g = new T.PlaneGeometry(w, L).rotateX(-Math.PI / 2), uv = g.attributes.uv, o = -len / 2 + L * (q + .5); for (let i = 0; i < 4; i++) uv.setY(i, uv.getY(i) * L / 12); if (turn) g.rotateY(Math.PI / 2); ruts.push(g.translate(cx + (turn ? o : 0), y, cz + (turn ? 0 : o))); } };
  for (const c of LINES) { strip(c, 0, EDGE * 2, false); strip(0, c, EDGE * 2, true); }

  // Кварталы
  const pave = snowTex('#aeb2bc', '84,88,108'); pave.repeat.set(12, 12);
  const slabM = new T.MeshLambertMaterial({ map: pave }), curbM = new T.MeshLambertMaterial({ color: '#8b90a0' }), white = new T.MeshLambertMaterial({ color: '#b8bcc8' });
  const tops = [], curbs = []; for (const [x, z] of cells) { tops.push(new T.PlaneGeometry(HALF * 2, HALF * 2).rotateX(-Math.PI / 2).translate(x, .12, z)); for (const s of [-1, 1]) curbs.push(new T.BoxGeometry(HALF * 2, .12, .3).translate(x, .055, z + s * (HALF - .15)), new T.BoxGeometry(.3, .12, HALF * 2).translate(x + s * (HALF - .15), .055, z)); }
  const city = (m, far = 330) => { m.userData.city = far; scene.add(m); return m; }; seen(city(new T.Mesh(mergeGeometries(tops), slabM))); city(new T.Mesh(mergeGeometries(curbs), curbM), 160);
  // Мелочи одним махом: цвет в вершинах, материал общий. det освещаются, glo светятся сами
  const det = [], glo = [], tintG = (g, col) => { g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new T.Color(col); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
  const B = (x, y, z, w, h, d, col, to = det) => to.push(tintG(new T.BoxGeometry(w, h, d).translate(x, y, z), col));
  const caps = [], cap = (x, y, z, w, d, h = .35) => caps.push(new T.BoxGeometry(w, h, d).translate(x, y + h / 2, z));

  // Фасады: окна горят через одно
  const facade = (wall, glassy, warm) => {
    const lit = []; for (let i = 0; i < 64; i++) lit.push(rnd() < warm ? (rnd() < .75 ? ['#ffc273', '#ffdba0', '#ff9f50'][rnd() * 3 | 0] : ['#9fc4ff', '#c8a0ff', '#8affd0'][rnd() * 3 | 0]) : null);
    const draw = (em) => (g) => { g.fillStyle = em ? '#000' : wall; g.fillRect(0, 0, 512, 512); if (!em) { for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * .12})`; g.fillRect(rnd() * 512, rnd() * 512, rnd() * 22, rnd() * 5); } g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; for (let i = 0; i <= 8; i++) { g.strokeRect(-4, i * 64, 520, 0); if (!glassy) g.strokeRect(i * 64, -4, 0, 520); } }
      for (let i = 0; i < 64; i++) { const x = (i % 8) * 64, y = (i / 8 | 0) * 64, w = glassy ? 58 : 32, h = glassy ? 46 : 32, X = x + (64 - w) / 2, Y = y + 14; if (em) { if (lit[i]) { g.globalAlpha = .55 + (i * 37 % 45) / 100; g.fillStyle = lit[i]; g.fillRect(X, Y, w, h); g.globalAlpha = .55; g.fillStyle = '#000'; if (i % 3) g.fillRect(X, Y, w * .3, h); g.globalAlpha = 1; } } else { g.fillStyle = '#0a0d12'; g.fillRect(X, Y, w, h); } g.fillStyle = em ? '#000' : '#8b8b8b'; g.fillRect(X + w / 2 - 1, Y, 2, h); }
      if (!em && !glassy) for (let i = 0; i < 64; i += 2) { g.fillStyle = 'rgba(120,120,128,.5)'; g.fillRect((i % 8) * 64 + 10, (i / 8 | 0) * 64 + 42, 44, 14); } };
    return new T.MeshLambertMaterial({ map: canvas(512, 512, draw(false)), emissiveMap: canvas(512, 512, draw(true)), emissive: '#ffffff', emissiveIntensity: 1.15});
  };
  const F = { panel: facade('#6d6a6c', false, .34), panel2: facade('#7d7058', false, .36), panel3: facade('#56636f', false, .32), brick: facade('#5f4238', false, .28), stal: facade('#8a7048', false, .34), tower: facade('#77787e', false, .42), glass: facade('#27313d', true, .4), karkas: new T.MeshLambertMaterial({ color: '#6a6a6e' }), shed: new T.MeshLambertMaterial({ color: '#4c5057'}) }, bags = Object.fromEntries(Object.keys(F).map(k => [k, []]));
  // Лоджии и витрины своими текстурами, вывески магазинов из одного листа
  const strips = (w, h, f) => { const em = canvas(w, h, (g) => f(g, true)), map = canvas(w, h, (g) => f(g, false)); return new T.MeshLambertMaterial({ map, emissiveMap: em, emissive: '#ffffff', emissiveIntensity: 1.1 }); };
  const lit8 = Array.from({ length: 32 }, () => rnd() < .38 ? ['#ffc273', '#ffdba0', '#ff9f50', '#9fc4ff'][rnd() * 4 | 0] : null);
  const loggM = strips(256, 512, (g, em) => { for (let i = 0; i < 32; i++) { const x = i % 4 * 64, y = (i / 4 | 0) * 64; g.fillStyle = em ? '#000' : ['#8f8a80', '#7b8790', '#9a948a', '#6f6a66'][i * 7 % 4]; g.fillRect(x, y, 64, 64); g.fillStyle = em ? lit8[i] || '#000' : '#10151c'; g.globalAlpha = em ? .5 : 1; g.fillRect(x + 4, y + 6, 56, 28); g.globalAlpha = 1; g.fillStyle = em ? '#000' : '#c9cbd0'; for (const q of [20, 40]) g.fillRect(x + q, y + 6, 3, 28); if (!em) { g.fillStyle = '#d5d9e4'; g.fillRect(x, y + 34, 64, 4); } } });
  const shopM = strips(512, 64, (g, em) => { const c = ['#ffe2b0', '#cfe6ff', '#ffd08a', '#fff2d8', '#ffc0d8', '#d8ffe6', '#ffe2b0', '#ffcf9a']; for (let i = 0; i < 8; i++) { g.fillStyle = em ? '#000' : '#24262c'; g.fillRect(i * 64, 0, 64, 64); const off = i === 5; g.globalAlpha = em ? .85 : 1; g.fillStyle = em ? off ? '#0a0a0c' : c[i] : '#1a2028'; g.fillRect(i * 64 + 4, 12, 56, 46); g.globalAlpha = 1; if (em && !off) { g.fillStyle = 'rgba(40,20,10,.55)'; for (let k = 0; k < 4; k++) g.fillRect(i * 64 + 8 + k * 13, 36 + (k * 5 + i * 3) % 12, 9, 24); } g.fillStyle = em ? '#000' : '#3c4048'; g.fillRect(i * 64 + 31, 12, 3, 46); } });
  const NAMES = [['АПТЕКА', '#36e07a'], ['ПРОДУКТЫ', '#ffb02a'], ['ПИВО 24', '#ff8a2a'], ['ЗАЙМЫ', '#ffe02a'], ['КОФЕ', '#ffd9a0'], ['СВЯЗЬ', '#5ab4ff'], ['ШИНЫ', '#ff4a3a'], ['БАРБЕР', '#c89aff']];
  const nameM = new T.MeshBasicMaterial({ map: canvas(1024, 512, (g) => { g.fillStyle = '#0a090c'; g.fillRect(0, 0, 1024, 512); g.textAlign = 'center'; g.textBaseline = 'middle'; NAMES.forEach(([t, c], i) => { const x = i % 2 * 512, y = (i / 2 | 0) * 128; g.strokeStyle = c; g.globalAlpha = .5; g.lineWidth = 4; g.strokeRect(x + 8, y + 8, 496, 112); g.globalAlpha = 1; g.font = '900 78px Arial'; g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 16; g.fillText(t, x + 256, y + 68, 460); g.shadowBlur = 0; }); }) });
  const logg = [], shops = [], names = []; let nameI = 0;
  // Плоскость на стене: f 0:+x 1:-x 2:+z 3:-z
  const face = (f, x, z, w, d, along, y, len, h, off) => { const g = new T.PlaneGeometry(len, h); g.rotateY([Math.PI / 2, -Math.PI / 2, 0, Math.PI][f]); return f < 2 ? g.translate(x + (f ? -1 : 1) * (w / 2 + off), y, z + along) : g.translate(x + along, y, z + (f === 2 ? 1 : -1) * (d / 2 + off)); };
  const windows = (f, x, z, w, d, along, len) => { const g = face(f, x, z, w, d, along, 1.75, len, 3, .07), uv = g.attributes.uv, k = Math.max(1, Math.round(len / 3)) / 8, o = (rnd() * 8 | 0) / 8; for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * k + o); shops.push(g); for (let t = -len / 2 + 5; t < len / 2 - 3; t += 15) { const n = face(f, x, z, w, d, along + t, 3.85, 6, 1.35, .22), q = n.attributes.uv, i = nameI++ % 8; for (let j = 0; j < 4; j++) q.setXY(j, (q.getX(j) + i % 2) / 2, (q.getY(j) + 3 - (i / 2 | 0)) / 4); names.push(n); } };
  const dress = (type, x, z, w, d, h) => {
    const cx = Math.round(x / CELL) * CELL, cz = Math.round(z / CELL) * CELL, out = [HALF - (x + w / 2 - cx), HALF + (x - w / 2 - cx), HALF - (z + d / 2 - cz), HALF + (z - d / 2 - cz)], st = out.indexOf(Math.min(...out)), long = w > d, len = f => f < 2 ? d : w;
    if (type.startsWith('panel') || type === 'tower') {
      const col = '#5c5c60'; for (const f of long ? [2, 3] : type === 'tower' ? [0, 1, 2, 3] : [0, 1]) { const L = len(f), n = Math.max(1, Math.round(L / 12.8)); for (let i = 0; i < n; i++) { const t = -L / 2 + (i + .5) * L / n, H = h - 3, g = new T.BoxGeometry(f < 2 ? 1 : 3.2, H, f < 2 ? 3.2 : 1), uv = g.attributes.uv, o = (rnd() * 4 | 0) / 4; for (let q = 0; q < 6; q++) for (let j = 0; j < 4; j++) { const e = q * 4 + j; if (q === 2 || q === 3) uv.setXY(e, .02, .5); else uv.setXY(e, uv.getX(e) * .25 + o, uv.getY(e) * Math.round(H / 3) / 8); } const s = f % 2 ? -1 : 1; logg.push(f < 2 ? g.translate(x + s * (w / 2 + .5), 3 + H / 2, z + t) : g.translate(x + t, 3 + H / 2, z + s * (d / 2 + .5)));
        // Подъезд со двора: козырёк, дверь, свет
        if (f !== st && i < n - (n > 1 ? 1 : 0)) { const e = t + L / n / 2 * (n > 1 ? 1 : 0), P = (o2, y, a, b, c, cl, to) => f < 2 ? B(x + s * (w / 2 + o2), y, z + e, c, b, a, cl, to) : B(x + e, y, z + s * (d / 2 + o2), a, b, c, cl, to); if (n > 1) { P(.5, 2.75, 3.2, .16, 1, '#77797f'); P(.5, 2.87, 3.2, .1, 1, '#b8bcc8'); P(.06, 1.35, 1.5, 2.3, .12, '#4a2f22'); P(.14, 2.45, 1.3, .16, .1, '#ffd9a0', glo); P(.7, .2, 2.6, .16, 1.3, '#8b8d93'); } } } }
      for (let i = 0, n = Math.max(1, Math.round(Math.max(w, d) / 30)); i < n; i++) { const t = (i + .5 - n / 2) * Math.max(w, d) / n; B(x + (long ? t : 0), h + 1.3, z + (long ? 0 : t), 4.4, 2.6, 5, col); B(x + (long ? t : 0), h + 2.7, z + (long ? 0 : t), 4.7, .24, 5.3, '#b8bcc8'); B(x + (long ? t + 5 : 2), h + 2, z + (long ? 1 : t + 6), .08, 4, .08, '#3a3c42'); B(x + (long ? t + 5 : 2), h + 3.4, z + (long ? 1 : t + 6), 1.4, .06, .06, '#3a3c42'); }
      if (type === 'tower' || out[st] < 26 && rnd() < .55) windows(st, x, z, w, d, 0, len(st) - 1.5);
    } else if (type === 'brick' || type === 'stal' || type === 'shop' || type === 'glass') {
      if (h > 3.9) windows(st, x, z, w, d, 0, len(st) - 1.2); if (type === 'shop') { for (const f of [0, 1, 2, 3]) if (f !== st && len(f) > 10) windows(f, x, z, w, d, 0, len(f) - 1.2); }
      if (type === 'stal') { for (const y of [4.7, h - .5]) B(x, y, z, w + .8, .4, d + .8, '#a89878'); for (const f of long ? [2, 3] : [0, 1]) for (let t = -len(f) / 2 + 3; t < len(f) / 2; t += 9.6) { const s = f % 2 ? -1 : 1; f < 2 ? B(x + s * (w / 2 + .12), (h + 4) / 2, z + t, .24, h - 5, .6, '#a89878') : B(x + t, (h + 4) / 2, z + s * (d / 2 + .12), .6, h - 5, .24, '#a89878'); } B(x, h + 1, z, w - 3, 1.6, d - 4, '#4a4036'); cap(x, h + 1.8, z, w - 2.6, d - 3.6, .35); }
      if (type === 'glass') { for (let i = 0; i < 3; i++) B(x + (i - 1) * w * .26, h + 1, z + (i % 2 ? 1 : -1) * d * .2, 3, 1.6, 2.4, '#565a62'); if (h > 40) { B(x, h + 5, z, .3, 10, .3, '#3a3c42'); B(x, h + 10, z, .5, .5, .5, '#ff2a1a', glo); for (const [a, b] of [[1, 1], [-1, -1]]) B(x + a * w / 2, h / 2, z + b * d / 2, .22, h, .22, '#2a7aff', glo); } }
      if (type === 'brick' && h > 6) { B(x, h - .3, z, w + .5, .35, d + .5, '#7a5a4c'); for (let i = 0; i < 3; i++) B(x + (i - 1) * w * .28, h + 1.2, z, .9, 1.8, .9, '#4a342c'); }
    } else if (type === 'house') {
      const c = ['#5a3a2c', '#3c4a3a', '#5c5240', '#46505e'][rnd() * 4 | 0], g = new T.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).scale(w + 1.4, 2.8, d + 1.4).translate(x, h + 1.4, z); caps.push(g); B(x, h, z, w + 1.2, .22, d + 1.2, c); B(x + 2.4, h + 2, z + 1, .8, 2.4, .8, '#5f4238'); B(x, 1.2, z + d / 2 + .06, 1.1, 2.2, .1, '#3a2418'); B(x - 1, 2.4, z + d / 2 + .1, .22, .3, .14, '#ffd9a0', glo);
      for (const s of [-1, 1]) { B(x + s * 7.6, .75, z, .1, 1.2, 17, c); }
    } else if (type === 'stall') { for (let i = 0; i < 9; i++) { const X = x - w / 2 + (i + .5) * w / 9; for (const s of [-1, 1]) { B(X, 2.45, z + s * (d / 2 + .5), w / 9 - .15, .12, 1.05, ['#a83a2a', '#2f6a8a', '#c98a1e', '#3c7a4a'][(i + (s > 0 ? 2 : 0)) % 4]); if (i % 2) B(X, 1.5, z + s * (d / 2 + .06), w / 9 - .6, 1.3, .1, '#ffca80', glo); } } }
    else if (type === 'gar') { for (let i = 0; i < 10; i++) for (const s of [-1, 1]) B(x - w / 2 + 2.1 + i * 4.2, 1.32, z + s * (d / 2 + .05), 3.2, 2.4, .1, ['#5a2a22', '#2c4a3a', '#33425c', '#5a5348', '#3a3a3e'][(i * 3 + (s > 0 ? 1 : 0)) % 5]); }
    else if (type === 'shed' && h > 6) { for (const f of [2, 3]) for (let t = -w / 2 + 6; t < w / 2 - 3; t += 12) { const s = f === 3 ? -1 : 1; B(x + t, 2.1, z + s * (d / 2 + .06), 4.6, 4, .12, '#3a4450'); B(x + t, h - 1.4, z + s * (d / 2 + .06), 6, .9, .1, rnd() < .5 ? '#ffcf8a' : '#20262e', rnd() < .5 ? glo : det); } for (let i = 0; i < 3; i++) B(x + (i - 1) * w * .3, h + .9, z, 2, 1.8, 2, '#6a6e76'); }
    else if (type === 'pipe') { for (const y of [h * .55, h * .75, h * .95]) B(x, y, z, w + .2, 1.6, d + .2, '#a83a2a'); for (const s of [-1, 1]) B(x + s * w / 2, h + .3, z, .5, .5, .5, '#ff2a1a', glo); }
    else if (type === 'karkas') { for (let y = 3.6; y <= h; y += 3.6) B(x, y, z, w, .35, d, '#8b8d93'); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) B(x + a * (w / 2 - .5), h / 2, z + b * (d / 2 - .5), .7, h, .7, '#7a7c82'); const X = x - w / 2 - 6; B(X, 27, z, 1.3, 54, 1.3, '#c98a1e'); B(X + 12, 54.6, z, 46, 1.1, 1.1, '#c98a1e'); B(X - 9, 53, z, 4, 3, 2, '#6a6a6e'); B(X + 24, 40, z, .08, 28, .08, '#22242a'); B(X, 57.5, z, .5, .5, .5, '#ff2a1a', glo); solids.push({ x: X, z, r: 1 }); }
  };
  const block = (type, x, z, w, d, h, solid = true) => {
    const kind = type; if (type === 'panel') type = ['panel', 'panel2', 'panel3'][rnd() * 3 | 0]; const look = { house: 'brick', shop: 'glass', stall: 'shed', gar: 'shed', pipe: 'brick' }[type] || type;
    if (type === 'karkas') { dress(type, x, z, w, d, h); solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h }); return; }
    const g = new T.BoxGeometry(w, h, d).translate(x, h / 2, z), uv = g.attributes.uv, off = rnd() * 8 | 0;
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; if (f === 2 || f === 3) uv.setXY(i, .01, .99); else uv.setXY(i, uv.getX(i) * Math.max(1, Math.round((f < 2 ? d : w) / 3.2)) / 8 + off / 8, uv.getY(i) * Math.max(1, Math.round(h / 3)) / 8); }
    if (kind !== 'house') cap(x, h, z, w + .5, d + .5, h > 6 ? .5 : .28); bags[look].push(g); if (solid) dress(type, x, z, w, d, h); if (solid) solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h });
  };
  const C = CELL, parked = [], lotM = [], yardLamps = [];
  // Проезды внутри кварталов: пробую прямые от улицы до улицы и рисую дорогу там, где нет домов
  const yards = () => {
    const boxes = solids.filter(q => !q.r), free = (x, z, w, d) => !boxes.some(q => x + w / 2 > q.x0 && x - w / 2 < q.x1 && z + d / 2 > q.z0 && z - d / 2 < q.z1), W = 7;
    for (const [cx, cz] of cells) for (const turn of [false, true]) for (const off of [0, -53, 53]) {
      const lim = off ? 53 : HALF; let a = null; for (let t = -lim; t <= lim + 3; t += 2) { const x = cx + (turn ? t : off), z = cz + (turn ? off : t), ok = t <= lim && free(x, z, turn ? 2 : W + .8, turn ? W + .8 : 2); if (ok && a === null) a = t; if (!ok && a !== null) { const L = t - 2 - a, m = (a + t - 2) / 2; if (L > (off ? 40 : 16)) { const X = cx + (turn ? m : off), Z = cz + (turn ? off : m); strip(X, Z, L, turn, W, turn ? .131 : .129); lanes.push([X, Z, turn ? L : W, turn ? W : L]); if (!off) for (const e of [-.3, .3]) { const q = m + e * L, s = e > 0 ? 1 : -1; yardLamps.push(turn ? [cx + q, cz + s * 4.6, 0, -s] : [cx + s * 4.6, cz + q, -s, 0]); } } a = null; } }
    }
    // Парковки
    const sp = Object.values(PLACES), COL = ['#8a8f98', '#23262c', '#b9bdc4', '#7a1c1c', '#24466e', '#d8d4c8', '#3c5a44', '#c98a1e'];
    for (const k in MIX) { const [i, j] = k.split(',').map(Number); for (const [x, z, rows, n, turn] of LOTS[MIX[k]] || []) for (let r = 0; r < rows; r++) for (let q = 0; q <= n; q++) { const u = (q - n / 2) * 2.9, v = (r - (rows - 1) / 2) * 15, X = i * C + x + (turn ? v : u), Z = j * C + z + (turn ? u : v); lotM.push(turn ? flat(5, .12, X, Z - 1.45, .135) : flat(.12, 5, X - 1.45, Z, .135)); if (q === n || rnd() < .42 || !free(X, Z, 5.4, 5.4) || lanes.some(l => Math.abs(X - l[0]) < l[2] / 2 + 2.6 && Math.abs(Z - l[1]) < l[3] / 2 + 2.6) || sp.some(p => Math.hypot(p[1] - X, p[2] - Z) < 9)) continue; const kd = [0, 1, 0, 0, 1, 2][rnd() * 6 | 0], w = turn ? 4.4 : 1.8, d = turn ? 1.8 : 4.4; parked.push({ x: X, z: Z, psi: (turn ? Math.PI / 2 : 0) + (rnd() < .5 ? Math.PI : 0) + (rnd() - .5) * .08, k: kd, c: COL[rnd() * 8 | 0] }); solids.push({ x0: X - w / 2, x1: X + w / 2, z0: Z - d / 2, z1: Z + d / 2, h: 1.4 }); } }
    // Заправки
    for (const k in MIX) if (MIX[k] === 'azs') { const [i, j] = k.split(',').map(Number), x = i * C + 20, z = j * C + 20; B(x, 5.4, z, 24, .9, 14, '#d8dade'); B(x, 5.4, z, 24.1, .3, 14.1, '#38e07a', glo); B(x, 4.9, z, 20, .08, 10, '#fff4dc', glo); cap(x, 5.85, z, 24, 14, .35); for (const a of [-8, 8]) for (const b of [-4, 4]) { B(x + a, 2.5, z + b, .4, 5, .4, '#c9cbd0'); solids.push({ x: x + a, z: z + b, r: .3 }); } for (const a of [-8, 0, 8]) { B(x + a, 1, z, .8, 1.8, 1.5, '#c83a2a'); B(x + a, 1.5, z, .84, .4, 1.1, '#cfe6ff', glo); solids.push({ x: x + a, z, r: .6 }); } }
  };
  // спальник (запад), центр (север-восток), промзона (юг)
  for (const [cx, cz] of [[-C, -C], [-C, 0]]) { block('panel', cx - 28, cz, 13, 92, 27); block('panel', cx + 30, cz - 24, 13, 58, 27); block('panel', cx + 4, cz + 46, 62, 13, 15); block('brick', cx, cz - 18, 9, 7, 3.2); }
  block('brick', 0, -C - 34, 86, 14, 18); block('brick', -40, -C + 10, 14, 50, 15); block('glass', 34, -C + 22, 34, 30, 7.5); // чайхана
  block('glass', C - 26, -C - 20, 30, 30, 66); block('glass', C + 26, -C + 22, 26, 38, 48); block('glass', C + 24, -C - 34, 34, 18, 24); block('glass', C - 24, -C + 34, 34, 20, 12);
  block('glass', C + 30, 0, 18, 88, 21); block('brick', C - 22, -30, 26, 30, 12); block('brick', C - 26, 32, 24, 34, 15);
  for (const z of [C - 38, C - 8, C + 22]) block('shed', -C, z, 96, 8, 3); block('shed', -C, C + 48, 80, 16, 8);
  block('panel', 0, C + 34, 92, 13, 27); block('shed', 26, C - 42, 11, 5, 3.4); block('shed', -30, C - 38, 28, 12, 4.5);
  block('shed', C + 6, C + 26, 84, 46, 11); block('shed', C - 18, C - 34, 46, 28, 8);
  // Остальные районы собираются из набора в city.js
  for (const k in MIX) { const [i, j] = k.split(',').map(Number); for (const [t, x, z, w, d, h] of KIT[MIX[k]]) block(t, i * C + x, j * C + z, w, d, h); }
  yards();
  // Стена города вокруг: дальше не уехать
  for (let k = -11; k <= 11; k++) for (const s of [-1, 1]) { const t = ['panel', 'brick', 'glass'][rnd() * 3 | 0]; block(t, k * 46 + rnd() * 6, s * (EDGE + 19 + rnd() * 5), 34 + rnd() * 9, 14, 15 + (rnd() * 11 | 0) * 3, false); block(t, s * (EDGE + 19 + rnd() * 5), k * 46 + rnd() * 6, 14, 34 + rnd() * 9, 15 + (rnd() * 11 | 0) * 3, false); }
  for (const s of [-1, 1]) { solids.push({ x0: -700, x1: 700, z0: s > 0 ? EDGE : -EDGE - 60, z1: s > 0 ? EDGE + 60 : -EDGE, h: 1 }, { z0: -700, z1: 700, x0: s > 0 ? EDGE : -EDGE - 60, x1: s > 0 ? EDGE + 60 : -EDGE, h: 1 }); }
  const rail = []; for (const s of [-1, 1]) { cap(0, .85, s * EDGE, EDGE * 2, .2, .09); cap(s * EDGE, .85, 0, .2, EDGE * 2, .09); rail.push(new T.BoxGeometry(EDGE * 2, .34, .1).translate(0, .68, s * EDGE), new T.BoxGeometry(.1, .34, EDGE * 2).translate(s * EDGE, .68, 0)); for (let k = -EDGE; k < EDGE; k += 6) rail.push(new T.BoxGeometry(.1, .8, .1).translate(k, .4, s * EDGE), new T.BoxGeometry(.1, .8, .1).translate(s * EDGE, .4, k)); }
  both(new T.Mesh(mergeGeometries(rail), new T.MeshLambertMaterial({ color: '#8d9298'})));
  for (const k in bags) if (bags[k].length) seen(both(new T.Mesh(mergeGeometries(bags[k]), F[k])));

  city(new T.Mesh(mergeGeometries(det), new T.MeshLambertMaterial({ vertexColors: true })), 240); seen(both(new T.Mesh(mergeGeometries(glo), new T.MeshBasicMaterial({ vertexColors: true }))));
  city(new T.Mesh(mergeGeometries(logg), loggM), 280); both(new T.Mesh(mergeGeometries(shops), shopM)); seen(both(new T.Mesh(mergeGeometries(names), nameM)));

  // Гаражные ворота
  const gates = []; for (const z of [C - 38, C - 8, C + 22]) for (let i = 0; i < 24; i++) for (const s of [-1, 1]) gates.push(new T.BoxGeometry(3, 2.4, .08).translate(-C - 46 + i * 4, 1.3, z + s * 4.02));
  const gm = new T.InstancedMesh(new T.BoxGeometry(3, 2.4, .08), new T.MeshLambertMaterial({}), gates.length), mt = new T.Matrix4(); const gc = ['#5a2a22', '#2c4a3a', '#33425c', '#5a5348', '#3a3a3e'];
  gates.forEach((g, i) => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new T.Vector3()); gm.setMatrixAt(i, mt.makeTranslation(c.x, c.y, c.z)); gm.setColorAt(i, new T.Color(gc[rnd() * 5 | 0])); }); gm.computeBoundingSphere(); scene.add(gm);

  // Вывески
  const sign = (text, color, x, y, z, w, ry = 0) => {
    const h = w * .22, t = canvas(1024, 224, (g) => { g.fillStyle = '#08070a'; g.fillRect(0, 0, 1024, 224); g.strokeStyle = color; g.lineWidth = 8; g.shadowColor = color; g.shadowBlur = 30; g.strokeRect(22, 22, 980, 180); g.font = `900 ${Math.min(150, 1250 / text.length)}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, 512, 118); g.shadowBlur = 8; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(text, 512, 118); });
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t })); m.position.set(x, y, z); m.rotation.y = ry; m.userData.far = 260; seen(both(m));
    const p = new T.Mesh(new T.PlaneGeometry(w * 1.7, w * 1.1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: pool, color, transparent: true, opacity: .4, blending: T.AdditiveBlending, depthWrite: false })); p.userData.far = 120; p.position.set(x + Math.sin(ry) * w * .35, .16, z + Math.cos(ry) * w * .35); scene.add(p);
  };
  const pool = canvas(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.35, 'rgba(255,255,255,.36)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  sign('ШАУРМА 24', '#ff5a1c', 26, 4.2, C - 44.6, 9, Math.PI); sign('ЧАЙХАНА', '#19d6a0', 34, 6.2, -C + 37.1, 20); sign('ТЮНИНГ', '#ff2a6a', -C + 40.1, 6.5, C + 48, 10, Math.PI / 2); sign('ЛОМБАРД', '#ffd21c', C - 35.1, 8.5, -30, 13, -Math.PI / 2);
  sign('АВТОМОЙКА', '#2aa8ff', -30, 3.3, C - 44.1, 13, Math.PI); sign('ОБМЕН 24/7', '#7dff3a', C - 24, 9.5, -C + 44.1, 16); sign('СКЛАД №8', '#e8e8e8', C - 18, 6.6, C - 48.1, 12, Math.PI); sign('РЫНОК', '#ffb02a', -C * 2 + 32, 4.4, 21.3, 13, Math.PI); sign('ВОКЗАЛ', '#5ab4ff', 0, 10, C * 2 + 20.8, 18, Math.PI); sign('СТАДИОН', '#8aff6a', C * 2, 5, -49.3, 18); sign('ЗАВОД', '#ff7a4a', -C * 2 + 26, 7, C + 20.8, 14, Math.PI);
  sign('ЦВЕТЫ', '#ff62c0', C - 38.1, 5, 32, 9, -Math.PI / 2);

  for (const [k, t, c, x, y, z, w, ry] of SIGNS) { const [i, j] = k.split(',').map(Number); sign(t, c, i * C + x, y, j * C + z, w, ry); }

  // Фонари
  const lamps = []; for (const c of LINES) for (let q = -13; q <= 13; q++) { const k = q * 37 + 6, s = q % 2 ? 1 : -1; if (!LINES.some(q => Math.abs(k - q) < 9.5)) { lamps.push([c + s * 9, k, -s, 0], [k, c + s * 9, 0, -s]); } }
  for (const [x, z, dx, dz] of [[-62, -62, 1, 1], [62, -62, -1, 1], [-62, 62, 1, -1], [62, 62, -1, -1], [-20, 62, 0, -1.4], [20, 62, 0, -1.4], [-20, -62, 0, 1.4], [20, -62, 0, 1.4]]) lamps.push([x, z, dx * .7, dz * .7]);
  for (const l of yardLamps) lamps.push(l);
  const poles = [], heads = [], pools = [], glow = [];
  for (const [x, z, dx, dz] of lamps) {
    const a = Math.atan2(dx, dz); poles.push(new T.CylinderGeometry(.06, .10, 7.6, 7).translate(x, 3.8, z), new T.BoxGeometry(.07, .07, 2).rotateY(a).translate(x + dx, 7.55, z + dz));
    heads.push(new T.BoxGeometry(.28, .08, .7).rotateY(a).translate(x + dx * 2, 7.5, z + dz * 2)); pools.push(flat(23, 23, x + dx * 3, z + dz * 3, .14)); glow.push(x + dx * 2, 7.45, z + dz * 2); solids.push({ x, z, r: .13 });
  }
  const LC = '#ffb163';
  seen(both(new T.Mesh(mergeGeometries(poles), new T.MeshLambertMaterial({ color: '#41444a'})))); seen(both(new T.Mesh(mergeGeometries(heads), new T.MeshBasicMaterial({ color: '#ffe0b0' }))));
  const pm = new T.Mesh(mergeGeometries(pools), new T.MeshBasicMaterial({ map: pool, color: LC, transparent: true, opacity: .30, blending: T.AdditiveBlending, depthWrite: false })); pm.renderOrder = 3; seen(city(pm, 200));
  const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(glow, 3));
  { const m = both(new T.Points(gg, new T.PointsMaterial({ map: pool, color: LC, size: 5.5, transparent: true, opacity: .8, blending: T.AdditiveBlending, depthWrite: false }))); m.updateMatrixWorld(); const k = twin(m); k.frustumCulled = false; k.material.size = 3; }
  // Два настоящих источника переезжают к ближайшим фонарям
  const near = (LITE ? [0] : [0, 1]).map(() => { const l = new T.PointLight(LC, 0, 26, 1.5); scene.add(l); return { l, i: -1, k: 0 }; });
  const lampPos = lamps.map(([x, z, dx, dz]) => [x + dx * 2, z + dz * 2]);

  // Контейнеры и отбойники на площадке
  const cont = [], cc = ['#7a2418', '#1f4a66', '#3c5a2c', '#8a6a1c'];
  for (const [x, z, a, y] of [[-55, -30, 1, 0], [-55, -30, 1, 1], [-55, -17, 1, 0], [55, 24, 1, 0], [55, 24, 1, 1], [55, 37, 1, 0], [2, -40, 0, 0]]) { cont.push([x, z, a, y]); if (!y) solids.push({ x0: x - (a ? 1.25 : 6), x1: x + (a ? 1.25 : 6), z0: z - (a ? 6 : 1.25), z1: z + (a ? 6 : 1.25), h: 2.6 }); }
  const rib = canvas(256, 64, (g) => { for (let i = 0; i < 32; i++) { g.fillStyle = i % 2 ? '#fff' : '#8a8a8a'; g.fillRect(i * 8, 0, 8, 64); } });
  cont.forEach(([x, z, a, y], i) => { const m = new T.Mesh(new T.BoxGeometry(a ? 2.5 : 12, 2.6, a ? 12 : 2.5), new T.MeshLambertMaterial({ map: rib, color: cc[i % 4]})); m.position.set(x, 1.3 + y * 2.62, z); both(m); if (y || !cont.some(q => q[0] === x && q[1] === z && q[3])) cap(x, 2.6 + y * 2.62, z, a ? 2.6 : 12.1, a ? 12.1 : 2.6, .2); });

  // Голые деревья во дворах
  const wood = []; const branch = (x, y, z, dx, dy, dz, len, r, n) => { const g = new T.CylinderGeometry(r * .6, r, len, 5).translate(0, len / 2, 0); const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx, dy, dz).normalize()); g.applyQuaternion(q).translate(x, y, z); wood.push(g); if (!n) return; const v = new T.Vector3(0, len, 0).applyQuaternion(q); for (let i = 0; i < 3; i++) branch(x + v.x, y + v.y, z + v.z, dx + rnd() * 1.6 - .8, dy * .8 + .3, dz + rnd() * 1.6 - .8, len * .66, r * .55, n - 1); };
  for (const [cx, cz] of cells) if (cx < 100 && Math.abs(cx) < 200 && Math.abs(cz) < 200) for (let i = 0; i < 7; i++) { const s = rnd() < .5 ? -1 : 1, x = cx + (i - 3) * 17 + rnd() * 5, z = cz + s * 58; branch(x, .1, z, 0, 1, 0, 2.2 + rnd(), .13, 2); solids.push({ x, z, r: .15 }); }
  const fir = [], firS = [], hitR = (x, z, r) => solids.some(q => q.r ? Math.hypot(q.x - x, q.z - z) < r + q.r : x > q.x0 - r && x < q.x1 + r && z > q.z0 - r && z < q.z1 + r), onLane = (x, z, r) => lanes.some(l => Math.abs(x - l[0]) < l[2] / 2 + r && Math.abs(z - l[1]) < l[3] / 2 + r);
  const tree = (x, z, H) => { for (let k = 0; k < 4; k++) { const w = H * .27 * (1 - k * .21), y = H * (.12 + k * .21); fir.push(new T.ConeGeometry(w, H * .36, 8, 1, true).translate(x, y + H * .18, z)); firS.push(new T.ConeGeometry(w * .80, H * .27, 8, 1, true).translate(x + .05, y + H * .235, z)); } solids.push({ x, z, r: .3 }); };
  for (const [cx, cz] of cells) for (let i = 0; i < 6; i++) { const a = rnd() < .5, u = (rnd() < .5 ? -1 : 1) * (16 + rnd() * 42), v = (rnd() < .5 ? -1 : 1) * 60.5, x = cx + (a ? u : v), z = cz + (a ? v : u); if (!hitR(x, z, 1.5) && !onLane(x, z, 1)) tree(x, z, 4 + rnd() * 3.5); }
  for (const k in MIX) if (MIX[k] === 'park') { const [i, j] = k.split(',').map(Number); for (let q = 0; q < 46; q++) { const x = i * C + (rnd() - .5) * 116, z = j * C + (rnd() - .5) * 116; if (!hitR(x, z, 3) && !onLane(x, z, 1.4)) tree(x, z, 5 + rnd() * 5); } }
  seen(city(new T.Mesh(mergeGeometries(fir), new T.MeshLambertMaterial({ color: '#1e3a30' })), 260)); for (const g of firS) caps.push(g);
  city(new T.Mesh(mergeGeometries(caps.map(g => g.index ? g : g)), white), 280);
  city(new T.Mesh(mergeGeometries(wood), new T.MeshLambertMaterial({ color: '#2a2420'})), 140);

  // Дороги города и дворов одной сеткой
  { const m = new T.Mesh(mergeGeometries(ruts), new T.MeshLambertMaterial({ map: rutT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })); m.renderOrder = 1; seen(city(m, 300)); const k = new T.Mesh(mergeGeometries(lotM), markM); k.renderOrder = 2; city(k, 130); }
  // Кучи снега по дворам
  const heaps = [], spotsXZ = Object.values(PLACES); for (const [cx, cz] of cells) for (let i = 0, n = 0; i < 24 && n < 4; i++) { const r = 1.8 + rnd() * 1.6, x = cx + (rnd() - .5) * 104, z = cz + (rnd() - .5) * 104; if (hitR(x, z, r + 1) || onLane(x, z, r + .4) || spotsXZ.some(p => Math.hypot(p[1] - x, p[2] - z) < 12) || heaps.some(h => Math.hypot(h[0] - x, h[1] - z) < 12)) continue; heaps.push([x, z, r]); n++; }
  buildSnow(scene, heaps, rnd);
  // Припаркованные машины: рисуются только ближайшие
  const PK = LITE ? [7, 6, 3] : [12, 10, 5], pf = KINDS.map((k, i) => fleet(scene, k, PK[i])), byKind = KINDS.map((_, i) => parked.filter(p => p.k === i)), po = new T.Object3D(); let pT = 0;
  const showParked = car => byKind.forEach((l, i) => { for (const p of l) p.d = (p.x - car.x) ** 2 + (p.z - car.z) ** 2; l.sort((a, b) => a.d - b.d); for (let q = 0; q < PK[i]; q++) { const p = l[q]; if (p) { po.position.set(p.x, .12, p.z); po.rotation.set(0, -p.psi, 0); po.updateMatrix(); pf[i].set(q, po.matrix); pf[i].color(q, p.c); } } pf[i].flush(); });
  solids.lanes = lanes; index(solids);

  // Конусы: сбиваются
  const N = 34, coneG = mergeGeometries([new T.ConeGeometry(.15, .62, 12).translate(0, .33, 0).toNonIndexed(), new T.BoxGeometry(.4, .04, .4).translate(0, .02, 0).toNonIndexed()]);
  const coneM = new T.InstancedMesh(coneG, new T.MeshLambertMaterial({ color: '#ff4a10', emissive: '#ff3a08', emissiveIntensity: .16 }), N); scene.add(coneM); coneM.frustumCulled = false;
  const home = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; home.push([-22 + Math.cos(a) * 1.5, Math.sin(a) * 1.5], [24 + Math.cos(a) * 1.5, Math.sin(a) * 1.5]); } for (let i = 0; i < 9; i++) home.push([-40 + i * 10, 30 + (i % 2) * 3], [-40 + i * 10, -29 - (i % 2) * 2]);
  const cones = home.map(([x, z]) => ({ hx: x, hz: z, x, z, y: 0, vx: 0, vy: 0, vz: 0, tilt: 0, spin: 0, a: rnd() * 6, on: false, t: 0 }));
  const o = new T.Object3D(); const put = (c, i) => { o.position.set(c.x, c.y + Math.sin(Math.min(1.57, c.tilt)) * .14, c.z); o.rotation.set(0, c.a, 0); o.rotateX(c.tilt); o.updateMatrix(); coneM.setMatrixAt(i, o.matrix); }; cones.forEach(put);

  return {
    solids, lampPos,
    // Погода: небо, туман и свет. Числа и цвета приходят из live.js
    mood(v) { const g = skyT.image.getContext('2d'), r = g.createLinearGradient(0, 0, 0, 256); [0, .5, .82, 1].forEach((k, i) => r.addColorStop(k, '#' + v.sky[i].getHexString())); g.fillStyle = r; g.fillRect(0, 0, 4, 256); skyT.needsUpdate = true; scene.fog.color.copy(v.fog); scene.background.copy(v.fog); scene.fog.density = v.d; rear.fog.color.copy(v.fog); rear.background.copy(v.fog); rear.fog.density = Math.max(.010, v.d); hemi.color.copy(v.up); hemi.groundColor.copy(v.dn); hemi.intensity = v.h; moon.color.copy(v.sun); moon.intensity = v.s; },
    snow(cam) { for (const k of skies) { k.position.x = cam.position.x; k.position.z = cam.position.z; } },
    resetCones() { cones.forEach((c, i) => { Object.assign(c, { x: c.hx, z: c.hz, y: 0, vx: 0, vy: 0, vz: 0, tilt: 0, on: false }); put(c, i); }); coneM.instanceMatrix.needsUpdate = true; },
    update(car, dt) {
      if ((pT -= dt) < 0) { pT = .5; showParked(car); }
      // ближайшие фонари, со сменой через затухание
      const best = [[1e9, -1], [1e9, -1]]; lampPos.forEach(([x, z], i) => { const d = (x - car.x) ** 2 + (z - car.z) ** 2; if (d < best[0][0]) { best[1] = best[0]; best[0] = [d, i]; } else if (d < best[1][0]) best[1] = [d, i]; });
      const want = best.slice(0, near.length).map(b => b[1]);
      for (const n of near) { const keep = want.includes(n.i); n.k += ((keep ? 1 : 0) - n.k) * Math.min(1, dt * 9); if (!keep && n.k < .06) { const f = want.find(i => !near.some(m => m.i === i)); if (f !== undefined) { n.i = f; n.l.position.set(lampPos[f][0], 7.2, lampPos[f][1]); } } n.l.intensity = 85 * n.k; }
      const s = Math.sin(car.psi), c0 = Math.cos(car.psi); let dirty = false, hits = 0;
      cones.forEach((c, i) => {
        const dx = c.x - car.x, dz = c.z - car.z;
        if (Math.abs(dx) < 3.5 && Math.abs(dz) < 3.5 && c.y < .8) { const f = dx * s - dz * c0, r = dx * c0 + dz * s; if (Math.abs(f) < 2.45 && Math.abs(r) < 1.02 && car.speed > .8) { const vx = car.u * s + car.v * c0, vz = -car.u * c0 + car.v * s; c.vx = vx * 1.15 + (rnd() - .5) * 3; c.vz = vz * 1.15 + (rnd() - .5) * 3; c.vy = 1.2 + car.speed * .16 * rnd(); c.spin = 4 + rnd() * 9; if (!c.on) hits++; c.on = true; c.t = 0; c.x += vx * dt * 1.5; c.z += vz * dt * 1.5; } }
        if (!c.on) return; dirty = true; c.t += dt; c.vy -= 9.8 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; c.tilt += c.spin * dt; c.a += c.spin * .4 * dt;
        if (c.y < 0) { c.y = 0; c.vy = Math.abs(c.vy) > 1 ? -c.vy * .35 : 0; const q = Math.exp(-dt * 4); c.vx *= q; c.vz *= q; c.spin *= Math.exp(-dt * 6); if (c.spin < 1) c.tilt += (1.57 - c.tilt % 6.283) * Math.min(1, dt * 8); }
        if (c.t > 6) c.on = false; put(c, i);
      });
      if (dirty) coneM.instanceMatrix.needsUpdate = true; return hits;
    },
  };
}
// Окружение для бликов на лаке: ночная улица из светящихся плашек
export function nightEnv(renderer) {
  const s = new T.Scene(); s.background = new T.Color('#0a0c16'); const b = (c, k, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  b('#8094d0', .5, 0, 12, 0, 16, 16); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + .3; b('#ffb060', 5, Math.cos(a) * 9, 4.5, Math.sin(a) * 9, 1.4, .5); b(['#ff5a30', '#2ad0a0', '#4090ff', '#ffc070'][i % 4], .9, Math.cos(a + .4) * 11, 1.2, Math.sin(a + .4) * 11, 3.4, 1); }
  b('#17171c', 1, 0, -4, 0, 30, 30); const p = new T.PMREMGenerator(renderer), t = p.fromScene(s, .02).texture; p.dispose(); return t;
}
