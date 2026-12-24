// Вызов другу: короткая трасса, призрак соперника и ссылка, в которой лежит весь заезд
import * as T from 'three';
import { oneCar } from './cars.js';
import { encode, decode, at, splits, cleanName, clockText, STEP, MAXN } from './duelcode.js';
// Ворота всегда на середине квартала. Старт: [x, z, куда смотрит]
export const TRACKS = [
  { n: 'Кольцо у площадки', txt: 'Два круга, одни повороты', from: [0, 73, Math.PI / 2], gates: [[73, 0], [0, -73], [-73, 0], [0, 73], [73, 0], [0, -73], [-73, 0], [0, 73]] },
  { n: 'Змейка через рынок', txt: 'Влево, вправо и обратно', from: [0, 73, -Math.PI / 2], gates: [[-146, 73], [-219, 0], [-292, -73], [-365, -146], [-292, -219], [-219, -146], [-146, -73], [0, -73]] },
  { n: 'Через полгорода', txt: 'Длинная, есть где разогнаться', from: [0, 73, Math.PI / 2], gates: [[146, 73], [219, 146], [292, 219], [365, 146], [365, 0], [365, -146], [292, -219], [146, -219], [73, -146], [0, -73]] },
];
const RAD = 10, LIMIT = MAXN * STEP - 2, LINE = v => Math.abs((Math.abs(v) - 73) % 146) < 1;
export function createDuel({ scene, nav, ground, save, store, ui, car, place, which, names, audio, traffic, fair, lend, reward }) {
  const { el, btn, card, close, toast } = ui; let D = null; save.duels ||= []; save.duelBest ||= {};
  const best = i => { const r = decode(save.duelBest[i]); return r && r.track === i && splits(r, TRACKS[i].gates) ? r : null; };
  const valid = code => { const r = decode(code); return r && TRACKS[r.track] && splits(r, TRACKS[r.track].gates) ? r : null; };
  // --- Ворота и призрак ---
  const post = new T.BoxGeometry(.35, 5.4, .35), bar = new T.BoxGeometry(15.6, .7, .3), mk = (c, o) => { const g = new T.Group(), m = new T.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o }); for (const x of [-7.7, 7.7]) { const p = new T.Mesh(post, m); p.position.set(x, 2.7, 0); g.add(p); } const b = new T.Mesh(bar, m); b.position.y = 5.3; g.add(b); g.visible = false; scene.add(g); return g; };
  const near = mk('#ff7a2a', 1), far = mk('#ff7a2a', .35), ghost = oneCar('sedan', '#7cc4ff'), gm = new T.MeshBasicMaterial({ color: '#7cc4ff', transparent: true, opacity: .4 }); ghost.children.slice(3).forEach(o => ghost.remove(o)); ghost.children.forEach(o => { o.material = gm; o.renderOrder = 3; }); scene.add(ghost);
  const tc = document.createElement('canvas'); tc.width = 256; tc.height = 64; const tt = new T.CanvasTexture(tc), tag = new T.Sprite(new T.SpriteMaterial({ map: tt, transparent: true, depthWrite: false })); tag.position.y = 2.3; tag.scale.set(3.6, .9, 1); tag.renderOrder = 4; ghost.add(tag);
  const label = s => { const g = tc.getContext('2d'); g.clearRect(0, 0, 256, 64); g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = '#07070b'; g.fillStyle = '#cfe8ff'; g.strokeText(s, 128, 32, 244); g.fillText(s, 128, 32, 244); tt.needsUpdate = true; };
  const put = (m, q, last) => { m.visible = !!q; if (!q) return; m.position.set(q[0], ground(q[0], q[1]), q[1]); m.rotation.y = LINE(q[0]) ? 0 : Math.PI / 2; m.children[0].material.color.set(last ? '#ffffff' : '#ff7a2a'); };
  const gates = () => { const G = D.t.gates; put(near, G[D.g], D.g === G.length - 1); put(far, G[D.g + 1], D.g + 1 === G.length - 1); };
  // --- Заезд ---
  function start(i, rival) { if (rival && lend(rival.car, () => start(i, rival))) return;
    const t = TRACKS[i], f = rival || best(i); if (!D) traffic.empty(true); fair(true); place(...t.from);
    D = { i, t, g: 0, time: 0, wait: 3, say: 4, path: [], pts: 0, rival: rival || null, foe: f, cut: f && splits(f, t.gates), gap: null, F: D?.i === i ? D.F : t.gates.map(q => nav.field(...q)) };
    ghost.visible = !!f; if (f) { label(rival ? f.name : 'Твой рекорд'); ghostAt(0); } gates(); close();
  }
  function stop() { if (!D) return; D = null; near.visible = far.visible = ghost.visible = false; const c = car(); c.u = c.v = c.r = c.wr = c.wf = 0; fair(false); traffic.empty(false, c); ui.unaim(); }
  const gp = {}; function ghostAt(t) { at(D.foe.path, t, gp); ghost.position.set(gp.x, ground(gp.x, gp.z), gp.z); ghost.rotation.y = -gp.psi; const c = car(), d = Math.hypot(gp.x - c.x, gp.z - c.z); gm.opacity = Math.max(.08, Math.min(.62, (d - 1.5) * .15)); tag.material.opacity = Math.max(0, Math.min(1, (d - 3) / 3)); }
  function update(dt, c) {
    if (D.wait > 0) { D.wait -= dt; const n = Math.ceil(D.wait); if (n < D.say) { D.say = n; audio.ping(); toast(n > 0 ? String(n) : 'Погнали!'); } if (D.wait > 0) return; D.path.push([c.x, c.z, c.psi]); }
    D.time += dt; while (D.path.length < MAXN - 1 && D.time >= D.path.length * STEP) D.path.push([c.x, c.z, c.psi]); if (D.foe) ghostAt(D.time);
    const q = D.t.gates[D.g]; if (Math.hypot(c.x - q[0], c.z - q[1]) < RAD) { if (D.cut) D.gap = D.time - D.cut[D.g]; D.g++; audio.ping(); if (D.g === D.t.gates.length) return finish(c); gates(); }
    if (D.time > LIMIT) { const { i, rival } = D; stop(); card({ who: TRACKS[i].n, title: 'Слишком долго', text: 'За две минуты надо успеть. Попробуй ещё раз.', tone: 'bad', opts: [btn('Ещё раз', '', () => start(i, rival), 'main'), btn('Хватит', '', close)] }); }
  }
  function finish(c) {
    const { i, rival, foe } = D, cs = Math.round(D.time * 100), run = { track: i, car: names.findIndex(n => n.id === which()), cs, pts: D.pts, name: save.nick || 'Темщик', path: [...D.path, [c.x, c.z, c.psi]] }; stop();
    const old = best(i), rec = !old || cs < old.cs; if (rec) save.duelBest[i] = encode(run); const win = rival && cs < rival.cs, first = win && !save.duels.find(d => d.code === rival.code)?.won; if (first) { const d = save.duels.find(d => d.code === rival.code); if (d) d.won = 1; reward(); } store(); win || !rival && rec ? audio.cash() : rival ? audio.fail() : audio.ping();
    const gap = foe && clockText(Math.abs(foe.cs - cs)), title = clockText(cs) + (cs < 6000 ? ' сек' : ''), text = [rival ? win ? `Сделал! ${rival.name} сзади на ${gap}.` : cs === rival.cs ? `Ровно как ${rival.name}. Так не бывает.` : `${rival.name} быстрее на ${gap}.` : foe ? rec ? `Новый рекорд, быстрее на ${gap}.` : `До рекорда ${gap}.` : 'Первый заезд, есть с чем сравнивать.', `Очки за занос: ${Math.round(run.pts)}${rival ? `, у соперника ${rival.pts}` : ''}.`, first && 'Уважение +5, лаве +5 000 ₽.'].filter(Boolean).join(' ');
    const b = btn(rival ? win ? 'Кинуть ему ответку' : 'Всё равно кинуть свой заезд' : 'Кинуть вызов другу', 'Ссылка с твоим призраком', () => share(run, win ? rival : null, b), rival && !win ? '' : 'main'), again = btn('Ещё раз', '', () => start(i, rival), rival && !win ? 'main' : '');
    card({ who: TRACKS[i].n, title, text, tone: win || !rival && rec ? 'good' : rival ? 'bad' : '', opts: [...(rival && !win ? [again, b] : [b, again]), btn('Хватит', '', close)] });
    const l = el('label', 'nick', 'Твоё имя в вызове'), n = el('input'); Object.assign(n, { type: 'text', value: save.nick || '', placeholder: 'Темщик', maxLength: 14, autocomplete: 'off', enterKeyHint: 'done' }); n.oninput = () => { save.nick = cleanName(n.value); run.name = save.nick || 'Темщик'; if (rec) save.duelBest[i] = encode(run); store(); }; n.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') n.blur(); }; n.onblur = () => scrollTo(0, 0); l.append(n); document.querySelector('#card .body').append(l);
  }
  // На телефоне системное «Поделиться», на компе ссылка в буфер
  const link = run => `${location.origin}${location.pathname}#d=${encode(run)}`;
  async function share(run, beat, b) {
    const url = link(run), text = `${beat ? 'Я тебя сделал' : 'Попробуй обогнать'}: «${TRACKS[run.track].n}» за ${clockText(run.cs)}. Темщик`, sub = t => { b.lastChild.textContent = t; };
    if (navigator.share && matchMedia('(pointer:coarse)').matches) try { await navigator.share({ text, url }); return sub('Отправлено'); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); sub('Скопировано, вставь другу в чат'); } catch { sub('Скопируй ссылку слева'); const a = el('textarea', 'link'); a.readOnly = true; a.value = url; document.querySelector('#card .link')?.remove(); document.querySelector('#card .body').append(a); a.select(); }
  }
  // --- Экраны ---
  function menu() { card({ who: 'Вызов другу', title: 'Выбирай трассу', text: 'Проедешь, кинешь ссылку, и друг погонится за твоим призраком. Машины заводские, улицы пустые, всё честно.', opts: [...TRACKS.map((t, i) => { const r = best(i); return btn(t.n, r ? `Твой рекорд ${clockText(r.cs)}` : t.txt, () => start(i), i ? '' : 'main'); }), btn('Потом', '', close)] }); }
  function dare(r) { const t = TRACKS[r.track], m = best(r.track); card({ who: `${r.name} бросил вызов`, title: `${clockText(r.cs)}, «${t.n}»`, text: `Едет на ${names[r.car].n}, очки за занос: ${r.pts}. ${m ? `Твой рекорд здесь ${clockText(m.cs)}. ` : ''}Гонись за голубым призраком через оранжевые ворота.`, opts: [btn('Принять вызов', 'Машины у обоих одинаковые, заводские', () => start(r.track, r), 'main'), btn('Потом', 'Останется в мобиле, в «Темках»', close)] }); }
  function pause() { const { i, rival } = D; card({ who: D.t.n, title: 'Пауза', text: 'Время стоит.', opts: [btn('Дальше', '', close, 'main'), btn('Заново', '', () => start(i, rival)), btn('Бросить заезд', '', () => { stop(); close(); })] }); }
  // Вызов из адреса: сохраняем и чистим адрес, чтобы потом не всплывал
  function fromLink() { const m = location.hash.match(/^#d=(.*)$/); if (!m) return null; try { history.replaceState(null, '', location.pathname + location.search); } catch { } const r = valid(m[1]); if (!r) return { bad: true }; if (!save.duels.some(d => d.code === r.code)) { save.duels.unshift({ code: r.code }); save.duels.length = Math.min(4, save.duels.length); store(); } return r; }
  const text = () => { const G = D.t.gates, s = D.gap; return { n: D.g === G.length - 1 ? 'Финиш' : `Ворота ${D.g + 1} из ${G.length}`, t: clockText(D.time * 100).slice(0, -1), gap: D.foe ? s === null ? D.rival ? `Гонишь за: ${D.rival.name}` : 'Гонишь за рекордом' : `${s < 0 ? 'Впереди' : 'Отстаёшь'} на ${Math.abs(s).toFixed(1).replace('.', ',')}` : 'Едешь первый раз' , late: s > 0 }; };
  return { start, stop, update, menu, dare, pause, fromLink, text, link, valid, get list() { return save.duels.map(d => ({ r: valid(d.code), won: d.won })).filter(d => d.r); }, restart() { start(D.i, D.rival); }, drift(n) { if (D && D.wait <= 0) D.pts += n; }, get on() { return !!D; }, get wait() { return !!D && D.wait > 0; }, get D() { return D; }, get F() { return D.F[D.g]; }, get gate() { const q = D.t.gates[D.g]; return { x: q[0], z: q[1] }; }, get ghost() { return D?.foe && D.wait <= 0 ? gp : null; } };
}
