// Плавность: ровное время кадра, город по участкам, прогрев видеокарты
import * as T from 'three';
// Телефон или планшет: другой бюджет
// Тестовый режим (?test в адресе): все машины, лаве не кончается, сохранение своё
export const TEST = new URLSearchParams(globalThis.location?.search || '').has('test');
export const LITE = matchMedia('(pointer:coarse)').matches;

// Метки кадров дрожат на 1-2 мс. Ведём время по среднему шагу, а накопленную разницу отдаём понемногу.
export function createClock() {
  let avg = 1 / 60, err = 0;
  return raw => {
    if (raw > .2) { err = 0; return .016; }
    const near = Math.abs(raw - avg) < avg * .35; avg += (raw - avg) * .08;
    if (!near) { err = 0; return Math.min(raw, .05); }
    err += raw - avg; const k = err * .1; err -= k; return Math.max(.001, avg + k);
  };
}

// Мир для зеркал: копии дороги, домов, огней и машин с простыми материалами. Свои материалы нужны обязательно:
// если рисовать зеркала теми же, движок дважды за кадр перенастраивает их под экран и под картинку зеркала.
export const rear = new T.Scene(); const FAR = LITE ? 95 : 130, dull = new Map(), pairs = [];
rear.add(new T.HemisphereLight('#a4aac2', '#6a626c', 2.3));
const plain = m => { let q = dull.get(m); if (!q) { q = m.isMeshBasicMaterial || m.isPointsMaterial || m.isSpriteMaterial ? m.clone() : new T.MeshLambertMaterial({ color: m.color, map: m.map, vertexColors: m.vertexColors, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, transparent: m.transparent && !m.alphaMap, opacity: m.opacity, depthWrite: m.depthWrite, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor }); q.fog = m.fog; q.forceSinglePass = true; dull.set(m, q); } return q; };
export function twin(o) {
  let k; if (o.isInstancedMesh) { k = new T.InstancedMesh(o.geometry, plain(o.material), 1); k.instanceMatrix = o.instanceMatrix; k.instanceColor = o.instanceColor; k.frustumCulled = false; } else k = o.isPoints ? new T.Points(o.geometry, plain(o.material)) : o.isSprite ? new T.Sprite(plain(o.material)) : new T.Mesh(o.geometry, plain(o.material));
  k.renderOrder = o.renderOrder; k.matrixAutoUpdate = k.matrixWorldAutoUpdate = false; k.matrixWorld.copy(o.matrixWorld); rear.add(k); return k;
}
// Движущееся: машины потока, патрули. Копия берёт место и видимость у оригинала
export const follow = o => { o.traverse(q => { if (q.isMesh || q.isSprite) pairs.push([q, twin(q)]); }); };
export function mirrorSync() {
  for (const [o, k] of pairs) { let v = true; for (let p = o; p && v; p = p.parent) v = p.visible; k.visible = v; if (!v) continue; if (o.isInstancedMesh) { k.count = o.count; k.instanceColor = o.instanceColor; } else { k.matrixWorld.copy(o.matrixWorld); if (o.isSprite || o.material.isMeshBasicMaterial) { k.material.color.copy(o.material.color); k.material.opacity = o.material.opacity; } } }
}
// Прозрачное двустороннее three рисует в два захода и каждый кадр собирает заново. Нам хватает одного
export const single = root => root.traverse(o => { for (const m of [o.material].flat()) if (m?.transparent) m.forceSinglePass = true; });

// Город режем по кварталам: за кадром и дальше тумана видеокарта ничего не рисует. Вершины общие, памяти почти не добавляется.
export function chunk(scene, cell = 146) {
  const list = [], all = [], cache = new Map(), v = new T.Vector3(); scene.updateMatrixWorld(true);
  scene.traverse(o => { if (!o.isMesh) return; if (o.userData.city) list.push(o); else if (o.userData.far && !o.isInstancedMesh) { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); v.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld); all.push([o, v.x, v.z, o.geometry.boundingSphere.radius, o.userData.far, o.userData.rear && twin(o)]); } });
  for (const o of list) {
    const g = o.geometry; let parts = cache.get(g);
    if (!parts) {
      const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, at = i => ix ? ix.getX(i) : i, cells = new Map();
      for (let i = 0; i < n; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2), k = Math.round((p.getX(a) + p.getX(b) + p.getX(c)) / 3 / cell) + ',' + Math.round((p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3 / cell); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(a, b, c); }
      parts = [...cells.values()].map(l => { const q = new T.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new T.BufferAttribute(p.count > 65535 ? new Uint32Array(l) : new Uint16Array(l), 1)); const box = new T.Box3(); for (const i of l) box.expandByPoint(v.fromBufferAttribute(p, i)); q.boundingBox = box; q.boundingSphere = box.getBoundingSphere(new T.Sphere()); return q; }); cache.set(g, parts);
    }
    const far = o.parent.scale.y < 0 ? 150 : o.userData.city;
    for (const q of parts) { const m = new T.Mesh(q, o.material); m.layers.mask = o.layers.mask; m.renderOrder = o.renderOrder; m.matrixAutoUpdate = false; o.parent.add(m); all.push([m, q.boundingSphere.center.x, q.boundingSphere.center.z, q.boundingSphere.radius, far, o.userData.rear && twin(m)]); }
    o.parent.remove(o);
  }
  return (x, z) => { for (const a of all) { const d = Math.hypot(a[1] - x, a[2] - z) - a[3]; a[0].visible = d < a[4] * (LITE ? .8 : 1); if (a[5]) a[5].visible = d < FAR; } };
}

// Один невидимый кадр со всеми объектами: шейдеры, текстуры и сетки уходят в видеокарту до старта, а не посреди заезда
export function warm(renderer, scene, camera) {
  const was = [], rt = new T.WebGLRenderTarget(16, 16), old = renderer.getRenderTarget(), mask = camera.layers.mask;
  scene.traverse(o => { was.push([o, o.visible, o.frustumCulled]); if (!o.isLight) o.visible = true; o.frustumCulled = false; });
  try { camera.layers.enableAll(); renderer.compile(scene, camera); renderer.setRenderTarget(rt); renderer.render(scene, camera); } finally { renderer.setRenderTarget(old); camera.layers.mask = mask; for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; } rt.dispose(); }
}
