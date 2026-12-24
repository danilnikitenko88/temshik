// Снегопад навстречу и снежная крошка из-под колёс
import * as T from 'three';
import { LITE } from './perf.js';
export function createWeather(scene) {
  const N = LITE ? 1100 : 2200, g = new T.InstancedBufferGeometry(), seed = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) seed[i] = Math.random();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new T.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
  const W = { snow: .55, wind: 1 }, U = { w: { value: new T.Vector3(1.1, 0, .5) }, o: { value: new T.Vector2() }, t: { value: 0 }, px: { value: .002 }, c: { value: new T.Vector3() }, car: { value: new T.Vector3() }, f: { value: new T.Vector2(0, -1) }, vel: { value: new T.Vector3() }, len: { value: new T.Vector2(-2.2, 2.5) }, beam: { value: 1 } };
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: `
attribute vec4 seed;uniform vec3 w;uniform vec2 o;uniform float t,px,beam;uniform vec3 c,car,vel;uniform vec2 f,len;varying float a,lum;varying vec2 q;
void main(){
 vec3 s=vec3(46.,15.,46.);vec3 fall=vec3(w.x,-(1.3+seed.w*1.3),w.z);
 vec3 p=mod(seed.xyz*s+vec3(o.x+sin(t*.8+seed.w*40.)*.4,t*fall.y,o.y+sin(t*.95+seed.x*50.)*.4)-c+s*.5,s)-s*.5+c;
 // Воздух перед носом поднимается и уносит снег через крышу
 vec2 r=vec2(-f.y,f.x);vec3 e=p-car;float al=dot(e.xz,f),ac=dot(e.xz,r),sp=length(vel);
 float zone=smoothstep(6.5,1.4,al)*smoothstep(-4.,-1.2,al)*exp(-ac*ac*.45)*smoothstep(3.,17.,sp);
 float lift=zone*max(0.,1.9-e.y)*.72;p.y+=lift;p.xz+=r*ac*zone*.35;e.y+=lift;
 q=position.xy;vec3 rel=fall-vel;rel.y+=zone*sp*.42;rel.xz*=1.-zone*.25;
 vec4 A=viewMatrix*vec4(p,1.),B=viewMatrix*vec4(p-rel*.020,1.);float d=-A.z,d2=-B.z;
 bool cab=abs(ac)<.98&&al<-len.x&&al>-len.y&&e.y<1.5;
 a=smoothstep(.9,2.4,d)*smoothstep(23.,13.,d);
 if(cab||d<.7||d2<.5||a<.01){gl_Position=vec4(3.,3.,1.,1.);return;}
 vec2 u=A.xy/d,w=B.xy/d2,dir=w-u;float l=length(dir);l=min(l,.16);dir=l>1e-4?normalize(dir):vec2(1.,0.);
 float R=max((.010+.013*seed.y)/d,px*.75);vec2 o=u+dir*(l*.5)+dir*q.x*(l*.5+R)+vec2(-dir.y,dir.x)*q.y*R;
 a*=pow(R/(R+l*.5),.55);
 // Фары выхватывают хлопья из темноты
 float cone=al>1.?smoothstep(.95,.25,abs(ac)/(al*.62+.6))*smoothstep(3.6,.6,e.y/(1.+al*.06)):0.;lum=.62+beam*cone*1.0/(1.+al*.045);
 gl_Position=projectionMatrix*vec4(o*d,-d,1.);}`, fragmentShader: 'varying float a,lum;varying vec2 q;void main(){float k=smoothstep(1.,.25,length(q))*a;if(k<.015)discard;gl_FragColor=vec4(vec3(.80,.85,.96)*min(1.15,lum),k*min(1.,lum));}' }));
  m.frustumCulled = false; m.renderOrder = 5; scene.add(m);

  // Крошка: комочки снега из-под ведущих колёс и от носа в сугробе
  const K = 170, pos = new Float32Array(K * 3), sz = new Float32Array(K), P = Array.from({ length: K }, () => ({ l: 0, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, s: 0 })), cg = new T.BufferGeometry(); cg.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); cg.setAttribute('sz', new T.BufferAttribute(sz, 1).setUsage(T.DynamicDrawUsage));
  const cm = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 500 } }, vertexShader: 'attribute float sz;uniform float h;varying float a;void main(){vec4 p=modelViewMatrix*vec4(position,1.);a=sz>0.?smoothstep(.5,1.3,-p.z):0.;gl_PointSize=clamp(h*sz/max(.5,-p.z),0.,26.);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float a;void main(){float k=smoothstep(.5,.28,length(gl_PointCoord-.5))*a;if(k<.02)discard;gl_FragColor=vec4(.62,.67,.78,k*.9);}' });
  const chips = new T.Points(cg, cm); chips.frustumCulled = false; chips.renderOrder = 4; scene.add(chips); let i = 0, acc = 0, nose = 0, live = 0;
  const R = k => (Math.random() - .5) * k;
  return {
    // Сколько снега и какой ветер
    set(snow, wind) { W.snow = snow; W.wind = wind; },
    update(cam, car, dim, y, dt, h, lamps) {
      const s = Math.sin(car.psi), c = Math.cos(car.psi), vx = car.u * s + car.v * c, vz = -car.u * c + car.v * s;
      U.t.value += dt; g.instanceCount = Math.round(N * W.snow); U.w.value.set(1.1 * W.wind, 0, .5 * W.wind); U.o.value.x = (U.o.value.x + 1.1 * W.wind * dt) % 46; U.o.value.y = (U.o.value.y + .5 * W.wind * dt) % 46; U.c.value.copy(cam.position); U.car.value.set(car.x, y, car.z); U.f.value.set(s, -c); U.vel.value.set(vx, 0, vz); U.len.value.set(dim.nose, dim.tail); U.px.value = 2 * Math.tan(cam.fov * Math.PI / 360) / h; U.beam.value = lamps; cm.uniforms.h.value = h / (2 * Math.tan(cam.fov * Math.PI / 360));
      const slip = Math.max(0, Math.min(1, (car.slipR - 1.2) / 5)), spin = Math.max(0, car.wr || 0) * .3; acc += (slip * Math.min(1, Math.abs(car.wr) / 26 + car.speed / 14) * 75 + Math.min(1, car.speed / 20) * 5) * dt;
      const add = (f, d, up, fx, k) => { Object.assign(P[i++ % K], { l: .5 + Math.random() * .6, x: car.x + s * f + c * d, z: car.z - c * f + s * d, y: y + .08, vx: vx * .55 + s * fx + c * R(2.4), vz: vz * .55 - c * fx + s * R(2.4), vy: up, s: k }); live = 1.2; };
      while (acc > 1) { acc--; add(-dim.rear - .3, (Math.random() < .5 ? -1 : 1) * dim.track + R(.2), 1 + Math.random() * 2.6, -Math.min(9, 1 + spin * Math.random() * .5), .018 + .04 * Math.random() ** 2); }
      if (car.bank > .05 && car.speed > 4) { nose += car.bank * car.speed * 14 * dt; while (nose > 1) { nose--; add(-dim.nose - .1, R(1.8), 1.8 + Math.random() * 3.4, car.speed * .35, .03 + .07 * Math.random() ** 2); } }
      if (live <= 0) { chips.visible = false; return; } live -= dt; chips.visible = true;
      for (let j = 0; j < K; j++) { const p = P[j]; if (p.l > 0) { p.l -= dt; p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < y + .02) p.l = 0; } pos[j * 3] = p.x; pos[j * 3 + 1] = p.y; pos[j * 3 + 2] = p.z; sz[j] = p.l > 0 ? p.s : 0; } cg.attributes.position.needsUpdate = cg.attributes.sz.needsUpdate = true;
    },
  };
}
