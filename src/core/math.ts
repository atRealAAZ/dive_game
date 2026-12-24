import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Framerate-onafhankelijke demping: hoeveel van het verschil in dt wordt ingelopen. */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export function rng(seed: number) {
  let s = seed >>> 0;
  const f = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return f;
}
export type Rng = () => number;

// ---- Waarderuis (snel, deterministisch) ----
const P = new Uint8Array(512);
const V = new Float32Array(256);
{
  const r = rng(90210);
  const a = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  for (let i = 0; i < 512; i++) P[i] = a[i & 255];
  for (let i = 0; i < 256; i++) V[i] = r() * 2 - 1;
}
export function noise2(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let u = x - xi, v = y - yi;
  u = u * u * u * (u * (u * 6 - 15) + 10);
  v = v * v * v * (v * (v * 6 - 15) + 10);
  const X = xi & 255, Y = yi & 255;
  const a = P[X] + Y, b = P[X + 1] + Y;
  const n00 = V[P[a]], n10 = V[P[b]], n01 = V[P[a + 1]], n11 = V[P[b + 1]];
  return n00 + (n10 - n00) * u + (n01 - n00 + (n00 - n10 - n01 + n11) * u) * v;
}
export function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const X = xi & 255, Y = yi & 255, Z = zi & 255;
  const a = P[X] + Y, b = P[X + 1] + Y;
  const aa = P[a & 255] + Z, ab = P[(a + 1) & 255] + Z, ba = P[b & 255] + Z, bb = P[(b + 1) & 255] + Z;
  const l = (p: number, q: number, t: number) => p + (q - p) * t;
  return l(
    l(l(V[P[aa]], V[P[ba]], u), l(V[P[ab]], V[P[bb]], u), v),
    l(l(V[P[aa + 1]], V[P[ba + 1]], u), l(V[P[ab + 1]], V[P[bb + 1]], u), v), w);
}
export function fbm2(x: number, y: number, oct = 4) {
  let s = 0, a = 0.5;
  for (let i = 0; i < oct; i++) { s += a * noise2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; }
  return s;
}

/** Vloeiend minimum; k is de mengafstand. */
export function smin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = new THREE.Vector3(0, 1, 0);

const _m = new THREE.Matrix4(), _o = new THREE.Vector3(), _t = new THREE.Vector3();
/** Quaternion die +Z in de richting dir legt. */
export function lookQuat(dir: THREE.Vector3, out = new THREE.Quaternion(), up = UP) {
  _t.copy(dir);
  if (_t.lengthSq() < 1e-8) return out;
  _m.lookAt(_t, _o.set(0, 0, 0), up);
  return out.setFromRotationMatrix(_m);
}
