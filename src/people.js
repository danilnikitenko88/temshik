// Человечки: ждут у дороги и сидят справа от водителя
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const tint = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new T.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
const cap = (r, l, x, y, z, rx = 0, rz = 0) => new T.CapsuleGeometry(r, l, 4, 10).rotateX(rx).rotateZ(rz).translate(x, y, z), ball = (r, x, y, z, s = [1, 1, 1]) => new T.SphereGeometry(r, 14, 10).scale(...s).translate(x, y, z);
const SKIN = '#c98f72';
function head(k, y, z) {
  const g = [tint(ball(.105, 0, y, z, [.88, 1.12, 1]), SKIN), tint(ball(.02, 0, y - .01, z - .105), SKIN), tint(new T.CylinderGeometry(.05, .055, .1, 10).translate(0, y - .13, z + .01), SKIN)], H = k.hat;
  if (k.kind === 'platok') g.push(tint(ball(.128, 0, y + .012, z + .022, [.95, 1.1, 1]), H), tint(new T.ConeGeometry(.1, .16, 10).translate(0, y - .15, z - .03), H));
  if (k.kind === 'shapka') g.push(tint(ball(.118, 0, y + .055, z + .008, [.98, .85, 1.05]), H), tint(new T.TorusGeometry(.106, .024, 6, 16).rotateX(Math.PI / 2).translate(0, y + .04, z + .004), H));
  if (k.kind === 'kepka') g.push(tint(ball(.124, 0, y + .07, z + .01, [1, .55, 1.12]), H), tint(new T.CylinderGeometry(.085, .085, .016, 12, 1, false, Math.PI / 2, Math.PI).rotateY(0).translate(0, y + .062, z - .085), H));
  if (k.kind === 'hair') g.push(tint(ball(.115, 0, y + .04, z + .022, [.98, 1, 1.02]), H));
  return g;
}
export const skin = new T.MeshLambertMaterial({ vertexColors: true, emissive: '#2a2620', emissiveIntensity: .5 });
const stand = k => mergeGeometries([...[-.09, .09].map(x => tint(cap(.075, .62, x, .42, 0), '#1c1d24')), ...[-.09, .09].map(x => tint(new T.BoxGeometry(.11, .08, .26).translate(x, .04, -.05), '#0c0c0e')), tint(cap(.19, .42, 0, 1.08, 0).scale(1, 1, .75), k.coat), ...[-1, 1].map(s => tint(cap(.062, .46, s * .245, 1.07, -.02, .12, s * .12), k.coat)), ...head(k, 1.57, 0)]).scale(k.h, k.h, k.h);
// Сидит: ноги вперёд, руки на коленях. Ноль в точке подушки сиденья
const sit = k => mergeGeometries([...[-.09, .09].map(x => tint(cap(.075, .34, x, .06, -.24, Math.PI / 2), '#1c1d24')), tint(cap(.175, .30, 0, .28, .02, -.16).scale(1.05, 1, .85), k.coat), ...[-1, 1].map(s => tint(cap(.055, .30, s * .20, .24, -.10, .95), k.coat)), ...head(k, .68, .05)]).scale(k.h, k.h, k.h);
export const figure = k => stand(k);
export function createPeople(scene, ground) {
  const cache = {}, geo = (k, f, look) => cache[k + f.name] ??= f(look), w = new T.Mesh(new T.BufferGeometry(), skin), s = new T.Mesh(new T.BufferGeometry(), skin); w.visible = s.visible = false; scene.add(w); s.layers.set(1); let t = 0;
  return {
    wait(id, look, x, z, face) { w.geometry = geo(id, stand, look); w.position.set(x, ground(x, z), z); w.userData.a = face; w.visible = true; },
    gone() { w.visible = false; },
    // Садится в машину: чужая машина подставит своё место
    seat(id, look, model) { s.geometry = geo(id, sit, look); const e = model.eye; s.position.set(-e.x, e.y - .70, e.z + .06); model.body.add(s); s.visible = true; w.visible = false; },
    out() { s.visible = false; s.removeFromParent(); },
    // Ждущий машет рукой всем телом, сидящего мотает по заносу
    update(dt, me) { t += dt; if (w.visible) { const a = Math.atan2(me.x - w.position.x, -(me.z - w.position.z)); w.rotation.set(0, -a, Math.sin(t * 5) * .05); w.position.y = ground(w.position.x, w.position.z) + Math.abs(Math.sin(t * 5)) * .03; } if (s.visible) { s.rotation.z += (Math.max(-.32, Math.min(.32, me.ay * .032)) - s.rotation.z) * Math.min(1, dt * 7); s.rotation.x += (Math.max(-.2, Math.min(.2, me.ax * .016)) - s.rotation.x) * Math.min(1, dt * 7); } },
  };
}
