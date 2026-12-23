// Свет в салоне: сам по себе он тёмный. Фонари и луна светят только через окна, приборы дают слабый отсвет.
// Вместо карт теней для каждой точки проверяем, выходит ли луч к лампе через стекло, а не через крышу, дверь или стойку.
import * as T from 'three';

// Рельеф кожи и пластика: клетки-морщинки. rg: наклон, b: блеск
let grainT = null;
function grain() {
  if (grainT) return grainT; const N = 256, M = 44, r = Float32Array.from({ length: M * M * 3 }, Math.random), H = new Float32Array(N * N), d = new Uint8Array(N * N * 4), w = i => (i + N) % N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x / N * M, b = y / N * M, i = Math.floor(a), j = Math.floor(b); let f = 9, s = 9, k = 0;
    for (let v = j - 1; v <= j + 1; v++) for (let u = i - 1; u <= i + 1; u++) { const q = ((v + M) % M * M + (u + M) % M) * 3, e = (u + r[q] - a) ** 2 + (v + r[q + 1] - b) ** 2; if (e < f) { s = f; f = e; k = r[q + 2]; } else if (e < s) s = e; }
    H[y * N + x] = (1 - Math.exp(-(Math.sqrt(s) - Math.sqrt(f)) * 5)) * .8 + k * .2;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; d[o] = Math.max(0, Math.min(255, 128 + 170 * (H[y * N + w(x - 1)] - H[y * N + w(x + 1)]))); d[o + 1] = Math.max(0, Math.min(255, 128 + 170 * (H[w(y - 1) * N + x] - H[w(y + 1) * N + x]))); d[o + 2] = 255 * H[y * N + x]; d[o + 3] = 255; }
  grainT = new T.DataTexture(d, N, N); grainT.wrapS = grainT.wrapT = T.RepeatWrapping; grainT.generateMipmaps = true; grainT.minFilter = T.LinearMipmapLinearFilter; grainT.magFilter = T.LinearFilter; grainT.anisotropy = 4; grainT.needsUpdate = true; return grainT;
}

const chunk = () => {
  let s = T.ShaderChunk.lights_fragment_begin; const put = (re, add) => { if (!re.test(s)) console.warn('cabin: свет не подключён', re); s = s.replace(re, m => m + add); };
  put(/getPointLightInfo\(\s*pointLight[^;]*;/, '\n if (cIn > .5) directLight.color *= max(directLight.color.r, directLight.color.g) > .003 ? cabSee(cabBody(pointLight.position)) * uCab.x : 0.;');
  put(/getSpotLightInfo\(\s*spotLight[^;]*;/, '\n directLight.color *= 1. - cIn;');
  put(/getDirectionalLightInfo\(\s*directionalLight[^;]*;/, '\n directLight.color *= mix(1., cabSee(vCab + mat3(uBI) * (directLight.direction * mat3(viewMatrix)) * 40.) * uCab.y, cIn);');
  return s;
};

export function createCabin(N, S) {
  const box = k => { const g = N[k].geometry; g.computeBoundingBox(); return g.boundingBox; }, w = box('wind~glass'), d = box('gfl~glass'), b = box('gb~glass');
  const U = {
    uBI: { value: new T.Matrix4() }, gt: { value: grain() },
    uWin: { value: new T.Vector4(w.min.y, w.min.z, w.max.y, w.max.z) }, uBack: { value: new T.Vector4(b.min.y, b.max.z, b.max.y, b.min.z) },
    uSide: { value: new T.Vector4(d.min.y + .015, d.max.y - .01, d.max.z, Math.abs(d.min.x)) },
    uCab: { value: new T.Vector4(1.5, .9, 1.25, 0) },
    uGP: { value: [new T.Vector3(...S.cluster.at), new T.Vector3(...S.radio.at)] }, uGC: { value: [new T.Color(S.glowIn[0]), new T.Color(S.glowIn[1])] },
  };
  // rough: сила рельефа, size: размер узора в метрах
  const use = (m, rough = 0, size = .10, floor = .05, amb = 1.15) => {
    const G = { uGrain: { value: new T.Vector2(rough, 1 / size) }, uFloor: { value: floor }, uAmb: { value: amb } }; m.customProgramCacheKey = () => 'cabin2';
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U, G);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uBI; varying vec3 vCab, vOb, vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCab = (uBI * modelMatrix * vec4(transformed, 1.)).xyz; vOb = position; vOn = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform mat4 uBI; uniform mat3 normalMatrix; uniform vec4 uWin, uBack, uSide, uCab; uniform vec3 uGP[2], uGC[2]; uniform sampler2D gt; uniform vec2 uGrain; uniform float uFloor, uAmb; varying vec3 vCab, vOb, vOn;
vec3 cabBody(vec3 p){ return (uBI * vec4(cameraPosition + p * mat3(viewMatrix), 1.)).xyz; }
float band(float a, float b, float s, float x){ return smoothstep(a - s, a + s, x) * smoothstep(b + s, b - s, x); }
// Где луч из точки салона выходит наружу: стекло пропускает, металл нет
float cabSee(vec3 L){
  vec3 P = vCab, d = L - P; float far = 1e4, W = uSide.w - .04;
  float tr = d.y > 1e-4 ? max(0., uWin.z + .01 - P.y) / d.y : far, ts = max(0., W - P.x * sign(d.x)) / max(abs(d.x), 1e-4);
  vec2 nf = vec2(uWin.w - uWin.y, -(uWin.z - uWin.x)), nb = vec2(uBack.y - uBack.w, uBack.z - uBack.x);
  float df = dot(d.yz, nf), hf = dot(P.yz - uWin.xy, nf), tf = df > 1e-5 ? max(0., -hf) / df : far, db = dot(d.yz, nb), hb = dot(P.yz - uBack.xy, nb), tb = db > 1e-5 ? max(0., -hb) / db : far;
  float t = min(min(tr, ts), min(tf, tb)); vec3 Q = P + d * t;
  if (t == tr) return 0.;
  if (t == ts) { float A = uWin.y + (Q.y - uWin.x) / (uWin.z - uWin.x) * (uWin.w - uWin.y); return band(uSide.x, uSide.y, .016, Q.y) * smoothstep(.07, .12, Q.z - A) * (1. - band(uSide.z, uSide.z + .10, .018, Q.z)) * smoothstep(uSide.z + .95, uSide.z + .85, Q.z); }
  if (t == tf) return .85 * smoothstep(-.01, .03, Q.y - uWin.x) * smoothstep(W + .01, W - .05, abs(Q.x) + .10 * (Q.y - uWin.x) / (uWin.z - uWin.x));
  return .55 * smoothstep(0., .03, Q.y - uBack.x) * smoothstep(W, W - .06, abs(Q.x));
}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
vec3 oa = abs(vOn); vec2 guv = (oa.x > oa.y && oa.x > oa.z ? vOb.zy : oa.y > oa.z ? vOb.xz : vOb.xy) * uGrain.y; vec3 gr = texture2D(gt, guv).rgb; float gk = min(1., uGrain.x); roughnessFactor = clamp(roughnessFactor + (.5 - gr.b) * .30 * gk, .05, 1.);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec2 q = (gr.rg - .502) * uGrain.x; vec3 o = oa.x > oa.y && oa.x > oa.z ? vec3(0., q.y, q.x) : oa.y > oa.z ? vec3(q.x, 0., q.y) : vec3(q, 0.); normal = normalize(normal + normalMatrix * o); }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat cIn = step(abs(vCab.x), uSide.w + .03) * step(uWin.y - .25, vCab.z) * step(vCab.z, uBack.y) * step(vCab.y, uWin.z + .06); totalEmissiveRadiance *= mix(.5, uFloor, cIn);')
        .replace('#include <lights_fragment_begin>', chunk())
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec3 nw = mat3(uBI) * inverseTransformDirection(normal, viewMatrix); float up = nw.y * .5 + .5, open = smoothstep(.45, uSide.x + .15, vCab.y); float am = uAmb * uCab.z * (.22 + .78 * up * up) * (.15 + .85 * open);
  reflectedLight.indirectDiffuse *= mix(1., am, cIn); reflectedLight.indirectSpecular *= mix(1., am * .6, cIn);
  for (int i = 0; i < 2; i++) { vec3 v = uGP[i] - vCab; float q = dot(v, v), front = smoothstep(-.02, .06, -v.z); reflectedLight.directDiffuse += cIn * diffuseColor.rgb * uGC[i] * max(0., dot(nw, v) / sqrt(q + 1e-4)) * front * .030 / (q + .025); } }`);
    };
    return m;
  };
  return { U, use, sync(body) { body.updateWorldMatrix(true, false); U.uBI.value.copy(body.matrixWorld).invert(); } };
}
