import * as THREE from 'three';
import { model } from './fauna';
import { MODELS } from './models';
import { Mesher, hex, mixRGB, type Paint } from '../geo/mesher';
import { addMat, mat, G, type UMat } from '../render/materials';
import { clamp, damp, lerp, lookQuat, noise3, smooth, TAU, v3 } from '../core/math';
import type { Terrain, Hit } from '../world/terrain';
import type { Player } from '../player/player';
import { NODES, nearest, route } from '../world/nav';

export type Cue = 'warn' | 'near' | 'aim' | 'charge' | 'miss' | 'hit' | 'lost' | 'call' | 'inhale';
export interface Ctx { w: Terrain; p: Player; t: number; safe: boolean; hurt(k: number, from: THREE.Vector3, force: number): void; cue(who: string, c: Cue, pos: THREE.Vector3): void }
const A = v3(), B = v3(), Q = new THREE.Quaternion(), HIT: Hit = { d: 0, n: v3() };

/** Het afstandsveld van het terrein is afgekapt op ruim 3,3 meter. */
const REACH = 3.2;
abstract class Threat {
  pos = v3(); dir = v3(0, 0, 1); quat = new THREE.Quaternion(); speed = 0; state = 'away'; st = 0; timer: number; group = new THREE.Group(); mats: UMat[] = []; danger = 0; phase = 0; met = 0; seen = false; private roll = 0;
  constructor(first: number) { this.timer = first; this.group.visible = false; }
  go(s: string) { this.state = s; this.st = 0; }
  protected swim(to: THREE.Vector3, sp: number, turn: number, dt: number, w: Terrain, margin = 4, acc = 2) {
    A.copy(to).sub(this.pos); const L = A.length() || 1; A.multiplyScalar(1 / L); B.copy(this.pos).addScaledVector(this.dir, margin); w.query(B, HIT); const m = Math.min(margin, REACH); if (HIT.d < m) A.addScaledVector(HIT.n, (1 - HIT.d / m) * 2.4); A.normalize(); if (A.dot(this.dir) < -0.95) A.x += 0.35;
    const ox = this.dir.x, oz = this.dir.z; this.dir.lerp(A, damp(turn, dt)).normalize(); this.roll += (clamp(((ox * this.dir.z - oz * this.dir.x) / Math.max(dt, 1e-3)) * 0.55, -0.8, 0.8) - this.roll) * damp(3, dt);
    this.speed += (sp - this.speed) * damp(acc, dt); this.pos.addScaledVector(this.dir, this.speed * dt); w.query(this.pos, HIT); if (HIT.d < 1.3) this.pos.addScaledVector(HIT.n, 1.3 - HIT.d); if (this.pos.y > -2) this.pos.y = -2;
    lookQuat(this.dir, Q).multiply(new THREE.Quaternion().setFromAxisAngle(B.set(0, 0, 1), this.roll)); this.quat.slerp(Q, damp(7, dt)); return L;
  }
  protected place() { this.group.position.copy(this.pos); this.group.quaternion.copy(this.quat); for (const m of this.mats) m.uniforms.uPhase.value = this.phase; }
  /** Volledige rust: verdwijnt en komt voorlopig niet terug. */
  rest(sec: number) { this.go('away'); this.timer = sec; this.group.visible = false; this.danger = 0; }
}

/** Zone 1: cirkelt langzaam in, bevriest even, en valt dan in een rechte lijn uit. */
export class Shark extends Threat {
  private ang = 0; private rad = 40; private passes = 0; private aim = v3(); private hitDone = false; private side = 1;
  constructor() { super(42); const m = model('witpunthaai'), mt = mat(m.o); this.mats.push(mt); const x = new THREE.Mesh(m.geo, mt); x.scale.setScalar(1.25); x.frustumCulled = false; this.group.add(x); }
  update(dt: number, c: Ctx, on: boolean) {
    this.st += dt; const P = c.p.pos; let want = 0;
    if (this.state === 'away') {
      if (on && !c.safe) this.timer -= dt; if (this.timer <= 0) {
        for (let i = 0; i < 12; i++) { const a = Math.random() * TAU; B.set(P.x + Math.cos(a) * 46, clamp(P.y + 6 + Math.random() * 8, -140, -40), P.z + Math.sin(a) * 46); if (c.w.dist(B) > REACH && B.z < -178 && c.w.visible(P, B, 0.5)) { this.pos.copy(B); this.ang = a; this.rad = 44; this.side = Math.random() > 0.5 ? 1 : -1; this.passes = 0; this.dir.copy(P).sub(B).cross(v3(0, this.side, 0)).normalize(); lookQuat(this.dir, this.quat); this.speed = 5; this.group.visible = true; this.go('circle'); this.met++; c.cue('shark', 'warn', this.pos); break; } } if (this.state === 'away') this.timer = 3;
      } this.danger += (0 - this.danger) * damp(0.8, dt); return;
    }
    const d = this.pos.distanceTo(P), see = d < 60 && c.w.visible(this.pos, P); if ((!on || c.safe) && this.state !== 'leave') this.go('leave');
    if (this.state === 'circle') {
      want = 0.45; this.rad = Math.max(13, this.rad - dt * 2.6); this.ang += this.side * dt * (6.5 / this.rad); B.set(P.x + Math.cos(this.ang) * this.rad, P.y + 1.5 + Math.sin(c.t * 0.5) * 2, P.z + Math.sin(this.ang) * this.rad); this.swim(B, 7.4, 2.2, dt, c.w);
      if (this.rad < 14 && this.st > 9 && see) { this.go('aim'); c.cue('shark', 'aim', this.pos); } if (this.st > 26) this.go('leave');
    } else if (this.state === 'aim') {
      // leesbaar moment: hij draait zijn kop naar je toe, buigt zijn rug en hangt stil
      want = 0.85; this.swim(P, 1.2, 5, dt, c.w, 3, 5); if (!see && this.st > 0.5) { this.go('circle'); this.rad = 20; c.cue('shark', 'lost', this.pos); } else if (this.st > 1.35) { this.aim.copy(P).addScaledVector(c.p.vel, 0.45); this.hitDone = false; this.go('charge'); c.cue('shark', 'charge', this.pos); }
    } else if (this.state === 'charge') {
      want = 1; if (this.st < 0.55) this.aim.lerp(P, damp(2.2, dt)); if (this.st < 0.1) B.copy(this.aim); B.copy(this.aim).sub(this.pos); if (B.dot(this.dir) < 0 || this.st > 0.6) B.copy(this.dir).multiplyScalar(20).add(this.pos); else B.copy(this.aim); this.swim(B, 21, this.st < 0.55 ? 6 : 0.4, dt, c.w, 2.5, 5);
      A.copy(this.dir).multiplyScalar(2.2).add(this.pos); if (!this.hitDone && (A.distanceTo(P) < 1.9 || this.pos.distanceTo(P) < 1.7)) { this.hitDone = true; c.hurt(0.52, this.pos, 11); c.cue('shark', 'hit', this.pos); }
      if (this.st > 2.1) { if (!this.hitDone) c.cue('shark', 'miss', this.pos); this.passes++; if (this.passes >= 2 || (this.hitDone && this.passes >= 1)) this.go('leave'); else { this.go('circle'); this.rad = 30; this.ang = Math.atan2(this.pos.z - P.z, this.pos.x - P.x); this.st = 3; } }
    } else { want = 0.15; A.copy(this.pos).sub(P).setY(0).normalize(); B.copy(this.pos).addScaledVector(A, 30); B.y -= 6; this.swim(B, 9, 1.4, dt, c.w); if ((d > 75 && this.st > 3) || this.st > 14) this.rest(95 + Math.random() * 50); }
    this.danger += (want - this.danger) * damp(1.6, dt); this.phase += dt * (1.6 + this.speed * 0.62); this.place(); this.mats[0].uniforms.uSwim.value.x = this.state === 'aim' ? 0.75 : 0.45;
  }
}

/** Zone 2: komt af op licht. Doe je de lamp uit, dan zoekt hij waar het licht het laatst was. */
export class Squid extends Threat {
  private last = v3(); private lost = 0; private hitDone = false; private aim = v3(); private path: string[] = []; private spread = 0; body: THREE.Mesh;
  constructor() { super(55); const m = model('reuzeninktvis'), mt = mat(m.o); this.mats.push(mt); this.body = new THREE.Mesh(m.geo, mt); this.body.frustumCulled = false; this.body.scale.setScalar(0.92); this.body.position.z = -1.5; this.group.add(this.body); }
  update(dt: number, c: Ctx, on: boolean) {
    this.st += dt; const P = c.p.pos, lamp = c.p.lampK > 0.5; let want = 0;
    if (this.state === 'away') {
      if (on && !c.safe) this.timer -= dt * (lamp ? 1.2 : 0.4);
      if (this.timer <= 0 && lamp) {
        const l = Object.entries(NODES).filter(([, n]) => { const d = n.distanceTo(P); return d > 30 && d < 78 && n.y < -185 && n.y > -272; }).sort((a, b) => a[1].distanceTo(P) - b[1].distanceTo(P)), k = l.find(([, n]) => !c.w.visible(n, P)) ?? l[l.length - 1];
        if (k) { this.pos.copy(k[1]); this.last.copy(P); this.dir.copy(P).sub(this.pos).normalize(); lookQuat(this.dir, this.quat); this.speed = 2; this.lost = 0; this.group.visible = true; this.go('stalk'); this.met++; c.cue('squid', 'warn', this.pos); } else this.timer = 4;
      } this.danger += (0 - this.danger) * damp(0.8, dt); return;
    }
    const d = this.pos.distanceTo(P), see = d < 48 && c.w.visible(this.pos, P, 0.4), sees = see && (lamp || d < 4.5); if (sees) { this.last.copy(P); this.lost = 0; } else this.lost += dt; if ((!on || c.safe) && this.state !== 'leave') this.go('leave');
    const toward = (to: THREE.Vector3) => { if (c.w.visible(this.pos, to, 1.0)) { this.path = []; return to; } if (!this.path.length || this.st % 2 < dt) this.path = route(nearest(this.pos, (n) => c.w.visible(this.pos, n, 0.6)), nearest(to, (n) => c.w.visible(to, n, 0.4))); const n = NODES[this.path[0]]; if (n && this.pos.distanceTo(n) < 6) this.path.shift(); return this.path.length ? NODES[this.path[0]] : to; };
    if (this.state === 'stalk') {
      want = clamp(0.75 - d / 70, 0.3, 0.7); this.swim(toward(this.last), lerp(5.2, 3.0, smooth(30, 12, d)), 1.7, dt, c.w, 3.4);
      if (sees && d < 13.5) { this.go('aim'); c.cue('squid', 'aim', this.pos); } else if (this.lost > 2.6 && this.pos.distanceTo(this.last) < 6) { this.go('search'); c.cue('squid', 'lost', this.pos); } else if (this.st > 40) this.go('leave');
    } else if (this.state === 'aim') {
      want = 0.9; this.swim(P, 0.6, 3.6, dt, c.w, 2, 5); if (!lamp && this.st > 0.35 && d > 4.5) { this.last.copy(P); this.go('search'); c.cue('squid', 'lost', this.pos); } else if (this.st > 1.5) { this.aim.copy(P).addScaledVector(c.p.vel, 0.35); this.hitDone = false; this.go('lunge'); c.cue('squid', 'charge', this.pos); }
    } else if (this.state === 'lunge') {
      want = 1; this.swim(this.st < 0.7 ? this.aim : A.copy(this.dir).multiplyScalar(9).add(this.pos).clone(), this.st < 0.8 ? 19 : 3, 4, dt, c.w, 1.8, 6); A.copy(this.dir).multiplyScalar(4.2).add(this.pos); if (!this.hitDone && this.st < 1.0 && (A.distanceTo(P) < 2.6 || this.pos.distanceTo(P) < 2.4)) { this.hitDone = true; c.hurt(0.55, this.pos, 7); c.cue('squid', 'hit', this.pos); c.p.lamp = false; }
      if (this.st > 1.9) { if (this.hitDone) this.go('leave'); else { c.cue('squid', 'miss', this.pos); this.go('stalk'); if (this.met > 0 && Math.random() < 0.45) this.go('leave'); } }
    } else if (this.state === 'search') {
      want = 0.5; B.set(this.last.x + Math.cos(c.t * 0.6) * 5, this.last.y + Math.sin(c.t * 0.45) * 2, this.last.z + Math.sin(c.t * 0.6) * 5); this.swim(B.clone(), 2.6, 1.6, dt, c.w, 3); if (sees && this.st > 1) this.go(d < 13 ? 'aim' : 'stalk'); else if (this.st > 7.5) this.go('leave'); if ((this.state as string) === 'aim') c.cue('squid', 'aim', this.pos);
    } else { want = 0.1; const f = Object.entries(NODES).filter(([, n]) => n.y < -185 && n.y > -275).sort((a, b) => b[1].distanceTo(P) - a[1].distanceTo(P))[0][1]; this.swim(toward(f), 8, 1.8, dt, c.w, 3.4); if ((d > 42 && !see) || this.st > 16) this.rest(85 + Math.random() * 45); }
    const sp = this.state === 'aim' ? 0.75 : this.state === 'lunge' ? (this.st < 0.5 ? 0.85 : 0.1) : 0.06; this.spread += (sp - this.spread) * damp(this.state === 'lunge' ? 9 : 3, dt); this.mats[0].uniforms.uSpread.value = this.spread; this.mats[0].uniforms.uGlowMul.value = 1 + (this.state === 'aim' ? 2.2 + Math.sin(c.t * 22) : this.state === 'search' ? 0.8 : 0.2);
    this.danger += (want - this.danger) * damp(1.6, dt); this.phase += dt * (1.1 + this.speed * 0.35); this.place();
  }
}

const NB = 30, SEG = 2.5;
/** Zone 3: de Slaper. Blind en uitgedoofd; hij slokt het licht om zich heen op en jaagt op wat nog schijnt. */
export class Colossus extends Threat {
  private bones: THREE.Bone[] = []; private hist: THREE.Vector3[] = []; private wp = 0; mesh: THREE.SkinnedMesh; private throat: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; light = 0; lightT = 0; private jaw = 0; private aim = v3(); private hitDone = false; private inh = 0; peace = false; script: THREE.Vector3 | null = null; scriptSpeed = 6; private up = v3(0, 1, 0);
  static PATH = [[-10, -346, -905], [62, -350, -925], [118, -356, -985], [132, -360, -1060], [66, -352, -1122], [-30, -350, -1132], [-104, -356, -1092], [-134, -356, -1010], [-92, -350, -935]].map((p) => v3(...(p as [number, number, number])));
  constructor() {
    super(0); const m = new Mesher(), D = hex(0x3a3f78), L = hex(0x8088c8), GL = hex(0xcdf4ff), n = NB, len = NB * SEG;
    const w = [2.2, 4.4, 5.3, 5.5, 5.2, 4.8, 4.3, 3.7, 3.1, 2.5, 1.9, 1.35, 0.9, 0.5, 0.15], prof = w.map((q, i) => [2 - (i / (w.length - 1)) * len, q, q * (i < 3 ? 0.62 : 0.92), q * (i < 3 ? 0.4 : 0.85), 0]);
    const skin = (_u: number, v: number): [number, number, number] => { const x = clamp((v * len - 2) / SEG, 0, n - 1.001), i = Math.floor(x); return [i, i + 1, x - i]; }; const zv = (z: number) => clamp((2 - z) / len);
    const paint: Paint = (u, v, p) => { const h = Math.cos(u * TAU), a = noise3(p.x * 0.35, p.y * 0.35, p.z * 0.22), st = Math.pow(0.5 + 0.5 * Math.sin(v * 95 + a * 3), 10) * smooth(0.45, -0.2, Math.abs(h)) , sp = smooth(0.34, 0.8, noise3(p.x * 0.75, p.y * 0.75, p.z * 0.55)), ln = Math.pow(0.5 + 0.5 * Math.cos(u * TAU * 4), 60) * smooth(0.04, 0.1, v); const g = clamp(st * 0.5 + sp * 0.75 + ln * 0.8); return [mixRGB(mixRGB(L, D, smooth(-0.7, 0.4, h + a * 0.4)), GL, g * 0.6), 0.03 + g * 0.8]; };
    m.body(prof, { paint, bone: skin }, 64, 200, 0.92);
    const jb = n;
    // onderkaak: een schep met een gloeiende rand en een donkerrode binnenkant
    const JW = (v: number) => 4.75 * Math.pow(Math.max(0, 1 - Math.pow(v, 3.2)), 0.55) * lerp(0.72, 1, smooth(0, 0.45, v)), JD = (v: number) => 1.75 * Math.sin(Math.PI * clamp(0.16 + v * 0.8)) + 0.12, JP = (u: number, v: number, k: number, o: THREE.Vector3) => { const a = (u - 0.5) * Math.PI; return o.set(Math.sin(a) * JW(v) * k, -1.35 - Math.cos(a) * JD(v) * k - 0.22 * Math.sin(v * 3), lerp(-11, 4.6, v)); };
    m.grid(30, 34, (u, v, o) => JP(1 - u, v, 1, o), { paint: (u, v, p) => { const r = Math.pow(0.5 + 0.5 * Math.cos((u - 0.5) * 44), 10) * smooth(0.05, 0.2, v), a = noise3(p.x * 0.5, p.y * 0.5, p.z * 0.4); return [mixRGB(mixRGB(L, D, 0.45 + a * 0.5), GL, r * 0.5), 0.02 + r * 0.45]; }, bone: jb });
    m.grid(30, 34, (u, v, o) => JP(u, v, 0.9, o), { paint: (_u, v) => [mixRGB(hex(0x5a1838), hex(0x200a1c), v), 0.05], bone: jb });
    for (const sd of [0, 1]) m.tube(Array.from({ length: 22 }, (_, q) => JP(sd, q / 21, 0.96, v3())), () => 0.2, { paint: GL, glow: 0.55, bone: jb }, 7, 44);
    m.body([[2.9, 0.4, 0.2, 0.3, -0.6], [1.0, 2.6, 0.3, 0.9, -0.8], [-3, 3.4, 0.4, 1.2, -0.9], [-8, 2.2, 0.3, 0.9, -0.6]], { paint: hex(0x1a1020), bone: 0 }, 20, 12); for (let i = 0; i < 26; i++) { const a = lerp(-1.35, 1.35, i / 25), x = Math.sin(a) * 3.4, z = -0.6 + Math.cos(a) * 3.0; m.tube([v3(x, -0.9, z), v3(x * 0.98, -2.6 - 0.5 * Math.cos(a * 9), z + 0.1)], (v) => 0.13 * (1 - v), { paint: 0xdfe8f0, glow: 0.08, bone: 0 }, 5, 2); }
    // melkwitte ogen: hij ziet alleen licht
    for (const s of [-1, 1]) { m.ball(s * 3.55, 0.9, -3.4, [0.5, 0.75, 0.75], { paint: 0xdfeaf4, glow: 0.5, bone: 0 }, 18, 12); m.tube(Array.from({ length: 13 }, (_, i) => v3(s * (3.7 + 0.12), 0.9 + Math.sin(i / 12 * TAU) * 0.95, -3.4 + Math.cos(i / 12 * TAU) * 0.95)), () => 0.1, { paint: D, bone: 0 }, 5, 24); }
    const wing = (z0: number, z1: number, x: number, l: number, sw: number) => { for (const s of [-1, 1]) m.fin([s * x, -0.6, z0], [s * x * 0.94, -0.6, z1], [s * (x + l), -2.4, z0 - sw], [s * (x + l * 0.72), -2.6, z1 - sw * 0.85], { paint: (u, v) => { const r = Math.pow(0.5 + 0.5 * Math.cos(u * TAU * 5), 12); return [mixRGB(D, GL, r * v * 0.8), 0.03 + r * 0.8 * v]; }, bone: () => skin(0, zv((z0 + z1) / 2)) }, 12, 16, 2); }; wing(-9, -17, 5.0, 14, 9); wing(-32, -37, 3.6, 8, 6);
    for (const s of [1, -1]) m.grid(120, 4, (u, v, o) => { const z = -8 - u * (len - 10), q = clamp((z + len) / len), h = 5.0 * Math.pow(q, 0.8) * 0.9; o.set(0, s > 0 ? h * 0.9 + v * (2.4 + 0.8 * Math.sin(u * 60)) * Math.sin(Math.PI * clamp(u * 0.95 + 0.04)) : -h * 0.8 - v * 1.6 * Math.sin(Math.PI * clamp(u * 0.95 + 0.04)), z - v * 1.6); }, { paint: (_u, v) => [mixRGB(D, GL, v * v * 0.8), 0.02 + v * v * 0.7], bone: (u) => skin(0, zv(-8 - u * (len - 10))) });
    for (const s of [-1, 1]) for (const [y, l] of [[-0.6, 16], [0.4, 11]]) m.tube([v3(s * 2.2, y - 0.4, 1.6), v3(s * 5, y - 1.4, -2), v3(s * 6.4, y - 2.6, -l)], (v) => 0.16 * (1 - v * 0.8), { paint: GL, glow: 0.5, bone: (_u, v) => skin(0, zv(lerp(0, -l, v))) }, 5, 24);
    this.throat = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), addMat(`varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`, `varying vec3 vN; varying vec3 vV; uniform float uK; void main(){ float f = max(dot(normalize(vN),vV),0.0); gl_FragColor = vec4(mix(vec3(1.0,0.35,0.55),vec3(1.0,0.85,0.75),f)*uK*pow(f,2.2), 1.0); }`, { uK: { value: 0 } }, THREE.FrontSide)); this.throat.position.set(0, -1.7, -3.2); this.throat.scale.set(3.4, 1.9, 3.0); this.throat.frustumCulled = false;
    const root = new THREE.Bone(); for (let i = 0; i <= n; i++) { const b = new THREE.Bone(); b.position.set(0, i === n ? -1.0 : 0, i === n ? -9 : -i * SEG); this.bones.push(b); root.add(b); } this.bones[0].add(this.throat); this.group.add(root); this.group.updateMatrixWorld(true);
    const mt = mat({ double: true, shiny: true, glow: 0.06, skin: [2, 2] }), geo = m.build(); this.mats.push(mt); this.mesh = new THREE.SkinnedMesh(geo, mt); MODELS.slaper = () => ({ geo, o: { double: true, shiny: true }, size: 75 }); this.mesh.frustumCulled = false; this.group.add(this.mesh); this.mesh.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4());
    this.reset();
  }
  /** De stevige delen van het lijf, van kop tot staart. */
  hull(f: (i: number, p: THREE.Vector3, q: THREE.Quaternion, h: number[]) => void) { const W = [4.2, 5.2, 5.1, 4.6, 3.9, 3.1, 2.4, 1.7, 1.1, 0.6]; for (let k = 0; k < W.length; k++) { const b = this.bones[k * 3 + (k ? 0 : 1)]; f(k, b.position, b.quaternion, [W[k] * 0.92, W[k] * (k ? 0.72 : 0.5), 5.4]); } }
  reset(p = Colossus.PATH[4], d = v3(-1, 0, 0)) { this.pos.copy(p); this.dir.copy(d); this.wp = 5; this.hist = []; for (let i = 0; i < NB * SEG * 2 + 8; i++) this.hist.push(p.clone().addScaledVector(d, -i * 0.5)); this.go('patrol'); this.danger = 0; }
  update(dt: number, c: Ctx, on: boolean) {
    this.st += dt; const P = c.p.pos, d = this.pos.distanceTo(P), lamp = c.p.lampK > 0.5; let want = 0, jaw = 0.04 + 0.03 * Math.sin(c.t * 0.5), inh = 0; const vis = on || this.script !== null; this.group.visible = vis; if (!vis) { G.uDark.value.w = 1; this.danger = 0; return; }
    if (this.script) { if (this.pos.distanceTo(this.script) > 3) this.swim(this.script, this.scriptSpeed, 0.9, dt, c.w, 7, 1); else this.speed *= 1 - dt; }
    else if (this.state === 'patrol') {
      const k = Colossus.PATH; if (this.pos.distanceTo(k[this.wp]) < 14) this.wp = (this.wp + 1) % k.length; this.swim(k[this.wp], 6.5, 0.55, dt, c.w, 9, 0.8); want = clamp(0.4 - d / 200) * smooth(80, 40, d); this.timer -= dt; if (Math.floor(c.t / 23) !== Math.floor((c.t - dt) / 23)) c.cue('colossus', 'call', this.pos);
      const hears = (lamp && d < 62) || (c.p.noise > 0.75 && d < 42) || d < 15; if (!this.peace && this.timer <= 0 && !c.safe && hears && c.w.visible(this.pos, P, 0.5)) { this.go('notice'); this.met++; c.cue('colossus', 'near', this.pos); }
    } else if (this.state === 'notice') {
      want = 0.65; this.swim(P, 4.0, 1.25, dt, c.w, 8, 1.4); if (c.safe || (!lamp && this.st > 2.5 && c.p.noise < 0.6 && d > 13)) { this.back(38); c.cue('colossus', 'lost', this.pos); } else { A.copy(P).sub(this.pos).normalize(); if (this.st > 2.6 && d < 52 && A.dot(this.dir) > 0.8) { this.go('aim'); c.cue('colossus', 'aim', this.pos); } else if (this.st > 12) this.back(38); }
    } else if (this.state === 'aim') {
      // de kaken gaan open en al het licht trekt naar hem toe: tijd om dekking te zoeken
      want = 0.9; jaw = smooth(0, 1.8, this.st); inh = jaw * 0.5; this.swim(P, 1.4, 1.5, dt, c.w, 6, 2); if (!c.w.visible(this.pos, P, 0.4) && this.st > 1.2) { this.back(45); c.cue('colossus', 'lost', this.pos); } else if (this.st > 2.5) { this.aim.copy(P).addScaledVector(c.p.vel, 0.5); this.hitDone = false; this.go('charge'); c.cue('colossus', 'charge', this.pos); }
    } else if (this.state === 'charge') {
      want = 1; jaw = 1; inh = 1; if (this.st < 1.0) this.aim.lerp(P, damp(0.7, dt)); B.copy(this.st < 1.2 ? this.aim : A.copy(this.dir).multiplyScalar(30).add(this.pos)); this.swim(B.clone(), 17.5, this.st < 1.3 ? 2.4 : 0.3, dt, c.w, 6, 1.9); A.copy(P).sub(this.pos); const l = A.length(); A.normalize(); const ahead = A.dot(this.dir);
      if (l < 30 && ahead > 0.72 && c.w.visible(this.pos, P, 0.4)) c.p.push.addScaledVector(A, -dt * 15 * (1 - l / 34)); B.copy(this.dir).multiplyScalar(2.5).add(this.pos); if (!this.hitDone && B.distanceTo(P) < 5.4) { this.hitDone = true; c.hurt(0.72, this.pos, 16); c.cue('colossus', 'hit', this.pos); } if (this.st > 3.6) { if (!this.hitDone) c.cue('colossus', 'miss', this.pos); this.back(75); }
    }
    if (this.peace) want = 0; this.jaw += (jaw - this.jaw) * damp(3, dt); this.inh += (inh - this.inh) * damp(3, dt); this.danger += (want - this.danger) * damp(1.2, dt); this.light += (this.lightT - this.light) * damp(0.35, dt);
    // het lijf volgt het spoor van de kop
    while (this.hist[0].distanceTo(this.pos) > 0.5) this.hist.unshift(this.hist[0].clone().addScaledVector(A.copy(this.pos).sub(this.hist[0]).normalize(), 0.5)); this.hist.length = Math.min(this.hist.length, NB * SEG * 2 + 10); this.phase += dt * (0.5 + this.speed * 0.13); const f0 = this.pos.distanceTo(this.hist[0]) / 0.5;
    const at = (s: number, o: THREE.Vector3) => { const x = Math.max(0, s / 0.5 - f0), i = Math.min(this.hist.length - 2, Math.floor(x)); return s / 0.5 < f0 ? o.copy(this.pos).lerp(this.hist[0], s / 0.5 / Math.max(f0, 1e-3)) : o.copy(this.hist[i]).lerp(this.hist[i + 1], Math.min(1, x - i)); };
    const p0 = v3(), p1 = v3(), f = v3(), sd = v3(), prevDir = v3().copy(this.dir); this.up.set(0, 1, 0);
    for (let i = 0; i < NB; i++) { at(i * SEG, p0); at(Math.max(0, i * SEG - 1.2), p1); f.copy(p1).sub(p0); if (f.lengthSq() < 0.01 || i === 0) f.copy(this.dir); f.normalize().lerp(prevDir, 0.35).normalize(); prevDir.copy(f); sd.crossVectors(this.up, f).normalize(); const amp = 1.7 * Math.pow(i / NB, 1.3); this.bones[i].position.copy(p0).addScaledVector(sd, Math.sin(this.phase * 1.5 - i * 0.34) * amp); lookQuat(f, this.bones[i].quaternion); }
    const h = this.bones[0], j = this.bones[NB]; j.quaternion.copy(h.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), this.jaw * 0.62)); j.position.copy(h.position).add(A.set(0, -1.0, -9).applyQuaternion(h.quaternion)); h.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), -this.jaw * 0.2)); this.group.updateMatrixWorld(true);
    this.throat.visible = this.jaw > 0.12; this.throat.material.uniforms.uK.value = smooth(0.12, 1, this.jaw) * (1.1 + 0.25 * Math.sin(c.t * 9)); this.mats[0].uniforms.uGlowMul.value = 0.05 + this.light * (0.3 + 0.05 * Math.sin(c.t * 0.9)) + this.danger * 0.10 * (0.5 + 0.5 * Math.sin(c.t * 3)); const hunt = this.state === 'patrol' ? 0 : 1; G.uDark.value.set(this.pos.x, this.pos.y, this.pos.z, Math.max(1, lerp(lerp(30, 46, hunt), 1, this.light)));
  }
  private back(rest: number) { this.go('patrol'); this.timer = rest; let b = 1e9; Colossus.PATH.forEach((p, i) => { A.copy(p).sub(this.pos).normalize(); const s = p.distanceTo(this.pos) - A.dot(this.dir) * 50; if (s < b) { b = s; this.wp = i; } }); }
}
