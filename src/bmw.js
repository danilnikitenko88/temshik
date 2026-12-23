// BMW 750iL E38. Модель кузова и салона: «BMW 750iL E38 1998», автор Merc_TV
// (sketchfab.com/szymonpasterczyk), лицензия CC Attribution 4.0. Облегчена, разобрана на узлы, пропорции поправлены.
// Диски, приборы и экран нарисованы для игры; приборы сверены с роликами живых машин.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lerp, box } from './car.js';
import { loadCar, canvasTex } from './merc.js';
export const PAINTS38 = [['Чёрный сапфир', '#07080b'], ['Арктик-серебро', '#9aa1a8'], ['Синий Монреаль', '#0b1f45'], ['Бордо', '#3d0710'], ['Белый', '#d2d4d4'], ['Зелёный Оксфорд', '#0b2a1f']];
const RED = '#ff4a22';

const E38 = {
  id: 'e38', paints: PAINTS38, file: () => import('../assets/e38-model.js'), eye: [-.423, 1.125, .085], shade: .145,
  dim: { nose: -2.40, tail: 2.69, hw: .89, axle: 1.53, steam: 2.0, trim: 1 }, axle: { track: .775, y: .339, front: -1.503, rear: 1.566 },
  parts: [['bf', [0, .42, -2.2], [0, .40, -2.2], -2.2], ['br', [0, .44, 2.4], [0, .44, 2.4], 2.4], ['hood', [0, .975, -.90], [0, .85, -1.6], -1.6], ['trunk', [0, 1.04, 1.93], [0, .88, 2.3], 2.3]],
  steel: () => [box(1.34, .11, .07, .02).translate(0, .47, -2.12), box(1.34, .11, .07, .02).translate(0, .48, 2.44)],
  fill: () => [box(1.12, .30, .05).translate(0, .55, -2.0), box(1.04, .38, .05).translate(0, .52, 2.34), box(1.2, .10, 1.0).translate(0, .60, -1.5)],
  glowIn: ['#b8492a', '#b87a48'],
  soft: { liner: a => a.every(v => v.y > .9 && v.z < .35) },
  plate: { text: 'ТЕМА 750', back: [0, .775, 2.632], front: [0, .425, -2.432], on: 'trunk' }, glow: { hy: .645, hz: 2.30, ty: .81, tz: 2.64 }, steer: { at: [-.423, .883, -.435], tilt: -.320, parts: ['s_plastic', 's_but', 's_logo'] },
  mats(M, { std, glow, leatherT }) {
    const [logoT] = canvasTex(128, 128, g => { g.fillStyle = '#c9ccd0'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#0a0b0d'; g.beginPath(); g.arc(64, 64, 59, 0, 7); g.fill(); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#e8eaec' : '#1f62c4'; g.beginPath(); g.moveTo(64, 64); g.arc(64, 64, 36, i * Math.PI / 2, (i + 1) * Math.PI / 2); g.fill(); } g.strokeStyle = '#c9ccd0'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 36, 0, 7); g.stroke(); g.fillStyle = '#e8eaec'; g.font = 'bold 21px Arial'; g.textAlign = 'center'; for (const [t, a] of [['B', -.75], ['M', 0], ['W', .75]]) { g.save(); g.translate(64, 64); g.rotate(a); g.fillText(t, 0, -40); g.restore(); } });
    Object.assign(M, {
      seat: std('#8a7355', .62, 0, { emissive: '#5a4730', emissiveIntensity: .55 }), door: std('#6f5d46', .7, 0, { emissive: '#4a3b29', emissiveIntensity: .5 }), liner: std('#75706a', .95, 0, { emissive: '#3a3733', emissiveIntensity: .5 }),
      plastic: std('#4a4a4e', .74, 0, glow(leatherT, '#8d8f9e', .75)), but: std('#26272a', .5, 0, { emissive: '#241510', emissiveIntensity: .7 }), logo: new T.MeshStandardMaterial({ map: logoT, roughness: .25, emissive: '#ffffff', emissiveMap: logoT, emissiveIntensity: .12 }),
    });
    M.chrome.emissive.set('#3a3f46'); M.chrome.emissiveIntensity = .55; M.rim.emissive.set('#22262b'); M.rim.emissiveIntensity = .6;
    M.steel = std('#5a5d62', .42, .75); M.rev.color.set('#77777c');
    M.head.emissive.set('#ffe3b0'); M.head.emissiveIntensity = 3.6;   // «ангельские глазки» тёплые
  },
  // Приборы: чёрные шкалы, красная ночная подсветка, внизу строка бортовика
  cluster: {
    at: [-.422, .943, -.640], tilt: -.12, w: .368, px: [1024, 486], speed: [345, 205, 0, .060, 260, [.72, 2.28]], rpm: [679, 205, 0, .060, [.86, 2.14]], disp: [512, 384], lamp: [512, 300], esp: 'DSC', hand: '#ff3a18', ink: '#ff8a30', draw(g, w, h) {
      g.fillStyle = '#060607'; g.beginPath(); g.moveTo(40, h); g.lineTo(0, 300); g.quadraticCurveTo(20, 60, 300, 14); g.lineTo(724, 14); g.quadraticCurveTo(1004, 60, 1024, 300); g.lineTo(984, h); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle';
      const dial = (cx, cy, r, vals, a0, a1, fs, sub) => {
        g.fillStyle = '#0c0b0c'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.strokeStyle = '#33201c'; g.lineWidth = 4; g.stroke(); const n = vals.length - 1;
        for (let i = 0; i <= n * sub; i++) { const a = Math.PI * lerp(a0, a1, i / (n * sub)), big = i % sub === 0, l = big ? r * .15 : r * .08, c = Math.cos(a), s = Math.sin(a); g.strokeStyle = RED; g.lineWidth = big ? 6 : 3; g.beginPath(); g.moveTo(cx + c * (r - 5), cy + s * (r - 5)); g.lineTo(cx + c * (r - 5 - l), cy + s * (r - 5 - l)); g.stroke(); if (big && vals[i / sub] !== '') { g.fillStyle = RED; g.font = `bold ${fs}px Arial`; g.fillText(vals[i / sub], cx + c * (r * .84 - fs * .72), cy + s * (r * .84 - fs * .72)); } }
      };
      dial(345, 205, 166, ['', 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, ''], .72, 2.28, 24, 2); dial(679, 205, 166, [0, 1, 2, 3, 4, 5, 6, 7], .86, 2.14, 32, 2); dial(98, 262, 82, [0, '', '½', '', 1], 1.1, 1.95, 18, 1); dial(926, 262, 82, ['', '', '', '', ''], 1.05, 1.9, 18, 1);
      g.strokeStyle = '#ff2410'; g.lineWidth = 13; g.beginPath(); g.arc(679, 205, 152, Math.PI * (.86 + 1.28 * 6 / 7), Math.PI * 2.14); g.stroke(); g.fillStyle = RED; g.font = '17px Arial'; g.fillText('km/h', 345, 290); g.fillText('1/min ×1000', 679, 140);
      g.strokeStyle = RED; g.lineWidth = 6; g.lineCap = 'round'; for (const [x, a] of [[98, 1.72], [926, 1.48]]) { g.beginPath(); g.moveTo(x, 262); g.lineTo(x + Math.cos(a * Math.PI) * 58, 262 + Math.sin(a * Math.PI) * 58); g.stroke(); }
      g.fillStyle = '#1a0d08'; g.fillRect(270, 396, 484, 62); g.fillStyle = '#ff8a30'; g.font = 'bold 27px monospace'; g.fillText('279233', 350, 427); g.fillText('750iL', 680, 427);
    },
  },
  radio: {
    px: [512, 400], size: [.123, .098], at: [.0686, .7775, -.5603], tilt: -.36, yaw: -.13, draw(g, text) {
      g.fillStyle = '#060a1c'; g.fillRect(0, 0, 512, 400); g.textBaseline = 'middle'; g.fillStyle = '#ff9a3c'; g.fillRect(0, 0, 512, 60); g.fillStyle = '#0a0703'; g.font = 'bold 34px Arial'; g.fillText('BORD MONITOR', 24, 32); g.fillStyle = '#f2ead8'; g.font = 'bold 50px Arial'; g.fillText(text.slice(0, 15), 24, 140);
      g.font = '32px Arial'; g.fillStyle = '#ffb266'; for (const [i, t] of ['FM 105.7   ST', 'Bass  +4', 'Fader  0'].entries()) g.fillText(t, 24, 220 + i * 56);
    },
  },
  mirrors(mirror, N) { mirror(N.mir_c.geometry, .22, .78, 0, 0, 0, 0, 0); mirror(N.mir_l.geometry, 0, .36, 0, 0, 0, 0, 0); mirror(N.mir_r.geometry, .64, 1, 0, 0, 0, 0, 0); },
  // Литые диски с пятью парами параллельных спиц, 18 дюймов
  wheel() {
    const V = a => a.map(p => new T.Vector2(...p)), turn = g => g.rotateZ(Math.PI / 2), spokes = [];
    for (let i = 0; i < 5; i++) for (const o of [-1, 1]) spokes.push(new T.BoxGeometry(.200, .034, .025).translate(.128, .072, o * .0205).rotateY(i * Math.PI * .4));
    const cyl = (r, h, y, n = 28) => new T.CylinderGeometry(r, r, h, n).translate(0, y, 0);
    return {
      w_tyre: turn(new T.LatheGeometry(V([[.232, -.100], [.305, -.112], [.330, -.099], [.339, -.080], [.339, .080], [.330, .099], [.305, .112], [.262, .110], [.236, .100]]), 44)),
      w_rim: turn(mergeGeometries([new T.LatheGeometry(V([[.244, .101], [.240, .108], [.230, .105], [.222, .084], [.215, .02], [.215, -.095]]), 44), ...spokes, cyl(.060, .036, .070), cyl(.034, .012, .092, 20)])),
      w_disc: turn(mergeGeometries([cyl(.168, .022, .020, 36), cyl(.075, .04, .035)])), w_caliper: turn(new T.BoxGeometry(.075, .07, .15).translate(.150, .025, 0)),
    };
  },
};
export const loadE38 = () => loadCar(E38);
