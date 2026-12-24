import * as T from 'three';
import { createCar, stepCar, shiftCar, collide, setup as wire, SPECS } from './physics.js';
import { loadE55 } from './merc.js';
import { loadV09 } from './v09.js';
import { loadE38 } from './bmw.js';
import { buildWorld, nightEnv } from './world.js';
import { ground, cast } from './grid.js';
import { bank, plow, createTracks } from './snow.js';
import { createAudio } from './audio.js';
import { createDamage } from './damage.js';
import { createLife } from './life.js';
import { createPhone } from './phone.js';
import { createClock, chunk, warm, LITE, TEST, rear as rearW, mirrorSync, single } from './perf.js';
import { createTilt } from './tilt.js';
import { createGlass } from './glass.js';
import { createWeather } from './weather.js';
const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = (x, y, k, dt) => x + (y - x) * (1 - Math.exp(-k * dt));
const SLOT = TEST ? 'temshik-test' : 'temshik', save = (() => { try { return JSON.parse(localStorage[SLOT] || '{}'); } catch { return {}; } })(), store = () => { try { localStorage[SLOT] = JSON.stringify(save); } catch { } };

const renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.45;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(55, 2, .05, 1300);
scene.environment = nightEnv(renderer); scene.environmentIntensity = .8;
const world = buildWorld(scene), audio = createAudio(), SPAWN = [0, 44, 0], clock = createClock(); camera.layers.enable(1); const cull = chunk(scene);
// Гараж: вторая машина грузится, только когда её выбрали. У каждой свои вмятины и свой цвет
const CARS = [{ id: 'e55', n: 'E55 AMG', price: 900000, load: loadE55, txt: 'V8 с компрессором, 476 сил. Злой, резкий, срывается сразу.' }, { id: 'e38', n: 'BMW 750iL', price: 450000, load: loadE38, txt: 'V12, 326 сил, длинная база. Плывёт вальяжно, в занос уходит лениво и широко.' }, { id: 'v09', n: 'Девятка', price: 0, load: loadV09, txt: '1.5, 72 силы, передний привод, ржавчина бесплатно. Механика, ни ABS, ни DSC. Боком только с ручника.' }], rigs = {}, SHOW = [...CARS].sort((a, b) => a.price - b.price);
// Новая жизнь начинается с девятки. Кто играл раньше, оставляет себе обе машины
if (TEST) { save.cars = ['v09', 'e38', 'e55']; document.querySelector('#menu h1').textContent = 'Темщик · тест'; }
const novice = !save.cars && !save.life && !save.best && !save.car; save.cars ||= novice ? ['v09'] : ['v09', 'e38', 'e55']; const has = id => save.cars.includes(id);
async function rig(id) { if (rigs[id]) return rigs[id]; const m = await CARS.find(q => q.id === id).load(); m.glass = createGlass(renderer, m); m.root.visible = false; scene.add(m.root); single(m.root); m.root.traverse(o => { if (o.isMesh || o.isSprite) o.layers.set(1); if (o.isMesh && !o.renderOrder && !o.material.transparent) o.renderOrder = -2; }); const d = createDamage({ scene, model: m, ground, sound: (p, ev) => audio.wreck(p, ev) }); m.lamp = d.st.lamp; return rigs[id] = { model: m, dmg: d }; }
let lent = null, which = has(save.car) ? save.car : has('e55') ? 'e55' : save.cars[save.cars.length - 1], { model, dmg } = await rig(which); model.root.visible = true; audio.engine(which);
const spawn = () => { const c = createCar(...SPAWN); c.spec = SPECS[which]; wire(c, save.dsc !== false, save.manual); return c; };
let car = spawn(), mode = 'menu', dsc = save.dsc !== false, inside = !!save.inside, W = 1, H = 1, turned = false, dprMax = Math.min(devicePixelRatio || 1, LITE ? 1.5 : 2), prMax = dprMax, pr = prMax, lvl = 0, y = 0;

// Ступени чёткости: спускаемся, пока езда не станет ровной
const STEP = [1, .84, .70, .58];
// Если телефон держат вертикально, поворачиваем всю игру сами
function resize() {
  const w = innerWidth, h = innerHeight; turned = h > w && matchMedia('(pointer:coarse)').matches; W = turned ? h : w; H = turned ? w : h; $('menu').classList.toggle('low', H < 440);
  Object.assign($('game').style, { width: W + 'px', height: H + 'px', transform: turned ? `translateX(${w}px) rotate(90deg)` : '' });
  // Большое окно на ретине: считаем не больше 2,4 млн точек, на глаз разницы нет, а кадр вдвое легче
  prMax = Math.min(dprMax, Math.max(1, Math.sqrt(2.4e6 / (W * H)))); pr = Math.max(Math.min(prMax, .8), prMax * STEP[lvl]);
  renderer.setPixelRatio(pr); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
const phone = createPhone(renderer, scene.environment, $('phone'));
const life = createLife({ scene, world, bank, ground, dmg: new Proxy({}, { get: (_, k) => dmg[k], set: (_, k, v) => { dmg[k] = v; return true; } }), garage: { list: CARS, get cur() { return which; }, get model() { return model; }, pick, sorted: SHOW, has, async buy(id) { if (!await pick(id)) return false; save.cars.push(id); store(); return true; },
  // В вызове оба едут на одной машине: свою оставляем, на заезд дают такую же
  lend(id, then) { if (which === id) return false; const mine = lent || which; pick(id, true).then(ok => { if (ok) { lent = mine; then(); } else life.toast('Машина не загрузилась, попробуй ещё раз', false); }); return true; }, back() { if (lent) { const id = lent; lent = null; pick(id); } } }, audio, save, store, car: () => car, onRespawn: () => reset(), place, setMode(open) { release(); if (mode !== 'menu') mode = open ? 'sheet' : 'run'; document.body.classList.toggle('sheet', open); if (open) audio.siren(0); } });
life.onfix = () => { model.lamp = dmg.st.lamp; $('fix').hidden = true; };
const local = e => turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];

// --- Управление ---
// Пять ступеней: сколько пикселей пальца и сколько градусов наклона нужно на полный руль
const SENS = [[92, 40], [68, 28], [48, 19], [36, 13], [26, 9]], sens = () => clamp(save.sens ?? 2, 0, 4);
const touch = { steer: null, sx: 0, s: 0, gas: new Map(), brk: new Set(), hnd: new Set() }, keys = new Set();
const pedal = (id, on, off) => { const el = $(id); const up = e => { off(e); el.classList.toggle('on', touch[id].size > 0); }; el.style.pointerEvents = 'auto'; el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch { } on(e); el.classList.add('on'); }); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up); return el; };
// Газ по высоте пальца: верх педали в пол, низ четверть
const gasAt = e => { const el = $('gas'), v = clamp(1 - ((local(e)[1] - el.offsetTop) / el.offsetHeight - .3) / .7 * .75, .25, 1); touch.gas.set(e.pointerId, [0, v]); el.style.setProperty('--f', v); };
pedal('gas', gasAt, e => { touch.gas.delete(e.pointerId); if (!touch.gas.size) $('gas').style.setProperty('--f', 0); }).addEventListener('pointermove', e => { if (touch.gas.has(e.pointerId)) gasAt(e); });
pedal('brk', e => touch.brk.add(e.pointerId), e => touch.brk.delete(e.pointerId)); pedal('hnd', e => touch.hnd.add(e.pointerId), e => touch.hnd.delete(e.pointerId));
$('game').addEventListener('pointerdown', e => { if (mode !== 'run' || e.pointerType === 'mouse' || touch.steer !== null || e.target.closest('button')) return; const [x] = local(e); if (x > W * .5) return; touch.steer = e.pointerId; touch.sx = x; touch.s = 0; $('wheel').classList.add('on'); });
addEventListener('pointermove', e => { if (e.pointerId !== touch.steer) return; const [x] = local(e), r = SENS[sens()][0]; touch.s = clamp((x - touch.sx) / r, -1, 1); if (Math.abs(x - touch.sx) > r) touch.sx = x - Math.sign(x - touch.sx) * r; });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === touch.steer) { touch.steer = null; touch.s = 0; $('wheel').classList.remove('on'); } });
for (const n of ['touchmove', 'gesturestart', 'contextmenu']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
addEventListener('keydown', e => { if (e.repeat || e.target.tagName === 'INPUT') return; if (!$('setup').hidden) { if (e.code === 'Escape') setup(false); return; } if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.code === 'KeyP' || e.code === 'Tab') { e.preventDefault(); if (mode !== 'menu') life.toggle(); return; } if (e.code === 'Escape' && mode === 'sheet') { life.toggle(); return; } if (mode === 'sheet') return; if (mode === 'menu') { if (e.code === 'Enter' && !$('go').hidden && document.activeElement !== $('go')) go(); return; } document.body.classList.add('keys'); keys.add(e.code); ({ KeyT: toggleDsc, KeyC: view, KeyM: radio, KeyR: reset, KeyF: fix, KeyE: wipe, KeyG: gearbox, KeyL: () => life.lights(), KeyX: () => paddle(1), KeyZ: () => paddle(-1) })[e.code]?.(); });
addEventListener('keyup', e => keys.delete(e.code));
const release = () => { keys.clear(); touch.gas.clear(); $('gas').style.setProperty('--f', 0); touch.brk.clear(); touch.hnd.clear(); touch.steer = null; touch.s = 0; document.querySelectorAll('.on').forEach(n => n.classList.remove('on')); };
addEventListener('blur', release); document.addEventListener('visibilitychange', () => { release(); document.hidden ? audio.suspend() : mode === 'run' && audio.resume(); });
const k = (...c) => c.some(x => keys.has(x)) ? 1 : 0;
function input() {
  if (tilt.on && touch.steer === null) touch.s = tilt.value; const ks = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), s = touch.s;
  return { steer: ks || Math.sign(s) * Math.abs(s) ** 1.12, digital: !!keys.size, arm: true, gas: Math.max(k('KeyW', 'ArrowUp'), ...[...touch.gas.values()].map(g => g[1]), 0), brake: Math.max(k('KeyS', 'ArrowDown'), +(touch.brk.size > 0)), hand: Math.max(k('Space'), +(touch.hnd.size > 0)) };
}
// --- Коробка: автомат сам, ручная по кнопкам. Сцепление выжимает игра ---
function gearbox() { if (car.spec.stick) { life.toast('На девятке только механика. Автомат будет на бэхе', false); return; } save.manual = car.manual = !car.manual; store(); if (document.body.classList.contains('keys')) life.toast(car.manual ? 'Ручная коробка' : 'Автомат'); }
function paddle(d) { if (mode !== 'run') return; if (!car.manual) gearbox(); if (shiftCar(car, d)) navigator.vibrate?.(12); }
for (const [id, f] of [['up', () => paddle(1)], ['dn', () => paddle(-1)], ['box', () => mode === 'run' && gearbox()]]) { const b = $(id), off = () => b.classList.remove('on'); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); f(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, off); }
// --- Руль пальцем или наклоном ---
const tilt = createTilt({ turned: () => turned, full: () => SENS[sens()][1], want: () => !!save.tilt, setWant: v => { save.tilt = v; store(); }, say: t => { $('tiltmsg').textContent = t; if (mode === 'run' && t) life.toast(t); }, show: () => showTilt() });
function showTilt() { document.body.classList.toggle('tilted', tilt.possible && !!save.tilt); $('tiltbox').hidden = !tilt.possible; for (const b of $('tilt').children) b.setAttribute('aria-pressed', !!save.tilt === (b.dataset.t === '1')); }
$('tilt').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.t === '1') tilt.start(); else { tilt.stop(); touch.s = 0; } }; showTilt(); if (tilt.possible) tilt.resume();
function showSens() { [...$('sens').children].forEach((n, i) => n.classList.toggle('full', i <= sens())); $('less').disabled = sens() === 0; $('more').disabled = sens() === 4; $('senst').textContent = ['Очень мягко', 'Мягко', 'Чутко', 'Резко', 'Очень резко'][sens()]; }
const turnSens = d => { save.sens = clamp(sens() + d, 0, 4); store(); showSens(); }; $('less').onclick = () => turnSens(-1); $('more').onclick = () => turnSens(1); showSens();
let wasRun = false;
function setup(open) { if (open === !$('setup').hidden || open && mode === 'sheet') return; if (open) { wasRun = mode === 'run'; release(); if (wasRun) { mode = 'sheet'; audio.siren(0); } } else if (wasRun) mode = 'run'; document.body.classList.toggle('sheet', open && wasRun); $('setup').hidden = !open; showFull(); $('smooth').textContent = log.length > 3 ? `Кадров в секунду: в начале ${Math.max(...log.slice(1, 9))}, сейчас ${log.at(-1)}. Чёткость ${4 - lvl} из 4${half ? ', режим 30' : ''}` : ''; }
$('setm').onclick = $('set').onclick = () => setup(true); $('setok').onclick = () => setup(false);
// --- На весь экран: где браузер умеет, сразу, на айфоне через иконку на экране «Домой» ---
const page = document.documentElement, goFull = page.requestFullscreen || page.webkitRequestFullscreen, alone = () => navigator.standalone || ['standalone', 'fullscreen'].some(q => matchMedia(`(display-mode:${q})`).matches) || !!(document.fullscreenElement || document.webkitFullscreenElement);
const HOWTO = 'Safari не даёт сайтам убирать вкладки. Нажми «Поделиться» → «На экран Домой», потом запусти игру с иконки: вкладок и адреса не будет.';
function showFull() { $('full').hidden = alone() || !tilt.possible && !goFull; $('fullm').hidden = $('full').hidden || !tilt.possible; if (alone()) $('fulltxt').textContent = ''; }
async function full() { if (!goFull) { setup(true); $('fulltxt').textContent = HOWTO; return; } try { await goFull.call(page, { navigationUI: 'hide' }); try { await screen.orientation.lock('landscape'); } catch { } } catch { setup(true); $('fulltxt').textContent = HOWTO; } showFull(); }
$('full').onclick = $('fullm').onclick = full; for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { showFull(); resize(); }); showFull();
// --- Кнопки ---
function view() { inside = !inside; save.inside = inside; store(); model.cockpit(inside); $('wip').hidden = !inside; camT = null; }
function toggleDsc() { if (car.spec.raw) { life.toast('На девятке электроники нет', false); return; } dsc = !dsc; save.dsc = dsc; store(); showDsc(); }
function showDsc() { wire(car, dsc, save.manual); $('dsc').hidden = !!car.spec.raw; $('dsc').setAttribute('aria-pressed', dsc); $('dsc').textContent = dsc ? 'DSC' : 'DSC off'; }
function fix() { if (dmg.any && !life.chasing) life.garage(); }
function wipe() { if (!inside || mode !== 'run') return; save.wipers = !model.glass.on; store(); showWip(); }
function showWip() { const on = save.wipers !== false; if (model.glass.on !== on) model.glass.on = on; $('wip').setAttribute('aria-pressed', on); }
function radio() { audio.next(); }
// Поставить машину на старт заезда
function place(x, z, psi) { car = createCar(x, z, psi); car.spec = SPECS[which]; showDsc(); y = ground(x, z); world.resetCones(); tracks.cut(); model.glass.clear(); combo = 0; camT = null; }
function reset() { if (life.chasing) return; if (life.duel.on) return life.duel.restart(); car = spawn(); showDsc(); life.applyTune(); world.resetCones(); tracks.cut(); model.glass.clear(); combo = 0; camT = null; }
function go() { audio.start(); mode = 'run'; $('menu').hidden = true; $('hud').hidden = false; life.hud(); model.cockpit(inside); $('wip').hidden = !inside; model.glass.clear(); showWip(); camT = null; document.activeElement?.blur(); if (novice && !dare && !save.life) life.toast(document.body.classList.contains('keys') || !LITE ? 'Девятка от деда, на механике: X вверх, Z вниз. Копи на автомат' : 'Девятка от деда, на механике: передачи + и −. Копи на автомат'); if (dare) { const d = dare; dare = null; $('dare').hidden = true; d.bad || life.duel.dare(d); } }
// Пришли по ссылке с вызовом
let dare = null; function called() { const d = life.duel.fromLink(); if (!d) return; if (mode !== 'menu') { if (d.bad) life.toast('Ссылка с вызовом битая', false); else if (life.busy || life.duel.on) life.toast(`${d.name} бросил вызов, он в мобиле`); else life.duel.dare(d); return; } dare = d; $('dare').hidden = false; $('dare').textContent = d.bad ? 'Ссылка с вызовом обрезалась. Попроси друга кинуть ещё раз.' : `${d.name} бросил тебе вызов. Жми «Погнали»`; }
addEventListener('hashchange', called);
$('go').onclick = () => { if (tilt.possible && save.tilt && !tilt.on) tilt.start(); go(); }; $('dsc').onclick = toggleDsc; showDsc(); $('view').onclick = view; $('wip').onclick = wipe; $('radio').onclick = radio; $('fix').onclick = fix; $('file').onchange = e => { audio.add([...e.target.files]); e.target.value = ''; };
save.paints ||= { e55: save.paint || 0 };
const paint = i => { save.paints[which] = i; store(); model.paint(model.paints[i][1]);[...$('sw').children].forEach((b, j) => b.setAttribute('aria-pressed', i === j)); };
function showCar() {
  $('cars').replaceChildren(...SHOW.map(q => { const b = document.createElement('button'), own = has(q.id); b.textContent = q.n; if (!own) { const p = document.createElement('small'); p.textContent = `${Math.round(q.price / 1000)} тыс`; b.append(p); b.disabled = true; } b.setAttribute('aria-pressed', q.id === which); b.onclick = () => pick(q.id); return b; })); $('msg').textContent = CARS.find(q => q.id === which).txt;
  $('sw').replaceChildren(...model.paints.map(([n, c], i) => { const b = document.createElement('button'); b.style.background = c; b.setAttribute('aria-label', n); b.onclick = () => paint(i); return b; })); paint(model.paints[save.paints[which]] ? save.paints[which] : 0);
}
let picking = false;
async function pick(id, temp) {
  if (picking || id === which) return id === which; picking = true; $('cars').classList.add('busy'); if (mode === 'menu') $('msg').textContent = 'Выгоняю из гаража…';
  try {
    const fresh = !rigs[id], r = await rig(id); if (fresh) warm(renderer, scene, camera); model.root.visible = false; ({ model, dmg } = r); which = id; if (!temp) { save.car = id; store(); } model.root.visible = true; car.spec = SPECS[id]; Object.assign(car, { gear: 1, drift: 0 }); showDsc(); tracks.cut(); camT = null;
    audio.engine(id); life.applyTune(); model.cockpit(mode !== 'menu' && inside); $('fix').hidden = !dmg.any; showCar(); return true;
  } catch (e) { $('msg').textContent = 'Машина не загрузилась, попробуй ещё раз.'; } finally { picking = false; $('cars').classList.remove('busy'); }
}

// --- Погода и стекло ---
const weather = createWeather(scene);
function glassy(dt) {
  const on = inside && mode !== 'menu', G = model.glass; let d = 1e9; if (on) for (const [x, z] of world.lampPos) { const q = (x - car.x) ** 2 + (z - car.z) ** 2; if (q < d) d = q; }
  G.lite = LITE || lvl > 1; G.update(dt, car, on, 1 / (1 + d / 90)); if (G.stroke) audio.wiper(inside); if (G.splat && inside) audio.splat(G.splat);
}
// --- Следы шин ---
const tracks = createTracks(scene);
// --- Дым ---
const PN = 70, pp = new Float32Array(PN * 3), pa = new Float32Array(PN * 2), pv = Array.from({ length: PN }, () => ({ t: 9, l: 1, x: 0, y: -9, z: 0, vx: 0, vz: 0, k: 0 })), pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('q', new T.BufferAttribute(pa, 2));
const smokeM = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 500 } }, vertexShader: 'attribute vec2 q;uniform float h;varying float a;void main(){a=q.y;vec4 p=modelViewMatrix*vec4(position,1.);a*=smoothstep(.6,2.6,-p.z);gl_PointSize=min(h*q.x/max(.5,-p.z),420.);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float k=smoothstep(1.,0.,d);if(a*k<.004)discard;gl_FragColor=vec4(vec3(.70,.74,.84),a*k*k);}' });
const smoke = new T.Points(pg, smokeM); smoke.frustumCulled = false; smoke.renderOrder = 4; scene.add(smoke); let pi = 0, pAcc = 0;
let stAcc = 0;
function smokes(dt) {
  // Пар из-под капота
  stAcc += dmg.steam * dt * 13; while (stAcc > 1) { stAcc--; const s = Math.sin(car.psi), c = Math.cos(car.psi), d = (Math.random() - .5) * .9, vx = car.u * s + car.v * c, vz = -car.u * c + car.v * s; Object.assign(pv[pi++ % PN], { t: 0, l: 1.1 + Math.random() * .7, x: car.x + s * model.dim.steam + c * d, y: y + .92, z: car.z - c * model.dim.steam + s * d, vx: vx * .45, vz: vz * .45, k: .10 + .16 * dmg.steam }); }
  const f = Math.max(clamp((car.slipR - 1.6) / 5, 0, 1) * clamp(Math.abs(car.wr) / 30 + car.speed / 14, 0, 1), car.bank * clamp(car.speed / 7, 0, 1)); pAcc += f * dt * 46;
  while (pAcc > 1) { pAcc--; const s = Math.sin(car.psi), c = Math.cos(car.psi), d = Math.random() < .5 ? -1 : 1, p = pv[pi++ % PN], vx = car.u * s + car.v * c, vz = -car.u * c + car.v * s; Object.assign(p, { t: 0, l: 1 + Math.random() * .7, x: car.x - s * (model.dim.rear + .1) + c * d * .75, y: y + .2, z: car.z + c * (model.dim.rear + .1) + s * d * .75, vx: vx * .28 + Math.random() - .5, vz: vz * .28 + Math.random() - .5, k: .12 + .2 * f }); }
  pv.forEach((p, i) => { p.t += dt; const u = p.t / p.l; if (u < 1) { p.x += p.vx * dt; p.z += p.vz * dt; p.y += (.9 - p.t * 1.1) * dt; p.vx *= .985; p.vz *= .985; } pp.set([p.x, p.y, p.z], i * 3); pa[i * 2] = .7 + u * 3.2; pa[i * 2 + 1] = u < 1 ? p.k * (1 - u) * Math.min(1, u * 9) : 0; }); pg.attributes.position.needsUpdate = pg.attributes.q.needsUpdate = true;
}
// --- Камеры ---
let camT = null, camH = 0, shake = 0, lookY = 0; const v1 = new T.Vector3(), v2 = new T.Vector3();
function cams(dt, now) {
  shake = Math.max(shake * Math.exp(-dt * 6), car.hit); const jig = shake * .12, V = camera; let fov;
  if (mode === 'menu') { const a = 2.55 + Math.sin(now * .00016) * .55; V.position.set(car.x + Math.sin(a) * 5.9, 1.25, car.z + Math.cos(a) * 5.9); v1.set(car.x, .66, car.z); V.lookAt(v1); V.setViewOffset(W, H, -W * .17, 0, W, H); fov = 40; }
  else {
    if (V.view?.enabled) V.clearViewOffset();
    if (inside) {
      model.root.updateMatrixWorld(); lookY = ease(lookY, clamp(car.beta * .5 + car.r * .10, -.42, .42), 6, dt); v1.copy(model.eye).add(v2.set(-car.ay * .0035, -Math.abs(car.pitch) * .1, -car.ax * .004)); model.body.localToWorld(v1); V.position.copy(v1);
      V.rotation.set((model.look ?? -.115) + car.pitch * .4, -car.psi - lookY, car.roll * .55, 'YXZ'); fov = 56 + clamp(car.speed / 45, 0, 1) * 7;
    } else {
      // Камера смотрит по ходу движения: в заносе машина встаёт к ней боком
      const want = car.psi + (car.reversing ? 0 : car.beta * .62); if (!camT) { camH = want; camT = { d: 5.7 + model.dim.tail - 2.48 }; }
      const d = Math.atan2(Math.sin(want - camH), Math.cos(want - camH)); const donut = Math.max(car.whirl, clamp((Math.abs(car.r) - 1.5) / .8, 0, 1) * clamp((9 - car.speed) / 4, 0, 1)); camH += d * (1 - Math.exp(-dt * (5.2 - 4.8 * donut))); camT.d = ease(camT.d, 3.02 + model.dim.tail + car.ax * .05 + car.speed * .012, 4, dt);
      // За спиной стена: камера подъезжает ближе и поднимается над крышей, а не дрожит в стене
      const s = Math.sin(camH), c = Math.cos(camH), full = camT.d, wall = Math.max(.3, cast(world.solids.cell(car.x, car.z), car.x, car.z, -s, c, full + 1.5, 1.2)), aim = Math.min(full, wall);
      camT.l = camT.l === undefined ? aim : ease(camT.l, aim, aim < camT.l ? 9 : 3, dt); const L = Math.min(camT.l, wall), k = clamp((full - L) / (full - 1.4), 0, 1); camT.up = ease(camT.up ?? k, k, 9, dt); const up = camT.up * camT.up * (3 - 2 * camT.up), fw = 3.2 - 1.2 * up;
      V.position.set(car.x - s * L, y + 1.72 + 3.3 * up, car.z + c * L); v1.set(car.x + s * fw, y + .5, car.z - c * fw); V.lookAt(v1); fov = 52 + clamp(car.speed / 45, 0, 1) * 14;
    }
    V.position.x += (Math.random() - .5) * jig; V.position.y += (Math.random() - .5) * jig;
  }
  if (Math.abs(V.fov - fov) > .02) { V.fov = fov; V.updateProjectionMatrix(); } smokeM.uniforms.h.value = H * pr / (2 * Math.tan(V.fov * Math.PI / 360));
}
// Зеркала: свой простой мир, зато в каждом кадре
const rear = new T.PerspectiveCamera(20, 4, .3, LITE ? 110 : 150);
function mirrors() {
  if (mode === 'menu' || !inside) return; const s = Math.sin(car.psi), c = Math.cos(car.psi); mirrorSync();
  rear.position.set(car.x - s * 2.6, y + 1.15, car.z + c * 2.6); rear.rotation.set(-.05, Math.PI - car.psi, 0, 'YXZ'); renderer.setRenderTarget(model.mirrorT); renderer.render(rearW, rear); renderer.setRenderTarget(null);
}
// --- Очки ---
let combo = 0, idle = 0, missT = 0, best = save.best || 0, shown = {}; life.onnew = () => { save.cars = TEST ? ['v09', 'e38', 'e55'] : ['v09']; lent = null; pick('v09'); best = combo = 0; delete save.best; for (const r of Object.values(rigs)) { r.dmg.repair(); r.model.lamp = r.dmg.st.lamp; } reset(); }; const text = (id, t) => { if (shown[id] !== t) { shown[id] = t; $(id).textContent = t; } };
function score(dt) {
  const b = Math.abs(car.beta), spin = !car.dsc && Math.abs(car.r) > 1.4 && car.speed > 1.5, on = spin || b > .2 && b < 1.9 && car.u > 5; if (life.miss) { combo += 140 * life.miss; idle = 0; life.miss = 0; audio.whoosh(); missT = 1; } missT -= dt; if (on) { const c0 = combo; combo += (spin ? Math.max(4, car.speed) * Math.max(.6, b) : car.speed * b) * dt * 12; idle = 0; life.drift(combo - c0); } else idle += dt;
  if (idle > 1.1 && combo) { life.style(combo); if (combo > best) { best = save.best = Math.round(combo); store(); } combo = 0; }
  $('drift').style.opacity = combo > 30 ? 1 : 0; if (combo > 30) { text('pts', String(Math.round(combo))); text('ang', missT > 0 ? 'впритирку!' : on ? car.whirl > .5 ? 'волчок' : spin && car.speed < 7 ? 'пятак' : `занос ${Math.round(b * 57.3)}°` : 'лови следующий'); } text('best', best ? `Рекорд ${best}` : '');
}
// --- Цикл ---
let last = 0, frames = 0, ft = 0, slow = 0; const DT = 1 / 240, IDLE = { steer: 0, gas: 0, brake: 0, hand: 0 }, HOLD = { ...IDLE, hand: 1 };
function tick(dt, now, inp) {
  car.bank = plow(car); for (let i = 0, n = Math.max(1, Math.ceil(dt / DT - .05)); i < n; i++) stepCar(car, inp, dt / n);
  const h = collide(car, world.solids); if (h > 1.2) { audio.crash(Math.min(1, h / 12)); if (h > 3) combo = 0; } if (h > 2.2) { dmg.hit(car, car.impact); $('fix').hidden = !dmg.any; } dmg.update(dt, car); car.hit *= Math.exp(-dt * 7);
  const g = ground(car.x, car.z); if (Math.abs(g - y) > .03 && car.speed > 3) car.pitchV += (g - y) * dt * 60; y = ease(y, g + car.bank * .13, 13, dt);
  if (world.update(car, dt)) audio.cone(); tracks.add(car, model.dim); smokes(dt); model.sync(car, y); model.setRadio(audio.title); audio.update(car, inside); score(dt);
}
// Плавность важнее чёткости. Сначала снижаем разрешение, а если и так не тянет (телефон нагрелся), держим ровные 30 вместо рваных 40
// Чёткость помогает не всегда: если от шага вниз быстрее не стало, возвращаем картинку и больше не трогаем. Из режима 30 время от времени пробуем выйти
let again = false, seen = 0, bad = 0, good = 0, top = 0, half = false, skip = false, quick = 1, tryAt = 20, calm = 0, was = 0, sharp = false; const log = [];
function quality(fps, slow) {
  if (log.push(Math.round(fps)) > 400) log.splice(1, 1); if (seen++ < 5) return;   // первые секунды браузер ещё разогревается
  if (was) { const k = fps / was; was = 0; if (k < 1.06) { lvl = top = Math.max(0, lvl - 1); sharp = again = true; return; } }
  if (half) { if (++calm >= tryAt) { calm = 0; half = false; tryAt = Math.min(160, tryAt * 2); } else if (fps > 27) return; }
  const aim = half ? 27 : 53, saver = !half && quick > .028;
  // Телефон сам держит 30 (энергосбережение): чёткость тут не поможет, пока и 30 ровные
  if (saver && fps > 27) { bad = 0; if (lvl > 1) { lvl = top = 1; again = true; } return; }
  if (fps < (saver ? 27 : aim) || slow > 5) { good = 0; if (++bad < 2 && fps > aim * .75) return; bad = 0; if (lvl < STEP.length - 1 && !sharp) { was = fps; lvl++; again = true; } else if (!half && !saver && fps < 50) { half = true; calm = 0; } }
  else { bad = 0; if (++good > 20 && lvl > top) { good = 0; top = lvl; lvl--; again = true; } }
}
function frame(now) {
  requestAnimationFrame(frame); if (half && (skip = !skip)) return; const raw = (now - last) / 1000; last = now; const dt = clock(raw);
  if (mode === 'sheet') { car.gas = 0; audio.update(car, inside); } else { tick(dt, now, mode === 'run' ? life.duel.wait ? HOLD : input() : IDLE); if (mode === 'run') life.update(dt, now); } { const on = mode === 'sheet' && !$('phone').hidden; phone.update(on, W, H); model.holdPhone(phone.k > .02); } cams(mode === 'sheet' ? .0001 : dt, now);
  if (!$('setup').hidden) $('demo').style.transform = `rotate(${(tilt.on ? tilt.value : 0) * 110}deg)`;
  if (mode === 'run') { text('kmh', String(Math.round(car.speed * 3.6))); const G = car.reversing ? 'R' : (car.manual ? 'M' : 'D') + car.gear; text('gear', G); text('box', G); $('shift').classList.toggle('man', car.manual); $('up').classList.toggle('hot', car.manual && car.gear < 5 && car.rpm > car.spec.redline * .92); text('radio', audio.title); $('dsc').classList.toggle('work', car.dscWork > .4 && now % 240 < 130); $('speed').style.opacity = inside ? 0 : 1; $('rpm').firstChild.style.transform = `scaleX(${car.rpm / (car.spec.redline + 100)})`; $('wheel').firstChild.style.transform = `rotate(${touch.s * 110}deg)`; }
  { const d = mode === 'sheet' ? 0 : dt; world.snow(camera); weather.set(life.moods.now.snow, life.moods.now.wind); weather.update(camera, car, model.dim, y, d, H * pr, car.dark ? 0 : (model.lamp.hl + model.lamp.hr) / 2); glassy(d); } if (again) { again = false; resize(); } cull(camera.position.x, camera.position.z); renderer.render(scene, camera); mirrors(); phone.render();
  // Не тянет: снижаем разрешение, а не плавность
  if (raw < .2 && mode === 'run' && (LITE || document.hasFocus())) { quick = Math.min(quick, raw); if (frames && raw > ft / frames * 1.6) slow++; ft += raw; if (++frames === 90) { quality(90 / ft, slow); frames = ft = slow = 0; quick = 1; } }
}
single(scene); model.sync(car, 0); warm(renderer, scene, camera); warm(renderer, rearW, rear); showCar(); called(); $('go').hidden = false; requestAnimationFrame(frame);
window.game = { cull, mirrors, rearW, weather, glassy, get mode() { return mode; }, pick, get which() { return which; }, get car() { return car; }, set car(c) { car = c; }, tick, cams, renderer, scene, camera, get model() { return model; }, world, go, view, get dmg() { return dmg; }, fix, life, stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, carTris: model.tris, pr, lvl, half, log }) };
