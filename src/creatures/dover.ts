import * as THREE from 'three';
import { Diver } from '../player/diver';
import { Mesher, hex, mixRGB, type Paint } from '../geo/mesher';
import { mat, type UMat } from '../render/materials';
import { clamp, damp, lerp, lookQuat, noise3, rng, smooth, TAU, v3 } from '../core/math';
import type { Terrain } from '../world/terrain';

const NS = 9, SEG = 2.3;                       // wervels achter de kop
const UP1 = 5.4, UP2 = 6.2;                     // boven- en onderarm
const SHO = [[1.9, -0.3, -3.2], [2.0, 0.9, -4.6], [1.6, -0.9, -6.4]];
const BJ = 1, BS = 2, BA = BS + NS;             // botnummers: kaak, wervels, armen
export type Pose = 'swim' | 'spread' | 'grab' | 'crouch' | 'cradle';

/**
 * De Dover. Een lijf van honger en schaduw, te veel armen, te veel ogen,
 * en aan een draad voor zijn bek een duiker die precies op jou lijkt.
 */
export class DoverBody {
  group = new THREE.Group(); mesh: THREE.SkinnedMesh; mt: UMat; pos = v3(); dir = v3(0, 0, 1); quat = new THREE.Quaternion(); headQ = new THREE.Quaternion();
  jaw = 0; jawT = 0.05; pose: Pose = 'swim'; look = v3(); open = [0, 0, 0]; openT = [0, 0, 0]; warm = [0, 0, 0]; lights = 0; dis = 0; veil = 0; t = 0; phase = 0; roll = 0; blink = 0; reach = v3(); twitch = 0; scale = 1;
  private bones: THREE.Bone[] = []; private hist: THREE.Vector3[] = []; private eyes: { o: THREE.Object3D; g: number; m: UMat; s: number }[] = []; private belly: THREE.Mesh; private hands: THREE.Vector3[] = []; private headO = new THREE.Object3D();
  echo: Echo; private seeds = [0.3, 1.9, 3.1, 4.4, 5.2, 0.9];
  constructor() {
    const m = new Mesher(), S = hex(0x10121c), S2 = hex(0x2c2a3a), RD = hex(0x3a0d18), BN = hex(0xd8d2be), r = rng(666);
    const skin = (z: number): [number, number, number] => { if (z > -3.2) return [0, BS, smooth(-1.8, -3.2, z) * 0.5]; const x = clamp((-3.2 - z) / SEG, 0, NS - 1.001), i = Math.floor(x); return [BS + i, BS + i + 1, x - i]; };
    const wr = (p: THREE.Vector3) => noise3(p.x * 1.1, p.y * 1.1, p.z * 0.7) * 0.16 + noise3(p.x * 2.7, p.y * 2.7, p.z * 1.9) * 0.07;
    const paint: Paint = (_u, _v, p) => { const n = noise3(p.x * 0.8, p.y * 0.8, p.z * 0.6); return [mixRGB(S, S2, clamp(n * 0.5 + 0.35)), 0.0]; };
    // kop en uitgemergeld lijf, met ribben die door de huid drukken
    const P = [[4.0, 0.9, 0.35, 0.10, 0.35], [3.2, 2.0, 0.95, 0.2, 0.35], [1.6, 2.75, 1.9, 0.35, 0.35], [-0.6, 2.95, 2.5, 0.6, 0.3], [-2.6, 2.6, 2.4, 1.7, 0.15], [-4.6, 1.9, 1.95, 1.9, 0], [-7.5, 1.45, 1.7, 1.75, 0], [-11, 1.15, 1.35, 1.35, 0], [-15, 0.75, 0.95, 0.9, 0], [-19, 0.35, 0.5, 0.45, 0], [-24, 0.05, 0.12, 0.1, 0]];
    const at = (v: number, k: number) => { const x = v * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x)), t = x - i, g = (q: number) => P[clamp(q, 0, P.length - 1)][k], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); };
    m.grid(56, 130, (u, v, o) => { const a = u * TAU, s = Math.sin(a), c = Math.cos(a), z = at(v, 0), rib = z < -3.4 && z > -16 ? 0.14 * Math.pow(0.5 + 0.5 * Math.sin(z * 4.2), 3) * smooth(0.95, 0.2, Math.abs(c)) : 0, ridge = c > 0.8 && z < 1 ? 0.35 * Math.pow(0.5 + 0.5 * Math.sin(z * 2.7), 2) * smooth(0.8, 1, c) : 0; o.set(Math.sign(s) * Math.pow(Math.abs(s), 0.85) * Math.max(0.01, at(v, 1)), c * Math.max(0.01, c > 0 ? at(v, 2) : at(v, 3)) + at(v, 4), z); const k = wr(o) + rib + ridge; o.x += s * k; o.y += c * k; }, { paint, bone: (_u, v) => skin(at(v, 0)) }, true);
    // oogkassen als donkere kraters
    const EY: number[][] = [[2.42, 1.05, 1.3, 0.42], [2.72, 0.75, 0.0, 0.34], [2.3, 1.75, 0.2, 0.27], [-2.42, 1.05, 1.3, 0.42], [-2.72, 0.75, 0.0, 0.34], [-2.3, 1.75, 0.2, 0.27], [0.55, 1.95, 1.75, 0.3], [-0.6, 2.05, 1.6, 0.36], [0.05, 2.45, 0.7, 0.25]];
    // onderkaak: een scheef vooruitstekende schep
    const JW = (v: number) => 2.85 * Math.pow(Math.max(0, 1 - Math.pow(v, 3)), 0.55) * lerp(0.8, 1, smooth(0, 0.4, v)), JD = (v: number) => 1.15 * Math.sin(Math.PI * clamp(0.18 + v * 0.78)) + 0.1, JP = (u: number, v: number, k: number, o: THREE.Vector3) => { const a = (u - 0.5) * Math.PI; return o.set(Math.sin(a) * JW(v) * k, -0.15 - Math.cos(a) * JD(v) * k + 0.35 * v * v, lerp(-3.0, 4.7, v)); };
    m.grid(30, 34, (u, v, o) => { JP(1 - u, v, 1, o); const k = wr(o); o.y -= k; }, { paint, bone: BJ }); m.grid(30, 34, (u, v, o) => JP(u, v, 0.92, o), { paint: (_u, v) => [mixRGB(RD, hex(0x12060a), v * 0.8), 0.0], bone: BJ });
    for (const sd of [0, 1]) m.tube(Array.from({ length: 20 }, (_, q) => JP(sd, q / 19, 0.96, v3())), () => 0.13, { paint: S2, bone: BJ }, 7, 40);
    m.body([[3.2, 0.7, 0.12, 0.3, 0.1], [1.2, 2.3, 0.2, 0.5, 0.0], [-1.5, 2.4, 0.3, 0.7, -0.2], [-3.4, 1.4, 0.3, 0.6, -0.2]], { paint: RD, bone: 0 }, 20, 10);
    // tanden: dun, lang, allemaal anders
    const needle = (a: THREE.Vector3, d: THREE.Vector3, l: number, b: number, w: number) => m.tube([a, a.clone().addScaledVector(d, l * 0.55), a.clone().addScaledVector(d, l).add(v3(0, 0, -0.12 * l))], (v) => w * Math.pow(1 - v, 0.8) + 0.004, { paint: (_u, v) => [mixRGB(hex(0x7a6a58), BN, smooth(0, 0.5, v)), 0.02 + 0.05 * v], bone: b }, 6, 7);
    for (let i = 0; i < 30; i++) { const a = lerp(-1.42, 1.42, i / 29) + (r() - 0.5) * 0.06, x = Math.sin(a) * 2.35, z = 0.7 + Math.cos(a) * 2.7; needle(v3(x, 0.12, z), v3(Math.sin(a) * (r() - 0.4) * 0.5, -1, (r() - 0.35) * 0.5).normalize(), 0.45 + Math.pow(r(), 2) * 1.7, 0, 0.09); }
    for (let i = 0; i < 28; i++) { const sd = i % 2, v = lerp(0.35, 0.985, i / 27), q = JP(sd, v, 0.95, v3()); needle(q, v3((sd ? 1 : -1) * (r() - 0.2) * 0.4, 1, (r() - 0.3) * 0.6).normalize(), 0.5 + Math.pow(r(), 1.8) * 1.9, BJ, 0.1); }
    // armen: gestrekt langs X in rust; de botten doen de rest
    this.arms((k, s, b) => {
      const [sx, sy, sz] = SHO[k], L = [UP1 * (1 - k * 0.08), UP2 * (1 - k * 0.08)], x0 = s * sx, pt = (d: number, y = 0, z = 0) => v3(x0 + s * d, sy + y, sz + z), knob = (d: number, c: number, w: number) => Math.exp(-Math.pow((d - c) / w, 2));
      const tot = L[0] + L[1]; m.tube([pt(-0.5), pt(L[0] * 0.5), pt(L[0]), pt(L[0] + L[1] * 0.5), pt(tot)], (v) => { const d = -0.5 + v * (tot + 0.5); return 0.46 * (1 - v * 0.62) + 0.13 * knob(d, L[0], 0.35) + 0.05 * knob(d, tot, 0.3) + 0.03 * Math.sin(d * 5); }, { paint, bone: (_u, v) => { const d = -0.5 + v * (tot + 0.5); return d < L[0] - 0.4 ? [b, b + 1, 0] : d < L[0] + 0.4 ? [b, b + 1, (d - L[0] + 0.4) / 0.8] : [b + 1, b + 2, smooth(tot - 0.3, tot, d)]; } }, 9, 40);
      // handen: vier veel te lange vingers en een duim
      for (let f = 0; f < 5; f++) { const y = f === 4 ? -0.35 : 0, sp = (f - 1.5) * 0.22, l = f === 4 ? 1.5 : 2.3 + Math.sin(f * 2.1) * 0.45, z = f === 4 ? 0.3 : sp * 1.1; m.tube([pt(tot - 0.1, y * 0.4, z * 0.7), pt(tot + l * 0.33, y + 0.22, z * 1.7), pt(tot + l * 0.7, y + 0.05, z * 2.2), pt(tot + l, y - 0.42, z * 2.4)], (v) => 0.115 * (1 - v * 0.75) + 0.03 * (knob(v, 0.36, 0.06) + knob(v, 0.7, 0.06)), { paint: (_u, v) => [v > 0.86 ? mixRGB(S2, BN, 0.6) : S, 0], bone: b + 2 }, 6, 16); }
    });
    // rafels: een sluier die van de rug en staart hangt
    for (let k = 0; k < 9; k++) { const z = -4 - k * 2.0, w = 0.9 - k * 0.05, l = 3.2 + 2 * Math.sin(k * 2.3); for (const s of [-1, 1]) m.fin([s * 0.4, 0.8, z], [s * 0.3, 0.9, z - w], [s * (1.2 + (k % 3) * 0.5), 1.6 + (k % 2), z - l], [s * (0.8 + (k % 3) * 0.4), 1.2 + (k % 2), z - l - w * 1.8], { paint: (_u, v) => [mixRGB(S2, hex(0x05060a), v), 0], bone: () => skin(z) }, 5, 8, 0.5, 0.4); }
    this.mt = mat({ double: true, shiny: true, hollow: true, skin: [5, 2] }); const geo = m.build(), root = new THREE.Bone(), n = BA + 18, bind: THREE.Vector3[] = [v3(), v3(0, -0.1, -2.6)]; for (let i = 0; i < NS; i++) bind.push(v3(0, 0, -3.2 - i * SEG)); this.arms((k, s) => { const [sx, sy, sz] = SHO[k], L = [UP1 * (1 - k * 0.08), UP2 * (1 - k * 0.08)]; bind.push(v3(s * sx, sy, sz), v3(s * (sx + L[0]), sy, sz), v3(s * (sx + L[0] + L[1]), sy, sz)); });
    for (let i = 0; i < n; i++) { const b = new THREE.Bone(); b.position.copy(bind[i]); this.bones.push(b); root.add(b); } this.group.add(root); this.group.updateMatrixWorld(true); this.mesh = new THREE.SkinnedMesh(geo, this.mt); this.mesh.frustumCulled = false; this.group.add(this.mesh); this.mesh.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4());
    // ogen
    const eg = new Mesher().ball(0, 0, 0, 1, { paint: 0xe6ecf2, glow: 1 }, 16, 12).ball(0, 0, 0.62, [0.42, 0.42, 0.46], { paint: 0x020204, glow: 0 }, 12, 8).build(); this.group.add(this.headO);
    EY.forEach(([x, y, z, s], i) => { const mt = mat({ glow: 0, shiny: true, own: true }), o = new THREE.Mesh(eg, mt); o.position.set(x, y, z); o.scale.setScalar(s); o.frustumCulled = false; this.headO.add(o); this.eyes.push({ o, g: Math.floor(i / 3), m: mt, s }); });
    // wat hij heeft ingeslikt: tientallen lichtjes, diep in zijn keel
    const bm = new Mesher(), cs = [0xffb35c, 0x7fe8ff, 0xff8fc0, 0x9dff9a, 0xc9a0ff, 0xffe06a]; for (let i = 0; i < 46; i++) { const a = r() * TAU, q = Math.sqrt(r()); bm.ball(Math.cos(a) * q * 1.7, -0.45 + Math.sin(a) * q * 0.5, -0.6 - r() * 2.4, 0.05 + r() * 0.09, { paint: cs[i % 6], glow: 1 }, 7, 5); }
    this.belly = new THREE.Mesh(bm.build(), mat({ glow: 0.1, own: true })); this.belly.frustumCulled = false; this.headO.add(this.belly); this.hands = Array.from({ length: 6 }, () => v3());
    this.echo = new Echo(); this.group.add(this.echo.group); this.group.visible = false; this.reset(v3(), v3(0, 0, 1));
  }
  private arms(f: (k: number, s: number, b: number) => void) { let b = BA; for (let k = 0; k < 3; k++) for (const s of [1, -1]) { f(k, s, b); b += 3; } }
  reset(p: THREE.Vector3, d: THREE.Vector3) { this.pos.copy(p); this.dir.copy(d).normalize(); lookQuat(this.dir, this.quat); this.headQ.copy(this.quat); this.hist = Array.from({ length: 70 }, (_, i) => p.clone().addScaledVector(this.dir, -i * 0.5)); let i = 0; this.arms((k, s) => { this.hands[i++].set(s * 5, -1, -6 - k * 2).applyQuaternion(this.quat).add(p); }); }
  /** Punt tussen de ogen. */
  face(o = v3()) { return o.set(0, 0.9, 2.2).applyQuaternion(this.headQ).multiplyScalar(1).add(this.pos); }
  mouth(o = v3()) { return o.set(0, -0.6, 0.6).applyQuaternion(this.headQ).add(this.pos); }
  update(dt: number, w: Terrain) {
    this.t += dt; const t = this.t, tmp = v3(), q = new THREE.Quaternion(); this.jaw += (this.jawT - this.jaw) * damp(this.jawT > this.jaw ? 5 : 3, dt);
    // de kop draait los van het lijf naar wat hij bekijkt
    lookQuat(this.dir, q); this.quat.slerp(q, damp(5, dt)); const l = tmp.copy(this.look).sub(this.pos).normalize(); const hq = q.clone(); if (l.dot(this.dir) > -0.2) lookQuat(l, hq); hq.multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), this.roll + Math.sin(t * 0.7) * 0.06)); this.headQ.slerp(hq, damp(4, dt));
    const HQ = this.headQ.clone(); if (this.twitch > 0) { this.twitch -= dt; HQ.multiply(new THREE.Quaternion().setFromAxisAngle(v3(Math.sin(t * 91), Math.sin(t * 73), Math.sin(t * 57)).normalize(), 0.075)); }
    // ruggengraat volgt het spoor
    while (this.hist[0].distanceTo(this.pos) > 0.5) this.hist.unshift(this.hist[0].clone().addScaledVector(v3().copy(this.pos).sub(this.hist[0]).normalize(), 0.5)); this.hist.length = Math.min(this.hist.length, 70); this.phase += dt;
    const B = this.bones, at = (s: number, o: THREE.Vector3) => { const x = clamp(s / 0.5, 0, this.hist.length - 2), i = Math.floor(x); return o.copy(this.hist[i]).lerp(this.hist[i + 1], x - i); };
    B[0].position.copy(this.pos); B[0].quaternion.copy(HQ).multiply(q.setFromAxisAngle(v3(1, 0, 0), -this.jaw * 0.32)); this.headO.position.copy(this.pos); this.headO.quaternion.copy(B[0].quaternion);
    B[BJ].quaternion.copy(HQ).multiply(q.setFromAxisAngle(v3(1, 0, 0), this.jaw * 0.95)); B[BJ].position.set(0, -0.1, -2.6).applyQuaternion(HQ).add(this.pos);
    const a = v3(), b = v3(), f = v3(), sd = v3(), pf = this.dir.clone(); for (let i = 0; i < NS; i++) { at(3.2 + i * SEG, a); at(1.6 + i * SEG, b); f.copy(b).sub(a); if (f.lengthSq() < 1e-4) f.copy(pf); f.normalize().lerp(pf, 0.3).normalize(); pf.copy(f); sd.set(f.z, 0, -f.x).normalize(); B[BS + i].position.copy(a).addScaledVector(sd, Math.sin(t * 1.7 - i * 0.6) * 0.07 * i * i * 0.35); lookQuat(f, B[BS + i].quaternion); }
    // armen: elke hand zoekt zijn eigen plek
    let n = 0; const sh = v3(), T = v3(), el = v3(), d = v3(), pole = v3(), X = v3();
    this.arms((k, s, bi) => {
      const sb = B[BS + Math.min(k, 2)], sk = this.seeds[n]; sh.set(SHO[k][0] * s, SHO[k][1], SHO[k][2] - (-3.2 - Math.min(k, 2) * SEG)).applyQuaternion(sb.quaternion).add(sb.position); const L1 = UP1 * (1 - k * 0.08), L2 = UP2 * (1 - k * 0.08);
      const loc = (x: number, y: number, z: number) => T.set(x * s, y, z).applyQuaternion(this.quat).add(this.pos); let sp = 3;
      if (this.pose === 'swim') { const c = Math.sin(t * 1.5 + sk); loc(4.2 + c * 1.6 + k, -1.2 + Math.cos(t * 1.5 + sk) * 2.2, -9.5 - k * 2 + c * 3); }
      else if (this.pose === 'spread') { loc(8.6 - k * 1.2, 5.6 - k * 4.2 + Math.sin(t * 9 + sk * 3) * 0.12, 1.8 - k * 1.5); sp = 6; }
      else if (this.pose === 'grab') { loc(2.4 + k * 0.8, 1.5 - k * 1.8, 7.5 - k * 2); sp = 9; }
      else if (this.pose === 'cradle') { T.copy(this.reach).add(v3((2.7 + k * 1.1) * s, 1.5 - k * 1.9 + Math.sin(t * 0.9 + sk) * 0.25, 0).applyQuaternion(this.quat)).addScaledVector(this.dir, -0.6 + k * 0.9); sp = 1.1; }
      else { loc(6.6 - k * 0.6, 0, 3.4 - k * 5.2); const g = w.ground(T.x, this.pos.y + 3, T.z); T.y = Math.max(g + 0.35, this.pos.y - 9); const h = this.hands[n]; if (h.distanceTo(T) < 2.4 && Math.sin(t * 0.8 + sk * 2) < 0.93) T.copy(h); sp = 5; }
      const h = this.hands[n]; h.lerp(T, damp(sp, dt)); d.copy(h).sub(sh); let D = d.length(); const mx = (L1 + L2) * 0.985; if (D > mx) { h.copy(sh).addScaledVector(d, mx / D); D = mx; } d.normalize();
      const ca = clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1), sa = Math.sqrt(1 - ca * ca); pole.set(s * 0.55, 1, -0.5).applyQuaternion(this.quat).addScaledVector(d, -pole.dot(d)); pole.addScaledVector(d, -pole.dot(d)).normalize(); el.copy(sh).addScaledVector(d, L1 * ca).addScaledVector(pole, L1 * sa);
      X.set(s, 0, 0); const e1 = v3().copy(el).sub(sh).normalize(), e2 = v3().copy(h).sub(el).normalize(); B[bi].position.copy(sh); B[bi].quaternion.setFromUnitVectors(X, e1); B[bi + 1].position.copy(el); B[bi + 1].quaternion.setFromUnitVectors(X, e2); B[bi + 2].position.copy(el).addScaledVector(e2, L2);
      const hd = v3().copy(this.pose === 'cradle' ? v3().copy(this.reach).sub(h).normalize() : e2); if (this.pose === 'crouch') hd.lerp(this.dir, 0.7).setY(hd.y * 0.2); else if (this.pose === 'spread') hd.lerp(this.dir, 0.8); B[bi + 2].quaternion.setFromUnitVectors(X, hd.normalize()); n++;
    });
    // ogen: openen, knipperen, volgen
    this.blink = Math.random() < dt * 0.25 ? 0.16 : Math.max(0, this.blink - dt); const cold = new THREE.Color(0xdfe9ff), hot = new THREE.Color(0xffc069);
    for (let g = 0; g < 3; g++) this.open[g] += (this.openT[g] - this.open[g]) * damp(9, dt);
    const inv = this.headO.quaternion.clone().invert(); this.eyes.forEach((e, i) => { const o = this.open[e.g] * (this.blink > 0 ? 0.12 : 1); e.o.scale.set(e.s, e.s * Math.max(0.02, o), e.s); f.copy(this.look).sub(this.pos).applyQuaternion(inv).sub(e.o.position).normalize(); lookQuat(f, q); e.o.quaternion.slerp(q, damp(12, dt)); e.o.visible = o > 0.03; e.m.uniforms.uGlowMul.value = o * (0.75 + 0.1 * Math.sin(t * 3 + i)); (e.m.uniforms.uHi.value as THREE.Color).copy(cold).lerp(hot, this.warm[e.g]).multiplyScalar(0.18 + this.warm[e.g] * 0.6); });
    this.belly.visible = this.jaw > 0.1 && this.veil < 0.6; (this.belly.material as UMat).uniforms.uGlowMul.value = smooth(0.1, 0.8, this.jaw) * (0.5 + this.lights);
    this.mt.uniforms.uDis.value = this.dis > 0 ? this.dis : -this.veil; this.mt.uniforms.uGlowMul.value = 1; this.mesh.visible = this.dis < 0.995 && this.veil < 0.995; for (const e of this.eyes) if (this.dis > 0.5) e.o.visible = false; if (this.dis > 0.6) this.belly.visible = false;
    this.group.updateMatrixWorld(true); this.echo.update(dt, this.headO.localToWorld(v3(0, 2.75, 0.6)), t);
  }
}

/** Het lokaas: een duiker met een lamp, aan een draad. */
export class Echo {
  group = new THREE.Group(); d: Diver; pos = v3(); quat = new THREE.Quaternion(); on = 0; onT = 0; wave = 0; twist = 0; private line: THREE.Mesh; private lg: THREE.BufferGeometry; private lamp = 1; lampT = 1; private lm: UMat; tether = 1;
  constructor() {
    this.d = new Diver(); this.d.tier = 3; this.group.add(this.d.root); const g = this.lg = new THREE.BufferGeometry(), N = 25; for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['aGlow', 1]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * 2 * s), s)); const ix: number[] = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.lm = mat({ double: true, own: true }); this.line = new THREE.Mesh(g, this.lm); this.line.frustumCulled = false; this.group.add(this.line);
  }
  update(dt: number, root: THREE.Vector3, t: number) {
    this.on += (this.onT - this.on) * damp(3, dt); this.group.visible = this.on > 0.02; if (!this.group.visible) return; this.lamp += (this.lampT - this.lamp) * damp(14, dt);
    const D = this.d; D.root.position.copy(this.pos); D.root.position.y += Math.sin(t * 0.9) * 0.12; D.root.quaternion.copy(this.quat).multiply(new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), -0.95)); D.root.scale.setScalar(Math.max(0.02, this.on)); D.headYaw = this.twist; D.headPitch = 0.35; D.animate(dt, 0.2, 0, 0, 0, 0, 0);
    if (this.wave > 0.01) { const a = v3(-0.5, 0.9 + Math.sin(t * 2.6) * 0.25, 1.1 + Math.cos(t * 2.6) * 0.3).applyQuaternion(this.quat).add(this.pos); D.pose(dt, a, this.wave, 0, 0, false); } else D.pose(dt, null, 0, 0, 0, false);
    (D.body.material as UMat).uniforms.uGlowMul.value = 0.15 + this.lamp * 0.85;
    // de draad: van de rug van de duiker omhoog en terug naar het voorhoofd
    const a = v3(0, 0.2, 0.2).applyQuaternion(D.root.quaternion).add(D.root.position), P = this.lg.attributes.position as THREE.BufferAttribute, C = this.lg.attributes.color as THREE.BufferAttribute, Nn = this.lg.attributes.normal as THREE.BufferAttribute, G = this.lg.attributes.aGlow as THREE.BufferAttribute, mid = a.clone().lerp(root, 0.4); mid.y = Math.max(a.y, root.y) + a.distanceTo(root) * 0.38; const p = v3(), n = this.tether;
    for (let i = 0; i < 25; i++) { const k = (i / 24) * n, u = 1 - k; p.copy(a).multiplyScalar(u * u).addScaledVector(mid, 2 * u * k).addScaledVector(root, k * k); p.x += Math.sin(t * 1.3 + k * 6) * 0.12 * k * u * 4; const w = 0.022 + k * 0.05; P.setXYZ(i * 2, p.x - w, p.y, p.z - w); P.setXYZ(i * 2 + 1, p.x + w, p.y, p.z + w); Nn.setXYZ(i * 2, 0, 1, 0); Nn.setXYZ(i * 2 + 1, 0, 1, 0); for (const j of [0, 1]) { C.setXYZ(i * 2 + j, 0.55, 0.13 , 0.09); G.setX(i * 2 + j, 0.25 * u * this.lamp); } } P.needsUpdate = Nn.needsUpdate = C.needsUpdate = G.needsUpdate = true;
  }
}
