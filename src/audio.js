// Звук целиком синтезирован: V8 с компрессором, V12, шорох снега, две радиостанции. Плюс свои треки.
// V12 по полутактам: порядок 6 это вспышки всех цилиндров, 3 и 1.5 это один ряд и половина ряда.
// На записях 750iL на холостых слышна почти одна шестая, а под газом главными становятся 1.5 и 3.
// Рядная четвёрка: по записям 2109 и 21099 звучат порядки 2 и 4, выше 6 и 8, половинных почти нет, оттого звук сухой и ровный.
const I4 = [{ 1: .05, 2: 1, 3: .13, 4: .82, 5: .14, 6: .42, 8: .36, 10: .16, 12: .16 }, { 1: .06, 2: 1, 3: .24, 4: .62, 5: .22, 6: .40, 7: .12, 8: .34, 10: .24, 12: .22, 14: .14, 16: .12 }];
export function v12Wave(d, sr, NC, cyc, load, four) {
  const len = d.length, two = Math.PI * 2, N = 2048, bank = [];
  const amp = o => four ? (I4[load][o] ?? (o % 1 ? .03 : .05)) * (o > 16 ? 16 / o : 1) : load ? ({ 1.5: 1, 3: 1, 4.5: .5, 6: .5, 7.5: .42, 9: .5, 12: .42 }[o] ?? (o % 1.5 ? .07 : .9 / (1 + o / 5))) * (o > 12 ? 12 / o : 1)
    : ({ 1.5: .07, 3: .16, 6: 1, 9: .08, 12: .24, 18: .10 }[o] ?? (o % 1.5 ? .025 : .05)) * (o > 18 ? 18 / o : 1);
  const ph = Array.from({ length: 97 }, (_, h) => h * h * .37 % two);
  // Четыре чуть разных цикла по очереди, чтобы петля не звучала органом
  for (let b = 0; b < 4; b++) { const w = new Float32Array(N + 1); for (let h = 1; h <= 96; h++) { const a = amp(h / 2) * (1 + (Math.random() - .5) * (load ? .35 : .2)), q = ph[h] + (Math.random() - .5) * .25; for (let k = 0; k <= N; k++) w[k] += a * Math.sin(two * h * k / N + q); } bank.push(w); }
  const seq = Array.from({ length: NC }, () => Math.random() * 4 | 0);
  for (let k = 0; k < len; k++) { const x = k / len * NC, c = x | 0, f = x - c, i = f * N | 0, m = f * f * (3 - 2 * f), a = bank[seq[c % NC]], z = bank[seq[(c + 1) % NC]]; d[k] = a[i] * (1 - m) + z[i] * m; }
  let e = 0; for (const v of d) e += v * v; e = Math.sqrt(e / len); for (let k = 0; k < len; k++) d[k] *= .3 / e;
}
// Плавно вести ручку к значению. Каждый кадр новую команду не шлю и старые убираю: в Safari они могут копиться
const state = new WeakMap();
function glide(p, v, t, k) {
  let q = state.get(p); if (!q) state.set(p, q = { a: p.value, v: p.value, t: -9, k: .05 }); if (t - q.t < .045 || Math.abs(v - q.v) <= Math.abs(q.v) * .003 + 1e-5) return;
  const now = q.v + (q.a - q.v) * Math.exp(-Math.max(0, t - q.t) / q.k); k = Math.max(k, .04); p.cancelScheduledValues(0); p.setValueAtTime(now, t); p.setTargetAtTime(v, t, k); q.a = now; q.v = v; q.t = t; q.k = k;
}
export function createAudio() {
  let A = null, master, eng, sq, wind, music, kind = 'e55', own = [], cur = 0, src = null, station = 0, timer = 0, nextT = 0, beat = 0, token = 0;
  const names = ['ТЕМА FM', 'НОЧЬ FM', 'ВЫКЛ'];
  const noise = () => { const b = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  let nb;
  const start = () => {
    if (A) { A.resume(); return; }
    A = new (window.AudioContext || window.webkitAudioContext)(); A.resume(); master = A.createDynamicsCompressor(); const out = A.createGain(); out.gain.value = .8; master.connect(out).connect(A.destination); nb = noise();
    const G = (v, to = master) => { const g = A.createGain(); g.gain.value = v; g.connect(to); return g; };
    // V8: записываю 16 рабочих циклов на 1500 об/мин. Вспышки идут через 90 градусов, но банки
    // чередуются неровно (1-5-4-2-6-3-7-8), и выхлоп двух сторон разный: отсюда бульканье.
    const REF = 1500, cyc = 120 / REF, NC = 16, len = Math.round(cyc * NC * A.sampleRate), eb = A.createBuffer(1, len, A.sampleRate), ed = eb.getChannelData(0), bank = [0, 1, 0, 0, 1, 0, 1, 1];
    for (let n = 0; n < NC * 8; n++) {
      const side = bank[n % 8], t0 = Math.round((n / 8 * cyc + (side ? .0019 : 0) + (Math.random() - .5) * .0004) * A.sampleRate), amp = (side ? .56 : 1) * (.9 + Math.random() * .2), f1 = side ? 92 : 78, f2 = side ? 236 : 205, f3 = side ? 560 : 505;
      for (let k = 0; k < A.sampleRate * .055; k++) { const t = k / A.sampleRate, a = Math.min(1, t / .0006); ed[(t0 + k) % len] += amp * a * (Math.sin(6.2832 * f1 * t) * Math.exp(-t * 70) * .8 + Math.sin(6.2832 * f2 * t) * Math.exp(-t * 130) * .55 + Math.sin(6.2832 * f3 * t) * Math.exp(-t * 260) * .34 + (Math.random() - .5) * Math.exp(-t * 420) * .5); }
    }
    let pk = 0; for (const v of ed) pk = Math.max(pk, Math.abs(v)); for (let k = 0; k < len; k++) ed[k] /= pk;
    const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .8; const eg = G(0), sh = A.createWaveShaper(), drv = A.createGain(); sh.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 2.4)); sh.oversample = '2x';
    const peak = (f, q, g) => { const b = A.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = q; b.gain.value = g; return b; }, body = peak(115, .9, 7), bark = peak(560, 1.1, 3);
    // V12 идёт своей цепью. С оборотами меняется только нота, а резонансы кузова и выхлопа стоят на месте:
    // если тянуть вверх и их, большой мотор звучит как малолитражка.
    const g8 = A.createGain(), g12 = G(0), flt = (type, f, q, g) => { const b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = g || 0; return b; };
    const layer = (load, four) => { const b = A.createBuffer(1, len, A.sampleRate), x = A.createBufferSource(), g = A.createGain(); v12Wave(b.getChannelData(0), A.sampleRate, NC, cyc, load, four); x.buffer = b; x.loop = true; x.connect(g); x.start(); return { x, g }; };
    const idle = layer(0), pull = layer(1), pre = A.createGain(), sat = A.createWaveShaper(), low = flt('lowpass', 420, .5), f1 = flt('peaking', 130, .8, 8), f2 = flt('peaking', 270, 1.1, 5), f3 = flt('peaking', 620, 1, 4), hp = flt('highpass', 38, .7), top = flt('lowpass', 1500, .5);
    sat.curve = Float32Array.from({ length: 513 }, (_, i) => { const x = i / 256 - 1; return Math.tanh(x * 1.5 + .18) - Math.tanh(.18); }); sat.oversample = '2x';
    const air = A.createBufferSource(), ag = G(0, g12), ab = flt('bandpass', 1100, .35); air.buffer = nb; air.loop = true; air.connect(ab).connect(ag); air.start();
    idle.g.connect(pre); pull.g.connect(pre); const idle4 = layer(0, true), pull4 = layer(1, true); for (const l of [idle4, pull4]) { l.g.gain.value = 0; l.g.connect(pre); } pre.connect(sat).connect(hp).connect(f1).connect(f2).connect(f3).connect(low).connect(top).connect(g12);
    const v12 = { idle, pull, idle4, pull4, pre, low, top, f1, f2, f3, ag, g12 }; g8.connect(drv);
    const v8 = A.createBufferSource(); v8.buffer = eb; v8.loop = true; v8.connect(g8); drv.connect(sh).connect(body).connect(bark).connect(lp).connect(eg); v8.start();
    // Компрессор: свист шестерён, громче с газом и оборотами
    const wg = G(0), wh = [[1, .6], [1.007, .4], [2, .25]].map(([k, v]) => { const x = A.createOscillator(); x.type = 'sine'; x.connect(G(v, wg)); x.start(); return [x, k]; });
    eng = { lp, eg, v8, v12, g8, body, drv, bark, wg, wh, REF, gas: 0, pops: 0, last: 0 };
    const loop = (type, f, Q) => { const n = A.createBufferSource(); n.buffer = nb; n.loop = true; const b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; const g = G(0); n.connect(b).connect(g); n.start(); return { b, g }; };
    tuneEngine(); sq = [loop('bandpass', 820, .7), loop('bandpass', 2400, .9)]; wind = loop('lowpass', 480, .4); music = G(.5); play();
  };
  const tuneEngine = () => { if (!eng) return; const b = kind !== 'e55', n = kind === 'v09', V = eng.v12; eng.g8.gain.value = b ? 0 : 1; for (const [f, x, y] of [[V.f1, 130, 165], [V.f2, 270, 330], [V.f3, 620, 860]]) f.frequency.value = n ? y : x; for (const l of n ? [V.idle, V.pull] : [V.idle4, V.pull4]) glide(l.g.gain, 0, A.currentTime, .03); eng.eg.disconnect(); if (!b) eng.eg.connect(master); eng.v12.g12.disconnect(); if (b) eng.v12.g12.connect(master); if (!b) glide(eng.v12.g12.gain, 0, A.currentTime, .03); eng.pops = 0; };
  // --- Радио ---
  const env = (g, t, a, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + d); };
  const tone = (t, f, d, a, type, f2, cut) => { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + .09); env(g, t, a, d); let n = o; if (cut) { const l = A.createBiquadFilter(); l.frequency.value = cut; o.connect(l); n = l; } n.connect(g).connect(music); o.start(t); o.stop(t + d + .05); };
  const hit = (t, f, d, a, type = 'highpass') => { const n = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); n.buffer = nb; b.type = type; b.frequency.value = f; env(g, t, a, d); n.connect(b).connect(g).connect(music); n.start(t, Math.random()); n.stop(t + d + .05); };
  const mid = n => 440 * 2 ** ((n - 69) / 12);
  const phonk = (t, i) => {
    const bar = (i / 16 | 0) % 8, s = i % 16, root = [33, 33, 36, 31][bar >> 1 & 3];
    if ([0, 3, 6, 10, 11].includes(s)) tone(t, 150, .32, .95, 'sine', 46); if ([0, 3, 6, 10, 14].includes(s)) tone(t, mid(root), .34, .5, 'triangle', 0, 420);
    if (s === 4 || s === 12) { hit(t, 1500, .16, .5, 'bandpass'); hit(t, 3000, .1, .22); } hit(t, 8000, s % 2 ? .03 : .06, s % 4 === 2 ? .2 : .1); if (bar % 2 && s > 13) hit(t + .05, 8000, .03, .12);
    const m = [12, -1, -1, 12, -1, -1, 15, -1, 12, -1, 10, -1, 7, -1, 10, -1][s], q = bar % 4 === 3 ? 2 : 0; if (m > 0 && bar > 0) { const f = mid(root + 24 + m - q); tone(t, f, .20, .13, 'square', 0, 2600); tone(t, f * 1.48, .15, .08, 'square', 0, 3000); }
  };
  const night = (t, i) => {
    const bar = (i / 16 | 0) % 4, s = i % 16, ch = [[45, 60, 64, 67], [41, 57, 60, 64], [48, 55, 60, 64], [43, 59, 62, 66]][bar];
    if (s === 0 || s === 8) for (const n of ch.slice(1)) for (const d of [-.05, .06]) { const o = A.createOscillator(), g = A.createGain(), l = A.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = mid(n + d); l.frequency.value = 900; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t + .35); g.gain.linearRampToValueAtTime(0, t + 1.5); o.connect(l).connect(g).connect(music); o.start(t); o.stop(t + 1.6); }
    if (s % 2 === 0) tone(t, mid(ch[0] + (s % 4 ? 12 : 0)), .2, .26, 'sawtooth', 0, 380); if (s % 8 === 0) tone(t, 130, .24, .8, 'sine', 48); if (s % 8 === 4) hit(t, 1800, .22, .34, 'bandpass'); hit(t, 9000, .04, s % 4 === 2 ? .15 : .06);
    if (s % 3 === 0) tone(t, mid(ch[1 + (i * 7 % 3)] + 12), .34, .07, 'triangle');
  };
  const stop = () => { clearInterval(timer); token++; if (src) { src.onended = null; try { src.stop(); } catch { } src = null; } };
  const count = () => names.length + own.length;
  async function play() {
    stop(); if (!A) return; const my = token;
    if (station >= names.length) {
      const f = own[station - names.length]; try { const b = await A.decodeAudioData(await f.arrayBuffer()); if (my !== token) return; src = A.createBufferSource(); src.buffer = b; src.connect(music); src.onended = () => { station = names.length + (station - names.length + 1) % own.length; play(); }; src.start(); } catch { if (my === token) f.bad = true; } return;
    }
    if (station === 2) return; beat = 0; nextT = A.currentTime + .08; const step = station ? 60 / 108 / 4 : 60 / 134 / 4, fn = station ? night : phonk;
    timer = setInterval(() => { if (A.state !== 'running') return; if (nextT < A.currentTime - .3) nextT = A.currentTime + .05; while (nextT < A.currentTime + .25) { fn(nextT, beat++); nextT += step; } }, 60);
  }
  return {
    start, engine(id) { kind = id; tuneEngine(); }, suspend() { A?.suspend(); }, resume() { A?.resume(); },
    next() { station = (station + 1) % count(); play(); return this.title; },
    add(files) { const n = names.length + own.length; own.push(...files); if (files.length) { station = n; play(); } },
    get title() { const f = own[station - names.length]; return f ? (f.bad ? 'НЕ ЧИТАЕТСЯ' : f.name.replace(/\.[^.]+$/, '')) : names[station]; },
    crash(p) { if (!A) return; const m = music; music = master; hit(A.currentTime, 260, .35, Math.min(1, .3 + p), 'lowpass'); hit(A.currentTime, 2400, .22, .35 * p, 'bandpass'); music = m; },
    // Удар с последствиями: 2 стекло, 4 оторвало железо
    wreck(p, ev) {
      if (!A) return; const m = music, t = A.currentTime; music = master;
      for (let i = 0; i < 5; i++) hit(t + i * .035 + Math.random() * .03, 300 + Math.random() * 900, .12 + Math.random() * .16, (.15 + .4 * p) / (1 + i * .5), 'bandpass');
      tone(t, 95, .3, .4 + .5 * p, 'triangle', 38); for (const f of [410, 633, 987]) tone(t + Math.random() * .03, f * (.9 + Math.random() * .2), .22, .07 * p, 'square', f * .7, 1800);
      if (ev & 2) { hit(t + .02, 5200, .30, .34); for (let i = 0; i < 16; i++) tone(t + .03 + Math.random() * .55, 2400 + Math.random() * 4200, .05 + Math.random() * .09, .05, 'sine'); }
      if (ev & 4) for (let i = 0; i < 6; i++) { const q = t + .22 + i * .13 + Math.random() * .07; hit(q, 900 + Math.random() * 800, .07, .25 / (1 + i * .3), 'bandpass'); tone(q, 240 + Math.random() * 120, .09, .10, 'triangle', 150); }
      music = m;
    },
    // Сирена: громкость по расстоянию
    siren(k) {
      if (!A) return; if (!eng.siren) { const o = A.createOscillator(), l = A.createOscillator(), lg = A.createGain(), f = A.createBiquadFilter(), g = A.createGain(); o.type = 'square'; o.frequency.value = 950; l.type = 'triangle'; l.frequency.value = 2.6; lg.gain.value = 330; l.connect(lg).connect(o.frequency); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = .8; g.gain.value = 0; o.connect(f).connect(g).connect(master); o.start(); l.start(); eng.siren = g; }
      glide(eng.siren.gain, k * .13, A.currentTime, .12);
    },
    // Голос пассажира: бормочет слогами, слова в подписи
    babble(f, n) { if (!A) return; const m = music, N = Math.min(14, Math.max(3, n / 4 | 0)); let t = A.currentTime + .02; music = master; for (let i = 0; i < N; i++) { const q = f * (1.12 - .22 * i / N) * (.9 + Math.random() * .24), d = .07 + Math.random() * .06; tone(t, q, d + .03, .10, 'sawtooth', q * (.9 + Math.random() * .2), 700 + Math.random() * 1500); t += d + (Math.random() < .2 ? .09 : .012); } music = m; },
    honk(k) { if (!A) return; const m = music, t = A.currentTime; music = master; for (const f of [392, 494]) tone(t, f, .45, .10 * k, 'sawtooth', 0, 1500); music = m; },
    // Дворники: резина туда и обратно, стук на развороте, моторчик
    wiper(inside) {
      if (!A) return; const t = A.currentTime, V = inside ? 1 : .2;
      for (const [o, f0, f1, k] of [[0, 620, 1050, .075], [.77, 980, 560, .06]]) { const n = A.createBufferSource(), b = A.createBiquadFilter(), c = A.createBiquadFilter(), g = A.createGain(); n.buffer = nb; b.type = 'bandpass'; b.Q.value = 1.6; b.frequency.setValueAtTime(f0, t + o); b.frequency.linearRampToValueAtTime(f1, t + o + .66); c.type = 'lowpass'; c.frequency.value = 2600; g.gain.setValueAtTime(0, t + o); g.gain.linearRampToValueAtTime(k * V, t + o + .16); g.gain.linearRampToValueAtTime(k * V * .8, t + o + .5); g.gain.linearRampToValueAtTime(0, t + o + .70); n.connect(b).connect(c).connect(g).connect(master); n.start(t + o, Math.random()); n.stop(t + o + .75); }
      const m = A.createOscillator(), l = A.createBiquadFilter(), g = A.createGain(); m.type = 'sawtooth'; m.frequency.value = 118; l.frequency.value = 340; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.018 * V, t + .1); g.gain.setValueAtTime(.018 * V, t + 1.35); g.gain.linearRampToValueAtTime(0, t + 1.5); m.connect(l).connect(g).connect(master); m.start(t); m.stop(t + 1.55);
      const q = music; music = master; hit(t + .74, 210, .06, .16 * V, 'lowpass'); hit(t + 1.48, 170, .07, .13 * V, 'lowpass'); music = q;
    },
    // Каша из сугроба шлёпает по стеклу
    splat(k) { if (!A) return; const m = music, t = A.currentTime; music = master; hit(t, 330, .13, .30 * k, 'lowpass'); for (let i = 0; i < 5; i++) hit(t + Math.random() * .16, 900 + Math.random() * 1500, .04, .09 * k, 'bandpass'); music = m; },
    whoosh() { if (!A) return; const m = music; music = master; hit(A.currentTime, 700, .28, .35, 'bandpass'); music = m; },
    cash() { if (!A) return; const m = music, t = A.currentTime; music = master; [1568, 2093, 2637].forEach((f, i) => tone(t + i * .07, f, .22, .13, 'triangle')); music = m; },
    fail() { if (!A) return; const m = music, t = A.currentTime; music = master; [330, 262, 196].forEach((f, i) => tone(t + i * .15, f, .26, .16, 'triangle')); music = m; },
    ping() { if (!A) return; const m = music, t = A.currentTime; music = master; tone(t, 1175, .14, .12, 'sine'); tone(t + .11, 1568, .2, .12, 'sine'); music = m; },
    cone() { if (!A) return; const m = music; music = master; tone(A.currentTime, 210, .1, .4, 'triangle', 90); music = m; },
    update(c, inside) {
      if (!A) return; const t = A.currentTime, rev = c.rpm / 6500, load = Math.max(c.gas * (c.dscWork > .4 ? .7 : 1), (c.blip || 0) * .95, Math.min(.55, (c.kick || 0) * 1.3));   // перегазовка при передаче вниз слышна и без газа
      // ABS: педаль стучит
      if (c.absWork > .4 && c.speed > 2.5 && t > (eng.abs || 0)) { eng.abs = t + .075; const m = music; music = master; hit(t + .004, 150, .035, inside ? .20 : .10, 'lowpass'); music = m; }
      const four = kind === 'v09', big = kind !== 'e55'; glide(eng.v8.playbackRate, c.rpm / eng.REF, t, .02); glide(eng.drv.gain, .55 + load * 1.5, t, .05); glide(eng.bark.gain, load * 7 * rev, t, .06);
      glide(eng.lp.frequency, (inside ? 330 : 700) + load * (inside ? 900 : 3200) + c.rpm * (inside ? .10 : .22), t, .05); glide(eng.eg.gain, (.13 + load * .20 + rev * .10) * (inside ? .9 : 1), t, .05);
      if (big) {
        const v = eng.v12, k = Math.min(1, load * .9 + Math.max(0, rev - .16) * 1.1);
        const I = four ? v.idle4 : v.idle, P = four ? v.pull4 : v.pull; for (const l of [I, P]) glide(l.x.playbackRate, c.rpm / eng.REF, t, .04);
        glide(I.g.gain, Math.sqrt(1 - k), t, .07); glide(P.g.gain, Math.sqrt(k), t, .07); glide(v.pre.gain, .8 + load * 1.1, t, .06);
        glide(v.low.frequency, four ? (inside ? 420 : 620) + load * (inside ? 260 : 700) : (inside ? 260 : 340) + load * (inside ? 160 : 420), t, .06); glide(v.top.frequency, four ? inside ? 1700 : 2400 + load * 1800 : inside ? 1100 : 1500 + load * 1500, t, .06); glide(v.f3.gain, load * (inside ? 3 : 6), t, .06);
        glide(v.ag.gain, (.035 + load * .13) * (.3 + rev) * (inside ? .5 : 1), t, .08); glide(v.g12.gain, (four ? .82 : 1) * (.16 + load * .20 + rev * .08) * (inside ? .9 : 1), t, .05);
      }
      for (const [o, k] of eng.wh) glide(o.frequency, Math.max(60, c.rpm / 60 * 23 * k), t, .03); glide(eng.wg.gain, (big ? 0 : 1) * load * Math.max(0, rev - .22) * (inside ? .045 : .060), t, .07);
      // Сброс газа на оборотах: хлопки в выхлоп
      if (!big && eng.gas > .55 && c.gas < .45 && c.rpm > 3400) eng.pops = 3 + Math.random() * 4 | 0; eng.gas = c.gas > eng.gas ? c.gas : eng.gas + (c.gas - eng.gas) * .15;
      if (eng.pops && c.gas < .3 && t > eng.last) { eng.pops--; eng.last = t + .05 + Math.random() * .12; const m = music; music = master; hit(t + .005, 420, .07, (.18 + Math.random() * .22) * (inside ? .55 : 1), 'lowpass'); hit(t + .005, 1500, .03, .10 * (inside ? .4 : 1), 'bandpass'); music = m; }
      const s = Math.max(0, Math.min(1, (Math.max(c.slipR, c.slipF) - .9) / 4 + c.bank * .6)) * Math.min(1, c.speed / 6 + Math.abs(c.wr) / 90); glide(sq[0].g.gain, s * (inside ? .24 : .4), t, .06); glide(sq[1].g.gain, s * s * (inside ? .14 : .26), t, .06); glide(sq[0].b.frequency, 720 + c.speed * 9, t, .1); glide(sq[1].b.frequency, 2100 + c.speed * 30, t, .1);
      glide(wind.g.gain, Math.min(.3, c.speed * c.speed / 5200), t, .1);
    },
  };
}
