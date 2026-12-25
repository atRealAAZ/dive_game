import * as THREE from 'three';
import { rng } from '../core/math';

/** Tegelbare ruis: R,G = twee ruisvelden, B,A = helling van R (voor reliëf). */
function noiseTexture() {
  const N = 256, r = rng(7);
  const layer = () => {
    const out = new Float32Array(N * N);
    let amp = 1;
    for (const cells of [6, 12, 24, 48]) {
      const g = new Float32Array(cells * cells).map(() => r());
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = (x / N) * cells, fy = (y / N) * cells;
        const xi = Math.floor(fx), yi = Math.floor(fy);
        let u = fx - xi, v = fy - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const x1 = (xi + 1) % cells, y1 = (yi + 1) % cells;
        out[y * N + x] += amp * ((g[yi * cells + xi] * (1 - u) + g[yi * cells + x1] * u) * (1 - v) + (g[y1 * cells + xi] * (1 - u) + g[y1 * cells + x1] * u) * v);
      }
      amp *= 0.5;
    }
    let lo = 9, hi = -9;
    for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    return out.map((v) => (v - lo) / (hi - lo));
  };
  const a = layer(), b = layer();
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    const gx = a[y * N + ((x + 1) % N)] - a[y * N + ((x + N - 1) % N)];
    const gy = a[((y + 1) % N) * N + x] - a[((y + N - 1) % N) * N + x];
    d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255;
    d[i * 4 + 2] = Math.max(0, Math.min(255, 128 + gx * 1100)); d[i * 4 + 3] = Math.max(0, Math.min(255, 128 + gy * 1100));
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/**
 * Steen en rots van dichtbij: scherpe barsten, schilfers en korrel. Tegelbaar.
 * R = hoogte, G,B = helling, A = donkere voegen.
 */
function rockTexture() {
  const N = 512, r = rng(23), H = new Float32Array(N * N), C = new Float32Array(N * N);
  /** Tegelbare golfruis met `cells` vakken, `oct` lagen. */
  const fbm = (cells: number, oct: number) => {
    const out = new Float32Array(N * N); let amp = 1, sum = 0;
    for (let o = 0; o < oct; o++, cells *= 2, amp *= 0.55) { sum += amp; const g = new Float32Array(cells * cells).map(() => r()); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const fx = (x / N) * cells, fy = (y / N) * cells, xi = Math.floor(fx), yi = Math.floor(fy); let u = fx - xi, v = fy - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const x1 = (xi + 1) % cells, y1 = (yi + 1) % cells; out[y * N + x] += amp * ((g[yi * cells + xi] * (1 - u) + g[yi * cells + x1] * u) * (1 - v) + (g[y1 * cells + xi] * (1 - u) + g[y1 * cells + x1] * u) * v); } }
    return out.map((v) => v / sum);
  };
  const wx = fbm(5, 5), wy = fbm(5, 5), base = fbm(6, 6), mask = fbm(4, 3), ridge = fbm(7, 5), sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // breukvlakken: cellen met zwaar vervormde randen, die maar hier en daar echt openbarsten
  const cells = (n: number, bend: number, f: (gap: number, id: number, i: number) => void) => {
    const px = new Float32Array(n * n), py = new Float32Array(n * n), id = new Float32Array(n * n); for (let i = 0; i < n * n; i++) { px[i] = r(); py[i] = r(); id[i] = r(); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const q0 = y * N + x, fx = (x / N) * n + (wx[q0] - 0.5) * bend + n, fy = (y / N) * n + (wy[q0] - 0.5) * bend + n, xi = Math.floor(fx), yi = Math.floor(fy); let a = 9, b = 9, k = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = ((yi + j + n) % n) * n + ((xi + i + n) % n), dx = xi + i + px[q] - fx, dy = yi + j + py[q] - fy, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; k = id[q]; } else if (d < b) b = d; }
      f(Math.sqrt(b) - Math.sqrt(a), k, q0);
    }
  };
  for (let i = 0; i < N * N; i++) H[i] = base[i] * 0.85 + Math.pow(1 - Math.abs(ridge[i] * 2 - 1), 3) * 0.28 - 0.12;
  cells(5, 3.4, (g, id, i) => { const m = sm(0.5, 0.64, mask[i]); H[i] += (id - 0.5) * 0.2 * sm(0, 0.3, g) - 0.16 * m * (1 - sm(0, 0.07, g)); C[i] = Math.max(C[i], m * Math.pow(1 - Math.min(1, g * 13), 2)); });
  cells(13, 3.8, (g, id, i) => { const m = sm(0.56, 0.42, mask[i]); H[i] += (id - 0.5) * 0.1 * sm(0, 0.35, g) - 0.07 * m * (1 - sm(0, 0.1, g)); C[i] = Math.max(C[i], 0.45 * m * Math.pow(1 - Math.min(1, g * 9), 2)); });
  for (let i = 0; i < N * N; i++) H[i] += (r() - 0.5) * 0.035;
  const d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, gx = H[y * N + ((x + 1) % N)] - H[y * N + ((x + N - 1) % N)], gy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x], c = (v: number) => Math.max(0, Math.min(255, v)); d[i * 4] = c(H[i] * 255); d[i * 4 + 1] = c(128 + gx * 900); d[i * 4 + 2] = c(128 + gy * 900); d[i * 4 + 3] = c(C[i] * 255); }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

export const PL = 8;
const col = (h = 0) => new THREE.Color(h);

/** Gedeelde uniforms: één keer per frame bijgewerkt, door elk materiaal gebruikt. */
export const G = {
  uTime: { value: 0 },
  uNoise: { value: noiseTexture() },
  uRock: { value: rockTexture() },
  // schaduwkaart: beeld, matrix en (kracht zon, kracht lamp, texel, afstand tot het vlak)
  uShMap: { value: null as THREE.Texture | null }, uShM: { value: new THREE.Matrix4() }, uShK: { value: new THREE.Vector4() },
  uFogUp: { value: col() }, uFogMid: { value: col() }, uFogDown: { value: col() },
  uFogD: { value: 0.01 },
  uSunC: { value: col(0xffffff) }, uSunDir: { value: new THREE.Vector3(0.28, 0.9, 0.34).normalize() },
  uAmbUp: { value: col() }, uAmbDown: { value: col() },
  uCaus: { value: 1 },
  uLampP: { value: new THREE.Vector3() }, uLampD: { value: new THREE.Vector3(0, 0, -1) }, uLampC: { value: col() },
  uPlayer: { value: new THREE.Vector3() },
  uPL: { value: Array.from({ length: PL }, () => new THREE.Vector4(0, 9999, 0, 1)) },
  uPLc: { value: Array.from({ length: PL }, () => col()) },
  uGlow: { value: 1 },
  uDark: { value: new THREE.Vector4(0, 9999, 0, 1) },
  /** 0..1: de Dover is dichtbij. Kleur loopt uit de wereld weg en planten trekken zich terug. */
  uGloom: { value: 0 },
  uWave: { value: new THREE.Vector4(0, 0, 0, -1) },
};

export const WATER_GLSL = /* glsl */ `
uniform vec3 uFogUp, uFogMid, uFogDown, uSunC, uSunDir; uniform float uFogD, uTime; uniform sampler2D uNoise;
vec3 waterCol(vec3 d){
  vec3 c = mix(uFogMid, uFogUp, smoothstep(0.0, 0.95, d.y));
  c = mix(c, uFogDown, smoothstep(0.05, -0.85, d.y));
  return c + uFogUp * pow(max(dot(d, uSunDir), 0.0), 10.0) * 0.4 * min(1.0, uSunC.g);
}
float fogAmt(float dist){ float x = dist * uFogD; return 1.0 - exp(-x * x * 0.55 - x * 0.75); }
`;

const VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
attribute vec3 color; attribute float aGlow;
uniform float uTime; uniform vec3 uPlayer; uniform float uGloom; uniform vec4 uDark;
varying vec3 vC; varying float vG; varying vec3 vW; varying vec3 vN; varying vec2 vAO; varying float vReact; varying vec3 vL; varying float vThin;
#ifdef TERRAIN
attribute vec2 aAO;
#endif
#ifdef SWIM
attribute vec3 aDef; uniform float uPhase; uniform vec4 uSwim; uniform float uPulse; uniform float uSpread;
#endif
#ifdef INST
attribute vec3 aICol; attribute vec2 aIPh;
#endif
#ifdef SWAY
attribute float aSway;
uniform vec3 uSway;
#endif
#ifdef TEX
attribute vec2 aUV; varying vec2 vUV;
#endif
void main(){
  #ifdef TEX
    vUV = aUV;
  #endif
  vec3 transformed = position; vec3 objectNormal = normal;
  vC = color; vThin = step(5.0, aGlow); vG = mod(aGlow, 100.0) - 10.0 * vThin; vThin += floor(aGlow / 100.0) / 63.0; vReact = 0.0; vL = position;
  float ph = 0.0;
  #ifdef INST
    vC *= aICol; ph = aIPh.x;
  #endif
  #ifdef SWIM
    float f = uPhase + ph;
    #ifdef INST
      f = uPhase * aIPh.y + ph;
    #endif
    float w = f - transformed.z * uSwim.y;
    transformed.x += sin(w) * uSwim.x * aDef.x;
    objectNormal.z += cos(w) * uSwim.x * uSwim.y * aDef.x * objectNormal.x;
    transformed.y += sin(f - abs(position.x) * uSwim.w) * uSwim.z * aDef.y;
    // uPulse > 0: klokvorm rond de y-as, < 0: rond de zwemas
    float q = (sin(f + aDef.z) * abs(uPulse) + uSpread) * aDef.z;
    if (uPulse >= 0.0) { transformed.xz *= 1.0 + q; transformed.y -= q * 0.4; } else { transformed.xy *= 1.0 + q; transformed.z *= 1.0 - q * 0.12; }
  #endif
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 wp = vec4(transformed, 1.0); vec3 nn = objectNormal;
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp; nn = mat3(instanceMatrix) * nn;
    vec3 base = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
    #ifdef SWAY
      // planten vlak voor de camera krimpen weg in plaats van het beeld te vullen
      float isc = length(instanceMatrix[1].xyz); wp.xyz = mix(instanceMatrix[3].xyz, wp.xyz, smoothstep(0.7 * isc, 2.2 * isc + 0.9, distance(cameraPosition, base)));
      wp.xyz = mix(instanceMatrix[3].xyz, wp.xyz, 1.0 - min(1.0, uGloom * 1.15) * 0.93 * smoothstep(74.0, 40.0, distance(base, uDark.xyz)));
    #endif
  #else
    vec3 base = modelMatrix[3].xyz;
  #endif
  wp = modelMatrix * wp; nn = mat3(modelMatrix) * nn;
  #ifdef SWAY
    float s = aSway * aSway;
    vec2 flow = vec2(sin(uTime * 0.55 + base.x * 0.11 + base.z * 0.07 - wp.y * uSway.y), cos(uTime * 0.43 + base.z * 0.13 + base.x * 0.05 - wp.y * uSway.y * 0.8));
    flow.x += 0.35 * sin(uTime * 1.7 + base.x * 0.9 + wp.y * 0.6);
    wp.xz += flow * uSway.x * s;
    vec3 dp = wp.xyz - uPlayer; float dl = length(dp);
    float push = exp(-dl * dl * 0.22) * aSway * uSway.z;
    wp.xyz += normalize(dp + vec3(0.001)) * push;
    vReact = exp(-dl * dl * 0.012);
  #endif
  vAO = vec2(1.0);
  #ifdef TERRAIN
    vAO = aAO;
  #endif
  vW = wp.xyz; vN = nn;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = /* glsl */ `
${WATER_GLSL}
uniform vec3 uAmbUp, uAmbDown, uLampP, uLampD, uLampC, uPlayer; uniform float uCaus, uGlow;
uniform vec4 uPL[${PL}]; uniform vec3 uPLc[${PL}]; uniform vec4 uDark, uWave; uniform float uGloom;
uniform vec3 uHi; uniform float uGlowMul; uniform float uSky; uniform float uAlpha; uniform float uDis;
varying vec3 vC; varying float vG; varying vec3 vW; varying vec3 vN; varying vec2 vAO; varying float vReact; varying vec3 vL; varying float vThin;
uniform highp sampler2DShadow uShMap; uniform mat4 uShM; uniform vec4 uShK; uniform vec2 uSkin; uniform sampler2D uRock;
/** 1 = licht, 0 = schaduw. Vijf zachte metingen; de videokaart mengt elke meting zelf al over vier punten. */
float shade(vec3 p, vec3 n){
  vec4 q = uShM * vec4(p + n * uShK.w * (1.0 + 2.0 * uShK.y), 1.0); if (q.w <= 0.0) return 1.0; q.xyz /= q.w; vec2 e = abs(q.xy - 0.5); float m = max(e.x, e.y); if (m > 0.5 || q.z > 1.0) return 1.0;
  float r = uShK.z * 1.7, z = q.z - (uShK.y > 0.0 ? 0.00025 : 0.0009), s = texture(uShMap, vec3(q.xy, z)) * 2.0;
  s += texture(uShMap, vec3(q.xy + vec2(r, r * 0.4), z)) + texture(uShMap, vec3(q.xy + vec2(-r * 0.4, r), z)) + texture(uShMap, vec3(q.xy + vec2(-r, -r * 0.4), z)) + texture(uShMap, vec3(q.xy + vec2(r * 0.4, -r), z));
  return mix(s / 6.0, 1.0, smoothstep(0.42, 0.5, m) * step(uShK.y, 0.0));
}
#ifdef TEX
varying vec2 vUV; uniform sampler2D uMap, uNor, uMat; uniform vec3 uBand;
#endif
#ifdef ROCKY
vec3 rock(vec3 p, vec3 n, float s, float k, out vec2 t){
  vec3 w = pow(abs(n), vec3(6.0)); w /= w.x + w.y + w.z; vec4 a = texture2D(uRock, p.zy * s), b = texture2D(uRock, p.xz * s), c = texture2D(uRock, p.xy * s);
  t = a.ra * w.x + b.ra * w.y + c.ra * w.z; vec2 ga = a.gb - 0.5, gb = b.gb - 0.5, gc = c.gb - 0.5;
  return normalize(n - k * (vec3(0.0, ga.y, ga.x) * w.x + vec3(gb.x, 0.0, gb.y) * w.y + vec3(gc.x, gc.y, 0.0) * w.z));
}
vec3 bump(vec3 p, vec3 n, float s, float k, out vec2 t){
  vec3 w = pow(abs(n), vec3(5.0)); w /= w.x + w.y + w.z;
  vec4 a = texture2D(uNoise, p.zy * s), b = texture2D(uNoise, p.xz * s), c = texture2D(uNoise, p.xy * s);
  t = a.rg * w.x + b.rg * w.y + c.rg * w.z;
  vec2 ga = a.ba - 0.5, gb = b.ba - 0.5, gc = c.ba - 0.5;
  return normalize(n - k * (vec3(0.0, ga.y, ga.x) * w.x + vec3(gb.x, 0.0, gb.y) * w.y + vec3(gc.x, gc.y, 0.0) * w.z));
}
#endif
void main(){
  vec3 n = normalize(vN);
  vec3 toC = cameraPosition - vW; float dist = length(toC); vec3 v = toC / dist;
  #ifdef DOUBLE
    if (dot(n, v) < 0.0) n = -n;
  #endif
  #ifdef HOLLOW
    // natte, gerimpelde huid; bij het oplossen brandt hij weg in randen van licht
    vec2 hq = vL.zy * 0.11 + vL.x * 0.07; float hn = texture2D(uNoise, hq).r * 0.65 + texture2D(uNoise, hq * 3.7).g * 0.35;
    float edge = 0.0; if (uDis > 0.0) { float c = hn - mix(0.1, 0.95, uDis); if (c < 0.0) discard; edge = smoothstep(0.045, 0.0, c); }
    vec4 hb = texture2D(uNoise, vL.zy * 0.42 + vL.x * 0.2), hc = texture2D(uNoise, vL.xz * 0.5);
    #ifndef TEX
    n = normalize(n + (vec3(0.0, hb.b, hb.a) - vec3(0.0, 0.5, 0.5)) * 0.9 + (vec3(hc.b, 0.0, hc.a) - vec3(0.5, 0.0, 0.5)) * 0.6);
    #endif
  #endif
  float glint = 0.0; vec3 base = vC; float glow = vG; float ao = vAO.x, sky = vAO.y * uSky;
  #ifdef TEX
    // gebakken huid: kleur, reliëf, glans (r), gloeibiezen (g) en holtes (b)
    vec3 tm = texture2D(uMat, vUV).rgb; base *= texture2D(uMap, vUV).rgb; ao *= tm.b;
    #ifdef SUIT
    float cloth = (1.0 - smoothstep(0.38, 0.46, tm.r)) * (1.0 - smoothstep(2.0, 7.0, dist));
    #endif
    vec2 bmp = texture2D(uNor, vUV).xy * 2.0 - 1.0;
    #ifdef SUIT
    vec4 wv = texture2D(uNoise, vUV * 34.0); bmp += (wv.ba - 0.5) * 0.30 * cloth; base *= 1.0 + (wv.r - 0.5) * 0.30 * cloth;
    #endif
    float bz = sqrt(max(1.0 - dot(bmp, bmp), 0.05));
    vec3 e0 = dFdx(vW), e1 = dFdy(vW), p1 = cross(e1, n), p0 = cross(n, e0); vec2 u0 = dFdx(vUV), u1 = dFdy(vUV); vec3 tx = p1 * u0.x + p0 * u1.x, ty = p1 * u0.y + p0 * u1.y; float td = max(dot(tx, tx), dot(ty, ty));
    if (td > 0.0) n = normalize((tx * bmp.x + ty * bmp.y) * inversesqrt(td) + n * bz);
    #ifdef SUIT
    vec3 bc = vL.z < -1.1 ? vec3(0.57, 0.33, 1.0) : vL.z < -0.13 ? vec3(0.12, 0.68, 1.0) : vec3(1.0, 0.52, 0.12); float bk = (vL.z < -1.1 ? uBand.z : vL.z < -0.13 ? uBand.y : uBand.x) * tm.g; base = mix(base, bc, min(1.0, bk * 2.0)); glow += bk;
    #else
    glow += tm.g * 2.0;
    #endif
  #endif
  #ifdef ROCKY
    vec2 t1, t2;
    vec3 n0 = n;
    n = bump(vW, n, 0.045, 1.5, t1);
    if (dist < 60.0) { vec3 n2 = bump(vW, n, 0.21, 0.9, t2); n = normalize(mix(n2, n, smoothstep(30.0, 60.0, dist))); } else t2 = vec2(0.5);
  #ifndef TERRAIN
    base *= 0.66 + 0.5 * t1.r + 0.34 * (t2.g - 0.5);
    if (dist < 34.0) { vec2 r1, r2; float nk = smoothstep(34.0, 14.0, dist), nf = smoothstep(12.0, 4.0, dist); vec3 a = rock(vW, n, 0.19, 1.5, r1); n = normalize(mix(n, a, nk)); base *= mix(1.0, (0.74 + 0.5 * r1.r) * (1.0 - 0.62 * r1.g), nk); if (nf > 0.0) { a = rock(vW + 3.7, n, 0.71, 1.1, r2); n = normalize(mix(n, a, nf)); base *= mix(1.0, (0.8 + 0.4 * r2.r) * (1.0 - 0.4 * r2.g), nf); } }
    #ifdef STONEDUST
      base = mix(base, uFogUp * 0.35 + base * 0.5, smoothstep(0.55, 0.95, n0.y) * 0.45);
    #endif
  #else
    float flat_ = smoothstep(0.72, 0.93, n0.y) * smoothstep(-170.0, -140.0, vW.y);
    float rp = sin((vW.x * 0.9 + vW.z * 2.1) * 1.3 + t1.r * 9.0);
    n = normalize(n + vec3(0.10, 0.0, 0.22) * rp * flat_ * smoothstep(55.0, 12.0, dist));
    base *= 0.62 + 0.55 * t1.r + 0.28 * (t2.g - 0.5) + 0.05 * rp * flat_;
    if (dist < 16.0) { vec2 t3; float nk = smoothstep(16.0, 5.0, dist); vec3 n3 = bump(vW, n, 0.83, 0.75, t3); n = normalize(mix(n, n3, nk)); base *= 1.0 + (t3.r + t3.g - 1.0) * 0.42 * nk; }
    // rots: barsten en schilfers; zand: losse korrels die glinsteren
    if (dist < 40.0) { vec2 r1, r2; float nk = smoothstep(40.0, 15.0, dist) * (1.0 - flat_), nf = smoothstep(13.0, 4.0, dist) * (1.0 - flat_ * 0.75); if (nk > 0.01) { vec3 a = rock(vW, n0, 0.115, 1.9, r1); n = normalize(mix(n, normalize(a + n - n0), nk)); base *= mix(1.0, (0.7 + 0.58 * r1.r) * (1.0 - 0.6 * r1.g), nk); }
      if (nf > 0.01) { vec3 a = rock(vW + 5.1, n0, 0.47, 1.4, r2); n = normalize(mix(n, normalize(a + n - n0), nf)); base *= mix(1.0, (0.78 + 0.44 * r2.r) * (1.0 - 0.45 * r2.g * (1.0 - flat_)), nf); }
      if (flat_ > 0.01 && dist < 14.0) { float gr = texture2D(uRock, vW.xz * 1.9).r, g2 = texture2D(uNoise, vW.xz * 5.3).g; float fk = flat_ * smoothstep(14.0, 4.0, dist); base *= 1.0 + (gr + g2 - 1.05) * 0.26 * fk; glint = step(0.93, g2) * step(0.62, gr) * fk; } }
    // lichtgevende aderen in de diepte
    float vz = smoothstep(-168.0, -195.0, vW.y);
    if (vz > 0.0) {
      vec2 u1, u2; bump(vW, n0, 0.018, 0.0, u1); bump(vW + 13.0, n0, 0.009, 0.0, u2);
      float rdg = 1.0 - smoothstep(0.0, 0.017, abs(u1.r - 0.5)); rdg *= smoothstep(0.56, 0.74, u2.g);
      vec3 vein = mix(vec3(0.05, 0.75, 0.62), mix(vec3(0.75, 0.16, 0.9), vec3(0.1, 0.7, 1.0), u2.r), smoothstep(-300.0, -335.0, vW.y));
      base += vein * rdg * vz * 0.22; glow += rdg * vz * 0.34 * (0.7 + 0.3 * sin(uTime * 0.6 + vW.x * 0.1 + vW.z * 0.07));
    }
  #endif
  #endif
  #ifdef SKIN
    // huid: schubben (y = 1) of poriën en vlekken (y = 2), in de maat van het dier zelf
    float sk = step(vThin, 0.5) * smoothstep(0.9, 0.3, fwidth(vL.z * uSkin.x) + fwidth(vL.y * uSkin.x)); vec3 sn = n;
    if (sk > 0.01 && uSkin.y < 1.5) {
      // dakpannen: de achterrand van elke schub is een boog, rijen verspringen een halve schub
      vec2 q = vec2(vL.z * 0.8, vL.y + abs(vL.x) * 0.7) * uSkin.x; float row = floor(q.y), fy = fract(q.y) * 2.0 - 1.0; q.x += 0.5 * mod(row, 2.0) - 0.55 * fy * fy; float f = fract(q.x), h = fract(sin(dot(vec2(floor(q.x), row), vec2(12.99, 78.23))) * 43758.5);
      base *= 1.0 + sk * ((h - 0.5) * 0.12 + 0.1 * (1.0 - f) - 0.26 * smoothstep(0.62, 1.0, f)); sn = normalize(n + (vec3(0.0, fy * 0.22, 0.2 - f * 0.4) + (h - 0.5) * 0.16) * sk); glint = sk * smoothstep(0.75, 0.2, f) * step(0.55, h) * h;
    } else if (sk > 0.01) { vec2 q = vec2(vL.z, vL.y * 0.8 + vL.x * 0.6) * uSkin.x * 0.05; vec4 a = texture2D(uNoise, q * 2.1), b = texture2D(uRock, q * 3.3); base *= 1.0 + sk * ((a.r - 0.5) * 0.5 - b.a * 0.22 + (b.r - 0.5) * 0.24); sn = normalize(n + vec3(0.0, a.b - 0.5 + b.g - 0.5, a.a - 0.5 + b.b - 0.5) * 0.55 * sk); }
    n = sn;
  #endif
  // vThin: vinnen, waar licht van achteren doorheen valt
  float thin = step(0.5, vThin);
  if (thin > 0.5) { float r = (vThin - 1.0) * 11.0, w = fwidth(r), ln = smoothstep(0.55, 0.05, abs(fract(r) - 0.5) * 2.0) * smoothstep(0.7, 0.2, w); base *= 1.06 - 0.26 * ln; thin *= 1.0 - 0.45 * ln; }
  float shd = uShK.x + uShK.y > 0.0 && dist < 75.0 ? shade(vW, normalize(vN) * sign(dot(normalize(vN), v) + 0.0001)) : 1.0;
  float dayl = exp(min(vW.y, 0.0) * 0.0115);
  float nl = dot(n, uSunDir);
  float sun = (max(nl * 0.8 + 0.2, 0.0) + thin * max(-nl, 0.0) * 0.75) * dayl * sky * mix(1.0, shd, uShK.x);
  if (uCaus > 0.01 && vW.y > -75.0) {
    vec2 q = vW.xz - uSunDir.xz * (vW.y / uSunDir.y);
    float a = texture2D(uNoise, q * 0.030 + vec2(uTime * 0.0075, uTime * 0.004)).r, b = texture2D(uNoise, q * 0.027 + vec2(-uTime * 0.006, uTime * 0.0065) + 0.37).g;
    float c = pow(max(0.0, 1.0 - abs(a - b) * 3.4), 7.0);
    sun *= 0.72 + c * 1.7 * uCaus * smoothstep(-75.0, -12.0, vW.y) * max(n.y, 0.0);
  }
  vec3 amb = mix(uAmbDown, uAmbUp, n.y * 0.5 + 0.5) * ao * mix(0.55, 1.0, sky) * mix(1.0, 0.72 + 0.28 * shd, uShK.x);
  vec3 L = uSunC * sun * ao + amb;
  // lamp
  vec3 lv = uLampP - vW; float ld = length(lv); lv /= ld;
  float cone = smoothstep(0.76, 0.975, dot(-lv, uLampD));
  float ndl = max(dot(n, lv) * 0.75 + 0.25, 0.0); ndl = max(ndl, thin * max(-dot(n, lv), 0.0) * 0.8);
  cone *= mix(1.0, shd, uShK.y);
  #ifndef ROCKY
    ndl *= 0.42; // lichte dieren en planten vlakbij de lamp niet laten uitbijten
  #endif
  L += uLampC * ndl * (1.0 - 0.75 * clamp(glow * 1.6, 0.0, 1.0)) * (cone * (0.15 + 0.85 * smoothstep(1.0, 12.0, ld)) * 60.0 / (26.0 + ld * ld * 0.20) + 0.30 / (1.0 + ld * ld * 0.04));
  for (int i = 0; i < ${PL}; i++) {
    vec3 pv = uPL[i].xyz - vW; float pd = length(pv); float r = uPL[i].w;
    float at = max(0.0, 1.0 - pd / r); at *= at;
    L += uPLc[i] * at * max(dot(n, pv / max(pd, 0.01)) * 0.7 + 0.3, 0.0);
  }
  #ifdef HOLLOW
    L *= 0.62;
  #endif
  vec3 c = base * L;
  float fr = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
  c += fr * (uFogUp * 0.30 * ao + uLampC * cone * 0.03) * (0.4 + base);
  if (glint > 0.0) { vec3 gh = normalize(uSunDir + v); c += (uSunC * dayl * sky * shd * pow(max(dot(n, gh), 0.0), 26.0) * 1.1 + uLampC * cone * pow(max(dot(n, normalize(lv + v)), 0.0), 22.0) * 5.0 / (12.0 + ld * ld * 0.4)) * glint; }
  #ifdef TEX
    { float ex = exp2(3.0 + 5.5 * tm.r), pw = tm.r * tm.r * (0.10 + ex * 0.006); vec3 h1 = normalize(uSunDir + v), h2 = normalize(lv + v);
      c += uSunC * pow(max(dot(n, h1), 0.0), ex) * pw * 1.3 * dayl * sky * ao * mix(1.0, shd, uShK.x) + uLampC * pow(max(dot(n, h2), 0.0), ex) * pw * cone * 40.0 / (24.0 + ld * ld * 0.4) + waterCol(reflect(-v, n)) * (0.04 + 0.5 * fr) * tm.r * tm.r * ao; }
  #endif
  #ifdef SHINY
    vec3 hv = normalize(uSunDir + v); c += uSunC * pow(max(dot(n, hv), 0.0), 60.0) * dayl * 0.28 * sky * mix(1.0, shd, uShK.x);
    vec3 hl = normalize(lv + v); c += uLampC * pow(max(dot(n, hl), 0.0), 30.0) * cone * 14.0 / (24.0 + ld * ld * 0.4);
  #endif
  // eigen licht
  float g = glow * uGlowMul * uGlow;
  g *= 1.0 + vReact * 1.6;
  #ifndef OWN
    g *= smoothstep(uDark.w * 0.45, uDark.w, distance(vW, uDark.xyz)) * 0.94 + 0.06;
  #endif
  if (uWave.w >= 0.0) { float wd = distance(vW, uWave.xyz); g *= 1.0 + 0.45 * smoothstep(uWave.w, uWave.w - 25.0, wd); c += vC * 2.5 * exp(-abs(wd - uWave.w) * 0.14) * step(vW.y, -280.0); }
  c += base * g * 1.75;
  c += uHi * (0.12 + fr * 1.6);
  #ifdef HOLLOW
    c += fr * vec3(0.16, 0.20, 0.42) * 0.55 + edge * mix(vec3(1.0, 0.55, 0.2), vec3(0.6, 0.95, 1.0), hc.r) * 2.2;
  #endif
  #ifndef OWN
    c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * vec3(0.62, 0.74, 0.92), uGloom * 0.82);
  #endif
  float fog = fogAmt(dist);
  #ifdef HOLLOW
    fog = max(fog, clamp(-uDis, 0.0, 1.0));
  #endif
  // licht dringt door de mist heen
  float fogE = fog * (1.0 - 0.35 * clamp(g, 0.0, 1.0));
  vec3 w = waterCol(-v);
  #ifdef JELLY
    float a = clamp(fr * 1.1 + 0.16 + glow * 0.5, 0.0, 1.0) * uAlpha;
    gl_FragColor = vec4(c * a * (1.0 - fog) * 1.25, a * (1.0 - fog) * 0.55);
  #else
    gl_FragColor = vec4(mix(c, w, fogE), 1.0);
  #endif
}`;

export interface MatOpts {
  terrain?: boolean; stone?: boolean; inst?: boolean; swim?: [number, number, number, number]; pulse?: number;
  sway?: [number, number, number]; double?: boolean; shiny?: boolean; jelly?: boolean; sky?: number; glow?: number; hollow?: boolean; own?: boolean; skin?: [number, number]; tex?: THREE.Texture[]; suit?: boolean;
}
export type UMat = THREE.ShaderMaterial & { uniforms: Record<string, THREE.IUniform> };

export function mat(o: MatOpts = {}): UMat {
  const defines: Record<string, string> = {};
  if (o.terrain) { defines.TERRAIN = ''; defines.ROCKY = ''; }
  if (o.stone) { defines.ROCKY = ''; defines.STONEDUST = ''; }
  if (o.inst) defines.INST = '';
  if (o.swim || o.pulse !== undefined) defines.SWIM = '';
  if (o.sway) defines.SWAY = '';
  if (o.double) defines.DOUBLE = '';
  if (o.shiny) defines.SHINY = '';
  if (o.hollow) defines.HOLLOW = '';
  if (o.own) defines.OWN = '';
  if (o.skin) defines.SKIN = '';
  if (o.tex) defines.TEX = '';
  if (o.suit) defines.SUIT = '';
  if (o.jelly) { defines.JELLY = ''; defines.DOUBLE = ''; }
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, defines,
    side: o.double || o.jelly ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: {
      ...G,
      uPhase: { value: 0 }, uSwim: { value: new THREE.Vector4(...(o.swim ?? [0, 0, 0, 0])) }, uPulse: { value: o.pulse ?? 0 }, uSpread: { value: 0 },
      uSway: { value: new THREE.Vector3(...(o.sway ?? [0, 0, 0])) },
      uHi: { value: new THREE.Color(0, 0, 0) }, uGlowMul: { value: o.glow ?? 1 }, uSky: { value: o.sky ?? 1 }, uAlpha: { value: 1 }, uDis: { value: 0 }, uSkin: { value: new THREE.Vector2(...(o.skin ?? [1, 0])) }, ...(o.tex ? { uMap: { value: o.tex[0] }, uNor: { value: o.tex[1] }, uMat: { value: o.tex[2] }, uBand: { value: new THREE.Vector3() } } : {}),
    },
  });
  if (o.jelly) {
    m.transparent = true; m.depthWrite = false;
    m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
  }
  return m as UMat;
}

/** Simpel lichtgevend materiaal (sprites, bundels) dat wel in de mist verdwijnt. */
export function addMat(vert: string, frag: string, uniforms: Record<string, THREE.IUniform> = {}, side: THREE.Side = THREE.DoubleSide) {
  return new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: WATER_GLSL + frag, uniforms: { ...G, ...uniforms },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side,
  }) as UMat;
}
