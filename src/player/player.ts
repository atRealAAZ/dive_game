import * as THREE from 'three';
import { Diver } from './diver';
import { clamp, damp, lerp, lookQuat, smooth, v3 } from '../core/math';
import type { Terrain, Hit } from '../world/terrain';
import type { Input } from '../core/input';
import type { Bubbles } from '../render/environment';

const CRUISE = 5.6, DASH = 13.5;

/** Duiker + volgcamera. Alles draait om traagheid: optrekken, uitdrijven, meekantelen. */
export class Player {
  pos = v3(); vel = v3(); yaw = Math.PI; pitch = 0;
  diver = new Diver();
  quat = new THREE.Quaternion();
  cam: THREE.PerspectiveCamera;
  lamp = false; lampK = 0; flicker = 1;
  dash = 0; cool = 0; control = 1;
  noise = 0;                      // 0..1 hoeveel onrust de duiker maakt (vissen horen dat)
  push = v3();                    // stroming en stoten van buitenaf
  sky = 1;
  private hit: Hit = { d: 9, n: v3(0, 1, 0) };
  private want = v3(); private fwd = v3(); private right = v3(); private f = v3(0, 0, -1); private pf = v3(0, 0, -1); private roll = 0;
  private dist = 5.2; private camT = v3(); private camLag = v3(); private breath = 0; private yawRate = 0; private pitchRate = 0;
  shake = 0; camDist = 5.4; camUp = 0; t = 0;
  onExhale: () => void = () => {}; onDash: () => void = () => {};
  breathRate = 1;
  constructor(private world: Terrain, private bubbles: Bubbles) {
    this.cam = new THREE.PerspectiveCamera(58, 1.6, 0.12, 900);
  }
  /** Kijkrichting van de camera. */
  look(out = v3()) { const c = Math.cos(this.pitch); return out.set(Math.sin(this.yaw) * c, Math.sin(this.pitch), Math.cos(this.yaw) * c); }
  teleport(p: THREE.Vector3, yaw = this.yaw) {
    this.pos.copy(p); this.vel.set(0, 0, 0); this.push.set(0, 0, 0); this.yaw = yaw; this.pitch = -0.05; this.look(this.f); this.pf.copy(this.f); this.roll = 0;
    lookQuat(this.f, this.quat); this.camLag.copy(p); this.dist = this.camDist; this.diver.ribbon.reset(p);
  }
  update(dt: number, inp: Input | null, strain: number) {
    this.t += dt;
    if (inp) { this.yaw -= inp.lookX; this.pitch = clamp(this.pitch - inp.lookY, -1.45, 1.42); }
    const look = this.look(this.fwd); this.right.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const w = this.want.set(0, 0, 0);
    if (inp) {
      w.addScaledVector(look, inp.moveZ > 0 ? inp.moveZ : inp.moveZ * 0.6).addScaledVector(this.right, inp.moveX * 0.8);
      w.y += inp.moveY * 0.85;
      if (w.lengthSq() > 1) w.normalize();
      w.multiplyScalar(this.control);
    }
    const thrust = Math.min(1, w.length());
    // sprint: één krachtige golfslag, daarna even op adem komen
    this.cool = Math.max(0, this.cool - dt);
    if (inp && inp.sprint && this.cool <= 0 && this.dash <= 0 && this.control > 0.5) {
      this.dash = 0.95; this.cool = 2.3; this.onDash();
      const d = thrust > 0.1 ? w.clone().normalize() : look; this.vel.addScaledVector(d, 5.5);
      for (let i = 0; i < 12; i++) this.bubbles.emit(this.pos.x, this.pos.y, this.pos.z, 0.05, 0.5, this.vel.x * 0.3, 0, this.vel.z * 0.3);
    }
    this.dash = Math.max(0, this.dash - dt);
    const D = this.dash > 0 ? 1 : 0, top = lerp(CRUISE * (1 - strain * 0.25), DASH, D);
    if (D && thrust < 0.1) w.copy(this.vel).normalize();
    // de beenslag duwt in golfjes
    const surge = 1 + 0.16 * Math.sin(this.t * 6.1) * (1 - D);
    const acc = (D ? 30 : 7.2) * surge;
    const sp = this.vel.length();
    if (thrust > 0.02 || D) {
      const tx = w.x * top - this.vel.x, ty = w.y * top - this.vel.y, tz = w.z * top - this.vel.z, l = Math.hypot(tx, ty, tz) || 1, k = Math.min(acc * dt, l * damp(2.3, dt) * 1.25 + 0.02 * dt);
      this.vel.x += (tx / l) * k; this.vel.y += (ty / l) * k; this.vel.z += (tz / l) * k;
    } else this.vel.multiplyScalar(Math.exp(-dt * (0.42 + sp * 0.075)));
    this.push.multiplyScalar(Math.exp(-dt * 1.9));
    // verplaatsing in kleine stapjes, met wegduwen van rots
    const step = v3().copy(this.vel).add(this.push), n = Math.max(1, Math.ceil(step.length() * dt / 0.35)); step.multiplyScalar(dt / n);
    const R = 0.62;
    for (let i = 0; i < n; i++) {
      this.pos.add(step);
      for (let j = 0; j < 2; j++) {
        this.world.query(this.pos, this.hit);
        if (this.hit.d < R) {
          this.pos.addScaledVector(this.hit.n, R - this.hit.d + 0.002);
          const v = this.vel.dot(this.hit.n); if (v < 0) this.vel.addScaledVector(this.hit.n, -v * 1.02);
          const q = this.push.dot(this.hit.n); if (q < 0) this.push.addScaledVector(this.hit.n, -q);
        }
      }
    }
    if (this.pos.y > -0.75) { this.pos.y = -0.75; if (this.vel.y > 0) this.vel.y *= 0.5; }

    // lichaam: draait vloeiend naar de zwemrichting, kantelt mee in bochten
    const speed = this.vel.length(), face = v3();
    if (thrust > 0.05 || D) face.copy(w).normalize().lerp(this.vel.clone().normalize(), 0.45); else if (speed > 0.8) face.copy(this.vel).normalize(); else face.copy(this.f).setY(this.f.y * 0.4);
    if (inp && inp.moveZ < 0 && thrust > 0.05) face.copy(look).multiplyScalar(0.8).addScaledVector(this.f, 0.2);   // achteruit = afremmen, niet omkeren
    face.normalize(); const rate = damp(D ? 7 : 2.7 + thrust * 1.5, dt);
    if (face.dot(this.f) < -0.94) face.addScaledVector(this.right, 0.4).normalize();
    this.pf.copy(this.f); this.f.lerp(face, rate).normalize();
    const ya = Math.atan2(this.f.x, this.f.z), yb = Math.atan2(this.pf.x, this.pf.z); let dy = ya - yb; if (dy > Math.PI) dy -= 2 * Math.PI; if (dy < -Math.PI) dy += 2 * Math.PI;
    const fl = Math.hypot(this.f.x, this.f.z); this.yawRate += ((dy / Math.max(dt, 1e-4)) * smooth(0.1, 0.4, fl) - this.yawRate) * damp(8, dt);
    this.pitchRate += ((this.f.y - this.pf.y) / Math.max(dt, 1e-4) - this.pitchRate) * damp(8, dt);
    this.roll += (clamp(-this.yawRate * 0.42, -0.85, 0.85) - this.roll) * damp(3.2, dt);
    const hover = clamp(1 - speed / 2.4) * (1 - thrust);
    const q = lookQuat(this.f, new THREE.Quaternion()), e = new THREE.Quaternion();
    q.multiply(e.setFromAxisAngle(v3(0, 0, 1), this.roll));
    q.multiply(e.setFromAxisAngle(v3(1, 0, 0), -hover * 0.95 + Math.sin(this.t * 0.8) * 0.04 * hover));
    this.quat.slerp(q, damp(7, dt));
    const r = this.diver.root; r.position.copy(this.pos); r.position.y += Math.sin(this.t * 0.9) * 0.05 * hover; r.quaternion.copy(this.quat);
    // hoofd kijkt met de camera mee
    const l = look.clone().applyQuaternion(this.quat.clone().invert());
    this.diver.headYaw += (clamp(Math.atan2(l.x, Math.max(0.2, l.z)), -0.7, 0.7) * 0.7 - this.diver.headYaw) * damp(4, dt);
    this.diver.headPitch += (clamp(-l.y, -0.6, 0.6) * 0.6 - this.diver.headPitch) * damp(4, dt);
    this.diver.animate(dt, speed, thrust, this.yawRate, this.pitchRate, D, strain);
    this.noise += (clamp((speed - 2.2) / 5) * 0.75 + D * 0.8 - this.noise) * damp(D ? 9 : 2.5, dt);

    // uitademen
    this.breath += dt * this.breathRate * (0.19 + thrust * 0.05 + D * 0.1);
    if (this.breath > 1) { this.breath = 0; this.onExhale(); }
    if (this.breath < 0.24 && Math.random() < dt * 34) { const m = v3(0, -0.08, 0.95).applyQuaternion(this.quat).add(this.pos); this.bubbles.emit(m.x, m.y, m.z, 0.07, 0.07, this.vel.x * 0.5, 0.3, this.vel.z * 0.5); }
    this.lampK += ((this.lamp ? 1 : 0) - this.lampK) * damp(9, dt);
    this.camera(dt, speed, D);
    const a = v3(0, 0.2, 0.0).applyQuaternion(this.quat).add(r.position), b = v3(0, 0.25, -1).applyQuaternion(this.quat);
    this.diver.ribbon.update(dt, a, b, this.t, this.cam.position);
  }
  private camera(dt: number, speed: number, D: number) {
    this.camLag.lerp(this.pos, damp(D ? 6.5 : 9, dt));
    const look = this.look(v3()), t = this.camT.copy(this.camLag); t.y += 0.62 + this.camUp; t.addScaledVector(this.right, -0.0);
    // begin vanuit een punt dat zeker in het water ligt
    const up = this.world.dist(t); if (up < 0.35) t.copy(this.pos);
    const want = this.camDist + clamp(speed / 12) * 0.9 + D * 0.7, back = look.clone().negate();
    let free = this.world.trace(t, back, want, 0.32); free = Math.max(0.7, free);
    this.dist += (free - this.dist) * (free < this.dist ? damp(22, dt) : damp(1.8, dt)); if (this.dist > free + 0.05) this.dist = Math.min(this.dist, free + 0.05);
    const c = this.cam; c.position.copy(t).addScaledVector(back, this.dist);
    if (this.pos.y < -0.4 && c.position.y > -0.35) c.position.y = -0.35;
    this.shake = Math.max(0, this.shake - dt * 1.6); const s = this.shake * this.shake * 0.35;
    c.position.x += Math.sin(this.t * 41) * s; c.position.y += Math.sin(this.t * 37 + 1) * s;
    c.up.set(0, 1, 0); c.lookAt(c.position.clone().add(look));
    c.rotateZ(clamp(this.yawRate * 0.028, -0.07, 0.07) + Math.sin(this.t * 0.5) * 0.004);
    const fov = 58 + clamp(speed / 6) * 3 + D * 9; c.fov += (fov - c.fov) * damp(4, dt); c.updateProjectionMatrix(); c.updateMatrixWorld();
    this.diver.root.visible = this.dist > 1.05;
  }
}
