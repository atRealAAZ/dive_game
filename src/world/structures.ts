import * as THREE from 'three';
import { Mesher, hex, mixRGB, mul, type Paint, type RGB, type Blob } from '../geo/mesher';
import { mat, addMat, type UMat } from '../render/materials';
import { clamp, damp, lerp, noise3, rng, smooth, TAU, v3 } from '../core/math';
import type { Terrain } from './terrain';
import { Mural } from './mural';
import { C, HEART_NEED, RELICS, RESTS, SHRINES } from './layout';
import type { Clear } from './flora';

const STONE: RGB[] = [hex(0xcdbb98), hex(0x9fb0bc), hex(0x7f86a0), hex(0x8d82b8)];
export interface Glow { pos: THREE.Vector3; color: THREE.Color; r: number; k: number }

/** Bouwt verweerde blokken, zuilen en beelden, en registreert meteen de botsvormen. */
class Mason {
  m = new Mesher(); private r = rng(77);
  constructor(private w: Terrain, private col: RGB, private scale = 1) {}
  paint(k = 1): Paint { return (_u, _v, p) => { const n = noise3(p.x * 0.4, p.y * 0.4, p.z * 0.4) * 0.12; return [mul(this.col, k * (0.92 + n))]; }; }
  box(c: THREE.Vector3, s: number[], q = new THREE.Quaternion(), o: { k?: number; worn?: number; solid?: boolean; seg?: number; glow?: number; col?: RGB } = {}) {
    const sg = (l: number) => Math.min(14, Math.max(2, Math.ceil((l / 1.1) * (o.seg ?? 1)))), g = new THREE.BoxGeometry(s[0], s[1], s[2], sg(s[0]), sg(s[1]), sg(s[2]));
    const p = g.attributes.position, n = g.attributes.normal, worn = (o.worn ?? 0.12) * this.scale, rd = Math.min(0.16 * this.scale, Math.min(...s) * 0.25), sd = this.r() * 90, v = v3(), i2 = v3(), e = v3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); i2.set(clamp(v.x, -s[0] / 2 + rd, s[0] / 2 - rd), clamp(v.y, -s[1] / 2 + rd, s[1] / 2 - rd), clamp(v.z, -s[2] / 2 + rd, s[2] / 2 - rd)); e.subVectors(v, i2);
      if (e.lengthSq() > rd * rd * 1.01) { e.normalize(); v.copy(i2).addScaledVector(e, rd); n.setXYZ(i, e.x, e.y, e.z); }
      const k = noise3(v.x * 0.55 + sd, v.y * 0.55, v.z * 0.55) * worn; v.x += k; v.y += noise3(v.x * 0.5, v.y * 0.5 + sd, v.z * 0.5) * worn * 0.7; v.z += k * 0.8; p.setXYZ(i, v.x, v.y, v.z);
    }
    this.m.geo(g, { paint: o.col ?? this.paint(o.k), glow: o.glow, m: new THREE.Matrix4().compose(c, q, v3(1, 1, 1)) });
    if (o.solid !== false) this.w.colliders.box(c, v3(s[0] / 2, s[1] / 2, s[2] / 2), q);
    return this;
  }
  /** Gegroefde zuil. broken = hoogtefractie die nog overeind staat. */
  column(b: THREE.Vector3, h: number, r: number, broken = 1, tilt = v3(), cap = true) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt.x, tilt.y, tilt.z)), H = h * broken, s = this.r() * 50, M = new THREE.Matrix4().compose(b, q, v3(1, 1, 1));
    this.m.grid(40, 12, (u, v, o) => { const a = -u * TAU, f = 1 - 0.055 * Math.pow(0.5 + 0.5 * Math.cos(a * 14), 2), t = r * (1.04 - v * 0.14) * f + noise3(Math.cos(a) * 2 + s, v * h * 0.3, Math.sin(a) * 2) * 0.07 * r; const jag = broken < 1 && v > 0.99 ? noise3(Math.cos(a) * 1.6 + s, 2, Math.sin(a) * 1.6) * r * 0.9 : 0; o.set(Math.cos(a) * t, v * H + jag, Math.sin(a) * t); }, { paint: this.paint(), m: M }, true);
    if (broken < 1) this.m.grid(20, 2, (u, v, o) => { const a = -u * TAU, e = r * 0.88 * (1 - v); o.set(Math.cos(a) * e, H + noise3(Math.cos(a) * 1.6 + s, 2, Math.sin(a) * 1.6) * r * 0.9 * (1 - v), Math.sin(a) * e); }, { paint: this.paint(0.8), m: M }, true);
    this.box(b.clone().add(v3(0, r * 0.2, 0).applyQuaternion(q)), [r * 2.7, r * 0.7, r * 2.7], q);
    if (broken >= 1 && cap) { this.box(b.clone().add(v3(0, H + r * 0.22, 0).applyQuaternion(q)), [r * 2.5, r * 0.5, r * 2.5], q, { solid: false }); this.box(b.clone().add(v3(0, H + r * 0.65, 0).applyQuaternion(q)), [r * 2.9, r * 0.45, r * 2.9], q, { solid: false }); }
    this.w.colliders.capsule(b, b.clone().add(v3(0, H, 0).applyQuaternion(q)), r); return this;
  }
  drum(c: THREE.Vector3, r: number, l: number, yaw: number) {
    const d = v3(Math.cos(yaw), 0, Math.sin(yaw)); this.m.tube([c.clone().addScaledVector(d, -l / 2), c.clone().addScaledVector(d, l / 2)], (v) => (v < 0.01 || v > 0.99 ? r * 0.8 : r), { paint: this.paint(0.92) }, 18, 6);
    this.w.colliders.capsule(c.clone().addScaledVector(d, -l / 2), c.clone().addScaledVector(d, l / 2), r); return this;
  }
  /** Zittend stenen beeld dat een (dode) lichtbol vasthoudt. */
  statue(b: THREE.Vector3, h: number, yaw: number) {
    const u = h / 10, c = this.col, B: Blob[] = [
      { a: [0, 0.6, 0], r: [2.3, 1.0, 2.2], c }, { a: [0, 2.2, -0.5], b: [0, 5.2, -0.35], r: 1.5, r2: 1.75, c }, { a: [0, 6.0, -0.2], b: [0, 6.8, 0], r: 0.7, c }, { a: [0, 8.0, 0.15], r: [1.25, 1.45, 1.35], c },
      { a: [0, 7.9, 1.45], r: [0.85, 0.75, 0.5], c: mul(c, 0.35), cut: true, k: 0.2 }];
    for (const s of [-1, 1]) B.push({ a: [s * 1.7, 5.4, -0.3], b: [s * 2.3, 3.3, 0.5], r: 0.68, r2: 0.55, c }, { a: [s * 2.3, 3.3, 0.5], b: [s * 0.95, 3.0, 2.2], r: 0.55, r2: 0.45, c }, { a: [s * 1.0, 1.5, 0.2], b: [s * 1.7, 1.75, 2.7], r: 0.95, r2: 0.75, c }, { a: [s * 1.7, 1.75, 2.7], b: [s * 1.5, 0.1, 2.9], r: 0.72, r2: 0.6, c }, { a: [s * 1.5, 0.2, 3.3], r: [0.6, 0.4, 0.9], c });
    const M = new THREE.Matrix4().compose(b, new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), yaw), v3(u, u, u));
    this.m.sculpt(B, 0.34, { k: 0.5, m: M, paint: (p, k) => [mul(k, 0.9 + noise3(p.x * 0.8, p.y * 0.8, p.z * 0.8) * 0.2)] });
    const w = (x: number, y: number, z: number) => v3(x, y, z).applyMatrix4(M);
    this.w.colliders.capsule(w(0, 1, 0), w(0, 6, 0), 2.1 * u); this.w.colliders.capsule(w(0, 7.8, 0.1), w(0, 8.2, 0.1), 1.3 * u); this.w.colliders.capsule(w(0, 1.4, 1), w(0, 1.4, 2.8), 1.9 * u);
    return w(0, 3.5, 2.6);
  }
  mesh(o = {}) { const x = new THREE.Mesh(this.m.build(), mat({ stone: true, double: true, ...o })); x.matrixAutoUpdate = false; return x; }
}

/** Dun lichtend lijnwerk op steen. */
const glyph = () => new Mesher();
function ringLine(m: Mesher, c: THREE.Vector3, r: number, w: number, col: number, a0 = 0, a1 = TAU, n = 48) { m.grid(1, n, (u, v, o) => { const a = lerp(a0, a1, v), q = r + (u - 0.5) * w; o.set(c.x + Math.cos(a) * q, c.y, c.z + Math.sin(a) * q); }, { paint: col, glow: 1 }); }

export class Shrine {
  pos: THREE.Vector3; awake = 0; target = 0; count = 0; id: string; need: number; color: THREE.Color; mural: Mural; standing: THREE.Vector3;
  group = new THREE.Group(); private orbs: THREE.Mesh[] = []; private glyphs: UMat; private beam: THREE.Mesh; private eye: THREE.Mesh; private core: THREE.Mesh; private orbK: number[]; private shafts: THREE.Mesh[] = [];
  constructor(w: Terrain, public i: number) {
    const s = SHRINES[i]; this.id = s.id; this.need = s.need; this.color = new THREE.Color(s.color);
    const y = w.ground(s.x, s.y, s.z), c = this.pos = v3(s.x, y, s.z); this.standing = v3(s.x, y + 3.2, s.z + 9);
    const b = new Mason(w, STONE[i]), gl = glyph(), q0 = new THREE.Quaternion();
    // ronde treden
    [[8.6, -0.35], [7.0, 0.1], [5.4, 0.55]].forEach(([r, h]) => { b.m.grid(48, 5, (u, v, o) => { const a = -u * TAU, e = 1 + noise3(Math.cos(a) * 3, h, Math.sin(a) * 3) * 0.025; const R = v < 0.35 ? r : lerp(r, r - 1.7, (v - 0.35) / 0.65); o.set(c.x + Math.cos(a) * R * e, c.y + h + (v < 0.35 ? lerp(-1.2, 0.42, v / 0.35) : 0.45), c.z + Math.sin(a) * R * e); }, { paint: b.paint() }, true); });
    b.m.grid(24, 2, (u, v, o) => { const a = -u * TAU, R = 3.8 * (1 - v); o.set(c.x + Math.cos(a) * R, c.y + 1.0, c.z + Math.sin(a) * R); }, { paint: b.paint(0.95) }, true);
    w.colliders.capsule(v3(c.x, c.y - 4.4, c.z), v3(c.x, c.y - 4.3, c.z), 5.3); w.colliders.box(v3(c.x, c.y + 0.3, c.z), v3(3.9, 0.7, 3.9)); w.colliders.box(v3(c.x, c.y + 0.3, c.z), v3(3.9, 0.7, 3.9), new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), 0.785));
    for (const [r, wd] of [[3.4, 0.1], [3.05, 0.05], [6.3, 0.09]]) ringLine(gl, v3(c.x, c.y + (r > 5 ? 0.57 : 1.03), c.z), r, wd, s.color);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, d = v3(Math.cos(a), 0, Math.sin(a)), n = v3(-d.z, 0, d.x); gl.grid(1, 3, (u, v, o) => o.copy(c).addScaledVector(d, lerp(1.3, 2.8, v)).addScaledVector(n, (u - 0.5) * 0.08 + Math.sin(v * 6 + k) * 0.12).setY(c.y + 1.03), { paint: s.color, glow: 0.9 }); }
    // het oog: een open stenen ring waarin het licht ontwaakt
    const ec = v3(c.x, c.y + 5.2, c.z), arc = (a0: number, a1: number, R: number, r: number) => { const p: THREE.Vector3[] = []; for (let k = 0; k <= 16; k++) { const a = lerp(a0, a1, k / 16); p.push(v3(ec.x + Math.cos(a) * R, ec.y + Math.sin(a) * R, ec.z)); } b.m.tube(p, (v) => r * (0.75 + 0.35 * Math.sin(v * Math.PI)), { paint: b.paint() }, 9, 34); for (let k = 0; k < 16; k += 2) w.colliders.capsule(p[k], p[k + 2] ?? p[16], r); };
    arc(-1.15, 1.35, 3.3, 0.5); arc(1.8, 4.3, 3.3, 0.5);
    for (const sg of [-1, 1]) b.box(v3(c.x + sg * 1.9, c.y + 1.7, c.z), [1.1, 1.6, 1.2], new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), sg * 0.25));
    gl.grid(1, 40, (u, v, o) => { const a = lerp(-1.0, 1.25, v); o.set(ec.x + Math.cos(a) * (3.3 + (u - 0.5) * 0.12), ec.y + Math.sin(a) * (3.3 + (u - 0.5) * 0.12), ec.z + 0.56); }, { paint: s.color, glow: 1 }); gl.grid(1, 40, (u, v, o) => { const a = lerp(1.95, 4.15, v); o.set(ec.x + Math.cos(a) * (3.3 + (u - 0.5) * 0.12), ec.y + Math.sin(a) * (3.3 + (u - 0.5) * 0.12), ec.z + 0.56); }, { paint: s.color, glow: 1 });
    // staande stenen: één per te ontdekken soort
    for (let k = 0; k < s.need; k++) {
      const a = Math.PI * 0.5 + (k - (s.need - 1) / 2) * 0.62, p = v3(c.x + Math.cos(a) * 10.2, 0, c.z + Math.sin(a) * 10.2); p.y = w.ground(p.x, c.y + 6, p.z);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.03 * (k - 1), -a + Math.PI / 2, 0.05 * Math.sin(k * 7)));
      b.box(p.clone().add(v3(0, 1.0, 0)), [1.3, 3.0, 1.0], q); b.box(p.clone().add(v3(0, 2.65, 0)), [1.65, 0.45, 1.3], q);
      const orb = new THREE.Mesh(new Mesher().ball(0, 0, 0, 0.42, { paint: s.color, glow: 1 }, 18, 12).build(), mat({ glow: 0 })); orb.position.copy(p).add(v3(0, 3.35, 0)); this.orbs.push(orb); this.group.add(orb);
      const sh = i === 2 ? 26 : 60, sf = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, sh, 10, 1, true).translate(0, sh / 2, 0), beamMat(this.color)); sf.position.copy(orb.position); sf.renderOrder = 6; sf.visible = false; this.shafts.push(sf); this.group.add(sf);
      ringLine(gl, p.clone().add(v3(0, 2.9, 0)), 0.55, 0.05, s.color, 0, TAU, 20);
    }
    this.orbK = this.orbs.map(() => 0);
    // muur met schildering
    const mz = c.z - 13.5, my = w.ground(c.x, c.y + 8, mz);
    const wy = Math.max(my, c.y - 1.5); for (let k = 0; k < 5; k++) b.box(v3(c.x + (k - 2) * 3.5, wy + 3.5, mz), [3.56, 8.4 + (k === 0 ? -2.2 : k === 4 ? -1.1 : 0), 1.6], q0, { worn: 0.1 });
    b.box(v3(c.x + 0.6, wy + 8.0, mz), [11, 0.9, 2.2], new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), 0.012));
    this.mural = new Mural(i, 13.5, 6.4, s.color, v3(c.x, wy + 3.9, mz + 0.98), 0); this.group.add(this.mural.mesh);
    for (const sg of [-1, 1]) { const p = v3(c.x + sg * 12, 0, c.z - 6); p.y = w.ground(p.x, c.y + 8, p.z); b.column(p, 9.5, 0.95, sg < 0 ? 1 : 0.55); const p2 = v3(c.x + sg * 14.5, 0, c.z + 5); p2.y = w.ground(p2.x, c.y + 8, p2.z); b.column(p2, 9.5, 0.95, sg < 0 ? 0.35 : 0.8, v3(0.05 * sg, 0, 0.06)); }
    this.group.add(b.mesh());
    this.glyphs = mat({ double: true, glow: 0.1 }); const gm = new THREE.Mesh(gl.build(), this.glyphs); gm.renderOrder = 1; this.group.add(gm);
    this.eye = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), addMat(`varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
      `varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform vec3 uCol; uniform float uK; void main(){ float f = max(dot(vN,vV),0.0); gl_FragColor = vec4(uCol*uK*(pow(f,2.5)*1.6)*(1.0-fogAmt(distance(vP,cameraPosition))*0.8), 1.0); }`, { uCol: { value: this.color }, uK: { value: 0 } }, THREE.FrontSide));
    this.eye.position.copy(ec); this.eye.scale.setScalar(2.4); this.group.add(this.eye);
    this.core = new THREE.Mesh(new Mesher().ball(0, 0, 0, 0.7, { paint: s.color, glow: 1 }, 20, 14).build(), mat({ glow: 0.05 })); this.core.position.copy(ec); this.group.add(this.core);
    const bh = i === 2 ? 34 : 130; this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.1, bh, 20, 1, true).translate(0, bh / 2, 0), beamMat(this.color)); this.beam.position.copy(ec); this.beam.renderOrder = 6; this.beam.visible = false; this.group.add(this.beam);
  }
  get eyePos() { return this.eye.position; }
  update(dt: number, t: number, near: number) {
    this.awake += (this.target - this.awake) * damp(0.9, dt);
    this.group.visible = near < 230;
    this.orbs.forEach((o, k) => { const on = k < this.count ? 1 : 0; this.orbK[k] += (on - this.orbK[k]) * damp(1.6, dt); (o.material as UMat).uniforms.uGlowMul.value = 0.05 + this.orbK[k] * (0.8 + 0.2 * Math.sin(t * 1.6 + k)); o.position.y += Math.sin(t * 1.2 + k) * 0.0016 * this.orbK[k]; const f = this.shafts[k]; f.visible = this.orbK[k] > 0.02; (f.material as UMat).uniforms.uK.value = this.orbK[k] * (0.55 + 0.15 * Math.sin(t * 1.1 + k * 2)) * (1 - this.awake * 0.7); });
    this.glyphs.uniforms.uGlowMul.value = 0.10 + 0.12 * (this.count / this.need) * (0.7 + 0.3 * Math.sin(t)) + this.awake * 0.55;
    (this.core.material as UMat).uniforms.uGlowMul.value = 0.08 + 0.14 * (this.count / this.need) + this.awake * 1.0; this.core.scale.setScalar(1 + 0.1 * Math.sin(t * 1.1) + this.awake * 0.25);
    (this.eye.material as UMat).uniforms.uK.value = this.awake * (0.8 + 0.15 * Math.sin(t * 1.3)) + 0.05; 
    this.beam.visible = this.awake > 0.02; (this.beam.material as UMat).uniforms.uK.value = this.awake * 0.45;
  }
}
export function beamMat(c: THREE.Color) {
  return addMat(`varying vec2 vUv; varying vec3 vP; varying vec3 vN; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    `varying vec2 vUv; varying vec3 vP; varying vec3 vN; uniform vec3 uCol; uniform float uK; void main(){ vec3 v = normalize(cameraPosition-vP); float f = pow(abs(dot(normalize(vN), normalize(vec3(v.x,0.0,v.z)))), 2.2);
      float n = texture2D(uNoise, vec2(vUv.x*0.6, vUv.y*1.4 - uTime*0.05)).r; float d = distance(vP,cameraPosition);
      gl_FragColor = vec4(uCol*uK*f*(0.45+n*0.8)*smoothstep(0.0,0.03,vUv.y)*pow(1.0-vUv.y,1.4)*smoothstep(1.0,8.0,d)*(1.0-fogAmt(d)*0.75), 1.0); }`, { uCol: { value: c }, uK: { value: 0 } });
}

/** Lantaarn waar je even veilig bent; hier word je wakker als het misgaat. */
export class Rest {
  lit = 0; on = false; group = new THREE.Group(); lamp: THREE.Mesh; pos: THREE.Vector3; spawn: THREE.Vector3;
  constructor(w: Terrain, public id: string, x: number, y: number, z: number, zone: number) {
    const g = w.ground(x, y, z); this.pos = v3(x, g + 2.4, z); const b = new Mason(w, STONE[zone], 0.6);
    b.box(v3(x, g + 0.1, z), [2.6, 0.8, 2.6]); b.box(v3(x, g + 0.75, z), [1.7, 0.6, 1.7]); b.column(v3(x, g + 1.0, z), 0.8, 0.32, 1, v3(), false);
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(v3(x + a * 0.42, g + 2.45, z + c * 0.42), [0.13, 1.0, 0.13], undefined, { worn: 0.03, solid: false }); b.box(v3(x, g + 3.05, z), [1.35, 0.26, 1.35], undefined, { worn: 0.05 }); b.box(v3(x, g + 3.3, z), [0.7, 0.26, 0.7], undefined, { worn: 0.05, solid: false });
    this.group.add(b.mesh()); this.lamp = new THREE.Mesh(new Mesher().ball(0, 0, 0, 0.3, { paint: 0xffc887, glow: 1 }, 14, 10).build(), mat({ glow: 0.12 })); this.lamp.position.set(x, g + 2.45, z); this.group.add(this.lamp); this.spawn = v3(x + 2.6, g + 2.8, z + 2.6);
  }
  update(dt: number, t: number, near: number) { this.lit += ((this.on ? 1 : 0) - this.lit) * damp(1.4, dt); this.group.visible = near < 130; (this.lamp.material as UMat).uniforms.uGlowMul.value = 0.35 + this.lit * (0.9 + 0.12 * Math.sin(t * 2.1)); }
}

/** Helm, lantaarn en lint van iemand die hier eerder dook. */
export class Relic {
  found = false; k = 0; group = new THREE.Group(); lamp: THREE.Mesh; pos: THREE.Vector3; ribbon: UMat; color: THREE.Color;
  constructor(w: Terrain, public id: string, x: number, y: number, z: number, i: number) {
    const cols = [0x5fd08a, 0x5fa8ff, 0xffe06a, 0xff8fc0], g = w.ground(x, y, z); this.color = new THREE.Color(cols[i]); this.pos = v3(x, g + 0.8, z);
    const m = new Mesher(), br = 0xb8864a, tr = new THREE.Matrix4().compose(v3(x, g, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 1.7, 0)), v3(1.25, 1.25, 1.25));
    const hm = tr.clone().multiply(new THREE.Matrix4().compose(v3(0.55, 0.3, 0.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, 0.5, 0.22)), v3(1, 1, 1)));
    m.ball(0, 0.12, 0, [0.33, 0.35, 0.33], { paint: br, m: hm }, 22, 14); m.ball(0, 0.14, 0.25, [0.19, 0.19, 0.13], { paint: 0x1d2a30, m: hm, glow: 0.05 }, 16, 10);
    const rg = (cx: number, cy: number, cz: number, r: number, ax: 'y' | 'z', t: number) => { const p: THREE.Vector3[] = []; for (let k = 0; k <= 20; k++) { const a = (k / 20) * TAU; p.push(ax === 'z' ? v3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz) : v3(cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r)); } m.tube(p, () => t, { paint: 0xd8a860, m: hm }, 6, 30); };
    rg(0, 0.14, 0.31, 0.19, 'z', 0.03); rg(0, -0.16, 0, 0.32, 'y', 0.045); m.ball(0.32, 0.14, 0, [0.05, 0.11, 0.11], { paint: 0x2a3438, m: hm }, 10, 8); m.ball(-0.32, 0.14, 0, [0.05, 0.11, 0.11], { paint: 0x2a3438, m: hm }, 10, 8);
    // vinnen en fles in het zand
    m.tube([v3(-0.5, 0.12, -0.5), v3(0.2, 0.14, -0.75)], (v) => 0.13 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(v * 2 - 1), 8))), { paint: 0x7a8a88, m: tr }, 12, 12); m.fin([-0.7, 0.02, 0.1], [-0.5, 0.02, 0.16], [-1.15, 0.1, 0.75], [-0.75, 0.12, 0.9], { paint: this.color.toArray() as RGB, m: tr });
    // staf met lantaarn
    m.tube([v3(0, -0.2, 0), v3(0.03, 1.4, 0.02)], () => 0.025, { paint: 0x6a5a44, m: tr }, 6, 4); m.tube([v3(0.03, 1.4, 0.02), v3(0.18, 1.5, 0.02), v3(0.3, 1.38, 0.02)], () => 0.018, { paint: 0x6a5a44, m: tr }, 6, 8);
    for (let k = 0; k < 4; k++) { const a = k * 1.57; m.tube([v3(0.3 + Math.cos(a) * 0.09, 1.0, 0.02 + Math.sin(a) * 0.09), v3(0.3 + Math.cos(a) * 0.09, 1.3, 0.02 + Math.sin(a) * 0.09)], () => 0.012, { paint: br, m: tr }, 5, 2); } m.ball(0.3, 1.32, 0.02, [0.12, 0.05, 0.12], { paint: br, m: tr }, 12, 6); m.ball(0.3, 0.99, 0.02, [0.11, 0.03, 0.11], { paint: br, m: tr }, 12, 6);
    this.group.add(new THREE.Mesh(m.build(), mat({ double: true, shiny: true })));
    this.lamp = new THREE.Mesh(new Mesher().ball(0, 0, 0, 0.11, { paint: cols[i], glow: 1 }, 12, 8).build(), mat({ glow: 0.25 })); this.lamp.position.set(0.3, 1.15, 0.02).applyMatrix4(tr); this.group.add(this.lamp); this.pos.copy(this.lamp.position);
    const rb = new Mesher(); rb.grid(1, 26, (u, v, o) => o.set(0.03 + Math.sin(v * 3) * 0.25, 1.35 + v * 2.6, 0.02 + (u - 0.5) * 0.13 * (1 - v * 0.4)), { paint: this.color.toArray() as RGB, glow: 0.22, sway: (p) => clamp((p.y - 1.35) / 2.6), }); this.ribbon = mat({ double: true, sway: [0.55, 1.3, 0.6], glow: 1 }); const rm = new THREE.Mesh(rb.build(), this.ribbon); rm.position.copy(v3(x, g, z)); rm.rotation.y = i * 1.7; rm.scale.setScalar(1.25); this.group.add(rm);
  }
  update(dt: number, t: number, near: number) { this.k += ((this.found ? 1 : 0) - this.k) * damp(1.1, dt); this.group.visible = near < 90; (this.lamp.material as UMat).uniforms.uGlowMul.value = 0.3 + 0.12 * Math.sin(t * 2) + this.k * 1.3; this.ribbon.uniforms.uGlowMul.value = 0.8 + this.k * 2; }
}

/** Het Hart: de uitgedoofde kern op het diepste punt. */
export class Heart {
  /** Hoeveel licht elke steen nu draagt, als de Dover eraan heeft gezeten. */
  stolen: number[] | null = null; bowls: THREE.Vector3[] = []; lamps: Glow[] = [];
  pos: THREE.Vector3; k = 0; count = 0; group = new THREE.Group(); mural: Mural; private core: THREE.Mesh; private halo: THREE.Mesh; private gl: UMat; private orbs: THREE.Mesh[] = []; beam: THREE.Mesh; ground: number;
  constructor(w: Terrain) {
    const x = C.pit.x, z = C.pit.z, y = this.ground = w.ground(x, -425, z), b = new Mason(w, STONE[3], 1.2), gl = glyph(), g = 0x9fe8ff; this.pos = v3(x, y + 7, z);
    for (const [r, h] of [[10, -0.3], [8, 0.3], [6, 0.9]]) b.m.grid(56, 5, (u, v, o) => { const a = -u * TAU, R = v < 0.35 ? r : lerp(r, r - 2.2, (v - 0.35) / 0.65); o.set(x + Math.cos(a) * R, y + h + (v < 0.35 ? lerp(-1.5, 0.55, v / 0.35) : 0.6), z + Math.sin(a) * R); }, { paint: b.paint() }, true);
    b.m.grid(24, 1, (u, v, o) => { const a = -u * TAU; o.set(x + Math.cos(a) * 3.9 * (1 - v), y + 1.48, z + Math.sin(a) * 3.9 * (1 - v)); }, { paint: b.paint() }, true); w.colliders.box(v3(x, y + 0.4, z), v3(4.3, 1.0, 4.3)); w.colliders.box(v3(x, y + 0.4, z), v3(4.3, 1.0, 4.3), new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), 0.785));
    // acht gekromde stenen handen rond het hart
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2, d = v3(Math.cos(a), 0, Math.sin(a)), P = (r: number, h: number) => v3(x, y + h, z).addScaledVector(d, r), p = [P(4.4, 0.8), P(6.4, 4.2), P(6.2, 8.4), P(4.0, 11.6)]; b.m.tube(p, (v) => 0.85 * (1 - v * 0.75), { paint: b.paint() }, 9, 20); for (let j = 0; j < 3; j++) w.colliders.capsule(p[j], p[j + 1], 0.6); gl.tube(p.map((q) => q.clone().addScaledVector(d, -0.62)), (v) => 0.07 * (1 - v * 0.5), { paint: g, glow: 1 }, 4, 20); }
    for (const [r, wd, h] of [[3.4, 0.14, 1.52], [5.3, 0.12, 1.53], [7.3, 0.12, 0.93], [9.2, 0.14, 0.33]]) ringLine(gl, v3(x, y + h, z), r, wd, g, 0, TAU, 90);
    for (let k = 0; k < HEART_NEED; k++) { const a = Math.PI / 2 + (k - (HEART_NEED - 1) / 2) * 0.6, p = v3(x + Math.cos(a) * 13, y - 0.2, z + Math.sin(a) * 13); p.y = w.ground(p.x, y + 8, p.z); b.box(p.clone().add(v3(0, 1.3, 0)), [1.6, 3.8, 1.3], new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), -a)); const o = new THREE.Mesh(new Mesher().ball(0, 0, 0, 0.5, { paint: g, glow: 1 }, 18, 12).build(), mat({ glow: 0, own: true })); o.position.copy(p).add(v3(0, 4.0, 0)); this.orbs.push(o); this.group.add(o); this.bowls.push(o.position); this.lamps.push({ pos: o.position.clone().add(v3(0, 0.8, 0)), color: new THREE.Color(0xa8e6ff), r: 34, k: 0 }); }
    const mz = z - 17, my = w.ground(x, y + 10, mz); for (let k = 0; k < 5; k++) b.box(v3(x + (k - 2) * 4.2, my + 4.4, mz), [4.26, 10.5 - Math.abs(k - 2) * 0.8, 1.8]); this.mural = new Mural(3, 16.5, 8, 0xaeeaff, v3(x, my + 4.9, mz + 1.06), 0); this.group.add(this.mural.mesh);
    this.group.add(b.mesh()); this.gl = mat({ double: true, glow: 0.1 }); this.group.add(new THREE.Mesh(gl.build(), this.gl));
    const cm = new Mesher(); cm.grid(40, 26, (u, v, o) => { const a = u * TAU, e = (v - 0.5) * Math.PI, n = 1 + 0.10 * Math.sin(a * 6 + e * 5) * Math.cos(e); o.set(-Math.cos(a) * Math.cos(e) * 2.2 * n, Math.sin(e) * 2.6, Math.sin(a) * Math.cos(e) * 2.2 * n); }, { paint: (u, v) => { const q = Math.pow(0.5 + 0.5 * Math.sin(u * TAU * 6 + (v - 0.5) * Math.PI * 5), 3); return [mixRGB(hex(0x2a3560), hex(0xcdf4ff), q), 0.25 + q]; } }, true);
    this.core = new THREE.Mesh(cm.build(), mat({ glow: 0.03, shiny: true })); this.core.position.copy(this.pos); this.group.add(this.core);
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), addMat(`varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`, `varying vec3 vN; varying vec3 vV; uniform float uK; void main(){ float f = max(dot(vN,vV),0.0); gl_FragColor = vec4(mix(vec3(0.4,0.7,1.0),vec3(1.0,0.95,0.8),uK)*uK*pow(f,3.0)*0.55, 1.0); }`, { uK: { value: 0 } }, THREE.FrontSide)); this.halo.position.copy(this.pos); this.group.add(this.halo);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.0, 160, 26, 1, true).translate(0, 80, 0), beamMat(new THREE.Color(0xcdeeff))); this.beam.position.copy(this.pos); this.beam.visible = false; this.group.add(this.beam);
  }
  update(dt: number, t: number, near: number) {
    this.group.visible = near < 260; const p = 0.5 + 0.5 * Math.sin(t * 1.1);
    this.orbs.forEach((o, i) => { const u = (o.material as UMat).uniforms.uGlowMul; const w = this.stolen ? this.stolen[i] : i < this.count ? 1 : 0; u.value += (0.05 + 0.85 * w - u.value) * damp(1.5, dt); o.scale.setScalar(1 + (this.stolen ? 0.5 * w : 0)); this.lamps[i].k = Math.max(0, u.value - 0.05) * (this.stolen ? 2.2 : 0.7); });
    this.gl.uniforms.uGlowMul.value = 0.12 + 0.1 * p * (this.count / HEART_NEED) + this.k * 0.8; (this.core.material as UMat).uniforms.uGlowMul.value = 0.03 + 0.10 * p * (this.count >= HEART_NEED ? 1 : 0.2) + this.k * 0.7;
    this.core.rotation.y = t * 0.12; this.core.scale.setScalar(1 + 0.05 * p * (0.3 + this.k)); this.halo.scale.setScalar(3.4 + this.k * 4.6); (this.halo.material as UMat).uniforms.uK.value = this.k; this.beam.visible = this.k > 0.02; (this.beam.material as UMat).uniforms.uK.value = this.k * 0.38;
  }
}

/** Alles wat gebouwd is: schip, geraamte, ruïnes, boot. */
export class Structures {
  group = new THREE.Group(); shrines: Shrine[]; rests: Rest[]; relics: Relic[]; heart: Heart; glows: Glow[] = []; clear: Clear[] = []; boat: THREE.Group; statueOrbs: { m: THREE.Mesh; i: number }[] = [];
  constructor(private w: Terrain) {
    this.shrines = SHRINES.map((_, i) => new Shrine(w, i));
    this.shrines.forEach((s) => { this.group.add(s.group); this.clear.push({ x: s.pos.x, y: s.pos.y, z: s.pos.z, r: 15 }, { x: s.pos.x, y: s.pos.y, z: s.pos.z - 13, r: 9 }); });
    this.rests = RESTS.map((r, i) => new Rest(w, r.id, r.x, r.y, r.z, [0, 1, 2, 2, 3, 3][i])); this.rests.forEach((r) => { this.group.add(r.group); this.clear.push({ ...r.pos, x: r.pos.x, y: r.pos.y, z: r.pos.z, r: 3.5 }); });
    this.relics = RELICS.map((r, i) => new Relic(w, r.id, r.x, r.y, r.z, i)); this.relics.forEach((r) => { this.group.add(r.group); this.clear.push({ x: r.pos.x, y: r.pos.y, z: r.pos.z, r: 2.2 }); });
    this.heart = new Heart(w); this.group.add(this.heart.group); this.glows.push(...this.heart.lamps); this.clear.push({ x: C.pit.x, y: this.heart.ground, z: C.pit.z, r: 16 });
    this.reefRuins(); this.canyonRuins(); this.wreck(); this.whale(); this.caveRuins(); this.temple();
    this.boat = this.makeBoat(); this.group.add(this.boat);
  }
  private g(x: number, y: number, z: number) { return v3(x, this.w.ground(x, y, z), z); }
  private reefRuins() {
    const b = new Mason(this.w, STONE[0]);
    b.column(this.g(-9, -20, -112), 9, 0.9, 0.7, v3(0.1, 0, 0.08)); b.column(this.g(9, -20, -114), 9, 0.9, 0.3); b.drum(this.g(13, -20, -108).add(v3(0, 0.5, 0)), 0.85, 4, 0.7); b.column(this.g(28, -20, -48), 7, 0.8, 0.45, v3(0.2, 0, -0.12)); b.box(this.g(-24, -15, -84).add(v3(0, 0.4, 0)), [5, 1.6, 2.2], new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.7, 0.14)));
    const m = b.mesh(); this.group.add(m);
  }
  private canyonRuins() {
    const b = new Mason(this.w, STONE[1]), hs = [0.55, 1, 0.8, 1, 0.3, 1, 1, 0.6];
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = 14 + s * 10.5, z = -322 - i * 14, k = hs[i * 2 + (s > 0 ? 1 : 0)]; const p = this.g(x, -125, z); b.column(p, 15, 1.25, k, v3(k < 1 ? 0.06 * s : 0, 0, k < 1 ? -0.05 : 0)); this.clear.push({ x, y: p.y, z, r: 3 }); }
    // poort halverwege de laan
    const a = this.g(5.5, -125, -340), c = this.g(22.5, -125, -340), t = Math.max(a.y, c.y) + 16; b.box(v3(14, t, -343), [24, 2, 3.2], new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), 0.02)); b.box(v3(13, t + 1.7, -343), [17, 1.4, 2.6]);
    b.drum(this.g(33, -125, -352).add(v3(0, 0.9, 0)), 1.2, 7, 0.4); b.drum(this.g(-4, -125, -331).add(v3(0, 0.9, 0)), 1.2, 5, 1.2); b.box(this.g(30, -125, -327).add(v3(0, 0.6, 0)), [4, 2, 3], new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0.4, 0.2)));
    // twee zittende wachters naast de grotmond
    for (const s of [-1, 1]) { const x = 12 + s * 25, p = this.g(x, -118, -409).add(v3(0, -1, 0)); const o = b.statue(p, 23, -s * 0.35); this.clear.push({ x, y: p.y, z: -409, r: 9 }); this.orb(o, 1.9, 0x7fdcff, 1); }
    this.group.add(b.mesh());
  }
  private orb(p: THREE.Vector3, r: number, c: number, i: number) { const m = new THREE.Mesh(new Mesher().ball(0, 0, 0, r, { paint: c, glow: 1 }, 24, 16).build(), mat({ glow: 0.06 })); m.position.copy(p); this.statueOrbs.push({ m, i }); this.group.add(m); }
  private caveRuins() {
    const b = new Mason(this.w, STONE[2]);
    for (const [x, y, z, h, k] of [[-24, -262, -766, 11, 0.8], [15, -262, -766, 11, 1], [-14, -200, -500, 8, 0.5], [40, -228, -660, 9, 0.6]] as number[][]) { const p = this.g(x, y, z); b.column(p, h, 0.95, k, v3(0.04, 0, -0.05)); this.clear.push({ x, y: p.y, z, r: 2.5 }); }
    this.group.add(b.mesh());
  }
  private wreck() {
    const o = v3(98, 0, -262); o.y = this.w.ground(96, -84, -262) + 2.2; const m = new Mesher(), L = 54, r = rng(5);
    const P = (t: number, u: number, inn = 0) => { // t: boeg(0) -> hek(1); u: -1 bakboord .. 1 stuurboord
      const W = (6.4 - inn) * Math.pow(Math.sin(Math.PI * clamp(t * 0.84 + 0.05, 0.02, 0.97)), 0.55), H = 9.2 - inn, a = Math.abs(u), sheer = 1.6 * Math.pow(Math.abs(t - 0.5) * 2, 2.4);
      return v3(Math.sign(u) * W * Math.pow(a, 0.62), -H * Math.pow(1 - a, 0.55) * (1 - 0.35 * Math.pow(Math.abs(t - 0.45) * 2, 4)) + sheer * a + 3.2, (0.5 - t) * L);
    };
    const rust: Paint = (u, v, p) => { const n = noise3(p.x * 0.5, p.y * 0.7, p.z * 0.35), k = noise3(p.x * 1.7, p.y * 0.4, p.z * 1.7); let c = mixRGB(hex(0x5a4038), hex(0x8a5236), smooth(-0.2, 0.5, n)); c = mixRGB(c, hex(0x3f5a5c), smooth(0.1, 0.5, k)); void u; void v; return [mul(c, 1.05)]; };
    const halves: [number, number, THREE.Matrix4][] = [[0, 0.45, new THREE.Matrix4().compose(o.clone(), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.02, 0.42, 0.2)), v3(1, 1, 1))], [0.52, 1, new THREE.Matrix4().compose(o.clone().add(v3(-3, -0.6, -4)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.07, 0.62, -0.16)), v3(1, 1, 1))]];
    halves.forEach(([t0, t1, M], h) => {
      const q = new THREE.Quaternion().setFromRotationMatrix(M), jag = (u: number) => noise3(u * 4, h * 9, 1) * 0.035;
      m.grid(26, 22, (u, v, p) => { const U = u * 2 - 1, a = h === 0 ? t0 : t0 + jag(U), b = h === 0 ? t1 + jag(U) : t1; p.copy(P(lerp(a, b, v), U)); }, { paint: rust, m: M });
      m.grid(26, 22, (u, v, p) => { const U = 1 - u * 2; p.copy(P(lerp(t0 + 0.01, t1 - 0.01, v), U, 0.35)); }, { paint: (_u, _v, p) => [mul(hex(0x4a3a36), 0.8 + 0.3 * noise3(p.x, p.y, p.z))], m: M });
      // botsing: rompstroken
      const nz = 7, nu = 8; for (let i = 0; i < nz; i++) for (let j = 0; j < nu; j++) { const a = P(lerp(t0, t1, i / nz), (j / nu) * 2 - 1), b = P(lerp(t0, t1, (i + 1) / nz), (j / nu) * 2 - 1), c = P(lerp(t0, t1, i / nz), ((j + 1) / nu) * 2 - 1), d = P(lerp(t0, t1, (i + 1) / nz), ((j + 1) / nu) * 2 - 1); const x = b.clone().add(d).sub(a).sub(c).multiplyScalar(0.5), y = c.clone().add(d).sub(a).sub(b).multiplyScalar(0.5), lx = x.length(), ly = y.length(); if (ly < 0.2) continue; const n = x.clone().cross(y).normalize(), yy = n.clone().cross(x).normalize(), R = new THREE.Matrix4().makeBasis(x.normalize(), yy, n), cq = q.clone().multiply(new THREE.Quaternion().setFromRotationMatrix(R)); this.w.colliders.box(a.add(b).add(c).add(d).multiplyScalar(0.25).applyMatrix4(M), v3(lx / 2 + 0.1, ly / 2 + 0.1, 0.22), cq); }
      // dekplanken met gaten
      const deck = (y: number, a: number, b: number, holes: number) => { const n = Math.round((b - a) * L / 1.05); for (let i = 0; i < n; i++) { if (r() < holes) continue; const t = lerp(a, b, (i + 0.5) / n), e = P(t, 1), w2 = e.x * 0.98; if (w2 < 0.8) continue; const c = v3(0, y + noise3(i, h, 2) * 0.12, (0.5 - t) * L); const g = new THREE.BoxGeometry(w2 * 2, 0.16, 0.92); m.geo(g, { paint: mul(hex(0x7a644a), 0.75 + r() * 0.4), m: M.clone().multiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z)) }); this.w.colliders.box(c.applyMatrix4(M), v3(w2, 0.14, 0.5), q); } };
      deck(3.1, t0 + 0.05, t1 - 0.02, 0.14);
      if (h === 0) deck(3.1, 0.02, 0.05, 0);
      const T = (x: number, y: number, z: number) => v3(x, y, z).applyMatrix4(M), B = (x: number, y: number, z: number, s: number[], c = 0x6a625a) => { m.geo(new THREE.BoxGeometry(s[0], s[1], s[2], 3, 3, 3), { paint: (_u, _v, p) => [mul(hex(c), 0.85 + noise3(p.x * 2, p.y * 2, p.z * 2) * 0.35)], m: M.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)) }); this.w.colliders.box(T(x, y, z), v3(s[0] / 2, s[1] / 2, s[2] / 2), q); };
      if (h === 0) { B(0, 4.6, 13, [5, 2.8, 4.5]); m.tube([T(0, 3, 17.5), T(0, 15, 18.2)], (v) => 0.26 * (1 - v * 0.5), { paint: 0x6a5a48 }, 8, 8); m.tube([T(0, 11.5, 18), T(1.5, 6, 7)], () => 0.13, { paint: 0x6a5a48 }, 6, 4); this.w.colliders.capsule(T(0, 3, 17.5), T(0, 15, 18.2), 0.25); }
      else { B(0, 4.9, -8, [7.2, 3.6, 7]); B(0, 7.6, -7, [6, 2, 4.5]); m.tube([T(0, 6, -13.5), T(0.5, 12.5, -14.3)], () => 1.15, { paint: rust }, 16, 8); this.w.colliders.capsule(T(0, 6, -13.5), T(0.5, 12.5, -14.3), 1.15); for (let k = -2; k <= 2; k++) m.ball(k * 1.2, 0, 0, [0.36, 0.36, 0.1], { paint: 0x9fd8d8, glow: 0.18, m: M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 7.7, -4.72)) }, 12, 6); }
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const t = lerp(t0 + 0.05, t1 - 0.05, i / 8), e = P(t, s * 0.985), f = P(t + 0.045, s * 0.985); m.tube([e.clone().applyMatrix4(M), e.clone().add(v3(0, 1.1, 0)).applyMatrix4(M)], () => 0.05, { paint: 0x6a4a3a }, 5, 2); if (r() > 0.3) m.tube([e.clone().add(v3(0, 1.1, 0)).applyMatrix4(M), f.clone().add(v3(0, 1.1, 0)).applyMatrix4(M)], () => 0.045, { paint: 0x6a4a3a }, 5, 2); }
      for (let i = 0; i < 7; i++) { const t = lerp(t0 + 0.04, t1 - 0.03, i / 6), pts: THREE.Vector3[] = []; for (let k = 0; k <= 12; k++) pts.push(P(t, (k / 12) * 2 - 1, 0.55).applyMatrix4(M)); m.tube(pts, () => 0.14, { paint: 0x5a4238 }, 5, 24); }
    });
    // scheepsschroef, anker en verspreide kisten
    for (let i = 0; i < 7; i++) { const p = this.g(o.x - 14 + r() * 20, -84, o.z - 4 + r() * 22), s = 0.8 + r() * 0.8; m.geo(new THREE.BoxGeometry(s, s * 0.8, s, 2, 2, 2), { paint: mul(hex(0x7a6448), 0.7 + r() * 0.5), m: new THREE.Matrix4().compose(p.add(v3(0, s * 0.25, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 0.5, r() * 6, r() * 0.5)), v3(1, 1, 1)) }); }
    const me = new THREE.Mesh(m.build(), mat({ stone: true, double: true })); this.group.add(me); this.clear.push({ x: o.x, y: o.y, z: o.z, r: 16 }, { x: o.x - 6, y: o.y, z: o.z - 14, r: 13 }, { x: o.x + 8, y: o.y, z: o.z + 14, r: 13 });
  }
  private whale() {
    const m = new Mesher(), b = 0xd9d6c4, sp: THREE.Vector3[] = []; const base = this.g(70, -230, -640); const N = 34;
    for (let i = 0; i <= N; i++) { const t = i / N, x = 92 - t * 58, z = -632 - Math.sin(t * 2.6) * 11; const y = base.y + 6.4 * Math.sin(Math.PI * clamp(0.18 + t * 0.78)) * (1 - t * 0.4) + 0.8; sp.push(v3(x, y, z)); }
    sp.forEach((p, i) => { const t = i / N, s = 0.95 * (1 - t * 0.72); m.ball(p.x, p.y, p.z, [s * 0.85, s, s], { paint: b, glow: 0.05 }, 10, 7); const T = sp[Math.min(i + 1, N)].clone().sub(sp[Math.max(i - 1, 0)]).normalize(), S = v3(0, 1, 0).cross(T).normalize(); m.tube([p, p.clone().add(v3(0, s * 2.4, 0)).addScaledVector(T, 0.5)], (v) => s * 0.3 * (1 - v * 0.7), { paint: b }, 5, 3); for (const k of [-1, 1]) m.tube([p, p.clone().addScaledVector(S, k * s * 2.1)], (v) => s * 0.28 * (1 - v * 0.6), { paint: b }, 5, 3); if (i % 3 === 0) this.w.colliders.capsule(p, sp[Math.min(i + 3, N)], s);
      if (i >= 3 && i <= 17) { const q = 1 - Math.pow((i - 9) / 11, 2) * 0.7, R = 5.4 * q, H = 8.2 * q; for (const k of [-1, 1]) { const f = (a: number, e: number) => p.clone().addScaledVector(S, k * R * a).add(v3(0, -H * e, 0)).addScaledVector(T, e * 1.6); const broken = (i * 7 + (k > 0 ? 3 : 0)) % 9 === 0; const pts = [f(0.12, 0), f(0.75, 0.08), f(1.08, 0.42), f(0.95, 0.8), f(0.62, 1.05)].slice(0, broken ? 3 : 5); m.tube(pts, (v) => 0.27 * (1 - v * 0.55), { paint: (_u, v) => [mixRGB(hex(b), hex(0x8fc0b8), v * 0.6), 0.05 + 0.16 * v] }, 7, 14); for (let j = 1; j < pts.length - 1; j++) this.w.colliders.capsule(pts[j], pts[j + 1], 0.3); } } });
    // schedel
    const h = sp[0].clone(), M = new THREE.Matrix4().compose(h.clone().add(v3(5.0, -1.4, 0.8)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2 - 0.15, 0.06)), v3(1.25, 1.25, 1.25));
    m.sculpt([{ a: [0, 0.4, -2.6], r: [2.5, 1.9, 2.0], c: b }, { a: [0, 0.6, -1], b: [0, -0.9, 7.5], r: 1.5, r2: 0.35, c: b }, { a: [0.9, 0.2, -1], b: [0.5, -1.0, 7], r: 0.9, r2: 0.3, c: b }, { a: [-0.9, 0.2, -1], b: [-0.5, -1.0, 7], r: 0.9, r2: 0.3, c: b }, { a: [2.4, -0.1, -1.6], r: [0.9, 0.75, 0.8], c: 0x1a2028, cut: true, k: 0.3 }, { a: [-2.4, -0.1, -1.6], r: [0.9, 0.75, 0.8], c: 0x1a2028, cut: true, k: 0.3 }], 0.26, { k: 0.6, m: M });
    for (const k of [-1, 1]) m.tube([v3(k * 2.0, -1.0, -2.4).applyMatrix4(M), v3(k * 2.9, -2.3, 2.5).applyMatrix4(M), v3(k * 0.4, -2.6, 8).applyMatrix4(M)], (v) => 0.55 * (1 - v * 0.6), { paint: b, glow: 0.05 }, 8, 20);
    this.w.colliders.capsule(v3(0, 0.2, -2.4).applyMatrix4(M), v3(0, -0.6, 6.5).applyMatrix4(M), 1.7);
    this.group.add(new THREE.Mesh(m.build(), mat({ stone: true, double: true }))); this.clear.push({ x: 80, y: base.y, z: -634, r: 10 }, { x: 60, y: base.y, z: -640, r: 9 });
    for (const t of [4, 12, 22]) this.glows.push({ pos: sp[t].clone().add(v3(0, -4, 0)), color: new THREE.Color(0x4fd8c8), r: 24, k: 0.55 });
  }
  private temple() {
    const b = new Mason(this.w, STONE[3], 1.8), gl = glyph(), k = [1, 0.7, 1, 1, 0.35, 1, 1, 1, 0.8, 1];
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const x = s * 19, z = -908 - i * 27, p = this.g(x, -370, z), q = k[i * 2 + (s > 0 ? 1 : 0)]; b.column(p, 32, 2.7, q, v3(q < 1 ? 0.04 * s : 0, 0, 0)); this.clear.push({ x, y: p.y, z, r: 5.5 }); const n = Math.floor(32 * q / 5); for (let j = 1; j <= n; j++) ringLine(gl, v3(p.x, p.y + j * 5, p.z), 2.78, 0.16, 0xffcf7a, 0, TAU, 40); for (let j = 0; j < 4; j++) { const a = j * 1.57 + 0.4; gl.grid(1, 20, (u, v, o) => { const h = lerp(4, 32 * q - 3, v), aa = a + (u - 0.5) * 0.05 + Math.sin(h * 0.35) * 0.09; o.set(p.x + Math.cos(aa) * 2.86 * (1.02 - h / 32 * 0.12), p.y + h, p.z + Math.sin(aa) * 2.86 * (1.02 - h / 32 * 0.12)); }, { paint: 0xffcf7a, glow: 0.9 }); } }
    // dwarsbalken tussen hele zuilen
    for (const i of [1, 3]) { const z = -908 - i * 27, p = this.g(19, -370, z); b.box(v3(0, p.y + 35.4, z), [46, 3.2, 6]); }
    b.box(v3(19, this.g(19, -370, -989).y + 35.4, -1002), [6, 3, 33]);
    b.drum(this.g(10, -370, -1010).add(v3(0, 1.6, 0)), 2.5, 13, 0.5); b.drum(this.g(-30, -370, -948).add(v3(0, 1.6, 0)), 2.5, 9, 1.3);
    // de grote ring: herkenningspunt van de afgrond
    const c = this.g(78, -365, -992).add(v3(0, 17, 0)), R = 25, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0.75, 0.05)), rp = (a: number, r: number, d = 0) => v3(Math.cos(a) * r, Math.sin(a) * r, d).applyQuaternion(q).add(c);
    for (let i = 0; i < 22; i++) { if (i === 5 || i === 6) continue; const a = (i / 22) * TAU, l = (TAU * R) / 22 * 0.97, z = new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), a + Math.PI / 2); b.box(rp(a, R), [l, 4.4, 3.6], q.clone().multiply(z), { worn: 0.16 }); }
    for (const d of [-1.95, 1.95]) for (const r of [R - 1, R + 1]) gl.grid(1, 120, (u, v, o) => { const a = lerp(1.95, 1.3 + TAU, v); o.copy(rp(a, r + (u - 0.5) * 0.22, d)); }, { paint: 0x8fe4ff, glow: 1 });
    for (let i = 0; i < 40; i++) { const a = 2.0 + (i / 40) * (TAU - 0.75); for (const d of [-1.96, 1.96]) gl.grid(1, 2, (u, v, o) => o.copy(rp(a + (u - 0.5) * 0.012, R + (v - 0.5) * (i % 3 ? 0.9 : 1.5), d)), { paint: 0x8fe4ff, glow: 1 }); }
    // gevallen kop van een kolos
    const hd = this.g(-46, -370, -925).add(v3(0, 4.2, 0)), HM = new THREE.Matrix4().compose(hd, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0.9, 1.05)), v3(6, 6, 6)), s3 = STONE[3];
    b.m.sculpt([{ a: [0, 0, 0], r: [1.05, 1.3, 1.1], c: s3 }, { a: [0, -0.95, 0.1], r: [0.7, 0.5, 0.65], c: s3 }, { a: [0, 0.0, 1.05], b: [0, 0.35, 0.95], r: 0.16, r2: 0.1, c: s3 }, { a: [0.42, 0.28, 1.0], r: [0.24, 0.14, 0.25], c: mul(s3, 0.3), cut: true, k: 0.1 }, { a: [-0.42, 0.28, 1.0], r: [0.24, 0.14, 0.25], c: mul(s3, 0.3), cut: true, k: 0.1 }, { a: [-0.3, -0.5, 1.05], b: [0.3, -0.5, 1.05], r: 0.07, c: mul(s3, 0.4), cut: true, k: 0.06 }], 0.085, { k: 0.16, m: HM }); this.w.colliders.capsule(hd, hd.clone().add(v3(0.1, 0.1, 0)), 6.4); this.clear.push({ x: hd.x, y: hd.y, z: hd.z, r: 8 });
    // poortbeelden boven het amfitheater
    for (const s of [-1, 1]) { const p = this.g(s * 34, -370, -1052).add(v3(0, -1, 0)); const o = b.statue(p, 27, -s * 0.5 + Math.PI * 0); this.clear.push({ x: p.x, y: p.y, z: p.z, r: 10 }); this.orb(o, 2.2, 0xffd890, 3); }
    // lichtlijn door de vloer: de weg naar het hart
    gl.grid(2, 150, (u, v, o) => { const z = lerp(-884, -1086, v), x = Math.sin(z * 0.05) * 1.6 + (u - 0.5) * 0.5; o.set(x, this.w.ground(x, -374 - 60 * smooth(-1040, -1090, z), z) + 0.10, z); }, { paint: 0xffcf7a, glow: 0.8 });
    this.group.add(b.mesh()); this.glyph4 = mat({ double: true, glow: 0.55 }); this.group.add(new THREE.Mesh(gl.build(), this.glyph4));
    this.glows.push({ pos: c.clone(), color: new THREE.Color(0x6fc8ff), r: 60, k: 0.5 }); for (let i = 0; i < 5; i++) this.glows.push({ pos: v3(0, -385, -908 - i * 27), color: new THREE.Color(0xffc070), r: 34, k: 0.4 });
  }
  glyph4!: UMat;
  private makeBoat() {
    const g = new THREE.Group(), m = new Mesher(), S = (t: number, u: number, k: number) => { const W = 1.25 * k * Math.pow(Math.sin(Math.PI * clamp(t * 0.8 + 0.16)), 0.6), a = Math.abs(u); return v3(Math.sign(u) * W * Math.pow(a, 0.7), -0.85 * k * Math.pow(1 - a, 0.6) + 0.42 + 0.35 * Math.pow(Math.abs(t - 0.55) * 2, 3) * a, (0.5 - t) * 5.6 * k); };
    m.grid(18, 16, (u, v, p) => p.copy(S(v, u * 2 - 1, 1)), { paint: (_u, v, p) => [p.y > 0.12 ? hex(0xf2ede0) : hex(0xb8452f), 0.02 * v] }); m.grid(18, 16, (u, v, p) => p.copy(S(v, 1 - u * 2, 0.95)), { paint: 0x9a7650 });
    for (const z of [-1.2, 0.3, 1.5]) m.geo(new THREE.BoxGeometry(2.1, 0.07, 0.42), { paint: 0xa8825a, m: new THREE.Matrix4().makeTranslation(0, 0.2, z) }); m.geo(new THREE.BoxGeometry(0.4, 0.75, 0.35), { paint: 0x30383e, m: new THREE.Matrix4().makeTranslation(0, 0.5, -2.7) });
    m.tube([v3(0.6, 0.35, 0.8), v3(1.25, 0.5, 0.8), v3(1.35, -0.4, 0.85), v3(1.3, -2.6, 0.9), v3(1.6, -4.6, 1.2), v3(1.35, -6.2, 1.0)], () => 0.028, { paint: 0xff5a36, glow: 0.06, sway: (p) => clamp(-p.y / 7) }, 5, 40); // het afgescheurde lint
    const b = new THREE.Mesh(m.build(), mat({ double: true, sway: [0.5, 0.5, 0.5] })); g.add(b); g.position.set(1.5, 0.05, 131); g.rotation.y = 0.5; g.userData.home = g.position.clone(); return g;
  }
  /** Alles wat vast staat wordt voor de duiker zo stevig als het eruitziet. Licht, linten en het bootje (dat deint) niet. */
  firm() {
    this.group.updateMatrixWorld(true); const S = this.w.solids, b = this.boat;
    this.group.traverse((o) => { const m = o as THREE.Mesh, mt = m.material as UMat; if (!m.isMesh || mt.transparent || (mt.defines && 'SWAY' in mt.defines)) return; S.mesh(m); }); S.done();
    S.blob(v3(0, 0.05, 0).applyMatrix4(b.matrixWorld), b.quaternion, v3(1.05, 0.7, 2.6));
  }
  update(dt: number, t: number, p: THREE.Vector3, tier: number, heart: number) {
    for (const s of this.shrines) { s.update(dt, t, s.pos.distanceTo(p)); s.mural.update(dt, p); }
    for (const r of this.rests) r.update(dt, t, r.pos.distanceTo(p)); for (const r of this.relics) r.update(dt, t, r.pos.distanceTo(p));
    this.heart.update(dt, t, this.heart.pos.distanceTo(p)); this.heart.mural.update(dt, p);
    for (const o of this.statueOrbs) { const on = o.i === 1 ? (tier >= 2 ? 1 : 0) : heart; const u = (o.m.material as UMat).uniforms.uGlowMul; u.value += (0.06 + on * 0.75 - u.value) * damp(0.8, dt); }
    this.glyph4.uniforms.uGlowMul.value = 0.4 + 0.08 * Math.sin(t * 0.7) + heart * 0.6;
    const b = this.boat; b.position.y = 0.06 + Math.sin(t * 0.8) * 0.12; b.rotation.z = Math.sin(t * 0.7) * 0.05; b.rotation.x = Math.sin(t * 0.55 + 1) * 0.035; b.visible = p.y > -70;
  }
}
