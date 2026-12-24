import * as THREE from 'three';
import { MODELS, SKIN, type Model } from './models';
import { Mesher } from '../geo/mesher';
import { SPECIES, type Species } from './species';
import { mat, type UMat } from '../render/materials';
import { clamp, damp, lerp, lookQuat, rng, smooth, TAU, v3 } from '../core/math';
import type { Terrain, Hit } from '../world/terrain';
import type { Flora } from '../world/flora';

export interface Senses { pos: THREE.Vector3; vel: THREE.Vector3; noise: number; cam: THREE.Vector3; lamp: number; scare: THREE.Vector3 | null; scareR: number; still: number; look: THREE.Vector3; bubble(p: THREE.Vector3): void }
const cache = new Map<string, Model>();
const lowGeo = new Map<string, THREE.BufferGeometry>();
/** Grovere versie van een schoolvis, voor op afstand. */
const lowModel = (id: string) => { let g = lowGeo.get(id); if (!g) { Mesher.lod = 0.5; g = MODELS[id]().geo; Mesher.lod = 1; lowGeo.set(id, g); } return g; };
export const model = (id: string) => { let m = cache.get(id); if (!m) cache.set(id, (m = MODELS[id]())); return m; };

const T1 = v3(), T2 = v3(), T3 = v3(), Q1 = new THREE.Quaternion(), M1 = new THREE.Matrix4(), S1 = v3(), HIT: Hit = { d: 0, n: v3() };

/** Eén dier (of de leider van een school). */
export class Animal {
  pos = v3(); dir = v3(0, 0, 1); quat = new THREE.Quaternion(); home = v3(); goal = v3(); speed = 0; alarm = 0; phase = 0; hi = 0; out = 1;
  group = new THREE.Group(); mats: UMat[] = []; seed: number; timer = 0; near = 999; roll = 0; base = v3(); follow = 0; r: number;
  // school
  act = ''; actT = 0; actN: number; den: THREE.Vector3 | null = null; ridden = false; led = 0; prey: Animal | null = null; vel = 0; private pv = v3();
  inst?: THREE.InstancedMesh; far?: THREE.InstancedMesh; mem?: { p: THREE.Vector3; v: THREE.Vector3; o: THREE.Vector3; q: THREE.Quaternion; s: number }[]; geoPhase?: THREE.InstancedBufferAttribute;
  constructor(public s: Species, h: THREE.Vector3, r: number, public w: Terrain, private rnd: () => number, n = 1) {
    this.home.copy(h); this.r = r; this.seed = rnd() * 100; this.pos.copy(h); const m = model(s.id);
    if (s.beh === 'school') {
      const g = new THREE.BufferGeometry(); for (const k in m.geo.attributes) g.setAttribute(k, m.geo.attributes[k]); g.setIndex(m.geo.index);
      const c = new Float32Array(n * 3).fill(1), ph = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const b = 0.85 + rnd() * 0.25; c.fill(b, i * 3, i * 3 + 3); ph[i * 2] = rnd() * TAU; ph[i * 2 + 1] = 0.85 + rnd() * 0.4; }
      g.setAttribute('aICol', new THREE.InstancedBufferAttribute(c, 3)); g.setAttribute('aIPh', new THREE.InstancedBufferAttribute(ph, 2));
      const mt = mat({ ...m.o, inst: true, skin: SKIN[s.id] }); this.mats.push(mt); this.inst = new THREE.InstancedMesh(g, mt, n); this.inst.frustumCulled = false; this.group.add(this.inst);
      const lg = new THREE.BufferGeometry(), lm = lowModel(s.id); for (const k in lm.attributes) lg.setAttribute(k, lm.attributes[k]); lg.setIndex(lm.index); lg.setAttribute('aICol', g.attributes.aICol); lg.setAttribute('aIPh', g.attributes.aIPh); this.far = new THREE.InstancedMesh(lg, mt, n); this.far.instanceMatrix = this.inst.instanceMatrix; this.far.frustumCulled = false; this.group.add(this.far);
      const sp = Math.cbrt(n) * 0.62; this.mem = Array.from({ length: n }, () => { const o = v3((rnd() - 0.5) * 2, (rnd() - 0.5) * 1.1, (rnd() - 0.5) * 2.8).multiplyScalar(sp); return { p: h.clone().add(o), v: v3(0, 0, 1), o, q: new THREE.Quaternion(), s: s.scale * (0.8 + rnd() * 0.4) }; });
    } else {
      for (const [g, o] of [[m.geo, m.o], [m.jelly, m.jo]] as const) if (g && o) { const mt = mat(o.jelly ? o : { ...o, skin: SKIN[s.id] }); this.mats.push(mt); const x = new THREE.Mesh(g, mt); x.frustumCulled = false; if (o.jelly) x.renderOrder = 3; this.group.add(x); }
      this.group.scale.setScalar(s.scale * (0.92 + rnd() * 0.16));
    }
    this.actN = 8 + rnd() * 22; if (s.id === 'doktersvis' || s.id === 'wimpelvis') { const x = h.x + (rnd() - 0.5) * 8, z = h.z + (rnd() - 0.5) * 8; this.den = v3(x, w.ground(x, h.y + 6, z) + 0.9, z); }
    this.pick(); this.dir.set(rnd() - 0.5, 0, rnd() - 0.5).normalize(); lookQuat(this.dir, this.quat);
  }
  /** Punt waar de speler naar moet kijken. */
  focus(p: THREE.Vector3, out: THREE.Vector3) {
    if (!this.mem) return out.copy(this.pos);
    let b = 1e9; for (const m of this.mem) { const d = m.p.distanceToSquared(p); if (d < b) { b = d; out.copy(m.p); } } return out;
  }
  pick() {
    for (let i = 0; i < 14; i++) {
      const a = this.rnd() * TAU, d = Math.sqrt(this.rnd()) * this.r; this.goal.set(this.home.x + Math.cos(a) * d, this.home.y + (this.rnd() - 0.5) * Math.min(this.r * 0.55, 18), this.home.z + Math.sin(a) * d);
      if (this.goal.y < -3 && this.w.dist(this.goal) > 2.6) return;
    }
    this.goal.copy(this.home);
  }
  steer(to: THREE.Vector3, sp: number, turn: number, dt: number, margin = 2.4) {
    const d = T1.copy(to).sub(this.pos); const L = d.length() || 1; d.multiplyScalar(1 / L);
    const ahead = T2.copy(this.pos).addScaledVector(this.dir, 1.2 + margin * 0.8); this.w.query(ahead, HIT);
    const m = Math.min(margin, 3.2); if (HIT.d < m) d.addScaledVector(HIT.n, ((m - HIT.d) / m) * 2.2); // het afstandsveld reikt ruim 3,3 m
    d.y = clamp(d.y, -0.75, 0.75); d.normalize();
    if (d.dot(this.dir) < -0.95) d.x += 0.3;
    const ox = this.dir.x, oz = this.dir.z; this.dir.lerp(d, damp(turn, dt)).normalize();
    const tr = (ox * this.dir.z - oz * this.dir.x) / Math.max(dt, 1e-3); this.roll += (clamp(tr * 0.5, -0.7, 0.7) - this.roll) * damp(2.5, dt);
    this.speed += (sp - this.speed) * damp(2.2, dt); this.pos.addScaledVector(this.dir, this.speed * dt);
    this.w.query(this.pos, HIT); if (HIT.d < 0.7) this.pos.addScaledVector(HIT.n, 0.7 - HIT.d); if (this.pos.y > -1.6) this.pos.y = -1.6;
    lookQuat(this.dir, Q1).multiply(new THREE.Quaternion().setFromAxisAngle(T3.set(0, 0, 1), this.roll)); this.quat.slerp(Q1, damp(5, dt));
    return L;
  }
  update(dt: number, t: number, e: Senses, calm: boolean) {
    const s = this.s, b = s.beh, P = this.pos; const d = this.near = P.distanceTo(e.pos);
    if (d > 175) { this.group.visible = false; return; } this.group.visible = d < 150;
    // onrust: schuwe soorten horen haastige duikers van verder
    const hear = 4 + s.shy * 9; if (s.shy > 0 && d < hear && !calm) this.alarm = Math.min(1, this.alarm + dt * smooth(1 - s.shy * 0.75, 1.15, e.noise + (1 - d / hear) * 0.25) * 3.2);
    const sc = e.scare ? P.distanceTo(e.scare) : 999; if (e.scare && sc < e.scareR && s.shy > 0) this.alarm = Math.min(1, this.alarm + dt * 3);
    this.alarm = Math.max(0, this.alarm - dt * (e.still > 2 && !e.scare ? 0.55 : 0.2)); const A = this.alarm, flee = A > 0.45, threat = e.scare && sc < d ? e.scare : e.pos; let ps = 1;
    if (this.special(dt, t, e, flee)) ps = this.act === 'sleep' ? 0.12 : this.act === 'hunt' ? 2.4 : 1.1;
    else if (b === 'school' || b === 'glide') {
      if (flee && s.shy > 0.1) { T3.copy(P).sub(threat).setY((P.y - threat.y) * 0.4).normalize().multiplyScalar(14).add(P); T3.lerp(this.home, 0.12); if (this.den && threat.distanceTo(this.den) > 3.5) T3.copy(this.den); this.steer(T3, s.speed * (P.distanceTo(T3) < 2 ? 0.3 : 1.6 + A * 1.6), 3.2, dt, this.den ? 1.2 : 2.4); }
      else { if (P.distanceTo(this.goal) < 5 || (this.timer -= dt) < 0) { this.pick(); this.timer = 24; } this.steer(this.goal, s.speed * (0.85 + 0.2 * Math.sin(t * 0.4 + this.seed)), s.id === 'manta' || s.id === 'staatskwal' ? 0.45 : b === 'glide' ? 0.7 : 1.3, dt, s.id === 'manta' || s.id === 'lantaarndrager' || s.id === 'staatskwal' ? 6 : 3); }
      ps = 0.5 + this.speed / Math.max(s.speed, 0.1) * 0.7;
    } else if (b === 'anemone') {
      const k = 1 - A; this.out += ((flee ? 0 : 1) - this.out) * damp(flee ? 6 : 0.9, dt); const a = t * (0.35 + (this.seed % 1) * 0.3) + this.seed, q = this.r * (0.35 + 0.35 * Math.sin(t * 0.6 + this.seed * 3)) * this.out;
      T3.set(this.home.x + Math.cos(a) * q, this.home.y + 0.25 + this.out * (0.75 + 0.4 * Math.sin(t * 0.8 + this.seed)), this.home.z + Math.sin(a * 1.1) * q); T1.copy(T3).sub(P); const l = T1.length(); if (l > 0.02) { P.addScaledVector(T1, damp(flee ? 7 : 1.8, dt)); if (l > 0.05) { this.dir.lerp(T1.normalize().setY(T1.y * 0.3), damp(4, dt)).normalize(); lookQuat(this.dir, Q1); this.quat.slerp(Q1, damp(6, dt)); } } ps = 1.4 + k * 0.3;
    } else if (b === 'burrow') {
      this.out += ((flee ? 0 : smooth(14, 8, d) * (e.lamp > 0.5 ? 1 : 0.62)) - this.out) * damp(flee ? 7 : 0.7, dt); T1.copy(this.goal).sub(this.home).normalize(); P.copy(this.home).addScaledVector(T1, lerp(-2.6, 0.9, this.out)); T3.copy(e.pos).sub(P).normalize(); T1.lerp(T3, 0.35 * this.out).normalize(); lookQuat(T1, Q1); this.quat.slerp(Q1, damp(2, dt)); ps = 0.55;
    } else if (b === 'still') {
      P.copy(this.base); P.x += Math.sin(t * 0.55 + this.seed) * 0.22; P.y += Math.sin(t * 0.8 + this.seed * 2) * 0.12; P.z += Math.cos(t * 0.45 + this.seed) * 0.2; T1.copy(e.pos).sub(P).setY(0).normalize(); T3.set(T1.z, 0, -T1.x).lerp(T1, 0.35).normalize(); lookQuat(T3, Q1); this.quat.slerp(Q1, damp(0.7, dt)); ps = 5;
    } else if (b === 'crawl') {
      if (P.distanceTo(this.goal) < 1.2 || (this.timer -= dt) < 0) { this.pick(); this.goal.y = P.y; this.timer = 9 + this.rnd() * 8; } T1.copy(this.goal).sub(P).setY(0).normalize(); this.dir.lerp(T1, damp(0.9, dt)).normalize(); const go = Math.sin(t * 0.7 + this.seed) > -0.2 ? 1 : 0; P.addScaledVector(this.dir, s.speed * go * dt);
      const y = this.w.ground(P.x, P.y + 1.4, P.z) + 0.12; P.y += (y - P.y) * damp(6, dt); this.w.query(P, HIT); lookQuat(T3.copy(this.dir).addScaledVector(HIT.n, -this.dir.dot(HIT.n)).normalize(), Q1, HIT.n.y > 0.4 ? HIT.n : v3(0, 1, 0)); this.quat.slerp(Q1, damp(4, dt)); ps = go * 5;
    } else if (b === 'vertical') {
      if (P.distanceTo(this.goal) < 2.5 || (this.timer -= dt) < 0) { this.pick(); this.timer = 26; } T1.copy(this.goal).sub(P); P.addScaledVector(T1.normalize(), dt * (flee ? 4 : s.speed)); this.w.query(P, HIT); if (HIT.d < 3.2) P.addScaledVector(HIT.n, (3.2 - HIT.d) * dt * 3); T3.set(Math.sin(t * 0.13 + this.seed) * 0.35, flee ? 0.5 : 1, Math.cos(t * 0.11) * 0.35).normalize(); lookQuat(T3, Q1, T1.set(Math.sin(t * 0.07), 0, Math.cos(t * 0.07))); this.quat.slerp(Q1, damp(0.8, dt)); ps = flee ? 1.6 : 0.55;
    } else {
      // drift, curious, lurk
      const cur = b === 'curious' && !flee; this.follow += ((cur && d < 26 ? 1 : 0) - this.follow) * damp(0.5, dt);
      if (cur && this.follow > 0.3) { const a = t * 0.28 + this.seed, R = s.id === 'echovis' ? 3.6 : 4.4; T3.set(e.pos.x + Math.cos(a) * R, e.pos.y + 0.5 + Math.sin(a * 1.7) * 0.9, e.pos.z + Math.sin(a) * R); if (T3.distanceTo(this.home) > this.r * 3.2) T3.copy(this.home); const l = this.steer(T3, Math.min(s.speed * 1.5, T3.distanceTo(P) * 0.9), 2.2, dt, 1.8); if (l < 2.4) { T1.copy(e.pos).sub(P).normalize(); if (s.id === 'echovis' && e.vel.lengthSq() > 1) T1.copy(e.vel).normalize(); lookQuat(T1, Q1); this.quat.slerp(Q1, damp(2.4, dt)); } ps = 0.7 + this.speed / s.speed * 0.6; }
      else if (flee && s.shy > 0) { T3.copy(P).sub(threat).normalize().multiplyScalar(9).add(P); T3.lerp(this.home, 0.25); this.steer(T3, Math.max(s.speed, 1) * (1.4 + A * 2), 3, dt); if (s.id === 'nautilus') this.quat.slerp(lookQuat(T1.copy(threat).sub(P).normalize(), Q1), 0.2); ps = 1.7; }
      else {
        if (P.distanceTo(this.goal) < 2.2 || (this.timer -= dt) < 0) { this.pick(); this.timer = 18 + this.rnd() * 14; } T1.copy(this.goal).sub(P).normalize(); const pulse = b === 'drift' ? 0.6 + 0.6 * Math.max(0, Math.sin(t * 1.3 + this.seed)) : 0.4 + 0.3 * Math.sin(t * 0.3 + this.seed); this.dir.lerp(T1, damp(0.5, dt)).normalize(); this.w.query(T2.copy(P).addScaledVector(this.dir, 2), HIT); if (HIT.d < 2.2) this.dir.addScaledVector(HIT.n, dt * 2.5).normalize(); P.addScaledVector(this.dir, s.speed * pulse * dt); this.w.query(P, HIT); if (HIT.d < 1.1) P.addScaledVector(HIT.n, (1.1 - HIT.d) * Math.min(1, dt * 4));
        if (s.id === 'kroonwever') { this.quat.slerp(Q1.setFromEuler(new THREE.Euler(Math.sin(t * 0.2 + this.seed) * 0.16, t * 0.12 + this.seed, Math.cos(t * 0.17) * 0.16)), damp(1, dt)); }
        else { T3.copy(this.dir).setY(this.dir.y * (s.id === 'dumbo' ? 0.15 : 0.6)); if (s.id === 'nautilus') T3.negate(); if (b === 'lurk' && d < 18) { T3.copy(e.pos).sub(P); T3.y *= 0.5; } lookQuat(T3.normalize(), Q1); this.quat.slerp(Q1, damp(b === 'lurk' ? 0.9 : 0.7, dt)); } ps = b === 'lurk' ? 0.8 : 1;
      }
    }
    const rate: Record<string, number> = { manta: 1.5, zeeschildpad: 1.9, maanvis: 1.9, lantaarndrager: 1.3, glasslang: 2.0, staatskwal: 0.7, riemvis: 1.7, pelikaanaal: 2.4, kroonwever: 1.2, kamkwal: 1.8, vampierinktvis: 1.7, dumbo: 2.3, murene: 2.2 };
    this.phase += dt * (rate[s.id] ?? 6) * ps;
    if (this.mem) this.school(dt, t, e, flee, threat); else { this.group.position.copy(P); this.group.quaternion.copy(this.quat); }
    for (const m of this.mats) { m.uniforms.uPhase.value = this.phase; }
  }
  /**
   * Eigen gewoontes: grazen, ademhalen, slapen, salto's, zonnen en jagen. En: wie stil hangt, wordt zelf bekeken.
   * Geeft true terug als dit de beweging van dit moment bepaalt.
   */
  private special(dt: number, t: number, e: Senses, flee: boolean) {
    const s = this.s, P = this.pos, id = s.id, d = this.near; this.vel = this.pv.distanceTo(P) / Math.max(dt, 1e-3); this.pv.copy(P);
    if (this.ridden) {
      // de ruiter stuurt zachtjes mee met zijn blik
      T3.copy(e.look).multiplyScalar(18).add(P); const far = T3.distanceTo(this.home) - this.r * 1.5; if (far > 0) T3.lerp(this.home, clamp(far / 20)); T3.y = clamp(T3.y, -400, -5); this.act = ''; this.steer(T3, s.speed * 2.3, 0.75, dt, 6); return true;
    }
    if (flee) { this.act = ''; return false; }
    // nieuwsgierig: hang stil, dan komen ze kijken
    if ((s.beh === 'school' || s.beh === 'glide' || s.beh === 'lurk') && e.still > 1.6 && d < 30 && d > 1 && this.w.visible(P, e.pos, 0.2)) {
      this.act = ''; const R = Math.max(2.6, s.obs * (s.trick === 'still' ? 0.42 : 0.55)), a = t * 0.22 + this.seed; T3.set(e.pos.x + Math.cos(a) * R, e.pos.y + 0.6 * Math.sin(a * 1.7), e.pos.z + Math.sin(a) * R);
      if (T3.distanceTo(this.home) < this.r + 26) { this.steer(T3, Math.min(Math.max(s.speed, 1.2) * 1.1, 0.4 + T3.distanceTo(P) * 0.8), 1.5, dt, 1.8); if (s.beh === 'lurk') { T1.copy(e.pos).sub(P).normalize(); this.quat.slerp(lookQuat(T1, Q1), damp(2, dt)); } return true; }
    }
    // samen op weg: gestaag door, met een oogje op wie er meezwemt
    if (this.led > 0) { this.led -= dt; if (P.distanceTo(this.goal) < 6) this.pick(); const wait = d > s.obs * 0.9 ? 0.45 : 1; this.steer(this.goal, Math.max(s.speed, 1.7) * 1.15 * wait, 0.9, dt, 4); return true; }
    this.actT -= dt; if (!this.act) {
      if ((this.actN -= dt) > 0 || d > 60) return false; this.actN = 18 + this.rnd() * 26; const u = this.rnd();
      if (id === 'doktersvis') { this.act = 'graze'; this.actT = 16; const x = P.x + (u - 0.5) * 10, z = P.z + (this.rnd() - 0.5) * 10; this.goal.set(x, this.w.ground(x, P.y + 2, z) + 1.1, z); }
      else if (id === 'zeeschildpad') { if (u < 0.65) { this.act = 'air'; this.actT = 24; this.goal.set(P.x + (this.rnd() - 0.5) * 12, -1.7, P.z + (this.rnd() - 0.5) * 12); } else { this.act = 'sleep'; this.actT = 26; this.goal.set(P.x, this.w.ground(P.x, P.y, P.z) + 0.75, P.z); } }
      else if (id === 'manta') { if (this.w.dist(T1.copy(P).setY(P.y + 6)) > 3 && this.w.dist(T1.copy(P).setY(P.y - 2)) > 3 && P.y < -10) { this.act = 'loop'; this.actT = (TAU * 2) / 1.25; this.base.copy(this.dir).setY(0).normalize(); } }
      else if (id === 'maanvis') { this.act = 'bask'; this.actT = 15; }
      else if (id === 'murene' && this.out > 0.8) { this.act = 'snap'; this.actT = 0.7; }
      else if (this.prey && this.prey.pos.distanceTo(P) < 32) { this.act = 'hunt'; this.actT = 6; }
      if (!this.act) return false;
    }
    const end = () => { this.act = ''; this.pick(); };
    if (this.act === 'graze') { if (this.actT < 0) end(); else { this.steer(this.goal, s.speed * clamp(P.distanceTo(this.goal) / 5, 0.12, 0.8), 1.4, dt, 1.0); return true; } }
    else if (this.act === 'air') {
      if (this.actT < 0) end(); else { const up = P.y > -3.2; if (up && this.actT > 5) this.actT = 5; this.steer(up ? T3.copy(this.dir).setY(0).multiplyScalar(6).add(P).setY(-1.7) : this.goal, up ? 0.5 : 2.2, 1.1, dt, 3); if (up && this.rnd() < dt * 9) e.bubble(P); return true; }
    } else if (this.act === 'sleep') { if (this.actT < 0 || d < 3) end(); else { const l = P.distanceTo(this.goal); if (l > 1.4) this.steer(this.goal, Math.min(1.6, l * 0.7), 1, dt, 0.7); else { P.lerp(this.goal, damp(1.2, dt)); T1.copy(this.dir).setY(0).normalize(); this.quat.slerp(lookQuat(T1, Q1), damp(1.5, dt)); } return true; } }
    else if (this.act === 'loop') {
      if (this.actT < 0) end(); else { const a = (TAU * 2) - this.actT * 1.25; T1.copy(this.base).multiplyScalar(Math.cos(a)).setY(Math.sin(a)); this.dir.copy(T1).normalize(); this.speed = 3.4; P.addScaledVector(this.dir, this.speed * dt); this.w.query(P, HIT); if (HIT.d < 2) P.addScaledVector(HIT.n, 2 - HIT.d);
        // de rug wijst steeds naar het midden van de salto
        T2.copy(this.base).multiplyScalar(-Math.sin(a)).setY(Math.cos(a)); this.quat.slerp(lookQuat(this.dir, Q1, T2), damp(9, dt)); return true; }
    } else if (this.act === 'bask') { if (this.actT < 0) end(); else { this.speed *= 1 - dt * 0.5; P.addScaledVector(this.dir, 0.3 * dt); lookQuat(T1.copy(this.dir).setY(0).normalize(), Q1).multiply(new THREE.Quaternion().setFromAxisAngle(T3.set(0, 0, 1), 1.35)); this.quat.slerp(Q1, damp(0.8, dt)); return true; } }
    else if (this.act === 'hunt') { const q = this.prey; if (!q || this.actT < 0 || q.pos.distanceTo(P) < 2) { if (q) q.alarm = 1; end(); } else { if (q.pos.distanceTo(P) < 12) q.alarm = Math.max(q.alarm, 0.8); this.steer(q.pos, s.speed * (q.pos.distanceTo(P) < 9 ? 3.4 : 1.8), 2.4, dt, 2.4); return true; } }
    else if (this.act === 'snap') { if (this.actT < 0) this.act = ''; else this.out = 1 + 1.1 * Math.sin(Math.PI * clamp(this.actT / 0.7)); }
    return false;
  }
  private school(dt: number, t: number, e: Senses, flee: boolean, threat: THREE.Vector3) {
    const I = this.inst!, A = this.alarm; I.visible = this.near < 26; this.far!.visible = !I.visible; const k = damp(flee ? 3.5 : 1.9, dt);
    this.mem!.forEach((m, i) => {
      const w = this.den && flee ? 0.62 : 1 + 0.35 * Math.sin(t * 0.5 + i) + A * 1.5, gz = this.act === 'graze' ? 1 : 0; T1.copy(m.o); T1.applyQuaternion(this.quat).multiplyScalar(w); T1.x += Math.sin(t * 0.7 + i * 1.7) * 0.5; T1.y += Math.sin(t * 0.9 + i * 2.3) * 0.4; T1.z += Math.cos(t * 0.6 + i * 1.3) * 0.5;
      T1.add(this.pos).sub(m.p); T1.multiplyScalar(1.15); const l = T1.length(), mx = this.s.speed * (flee ? 3.4 : 1.7) + 0.4; if (l > mx) T1.multiplyScalar(mx / l);
      T2.copy(m.p).sub(e.pos); let pd = T2.length(); if (pd < 3.2) T1.addScaledVector(T2, ((3.2 - pd) / 3.2) * 4.5 / Math.max(pd, 0.2)); if (threat !== e.pos) { T2.copy(m.p).sub(threat); pd = T2.length(); if (pd < 14) T1.addScaledVector(T2, ((14 - pd) / 14) * 9 / pd); }
      m.v.lerp(T1, k); m.p.addScaledVector(m.v, dt); if ((i + Math.floor(t * 60)) % 6 === 0) { this.w.query(m.p, HIT); if (HIT.d < 0.6) { m.p.addScaledVector(HIT.n, 0.6 - HIT.d); m.v.addScaledVector(HIT.n, 0.8); } } if (m.p.y > -0.8) m.p.y = -0.8;
      T3.copy(m.v).addScaledVector(this.dir, 0.35); T3.y *= 0.6; if (gz && Math.sin(t * 0.9 + i * 2.1) > -0.35) { T3.y = -0.9 * Math.max(0.4, T3.length()); m.p.y += Math.sin(t * 7 + i) * dt * 0.25; } if (T3.lengthSq() > 0.001) { lookQuat(T3.normalize(), Q1); m.q.slerp(Q1, damp(5, dt)); }
      I.setMatrixAt(i, M1.compose(m.p, m.q, S1.setScalar(m.s)));
    }); I.instanceMatrix.needsUpdate = true;
  }
}

export class Fauna {
  group = new THREE.Group(); all: Animal[] = [];
  constructor(w: Terrain, flora: Flora) {
    const r = rng(99);
    for (const s of SPECIES) for (const h of s.homes) {
      const c = v3(...h.p), cnt = s.beh === 'school' ? 1 : h.n;
      if (s.beh === 'anemone') { let b = 1e9, q = c; for (const a of flora.anemones) { const d = a.distanceTo(c) + (a.y > -9 ? 8 : 0); if (d < b) { b = d; q = a; } } c.copy(q); }
      for (let i = 0; i < cnt; i++) {
        const a = new Animal(s, c, h.r, w, r, h.n);
        if (s.beh === 'glide' || s.beh === 'drift' || s.beh === 'lurk' || s.beh === 'curious') { a.pick(); a.pos.copy(a.goal); a.pick(); }
        if (s.beh === 'still') { const x = c.x + (r() - 0.5) * 4, z = c.z + (r() - 0.5) * 4; a.base.set(x, w.ground(x, c.y + 14, z) + 3 + r() * 2.2, z); a.pos.copy(a.base); }
        if (s.beh === 'crawl') { a.pick(); a.pos.set(a.goal.x, w.ground(a.goal.x, c.y, a.goal.z), a.goal.z); a.home.y = a.pos.y; }
        if (s.beh === 'burrow') { a.home.y = w.ground(c.x, c.y + 4, c.z) + 0.7; a.goal.set(80, a.home.y + 1.0, 50.5); }
        this.all.push(a); this.group.add(a.group);
      }
    }
    this.pair();
  }
  private pair() { const P: Record<string, string> = { glasslang: 'echovis', pelikaanaal: 'vampierinktvis', lantaarndrager: 'glasslang' }; for (const a of this.all) { const id = P[a.s.id]; if (id) a.prey = this.all.filter((b) => b.s.id === id).sort((p, q) => p.home.distanceTo(a.home) - q.home.distanceTo(a.home))[0] ?? null; } }
  update(dt: number, t: number, e: Senses) { for (const a of this.all) a.update(dt, t, e, false); }
}
