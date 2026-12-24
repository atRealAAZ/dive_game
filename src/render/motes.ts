import * as THREE from 'three';
import { addMat } from './materials';
import { damp, v3 } from '../core/math';

interface Mote { p: THREE.Vector3; v: THREE.Vector3; c: THREE.Color; s: number; life: number; max: number; to: THREE.Vector3 | null; pull: number; drag: number; done?: () => void }
export interface Companion { id: string; c: THREE.Color; p: THREE.Vector3; seed: number; k: number; to: THREE.Vector3 | null; gone: boolean }

/** Lichtdeeltjes: ontdekkingen, stromingen, het spoor dat de weg wijst, en de lichtjes die je meedraagt. */
export class Motes {
  points: THREE.Points; private n = 900; private l: Mote[] = []; companions: Companion[] = []; private pos; private col; private siz; mat; companionK = 1;
  constructor() {
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(this.n * 3), 3); this.col = new THREE.BufferAttribute(new Float32Array(this.n * 3), 3); this.siz = new THREE.BufferAttribute(new Float32Array(this.n), 1);
    g.setAttribute('position', this.pos); g.setAttribute('aC', this.col); g.setAttribute('aS', this.siz);
    this.mat = addMat(`attribute vec3 aC; attribute float aS; uniform float uPx; varying vec3 vCc; varying float vD; void main(){ vCc = aC; vec4 mv = viewMatrix*vec4(position,1.0); vD = -mv.z; gl_PointSize = clamp(uPx*aS/max(vD,0.4), 1.5, 90.0); gl_Position = projectionMatrix*mv; }`,
      `varying vec3 vCc; varying float vD; void main(){ float r = length(gl_PointCoord-0.5)*2.0; float e = pow(max(0.0,1.0-r),2.2) + 1.6*smoothstep(0.26,0.06,r); gl_FragColor = vec4(vCc*e*smoothstep(0.3,1.6,vD)*(1.0-fogAmt(vD)*0.8), 1.0); }`, { uPx: { value: 800 } });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 8;
  }
  add(p: THREE.Vector3, c: THREE.Color, o: { v?: THREE.Vector3; s?: number; life?: number; to?: THREE.Vector3 | null; pull?: number; spread?: number; k?: number; float?: boolean; done?: () => void } = {}) {
    if (this.l.length > this.n - 60) this.l.shift(); const q = o.spread ?? 0, r = () => (Math.random() - 0.5) * 2 * q; const life = o.life ?? 2;
    this.l.push({ p: p.clone().add(v3(r(), r(), r())), v: o.v?.clone() ?? v3(r(), r(), r()), c: c.clone().multiplyScalar(o.k ?? 1), s: o.s ?? 0.16, life, max: life, to: o.to ?? null, pull: o.pull ?? 2, drag: o.float ? 0.04 : 0.9, done: o.done });
  }
  burst(p: THREE.Vector3, c: THREE.Color, n: number, sp: number, life = 2.4, s = 0.18) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.acos(Math.random() * 2 - 1); this.add(p, c, { v: v3(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)).multiplyScalar(sp * (0.4 + Math.random() * 0.6)), life: life * (0.5 + Math.random() * 0.7), s: s * (0.5 + Math.random()) }); } }
  companion(id: string, c: number, from: THREE.Vector3) { if (this.companions.some((q) => q.id === id)) return; this.companions.push({ id, c: new THREE.Color(c), p: from.clone(), seed: this.companions.length * 2.399 + 0.5, k: 0, to: null, gone: false }); }
  update(dt: number, t: number, player: THREE.Vector3, vel: THREE.Vector3, px: number) {
    this.mat.uniforms.uPx.value = px; let i = 0; const d = v3();
    for (let q = this.l.length - 1; q >= 0; q--) {
      const m = this.l[q]; m.life -= dt; if (m.to) { d.copy(m.to).sub(m.p); const L = d.length(); if (L < 0.5) { m.done?.(); this.l.splice(q, 1); continue; } d.multiplyScalar(1 / L); m.v.lerp(d.multiplyScalar(Math.min(L * 3, 5 + m.pull * 3)), damp(m.pull, dt)); m.life = Math.max(m.life, 0.3); } else m.v.multiplyScalar(Math.exp(-dt * m.drag));
      m.p.addScaledVector(m.v, dt); if (m.life <= 0) this.l.splice(q, 1);
    }
    for (const m of this.l) { if (i >= this.n - 40) break; const a = Math.min(1, m.life / (m.max * 0.4)) * Math.min(1, (m.max - m.life) * 5 + 0.2); this.pos.setXYZ(i, m.p.x, m.p.y, m.p.z); this.col.setXYZ(i, m.c.r * a, m.c.g * a, m.c.b * a); this.siz.setX(i, m.s); i++; }
    const N = this.companions.length;
    for (const c of this.companions) {
      if (c.gone) continue; c.k += (1 - c.k) * damp(0.6, dt);
      if (c.to) d.copy(c.to); else { const a = t * (0.35 + (c.seed % 1) * 0.25) + c.seed * 2.4, R = 1.0 + ((c.seed * 7.3) % 1) * 0.9 + N * 0.012; d.set(Math.cos(a) * R, Math.sin(t * 0.7 + c.seed * 3) * 0.55 + 0.15, Math.sin(a) * R).add(player).addScaledVector(vel, -0.16 - ((c.seed * 3.1) % 1) * 0.14); }
      c.p.lerp(d, damp(c.to ? 1.5 : 3.4, dt)); const tw = (0.42 + 0.22 * Math.sin(t * 2.2 + c.seed * 5)) * this.companionK * c.k; this.pos.setXYZ(i, c.p.x, c.p.y, c.p.z); this.col.setXYZ(i, c.c.r * tw, c.c.g * tw, c.c.b * tw); this.siz.setX(i, c.to ? 0.42 : 0.12); i++;
    }
    this.points.geometry.setDrawRange(0, i); this.pos.needsUpdate = this.col.needsUpdate = this.siz.needsUpdate = true;
  }
}
