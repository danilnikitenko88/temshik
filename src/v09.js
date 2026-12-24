// ВАЗ-2109. Модель кузова и салона: «VAZ 2109», автор Ford mondeo (sketchfab.com/tnikita),
// лицензия CC Attribution 4.0. Разобрана на узлы и облегчена. Ржавчина, приборы, ткань, фонари и потолок сделаны для игры.
import * as T from 'three';
import { lerp, box } from './car.js';
import { loadCar, canvasTex } from './merc.js';
export const PAINTS09 = [['Мокрый асфальт', '#3c4148'], ['Вишнёвая', '#4a0a12'], ['Белая', '#c9c9c2'], ['Баклажан', '#24102e'], ['Сафари', '#a08a5e'], ['Синяя', '#12306a']];
const INK = '#d9efe0';

const V09 = {
  id: 'v09', paints: PAINTS09, file: () => import('../assets/v09-model.js'), eye: [-.335, 1.108, .125], look: -.135,
  // Где гниёт: пороги, арки, низ дверей и край пятой двери
  rust: '.30 * smoothstep(.46, .30, vSp.y) + .24 * smoothstep(.15, .0, abs(length(vec2(vSp.y - .312, abs(vSp.z - .03) - 1.25)) - .37)) * step(.6, abs(vSp.x)) + .17 * smoothstep(.10, .0, abs(vSp.y - .86)) * step(1.6, vSp.z) + .10',
  own: { gb: 'trunk' },
  dim: { nose: -2.0, tail: 2.0, hw: .80, axle: 1.25, steam: 1.6, trim: 1 }, axle: { track: .70, y: .312, front: -1.22, rear: 1.28 },
  parts: [['bf', [0, .45, -1.75], [0, .43, -1.85], -1.85], ['br', [0, .50, 1.75], [0, .52, 1.85], 1.85], ['hood', [0, .92, -.92], [0, .82, -1.4], -1.4], ['trunk', [0, 1.375, 1.22], [0, 1.1, 1.6], 1.6]],
  steel: () => [box(1.24, .10, .06, .02).translate(0, .46, -1.80), box(1.24, .10, .06, .02).translate(0, .52, 1.80)],
  fill: () => [box(1.10, .30, .05).translate(0, .56, -1.72), box(1.20, .28, .05).translate(0, .56, 1.70), box(1.10, .10, .80).translate(0, .56, -1.30)],
  glowIn: ['#6f8f78', '#456b52'],
  plate: { text: 'ТЕМА 09', back: [0, .735, 1.985], front: [0, .455, -2.012], on: 'br' }, glow: { hy: .65, hz: 1.90, ty: .73, tz: 1.97 }, seen: { seat: 1 }, steer: { at: [-.335, .813, -.362], tilt: -.275, parts: ['s_plastic'] },
  mats(M, { std, glow, leatherT }) {
    // Велюр в полоску: серый, протёртый
    const [cloth] = canvasTex(128, 128, g => { g.fillStyle = '#6a6c72'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 128; i += 16) { g.fillStyle = i % 32 ? '#585a62' : '#74767c'; g.fillRect(i, 0, 7, 128); } for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},.10)`; g.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5); } }); cloth.wrapS = cloth.wrapT = T.RepeatWrapping;
    // Фонарь: снаружи поворотник, в середине габарит и стоп, внутри задний ход. Светится только красное
    const lampT = on => canvasTex(128, 64, g => { g.fillStyle = on ? '#ff2a18' : '#8a0a0c'; g.fillRect(0, 0, 128, 64); g.fillStyle = on ? '#000' : '#a0500c'; g.fillRect(0, 0, 40, 64); g.fillStyle = on ? '#000' : '#a9a9a4'; g.fillRect(88, 0, 40, 30); g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 64; i += 8) g.fillRect(0, i, 128, 2); for (const x of [40, 88]) g.fillRect(x - 1, 0, 3, 64); })[0];
    M.tail.map = lampT(false); M.tail.emissiveMap = lampT(true); M.tail.color.set('#ffffff'); M.tail.emissive.set('#ffffff');
    Object.assign(M, {
      primer: std('#6f7073', .85, 0), steel: std('#4b3a30', .8, .4), seat: std('#ffffff', .95, 0, glow(cloth, '#8d8f99', .55)), door: std('#3d3e42', .85, 0, { emissive: '#2c2d32', emissiveIntensity: .9 }), liner: std('#8d887c', .97, 0, { emissive: '#3b382f', emissiveIntensity: .5 }),
      plastic: std('#46474b', .82, 0, glow(leatherT, '#9698a2', .95)), but: std('#1d1e20', .55, 0, { emissive: '#16201a', emissiveIntensity: .8 }),
    });
    M.rim.color.set('#85878a'); M.rim.roughness = .55; M.rim.metalness = .5; M.black.color.set('#141517'); M.black.roughness = .7; M.head.emissive.set('#ffd99a'); M.head.emissiveIntensity = 2.6; M.leather.roughness = .5; M.lens.opacity = .22;
  },
  // Приборы высокой панели: белые шкалы, зелёная подсветка, красные стрелки
  cluster: {
    at: [-.334, .879, -.634], tilt: -.09, w: .332, px: [1024, 358], speed: [330, 190, 0, .040, 180, [.80, 2.20]], rpm: [694, 190, 0, .040, [.80, 2.03]], disp: [512, 232], dw: .034, lamp: [512, 72], esp: 'ABS', hand: '#ff4a20', ink: '#8dffb0', draw(g, w, h) {
      g.fillStyle = '#08090a'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
      const dial = (cx, cy, r, vals, a0, a1, fs, sub, hot = 1) => {
        g.fillStyle = '#0e1011'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.strokeStyle = '#2c3330'; g.lineWidth = 4; g.stroke(); const n = vals.length - 1;
        for (let i = 0; i <= n * sub; i++) { const f = i / (n * sub), a = Math.PI * lerp(a0, a1, f), big = i % sub === 0, l = big ? r * .15 : r * .08, c = Math.cos(a), s = Math.sin(a), col = f >= hot ? '#ff3a20' : INK; g.strokeStyle = col; g.lineWidth = big ? 6 : 3; g.beginPath(); g.moveTo(cx + c * (r - 6), cy + s * (r - 6)); g.lineTo(cx + c * (r - 6 - l), cy + s * (r - 6 - l)); g.stroke(); if (big && vals[i / sub] !== '') { g.fillStyle = col; g.font = `bold ${fs}px Arial`; g.fillText(vals[i / sub], cx + c * (r * .82 - fs * .62), cy + s * (r * .82 - fs * .62)); } }
      };
      dial(330, 190, 158, [0, 20, 40, 60, 80, 100, 120, 140, 160, 180], .80, 2.20, 26, 2); dial(694, 190, 158, [0, 1, 2, 3, 4, 5, 6, 7], .80, 2.03, 32, 2, .84); dial(88, 200, 80, ['', '', ''], 1.15, 1.85, 18, 2, .9); dial(936, 200, 80, [0, '½', 1], 1.15, 1.85, 20, 2);
      g.fillStyle = INK; g.font = '19px Arial'; g.fillText('км/ч', 330, 268); g.fillText('×1000', 694, 268); g.fillText('°C', 88, 232); g.fillText('бензин', 936, 232); g.fillStyle = '#ffb020'; g.font = 'bold 20px Arial'; g.fillText('CHECK', 512, 318);
      g.strokeStyle = '#ff4a20'; g.lineWidth = 6; g.lineCap = 'round'; for (const [x, a] of [[88, 1.48], [936, 1.20]]) { g.beginPath(); g.moveTo(x, 200); g.lineTo(x + Math.cos(a * Math.PI) * 58, 200 + Math.sin(a * Math.PI) * 58); g.stroke(); }
    },
  },
  radio: { px: [512, 128], size: [.205, .051], at: [.020, .8775, -.620], tilt: -.05, draw(g, text) { g.fillStyle = '#06120b'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#7dffa6'; g.textBaseline = 'middle'; g.font = 'bold 56px monospace'; g.fillText(text.slice(0, 13), 22, 54); g.font = '24px monospace'; g.fillStyle = '#3f9a60'; g.fillText('КАССЕТА  СТЕРЕО', 24, 106); } },
  mirrors(mirror, N) { mirror(N.mir_c.geometry, .22, .78, 0, 0, 0, 0, 0); mirror(N.mir_l.geometry, 0, .36, 0, 0, 0, 0, 0); mirror(N.mir_r.geometry, .64, 1, 0, 0, 0, 0, 0); },
};
export const loadV09 = () => loadCar(V09);
