// Руление наклоном: телефон крутят, как руль. Считаем, куда смотрит верх мира относительно экрана.
const RAD = Math.PI / 180, FULL = 34, DEAD = 1.5;
const NO_APP = 'Здесь датчики закрыты. Открой ссылку в Safari или Chrome, не в приложении Claude.';
// want: человек выбрал наклон (помним между перезагрузками), say: показать, что происходит
export function createTilt({ turned, want, setWant, say, show }) {
  let seen = 0, on = false, busy = false, value = 0, perms = null, state = ''; const E = window.DeviceOrientationEvent, Mo = window.DeviceMotionEvent, ask = Mo?.requestPermission || E?.requestPermission;
  const wait = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
  const look = async () => { try { state = String(await perms?.state?.('motion') ?? ''); } catch { state = ''; } return state; };
  const hear = e => {
    if (e.beta == null || e.gamma == null) return; seen = performance.now(); const b = e.beta * RAD, g = e.gamma * RAD, ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b), o = (screen.orientation?.angle ?? window.orientation ?? 0) * RAD;
    let x = ux * Math.cos(o) - uy * Math.sin(o), y = ux * Math.sin(o) + uy * Math.cos(o); if (turned()) [x, y] = [-y, x]; if (Math.hypot(x, y) < .2) return;
    const a = Math.atan2(-x, y) / RAD, k = Math.max(0, Math.abs(a) - DEAD) / (FULL - DEAD), w = Math.abs(a) > 120 ? 0 : Math.sign(a) * Math.min(1, k); value += (w - value) * .45;
  };
  async function listen() {
    seen = 0; removeEventListener('deviceorientation', hear); addEventListener('deviceorientation', hear); for (let i = 0; i < 20 && !seen; i++) await new Promise(r => setTimeout(r, 100));
    on = !!seen; if (!on) removeEventListener('deviceorientation', hear); return on;
  }
  const api = {
    possible: ('tilt' in document.documentElement.dataset || !/claude/.test(location.hostname)) && !!E && matchMedia('(pointer:coarse)').matches, get on() { return on; }, get busy() { return busy; }, get value() { return on && performance.now() - seen < 600 ? value : 0; },
    // Звать прямо из касания. Айфон отвечает только на запрос, сделанный сразу, поэтому до него нет ни одного await
    async start() {
      if (on || busy) return on; busy = true; setWant(true); show();
      try {
        const need = perms && state !== 'granted' && state !== 'unavailable';
        if (need) {
          say('Разреши игре датчики движения. Страница перезагрузится, это нормально.'); await wait(perms.request(['motion']), 60000); await look();
          if (state === 'denied') { say('Доступ запрещён. Его можно вернуть в меню страницы, пункт Permissions.'); return false; }
          if (ask) { say('Почти готово. Нажми «Наклоном телефона» ещё раз.'); return false; }
        } else if (ask) {
          const r = Mo?.requestPermission ? Mo.requestPermission() : E.requestPermission(); say('Телефон спросит доступ к движению, нажми «Разрешить».'); if (await wait(r, 60000) !== 'granted') { if (await listen()) { say('Наклон работает. Крути телефон, как руль.'); return true; } say('Телефон не дал доступ. Закрой вкладку, открой ссылку заново и нажми «Разрешить».'); return false; }
        }
        say('Слушаю датчик…'); if (await listen()) { say('Наклон работает. Держи телефон горизонтально и крути, как руль.'); return true; } say(state === 'unavailable' ? NO_APP : 'Датчик молчит. ' + NO_APP); return false;
      } catch (e) { say(e?.message === 'timeout' ? 'Ответа на запрос доступа нет. Нажми ещё раз.' : NO_APP + ' (' + (e?.name || 'ошибка') + ')'); return false; } finally { busy = false; show(); }
    },
    stop() { on = false; value = 0; setWant(false); removeEventListener('deviceorientation', hear); say(''); show(); },
    // После перезагрузки: где разрешать больше нечего, включаем сами, на айфоне просим одно касание
    async resume() {
      try { perms = await wait(window.claude?.use?.('permissions') ?? null, 8000); } catch { perms = null; } await look(); if (!want() || on || busy) return;
      if (ask) say('Наклон выбран. Нажми «Погнали» и разреши доступ к движению.'); else if (!perms || state === 'granted') { if (await listen()) say('Наклон работает. Держи телефон горизонтально и крути, как руль.'); show(); }
    },
  };
  return api;
}
