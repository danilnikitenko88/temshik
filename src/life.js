// Жизнь темщика: лаве, темки, вложения, звонки, погоня, гараж. Тексты лежат в temki.js.
import { TEST } from './perf.js';
import * as T from 'three';
import { PLACES, TEMKI, DELA, ZVONKI, kto } from './temki.js';
import { createNav } from './nav.js';
import { createCops } from './cops.js';
import { createTraffic } from './traffic.js';
import { createRuns, KIND, NAME } from './runs.js';
import { createMap } from './map.js';
import { PAX, fare } from './pax.js';
import { createPeople } from './people.js';
import { RIMS, NEON } from './merc.js';
import { createMoods, createMeet, MOODS } from './live.js';
import { createGuide, length, resample, turn } from './guide.js';
import { createDuel, TRACKS } from './duel.js';
import { clockText } from './duelcode.js';
const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), rub = n => (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+$)/g, ' ') + ' ₽', pct = x => Math.round(x * 100) + '%';
const DAY = 75;   // секунд в игровом дне
export const TUNE = [
  { id: 'chip', n: 'Чип и холодный впуск', price: 70000, txt: 'Плюс 18% тяги' }, { id: 'turbo', n: 'Злой мотор', price: 190000, need: 'chip', txt: 'Ещё плюс 20% тяги. Район услышит раньше, чем увидит' },
  { id: 'fresh', n: 'Кузовщина и покраска', price: 62000, only: 'v09', txt: 'Ни ржавчины, ни двери от чужой машины' },
  { id: 'shiny', n: 'Злая зимняя резина', price: 55000, txt: 'Цепче на 12%, легче уйти' }, { id: 'ship', n: 'Шипы', price: 80000, need: 'shiny', txt: 'Гололёд почти не страшен' }, { id: 'kuzov', n: 'Усиленный кузов', price: 45000, txt: 'Мнётся почти вдвое меньше' },
  { id: 'low', n: 'Занижение', price: 40000, txt: 'Ниже на четыре сантиметра, в поворотах валится вдвое меньше' }, { id: 'rims', n: 'Диски в цвет', price: 30000, txt: 'Чёрные, золотые, белые или красные', set: RIMS }, { id: 'tint', n: 'Тонировка в круг', price: 15000, txt: 'Снаружи ничего не видно' }, { id: 'neon', n: 'Неон под днище', price: 35000, txt: 'Две тысячи пятый вернулся', set: NEON },
];
const FRESH = () => ({ m: 15000, r: 0, h: 0, s: 0, l: 0, day: 1, t: 0, own: {}, tune: {}, luck: 0, inbox: [], offers: [], done: 0, last: [], log: [] });

// Шансы с учётом жизни игрока. Чистая функция, проверяется тестом
export function odds(o, s, ctx = {}) {
  const fixed = o.ok >= .999; let cops = (o.cops || 0) * (1 + s.h / 110) * (1 - Math.min(.55, s.l * .006)); if (o.cops) cops = clamp(cops, .02, .9);
  if (fixed) return { ok: 1, cops: 0 };
  const ok = clamp(o.ok + Math.min(.1, Math.max(-.1, s.r * .001)) + (ctx.luck ? .1 : 0) - (ctx.late ? .15 : 0) - (ctx.broken || 0) * .15 + (ctx.perf === undefined ? 0 : (ctx.perf - .55) * .55), .03, .97); return { ok: Math.min(ok, 1 - cops), cops };
}
export function roll(o, s, ctx, rnd = Math.random) { const p = odds(o, s, ctx), x = rnd(); return x < p.cops ? 'cops' : x < p.cops + p.ok ? 'win' : 'lose'; }
export const amount = (e, rnd = Math.random) => Array.isArray(e.m) ? Math.round((e.m[0] + (e.m[1] - e.m[0]) * rnd()) / 500) * 500 : e.m || 0;

// Тестовому режиму лаве не тратится
const rich = S => TEST ? Object.defineProperty(S, 'm', { get: () => 5e6, set() { }, enumerable: true }) : S;
export function createLife({ scene, world, bank, ground, dmg, audio, save, store, car, garage, setMode, onRespawn, place }) {
  const nav = createNav(world.solids, bank), guide = createGuide(nav); let road = 0, bend = null; let S = rich(Object.assign(FRESH(), save.life || {})), job = null, chase = null, tab = 'temki', open = false, F = null, tf = 0, hintT = 0, shopLock = '', confirm = 0, way = 0, filled = false, live = 0;
  const cost = t => garage.cur === 'v09' ? Math.round(t.price * .4 / 1000) * 1000 : t.price;   // на девятку всё дешевле
  const poorFor = n => (n || 0) > 0 && n > S.m; // бесплатное доступно и в минусе
  const mods = () => (S.mods ||= {})[garage.cur] ||= {}; if (S.tune && Object.keys(S.tune).length) { S.mods = { e55: { ...S.tune }, e38: { ...S.tune }, ...S.mods }; S.tune = {}; }
  const keep = () => { save.life = S; store(); }, any = a => a[Math.random() * a.length | 0];
  const spots = {}; for (const k in PLACES) { const [n, x, z] = PLACES[k], q = nav.near(x, z, 3.2) || bank(x, z) > .1 ? nav.free(x, z) : [x, z]; spots[k] = { n, x: q[0], z: q[1] }; }
  const cops = createCops({ scene, solids: world.solids, nav, ground, bank, onHit: h => smash(h), say: t => toast(t, false) });
  const smash = h => { audio.crash(Math.min(1, h / 12)); if (h > 2.2) dmg.hit(car(), car().impact); runs.hit(h); };
  const traffic = createTraffic({ scene, nav, ground, solids: world.solids, onHit: (h, c) => { car().hit = Math.max(car().hit, Math.min(1, h / 12)); smash(h); if (h > 4 && !c.pol) { S.h = clamp(S.h + 2, 0, 100); } }, onHonk: c => audio.honk(clamp(1 - Math.hypot(c.x - car().x, c.z - car().z) / 60, .1, 1)) });
  const runs = createRuns({ scene, nav, ground, solids: world.solids, bank, traffic, onHit: h => smash(h), say: t => toast(t), ping: () => audio.ping() }), map = createMap($('map'), world.solids), people = createPeople(scene, ground); let route0 = [], sayT = 0;
  const voiced = (t, line) => { say(t.who, line); if (t.pax) audio.babble(PAX[t.pax].voice, line.length); };
  const say = (who, t) => { $('say').replaceChildren(el('b', '', who), el('span', '', t)); $('say').style.opacity = 1; sayT = 3 + t.length * .055; };

  // --- Точка и стрелки на снегу ---
  const gc = document.createElement('canvas'); gc.width = 4; gc.height = 64; { const g = gc.getContext('2d'), r = g.createLinearGradient(0, 0, 0, 64); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(1, 'rgba(255,255,255,.8)'); g.fillStyle = r; g.fillRect(0, 0, 4, 64); }
  const mark = new T.Group(), beamM = new T.MeshBasicMaterial({ map: new T.CanvasTexture(gc), color: '#ff7a2a', opacity: .38, transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, fog: false }), ringM = new T.MeshBasicMaterial({ color: '#ff7a2a', transparent: true, opacity: .85, depthWrite: false });
  mark.add(new T.Mesh(new T.CylinderGeometry(6, 6, 9, 40, 1, true).translate(0, 4.5, 0), beamM), new T.Mesh(new T.CylinderGeometry(.5, .5, 60, 10, 1, true).translate(0, 30, 0), beamM), new T.Mesh(new T.RingGeometry(5.6, 6, 48).rotateX(-Math.PI / 2).translate(0, .2, 0), ringM)); mark.visible = false; scene.add(mark);
  const NA = 9, ag = new T.BufferGeometry(); ag.setAttribute('position', new T.Float32BufferAttribute([-1.5, 0, 1.6, 0, 0, -1.6, 0, 0, .2, 1.5, 0, 1.6, 0, 0, .2, 0, 0, -1.6], 3)); const arrows = new T.InstancedMesh(ag, new T.MeshBasicMaterial({ color: '#ff8a3a', transparent: true, opacity: .9, side: T.DoubleSide, depthWrite: false }), NA); arrows.frustumCulled = false; arrows.visible = false; arrows.renderOrder = 2; scene.add(arrows); const o3 = new T.Object3D();
  function aim(k) { const p = typeof k === 'string' ? spots[k] : k; F = guide.set(p.x, p.z); mark.position.set(p.x, ground(p.x, p.z), p.z); mark.visible = true; tf = 9; }
  function unaim() { F = null; route0 = []; mark.visible = arrows.visible = false; }
  function route(c) {
    const fast = c.speed > 3, s = Math.sin(c.psi), k = Math.cos(c.psi), full = guide.route(c, ...(fast ? [(c.u * s + c.v * k) / c.speed, (-c.u * k + c.v * s) / c.speed] : [s, -k])); road = length(c, full); bend = turn(c, full);
    const w = resample(c, full, 10, NA + 1), pts = w.slice(0, NA), q = w[1] || w[0] || full[0] || [mark.position.x, mark.position.z]; way = Math.atan2(q[0] - c.x, -(q[1] - c.z));
    route0 = full; arrows.visible = pts.length > 0; for (let i = 0; i < NA; i++) { if (i < pts.length) { const [x, z] = pts[i], n = pts[i + 1] || w[w.length - 1], p = pts[i - 1] || [c.x, c.z], a = Math.atan2(n[0] - p[0], -(n[1] - p[1])); o3.position.set(x, ground(x, z) + .16, z); o3.rotation.set(0, -a, 0); o3.scale.setScalar(1.25); } else o3.scale.setScalar(0); o3.updateMatrix(); arrows.setMatrixAt(i, o3.matrix); } arrows.instanceMatrix.needsUpdate = true;
  }

  // --- Экран: всплывашки, карточка выбора, мобила ---
  const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt !== undefined) n.textContent = txt; return n; }, btn = (txt, sub, fn, cls = '') => { const b = el('button', 'opt ' + cls); b.append(el('b', '', txt)); if (sub) b.append(el('span', '', sub)); b.onclick = fn; return b; };
  let toastT = 0; function toast(t, good) { const n = $('toast'); n.textContent = t; n.className = good === undefined ? '' : good ? 'good' : 'bad'; n.style.opacity = 1; toastT = 3.6; }
  function card({ who, title, text, opts, tone }) { const c = $('card'); c.replaceChildren(); c.className = tone || ''; const body = el('div', 'body scroll'); if (who) body.append(el('i', 'who', who)); body.append(el('h2', '', title)); if (text) body.append(el('p', '', text)); const os = el('div', 'opts scroll'); os.append(...opts); c.append(body, os); $('phone').hidden = true; $('sheet').hidden = false; c.hidden = false; open = true; setMode(true); }
  function close() { $('sheet').hidden = true; $('card').hidden = $('phone').hidden = true; open = false; confirm = 0; setMode(false); keep(); hud(); }
  const effLine = e => [e.m ? (e.m > 0 ? '+' : '') + rub(e.m) : '', ...[['r', 'уважение'], ['s', 'совесть'], ['l', 'связи'], ['h', 'палево']].filter(([k]) => e[k]).map(([k, n]) => `${n} ${e[k] > 0 ? '+' : '−'}${Math.abs(e[k])}`)].filter(Boolean).join(', ');
  function apply(e, deal) { const m = amount(e), was = { ...S }; S.m += m; S.r = clamp(S.r + (e.r || 0), -100, 100); S.h = clamp(S.h + (e.h || 0), 0, 100); S.s = clamp(S.s + (e.s || 0), -100, 100); S.l = clamp(S.l + (e.l || 0), 0, 100); if (e.lose && deal) delete S.own[deal]; return { m, r: S.r - was.r, h: S.h - was.h, s: S.s - was.s, l: S.l - was.l }; }
  function result(kind, e, text, who, after) { const got = apply(e, after?.deal); const good = got.m > 0 || got.m === 0 && (got.s > 0 || got.r > 0); good ? audio.cash() : audio.fail(); S.log.unshift([who, got.m]); S.log.length = Math.min(S.log.length, 8); keep(); card({ who, title: got.m ? (got.m > 0 ? '+' : '') + rub(got.m) : good ? 'Красиво' : 'Мимо', text, tone: good ? 'good' : 'bad', opts: [btn('Ясно', effLine({ ...got, m: 0 }), () => { close(); after?.fn?.(); }, 'main')] }); }
  const ctx = () => ({ luck: S.luck > 0, late: job && job.left < 0, broken: job?.t?.clean ? dmg.st.total * 1.6 : dmg.st.total * .5, perf: job?.run?.perf });
  function choose(ev, c, done) { // общий экран выбора для темок, бизнеса и звонков
    return ev.opts.map(o => { const p = odds(o, S, c), poor = poorFor(o.need); const sub = poor ? `Не хватает лаве, нужно ${rub(o.need)}` : p.ok >= 1 ? 'Без риска' : `Выгорит ${pct(p.ok)}` + (p.cops ? `, мусора ${pct(p.cops)}` : ''); const b = btn(o.t, sub, () => { if (poor) return; done(o, roll(o, S, c)); }, p.cops > .25 ? 'hot' : ''); b.disabled = poor; return b; });
  }

  // --- Темка ---
  function refill(force) { const ok = TEMKI.filter(t => (t.rep || 0) <= Math.max(0, S.r) && !S.last.includes(t.id)); if (force) S.offers = []; S.offers = S.offers.filter(id => TEMKI.some(t => t.id === id)); while (S.offers.length < 5) { const q = ok.filter(t => !S.offers.includes(t.id)); if (!q.length) break; S.offers.push(any(q).id); }
    const by = id => TEMKI.find(t => t.id === id), free = S.offers.filter(id => !poorFor(by(id).cost)).length; for (let i = free; i < 2; i++) { const k = S.offers.findIndex(id => poorFor(by(id).cost)), q = TEMKI.filter(t => (t.rep || 0) <= Math.max(0, S.r) && !poorFor(t.cost) && !S.offers.includes(t.id)); if (k < 0 || !q.length) break; const fresh = q.filter(t => !S.last.includes(t.id)); S.offers[k] = any(fresh.length ? fresh : q).id; } }
  function take(t) { if (poorFor(t.cost)) return; if (meet.live) meet.close(); S.m -= t.cost || 0; S.offers = S.offers.filter(i => i !== t.id); S.last = [t.id, ...S.last].slice(0, 9); job = { t, leg: 0, left: 0, max: 0 }; aim(t.a); if (t.pax) { const p = spots[t.a], q = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [p.x + Math.sin(i * .785) * 4.6, p.z + Math.cos(i * .785) * 4.6]).find(w => !nav.near(w[0], w[1], .8)) || [p.x, p.z]; people.wait(t.pax, PAX[t.pax].look, ...q); } close(); toast(`Езжай: ${spots[t.a].n}`); }
  function drop() { job = null; unaim(); runs.stop(); people.gone(); people.out(); S.r = clamp(S.r - 3, -100, 100); toast('Слился. Уважение −3', false); close(); }
  function arrive() {
    if (job.go) { const p = job.go; job = null; unaim(); return shop(p, true); }
    const t = job.t, me = car(); if (!job.leg) { job.leg = 1; const R = job.run = runs.start(t.run, me, spots[t.b], (guide.set(spots[t.b].x, spots[t.b].z), length(me, guide.route(me))), t.pax); if (t.pax) people.seat(t.pax, PAX[t.pax].look, garage.model); job.max = job.left = Math.round(R.time * (t.fast || 1)); aim(R.point || t.b); audio.ping(); voiced(t, t.txt); toast(t.pax ? PAX[t.pax].tip : KIND[t.run][0]); return; }
    const c = ctx(), R = job.run; runs.stop(); audio.ping(); people.out(); const paid = R.mood ? fare(R.p, R.mood.v) : 0; if (paid) { S.m += paid; audio.cash(); keep(); } const why = [paid && `За дорогу заплатил: ${rub(paid)}.`, (R.mood ? `Пассажир ${R.mood.left}` : R.text) + (R.perf > .8 ? ', красавчик.' : R.perf < .3 ? ', это плохо.' : '.'), c.late && 'Опоздал: шансы −15%.', c.broken > .15 && (t.clean ? 'Тачка битая, люди морщатся.' : 'Приехал на битой, доверия меньше.'), c.luck && 'Шаурма греет: +10%.'].filter(Boolean).join(' '), d = Math.round((R.perf - .55) * 55);
    card({ who: `${t.n}. За езду ${d >= 0 ? '+' : '−'}${Math.abs(d)}% к шансам`, title: t.at, text: why, opts: way_out(choose(t, c, (o, r) => { S.luck = Math.max(0, S.luck - 1); S.done++; job = null; unaim(); refill(); if (r === 'cops') hunt(t.n, o.win); else result(r, ...(r === 'win' ? [boost(o.win[0], c.perf), o.win[1]] : o.lose), t.n); })) });
  }
  // Довёл пассажира: он вышел сам
  function bail() { const t = job.t, l = job.run.line || PAX[t.pax].say.bye[0]; job = null; unaim(); runs.stop(); people.out(); refill(); audio.babble(PAX[t.pax].voice, l.length); result('lose', { m: 0, r: -4 }, `«${l}» Дверь хлопнула. Денег не будет.`, t.who); }
  function way_out(b) { return b.some(x => !x.disabled) ? b : [...b, btn('Развести руками и уйти', 'Без лаве, уважение −3', () => drop(), 'main')]; }
  // Чисто проехал, заплатят больше
  const boost = (e, p) => { const m = amount(e); return m > 0 ? { ...e, m: Math.round(m * (.85 + .35 * p) / 500) * 500 } : { ...e, m }; };
  // --- Погоня ---
  const dark = v => { car().dark = v; $('lamp').setAttribute('aria-pressed', !v); $('lamp').textContent = v ? 'Фары off' : 'Фары'; }; $('lamp').onclick = () => lights(); const lights = () => { if (!chase) return; dark(!car().dark); audio.click?.(); };
  function hunt(who, win, deal, resume) {
    chase = { who, win, deal, resume }; if (deal) delete S.own[deal]; const lv = 1 + (S.h > 35) + (S.h > 70), go = () => { cops.start(car(), lv); hud(); }; audio.fail(); traffic.hidePatrols();
    if (resume) { toast(who, false); return go(); }
    card({ who, title: 'Мусора!', text: 'Уйдёшь, лаве твоё. Они бьют в бок и перекрывают улицы. Оторвись, заедь во двор и погаси фары: в темноте тебя почти не видно.', tone: 'cops', opts: [btn('Дёру!', 'Во двор, фары погасить и не дышать', () => { close(); go(); }, 'main')] });
  }
  function escaped() {
    cops.stop(); dark(false); audio.siren(0); const { who, win, deal, resume } = chase, lv = cops.level; chase = null; S.r = clamp(S.r + 3 + lv * 2, -100, 100); if (resume) { S.h = clamp(S.h + 6, 0, 100); audio.cash(); toast(job ? 'Ушёл! Темка ещё в силе' : 'Ушёл! Район гудит', true); if (job) aim(job.run?.point || (job.leg ? job.t.b : job.t?.a || job.go)); return; }
    const e = { ...win[0], m: Math.round(amount(win[0]) * (1 + lv * .1) / 500) * 500, h: (win[0].h || 0) + 8 }; delete e.lose; result('win', e, `Ушёл! ${win[1]}`, who);
  }
  function busted() {
    cops.stop(); dark(false); audio.siren(0); const { who, resume } = chase; chase = null; if (resume && job) { job = null; unaim(); runs.stop(); people.out(); } const fine = Math.max(5000, Math.round(S.m * .25 / 500) * 500), end = (e, t) => { result('lose', e, t, who, { fn: onRespawn }); };
    const p = clamp(.25 + S.l * .007, .1, .85); card({ who, title: 'Приняли', text: 'Руки на капот. Капот, кстати, холодный, неприятно.', tone: 'cops', opts: [
      btn(`Заплатить штраф ${rub(fine)}`, 'Без риска, палево спадёт', () => end({ m: -fine, h: -25 }, 'Квитанция, подпись, до свидания.')),
      btn('Позвонить нужным людям', `Выгорит ${pct(p)}, решают связи`, () => Math.random() < p ? end({ h: -15, l: -6 }, 'Трубку передали старшему. Старший извинился.') : end({ m: -fine * 1.6, h: -10, r: -3 }, 'Абонент недоступен. Штраф вырос.')),
      btn('Рассмешить сержанта', 'Выгорит 35%', () => Math.random() < .35 ? end({ r: 8, h: -20 }, 'Сержант вытер слёзы: «Езжай, клоун».') : end({ m: -fine * 1.3, r: -2, h: -15 }, 'Сержант не понял. Сержант вообще не из смешливых.'))] });
  }
  // --- Места: поесть, посидеть, починиться ---
  function shop(k, forced) {
    if (k === 'shaurma') card({ who: 'Шаурма 24', title: 'Чё, как обычно?', text: 'Шаурма даёт удачу: +10% к шансам на три темки.', opts: [btn('Двойная с сыром', rub(400), () => { if (S.m < 400) return toast('Нет даже на шаурму', false); S.m -= 400; S.luck = 3; S.r = clamp(S.r + 1, -100, 100); audio.cash(); close(); toast('Тепло пошло. Удача на 3 темки', true); }), btn('Потом', '', close)] });
    else if (k === 'chaihana') card({ who: 'Чайхана', title: 'Проходи, дорогой', text: 'Тут знакомятся с нужными людьми. Связи снижают шанс мусоров и помогают, когда приняли.', opts: [btn('Накрыть стол уважаемым', `${rub(9000)}, связи +10`, () => { if (S.m < 9000) return toast('Не хватает на стол', false); S.m -= 9000; S.l = clamp(S.l + 10, 0, 100); audio.cash(); close(); toast('Тебя запомнили. Связи +10', true); }), btn('Просто чай', `${rub(300)}, палево −4`, () => { if (S.m < 300) return toast('Нет даже на чай', false); S.m -= 300; S.h = clamp(S.h - 4, 0, 100); close(); toast('Посидел тихо. Палево −4', true); }), btn('Потом', '', close)] });
    else if (k === 'tuning') { tab = 'garazh'; phone(); }
  }
  const atTuning = () => { const c = car(), p = spots.tuning; return Math.hypot(c.x - p.x, c.z - p.z) < 14; };
  const fixPrice = () => Math.round(dmg.st.total * 38000 * (atTuning() ? 1 : 1.5) / 100) * 100;
  function applyTune() { const c = car(), q = mods(), ice = moods.icy ? q.ship ? .95 : moods.grip : moods.grip; c.tune = 1 + (q.chip ? .18 : 0) + (q.turbo ? .20 : 0); c.grip = (q.shiny ? 1.12 : 1) * ice; c.soft = q.low ? .55 : 1; dmg.armor = q.kuzov ? .58 : 1; garage.model.style(q); }
  const moods = createMoods(world, t => toast(t), () => { if (!duel.on) applyTune(); }), crowd = () => { for (let i = 0; i < 3; i++) audio.babble(120 + Math.random() * 170, 14); }, meet = createMeet({ scene, ground, nav, sound: crowd, say });
  // Сходка кончилась: кто первый, тому котёл
  function judge() { const p = meet.place, s = Math.round(meet.score), top = meet.rivals.map(r => `${r.n} ${r.s}`).join(', '); meet.close(); unaim(); const e = [{ m: 22000, r: 9, l: 2 }, { m: 10000, r: 5 }, { m: 4000, r: 2 }, { m: 0, r: -2 }][p - 1], t = [`Набил ${s}. Круг твой, котёл тоже. Дальше: ${top}.`, `Набил ${s}, второй. Соперники: ${top}.`, `Набил ${s}, третий. Соперники: ${top}.`, `Набил ${s}. Соперники: ${top}. Сказали приезжать на велосипеде.`][p - 1]; if (p < 4 && Math.random() < .3) hunt('Сходку накрыли', [e, t]); else result(p < 4 ? 'win' : 'lose', e, t, `Сходка, место ${p} из 4`); }
  const duel = createDuel({ scene, nav, ground, save, store, car, place, audio, traffic, which: () => garage.cur, names: garage.list, ui: { el, btn, card, close, toast, unaim }, lend: (i, then) => garage.lend(garage.list[i].id, then), fair(v) { dmg.fair = v; if (!v) garage.back(); if (v) { moods.set('night', true, true); if (meet.on) { meet.close(); unaim(); } car().soft = 1; } else applyTune(); }, reward() { S.m += 5000; S.r = clamp(S.r + 5, -100, 100); keep(); } });

  // --- Мобила ---
  const sv = d => `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`, ICON = { temki: sv('<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>'), dela: sv('<path d="M4 19V10M10 19V5M16 19v-7M21 19H3"/>'), inbox: sv('<path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>'), garazh: sv('<path d="M3 16v-4l2-5h14l2 5v4zM3 12h18M6 16v3M18 16v3"/>'), ya: sv('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>') };
  const TABS = [['temki', 'Темки'], ['dela', 'Вложения'], ['inbox', 'Звонки'], ['garazh', 'Гараж'], ['ya', 'Я']];
  function phone() {
    if (chase) return toast('Не до мобилы, тебя гонят!', false); if (duel.on) return duel.pause(); refill(); const p = $('phone'), old = p.querySelector('.list')?.scrollTop || 0, same = p.dataset.tab === tab && !p.hidden; p.dataset.tab = tab; p.replaceChildren(); $('card').hidden = true; $('sheet').hidden = false; p.hidden = false; open = true; setMode(true);
    const sb = el('div', 'sb'), now = new Date(); sb.append(el('b', '', `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`), el('span', '', 'ТемаТел  5G'), el('i', 'bat')); p.append(sb); const head = el('div', 'head'); head.append(el('b', 'cash', rub(S.m)), el('span', 'kto', kto(S))); const x = el('button', 'x', 'Закрыть'); x.onclick = close; head.append(x); const tabs = el('div', 'tabs'); for (const [id, n] of TABS) { const b = el('button', ''), ic = el('i', 'ic ' + id); ic.innerHTML = ICON[id]; if (id === 'inbox' && S.inbox.length) ic.append(el('u', '', String(S.inbox.length))); b.append(ic, el('span', '', n)); b.setAttribute('aria-pressed', id === tab); b.onclick = () => { tab = id; confirm = 0; phone(); }; tabs.append(b); }
    const L = el('div', 'list scroll'); p.append(head, tabs, L);
    const row = (title, side, text, foot, action) => { const r = el('div', 'row'), t = el('div', 'txt'), h = el('div', 'rh'); h.append(el('b', '', title), el('em', '', side || '')); t.append(h, el('p', '', text)); if (foot) t.append(el('small', '', foot)); r.append(t); if (action) r.append(action); L.append(r); return r; };
    const act = (t, fn, off, cls = '') => { const b = el('button', 'act ' + cls, t); b.onclick = fn; b.disabled = !!off; return b; };
    if (tab === 'temki') {
      if (!job) { row(`Погода: ${MOODS[moods.id].n.toLowerCase()}`, '', { night: 'Едется нормально.', storm: 'Мусора видят почти вдвое хуже.', dawn: 'Видно далеко. Тебя тоже.', ice: 'Держит на четверть хуже. Шипы из «Тюнинга» спасают.' }[moods.id]); row('Вызов другу', 'гонка', 'Проехал трассу, кинул ссылку, друг гонится за твоим призраком.', '', act('Выбрать', duel.menu)); for (const { r, won } of duel.list) row(`${r.name} бросил вызов`, won ? 'обогнал' : 'ждёт', `«${TRACKS[r.track].n}» за ${clockText(r.cs)}`, '', act(won ? 'Ещё раз' : 'Принять', () => duel.dare(r))); }
      if (job?.t) row(job.t.n, 'сейчас', job.leg ? job.t.at && `Везёшь: ${spots[job.t.b].n}` : `Забрать: ${spots[job.t.a].n}`, 'Бросишь, потеряешь уважение и вложенное', act('Слиться', drop, 0, 'dark'));
      else for (const id of S.offers) { const t = TEMKI.find(q => q.id === id), risk = Math.max(...t.opts.map(o => odds(o, S, {}).cops)), top = Math.max(...t.opts.map(o => Array.isArray(o.win[0].m) ? o.win[0].m[1] : o.win[0].m || 0)); row(t.n, `${NAME[t.run]}, ${t.kind}`, `${t.who}: «${t.txt}»`, [t.pax ? `за дорогу до ${rub(fare(PAX[t.pax], 1))}` : '', `${nav.free(spots[t.a].x, spots[t.a].z) ? Math.round(Math.hypot(spots[t.a].x - car().x, spots[t.a].z - car().z) / 10) * 10 : 0} м до товара`, t.cost ? `Вложить ${rub(t.cost)}` : 'Без вложений', `до ${rub(top)}`, risk ? `мусора до ${pct(risk)}` : 'мусорам неинтересно'].filter(Boolean).join(' · '), act('Беру', () => take(t), poorFor(t.cost))); }
      if (!job) L.append(act('Показать другие темки', () => { S.last = [...S.offers.slice(0, 3), ...S.last].slice(0, 12); refill(true); phone(); }, 0, 'wide'));
    } else if (tab === 'dela') for (const d of DELA) { const have = S.own[d.id], lock = (d.rep || 0) > S.r; row(d.n, have ? 'твоё' : rub(d.price), d.txt, [`+${rub(d.inc)} в день`, d.soul ? `совесть ${d.soul > 0 ? '+' : '−'}${Math.abs(d.soul)} в день` : '', d.heat ? `палево +${d.heat} в день` : '', lock ? `нужно уважение ${d.rep}` : ''].filter(Boolean).join(' · '), have ? act(confirm === d.id ? 'Точно?' : 'Продать', () => { if (confirm !== d.id) { confirm = d.id; return phone(); } confirm = 0; delete S.own[d.id]; S.inbox = S.inbox.filter(q => q.d !== d.id); S.m += Math.round(d.price * .6); audio.cash(); phone(); toast(`Продал за ${rub(d.price * .6)}`, true); }, 0, 'dark') : act('Вложиться', () => { S.m -= d.price; S.own[d.id] = 1; audio.cash(); keep(); phone(); toast(`${d.n}: теперь твоё`, true); }, d.price > S.m || lock)); }
    else if (tab === 'inbox') { if (!S.inbox.length) row('Тишина', '', 'Пропущенных нет. Даже мама не звонила.'); S.inbox.forEach((q, i) => { const e = find(q); if (e) row(e.who, q.d ? DELA.find(d => d.id === q.d).n : '', e.txt, '', act('Решить', () => answer(i))); }); }
    else if (tab === 'garazh') {
      const st = dmg.st.total, pr = fixPrice(); if (st > 0) { row('Ремонт', rub(pr), `Тачка убита на ${pct(st)}.`, atTuning() ? 'В «Тюнинге», по нормальной цене' : 'Выездной мастер, на треть дороже, чем в «Тюнинге». Можно в долг до 50 000', act('Чинить', () => { S.m -= pr; dmg.repair(); audio.cash(); api.onfix(); phone(); }, S.m - pr < -50000)); } else row('Ремонт', '', 'Тачка целая. Непривычно.');
      for (const q of garage.sorted) if (!garage.has(q.id)) row(q.n, rub(q.price), q.txt, S.m < q.price ? `Не хватает ${rub(q.price - S.m)}` : job ? 'Сначала закончи темку' : 'Лаве есть. Забирай', act('Купить', async e => { e.target.disabled = true; e.target.textContent = 'Оформляю…'; if (!await garage.buy(q.id)) return phone(); S.m -= q.price; S.r = clamp(S.r + 10, -100, 100); audio.cash(); keep(); api.hud(); phone(); toast(`${q.n} твой. Район уже знает`, true); }, S.m < q.price || !!job)); else row(q.n, q.id === garage.cur ? 'под тобой' : 'в гараже', q.txt, q.id !== garage.cur && job ? 'Сначала закончи темку' : '', q.id === garage.cur ? null : act('Пересесть', async e => { e.target.disabled = true; e.target.textContent = 'Подгоняю…'; await garage.pick(q.id); phone(); }, !!job));
      const q = mods(); for (const t of TUNE) { if (t.only && t.only !== garage.cur) continue; const price = cost(t), have = q[t.id], shut = t.need && !q[t.need]; row(t.n, have ? t.set ? t.set[have - 1][0] : 'стоит' : rub(price), t.txt, have ? '' : shut ? `Сначала «${TUNE.find(x => x.id === t.need).n}»` : atTuning() ? '' : 'Ставят только в «Тюнинге»', have ? t.set ? act('Сменить', () => { q[t.id] = have % t.set.length + 1; applyTune(); keep(); phone(); }, 0, 'dark') : null : act('Поставить', () => { S.m -= price; q[t.id] = 1; applyTune(); audio.cash(); keep(); phone(); }, shut || !atTuning() || S.m < price)); }
      if (!atTuning()) L.append(act('Показать дорогу в «Тюнинг»', () => go('tuning'), !!job, 'wide'));
    } else {
      const bar = (n, v, lo, t) => { const r = el('div', 'stat'), i = el('i'); i.style.width = pct(lo < 0 ? (v + 100) / 200 : v / 100); const w = el('u'); w.append(i); r.append(el('b', '', n), w, el('em', '', String(Math.round(v))), el('small', '', t)); L.append(r); };
      row(kto(S), `день ${S.day}`, `Темок закрыто: ${S.done}. ${S.luck ? `Удача ещё на ${S.luck}.` : 'Поешь шаурмы, шансы вырастут.'}`); bar('Уважение', S.r, -1, 'Открывает темки, чуть поднимает шансы'); bar('Совесть', S.s, -1, 'Решает, кем тебя запомнят'); bar('Связи', S.l, 0, 'Мусора реже, отмазаться легче'); bar('Палево', S.h, 0, 'Мусора чаще. Спадает со временем');
      const g = el('div', 'go'); for (const [k, n] of [['shaurma', 'Дорога к шаурме'], ['chaihana', 'Дорога в чайхану']]) g.append(act(n, () => go(k), !!job, 'dark')); g.append(act('Свой трек в радио', () => $('file').click(), 0, 'dark'), act('Вернуться на старт', () => { close(); onRespawn(); }, 0, 'dark'), act(confirm === 'new' ? 'Точно всё стереть?' : 'Начать жизнь заново', () => { if (confirm !== 'new') { confirm = 'new'; return phone(); } S = rich(FRESH()); if (meet.on) meet.close(); job = null; unaim(); runs.stop(); people.gone(); people.out(); dmg.repair(); api.onfix(); applyTune(); confirm = 0; api.onnew?.(); keep(); api.hud(); toast('Новая жизнь. Девятка и 15 000 в кармане', true); tab = 'temki'; phone(); }, 0, 'dark')); L.append(g);
    }
    if (same) L.scrollTop = old;
  }
  function go(k) { job = { go: k, leg: 0 }; aim(k); close(); toast(`Езжай: ${spots[k].n}`); }
  const find = q => q.d ? DELA.find(d => d.id === q.d)?.ev[q.i] : ZVONKI[q.i];
  function answer(i) { const q = S.inbox[i], e = find(q); card({ who: e.who, title: e.txt, text: '', opts: [...choose(e, { luck: false }, (o, r) => { S.inbox.splice(i, 1); if (r === 'cops') hunt(e.who, [{ ...o.win[0] }, o.win[1]], o.win[0].lose || o.lose[0].lose ? q.d : null); else result(r, ...(r === 'win' ? o.win : o.lose), e.who, { deal: q.d }); }), btn('Потом решу', '', () => { tab = 'inbox'; phone(); })] }); }
  // --- День прошёл ---
  function day() {
    S.day++; let sum = 0; for (const d of DELA) if (S.own[d.id]) { if (S.inbox.some(q => q.d === d.id)) continue; sum += d.inc; S.s = clamp(S.s + (d.soul || 0), -100, 100); S.h = clamp(S.h + (d.heat || 0), 0, 100); d.ev.some((e, i) => Math.random() < e.w && S.inbox.push({ d: d.id, i })); }
    const was = S.inbox.length; if (S.day > 2 && S.inbox.length < 4 && Math.random() < .28) { const i = Math.random() * ZVONKI.length | 0; if (!S.inbox.some(q => !q.d && q.i === i)) S.inbox.push({ i }); }
    S.m += sum; S.h = clamp(S.h - 3, 0, 100); const n = S.inbox.length; if (n > day.n) { audio.ping(); toast(`Звонит ${find(S.inbox[n - 1]).who}. Глянь мобилу`); } else if (sum) toast(`День ${S.day}. Дела принесли ${rub(sum)}`, true); day.n = n; keep(); void was;
  } day.n = S.inbox.length;

  // --- HUD ---
  const dirs = d => `${Math.max(10, Math.round(d / 10) * 10)} м` + (bend && bend[0] < 160 ? bend[0] < 18 ? `, ${bend[1]}` : `, ${bend[1]} через ${Math.max(10, Math.round(bend[0] / 10) * 10)}` : '');
  let shown = {}; const put = (id, t) => { if (shown[id] !== t) { shown[id] = t; $(id).textContent = t; } };
  function hud() {
    if (duel.on) { const c = car(), t = duel.text(), g = duel.gate; $('job').hidden = false; $('jobb').hidden = $('chase').hidden = true; $('jobr').hidden = false; put('jobn', t.n); put('jobd', dirs(road)); put('jobt', t.t); put('jobr', t.gap); $('jobt').classList.toggle('late', !!t.late); $('joba').style.transform = `rotate(${way - c.psi}rad)`; return; }
    put('cash', rub(S.m)); if (meet.on && !job && !chase) { const L = meet.live, c = car(), r = meet.rivals.find(q => q.s > meet.score) && [...meet.rivals].reverse().find(q => q.s > meet.score); $('job').hidden = false; $('chase').hidden = $('lamp').hidden = true; $('radio').hidden = false; $('jobr').hidden = $('jobb').hidden = !L; put('jobn', L ? 'Крути в кругу!' : 'Сходка на площади'); put('jobd', L ? `Место ${meet.place} из 4` : dirs(road)); put('jobt', `${Math.max(0, Math.ceil(meet.left))} сек`); $('jobt').classList.toggle('late', meet.left < 8); if (L) { put('jobr', r ? `${Math.round(meet.score)}. ${r.n}: ${r.s}` : `${Math.round(meet.score)}, ты первый`); $('jobb').firstChild.style.transform = `scaleX(${clamp(r ? meet.score / r.s : 1, 0, 1)})`; $('jobb').classList.remove('bad'); } $('joba').style.transform = `rotate(${L ? Math.atan2(meet.x - c.x, -(meet.z - c.z)) - c.psi : way - c.psi}rad)`; put('mob', S.inbox.length ? `Мобила ${S.inbox.length}` : 'Мобила'); return; } put('mob', S.inbox.length ? `Мобила ${S.inbox.length}` : 'Мобила'); $('mob').classList.toggle('ring', S.inbox.length > 0); const c = car(), J = $('job'), R = job?.run, t = job && (R?.point || (job.go ? spots[job.go] : spots[job.leg ? job.t.b : job.t.a]));
    J.hidden = !t || !!chase; if (t && !chase) { const d = F ? road : 0, near = Math.hypot(c.x - t.x, c.z - t.z) < 6.5; put('jobn', near && !(job.leg === 0 && job.t) && !R?.point ? 'Остановись в круге' : t.n); $('jobr').hidden = !R; if (R) { put('jobr', R.text); $('jobb').firstChild.style.transform = `scaleX(${clamp(R.bar, 0, 1)})`; $('jobb').classList.toggle('bad', !!R.bad); } $('jobb').hidden = !R; put('jobd', near ? '' : dirs(d)); put('jobt', job.leg ? job.left >= 0 ? `${Math.ceil(job.left)} сек` : 'опаздываешь' : ''); $('jobt').classList.toggle('late', !!job.leg && job.left < 8); $('joba').style.transform = `rotate(${way - c.psi}rad)`; }
    $('chase').hidden = !chase || !cops.on; $('lamp').hidden = $('chase').hidden; $('radio').hidden = !$('lamp').hidden; if (cops.on) put('stars', '★'.repeat(cops.level) + '☆'.repeat(4 - cops.level)); if (chase && cops.on) { const bad = cops.caught > .02; put('chn', bad ? 'Держат! Дави газ' : cops.seen ? 'Мусора видят тебя' : cops.lurk ? 'Затаился во дворе' : cops.met ? c.dark ? 'Потеряли, ныряй во двор' : 'Потеряли, гаси фары' : 'Мусора близко'); $('chb').style.transform = `scaleX(${bad ? cops.caught : cops.hidden})`; $('chase').classList.toggle('bad', bad); }
  }
  function update(dt, now) {
    if (duel.on) {
      const c = car(); if (toastT > 0 && (toastT -= dt * 3) <= 0) $('toast').style.opacity = 0; if (sayT > 0) { sayT = 0; $('say').style.opacity = 0; } api.miss = 0; duel.update(dt, c); if (!duel.on) return; const g = duel.gate; if (F !== duel.F) { F = guide.set(g.x, g.z, duel.F); mark.position.set(g.x, 0, g.z); mark.visible = false; tf = 9; }
      tf += dt; if (tf > .3) { tf = 0; route(c); } if ((hintT += dt) > .1) { hintT = 0; hud(); } map(c, { path: route0, target: g, rival: duel.ghost, cops: [] }); return;
    }
    const c = car(); S.t += dt; if (S.t > DAY && !chase) { S.t = 0; day(); } if (toastT > 0 && (toastT -= dt) <= 0) $('toast').style.opacity = 0;
    if (sayT > 0 && (sayT -= dt) <= 0) $('say').style.opacity = 0; people.update(dt, c); if (!filled) { filled = true; traffic.fill(c); } traffic.update(dt, c, [...cops.all, ...runs.cars]); api.miss = traffic.miss;
    moods.update(dt, runs.now?.type === 'race'); cops.clear = moods.now.sight;
    if (!meet.on && !chase && !job && (meet.wait -= dt) < 0) { meet.open(); aim(meet); audio.ping(); toast('Сходка на площади! Едь, пока не разогнали'); }
    if (meet.on) { meet.update(dt, c, h => { c.hit = Math.max(c.hit, Math.min(1, h / 12)); smash(h); }); if (chase) meet.close(); else if (!meet.live) { if (meet.left < 0) { meet.close(); if (!job) unaim(); toast('Сходка разъехалась без тебя', false); } else if (!job && Math.hypot(c.x - meet.x, c.z - meet.z) < 13) { meet.begin(S.r); unaim(); crowd(); toast('Круг твой! 45 секунд, пятаки дороже'); } else if (!job && !F) aim(meet); } else if (meet.left < 0) return judge(); }
    if (chase && cops.on) { cops.update(dt, c); audio.siren(clamp(1.1 - cops.near / 100, .08, 1)); if (cops.hidden >= 1) escaped(); else if (cops.caught >= 1) busted(); }
    else if (job) {
      const R = job.run; if (job.leg) { job.left -= dt; runs.update(dt, c, job.left); if (R.extra) { job.left = R.extra; R.extra = 0; } if (R.bail) return bail(); if (R.line) { voiced(job.t, R.line); R.line = null; } if (R.spotted) { R.spotted = false; hunt('Спалился!', null, null, true); return; } if (R.moved) { R.moved = false; aim(R.point || job.t.b); } if (R.over) return arrive(); }
      if (R?.point?.live && (live += dt) > .6) { live = 0; aim(R.point); } tf += dt; if (tf > .3) { tf = 0; route(c); } ringM.opacity = .6 + .3 * Math.sin(now / 200); const p = R?.point || spots[job.go || (job.leg ? job.t.b : job.t.a)], pick = job.t && !job.leg; if (R?.point?.live) mark.position.set(p.x, ground(p.x, p.z), p.z); if (!R?.point && R?.type !== 'sweep' && Math.hypot(c.x - p.x, c.z - p.z) < 6.5 && c.speed < (pick ? 9 : 2.5)) { shopLock = job.go || ''; arrive(); }
    } else if (!chase && meet.on && !meet.live) { tf += dt; if (tf > .3) { tf = 0; route(c); }
    } else if (!chase) { const k = ['shaurma', 'chaihana', 'tuning'].find(q => Math.hypot(c.x - spots[q].x, c.z - spots[q].z) < 7); if (!k) shopLock = ''; else if (c.speed < 1 && shopLock !== k) { shopLock = k; shop(k); } }
    if ((hintT += dt) > .1) { hintT = 0; hud(); } const R = runs.now; map(c, { path: chase ? null : route0, live: !!R?.point?.live, target: !chase && !job && meet.on ? meet : !chase && job && (R?.point || spots[job.go || (job.leg ? job.t.b : job.t.a)]), rival: runs.riv.on && !R?.done && runs.riv.c, dots: R?.type === 'sweep' ? R.h.filter(h => h[2]) : null, cops: cops.on ? cops.all : traffic.pats.filter(p => p.on), alarm: cops.on && cops.seen });
  }
  // Прокрутка пальцем: игра бывает повёрнута набок, родная прокрутка там путает оси
  let drag = null; const turned = () => $('game').style.transform !== '';
  $('sheet').addEventListener('pointerdown', e => { const s = e.target.closest('.scroll'); if (s) drag = { s, y: turned() ? -e.clientX : e.clientY, t: s.scrollTop, moved: false }; });
  addEventListener('pointermove', e => { if (!drag || e.pointerType === 'mouse' && !e.buttons) return; const d = (turned() ? -e.clientX : e.clientY) - drag.y; if (Math.abs(d) > 8) drag.moved = true; if (drag.moved) drag.s.scrollTop = drag.t - d; });
  addEventListener('pointerup', () => { const d = drag; setTimeout(() => { if (drag === d) drag = null; }, 0); }); addEventListener('pointercancel', () => { drag = null; });
  $('sheet').addEventListener('click', e => { if (drag?.moved) { e.stopPropagation(); e.preventDefault(); } }, true); $('sheet').addEventListener('wheel', e => { const s = e.target.closest('.scroll'); if (s) s.scrollTop += e.deltaY; }, { passive: true });
  $('mob').onclick = () => open ? close() : phone();
  const api = { moods, meet, lights, traffic, runs, toast, miss: 0, duel, drift: n => { runs.drift(n); duel.drift(n); meet.drift(n, car()); }, style(n) { if (n < 300 || duel.on) return; const m = Math.round(n / 10) * 5; S.m += m; if (n > 1500) S.r = clamp(S.r + 1, -100, 100); toast(`Зеваки скинулись: +${rub(m)}`, true); keep(); }, update, phone, close, hud, spots, nav, cops, applyTune, onfix() { }, garage() { tab = 'garazh'; phone(); }, toggle() { if (!open) phone(); else if (!$('phone').hidden) close(); }, get open() { return open; }, get chasing() { return !!chase; }, get busy() { return !!job || !!chase; }, get S() { return S; }, get job() { return job; }, take, hunt, day, answer, TEMKI };
  refill(); applyTune(); return api;
}
