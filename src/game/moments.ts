import * as THREE from 'three';
import { Mesher } from '../geo/mesher';
import { MODELS, SKIN } from '../creatures/models';
import { asset } from '../render/assets';
import { mat, type UMat } from '../render/materials';
import { clamp, damp, lerp, lookQuat, rng, smooth, TAU, v3 } from '../core/math';
import { writeSave } from '../core/save';
import { NODES } from '../world/nav';
import type { Game } from './game';

/** Een dier waar je op kunt liggen. */
export interface Mount { pos: THREE.Vector3; quat: THREE.Quaternion; dir: THREE.Vector3; speed: number; ridden: boolean }

/** Zone 1: een bultrug van dertien meter die rakelings langs je heen trekt. */
export class Whale implements Mount {
  pos = v3(); quat = new THREE.Quaternion(); dir = v3(0, 0, 1); speed = 0; ridden = false; group = new THREE.Group(); on = false; private mt: UMat; private to = v3(); private t = 0; private ph = 0; private roll = 0; private sang = false; private wayT = 0;
  constructor() {
    const a = asset('bultrug'), o = { swim: [0, 0, 0.75, 0] as [number, number, number, number], tex: a.tex };
    this.mt = mat({ ...o, skin: SKIN.bultrug }); const x = new THREE.Mesh(a.geo, this.mt); MODELS.bultrug = () => ({ geo: a.geo, o, size: 14 }); x.frustumCulled = false; x.scale.setScalar(1.25); this.group.add(x); this.group.visible = false;
  }
  back(o = v3()) { return o.set(0, 1.95, 0.4).applyQuaternion(this.quat).add(this.pos); }
  update(dt: number, g: Game) {
    const P = g.p.pos, S = g.save; if (!this.on) {
      // hij komt als je je een beetje thuis voelt op het rif
      if (S.moments.includes('walvis') || S.shrines > 0 || g.found(0) < 2 || S.time < 90 || P.y < -34 || P.z < -110 || g.wake > 0 || g.faint > 0) return;
      let best: THREE.Vector3 | null = null; for (let i = 0; i < 40 && !best; i++) { const a = g.p.yaw + (Math.random() - 0.5) * (1.4 + i * 0.09), y = clamp(P.y + 5, -17, -7), q = v3(P.x + Math.sin(a) * 74, y, P.z + Math.cos(a) * 74), d = v3(P.x, y, P.z).sub(q), l = d.length(); if (g.w.dist(q) > 3 && g.w.trace(q, d.normalize(), l + 14, 0.9) > l + 12) best = q; } if (!best) return;
      this.on = true; this.t = 0; this.sang = false; this.pos.copy(best); const s = v3(P.z - best.z, 0, best.x - P.x).normalize(); this.to.set(P.x, best.y, P.z).addScaledVector(s, 7.5); this.dir.copy(this.to).sub(best).normalize(); lookQuat(this.dir, this.quat); this.speed = 6; this.group.visible = true; g.audio.whaleSong(best, g.p.cam); g.audio.quietT = 0.45; S.moments.push('walvis'); writeSave(S);
    }
    this.t += dt; const d = this.pos.distanceTo(P), T = v3(); this.wayT -= dt;
    if (this.ridden) { if (this.wayT < 0) { this.wayT = 1; const w = g.way(); this.to.copy(w ?? P).setY(clamp((w ?? P).y + 7, -16, -6)); if (this.to.distanceTo(this.pos) < 12) this.to.addScaledVector(this.dir, 30); } T.copy(g.p.look()).setY(0).multiplyScalar(20).add(this.pos).lerp(this.to, 0.55); T.y = this.to.y; }
    else if (this.t < 13) { T.copy(this.to); if (this.t < 9 && d > 26) { const s = v3(P.z - this.pos.z, 0, this.pos.x - P.x).normalize(); this.to.set(P.x, clamp(P.y + 2.5, -18, -6), P.z).addScaledVector(s, 7.0); } else this.to.addScaledVector(this.dir, dt * 12); }
    else if (this.t < 150) { const a = this.t * 0.055; T.set(P.x * 0.5 + Math.cos(a) * 42, -9, clamp(P.z * 0.6, -70, 90) + Math.sin(a) * 42); } else { T.copy(this.pos).addScaledVector(this.dir, 40); T.x += (T.x > 0 ? 1 : -1) * 20; T.y = -10; if (d > 95) { this.on = false; this.group.visible = false; return; } }
    if (d < 13 && !S.species.includes('bultrug')) g.meet('bultrug');
    if (!this.sang && d < 22) { this.sang = true; g.audio.whaleSong(this.pos, g.p.cam); g.p.shake = Math.max(g.p.shake, 0.18); } if (this.t > 14) g.audio.quietT = 1;
    const ox = this.dir.x, oz = this.dir.z, A = T.sub(this.pos).normalize(), h = { d: 0, n: v3() }; g.w.query(v3().copy(this.pos).addScaledVector(this.dir, 7), h); if (h.d < 3.2) A.addScaledVector(h.n, (3.2 - h.d) * 0.7).normalize(); this.dir.lerp(A, damp(0.55, dt)).normalize(); this.dir.y = clamp(this.dir.y, -0.4, 0.4); this.speed += ((this.ridden ? 8.5 : d < 20 && this.t < 16 ? 4.6 : 6) - this.speed) * damp(0.8, dt);
    this.pos.addScaledVector(this.dir, this.speed * dt); g.w.query(this.pos, h); if (h.d < 2.4) this.pos.addScaledVector(h.n, 2.4 - h.d); this.pos.y = Math.min(this.pos.y, -3.4); this.roll += (clamp(((ox * this.dir.z - oz * this.dir.x) / dt) * 0.8, -0.5, 0.5) + (d < 16 && !this.ridden ? 0.22 : 0) - this.roll) * damp(1, dt);
    this.quat.slerp(lookQuat(this.dir, new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), this.roll)), damp(3, dt)); this.ph += dt * (0.7 + this.speed * 0.13); this.mt.uniforms.uPhase.value = this.ph; this.group.position.copy(this.pos); this.group.quaternion.copy(this.quat);
    // het water dat hij verplaatst voel je
    if (d < 11 && !g.p.mount) g.p.push.addScaledVector(this.dir, dt * 6 * (1 - d / 11));
  }
}

/** Zone 2: duizend zilveren vissen die een draaiende zuil vormen. Zwem erin. */
const TC = v3(0, -100, -322), NF = 760;
export class Tornado {
  mesh: THREE.InstancedMesh; private mt: UMat; private a = new Float32Array(NF * 4); k = 0; private burst = 0; private rest = 0; private inT = 0; private m4 = new THREE.Matrix4(); private rung = false;
  constructor() {
    Mesher.lod = 0.5; const g = MODELS.bijlvis().geo, r = rng(77), m = this.mt = mat({ inst: true, swim: [0.09, 7, 0, 0], shiny: true, skin: SKIN.bijlvis }), geo = g; Mesher.lod = 1; const c = new Float32Array(NF * 3), h = new Float32Array(NF * 2);
    for (let i = 0; i < NF; i++) { const s = 0.85 + r() * 0.35; c.set([s, s * 1.02, s * 1.05], i * 3); h.set([r() * 6.28, 0.8 + r() * 0.5], i * 2); this.a.set([r(), r(), r(), r()], i * 4); } geo.setAttribute('aICol', new THREE.InstancedBufferAttribute(c, 3)); geo.setAttribute('aIPh', new THREE.InstancedBufferAttribute(h, 2)); this.mesh = new THREE.InstancedMesh(geo, m, NF); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  update(dt: number, g: Game) {
    const P = g.p.pos, d = Math.hypot(P.x - TC.x, P.z - TC.z), near = P.y < -52 && P.y > -160 && d < 95; this.mesh.visible = near; if (!near) { this.k = 0; this.burst = 0; this.inT = 0; return; } this.rest -= dt;
    const inside = d < 8.5 && Math.abs(P.y - TC.y) < 24; this.k += ((this.rest > 0 ? 0 : 1) - this.k) * damp(0.35, dt); this.inT = inside && this.k > 0.4 ? this.inT + dt : Math.max(0, this.inT - dt); this.burst = Math.max(0, this.burst - dt * 0.42); const t = g.t, tight = smooth(0, 5, this.inT);
    if (inside && this.k > 0.4) { const s = v3(P.z - TC.z, 0, TC.x - P.x).normalize(); g.p.push.addScaledVector(s, dt * 7).add(v3(0, dt * 4.5, 0)); if (!this.rung) { this.rung = true; g.audio.swirl(); } if (Math.random() < dt * 20) g.motes.add(P, new THREE.Color(0xbfe8ff), { v: v3((Math.random() - 0.5) * 3, 3, (Math.random() - 0.5) * 3), life: 2, s: 0.14, spread: 2.4, k: 1.2 }); }
    // midden in de zuil trekt hij strak, en spat dan als vuurwerk uiteen
    if (this.inT > 6.5) { this.inT = 0; this.burst = 1; this.rest = 26; this.rung = false; g.audio.swirlOut(); for (const c of [0xdff4ff, 0x9fe0ff, 0xfff0c8]) g.motes.burst(P, new THREE.Color(c), 26, 9, 2.6, 0.2); if (!g.save.moments.includes('wervel')) { g.save.moments.push('wervel'); writeSave(g.save); } }
    const q = new THREE.Quaternion(), p = v3(), f = v3(), sc = v3(1.8, 1.8, 1.8); for (let i = 0; i < NF; i++) {
      const [u, w, x, y] = [this.a[i * 4], this.a[i * 4 + 1], this.a[i * 4 + 2], this.a[i * 4 + 3]], h = (u - 0.5) * 44, tw = Math.sin(t * 0.5 + u * 9) * 1.4, base = lerp(24 + w * 16, lerp(7.2, 4.4, tight) + w * 3.6 + Math.abs(h) * 0.1 + tw, this.k), R = base + (1 - Math.pow(1 - this.burst, 3)) * (14 + w * 24), sp = lerp(0.12, lerp(0.75, 1.5, tight), this.k) * (0.8 + 0.4 * w), a = x * TAU; this.a[i * 4 + 2] = x + (dt * sp) / TAU;
      p.set(TC.x + Math.cos(a) * R, TC.y + h + Math.sin(t * 0.8 + y * TAU) * 0.8, TC.z + Math.sin(a) * R); f.set(-Math.sin(a), 0.12 * Math.sin(t + y * 9) + (1 - this.k) * 0.1, Math.cos(a)); if (this.burst > 0.4) f.add(v3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(2)); f.normalize();
      const dp = p.distanceTo(P); if (dp < 2.2) p.addScaledVector(v3().copy(p).sub(P).normalize(), 2.2 - dp); this.m4.compose(p, lookQuat(f, q), sc); this.mesh.setMatrixAt(i, this.m4);
    } this.mesh.instanceMatrix.needsUpdate = true; this.mt.uniforms.uPhase.value = t * 8;
  }
}

/** Zone 3 naar 4: in de tunnel gaat achter je het licht uit, en er komt iets aan. */
export class Chase {
  on = false; t = 0; private s = 0; private step = 0; danger = 0; private cd = 0;
  constructor(private g: Game) {}
  stop() { if (!this.on) return; this.on = false; this.danger = 0; const b = this.g.foe.body; b.group.visible = false; b.veil = 1; b.openT = [0, 0, 0]; b.open = [0, 0, 0]; this.g.foe.group.visible = this.g.foe.pet.visible; this.g.audio.quietT = 1; }
  update(dt: number) {
    const g = this.g, P = g.p.pos, pts = g.streams.get('tunnel').pts, N = pts.length - 1, b = g.foe.body, A = g.audio;
    if (!this.on) {
      this.danger = Math.max(0, this.danger - dt); if (g.save.shrines !== 3 || g.save.moments.includes('jacht') || g.foe.on || g.wake > 0 || g.faint > 0 || P.y > -293 || P.distanceTo(NODES.t5b) > 34) return;
      this.on = true; this.t = 0; this.step = 0; let j0 = 0; while (j0 < N - 8 && pts[j0].distanceTo(P) > 6 && pts[j0 + 1].distanceTo(P) < pts[j0].distanceTo(P)) j0++; this.s = Math.max(1, j0 - 12); { const k = Math.floor(this.s); b.reset(pts[k], pts[k + 3].clone().sub(pts[k]).normalize()); } b.echo.on = b.echo.onT = 0; b.veil = 1; b.open = [0, 0, 0]; b.openT = [0, 0, 0]; b.warm = [0, 0, 0]; b.group.visible = true; g.foe.group.visible = true; A.quietT = 0; A.crack(b.pos, g.p.cam);
    }
    g.foe.group.visible = b.group.visible = true; this.t += dt; this.cd -= dt; const t = this.t; let j = 0, bd = 1e9; for (let i = 0; i <= N; i++) { const d = pts[i].distanceToSquared(P); if (d < bd) { bd = d; j = i; } } const once = (n: number, at: number, f: () => void) => { if (this.step === n && t >= at) { this.step++; f(); } };
    // eerst kijkt de duiker om
    if (t < 4) { g.p.control = Math.min(g.p.control, 0.2); g.foe.turnTo(v3().copy(b.pos).add(v3(0, 0.5, 0)), 2.4, dt); }
    once(0, 1.1, () => { b.openT = [1, 0, 0]; A.chatter(b.pos, g.p.cam, 3); }); once(1, 1.9, () => { b.openT = [1, 1, 1]; A.chatter(b.pos, g.p.cam, 6); }); once(2, 2.8, () => { b.jawT = 0.9; A.roar(b.pos, g.p.cam, 0.9); g.p.shake = 0.9; b.twitch = 0.8; g.hint('jacht', '<b>Zwem!</b> Met de stroom mee', 5); });
    if (t > 4 && t < 5.2) g.foe.turnTo(pts[Math.min(N, j + 6)], 4.5, dt);
    const lead = (j - this.s) * 2, want = t < 3.6 ? 1.5 : t < 6.5 ? 4.5 : lead > 20 ? 19 : lead > 12 ? 12.5 : g.p.vel.length() > 5 ? 8.6 : 7; this.s = clamp(this.s + (want / 2) * dt * (this.cd > 0 ? 0.15 : 1), 0, N - 5); const i = Math.floor(this.s), at = pts[i].clone().lerp(pts[Math.min(N, i + 1)], this.s - i), to = pts[Math.min(N, i + 3)]; b.dir.lerp(to.clone().sub(at).normalize(), damp(5, dt)).normalize(); b.pos.lerp(at.add(v3(Math.sin(t * 2.3) * 0.5, Math.sin(t * 3.1) * 0.35, 0)), damp(8, dt)); b.look.copy(P); b.pose = 'crouch'; b.jawT = t > 2.8 ? 0.55 + 0.35 * Math.sin(t * 2.4) : b.jawT; b.veil = clamp(0.95 - t * 0.2, 0.12, 1); b.update(dt, g.w);
    if (t > 4 && Math.random() < dt * 0.9) A.chatter(b.pos, g.p.cam, 4); if (Math.random() < dt * 24) g.motes.add(P.clone().add(v3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 8)), new THREE.Color(0xa8b8ff), { to: b.pos, pull: 1.4, life: 3, s: 0.16, k: 0.8 });
    if (b.mouth().distanceTo(P) < 3 && this.cd <= 0) { this.cd = 3.2; g.hit(0.28, b.pos, 13); A.cue('dover', 'hit', b.pos, g.p.cam); } this.danger += ((t < 1 ? 0.3 : clamp(1.05 - lead / 60, 0.55, 1)) - this.danger) * damp(3, dt);
    // buiten de tunnel houdt het op: daar is hij bang voor de ruimte
    const home = b.pos.distanceTo(P) > 80 && t > 6; if (P.z < NODES.gate4.z - 6 || P.y < -342 || home) { if (!home) { g.save.moments.push('jacht'); writeSave(g.save); A.whisper(b.pos, g.p.cam); } this.stop(); }
  }
}

export class Moments {
  whale = new Whale(); tornado = new Tornado(); chase: Chase; group = new THREE.Group();
  constructor(private g: Game) { this.chase = new Chase(g); this.group.add(this.whale.group, this.tornado.mesh); }
  update(dt: number) { this.whale.update(dt, this.g); this.tornado.update(dt, this.g); this.chase.update(dt); }
  stop() { this.whale.on = false; this.whale.group.visible = false; this.whale.ridden = false; this.chase.stop(); }
}
