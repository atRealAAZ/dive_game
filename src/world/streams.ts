import * as THREE from 'three';
import { addMat } from '../render/materials';
import { clamp, rng, smooth, v3 } from '../core/math';
import { NODES } from './nav';
import type { Terrain } from './terrain';

/** Routes door het water waar een stroming loopt. Wie erin zwemt, wordt meegenomen. */
const ROUTES: { id: string; via: string[]; speed: number; color: number; from: number }[] = [   // from: pas als zoveel heiligdommen wakker zijn
  { id: 'wier', via: ['kelp', 'w4', 's1'], speed: 8, color: 0xd8fff4, from: 0 },
  { id: 'boog', via: ['east', 'w2', 'arch', 'w3', 's1'], speed: 8, color: 0xd8fff4, from: 0 },
  { id: 'kloof', via: ['mid2', 'floorN', 'w6', 's2'], speed: 9, color: 0xa8dcff, from: 1 },
  { id: 'grot', via: ['whale', 'whaleS', 't4', 's3e'], speed: 9, color: 0x7ff0e0, from: 2 },
  { id: 'tunnel', via: ['w7', 't5', 't5b', 'gate4', 'fields'], speed: 7, color: 0xb8a0ff, from: 3 },
  { id: 'woud', via: ['fields', 'w9', 'forestW'], speed: 9, color: 0xe0b0ff, from: 3 },
];
const R = 4.2, STEP = 2;

class Stream {
  pts: THREE.Vector3[] = []; tan: THREE.Vector3[] = []; mesh: THREE.InstancedMesh; box = new THREE.Box3(); k = 0; from = 0;
  constructor(public id: string, via: string[], public speed: number, color: number, w: Terrain, seed: number) {
    const c = new THREE.CatmullRomCurve3(via.map((n) => NODES[n].clone()), false, 'centripetal'), n = Math.max(4, Math.round(c.getLength() / STEP)); this.pts = c.getSpacedPoints(n);
    // de route wegduwen van rots, en daarna gladstrijken
    const hit = { d: 0, n: v3() }; for (let it = 0; it < 14; it++) { for (let i = 1; i < n; i++) { w.query(this.pts[i], hit); if (hit.d < 3) this.pts[i].addScaledVector(hit.n, (3 - hit.d) * 0.6); } for (let i = 1; i < n; i++) this.pts[i].lerp(v3().addVectors(this.pts[i - 1], this.pts[i + 1]).multiplyScalar(0.5), 0.25); }
    this.tan = this.pts.map((_, i) => this.pts[Math.min(n, i + 1)].clone().sub(this.pts[Math.max(0, i - 1)]).normalize()); for (const q of this.pts) this.box.expandByPoint(q); this.box.expandByScalar(R);
    // het pad als textuur, zodat de videokaart de strepen verplaatst
    const d = new Float32Array((n + 1) * 4); this.pts.forEach((q, i) => d.set([q.x, q.y, q.z, 1], i * 4)); const tx = new THREE.DataTexture(d, n + 1, 1, THREE.RGBAFormat, THREE.FloatType); tx.needsUpdate = true;
    const N = Math.round(n * 1.5), g = new THREE.PlaneGeometry(1, 1, 8, 1), a = new Float32Array(N * 4), r = rng(seed); for (let i = 0; i < N; i++) { const q = r() * 6.283, l = Math.sqrt(r()) * R * 0.85; a.set([r(), Math.cos(q) * l, Math.sin(q) * l, r()], i * 4); } g.setAttribute('aSt', new THREE.InstancedBufferAttribute(a, 4));
    const m = addMat(`attribute vec4 aSt; uniform sampler2D uPath; uniform float uN, uV, uLen, uTime; varying vec2 vUv; varying float vA; varying vec3 vP;
      vec3 at(float x){ x = clamp(x, 0.0, uN - 0.001); float i = floor(x); return mix(texelFetch(uPath, ivec2(int(i),0), 0).xyz, texelFetch(uPath, ivec2(int(i)+1,0), 0).xyz, x - i); }
      void main(){ vUv = uv; float s = fract(aSt.x + uTime * uV * (0.8 + aSt.w * 0.5) / uLen) * uN; float len = 1.0 + aSt.w * 1.4;
        float x = s + position.x * len; vec3 p = at(x), q = at(x + 0.6); vec3 t = normalize(q - p + vec3(1e-4)); vec3 sd = normalize(cross(t, vec3(0.0,1.0,0.02))), up = cross(sd, t);
        float w = aSt.w * 40.0 + x * 0.35; p += sd * (aSt.y + sin(w) * 0.35) + up * (aSt.z + cos(w * 0.8) * 0.35);
        vec3 c = normalize(cross(t, normalize(cameraPosition - p))); p += c * position.y * 0.055; vP = p;
        vA = smoothstep(0.0, 5.0, s) * smoothstep(uN, uN - 5.0, s); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      `varying vec2 vUv; varying float vA; varying vec3 vP; uniform vec3 uCol; uniform float uK; void main(){ float d = distance(vP, cameraPosition); float e = sin(vUv.x*3.14159); gl_FragColor = vec4(uCol * e * e * sin(vUv.y*3.14159) * vA * uK * 0.42 * (1.0-fogAmt(d)) * smoothstep(0.6, 3.0, d), 1.0); }`,
      { uPath: { value: tx }, uN: { value: n }, uV: { value: speed }, uLen: { value: n * STEP }, uCol: { value: new THREE.Color(color) }, uK: { value: 1 } });
    this.mesh = new THREE.InstancedMesh(g, m, N); const id4 = new THREE.Matrix4(); for (let i = 0; i < N; i++) this.mesh.setMatrixAt(i, id4); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
  }
  /** Kracht op een zwemmer: langs de stroom, en zachtjes naar het midden. Wie er tegenin zwemt, voelt hem maar half zo hard als hij zelf kan. */
  force(p: THREE.Vector3, out: THREE.Vector3, vel: THREE.Vector3) {
    if (!this.box.containsPoint(p)) return 0; let b = 1e9, j = 0; for (let i = 0; i < this.pts.length; i++) { const d = this.pts[i].distanceToSquared(p); if (d < b) { b = d; j = i; } }
    const d = Math.sqrt(b); if (d > R || j >= this.pts.length - 2) return 0; const k = smooth(R, R * 0.45, d) * clamp((this.pts.length - 2 - j) / 4) * this.k; out.copy(this.tan[j]).multiplyScalar(this.speed * k * (1 - 0.72 * smooth(0.3, 2.5, -vel.dot(this.tan[j])))).addScaledVector(out.clone().copy(this.pts[Math.min(j + 1, this.pts.length - 1)]).sub(p), 0.35 * k); return k;
  }
}

export class Streams {
  group = new THREE.Group(); all: Stream[]; inside = 0;
  constructor(w: Terrain) { this.all = ROUTES.map((r, i) => new Stream(r.id, r.via, r.speed, r.color, w, 60 + i)); this.all.forEach((s, i) => { s.from = ROUTES[i].from; this.group.add(s.mesh); }); }
  get(id: string) { return this.all.find((s) => s.id === id)!; }
  /** Geeft terug hoe sterk de speler wordt meegevoerd (0..1). */
  update(dt: number, p: THREE.Vector3, push: THREE.Vector3, vel: THREE.Vector3, shrines: number, calm: boolean) {
    let m = 0; const f = v3(); for (const s of this.all) { const T = shrines < s.from ? 0 : s.id === 'tunnel' && calm ? 0.35 : 1; s.k += (T - s.k) * Math.min(1, dt * 0.8); s.mesh.visible = s.k > 0.02 && s.box.distanceToPoint(p) < 85; (s.mesh.material as THREE.ShaderMaterial).uniforms.uK.value = s.k * (1 + 1.6 * smooth(-90, -20, p.y)); const k = s.force(p, f, vel); if (k > m) m = k; if (k > 0) push.addScaledVector(f, dt * 1.95); } this.inside = m; return m;
  }
}
