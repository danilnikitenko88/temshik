// Физика машины. Своя модель: две оси, круг трения, заваренный задний мост.
// Оси мира: x вправо, z на зрителя. psi: курс, по часовой если смотреть сверху.
// u: скорость вперёд, v: вправо, r: угловая скорость (вправо = плюс).
// E55 AMG W211: масса, база, момент, передачи автомата (с главной парой 2.65) заводские.
export const CAR = {
  mass: 1835, inertia: 2950, a: 1.41, b: 1.444, h: 0.52, R: 0.325,
  muF: 0.98, muR: 1.0, peakLat: 0.15, peakLong: 0.12,
  gears: [0, 9.54, 5.80, 3.74, 2.65, 2.20], reverse: 8.40,
  idle: 650, redline: 6500, torque: 700, brake: 24500, power: 1, vmax: 69.4,
  peak: [700, 2650, 4500, 0.70, 0.217], assistK: 2950 / 2150,
  steerRate: 4.2, pedal: 9, shiftT: 1, donut: [2.35, 3.0, 0.9, 1], whirl: 2.6, roll: [0.0088, 95, 10], dive: [0.0062, 110, 11],   // характер: резкость руля, газа, коробки, пятак, крены
  bite: 1.14, bias: [0.64, 0.30],   // запас тормозов с ABS и доли по осям
  halfW: 0.91, hull: [1.25, -1.59, 0.54, -0.17, -0.88],   // нос 2.16, корма 2.50 от центра
};
// 750iL E38: V12 5.4, 326 л.с., 490 Нм на 3900, автомат 5HP30 с главной парой 2.81, длинная база 3.07.
export const E38 = {
  ...CAR, mass: 2035, inertia: 3650, a: 1.503, b: 1.566, h: 0.53, R: 0.339,
  gears: [0, 9.98, 6.29, 4.33, 2.81, 2.22], reverse: 10.3, idle: 600, redline: 6200, torque: 490, brake: 26500,
  peak: [600, 3900, 4100, 0.76, 0.12], assistK: 3650 / 2150, power: 1.08,
  // По роликам на снегу: вращается лениво и широко, сильно кренится, газ и коробка мягкие
  muF: 0.94, peakLat: 0.175, steerRate: 3.1, pedal: 5.5, shiftT: 1.9, donut: [1.7, 4.2, 1.35, 3], whirl: 2.0, roll: [0.0140, 46, 6.2], dive: [0.0098, 52, 6.6],
  hull: [1.50, -1.80, 0.68, -0.14, -0.97],
};
// ВАЗ-2109 1.5: 72 силы, 106 Нм, пятиступка с парой 3.7, передний привод. Кузов 945 кг, резина лысая.
// Морду на газу тащит наружу, корму срывает ручником или сбросом газа, а газ машину вытягивает.
export const V09 = {
  ...CAR, fwd: true, raw: true, stick: true, bite: 1, bias: [0.74, 0.17], pace: .86, mass: 1020, inertia: 1480, a: 1.13, b: 1.37, h: 0.54, R: 0.312,
  gears: [0, 14.2, 7.9, 5.40, 3.80, 3.10], reverse: 13.6, idle: 850, redline: 6200, torque: 112, brake: 13500,
  peak: [800, 3400, 4700, 0.62, 0.22], assistK: 1480 / 2150, power: 1.12, vmax: 44,
  muF: 0.93, muR: 0.95, peakLat: 0.165, steerRate: 3.4, pedal: 7, shiftT: 2.2, donut: [0, 0, 0, 0], whirl: 0, roll: [0.0150, 60, 6.4], dive: [0.0100, 62, 6.8],
  halfW: 0.82, hull: [1.18, -1.18, 0.42, -0.42],
};
export const SPECS = { e55: CAR, e38: E38, v09: V09 };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (x, y, k, dt) => x + (y - x) * (1 - Math.exp(-k * dt));
// Сцепление растёт до пика, потом плавно падает: занос держится, а не срывается.
const grip = s => s < 1 ? s * (1.5 - 0.5 * s * s) : 1 - 0.16 * step(1, 5, s);

// С какой скорости (м/с) автомат в заносе готов уйти на следующую передачу
const SLIDE = [0, 0, 5.5, 13.5, 24, 33];
// Электроника: на девятке её нет совсем, а коробка только ручная
export const setup = (c, dsc, manual) => { c.dsc = !!dsc && !c.spec.raw; c.manual = !!manual || !!c.spec.stick; };
// Ручное переключение. Вниз пускает и за отсечку: мотор взвоет и притормозит машину. Не даёт только совсем порвать мотор
export function shiftCar(c, d) {
  const C = c.spec, g = c.gear + d; if (c.reversing || g < 1 || g > 5) return false;
  const w = Math.max(0, c.u) / C.R * 9.55; if (d < 0 && w * C.gears[g] > C.redline * 1.6) return false;
  if (d < 0 && c.manual) { const k = clamp(w * (C.gears[g] - C.gears[c.gear]) / C.redline, 0, 0.6); if (k > 0.05) { c.kick = k; c.blip = 1; } }
  c.gear = g; c.shift = 0.09 * C.shiftT; c.lim = c.held = 0; return true;
}
export function createCar(x = 0, z = 0, psi = 0) {
  return {
    x, z, psi, u: 0, v: 0, r: 0, delta: 0, steer: 0, gas: 0, brake: 0, hand: 0,
    wr: 0, wf: 0, gear: 1, shift: 0, rpm: 650, ax: 0, ay: 0, beta: 0, speed: 0,
    slipR: 0, slipF: 0, roll: 0, pitch: 0, rollV: 0, pitchV: 0, hit: 0, reversing: false,
    spinF: 0, spinR: 0, health: 1, tune: 1, spec: CAR, grip: 1, pull: 0, impact: null, assist: 1, drift: 0, bank: 0, dsc: true, dscWork: 0, foot: 0, lim: 0, held: 9, manual: false, kick: 0, blip: 0, absWork: 0, turn: 0, burn: 0, loose: 0, whirl: 0, dir: 1,
  };
}

// Кривая: подъём, полка, спад. У E55 полка 700 Нм от 2650 до 4500 и 476 л.с. на 6100, у V12 пик на 3900.
function engineTorque(C, rpm) {
  const [r0, r1, r2, lo, fall] = C.peak, curve = rpm < r1 ? lo + (1 - lo) * step(r0, r1, rpm) : rpm < r2 ? 1 : 1 - fall * (rpm - r2) / 1600;
  return C.torque * C.power * curve * (1 - step(C.redline - 150, C.redline + 100, rpm));
}

function tyre(C, fz, mu, sx, sy) {
  const nx = sx / C.peakLong, ny = sy / C.peakLat, s = Math.hypot(nx, ny);
  if (s < 1e-6) return [0, 0];
  const f = fz * mu * grip(s) / s;
  return [f * nx, -f * ny];
}

function substep(c, inp, dt) {
  const C = c.spec, F = !!C.fwd, L = C.a + C.b, K = C.assistK, KM = C.mass / 1420, RL = C.redline / 6500;   // помощь масштабируется под тяжёлую машину
  // Педали. Тормоз на месте включает заднюю, газ возвращает вперёд.
  if (!c.reversing && inp.brake > 0.3 && inp.gas < 0.1 && c.u < 0.6) c.reversing = true;
  if (c.reversing && inp.gas > 0.1 && c.u > -1.2) c.reversing = false;
  const gasIn = c.reversing ? inp.brake * 0.75 : inp.gas;
  const brakeIn = c.reversing ? inp.gas : inp.brake;
  c.gas = ease(c.gas, gasIn, gasIn > c.gas ? C.pedal : 16, dt);
  c.brake = ease(c.brake, brakeIn, C.raw && brakeIn > c.brake ? 5 : 14, dt);
  c.hand = ease(c.hand, inp.hand, 22, dt);
  const steer0 = c.steer; c.steer = ease(c.steer, clamp(inp.steer, -1, 1), inp.digital ? 6.5 : 15, dt);

  // Чего хочет водитель. into: руль в сторону вращения (+) или против, ловит (-).
  const angle = Math.abs(c.beta), into = -c.steer * Math.sign(c.beta) * step(0.08, 0.2, angle);
  // DSC вкл: срыв только ручником, электроника держит угол. DSC выкл: срывает сам газ,
  // остаётся лишь самовозврат руля, и тот отпускает, если крутить внутрь с газом.
  const provoke = F ? c.hand : Math.max(step(0.25, 0.6, Math.abs(c.steer)) * step(0.3, 0.75, c.gas), c.hand);
  const care = c.dsc ? 1 : (1 - c.whirl) * (1 - 0.55 * Math.min(1, c.loose)) * 0.7 * (1 - step(0.55, 0.9, into) * step(0.35, 0.8, c.gas));
  if (c.dsc) {
    if (c.hand > 0.3 && c.u > 3) c.drift = 1;
    else if (angle < 0.13 || c.u < 1) c.drift = Math.max(0, c.drift - 2.2 * dt);
    else if (c.gas < 0.15) c.drift = Math.max(0, c.drift - 0.8 * dt);
  } else c.drift = provoke > c.drift ? ease(c.drift, provoke, 9, dt) : Math.max(0, c.drift - (angle < 0.13 ? 2.2 : c.gas < 0.2 ? 0.8 : F ? 0.7 * c.gas : 0.1) * dt);

  const spd = Math.hypot(c.u, c.v), fwd = step(2, 7, c.u);
  // Руль: колёса сами смотрят по ходу движения, палец добавляет угол сверху.
  const lock = 0.085 + 0.54 / (1 + 0.0068 * spd * spd);
  const travel = Math.atan2(c.v + C.a * c.r, Math.max(1, Math.abs(c.u)));
  const sliding = step(0.06, 0.24, Math.abs(c.beta));
  // Волчок. Держишь руль вбок с газом или раскачал машину рулём: корма обгоняет морду, и машину крутит, пока не отпустишь газ или не поймаешь рулём
  const free1 = !c.dsc && !c.reversing && !F, floor = step(0.55, 0.85, c.gas);
  c.loose = free1 ? clamp(c.loose + Math.abs(c.steer - steer0) * floor * step(8, 13, spd) * 0.30 - 0.28 * dt, 0, 1.3) : 0;
  if (c.whirl < 0.05 && Math.abs(c.r) > 0.3) c.dir = Math.sign(c.r);
  const held1 = c.steer * c.dir, wound = Math.max(step(0.75, 0.95, held1), step(0.75, 1.0, c.loose) * step(-0.75, -0.35, held1));
  const whirl = free1 && c.brake < 0.3 ? wound * floor * step(5, 9, spd) * Math.max(step(0.45, 0.75, angle), c.whirl > 0.3 ? 1 : 0) : 0;
  c.whirl = whirl > c.whirl ? ease(c.whirl, whirl, 7, dt) : ease(c.whirl, whirl, held1 < -0.3 ? 6 : 2.5, dt);
  // Колёса сорвались и шлифуют: сцепятся снова, только когда сбросишь газ или надолго выровняешься
  const slip1 = free1 ? floor * Math.max(sliding * c.drift, c.whirl) : 0; c.burn = slip1 > c.burn ? ease(c.burn, slip1, 9, dt) : Math.max(0, c.burn - (c.gas < 0.35 ? 4 : 0.45) * dt);
  // DSC off и газ нажат: руль сам не выравнивает машину до конца, занос держится, пока держишь газ
  const keep = c.dsc || F ? 0 : c.drift * sliding * step(0.3, 0.7, c.gas);
  const help = fwd * (0.18 + 0.72 * sliding) * (0.25 + 0.75 * care) * (1 - 0.30 * keep);
  // В заносе палец работает мягче, но с запасом хода.
  // Вывернул руль до упора в сторону заноса: колёса стоят там, где рука, на любом газу. Подруливание не спорит
  // Держишь руль в упоре: он крутится дальше, до полного выворота на любой скорости. На ходу это дольше. Отпустил или повёл обратно: быстро возвращается
  const full = inp.arm && Math.abs(c.steer) > 0.93 ? Math.sign(c.steer) : 0;
  if (full && c.turn * full >= 0) c.turn = clamp(c.turn + full * dt / (0.35 + 0.048 * spd), -1, 1); else c.turn -= Math.sign(c.turn) * Math.min(Math.abs(c.turn), 5 * dt);
  const far = Math.abs(c.turn), firm = step(0.55, 0.92, into) * step(0.24, 0.44, angle), aid = help * travel * (travel * c.steer < 0 ? 1 - Math.max(firm, far) : 1), room = lock + 0.11 * sliding * fwd;
  const want = clamp(c.pull * fwd + aid + c.steer * (room + Math.max(0, 0.62 - room) * firm * sliding) + c.turn * Math.max(0, 0.62 - room) * (1 - firm * sliding), -0.68, 0.68);
  c.delta += clamp(want - c.delta, -C.steerRate * dt, C.steerRate * dt);

  // Коробка
  if (c.shift > 0) c.shift = Math.max(0, c.shift - dt);
  const ratio = c.reversing ? -C.reverse : C.gears[c.gear];
  const wd = F ? c.wf : c.wr, wheelRpm = Math.abs(wd * ratio) * 9.55;
  c.held += dt;
  if (c.manual) { if (spd < 0.8 && c.gas < 0.1 && c.gear > 1) c.gear = 1; }   // ручной режим: сам только встаёт на первую, когда остановился
  else if (!c.reversing && c.shift === 0) {
    // Автомат смотрит на педаль: чуть нажал, переключает рано, в пол, крутит до отсечки. foot помнит газ, чтобы сброс в повороте не дёргал коробку
    const road = Math.max(0, spd) / C.R * 9.55, drift = Math.abs(c.beta) > 0.2 || c.hand > 0.1, G = C.gears, f = c.foot;
    const up = 2300 + 3750 * Math.pow(f, 1.2), down = 1200 + 2800 * Math.pow(f, 1.5), go = (d, t) => { c.gear += d; c.shift = t * C.shiftT; c.lim = c.held = 0; };
    if (drift) {
      // В заносе колёса крутятся быстрее машины. Упёрся в отсечку: следующая, и держим её, а не скачем туда-обратно
      if (c.gear < 5 && c.brake < 0.1 && c.lim > 0.10 && spd > SLIDE[c.gear + 1] && (c.whirl < 0.3 || c.held > 2)) go(1, 0.10);
      else if (c.gear > 1 && c.hand < 0.1 && c.held > 1 && c.whirl < 0.3 && (wheelRpm < 1500 * RL && road * G[c.gear] < 1900 * RL || spd < SLIDE[c.gear] * 0.55)) go(-1, 0.10);
    } else if (c.gear < 5 && c.brake < 0.1 && wheelRpm > up * RL && road * G[c.gear] > up * 0.76 * RL) go(1, 0.16);
    else if (c.gear > 1 && c.hand < 0.1 && c.held > 0.5 && road * G[c.gear - 1] < down * RL) go(-1, 0.12);
  }
  c.foot = ease(c.foot, c.gas, c.gas > c.foot ? 7 : 0.8, dt); c.lim = c.gas > 0.4 && wheelRpm > 5900 * RL ? c.lim + dt : 0;
  // На ручнике колёса отцеплены, и мотор крутится от газа вхолостую
  const free = !F && c.hand > 0.3 && c.shift === 0, revs = free ? C.idle + c.gas * (C.redline * 0.82 - C.idle) : Math.max(c.burn * c.gas * C.redline * 0.66, C.idle + c.gas * 1500 * (1 - step(0, 5, spd)), wheelRpm);
  c.rpm = ease(c.rpm, clamp(revs, C.idle, c.manual && c.gas < 0.3 ? C.redline * 1.13 : C.redline + 100), free ? 7 : c.burn > 0.2 && revs < c.rpm ? 6 : 18, dt);

  // Нагрузка на оси
  const fzT = C.mass * 9.81, tr = C.mass * C.h * c.ax / L;
  const fzF = Math.max(1500, fzT * C.b / L - tr), fzR = Math.max(1500, fzT * C.a / L + tr);

  // Скорости пятен контакта
  const vf = c.v + C.a * c.r, vr = c.v - C.b * c.r;
  // Руль докручен дальше, чем шина может взять: она держит на пределе и скребёт, а не бросает машину прямо
  const slipA = c.delta - Math.atan2(vf, Math.max(1, Math.abs(c.u))), bitten = c.delta - Math.sign(slipA) * Math.max(0, Math.abs(slipA) - 1.25 * C.peakLat) * far * 0.85 * fwd;
  const cs = Math.cos(bitten), sn = Math.sin(bitten);
  const lf = c.u * cs + vf * sn, tf = vf * cs - c.u * sn;
  const nf = Math.max(3, Math.abs(lf)), nr = Math.max(3, Math.abs(c.u));

  // Боковое скольжение перевожу в угол, чтобы на больших углах не взрывалось
  const sxF = (c.wf * C.R - lf) / nf, syF = Math.atan(tf / nf);
  const sxR = (c.wr * C.R - c.u) / nr, syR = Math.atan(vr / nr);
  // Заблокированное колесо едет юзом: держит хуже и не рулит. ABS держит колесо на грани, там сцепления больше всего
  const moving = step(1.5, 4, spd), stop1 = moving * c.brake, juz = s => 1 - 0.27 * stop1 * step(0.55, 0.95, -s), bite = C.raw ? 1 : 1 + (C.bite - 1) * stop1;
  const [fxF, fyF] = tyre(C, fzF, C.muF * c.grip * bite * (C.raw ? juz(sxF) : 1), sxF, syF);
  // Лишняя пробуксовка греет резину, но толкает не слабее: на ходу сила считается по разумному скольжению
  const [fxR, fyR] = tyre(C, fzR, C.muR * c.grip * bite * (C.raw ? juz(sxR) : 1) * (1 - 0.22 * Math.min(1, c.loose)), Math.min(sxR, (24 - 13 * step(8, 14, spd)) / nr), syR);
  c.slipF = Math.hypot(sxF / C.peakLong, syF / C.peakLat);
  c.slipR = Math.hypot(sxR / C.peakLong, syR / C.peakLat);

  // Колёса: неявный шаг, иначе на малой скорости дрожат
  const clutch = c.shift > 0 || !F && c.hand > 0.3 ? 0 : 1;
  // Антибукс и ABS
  const spinSlip = Math.sign(ratio) * (F ? sxF : sxR) / C.peakLong, lim = 0.95 + 4 * c.drift, on1 = c.dsc ? 1 : 0;
  const tc = 1 - on1 * step(lim * 0.8, lim * 1.35, spinSlip), anti = s => C.raw ? 1 : 1 - 0.95 * step(0.75, 1.25, -s / C.peakLong) * moving, abs = anti(sxF), absR = anti(sxR);   // ABS работает и с DSC off, как на настоящих
  c.absWork = ease(c.absWork, C.raw ? 0 : stop1 * step(0.6, 0.95, -sxF / C.peakLong), 12, dt);
  c.dscWork = ease(c.dscWork, on1 * (1 - tc) * c.gas > 0.12 ? 1 : 0, 14, dt);
  // В заносе полпедали хватает, чтобы колёса шлифовали: иначе занос гаснет, хотя газ нажат
  const push = c.reversing || F ? c.gas : c.gas + (1 - c.gas) * 0.55 * sliding * c.drift * step(0.2, 0.5, c.gas) + 0.45 * keep;
  // Тяги хватает, чтобы держать пробуксовку на любой передаче, но не раскручивать колёса без конца
  const spun = Math.abs(wd * ratio) * 9.55 / C.redline, need = 1.22 * fzR * C.muR * c.grip * C.R / (C.torque * C.power * 0.88 * Math.abs(ratio));
  // Девятка с места в пол: момента первой хватает, чтобы передние колёса шлифовали, пока машина не разгонится
  const needF = 2.3 * fzF * C.muF * c.grip * C.R / (C.torque * C.power * 0.88 * Math.abs(ratio)), squeal = F && c.gear === 1 && !c.reversing ? step(0.7, 0.95, c.gas) * (1 - step(6, 10.5, spd)) * (1 - step(0.86, 0.99, spun)) : 0;
  const hold = F ? 1 + clamp(needF - 1, 0, 2.6) * squeal : 1 + clamp(need - 1, 0, 1.6) * Math.max(c.burn, sliding * c.drift * step(0.3, 0.6, c.gas) * 0.8) * (1 - step(0.80, 0.97, spun / Math.max(0.5, c.gas))) * (c.reversing ? 0 : 1);
  const drive = hold * tc * c.health * engineTorque(C, c.rpm) * (1 - step(C.vmax - 2, C.vmax, c.u)) * push * ratio * 0.88 * clutch * (c.reversing ? step(-11, -7, c.u) : 1);
  // Торможение мотором. В ручном режиме сильнее, а сразу после передачи вниз машину ещё и осаживает: колёса раскручивают мотор
  c.kick = Math.max(0, c.kick - dt * (0.25 + c.kick) * 1.5 * clutch); c.blip = Math.max(0, c.blip - dt * 3.2);
  const over1 = wheelRpm / C.redline, eb = c.manual && !c.reversing ? (1 - c.gas) * clutch * (1 - on1 * step(0.7, 1.1, -(F ? sxF : sxR) / C.peakLong)) : 0, hum = C.torque * (0.30 * Math.min(1, over1) + 0.9 * step(1, 1.5, over1) + 1.5 * c.kick) * Math.abs(ratio) * eb * Math.tanh(wd * 0.5);
  const drag = -hum - wd * (F ? 0.9 + 0.09 * ratio * ratio * (1 - c.gas) * clutch : 3 + 0.22 * ratio * ratio * (1 - c.gas) * clutch);
  const kF = 1.5 * fzF * C.muF * c.grip / C.peakLong * C.R * C.R / nf;
  const kR = 1.5 * fzR * C.muR * c.grip / C.peakLong * C.R * C.R / nr;
  const iE = 0.16 * ratio * ratio * clutch * C.mass / 1835, iF = F ? 1.6 + iE : 2.4, iR = F ? 1.4 : 2.6 + 0.16 * ratio * ratio * clutch, df = F ? drive + drag : 0, dr = F ? -c.wr * 0.5 : drive + drag;
  const spin = (w, torque, brakeT, I, k) => {
    let n = w + dt * torque / (I + dt * k);
    const cut = dt * brakeT / (I + dt * k);
    return Math.abs(n) <= cut ? 0 : n - Math.sign(n) * cut;
  };
  c.wf = spin(c.wf, df - fxF * C.R, abs * c.brake * C.brake * C.bias[0] * C.R, iF, kF);
  c.wr = spin(c.wr, dr - fxR * C.R, (absR * c.brake * C.brake * C.bias[1] + c.hand * 9000 * KM) * C.R, iR, kR);

  // Сумма сил
  let X = fxF * cs - fyF * sn + fxR, Y = fyF * cs + fxF * sn + fyR;
  let M = C.a * (fyF * cs + fxF * sn) - C.b * fyR;
  // В волчке шины скользят юзом: тормозят слабее и не мешают крутиться
  if (c.whirl > 0) { X *= 1 - 0.30 * c.whirl; Y *= 1 - 0.30 * c.whirl; if (M * c.dir < 0) M *= 1 - 0.85 * c.whirl; M += K * c.whirl * 9000 * clamp(C.whirl * c.dir - c.r, -1.2, 1.2); }
  X -= 0.42 * c.u * Math.abs(c.u) + 11 * c.u; Y -= 0.9 * c.v * Math.abs(c.v);
  M -= K * c.r * (350 + 1100 * sliding * care);
  // Пятак: руль вывернут, газ в пол, скорость мала. Держу ровное вращение вокруг морды.
  if (!c.dsc && !c.reversing && !F) {
    const spin = step(0.7, 0.95, Math.abs(c.steer)) * step(0.55, 0.9, c.gas) * (1 - step(7, 12, spd)) * (1 - c.hand) * (c.wr * C.R > 5 ? 1 : 0), dir = Math.sign(c.steer);
    M += K * spin * 7500 * C.donut[3] * clamp(C.donut[0] * dir - c.r, -1.5, 1.5); X += spin * C.mass * 2.6 * clamp(C.donut[1] - c.u, -2.5, 2.5); Y += spin * C.mass * 2.0 * clamp(-C.donut[2] * dir - c.v, -2, 2);
  }
  // Помощь держит угол, который просит палец: в поворот глубже, наружу выравнивает.
  if (c.assist && !c.reversing && c.u > 0) {
    const on = step(2.5, 7, spd) * (1 - 0.8 * c.hand), out = Math.sign(c.beta);
    const calm = c.r - clamp(Y / C.mass / Math.max(4, c.u), -1.6, 1.6);
    M -= K * on * care * (1000 + 3400 * sliding) * calm;
    if (c.drift > 0 && c.gas > 0.2) M += K * on * care * c.drift * sliding * (F ? 5000 : 13000) * clamp(angle - (0.40 - 0.22 * c.steer * out), -0.35, 0.35) * out;
  }
  // Сугроб: вязкий, тормозит и гасит разворот
  if (c.bank > 0) { X -= c.bank * C.mass * (1.2 * Math.tanh(c.u) + 0.20 * c.u); Y -= c.bank * C.mass * (1.2 * Math.tanh(c.v) + 0.32 * c.v); M -= K * c.bank * 2600 * c.r; }
  // Страховка от разворота: чем дальше за 40 градусов, тем сильнее тянет назад.
  const over = Math.abs(c.beta) - 0.62;
  if (c.assist && !c.reversing && c.u > 0 && over > 0) M += K * Math.sign(c.beta) * Math.min(1, over * 3.2) * 10500 * care * step(1.2, 4, spd) * (1 - 0.6 * c.hand);
  // Газ в заносе толкает по ходу: скорость не умирает.
  if (c.assist && c.gas > 0.2 && sliding > 0 && !c.reversing && c.u > 0.5 && spd < 30) {
    const along = care * C.mass * (1.7 + 2.2 * (1 - step(6, 14, spd))) * step(1, 3, spd) * c.gas * sliding * (1 - c.hand);
    X += along * c.u / spd; Y += along * c.v / spd;
  }
  const ax = X / C.mass, ay = Y / C.mass;
  c.u += (ax + c.r * c.v) * dt; c.v += (ay - c.r * c.u) * dt;
  c.r = clamp(c.r + M / C.inertia * dt, -3.2, 3.2);
  if (spd < 0.25 && c.gas < 0.05) { c.u *= 0.96; c.v *= 0.9; c.r *= 0.9; }
  c.psi += c.r * dt;
  const sp = Math.sin(c.psi), cp = Math.cos(c.psi);
  c.x += (c.u * sp + c.v * cp) * dt; c.z += (-c.u * cp + c.v * sp) * dt;
  c.ax = ease(c.ax, clamp(ax, -13, 13), 12, dt); c.ay = ease(c.ay, clamp(ay, -13, 13), 12, dt);
  c.speed = Math.hypot(c.u, c.v);
  c.beta = c.speed > 1.5 ? Math.atan2(c.v, Math.max(0.5, Math.abs(c.u))) : c.beta * 0.95;
  // Кузов на пружинах
  c.rollV += ((c.ay * C.roll[0] * (c.soft ?? 1) - c.roll) * C.roll[1] - C.roll[2] * c.rollV) * dt; c.roll += c.rollV * dt;
  c.pitchV += ((c.ax * C.dive[0] - c.pitch) * C.dive[1] - C.dive[2] * c.pitchV) * dt; c.pitch += c.pitchV * dt;
  c.spinF += c.wf * dt; c.spinR += c.wr * dt;
}

export function stepCar(c, inp, dt) { substep(c, inp, dt); }

// Удар о прямоугольник (дом, контейнер) или круг (столб).
export function collide(c, solids) {
  if (solids.cell) solids = solids.cell(c.x, c.z);
  const CAR = c.spec, sp = Math.sin(c.psi), cp = Math.cos(c.psi); let best = 0;
  for (const fx of CAR.hull) {
    const rad = CAR.halfW, px = c.x + sp * fx, pz = c.z - cp * fx;
    for (const s of solids) {
      let nx, nz, pen;
      if (s.r) {
        const dx = px - s.x, dz = pz - s.z, d = Math.hypot(dx, dz);
        if (d >= rad + s.r || d < 1e-6) continue;
        nx = dx / d; nz = dz / d; pen = rad + s.r - d;
      } else {
        const qx = clamp(px, s.x0, s.x1), qz = clamp(pz, s.z0, s.z1), dx = px - qx, dz = pz - qz, d = Math.hypot(dx, dz);
        if (d >= rad) continue;
        if (d > 1e-6) { nx = dx / d; nz = dz / d; pen = rad - d; }
        else {
          const e = [[px - s.x0, -1, 0], [s.x1 - px, 1, 0], [pz - s.z0, 0, -1], [s.z1 - pz, 0, 1]].sort((p, q) => p[0] - q[0])[0];
          nx = e[1]; nz = e[2]; pen = e[0] + rad;
        }
      }
      c.x += nx * pen; c.z += nz * pen;
      const nu = nx * sp - nz * cp, nv = nx * cp + nz * sp;       // нормаль в осях машины
      const arm = fx * nv, vn = c.u * nu + (c.v + c.r * fx) * nv;
      if (vn < 0) {
        const j = -(1.25) * vn / (1 / CAR.mass + arm * arm / CAR.inertia);
        c.u += j * nu / CAR.mass; c.v += j * nv / CAR.mass; c.r += j * arm / CAR.inertia;
        c.r *= 0.8; if (-vn > best) { best = -vn; c.impact = { v: best, fwd: fx - nu * rad, right: -nv * rad, nu, nv, pole: !!s.r }; }
      }
    }
  }
  if (best > 0.5) c.hit = Math.max(c.hit, Math.min(1, best / 12));
  return best;
}
