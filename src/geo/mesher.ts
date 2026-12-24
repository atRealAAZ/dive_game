import * as THREE from 'three';
import { smin, clamp, lerp } from '../core/math';

export type RGB = [number, number, number];
const cache = new Map<number, RGB>();
/** Hex (sRGB) naar lineaire kleur. */
export function hex(h: number): RGB { let c = cache.get(h); if (!c) { const t = new THREE.Color(h); c = [t.r, t.g, t.b]; cache.set(h, c); } return c; }
export const mixRGB = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const mul = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];

export type Paint = (u: number, v: number, p: THREE.Vector3) => [RGB, number?];
export type Def = (p: THREE.Vector3, u: number, v: number) => [number, number, number];
export interface Part { paint: Paint | number | RGB; glow?: number; def?: Def; m?: THREE.Matrix4; sway?: (p: THREE.Vector3) => number; bone?: number | ((u: number, v: number) => [number, number, number]) }

export interface Blob { a: number[]; b?: number[]; r: number | number[]; r2?: number; k?: number; c: number | RGB; g?: number; bone?: number; cut?: boolean }

const _v = new THREE.Vector3();
/** Verzamelt onderdelen tot één mesh met alle attributen die onze shader kent. */
export class Mesher {
  /** Kleiner dan 1: dezelfde vorm met minder driehoeken, voor op afstand. */
  static lod = 1;
  pos: number[] = []; nor: number[] = []; col: number[] = []; glow: number[] = []; def: number[] = []; sway: number[] = []; si: number[] = []; sw: number[] = []; idx: number[] = [];
  private hasDef = false; private hasSway = false; private hasSkin = false;

  /** Voeg een los onderdeel toe (posities + indices); normalen worden glad berekend, tenzij ze worden meegegeven. */
  add(pos: number[], idx: number[], uv: number[], o: Part, nor?: number[]) {
    const n = pos.length / 3, base = this.pos.length / 3;
    const N = nor ?? new Array(pos.length).fill(0);
    if (!nor) {
      for (let i = 0; i < idx.length; i += 3) {
        const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
        const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
        for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; }
      }
    }
    const nm = o.m ? new THREE.Matrix3().getNormalMatrix(o.m) : null, q = new THREE.Vector3();
    const flat = typeof o.paint === 'number' ? hex(o.paint) : Array.isArray(o.paint) ? (o.paint as RGB) : null;
    for (let i = 0; i < n; i++) {
      _v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      const u = uv[i * 2] ?? 0, v = uv[i * 2 + 1] ?? 0;
      const [c, g] = flat ? [flat, o.glow ?? 0] : (o.paint as Paint)(u, v, _v);
      if (o.m) _v.applyMatrix4(o.m);
      q.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); if (nm) q.applyMatrix3(nm); q.normalize();
      this.pos.push(_v.x, _v.y, _v.z); this.nor.push(q.x, q.y, q.z); this.col.push(c[0], c[1], c[2]); this.glow.push(g ?? o.glow ?? 0);
      if (o.def) { this.hasDef = true; const d = o.def(_v, u, v); this.def.push(d[0], d[1], d[2]); } else this.def.push(0, 0, 0);
      if (o.sway) { this.hasSway = true; this.sway.push(o.sway(_v)); } else this.sway.push(0);
      if (o.bone !== undefined) {
        this.hasSkin = true;
        if (typeof o.bone === 'number') { this.si.push(o.bone, 0, 0, 0); this.sw.push(1, 0, 0, 0); }
        else { const [a, b, w] = o.bone(u, v); this.si.push(a, b, 0, 0); this.sw.push(1 - w, w, 0, 0); }
      } else { this.si.push(0, 0, 0, 0); this.sw.push(1, 0, 0, 0); }
    }
    const fl = o.m && o.m.determinant() < 0;
    for (let i = 0; i < idx.length; i += 3) this.idx.push(base + idx[i], base + idx[i + (fl ? 2 : 1)], base + idx[i + (fl ? 1 : 2)]);
    return this;
  }
  /** Parametrisch oppervlak; wrap sluit u (buizen, lijven). */
  grid(nu: number, nv: number, f: (u: number, v: number, o: THREE.Vector3) => void, o: Part, wrap = false) {
    if (Mesher.lod < 1) { nu = Math.max(Math.min(nu, wrap ? (nu > 8 ? 8 : 3) : 1), Math.round(nu * Mesher.lod)); nv = Math.max(1, Math.round(nv * Mesher.lod)); }
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], p = new THREE.Vector3(), cu = wrap ? nu : nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) { f(i / nu, j / nv, p); pos.push(p.x, p.y, p.z); uv.push(i / nu, j / nv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * cu + i, b = j * cu + ((i + 1) % cu), c = a + cu, d = b + cu;
      idx.push(a, b, d, a, d, c);
    }
    return this.add(pos, idx, uv, o);
  }
  /** Vissenlijf langs +Z. Profiel: [z, halve breedte, hoogte boven, hoogte onder, y-midden]. */
  body(prof: number[][], o0: Part, nu = 16, nv = 26, sq = 1) {
    const n = prof.length;
    // de eerste en laatste twee ringen vormen een ronde afsluiting: nooit een open of platte kop
    const E = 3 / (nv + 6), rm = (v: number) => clamp((v - E) / (1 - 2 * E)), ds = Math.sign(prof[0][0] - prof[n - 1][0]), { paint: P, def: D, bone: B } = o0;
    const o: Part = { ...o0, paint: typeof P === 'function' ? (u, v, p) => P(u, rm(v), p) : P, def: D && ((p, u, v) => D(p, u, rm(v))), bone: typeof B === 'function' ? (u, v) => B(u, rm(v)) : B }; nv += 6;
    const at = (v: number, k: number) => {                       // catmull-rom door het profiel
      const x = v * (n - 1), i = Math.min(n - 2, Math.floor(x)), t = x - i;
      const g = (q: number) => prof[clamp(q, 0, n - 1)][k] ?? 0, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
      return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    };
    return this.grid(nu, nv, (u, v0, p) => {
      const a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), v = rm(v0), e = v0 < E ? 1 - v0 / E : v0 > 1 - E ? -(1 - (1 - v0) / E) : 0, q = Math.sqrt(Math.max(0, 1 - e * e));
      const w = Math.max(0.0005, at(v, 1)), h = Math.max(0.0005, c > 0 ? at(v, 2) : at(v, 3)), z = e * ds * Math.min(w, (at(v, 2) + at(v, 3)) / 2) * 0.75;
      p.set(Math.sign(s) * Math.pow(Math.abs(s), sq) * w * q, Math.sign(c) * Math.pow(Math.abs(c), sq) * h * q + at(v, 4), at(v, 0) + z);
    }, o, true);
  }
  /** Vin of vleugel tussen een wortellijn (a->b) en een punt- of randlijn (c->d), met bolling. */
  fin(a: number[], b: number[], c: number[], d: number[], o0: Part, nu = 6, nv = 5, curve = 0, notch = 0) {
    // gloed + 10 = dun: de shader laat er licht doorheen vallen; de honderdtallen zijn de plek langs de vin (voor de stralen)
    const pt = o0.paint, flat = typeof pt === 'number' ? hex(pt) : Array.isArray(pt) ? (pt as RGB) : null, o: Part = { ...o0, paint: (u, v, p) => { const [c, g] = flat ? [flat, o0.glow ?? 0] : (pt as Paint)(u, v, p); return [c, (g ?? o0.glow ?? 0) + 10 + 100 * Math.round(u * 63)]; } }; nu = Math.ceil(nu * 1.7); nv = Math.ceil(nv * 1.3);
    return this.grid(nu, nv, (u, v, p) => {
      const r = [0, 1, 2].map((i) => lerp(a[i], b[i], u)), t = [0, 1, 2].map((i) => lerp(c[i], d[i], u));
      const n = notch * Math.sin(u * Math.PI), e = Math.sin(v * Math.PI * 0.5) * curve, rd = notch ? 0 : 0.26 * Math.pow(Math.abs(2 * u - 1), 3) * v, k = v * (1 - n - rd);
      p.set(lerp(r[0], t[0], k), lerp(r[1], t[1], k), lerp(r[2], t[2], k) - e * Math.sin(u * Math.PI));
    }, o);
  }
  /** Buis door punten met een straal per lengte. */
  tube(pts: THREE.Vector3[], r: (v: number) => number, o: Part, nu = 7, nv = 16, flat = 1) {
    const cr = pts.length > 2 ? new THREE.CatmullRomCurve3(pts) : new THREE.LineCurve3(pts[0], pts[1]);
    const T = new THREE.Vector3(), A = new THREE.Vector3(1, 0, 0), B = new THREE.Vector3(), Q = new THREE.Vector3();
    const fr: { p: THREE.Vector3; a: THREE.Vector3; b: THREE.Vector3 }[] = [];
    for (let j = 0; j <= nv; j++) {
      cr.getTangent(j / nv, T); if (Math.abs(T.dot(A)) > 0.98) A.set(0, 0, 1).cross(T).normalize();
      A.addScaledVector(T, -A.dot(T)).normalize(); B.crossVectors(T, A);
      fr.push({ p: cr.getPoint(j / nv, new THREE.Vector3()), a: A.clone(), b: B.clone() });
    }
    void Q;
    return this.grid(nu, nv, (u, v, p) => {
      const f = fr[Math.round(v * nv)], a = u * Math.PI * 2, R = r(v);
      p.copy(f.p).addScaledVector(f.a, Math.cos(a) * R).addScaledVector(f.b, Math.sin(a) * R * flat);
    }, o, true);
  }
  ball(x: number, y: number, z: number, r: number | number[], o: Part, nu = 12, nv = 8) {
    const R = typeof r === 'number' ? [r, r, r] : r;
    return this.grid(nu, nv, (u, v, p) => { const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI; p.set(x - Math.cos(a) * Math.cos(b) * R[0], y + Math.sin(b) * R[1], z + Math.sin(a) * Math.cos(b) * R[2]); }, o, true);
  }
  geo(g: THREE.BufferGeometry, o: Part) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    const idx = g.index ? Array.from(g.index.array) : Array.from({ length: P.count }, (_, i) => i);
    return this.add(Array.from(P.array), idx, U ? Array.from(U.array) : [], o, Array.from(N.array));
  }
  /** Oog met pupil en lichtpuntje, aan beide kanten. */
  eyes(x: number, y: number, z: number, r: number, o: { iris?: number; pupil?: number; glow?: number; def?: Def; tilt?: number } = {}) {
    for (const s of [-1, 1]) {
      this.ball(s * x, y, z, [r * 0.62, r, r], { paint: o.iris ?? 0xe8e2c8, glow: o.glow ?? 0.12, def: o.def }, 10, 7);
      this.ball(s * (x + r * 0.34), y, z + r * 0.06, [r * 0.42, r * 0.62, r * 0.62], { paint: o.pupil ?? 0x05070c, def: o.def }, 9, 6);
      this.ball(s * (x + r * 0.66), y + r * 0.26, z + r * 0.24, r * 0.15, { paint: 0xffffff, glow: 0.8, def: o.def }, 5, 4);
    }
    return this;
  }
  /** Vloeiend samengesmolten vormen: "boetseren" met een afstandsveld. */
  sculpt(blobs: Blob[], cell: number, o: Omit<Part, 'paint'> & { k?: number; paint?: (p: THREE.Vector3, c: RGB) => [RGB, number?] } = {}) {
    const K = o.k ?? 0.1, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    const B = blobs.map((q) => { const R = Array.isArray(q.r) ? q.r : [q.r, q.r, q.r]; return { ...q, R, r2: q.r2 ?? R[0], C: typeof q.c === 'number' ? hex(q.c) : q.c, ell: Array.isArray(q.r) }; });
    for (const q of B) if (!q.cut) for (const e of q.b ? [q.a, q.b] : [q.a]) for (let i = 0; i < 3; i++) { const R = Math.max(q.R[i], q.b ? q.r2 : 0); lo[i] = Math.min(lo[i], e[i] - R); hi[i] = Math.max(hi[i], e[i] + R); }
    const pad = cell * 2.5, n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i] + pad * 2) / cell) + 1), L = lo.map((v) => v - pad);
    const one = (q: (typeof B)[0], x: number, y: number, z: number) => {
      if (q.b) { const bx = q.b[0] - q.a[0], by = q.b[1] - q.a[1], bz = q.b[2] - q.a[2], px = x - q.a[0], py = y - q.a[1], pz = z - q.a[2]; const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1)); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(q.R[0], q.r2, h); }
      const dx = x - q.a[0], dy = y - q.a[1], dz = z - q.a[2]; if (!q.ell) return Math.hypot(dx, dy, dz) - q.R[0];
      const a = Math.hypot(dx / q.R[0], dy / q.R[1], dz / q.R[2]), b = Math.hypot(dx / q.R[0] ** 2, dy / q.R[1] ** 2, dz / q.R[2] ** 2); return b < 1e-6 ? -Math.min(...q.R) : (a * (a - 1)) / b;
    };
    const F = (x: number, y: number, z: number) => { let d = 1e9; for (const q of B) { const e = one(q, x, y, z); if (q.cut) d = -smin(-d, e, q.k ?? K); else d = smin(d, e, q.k ?? K); } return d; };
    const g = new Float32Array(n[0] * n[1] * n[2]);
    let i = 0; for (let c = 0; c < n[2]; c++) for (let b = 0; b < n[1]; b++) for (let a = 0; a < n[0]; a++) g[i++] = F(L[0] + a * cell, L[1] + b * cell, L[2] + c * cell);
    const A = (a: number, b: number, c: number) => g[(c * n[1] + b) * n[0] + a];
    const id = new Int32Array(g.length).fill(-1), pos: number[] = [], nor: number[] = [], idx: number[] = [];
    for (let c = 0; c < n[2] - 1; c++) for (let b = 0; b < n[1] - 1; b++) for (let a = 0; a < n[0] - 1; a++) {
      let m = 0, sx = 0, sy = 0, sz = 0, k = 0; const v: number[] = [];
      for (let q = 0; q < 8; q++) { v[q] = A(a + (q & 1), b + ((q >> 1) & 1), c + (q >> 2)); if (v[q] < 0) m |= 1 << q; }
      if (m === 0 || m === 255) continue;
      for (let p = 0; p < 8; p++) for (const e of [1, 2, 4]) { const q = p | e; if (q === p || (v[p] < 0) === (v[q] < 0)) continue; const t = v[p] / (v[p] - v[q]); sx += (p & 1) + (e === 1 ? t : 0); sy += ((p >> 1) & 1) + (e === 2 ? t : 0); sz += (p >> 2) + (e === 4 ? t : 0); k++; }
      const x = L[0] + (a + sx / k) * cell, y = L[1] + (b + sy / k) * cell, z = L[2] + (c + sz / k) * cell, E = cell * 0.5;
      id[(c * n[1] + b) * n[0] + a] = pos.length / 3; pos.push(x, y, z);
      nor.push(F(x + E, y, z) - F(x - E, y, z), F(x, y + E, z) - F(x, y - E, z), F(x, y, z + E) - F(x, y, z - E));
    }
    const V = (a: number, b: number, c: number) => id[(c * n[1] + b) * n[0] + a];
    const quad = (p: number, q: number, r: number, s: number, f: boolean) => { if (f) idx.push(p, r, q, p, s, r); else idx.push(p, q, r, p, r, s); };
    for (let c = 1; c < n[2] - 1; c++) for (let b = 1; b < n[1] - 1; b++) for (let a = 1; a < n[0] - 1; a++) {
      const s = A(a, b, c) < 0;
      if (s !== A(a + 1, b, c) < 0) quad(V(a, b - 1, c - 1), V(a, b, c - 1), V(a, b, c), V(a, b - 1, c), !s);
      if (s !== A(a, b + 1, c) < 0) quad(V(a - 1, b, c - 1), V(a - 1, b, c), V(a, b, c), V(a, b, c - 1), !s);
      if (s !== A(a, b, c + 1) < 0) quad(V(a - 1, b - 1, c), V(a, b - 1, c), V(a, b, c), V(a - 1, b, c), !s);
    }
    const start = this.si.length, skin = B.some((q) => q.bone !== undefined), sharp = 14 / Math.max(K, 0.02) * 0.35;
    this.add(pos, idx, [], {
      ...o,
      paint: (_u, _v2, p) => {
        let s = 0; const c: RGB = [0, 0, 0]; let gl = 0; const ds = B.map((q) => (q.cut ? Math.abs(one(q, p.x, p.y, p.z)) + (one(q, p.x, p.y, p.z) > cell * 0.6 ? 9 : 0) : one(q, p.x, p.y, p.z))), mn = Math.min(...ds);
        ds.forEach((d, j) => { const w = Math.exp(-(d - mn) * sharp * 1.6); s += w; const C = B[j].C; c[0] += C[0] * w; c[1] += C[1] * w; c[2] += C[2] * w; gl += (B[j].g ?? 0) * w; });
        const r: RGB = [c[0] / s, c[1] / s, c[2] / s]; return o.paint ? (([q, w]) => [q, w ?? gl / s] as [RGB, number])(o.paint(p, r)) : [r, gl / s];
      },
    }, nor);
    if (skin) {
      this.hasSkin = true;
      for (let j = 0; j < pos.length / 3; j++) {
        const w = new Map<number, number>(); let mn = 1e9; const ds = B.map((q) => (q.cut ? 1e3 : one(q, pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]))); for (const d of ds) mn = Math.min(mn, d);
        ds.forEach((d, q) => { if (B[q].cut) return; const b = B[q].bone ?? 0; w.set(b, (w.get(b) ?? 0) + Math.exp(-(d - mn) * sharp)); });
        const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((a, b) => a + b[1], 0);
        for (let q = 0; q < 4; q++) { this.si[start + j * 4 + q] = top[q]?.[0] ?? 0; this.sw[start + j * 4 + q] = (top[q]?.[1] ?? 0) / s; }
      }
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('color', f(this.col, 3)); g.setAttribute('aGlow', f(this.glow, 1));
    if (this.hasDef) g.setAttribute('aDef', f(this.def, 3));
    if (this.hasSway) g.setAttribute('aSway', f(this.sway, 1));
    if (this.hasSkin) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', f(this.sw, 4)); }
    g.setIndex(this.idx); g.computeBoundingSphere();
    return g;
  }
}
/** Matrix uit positie, Euler-rotatie en schaal. */
export function M4(p: number[] = [0, 0, 0], r: number[] = [0, 0, 0], s: number | number[] = 1) {
  const S = typeof s === 'number' ? [s, s, s] : s;
  return new THREE.Matrix4().compose(new THREE.Vector3(...(p as [number, number, number])), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])), new THREE.Vector3(...(S as [number, number, number])));
}
