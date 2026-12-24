import * as THREE from 'three';
import { G } from '../render/materials';
import { clamp, damp, lerp, smooth, v3 } from '../core/math';
import type { Game } from './game';

/**
 * Het slot. De duiker geeft al het verzamelde licht terug; de Slaper ontwaakt en
 * draagt de duiker door alle zones omhoog, naar het bootje in de ochtendzon.
 */
export class Ending {
  t = 0; on = false; private cut = -1; private cp = v3(); private cl = v3(); private sent = 0; private snap = true; private lights: { p: THREE.Vector3; c: THREE.Color }[] = []; private shown = false; private mus = 0;
  constructor(private g: Game) {}
  start() { this.on = true; this.t = 0; this.cut = -1; this.sent = 0; this.shown = false; this.snap = true; this.mus = 0; const g = this.g; g.colossus.peace = true; g.shark.rest(999); g.squid.rest(999); g.audio.quietT = 0.25; g.p.lamp = false; g.ui.clearHints(); g.ui.el.depth.style.opacity = '0'; this.cp.copy(g.p.cam.position); this.cl.copy(g.p.cam.position).add(g.p.look()); this.lights = g.st.relics.map((r) => ({ p: r.pos.clone(), c: r.color.clone() })); }
  private shot(n: number, f: () => void) { if (this.cut !== n) { this.cut = n; this.snap = true; f(); } }
  private cam(p: THREE.Vector3, l: THREE.Vector3, k: number, dt: number, clip = true) { const c = this.g.p.cam; if (this.snap) { this.cp.copy(p); this.cl.copy(l); this.snap = false; } if (clip) this.g.clip(l, p); this.cp.lerp(p, damp(k, dt)); this.cl.lerp(l, damp(k, dt)); c.position.copy(this.cp); c.up.set(0, 1, 0); c.lookAt(this.cl); c.fov = 50; c.updateProjectionMatrix(); c.updateMatrixWorld(); }
  /** De duiker ligt op de kop van de Slaper. */
  private ride(dt: number) { const g = this.g, c = g.colossus, top = v3(0, 3.55, -7.5).applyQuaternion(c.quat).add(c.pos); g.p.pos.copy(top); g.p.vel.copy(c.dir).multiplyScalar(3.0); void dt; }
  /** Vóór player.update: plaats en houding. Geeft true terug zolang de scène loopt. */
  pre(dt: number) {
    const g = this.g, H = g.st.heart.pos, c = g.colossus; this.t += dt; const t = this.t; g.p.control = 0;
    const fade = (a: number, b: number) => smooth(a, a + 1.6, t) * (1 - smooth(b - 1.4, b, t));
    if (t < 27) {
      const d = v3(H.x, H.y + 0.4, H.z + 11.5).sub(g.p.pos); g.p.vel.lerp(d.multiplyScalar(0.55).clampLength(0, 2.6), damp(1.4, dt)); if (t < 0.1) { c.reset(v3(-70, -372, -1052), v3(0.85, -0.1, -0.5).normalize()); c.scriptSpeed = 8; }
      c.script = t < 7 ? v3(-26, H.y + 24, H.z - 20) : v3(-7, H.y + 13, H.z - 15); if (t > 9) c.scriptSpeed = 1.8; if (t > 8) { c.dir.lerp(v3(H.x, H.y + 5, H.z + 6).sub(c.pos).normalize(), damp(0.55, dt)).normalize(); }
      const l = g.motes.companions, n = l.length; if (t > 8.5) { const want = Math.floor(clamp((t - 8.5) / 8) * (n + 0.01)); while (this.sent < want) { l[this.sent].to = H; g.audio.bell(220 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19][this.sent % 9] / 12), g.audio.ctx?.currentTime ?? 0, 0.06); this.sent++; } }
      for (const q of l) if (q.to && q.p.distanceTo(H) < 0.8 && !q.gone) { q.gone = true; g.motes.burst(H, q.c, 6, 3, 1.4, 0.3); }
      if (t > 8.5) g.st.heart.k += (0.35 * clamp((t - 8.5) / 8) + (t > 18 ? 0.75 : 0) - g.st.heart.k) * damp(t > 18 ? 1.6 : 0.8, dt);
      if (t > 18) { if (G.uWave.value.w < 0) { G.uWave.value.set(H.x, H.y, H.z, 0); g.audio.quietT = 1; g.audio.awaken(3); g.p.shake = 0.7; for (const k of [0xfff0c8, 0xbfe8ff, 0xffb0e0]) g.motes.burst(H, new THREE.Color(k), 60, 14, 4, 0.4); } G.uWave.value.w += dt * (14 + (t - 18) * 9); c.lightT = 1; }
    } else {
      if (t > this.mus) { this.mus = t + 20; g.audio.finale(Math.floor(t / 20)); }
      const seg = (n: number, a: THREE.Vector3, b: THREE.Vector3, sp: number) => this.shot(n, () => { c.reset(a, b.clone().sub(a).normalize()); c.quat.setFromUnitVectors(v3(0, 0, 1), c.dir); c.script = b; c.scriptSpeed = c.speed = sp; c.light = c.lightT = 1; this.ride(0); g.p.teleport(g.p.pos.clone(), Math.atan2(c.dir.x, c.dir.z)); });
      G.uWave.value.w = Math.min(900, G.uWave.value.w + dt * 60);
      if (t < 39) { seg(1, v3(30, -404, -1112), v3(-6, -340, -930), 9); g.post.u.uFade.value = fade(27.1, 39); }
      else if (t < 50) { seg(2, v3(-20, -128, -384), v3(16, -66, -240), 10); g.post.u.uFade.value = fade(39.1, 50); }
      else if (t < 60) { seg(3, v3(30, -34, -34), v3(-6, -16, 90), 10); g.post.u.uFade.value = fade(50.1, 60); }
      else { this.shot(4, () => { c.reset(v3(-46, -11, 70), v3(0.4, 0, 1).normalize()); c.script = v3(60, -20, 340); c.scriptSpeed = 7; g.env.dawn.value = 1; g.p.teleport(v3(-2.5, -3, 133), 2.8); G.uWave.value.w = -1; g.audio.quietT = 0.9; this.sent = 0; }); g.post.u.uFade.value = smooth(60.2, 63.5, t); const b = g.st.boat.position; const want = v3(b.x - 0.5, -0.8, b.z + 2.0).sub(g.p.pos); g.p.vel.lerp(want.clampLength(0, 1.1), damp(1.2, dt)); }
      if (t < 60) this.ride(dt);
    }
    if (t < 27) g.post.u.uFade.value = 1 - smooth(25.6, 27, t); g.post.u.uBars.value = smooth(0.5, 3, t);
  }
  /** Ná player.update: de camera is hier van ons. */
  post(dt: number) {
    const g = this.g, H = g.st.heart.pos, c = g.colossus, P = g.p.pos, t = this.t;
    if (t < 27) { if (this.cut < 0) { this.cut = 0; this.snap = false; } const k = smooth(17.5, 21, t), a = v3(H.x + 7 + Math.sin(t * 0.08) * 2, H.y + 1.5 + t * 0.05, H.z + 25), b = v3(H.x + 15, H.y + 6, H.z + 40); this.cam(a.lerp(b, k), v3(H.x - 1.5, H.y + lerp(3.5, 7.5, smooth(2, 10, t)), H.z - 3), 0.7, dt, false); }
    else if (t < 39) { const q = t - 27, s = v3(c.dir.z, 0, -c.dir.x).normalize(); this.cam(P.clone().addScaledVector(s, 21 - q * 0.3).addScaledVector(c.dir, 16 - q * 1.5).add(v3(0, 6.5, 0)), P.clone().addScaledVector(c.dir, -4).add(v3(0, -1.5, 0)), 3, dt); }
    else if (t < 50) { const s = v3(c.dir.z, 0, -c.dir.x).normalize(); this.cam(P.clone().addScaledVector(s, 30).addScaledVector(c.dir, 22 - (t - 39) * 1.3).add(v3(0, -5, 0)), P.clone().addScaledVector(c.dir, -12), 3, dt); }
    else if (t < 60) { const s = v3(c.dir.z, 0, -c.dir.x).normalize(); this.cam(P.clone().addScaledVector(s, 17).addScaledVector(c.dir, 20 - (t - 50) * 0.9).add(v3(0, -3.0, 0)), P.clone().addScaledVector(c.dir, -7).add(v3(0, 1, 0)), 3, dt); }
    else {
      const q = t - 60, b = g.st.boat.position; this.cam(v3(b.x - 5.5 - q * 0.05, 1.15 + smooth(4, 16, q) * 1.2, b.z + 11 + smooth(4, 18, q) * 4), v3(b.x + 0.2, 0.9 + smooth(6, 18, q) * 3.0, b.z), 1.2, dt, false);
      // de duiker houdt zich vast aan het bootje en kijkt naar de zon
      const r = g.p.diver.root, k = smooth(1.5, 5, q), qd = new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), v3(0, 1, 0)); r.position.y = lerp(r.position.y, b.y - 0.2, k); r.quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), Math.PI - 0.3).multiply(qd), k);
      // de lichten van iedereen die hier ooit dook, stijgen op
      if (q > 4.5 && q < 60) { const all = [...this.lights.map((l) => l.c), ...g.motes.companions.map((x) => x.c)], rate = q < 24 ? 9 : 4; if (all.length && Math.random() < dt * rate) { const big = Math.random() < 0.3 && this.lights.length > 0, col = big ? this.lights[Math.floor(Math.random() * this.lights.length)].c : all[Math.floor(Math.random() * all.length)]; const a = Math.random() * 6.28, r = 5 + Math.random() * 38; g.motes.add(v3(b.x + 2 + Math.cos(a) * r * 1.3, -2.5, b.z - 24 + Math.sin(a) * r), col, { v: v3(Math.random() - 0.5, 2.3 + Math.random() * 1.4, Math.random() - 0.5), life: 13, s: big ? 0.55 : 0.32, k: big ? 7 : 3.5, float: true }); } }
      if (q > 14 && !this.shown) { this.shown = true; g.finish(); }
    }
  }
  /** Terug naar het spel, met een vredige, verlichte afgrond. */
  stop() { this.on = false; this.shown = false; const g = this.g; g.env.dawn.value = 0; g.post.u.uBars.value = 0; g.post.u.uFade.value = 0; for (const c of g.motes.companions) { c.to = null; c.gone = false; } g.colossus.script = null; g.colossus.reset(); g.colossus.light = g.colossus.lightT = 1; g.st.heart.k = 1.1; G.uWave.value.set(g.st.heart.pos.x, g.st.heart.pos.y, g.st.heart.pos.z, 900); g.p.control = 1; }
}
