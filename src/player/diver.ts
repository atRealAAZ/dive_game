import * as THREE from 'three';
import { Mesher, hex, mixRGB, type Blob } from '../geo/mesher';
import { mat } from '../render/materials';
import { clamp, damp, lerp, smooth, v3 } from '../core/math';

const SUIT = 0x27485c, SUIT2 = 0x16303f, WARM = 0xf0793a, SKIN = 0xd9a07c;
// botten: naam, ouder, positie (rusthouding: buik omlaag, hoofd naar +Z)
const B: [string, number, number[]][] = [
  ['hips', -1, [0, 0, -0.08]], ['spine', 0, [0, 0, 0.14]], ['chest', 1, [0, 0.01, 0.38]], ['head', 2, [0, 0.03, 0.63]],
  ['armL', 2, [0.19, 0.01, 0.5]], ['foreL', 4, [0.33, -0.04, 0.24]], ['armR', 2, [-0.19, 0.01, 0.5]], ['foreR', 6, [-0.33, -0.04, 0.24]],
  ['thighL', 0, [0.1, 0, -0.14]], ['shinL', 8, [0.115, 0.005, -0.58]], ['footL', 9, [0.12, 0, -1.0]], ['finL', 10, [0.125, 0, -1.32]], ['tipL', 11, [0.13, 0, -1.58]],
  ['thighR', 0, [-0.1, 0, -0.14]], ['shinR', 13, [-0.115, 0.005, -0.58]], ['footR', 14, [-0.12, 0, -1.0]], ['finR', 15, [-0.125, 0, -1.32]], ['tipR', 16, [-0.13, 0, -1.58]],
];
export { B as BONES };
const ID: Record<string, number> = Object.fromEntries(B.map((b, i) => [b[0], i]));

export class Diver {
  root = new THREE.Group();
  body: THREE.SkinnedMesh;
  bands: THREE.SkinnedMesh[] = [];
  private bones: Record<string, THREE.Bone> = {};
  private phase = 0; private t = 0;
  kick = 0; private dolphin = 0; private hover = 1; private bendX = 0; private bendY = 0;
  ribbon: Ribbon;
  lampAnchor = v3(0.13, 0.17, 0.84);
  tier = 0; private bandGlow = [0, 0, 0];
  headYaw = 0; headPitch = 0;

  private static cache: { body: THREE.BufferGeometry; bands: THREE.BufferGeometry[] } | null = null;
  constructor() {
    const m = new Mesher(), b: Blob[] = [], old = Diver.cache;
    const add = (q: Blob) => b.push(q);
    add({ a: [0, 0, -0.1], r: [0.155, 0.105, 0.16], c: SUIT2, bone: 0 });
    add({ a: [0, 0.0, 0.1], b: [0, 0.0, 0.22], r: 0.118, c: SUIT, bone: 1 });
    add({ a: [0, 0.012, 0.4], r: [0.195, 0.125, 0.2], c: SUIT, bone: 2 });
    add({ a: [0, 0.02, 0.52], b: [0, 0.03, 0.66], r: 0.07, c: SUIT2, bone: 3 });
    add({ a: [0, 0.035, 0.78], r: [0.105, 0.115, 0.135], c: SUIT2, bone: 3 });
    for (const s of [1, -1]) {
      const n = s > 0 ? 'L' : 'R', arm = ID['arm' + n], fo = ID['fore' + n], th = ID['thigh' + n], sh = ID['shin' + n], ft = ID['foot' + n];
      add({ a: [s * 0.175, 0.015, 0.5], b: [s * 0.32, -0.035, 0.25], r: 0.062, r2: 0.047, c: s > 0 ? SUIT : SUIT, bone: arm });
      add({ a: [s * 0.33, -0.04, 0.24], b: [s * 0.315, -0.06, -0.0], r: 0.046, r2: 0.034, c: SUIT2, bone: fo });
      add({ a: [s * 0.312, -0.064, -0.06], r: [0.026, 0.036, 0.06], c: SKIN, bone: fo });
      add({ a: [s * 0.088, 0, -0.16], b: [s * 0.113, 0.005, -0.56], r: 0.088, r2: 0.06, c: SUIT, bone: th });
      add({ a: [s * 0.115, 0.012, -0.6], b: [s * 0.12, 0, -0.98], r: 0.06, r2: 0.038, c: SUIT2, bone: sh });
      add({ a: [s * 0.12, 0, -1.02], b: [s * 0.124, -0.012, -1.17], r: 0.046, r2: 0.036, c: WARM, bone: ft });
    }
    if (!old) m.sculpt(b, 0.026, { k: 0.05, paint: (p, c) => {
      // warme zijbiezen, zodat het silhouet altijd leesbaar blijft
      const side = Math.abs(p.x) > 0.13 && p.z > 0.2 && p.z < 0.5 && Math.abs(p.y + 0.005) < 0.022 && Math.abs(p.x) < 0.21;
      const leg = p.z < -0.2 && p.z > -0.9 && Math.abs(p.y) < 0.016 && Math.abs(p.x) > 0.135;
      return [side || leg ? hex(WARM) : c, 0.12];
    } });
    // vinnen: lang en soepel, zoals van een vrijduiker
    for (const s of [1, -1]) {
      const n = s > 0 ? 'L' : 'R', a = ID['foot' + n], f = ID['fin' + n], t = ID['tip' + n];
      for (const y of [0.006, -0.006]) m.fin([s * 0.124 - 0.052, y - 0.01, -1.1], [s * 0.124 + 0.052, y - 0.01, -1.1], [s * 0.124 - 0.115, y, -1.8], [s * 0.124 + 0.115, y, -1.8], {
        paint: (u, v) => { const rib = Math.abs(u - 0.5) > 0.42 || Math.abs(Math.abs(u - 0.5) - 0.18) < 0.03; return [rib ? hex(0xff9a4d) : mixRGB(hex(WARM), hex(0xb23a2c), v * 0.8), 0.05]; },
        bone: (_u, v) => { const q = v * 2.2; return q < 1 ? [a, f, q] : [f, t, clamp(q - 1)]; },
      }, 14, 14, 0.05, 0);
    }
    // flessen, slang, masker en lampje
    for (const s of [1, -1]) {
      m.tube([v3(s * 0.066, 0.165, 0.02), v3(s * 0.066, 0.17, 0.46)], (v) => 0.062 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(v * 2 - 1), 7))), { paint: (_u, v) => [v > 0.72 && v < 0.8 ? hex(0x3a3f45) : hex(0xf2b33d), 0.12], bone: 2 }, 12, 22);
      m.tube([v3(s * 0.066, 0.18, 0.47), v3(s * 0.13, 0.14, 0.58), v3(s * 0.13, 0.03, 0.74), v3(s * 0.05, -0.05, 0.88)], () => 0.013, { paint: 0x11181d, bone: (_u, v) => [2, 3, smooth(0.2, 0.7, v)] }, 6, 14);
    }
    m.tube([v3(-0.1, 0.21, 0.3), v3(0.1, 0.21, 0.3)], () => 0.016, { paint: 0x252b30, bone: 2 }, 6, 4);
    m.ball(0, 0.01, 0.885, [0.092, 0.066, 0.05], { paint: 0x15191d, bone: 3 }, 16, 10);
    m.ball(0, 0.013, 0.905, [0.078, 0.052, 0.044], { paint: 0xbfeef2, glow: 0.28, bone: 3 }, 16, 10);
    m.ball(0, -0.066, 0.885, [0.036, 0.03, 0.036], { paint: 0x2c3338, bone: 3 }, 10, 8);
    m.tube([v3(-0.1, 0.035, 0.8), v3(-0.075, 0.045, 0.88)], () => 0.012, { paint: WARM, bone: 3 }, 6, 3);
    m.tube([v3(0.1, 0.035, 0.8), v3(0.075, 0.045, 0.88)], () => 0.012, { paint: WARM, bone: 3 }, 6, 3);
    m.tube([v3(0.1, 0.12, 0.74), v3(0.1, 0.12, 0.88)], (v) => 0.02 + 0.012 * v, { paint: 0x32393f, bone: 3 }, 10, 4);
    m.ball(0.1, 0.12, 0.885, [0.03, 0.03, 0.01], { paint: 0xfff1cf, glow: 1.6, bone: 3 }, 10, 6);

    const bones = B.map(([n]) => { const x = new THREE.Bone(); x.name = n; this.bones[n] = x; return x; });
    B.forEach(([, p, q], i) => { const o = p >= 0 ? B[p][2] : [0, 0, 0]; bones[i].position.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]); if (p >= 0) bones[p].add(bones[i]); });
    this.root.add(bones[0]);
    this.root.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(bones);
    const mk = (g: THREE.BufferGeometry, mt: THREE.Material) => { const s = new THREE.SkinnedMesh(g, mt); s.frustumCulled = false; this.root.add(s); s.bind(sk, new THREE.Matrix4()); return s; };
    const body = old?.body ?? m.build(); this.body = mk(body, mat({ own: true, double: true, shiny: true }));

    // lichtbanden: elk ontwaakt heiligdom voegt een laag toe aan het pak
    const ringAt = (q: Mesher, c: number[], r: number, bone: number, colr: number, ry = 1) => {
      const pts: THREE.Vector3[] = []; for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI * 2; pts.push(v3(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * ry, c[2])); }
      q.tube(pts, () => 0.0085, { paint: colr, glow: 1, bone }, 5, 36);
    };
    const g1 = new Mesher(), g2 = new Mesher(), g3 = new Mesher();
    ringAt(g1, [0, 0.012, 0.31], 0.178, 2, 0xffc060, 0.67); ringAt(g1, [0, 0.0, 0.17], 0.122, 1, 0xffc060);
    for (const s of [1, -1]) {
      const n = s > 0 ? 'L' : 'R';
      ringAt(g1, [s * 0.255, -0.012, 0.36], 0.062, ID['arm' + n], 0xffc060);
      ringAt(g2, [s * 0.097, 0.002, -0.3], 0.084, ID['thigh' + n], 0x62d8ff); ringAt(g2, [s * 0.104, 0.003, -0.4], 0.076, ID['thigh' + n], 0x62d8ff);
      ringAt(g2, [s * 0.117, 0.009, -0.72], 0.058, ID['shin' + n], 0x62d8ff); ringAt(g2, [s * 0.322, -0.05, 0.12], 0.046, ID['fore' + n], 0x62d8ff);
      const a = ID['foot' + n], f = ID['fin' + n], t = ID['tip' + n];
      for (const e of [-1, 1]) g3.tube([v3(s * 0.124 + e * 0.052, 0, -1.12), v3(s * 0.124 + e * 0.112, 0.002, -1.8)], () => 0.009, { paint: 0xc79bff, glow: 1, bone: (_u, v) => { const q = v * 2.2; return q < 1 ? [a, f, q] : [f, t, clamp(q - 1)]; } }, 5, 14);
      g3.tube([v3(s * 0.145, 0.09, 0.0), v3(s * 0.16, 0.115, 0.3), v3(s * 0.09, 0.13, 0.56)], () => 0.008, { paint: 0xc79bff, glow: 1, bone: (_u, v) => [1, 2, smooth(0.2, 0.7, v)] }, 5, 12);
    }
    const bg = old?.bands ?? [g1, g2, g3].map((g) => g.build()); Diver.cache = { body, bands: bg }; this.bands = bg.map((g) => { const s = mk(g, mat({ own: true, double: true, glow: 0 })); s.visible = false; return s; });
    this.ribbon = new Ribbon();
  }
  bone(n: string) { return this.bones[n]; }

  private rp = v3(); private rk = 0; private fk = 0; private ck = 0; private both = false; private has = false;
  /** Wat de armen en benen naast het zwemmen doen: reiken naar een punt, masker rechtzetten, afzetten tegen rots, vasthouden. */
  pose(dt: number, reach: THREE.Vector3 | null, k: number, fix: number, crouch: number, both: boolean) {
    if (reach) { if (!this.has || this.rk < 0.05) this.rp.copy(reach); else this.rp.lerp(reach, damp(6, dt)); this.has = true; } this.both = both;
    this.rk += ((reach ? k : 0) - this.rk) * damp(3, dt); this.fk += (fix - this.fk) * damp(6, dt); this.ck += (crouch - this.ck) * damp(crouch ? 26 : 9, dt);
  }
  private aimArm(n: 'L' | 'R', target: THREE.Vector3, k: number, bend: number) {
    const s = n === 'L' ? 1 : -1, arm = this.bones['arm' + n], fore = this.bones['fore' + n], ch = this.bones.chest;
    const rest = v3(s * 0.14, -0.05, -0.26).normalize(), d = ch.worldToLocal(target.clone()).sub(arm.position).normalize(); d.x = s > 0 ? Math.max(d.x, -0.35) : Math.min(d.x, 0.35); d.normalize();
    // via opzij draaien, zodat de arm niet door het lijf gaat
    const side = v3(s, -0.25, 0).normalize(), a = new THREE.Quaternion().setFromUnitVectors(rest, side), b = new THREE.Quaternion().setFromUnitVectors(side, d), q = b.multiply(a);
    arm.quaternion.slerp(q, k); fore.quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), -s * bend), k);
  }

  /** speed: m/s, turn/pitch: draaisnelheid, dash: 0..1 */
  animate(dt: number, speed: number, thrust: number, turn: number, pitch: number, dash: number, strain: number) {
    this.t += dt; const t = this.t, b = this.bones;
    this.dolphin += (dash - this.dolphin) * damp(dash > this.dolphin ? 9 : 3, dt);
    const want = clamp(1 - speed / 2.2) * (1 - thrust);
    this.hover += (want - this.hover) * damp(2.4, dt);
    this.kick += (Math.max(thrust, clamp(speed / 6) * 0.35) - this.kick) * damp(3, dt);
    const D = this.dolphin, H = this.hover, K = this.kick;
    this.phase += dt * lerp(1.6 + K * 5.0, 9.5, D);
    const f = this.phase, amp = lerp(0.10 + 0.34 * K, 0.42, D);
    this.bendY += (clamp(turn * 0.20, -0.55, 0.55) - this.bendY) * damp(4, dt);
    this.bendX += (clamp(pitch * 0.20, -0.45, 0.45) - this.bendX) * damp(4, dt);
    const wave = (lag: number) => Math.sin(f - lag) * D;
    b.hips.rotation.set(wave(0.6) * 0.13 - this.bendX * 0.4, -this.bendY * 0.5, Math.sin(f) * 0.07 * K * (1 - D));
    b.spine.rotation.set(-wave(0.1) * 0.12 + this.bendX * 0.5, this.bendY * 0.6, 0);
    b.chest.rotation.set(-wave(-0.4) * 0.12 + this.bendX * 0.5 + Math.sin(t * 1.1) * 0.02, this.bendY * 0.6, -Math.sin(f) * 0.05 * K * (1 - D));
    b.head.rotation.set(-0.28 * (1 - H) + this.headPitch - 0.15 * H + wave(-0.8) * 0.1, this.headYaw + this.bendY * 0.5, 0);
    for (const s of [1, -1]) {
      const n = s > 0 ? 'L' : 'R', p = f + (s > 0 ? 0 : Math.PI) * (1 - D) + (s > 0 ? 0 : 0);
      const rel = Math.sin(t * 0.9 + (s > 0 ? 0 : 1.9));
      b['thigh' + n].rotation.set(Math.sin(p) * amp + H * (0.30 + rel * 0.10) * (1 - D) - D * 0.05, s * (0.02 + H * 0.10), 0);
      b['shin' + n].rotation.set(-(0.5 - 0.5 * Math.sin(p - 1.25)) * amp * 1.55 - H * (0.55 + rel * 0.18) * (1 - D), 0, 0);
      b['foot' + n].rotation.set(Math.sin(p - 1.7) * amp * 0.75 + 0.05 + H * 0.2, 0, 0);
      b['fin' + n].rotation.set(Math.sin(p - 2.5) * amp * 1.05, 0, 0);
      b['tip' + n].rotation.set(Math.sin(p - 3.3) * amp * 1.25, 0, 0);
      // armen: gestroomlijnd langs het lijf, wiegend als je stilhangt, bij sprint strak
      const sc = Math.sin(t * 1.35 + (s > 0 ? 0 : 0.7)), sc2 = Math.cos(t * 1.35 + (s > 0 ? 0 : 0.7));
      const strainPose = strain * 0.5;
      b['arm' + n].rotation.set(H * (0.35 + sc * 0.22) - strainPose, s * (H * (0.95 + sc2 * 0.18) + 0.06 - D * 0.12 + this.bendY * s * 0.5 + strainPose * 1.2), 0);
      b['fore' + n].rotation.set(H * (-0.2 + sc2 * 0.2), s * (-H * (0.35 + sc * 0.25) - 0.05 - strainPose * 2.2), 0);
    }
    // reiken, masker, afzetten
    if (this.ck > 0.01) for (const n of ['L', 'R']) { b['thigh' + n].rotation.x = lerp(b['thigh' + n].rotation.x, 1.5, this.ck); b['shin' + n].rotation.x = lerp(b['shin' + n].rotation.x, -2.0, this.ck); }
    if (this.rk > 0.01) { this.root.updateMatrixWorld(true); this.aimArm('R', this.rp, this.rk, 0.25); if (this.both) this.aimArm('L', this.rp, this.rk, 0.25); }
    if (this.fk > 0.01) { this.root.updateMatrixWorld(true); this.aimArm('R', b.head.localToWorld(v3(-0.42, 0.02, 0.42)), this.fk, 2.1); }
    this.bands.forEach((m, i) => {
      const on = this.tier > i ? 1 : 0; this.bandGlow[i] += (on - this.bandGlow[i]) * damp(0.8, dt);
      m.visible = this.bandGlow[i] > 0.01;
      (m.material as THREE.ShaderMaterial).uniforms.uGlowMul.value = this.bandGlow[i] * (0.42 + 0.14 * Math.sin(t * 1.5 - i));
    });
    this.root.updateMatrixWorld(true);
  }
}

/** Rood lint achter de duiker: de losgeraakte reddingslijn. Groeit met elk heiligdom. */
export class Ribbon {
  mesh: THREE.Mesh; private n = 34; len = 16;
  private p: THREE.Vector3[]; private q: THREE.Vector3[]; private geo: THREE.BufferGeometry;
  glow = 0; mat;
  /** Trekt aan het lint: de richting waarin het wil wijzen, en hoe hard (0..1). */
  pull = v3(); pullK = 0; private pk = 0;
  constructor() {
    this.p = Array.from({ length: this.n }, (_, i) => v3(0, 0, -i * 0.1)); this.q = this.p.map((v) => v.clone());
    this.geo = new THREE.BufferGeometry();
    const N = this.n * 2; const f = (k: number) => new THREE.BufferAttribute(new Float32Array(N * k), k);
    this.geo.setAttribute('position', f(3)); this.geo.setAttribute('normal', f(3)); this.geo.setAttribute('color', f(3)); this.geo.setAttribute('aGlow', f(1));
    const idx: number[] = []; for (let i = 0; i < this.n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    this.geo.setIndex(idx); this.mat = mat({ own: true, double: true });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false;
  }
  reset(a: THREE.Vector3) { this.p.forEach((v, i) => { v.copy(a); v.y -= i * 0.02; this.q[i].copy(v); }); }
  private _d = v3(); private _s = v3(); private _c = v3();
  update(dt: number, a: THREE.Vector3, back: THREE.Vector3, t: number, cam: THREE.Vector3) {
    const seg = 0.115, vis = this.len;
    this.pk += (this.pullK - this.pk) * damp(1.4, dt); const pk = this.pk;
    const steps = Math.min(3, Math.max(1, Math.round(dt * 60)));
    for (let s = 0; s < steps; s++) {
      const h = dt / steps;
      for (let i = 1; i < this.n; i++) {
        const p = this.p[i], q = this.q[i]; this._d.copy(p).sub(q); q.copy(p);
        const k = Math.exp(-h * 2.6);
        p.addScaledVector(this._d, k);
        if (pk > 0.01) p.addScaledVector(this.pull, pk * 0.034);
        // langzame, rimpelende stroming
        p.x += Math.sin(t * 1.3 + i * 0.42) * 0.0016 * i * 0.12; p.y += (Math.cos(t * 1.05 + i * 0.37) * 0.0018 + 0.0004) * i * 0.12; p.z += Math.sin(t * 0.9 + i * 0.5 + 2) * 0.0014 * i * 0.12;
      }
      this.p[0].copy(a); this.p[1].copy(a).addScaledVector(back, seg * (1 - pk)).addScaledVector(this.pull, seg * pk);
      for (let it = 0; it < 3; it++) for (let i = 2; i < this.n; i++) {
        this._d.copy(this.p[i]).sub(this.p[i - 1]); const l = this._d.length() || 1e-4;
        if (l > seg) this.p[i].addScaledVector(this._d, (seg - l) / l);
      }
    }
    const P = this.geo.attributes.position as THREE.BufferAttribute, N = this.geo.attributes.normal as THREE.BufferAttribute, C = this.geo.attributes.color as THREE.BufferAttribute, G = this.geo.attributes.aGlow as THREE.BufferAttribute;
    const c0 = hex(0xff5a36), c1 = hex(0xffb35c);
    for (let i = 0; i < this.n; i++) {
      const j = Math.min(i, vis), p = this.p[j], nx = this.p[Math.min(j + 1, this.n - 1)], pv = this.p[Math.max(j - 1, 0)];
      this._d.copy(nx).sub(pv).normalize(); this._c.copy(cam).sub(p).normalize();
      this._s.crossVectors(this._d, this._c).normalize();
      // draai het lint langs zijn lengte zodat je echt stof ziet wapperen
      this._s.applyAxisAngle(this._d, Math.sin(t * 0.8 + i * 0.24) * 0.9);
      const w = 0.062 * Math.min(1, 0.35 + i * 0.12) * (i >= vis ? 0 : 1 - 0.35 * (i / vis));
      P.setXYZ(i * 2, p.x + this._s.x * w, p.y + this._s.y * w, p.z + this._s.z * w); P.setXYZ(i * 2 + 1, p.x - this._s.x * w, p.y - this._s.y * w, p.z - this._s.z * w);
      this._s.cross(this._d); N.setXYZ(i * 2, this._s.x, this._s.y, this._s.z); N.setXYZ(i * 2 + 1, this._s.x, this._s.y, this._s.z);
      const e = i / this.n, r = mixRGB(c0, c1, e * this.glow + 0.1);
      C.setXYZ(i * 2, r[0], r[1], r[2]); C.setXYZ(i * 2 + 1, r[0] * 0.8, r[1] * 0.8, r[2] * 0.8);
      const g = 0.10 + this.glow * (0.18 + 0.3 * e) + pk * (0.5 + 0.5 * Math.sin(t * 4 - i * 0.55)) * 0.9; G.setX(i * 2, g); G.setX(i * 2 + 1, g);
    }
    P.needsUpdate = N.needsUpdate = C.needsUpdate = G.needsUpdate = true;
  }
}
