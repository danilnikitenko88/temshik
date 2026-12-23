// Живое лобовое: хлопья прилипают, тают, ползут от ветра и сливаются, дворники их стирают.
// Всё считается в координатах стекла: x поперёк машины, s вверх по стеклу, в метрах.
import * as T from 'three';
import { LITE } from './perf.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const STROKE = 1.5, MAX = LITE ? 420 : 720, TRAILS = LITE ? 420 : 900, FW = LITE ? 640 : 1024, FH = LITE ? 400 : 640;

// Гладкая поверхность по вершинам модели: у каждой машины свой изгиб стекла
function fit(pos, index) {
  let lo = null, hi = null; const n = pos.count, P = []; for (let i = 0; i < n; i++) P.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
  const mid = P.filter(p => Math.abs(p[0]) < .22); for (const p of mid) { if (!lo || p[1] < lo[1]) lo = p; if (!hi || p[1] > hi[1]) hi = p; }
  const L = Math.hypot(hi[1] - lo[1], hi[2] - lo[2]), uy = (hi[1] - lo[1]) / L, uz = (hi[2] - lo[2]) / L, ny = uz, nz = -uy, basis = (x, s) => [1, s, s * s, x * x, x * x * s, x ** 4];
  const flat = P.map(p => { const y = p[1] - lo[1], z = p[2] - lo[2]; return [p[0], y * uy + z * uz, y * ny + z * nz]; }), K = 6, A = Array.from({ length: K }, () => new Float64Array(K + 1));
  for (const [x, s, h] of flat) { const b = basis(x, s); for (let i = 0; i < K; i++) { for (let j = 0; j < K; j++) A[i][j] += b[i] * b[j]; A[i][K] += b[i] * h; } }
  for (let i = 0; i < K; i++) A[i][i] += 1e-7;
  for (let i = 0; i < K; i++) { let m = i; for (let j = i + 1; j < K; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j; [A[i], A[m]] = [A[m], A[i]]; for (let j = 0; j < K; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let k = i; k <= K; k++) A[j][k] -= f * A[i][k]; } }
  const c = A.map((r, i) => r[K] / r[i]), S = Math.max(...flat.map(p => p[1])), low = Math.max(...flat.filter(p => p[1] < S * .35).map(p => Math.abs(p[0]))), top = Math.max(...flat.filter(p => p[1] > S * .85).map(p => Math.abs(p[0])));
  // Поправка к гладкой форме по настоящим треугольникам стекла: щётка лежит на нём, а не рядом
  const NX = 61, NS = 41, X = Math.max(...flat.map(p => Math.abs(p[0]))), fix = new Float32Array(NX * NS), have = new Uint8Array(NX * NS), poly = (x, s) => { const b = basis(x, s); let d = 0; for (let k = 0; k < K; k++) d += c[k] * b[k]; return d; }, gx = i => (i / (NX - 1) * 2 - 1) * X, gs = j => j / (NS - 1) * S;
  for (let q = 0; q < index.count; q += 3) {
    const [A, B, C] = [0, 1, 2].map(k => flat[index.getX(q + k)]), D = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(D) < 1e-9) continue; const lim = (k, n, f) => [Math.max(0, Math.floor(f(Math.min(A[k], B[k], C[k])))), Math.min(n - 1, Math.ceil(f(Math.max(A[k], B[k], C[k]))))];
    const [i0, i1] = lim(0, NX, v => (v / X + 1) / 2 * (NX - 1)), [j0, j1] = lim(1, NS, v => v / S * (NS - 1));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = gx(i), s = gs(j), u = ((x - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (s - A[1])) / D, w = ((B[0] - A[0]) * (s - A[1]) - (x - A[0]) * (B[1] - A[1])) / D; if (u < -.02 || w < -.02 || u + w > 1.02) continue; const h = A[2] + u * (B[2] - A[2]) + w * (C[2] - A[2]) - poly(x, s), o = j * NX + i; if (!have[o] || h > fix[o]) { fix[o] = h; have[o] = 1; } }
  }
  for (let pass = 0; pass < NX && have.includes(0); pass++) { const was = have.slice(); for (let j = 0; j < NS; j++) for (let i = 0; i < NX; i++) { const o = j * NX + i; if (was[o]) continue; let a = 0, n = 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = i + u, q = j + v; if (p >= 0 && q >= 0 && p < NX && q < NS && was[q * NX + p]) { a += fix[q * NX + p]; n++; } } if (n) { fix[o] = a / n; have[o] = 1; } } }
  const bend = (x, s) => { const u = clamp((x / X + 1) / 2, 0, .9999) * (NX - 1), v = clamp(s / S, 0, .9999) * (NS - 1), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * NX + i; return (fix[o] * (1 - a) + fix[o + 1] * a) * (1 - b) + (fix[o + NX] * (1 - a) + fix[o + NX + 1] * a) * b; };
  return { flat, S, low, top, at(x, s, h, out, i) { const d = h + poly(x, s) + bend(x, s); out[i] = x; out[i + 1] = lo[1] + uy * s + ny * d; out[i + 2] = lo[2] + uz * s + nz * d; }, ny, nz, uy, uz };
}

const NOISE = 'float h1(vec2 p){p=fract(p*vec2(127.31,311.77));p+=dot(p,p+34.23);return fract(p.x*p.y);}vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n+7.1));}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}';

// Шум из текстуры: в шейдере стекла его много, считать на лету телефону дорого
let noiseT = null; const noise = () => { if (noiseT) return noiseT; const d = new Uint8Array(256 * 256 * 4); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 256; noiseT = new T.DataTexture(d, 256, 256); noiseT.wrapS = noiseT.wrapT = T.RepeatWrapping; noiseT.magFilter = noiseT.minFilter = T.LinearFilter; noiseT.needsUpdate = true; return noiseT; };
const NTEX = 'uniform sampler2D nt;float h1(vec2 p){return texture2D(nt,(p+.5)/256.).r;}vec2 h2(vec2 p){return texture2D(nt,(p+.5)/256.).gb;}float vn(vec2 p){return texture2D(nt,p/256.).r;}';

export function createGlass(renderer, model) {
  const src = model.N['wind~glass'].geometry, F = fit(src.attributes.position, src.index), W = F.low + .02, S = F.S + .02;
  const wipers = [{ x: -.62 * F.low, s: -.035, r0: .13 * F.low, r1: F.low, a: .055, w: 1.72 }, { x: .16 * F.low, s: -.03, r0: .10 * F.low, r1: .79 * F.low, a: .045, w: 1.98 }];
  for (const b of wipers) b.r1 = Math.min(b.r1, F.S * .91);

  // Стекло наклонено к водителю, и правый дворник с его места кажется вертикальным. Подбираю размах, чтобы вверху щётки шли параллельно
  { const e = model.eye, q = [0, 0, 0], see = (b, ang, r) => { F.at(b.x + Math.cos(ang) * r, b.s + Math.sin(ang) * r, .01, q, 0); const y = q[1] - e.y, z = q[2] - e.z, c = Math.cos(.115), s = Math.sin(.115), d = -(z * c - y * s); return [(q[0] - e.x) / d, (y * c + z * s) / d]; }, tilt = (b, w) => { const [x0, y0] = see(b, b.a + w, b.r0 + .05), [x1, y1] = see(b, b.a + w, b.r1); return Math.atan2(y1 - y0, x1 - x0); };
    const [L, P] = wipers, aim = tilt(L, L.w); let best = 9; for (let w = 1.7; w <= 2.62; w += .01) { const d = Math.abs(tilt(P, w) - aim); if (d < best) { best = d; P.w = w; } } }

  // --- Плёнка воды: все капли рисуются в одну небольшую картинку ---
  const film = new T.WebGLRenderTarget(FW, FH, { depthBuffer: false }), fs = new T.Scene(), fc = new T.Camera(), N = MAX + TRAILS;
  const fg = new T.InstancedBufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); fg.setIndex([0, 1, 2, 0, 2, 3]);
  const A1 = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage), A2 = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage); fg.setAttribute('a1', A1); fg.setAttribute('a2', A2);
  const fm = new T.Mesh(fg, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { size: { value: new T.Vector2(W, S) } },
    vertexShader: 'attribute vec4 a1,a2;uniform vec2 size;varying vec2 q,d;varying vec3 k;void main(){q=position.xy;d=a2.xy;k=vec3(a2.zw,a1.x*91.+a1.w);vec2 o=q*vec2(a1.z,a1.z*a1.w);o=vec2(o.x*d.y+o.y*d.x,-o.x*d.x+o.y*d.y);vec2 p=a1.xy+o;gl_Position=vec4(p.x/size.x,(p.y+.02)/size.y*2.-1.,0.,1.);}',
    fragmentShader: `varying vec2 q,d;varying vec3 k;${NOISE}void main(){float l=length(q);l*=1.+(vn(q*2.3+k.z)-.5)*(.35+.9*k.x);if(l>1.)discard;vec2 n=q*(.35+.65*l);n=vec2(n.x*d.y+n.y*d.x,-n.x*d.x+n.y*d.y);gl_FragColor=vec4(n*.5+.5,k.x,smoothstep(1.,.72,l)*k.y);}` })); fm.frustumCulled = false; fs.add(fm);

  // --- Стекло изнутри: берёт уже готовый кадр и преломляет его в каплях ---
  const g = new T.BufferGeometry(); g.setAttribute('position', src.attributes.position); g.setIndex(src.index); const xs = new Float32Array(F.flat.length * 2); F.flat.forEach((p, i) => { xs[i * 2] = p[0]; xs[i * 2 + 1] = p[1]; }); g.setAttribute('xs', new T.BufferAttribute(xs, 2));
  const sz = new T.Vector2(); let shot = null; const U = { nt: { value: noise() }, film: { value: film.texture }, shot: { value: null }, res: { value: new T.Vector2(1, 1) }, size: { value: new T.Vector2(W, S) }, halfW: { value: new T.Vector2(F.low, F.top) }, el: { value: 99 }, gap: { value: 9 }, rate: { value: .3 }, glow: { value: .4 }, lite: { value: 0 }, B: { value: wipers.map(b => new T.Vector4(b.x, b.s, b.r0, b.r1)) }, C: { value: wipers.map(b => new T.Vector2(b.a, b.w)) } };
  const pane = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: U,
    vertexShader: 'attribute vec2 xs;varying vec2 v;void main(){v=xs;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `precision highp float;varying vec2 v;uniform sampler2D film,shot;uniform vec2 res,size,halfW;uniform float el,gap,rate,glow,lite;uniform vec4 B[2];uniform vec2 C[2];${NTEX}
// x: секунд с последнего прохода щётки, y: стёрто ли здесь вообще, z: снежный валик по краю взмаха, w: радиус
vec4 swept(vec4 b,vec2 c){vec2 d=v-b.xy;float r=length(d),a=(atan(d.y,d.x)-c.x)/c.y;float w=.010+.012*vn(v*46.);float inr=smoothstep(b.z-w,b.z+w,r)*smoothstep(b.w+w*.4,b.w-w*.4,r),ina=smoothstep(-.02,.01,a)*smoothstep(1.012,.992,a);
 float up=${(STROKE / Math.PI).toFixed(5)}*asin(sqrt(clamp(a,0.,1.))),dn=${STROKE.toFixed(2)}-up,age=el>dn?el-dn:el>up?el-up:el+gap-dn;
 float ridge=max(smoothstep(.030,.004,abs(a-1.018)*r)*step(b.z,r)*step(r,b.w+.01),smoothstep(.016,.003,abs(r-b.w-.007))*step(0.,a)*step(a,1.02));return vec4(age,inr*ina,ridge,r);}
void main(){
 vec4 l=swept(B[0],C[0]),r=swept(B[1],C[1]);float in_=max(l.y,r.y);float age=min(l.y>.5?l.x:60.,r.y>.5?r.x:60.);
 vec4 f=texture2D(film,vec2(v.x/size.x*.5+.5,(v.y+.02)/size.y));float a=f.a;vec2 n=a>.01?(f.rg/a-.5)*2.:vec2(0.);float ice=a>.01?f.b/a:0.;
 // Мелкая морось между взмахами
 float dens=clamp(age*rate*.055,0.,.42);vec2 c=v*250.,ci=floor(c),h=h2(ci);vec2 p=fract(c)-.5-(h-.5)*.5;float rr=.16+.24*h1(ci+3.7),sd=length(p)/rr,sp=step(h1(ci+19.),dens)*smoothstep(1.,.6,sd);
 // Иней там, куда щётки не достают
 float hw=mix(halfW.x,halfW.y,clamp(v.y/size.y,0.,1.)),edge=max(max(1.-v.y/.10,1.-(size.y-.02-v.y)/.10),1.-(hw-abs(v.x))/.12),nz=vn(v*23.)*.55+vn(v*71.)*.3+vn(v*240.)*.15;
 float frost=(1.-in_)*smoothstep(.38,1.12,edge+nz*.62)*(.55+.45*nz);frost=max(frost,max(l.z,r.z)*(.25+  .6*smoothstep(.2,.8,nz))*.45*(1.-in_));
 // Разводы от резины
 float sm=0.;if(l.y>.5)sm=smoothstep(.55,.95,vn(vec2(l.w*170.,3.)))*exp(-l.x*1.1);if(r.y>.5)sm=max(sm,smoothstep(.55,.95,vn(vec2(r.w*170.,9.)))*exp(-r.x*1.1));sm+=.5*in_*exp(-age*3.2);sm*=smoothstep(.02,.16,age);
 float hit=max(max(a,sp*.8),max(frost,sm*.55));if(hit<.012)discard;
 vec2 uv=gl_FragCoord.xy/res,asp=vec2(res.y/res.x,1.);float cold=.26+.44*glow;
 vec2 bend=n*a*(1.-ice*.7)*.15+p/rr*sp*.03*(1.-a)+vec2(nz-.5,vn(v*190.+5.)-.5)*(frost*.020+sm*.010);vec3 snow=vec3(.84,.90,1.)*cold;
 if(lite>.5){float e=pow(length(n),3.)*a,k=max(ice*a,frost*.8);vec3 q=mix(vec3(.55,.60,.70)*(cold+.25*max(0.,n.y)),snow,k);gl_FragColor=vec4(q,clamp(k*.85+a*(1.-ice)*(.12+.45*e)+sp*.25+sm*.10,0.,.95));return;}
 vec3 s=texture2D(shot,clamp(uv-bend*asp,.002,.998)).rgb;float ln=length(n);
 vec3 o=s*(1.-.6*a*(1.-ice)*pow(ln,3.));
 // Блик в капле: отражает то, что светится над дорогой
 vec3 b=texture2D(shot,clamp(uv+vec2(-n.x*.05,.05+.06*n.y)*asp,.002,.998)).rgb;o+=b*a*(1.-ice)*(.12+.85*smoothstep(.25,.85,-n.y+.3*n.x)*smoothstep(1.,.7,ln));
 o+=b*sm*.13+vec3(.5,.55,.65)*cold*sm*.10+sp*(1.-a)*(b*.35+snow*.10);
 float grain=.72+.5*vn(v*520.);vec3 thru=mix(s,b,.35)*.55+snow*grain;
 o=mix(o,thru,clamp(frost*.66,0.,.85));o=mix(o,s*.22+snow*grain*(1.35+.6*n.y),ice*a*.93);
 gl_FragColor=vec4(o,smoothstep(.012,.09,hit));}` }));
  pane.renderOrder = 10; pane.frustumCulled = false; pane.visible = false; pane.layers.set(1); model.body.add(pane);
  pane.onBeforeRender = () => {
    if (renderer.getRenderTarget() || U.lite.value) return; renderer.getDrawingBufferSize(sz);
    if (!shot || shot.image.width !== sz.x || shot.image.height !== sz.y) { shot?.dispose(); shot = new T.FramebufferTexture(sz.x, sz.y); shot.minFilter = shot.magFilter = T.LinearFilter; U.shot.value = shot; U.res.value.copy(sz); }
    renderer.copyFramebufferToTexture(shot);
  };
  U.shot.value = film.texture;

  // --- Сами щётки: поводок, каркас, резинка. Гнутся по стеклу ---
  const steel = new T.MeshStandardMaterial({ color: '#17181b', roughness: .45, metalness: .5, emissive: '#0c0d10', side: T.DoubleSide }), rub = new T.MeshStandardMaterial({ color: '#060607', roughness: .85, side: T.DoubleSide });
  const bars = []; for (const b of wipers) {
     const L = b.r1 - b.r0, m = (b.r0 + b.r1) / 2;
    const bar = (mat, x0, x1, off, w0, w1, h0, h1, n) => { const q = new T.BoxGeometry(1, 1, 1, n, 1, 1), p = q.attributes.position, t = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5; t[i * 3] = x0 + (x1 - x0) * u; t[i * 3 + 1] = off(u) + p.getY(i) * (w0 + (w1 - w0) * u); t[i * 3 + 2] = p.getZ(i) > 0 ? h1 : h0; } p.setUsage(T.DynamicDrawUsage); bars.push({ q, t, mat, b }); };
    bar(rub, b.r0, b.r1, () => 0, .006, .006, .001, .011, 14); bar(steel, b.r0 + .01, b.r1 - .01, () => 0, .011, .011, .011, .017, 14); bar(steel, m - L * .27, m + L * .27, () => 0, .014, .014, .017, .024, 8);
    bar(steel, -.02, m + .012, u => .020 * Math.sin(u * 3.0), .026, .013, .024, .034, 8); bar(steel, -.022, .022, () => 0, .044, .044, -.01, .036, 1);
  }
  // Обе щётки одной сеткой на материал: четыре отправки в видеокарту за кадр вместо двадцати
  const packs = [rub, steel].map(mat => {
    const L = bars.filter(q => q.mat === mat), n = L.reduce((a, q) => a + q.t.length / 3, 0), t = new Float32Array(n * 3), n0 = new Float32Array(n * 3), who = new Uint8Array(n), ix = []; let at = 0;
    for (const { q, t: tt, b } of L) { t.set(tt, at * 3); n0.set(q.attributes.normal.array, at * 3); who.fill(wipers.indexOf(b), at, at + tt.length / 3); for (const v of q.index.array) ix.push(v + at); at += tt.length / 3; q.dispose(); }
    const g = new T.BufferGeometry(); for (const k of ['position', 'normal']) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage)); g.setIndex(ix); const o = new T.Mesh(g, mat); o.frustumCulled = false; o.layers.set(1); model.body.add(o); return { g, t, n0, who, n };
  });
  const pose = k => { const cs = wipers.map(b => Math.cos(b.a + b.w * k)), sn = wipers.map(b => Math.sin(b.a + b.w * k)); for (const { g, t, n0, who, n } of packs) { const p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < n; i++) { const w = who[i], b = wipers[w], c = cs[w], s = sn[w], r = t[i * 3], o = t[i * 3 + 1]; F.at(b.x + c * r - s * o, b.s + s * r + c * o, t[i * 3 + 2], p.array, i * 3); const x = n0[i * 3], y = n0[i * 3 + 1], z = n0[i * 3 + 2], sy = s * x + c * y; q.setXYZ(i, c * x - s * y, F.uy * sy + F.ny * z, F.uz * sy + F.nz * z); } p.needsUpdate = q.needsUpdate = true; } };

  // --- Капли ---
  const drops = [], trails = [], grid = new Int16Array(120 * 90); let odd = false, on = true, start = -99, prev = -108, t = 0, load = 0, carry = 0, slushAt = 0, moving = true;
  const wide = s => F.low + (F.top - F.low) * clamp(s / F.S, 0, 1);
  const put = (x, s, r, ice, melt) => { if (drops.length >= MAX || s < 0 || s > F.S || Math.abs(x) > wide(s)) return; drops.push({ x, s, r, ice, melt, vx: 0, vs: 0, lx: x, ls: s, g: .6 + Math.random() * .8, q: Math.random() * 6.28, life: 6 + Math.random() * 5, st: 1 }); load += r * r; };
  const flake = ice => { const s = Math.random() * F.S; put((Math.random() * 2 - 1) * F.low, s, .0019 + .0062 * Math.random() ** 2.4, ice, .5 + Math.random() * 1.1); };
  const phase = e => e > 0 && e < STROKE ? Math.sin(Math.PI * e / STROKE) ** 2 : 0;
  // Каша из сугроба: крупные комки кучей и мелочь вокруг
  function splash(k, side = 0) {
    if (t < slushAt) return false; slushAt = t + .22; const n = 2 + Math.round(k * 4);
    for (let i = 0; i < n; i++) { const x = clamp((Math.random() * 1.5 - .75 + side * .4), -.95, .95) * F.low, s = F.S * (.04 + .62 * Math.random()), R = (.010 + .017 * Math.random()) * (.7 + .5 * k); put(x, s, R, 1, 2 + Math.random() * 2.5); for (let j = 0; j < 9; j++) { const a = Math.random() * 6.28, d = R * (1 + 4 * Math.random()); put(x + Math.cos(a) * d, s + Math.sin(a) * d * 1.3, .0024 + .0065 * Math.random() ** 2, 1, 1 + Math.random() * 1.6); } }
    return true;
  }
  // Выключили: щётки доводят взмах и ложатся вниз
  function wipe() { if (t < start + STROKE) return false; prev = start; start = t; load = 0; api.stroke = true; return true; }
  function clear() { drops.length = trails.length = 0; start = t - 60; prev = t - 70; load = 0; for (let i = 0; i < 260; i++) flake(Math.random()); start = prev = t - 25; load = .0054; }

  function step(dt, c) {
    t += dt; const v = Math.min(1.5, c.speed / 21), push = v * v, e = t - start, wiping = e < STROKE + dt; api.stroke = false;
    // На ходу снега в стекло прилетает больше
    carry += (14 + 80 * v) * dt; while (carry > 1) { carry--; flake(1); }
    if (c.bank > .06 && c.speed > 5) splash(clamp(c.bank * 2.2 * v + .15, 0, 1), clamp((c.v || 0) * .12, -1, 1)) && (api.splat = clamp(.3 + v * .5, 0, 1));
    const a0 = wiping ? phase(e - dt) : 0, a1 = wiping ? phase(e) : 0, turn = e - dt < STROKE / 2 && e >= STROKE / 2, lo = Math.min(a0, a1) - .012, hi = turn ? 1.02 : Math.max(a0, a1) + .012;
    const gone = (x, s, r) => { for (const b of wipers) { const dx = x - b.x, ds = s - b.s, d = Math.hypot(dx, ds); if (d < b.r0 - r || d > b.r1 + r * .5) continue; const a = (Math.atan2(ds, dx) - b.a) / b.w; if (a > lo && a < hi) return true; } return false; };
    let n = 0; for (const q of trails) { q.l -= dt; if (q.l <= 0 || wiping && gone(q.x, q.s, 0)) continue; trails[n++] = q; } trails.length = n;
    grid.fill(-1); n = 0; const kx = 1 - Math.exp(-13 * dt), slip = clamp((c.v || 0) * .03, -.5, .5);
    for (const p of drops) {
      p.life -= dt; if (p.life <= 0) continue; if (p.ice > 0) { p.ice = Math.max(0, p.ice - dt / p.melt); if (p.ice < .3) p.r *= 1 - dt * .12; }
      const mob = smooth((p.r - .0030) / .0040) * (1 - p.ice) + (p.r > .009 ? .25 * smooth(push) : 0), stick = .75 + .25 * Math.sin(p.q + p.s * 60 + t * 6);
      const up = mob * stick * (.26 * push * p.g - .030 * (1 - Math.min(1, v * 1.6))); p.vs += (up - p.vs) * kx; p.vx += (Math.abs(up) * (.75 * p.x + slip * 2 + .35 * Math.sin(p.q + p.s * 95)) - p.vx) * kx; p.x += p.vx * dt; p.s += p.vs * dt;
      if (p.s < -.01 || p.s > F.S + .01 || Math.abs(p.x) > wide(p.s) + .01 || wiping && gone(p.x, p.s, p.r)) continue;
      if (p.ice < .2 && p.r > .0016) {
        const i = clamp((p.s + .02) / .014 | 0, 0, 89) * 120 + clamp((p.x + W) / .014 | 0, 0, 119), o = grid[i]; if (o >= 0 && Math.abs(p.vs) + Math.abs(drops[o].vs) > .004) { const b = drops[o], R = Math.cbrt(b.r ** 3 + p.r ** 3); if (Math.hypot(b.x - p.x, b.s - p.s) < b.r + p.r) { if (p.r > b.r) { b.x = p.x; b.s = p.s; b.vs = p.vs; b.vx = p.vx; b.lx = p.lx; b.ls = p.ls; } b.r = Math.min(.0095, R); b.life = Math.max(b.life, p.life); continue; } } else grid[i] = n;
      }
      const dx = p.x - p.lx, ds = p.s - p.ls, d = Math.hypot(dx, ds); if (d > .0045 && p.ice < .5) { if (trails.length < TRAILS) trails.push({ x: (p.x + p.lx) / 2, s: (p.s + p.ls) / 2, r: p.r * (.28 + .2 * Math.random()), k: d / 2 + .0008, dx: dx / d, ds: ds / d, l: .5 + Math.random() * .8 }); p.lx = p.x; p.ls = p.s; p.r *= .994; }
      drops[n++] = p;
    } drops.length = n;
    const mov = c.speed > 2; if (on && e > STROKE + (mov ? 1.3 - Math.min(.9, v * .8) : 5)) wipe();
  }
  const cc = new T.Color();
  function draw() {
    let i = 0; const a = A1.array, b = A2.array; const add = (x, s, r, k, dx, dy, ice, al) => { const j = i++ * 4; a[j] = x; a[j + 1] = s; a[j + 2] = r; a[j + 3] = k; b[j] = dx; b[j + 1] = dy; b[j + 2] = ice; b[j + 3] = al; };
    for (const q of trails) add(q.x, q.s, q.r, Math.max(1, q.k / q.r), q.dx, q.ds, 0, Math.min(1, q.l * 2.2) * .8);
    for (const p of drops) { const w = Math.hypot(p.vx, p.vs), k = 1 + Math.min(.9, w * 7); add(p.x, p.s, p.r, k, w > .004 ? p.vx / w : 0, w > .004 ? p.vs / w : 1, p.ice, Math.min(1, p.life)); }
    fg.instanceCount = i; for (const q of [A1, A2]) { q.clearUpdateRanges(); q.addUpdateRange(0, i * 4); q.needsUpdate = true; }
    const old = renderer.getRenderTarget(), al = renderer.getClearAlpha(); renderer.getClearColor(cc); renderer.setClearColor(0, 0); renderer.setRenderTarget(film); renderer.render(fs, fc); renderer.setRenderTarget(old); renderer.setClearColor(cc, al);
  }
  const api = {
    get on() { return on; }, set on(v) { on = !!v; if (on) wipe(); }, wipers, pane, drops, splash, wipe, clear, stroke: false, splat: 0, get phase() { return phase(t - start); }, set lite(v) { U.lite.value = v ? 1 : 0; },
    // inside: видно ли стекло изнутри; снаружи считаем только щётки
    update(dt, c, inside, glow) {
      api.splat = 0; pane.visible = inside; if (dt > .0005) { step(dt, c); const k = phase(t - start); if (k > 0 || moving) { pose(k); moving = k > 0; } }
      if (!inside) return; U.el.value = t - start; U.gap.value = Math.max(STROKE, start - prev); U.rate.value = .35 + Math.min(1.4, c.speed / 18); U.glow.value += (glow - U.glow.value) * .12; if (!LITE || (odd = !odd)) draw();
    },
  };
  clear(); pose(0); return api;
}
