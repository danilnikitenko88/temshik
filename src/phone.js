// Айфон в руке: рисуется вторым проходом поверх кадра, интерфейс мобилы ложится ровно на экран
import * as T from 'three';
import { handGeo, skin, sleeve } from './hands.js';
const W = .1496, H = .0715, D = .0080;
const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; };
export function createPhone(renderer, env, dom) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 2, .02, 3), g = new T.Group(); scene.environment = env || null; scene.environmentIntensity = .7;
  const key = new T.DirectionalLight('#ffe2c4', 1.35), cool = new T.DirectionalLight('#7f9cff', 1.1); key.position.set(-.5, .9, 1); cool.position.set(1, .2, .3); scene.add(key, cool, new T.HemisphereLight('#aab4d8', '#2a1c14', .6));
  const steel = new T.MeshStandardMaterial({ color: '#b9b4aa', metalness: .85, roughness: .3 }), body = new T.Mesh(new T.ExtrudeGeometry(rr(W - .003, H - .003, .0105), { depth: D - .003, bevelEnabled: true, bevelThickness: .0015, bevelSize: .0015, bevelSegments: 4, curveSegments: 12 }).translate(0, 0, -D + .0015), steel);
  const face = new T.Mesh(new T.ShapeGeometry(rr(W - .0016, H - .0016, .0112), 12), new T.MeshBasicMaterial({ color: '#000' })); face.position.z = .0002; g.add(body, face);
  for (const [x, w] of [[-.028, .010], [-.012, .010], [-.044, .006]]) { const b = new T.Mesh(new T.BoxGeometry(w, .0012, .003), steel); b.position.set(x, -H / 2 - .0002, -D / 2); g.add(b); }
  const hand = new T.Mesh(handGeo.phone(), skin(.10)), arm = sleeve(.15); hand.position.x = (W - .147) / 2; arm.position.set(.136, -.088, .007); arm.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(.55, -.80, .10).normalize()); g.add(hand, arm); scene.add(g);
  let k = 0, last = 0; const v = new T.Vector3(), ease = x => 1 - Math.pow(1 - x, 3);
  return {
    get up() { return k > 0; }, get k() { return k; },
    update(on, w, h) {
      const now = performance.now(), dt = Math.min(.25, (now - last) / 1000); last = now;
      k = Math.max(0, Math.min(1, k + (on ? dt / .5 : -dt / .28))); const ready = on && k >= 1; dom.classList.toggle('ready', ready); if (!k) return;
      cam.aspect = w / h; cam.updateProjectionMatrix(); const tan = Math.tan(cam.fov * Math.PI / 360), dist = Math.max(H / .93 / (2 * tan), W / .84 / (2 * tan * cam.aspect)), e = ease(k), r = ease(Math.max(0, (k - .25) / .75)); cam.position.set(.008, 0, dist);
      g.position.set((1 - e) * .05, -(1 - e) * dist * tan * 3.2, -(1 - e) * .12); g.rotation.set(-(1 - r) * .7, (1 - r) * .35, -(1 - r) * 1.35);
      if (ready) { cam.updateMatrixWorld(); const px = (x, y) => { v.set(x, y, 0).project(cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; }, [x0, y0] = px(-W / 2 + .0026, H / 2 - .0026), [x1, y1] = px(W / 2 - .0148, -H / 2 + .0026), key = [x0, y0, x1, y1].map(Math.round).join(); if (dom.dataset.r !== key) { dom.dataset.r = key; Object.assign(dom.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' }); } }
    },
    render() { if (!k) return; const a = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, cam); renderer.autoClear = a; },
    scene, cam, g,
  };
}
