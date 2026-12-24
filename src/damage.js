// Повреждения: вмятины по точкам кузова, отлетающие бамперы, капот, стёкла, фары.
// Всё считается один раз в момент удара, между ударами почти бесплатно.
// Оси кузова: x вправо, y вверх, z назад (нос в минусе).
import * as T from 'three';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SOFT = new Set(['paint', 'primer', 'black', 'chrome', 'reflector', 'head', 'lens', 'amber', 'tail', 'taillens', 'rev', 'logo']), INNER = new Set(['plastic', 'mats', 'door']);   // обшивка мнётся чуть сильнее, чтобы не торчала сквозь металл

export function createDamage({ scene, model, ground, sound }) {
  const { body, N, parts, M, dim } = model, meshes = [];
  for (const k in N) { const [part, m1] = k.split('~'), mat = m1 || k, inner = INNER.has(k); if (!inner && (!m1 || !SOFT.has(mat))) continue; const g = N[k].geometry, n = g.attributes.position.count; const nf = new Float32Array(n * 3); for (let i = 0; i < n; i++) { nf[i * 3] = g.attributes.normal.getX(i); nf[i * 3 + 1] = g.attributes.normal.getY(i); nf[i * 3 + 2] = g.attributes.normal.getZ(i); } g.setAttribute('normal', new T.BufferAttribute(nf, 3)); if (mat === 'paint') g.setAttribute('dmg', new T.BufferAttribute(new Float32Array(n), 1)); g.computeBoundingBox(); g.boundingSphere.radius += .5; meshes.push({ k, part, mat, g, inner: inner || mat === 'black' && !dim.trim, p0: g.attributes.position.array.slice(), n0: nf.slice(), box: g.boundingBox.clone() }); }

  // --- Поле смятия ---
  // Плоскость удара вдавливает металл, дальше вглубь сдвиг затухает. Стена мнёт широко, столб узко.
  function field(h) {
    const { cx, cz, dx, dz, A, pole, s } = h, L = .30, frontal = Math.abs(dz) > .7;
    return (x, y, z, o) => {
      const rx = x - cx, rz = z - cz, t = rx * dx + rz * dz, lat = Math.abs(-rx * dz + rz * dx);
      let w = pole ? Math.exp(-lat * lat / .11) + .22 * Math.exp(-lat * lat / .6) : 1 - .75 * step(.55, 1.15, lat);
      w *= 1 - .75 * step(.95, 1.4, y); const f = A * w * (t < 0 ? 1 : Math.exp(-t / L)); if (f < .0015) { o[0] = o[1] = o[2] = 0; return; }
      const n = Math.sin(x * 13 + s) * Math.sin(y * 17 + s * 2.1) * Math.sin(z * 12 + s * .7), m = Math.sin(x * 5.3 - s) * Math.cos(z * 6.1 + s) , q = f * (1 + .30 * n + .22 * m);
      o[0] = dx * q + f * .16 * m; o[2] = dz * q + f * .12 * n;
      o[1] = frontal ? A * w * .30 * step(.70, .85, y) * Math.exp(-(((t - .42) / .20) ** 2)) - f * .10 * (1 - step(.3, .6, y)) + f * .14 * n : f * .14 * n;   // капот встаёт домиком
    };
  }
  // Вмятина считается порциями по паре миллисекунд за кадр: иначе каждое касание даёт рывок
  const o = [0, 0, 0], e = [0, 0, 0], jobs = [];
  function work(ms) { const end = performance.now() + ms; while (jobs.length) { if (jobs[0].next().done) jobs.shift(); if (performance.now() > end) break; } }
  function dent(h) { if (jobs.length > 3) work(6); jobs.push(press(h)); }
  function* press(h) {
    const F = field(h), R = 1.35;
    for (const m of meshes) {
      const P = parts[m.part]; if (P?.off) continue; const b = m.box; if (h.cx < b.min.x - R || h.cx > b.max.x + R || h.cz < b.min.z - R || h.cz > b.max.z + R) continue;
      const p = m.g.attributes.position.array, n = m.g.attributes.normal.array, d = m.g.attributes.dmg?.array; let any = false;
      for (let i = 0; i < p.length; i += 3) {
        if (i % 2400 === 2397) yield;
        const x = p[i], y = p[i + 1], z = p[i + 2]; if ((x - h.cx) * h.dx + (z - h.cz) * h.dz > 1.7) continue; if (m.inner && Math.abs(x) < .5 && Math.abs(z) < 1) continue; F(x, y, z, o); if (!o[0] && !o[1] && !o[2]) continue; any = true;
        const nx = n[i], ny = n[i + 1], nz = n[i + 2], dot = o[0] * nx + o[1] * ny + o[2] * nz, E = .012;
        F(x + E, y, z, e); const gx = (e[0] * nx + e[1] * ny + e[2] * nz - dot) / E; F(x, y + E, z, e); const gy = (e[0] * nx + e[1] * ny + e[2] * nz - dot) / E; F(x, y, z + E, e); const gz = (e[0] * nx + e[1] * ny + e[2] * nz - dot) / E;
        let ax = nx - gx, ay = ny - gy, az = nz - gz; const l = Math.hypot(ax, ay, az) || 1; n[i] = ax / l; n[i + 1] = ay / l; n[i + 2] = az / l;
        // Предел: морду и корму мнёт сильно, двери до салона, крылья не лезут в колёса
        const X = m.p0[i], Y = m.p0[i + 1], Z = m.p0[i + 2], end = step(1.05, 1.75, Math.abs(Z)), wheel = 1 - step(.30, .46, Math.abs(Math.abs(Z) - dim.axle));
        const ov = m.inner ? 1.3 : 1, ad = m.inner ? .035 : 0, mx = x + o[0] * ov, my = y + o[1] - Y, mz = z + o[2] * ov - Z, lx = ad + (.10 + .20 * end) * (1 - .72 * wheel * (1 - step(.80, 1.0, Y))), lz = ad * end + .04 + .34 * end;
        p[i] = X + clamp(mx - X, -lx, lx); p[i + 1] = Y + clamp(my, -.12, .17); p[i + 2] = Z + clamp(mz, -lz, lz);
        if (d) d[i / 3] = Math.min(1, d[i / 3] + Math.hypot(o[0], o[1], o[2]) * 5);
      }
      if (any) { m.g.attributes.position.needsUpdate = m.g.attributes.normal.needsUpdate = true; if (d) m.g.attributes.dmg.needsUpdate = true; } yield;
    }
  }

  // --- Осколки ---
  const SN = 150, sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute([-.016, -.010, 0, .018, -.006, 0, -.002, .017, 0], 3)); sg.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  const shards = new T.InstancedMesh(sg, new T.MeshStandardMaterial({ color: '#b8cbd8', roughness: .05, metalness: .5, emissive: '#93a9ba', emissiveIntensity: .35, side: T.DoubleSide }), SN); shards.frustumCulled = false; shards.visible = false; scene.add(shards);
  const S = Array.from({ length: SN }, () => ({ l: 0, p: new T.Vector3(0, -9, 0), v: new T.Vector3(), q: new T.Quaternion(), w: new T.Vector3(), s: 1 })), dq = new T.Quaternion(), mt = new T.Matrix4(), sc = new T.Vector3(); let si = 0, live = 0;
  function burst(n, x, y, z, rx, rz, vel) { body.updateWorldMatrix(true, false); for (let i = 0; i < n; i++) { const a = S[si++ % SN]; a.l = 9 + Math.random() * 4; a.p.set(x + (Math.random() - .5) * rx, y + (Math.random() - .5) * .25, z + (Math.random() - .5) * rz); body.localToWorld(a.p); a.v.set((Math.random() - .5) * 3.4, Math.random() * 2.4, (Math.random() - .5) * 3.4).addScaledVector(vel, .55); a.w.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(24); a.q.setFromEuler(new T.Euler(Math.random() * 6, Math.random() * 6, 0)); a.s = .6 + Math.random() * 1.5; } live = 13; shards.visible = true; }

  // --- Состояние ---
  const st = {}; const fresh = () => Object.assign(st, { front: 0, rear: 0, side: [0, 0], crack: 0, lamp: { hl: 1, hr: 1, tl: 1, tr: 1 }, glass: {}, pull: 0, total: 0, popH: 0, popT: 0 }); fresh();
  const cracks = [0, 1].map(k => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); const t = new T.CanvasTexture(c); t.anisotropy = 4; return { g, t }; });
  const wind = N['wind~glass'].geometry; { const p = wind.attributes.position, b = wind.boundingBox, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - b.min.x) / (b.max.x - b.min.x); uv[i * 2 + 1] = (p.getY(i) - b.min.y) / (b.max.y - b.min.y); } wind.setAttribute('uv', new T.BufferAttribute(uv, 2)); }
  const crackM = new T.Mesh(wind, new T.MeshBasicMaterial({ map: cracks[0].t, transparent: true, depthWrite: false, side: T.DoubleSide, color: '#b9c6d6', opacity: .75 })); crackM.material.forceSinglePass = true; crackM.renderOrder = 4; crackM.visible = false; crackM.layers.set(1); body.add(crackM);
  function crack(u, v, big) {
    const { g, t } = cracks[0], X = u * 1024, Y = (1 - v) * 512; g.lineCap = 'round'; g.strokeStyle = '#fff'; const rays = big ? 26 : 15, R = big ? 620 : 300, ends = [];
    for (let i = 0; i < rays; i++) { let a = (i + Math.random() * .7) / rays * 6.283, x = X, y = Y, l = R * (.35 + Math.random() * .75), pts = [[x, y]]; const n = 9; for (let j = 0; j < n; j++) { a += (Math.random() - .5) * .28; x += Math.cos(a) * l / n; y += Math.sin(a) * l / n; pts.push([x, y]); } for (let j = 1; j <= n; j++) { g.globalAlpha = .95 * (1 - j / n * .6); g.lineWidth = (big ? 3 : 2.4) * (1 - j / n * .65); g.beginPath(); g.moveTo(...pts[j - 1]); g.lineTo(...pts[j]); g.stroke(); } ends.push(pts); }
    for (let j = 1; j < (big ? 7 : 5); j++) for (let i = 0; i < rays; i++) if (Math.random() < .72) { g.globalAlpha = .7 - j * .07; g.lineWidth = 1.5; g.beginPath(); g.moveTo(...ends[i][j]); g.lineTo(...ends[(i + 1) % rays][j]); g.stroke(); }
    const r = g.createRadialGradient(X, Y, 0, X, Y, big ? 70 : 38); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = 1; g.fillStyle = r; g.fillRect(X - 80, Y - 80, 160, 160); t.needsUpdate = true; crackM.visible = true; st.crack = big ? 2 : 1;
  }
  const vel = new T.Vector3(); let events = 0, lastT = -1e9, lastV = 0;
  function shatter(k) { const m = N[k + '~glass']; if (st.glass[k]) return; st.glass[k] = 1; m.visible = false; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; burst(k === 'gb' ? 46 : 28, (b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2, b.max.x - b.min.x, b.max.z - b.min.z, vel); events |= 2; }
  function lampOut(k) { if (!st.lamp[k]) return; st.lamp[k] = 0; events |= 2; const front = k[0] === 'h', x = k[1] === 'l' ? -.6 : .6; if (front) { N[k + '~lens'].visible = N[k + '~head'].visible = false; } else { if (N[k + '~taillens']) N[k + '~taillens'].visible = false; N[k + '~tail'].material = M.tailOff; N[k + '~rev'].visible = false; } burst(12, x, front ? .68 : .84, front ? dim.nose + .14 : dim.tail - .18, .25, .15, vel); }

  // --- Бамперы: болтается, потом отлетает ---
  const loose = []; const V = new T.Vector3(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), nq = new T.Quaternion(), fw = new T.Vector3();
  function setPivot(P, x, y, z) { P.g.position.set(x, y, z); P.in.position.set(-x, -y, -z); }
  function hang(P, side) { if (P.off || P.hang) return; P.hang = side; setPivot(P, side * .78, .55, P.z * .80); P.drop = 0; P.dv = 0; events |= 4; }
  function detach(P, kick) {
    if (P.off) return; P.off = true; P.hang = 0; body.updateWorldMatrix(true, true); const m = P.g.matrixWorld.clone().multiply(mt.makeTranslation(P.c.x - P.g.position.x, P.c.y - P.g.position.y, P.c.z - P.g.position.z));
    scene.add(P.g); setPivot(P, P.c.x, P.c.y, P.c.z); m.decompose(P.g.position, P.g.quaternion, sc); P.g.traverse(q => { if (q.isMesh) q.layers.set(0); }); P.v = vel.clone().multiplyScalar(.75).add(new T.Vector3((Math.random() - .5) * 2, 1.6 + Math.random() * 1.6, (Math.random() - .5) * 2)).add(kick); P.w = new T.Vector3(Math.random() * 3 - 1.5, Math.random() * 6 - 3, Math.random() * 3 - 1.5); P.rest = 0; loose.push(P); events |= 4;
  }

  // Удар: c.impact приходит из физики
  function hit(c, im) {
    const v = im.v, now = performance.now(); if (v < 2.2 || now - lastT < 160 && v < lastV * 1.3) return; lastT = now; lastV = v;   // трение о стену не должно мять каждый кадр
    const sn = Math.sin(c.psi), cs = Math.cos(c.psi); vel.set(c.u * sn + c.v * cs, 0, -c.u * cs + c.v * sn); events = 0;
    const cx = clamp(im.right, -dim.hw, dim.hw), cz = clamp(-im.fwd, dim.nose, dim.tail), dx = im.nv, dz = -im.nu, k = (v - 2) * api.armor, A = Math.min(.27, .018 + k * .0185) * (im.pole ? 1.15 : 1); dent({ cx, cz, dx, dz, A, pole: im.pole, s: Math.random() * 6 });
    st.total = Math.min(1, st.total + k * .035); const s = cx < 0 ? 0 : 1, frontal = dz > .6, back = dz < -.6;
    if (frontal) {
      st.front += k; for (const q of ['hl', 'hr']) { const lat = Math.abs(cx - (q === 'hl' ? -.6 : .6)); if (k > (im.pole ? (lat < .4 ? 1.5 : 99) : 2.6 + lat * 3)) lampOut(q); }
      if (st.front > 12 || k > 10) detach(parts.bf, V.set(im.nu * sn + im.nv * cs, 0, -im.nu * cs + im.nv * sn).multiplyScalar(1.5)); else if (st.front > 5) hang(parts.bf, cx > .1 ? -1 : 1);
      if (st.front > 6.5) st.popH = Math.min(.20, Math.max(st.popH, .055 + (st.front - 6.5) * .010)); st.pull = clamp(st.pull + (cx > .15 ? 1 : cx < -.15 ? -1 : Math.random() - .5) * k * .0026, -.045, .045);
      if (k > 11 && st.crack < 2) crack(.25 + Math.random() * .5, .3 + Math.random() * .3, true); else if (k > 5 && !st.crack) crack(clamp(.5 + cx * .4 + (Math.random() - .5) * .2, .1, .9), .15 + Math.random() * .25, false);
    } else if (back) {
      st.rear += k; for (const q of ['tl', 'tr']) { const lat = Math.abs(cx - (q === 'tl' ? -.6 : .6)); if (k > (im.pole ? (lat < .4 ? 1.5 : 99) : 2.6 + lat * 3)) lampOut(q); }
      if (st.rear > 12 || k > 10) detach(parts.br, V.set(im.nu * sn + im.nv * cs, 0, -im.nu * cs + im.nv * sn).multiplyScalar(1.5)); else if (st.rear > 5) hang(parts.br, cx > .1 ? -1 : 1);
      if (st.rear > 6.5) st.popT = Math.min(.55, .16 + (st.rear - 6.5) * .03); if (k > 6) shatter('gb');
    } else {
      st.side[s] += k; const L = s ? 'r' : 'l', nose = cz < -1.0, tail = cz > 1.2; if (nose && k > 3) lampOut('h' + L); if (tail && k > 3) lampOut('t' + L); if (!nose && !tail && (k > 3.5 || st.side[s] > 8)) { if (cz < -.1 || k > 7) shatter('gf' + L); if (cz > -.4 || k > 7) shatter('gr' + L); }
      st.front += nose ? k * .4 : 0; st.pull = clamp(st.pull + (nose ? (s ? 1 : -1) * k * .002 : 0), -.045, .045);
    }
    if (k > 12) for (const q of ['gfl', 'gfr', 'grl', 'grr']) if (Math.random() < .5) shatter(q);
    sound(Math.min(1, v / 14), events);
  }

  function update(dt, c) {
    if (jobs.length) work(2);
    // Морда разбита: мотор тянет хуже, машину уводит
    c.health = api.fair ? 1 : (1 - .45 * step(5, 26, st.front)) * c.tune; c.pull = api.fair ? 0 : st.pull; api.steam = step(9, 20, st.front);
    const shake = Math.min(1, c.speed / 22), t = performance.now() / 1000, rat = Math.sin(t * 31) * Math.sin(t * 47);
    if (st.popH || parts.hood.g.rotation.x) parts.hood.g.rotation.x = st.popH + (st.popH ? shake * (.035 + .02 * rat) : 0);
    if (st.popT || parts.trunk.g.rotation.x) { const a = st.popT * (1 - .35 * shake) + (st.popT ? shake * .05 * rat : 0); parts.trunk.g.rotation.x = -a; }
    for (const P of [parts.bf, parts.br]) if (P.hang) { P.dv += ((.135 - P.drop) * 160 - P.dv * 5 + rat * shake * 26 + c.ax * .35) * dt; P.drop = clamp(P.drop + P.dv * dt, 0, .15); P.g.rotation.set(0, P.hang * P.drop * .9 * Math.sign(P.z), P.hang * P.drop); }
    for (const P of loose) {
      const p = P.g.position; if (P.rest > 1.2 && Math.hypot(p.x - c.x, p.z - c.z) > 3.2) continue;
      const rx = p.x - c.x, rz = p.z - c.z, sn = Math.sin(c.psi), cs = Math.cos(c.psi), f = rx * sn - rz * cs, r = rx * cs + rz * sn;
      P.cd = Math.max(0, (P.cd || 0) - dt); if (P.age > .7 && !P.cd && p.y < .75 && Math.abs(f) < dim.tail + .27 && Math.abs(r) < 1.35 && c.speed > .6) { const s = r < 0 ? -1 : 1, sp = c.speed; P.cd = .35; P.v.set((c.u * sn) * .9 + cs * s * sp * .35, 1.2 * Math.min(1, sp / 8), (-c.u * cs) * .9 + sn * s * sp * .35); P.w.set(0, s * Math.min(5, sp * .5), 0); P.rest = 0; }
      P.age = (P.age || 0) + dt; P.v.y -= 9.8 * dt; p.addScaledVector(P.v, dt); const w = P.w.length(); if (w > .001) P.g.quaternion.premultiply(dq.setFromAxisAngle(V.copy(P.w).divideScalar(w), w * dt));
      const lim = 372; for (const a of ['x', 'z']) if (Math.abs(p[a]) > lim) { p[a] = Math.sign(p[a]) * lim; P.v[a] *= -.3; }
      const floor = ground(p.x, p.z) + .25; if (p.y < floor) { p.y = floor; P.v.y = P.v.y < -1 ? -P.v.y * .28 : 0; const k = Math.exp(-dt * 2.6); P.v.x *= k; P.v.z *= k; P.w.multiplyScalar(Math.exp(-dt * 4)); fw.set(0, 0, 1).applyQuaternion(P.g.quaternion); nq.setFromAxisAngle(UP, Math.atan2(fw.x, fw.z)); P.g.quaternion.slerp(nq, 1 - Math.exp(-dt * 7)); if (P.v.lengthSq() < .05) P.rest += dt; }
    }
    if (live > 0) { live -= dt; S.forEach((a, i) => { if (a.l > 0) { a.l -= dt; const fl = ground(a.p.x, a.p.z) + .012; if (a.p.y > fl) { a.v.y -= 9.8 * dt; a.p.addScaledVector(a.v, dt); const w = a.w.length(); a.q.premultiply(dq.setFromAxisAngle(V.copy(a.w).divideScalar(w), w * dt)); } else a.p.y = fl; } mt.compose(a.p, a.q, sc.setScalar(a.l > 0 ? a.s * Math.min(1, a.l) : 0)); shards.setMatrixAt(i, mt); }); shards.instanceMatrix.needsUpdate = true; if (live <= 0) shards.visible = false; }
  }
  function repair() {
    jobs.length = 0;
    for (const m of meshes) { m.g.attributes.position.array.set(m.p0); m.g.attributes.normal.array.set(m.n0); m.g.attributes.position.needsUpdate = m.g.attributes.normal.needsUpdate = true; if (m.g.attributes.dmg) { m.g.attributes.dmg.array.fill(0); m.g.attributes.dmg.needsUpdate = true; } }
    for (const k in parts) { const P = parts[k]; P.off = false; P.hang = 0; P.age = 0; body.add(P.g); P.g.quaternion.identity(); setPivot(P, ...P.home); P.g.traverse(q => { if (q.isMesh) q.layers.set(1); }); } loose.length = 0;
    for (const k in N) if (/~(glass|lens|head|taillens|rev)$/.test(k) && k !== 'wind~glass') N[k].visible = true; N['tl~tail'].material = N['tr~tail'].material = M.tail; cracks[0].g.clearRect(0, 0, 1024, 512); crackM.visible = false; fresh(); S.forEach(a => a.l = 0); live = Math.max(live, .1);
  }
  const api = { hit, update, repair, st, steam: 0, armor: 1, get any() { return st.total > 0; } }; return api;
}
