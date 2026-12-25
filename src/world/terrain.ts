import * as THREE from 'three';
import { context, field, height, abyssFloor } from './field';
import { Colliders } from './colliders';
import { Solids } from './solids';
import { noise2, noise3, fbm2, smooth, clamp } from '../core/math';
import { G, mat } from '../render/materials';

const S = 32, N = 16, VX = S / N, M = N + 2;      // chunkmaat, cellen, voxelmaat, monsters per as
const X0 = -288, X1 = 288, Y0 = -480, Y1 = 0, Z0 = -1248, Z1 = 288;
const key = (i: number, j: number, k: number) => (i + 512) * 1048576 + (j + 512) * 1024 + (k + 512);

interface Chunk { grid: Float32Array; i: number; j: number; k: number; mesh?: THREE.Mesh; c: THREE.Vector3 }

/** Vraagt normaal + afstand op; gedeeld object om geheugenrommel per frame te vermijden. */
export interface Hit { d: number; n: THREE.Vector3 }

export class Terrain {
  group = new THREE.Group();
  chunks = new Map<number, Chunk>();
  solid = new Set<number>();
  colliders = new Colliders(); solids = new Solids();
  material = mat({ terrain: true });
  triangles = 0;

  /** Bouwt alles op in stukjes, zodat de laadbalk kan bewegen. */
  *build(): Generator<number> {
    const todo: [number, number, number][] = [];
    for (let i = X0 / S; i < X1 / S; i++) for (let k = Z0 / S; k < Z1 / S; k++) for (let j = Y0 / S; j < Y1 / S; j++) todo.push([i, j, k]);
    let n = 0;
    // kolomhoogtes delen we tussen alle chunks boven elkaar
    let ck = '', hh = new Float32Array(0), hs = new Float32Array(0), ah = new Float32Array(0), lo = 0, hi = 0;
    for (const [i, j, k] of todo) {
      const x0 = i * S, y0 = j * S, z0 = k * S;
      if (ck !== i + ',' + k) {
        ck = i + ',' + k;
        const W = M + 1, raw = new Float32Array(W * W);
        hh = new Float32Array(M * M); hs = new Float32Array(M * M); ah = new Float32Array(M * M); lo = 1e9; hi = -1e9;
        const deep = z0 + S < -620; // boven de diepe grotten is alleen massieve rots
        for (let b = 0; b < W; b++) for (let a = 0; a < W; a++) raw[b * W + a] = deep ? 0 : height(x0 + a * VX, z0 + b * VX);
        for (let b = 0; b < M; b++) for (let a = 0; a < M; a++) {
          const h = raw[b * W + a], gx = (raw[b * W + a + 1] - h) / VX, gz = (raw[(b + 1) * W + a] - h) / VX;
          hh[b * M + a] = h; hs[b * M + a] = 1 / Math.sqrt(1 + gx * gx + gz * gz);
          lo = Math.min(lo, h); hi = Math.max(hi, h);
          ah[b * M + a] = z0 < -790 ? abyssFloor(x0 + a * VX, z0 + b * VX) : 0;
        }
      }
      this.chunk(i, j, k, hh, hs, ah, lo, hi);
      if (++n % 24 === 0) yield (n / todo.length) * 0.8;
    }
    // tweede ronde: meshes met ingebakken omgevingsschaduw (heeft de buren nodig)
    let m = 0;
    for (const c of this.chunks.values()) {
      this.mesh(c);
      if (++m % 10 === 0) yield 0.8 + (m / this.chunks.size) * 0.2;
    }
  }

  private chunk(i: number, j: number, k: number, hh: Float32Array, hs: Float32Array, ah: Float32Array, lo: number, hi: number) {
    const x0 = i * S, y0 = j * S, z0 = k * S, h = S / 2;
    const deep = z0 + S < -620;
    const c = context(x0 + h, y0 + h, z0 + h, h * 1.75);
    if (deep) c.under = true;
    // snelle afwijzing: niets in de buurt
    if (!c.add.length && !c.cut.length && !c.inner.length && !c.abyss) {
      if (c.under || y0 + S + 6 < lo - 8) { this.solid.add(key(i, j, k)); return; }
      if (y0 > hi + 8) return;
    } else {
      let mn = 1e9, mx = -1e9;
      const st = 3;
      for (let a = 0; a < M; a += st) for (let b = 0; b < M; b += st) for (let e = 0; e < M; e += st) {
        const d = field(c, x0 + a * VX, y0 + b * VX, z0 + e * VX, hh[e * M + a], hs[e * M + a], ah[e * M + a]);
        if (d < mn) mn = d; if (d > mx) mx = d;
      }
      if (mn > 6) return;
      if (mx < -6) { this.solid.add(key(i, j, k)); return; }
    }
    const g = new Float32Array(M * M * M);
    let pos = false, neg = false, q = 0;
    for (let e = 0; e < M; e++) for (let b = 0; b < M; b++) for (let a = 0; a < M; a++) {
      const d = field(c, x0 + a * VX, y0 + b * VX, z0 + e * VX, hh[e * M + a], hs[e * M + a], ah[e * M + a]);
      g[q++] = d; if (d > 0) pos = true; else neg = true;
    }
    if (!pos) this.solid.add(key(i, j, k));
    if (pos && neg || Math.abs(g[0]) < 14) this.chunks.set(key(i, j, k), { grid: g, i, j, k, c: new THREE.Vector3(x0 + h, y0 + h, z0 + h) });
  }

  /** Afstand tot rots; > 0 in het water. Ver weg afgekapt op ±12. */
  sample(x: number, y: number, z: number) {
    const i = Math.floor(x / S), j = Math.floor(y / S), k = Math.floor(z / S);
    const id = key(i, j, k), c = this.chunks.get(id);
    if (!c) return this.solid.has(id) ? -12 : 12;
    const fx = (x - i * S) / VX, fy = (y - j * S) / VX, fz = (z - k * S) / VX;
    const a = fx | 0, b = fy | 0, e = fz | 0, u = fx - a, v = fy - b, w = fz - e;
    const g = c.grid, o = e * M * M + b * M + a;
    const x00 = g[o] + (g[o + 1] - g[o]) * u, x10 = g[o + M] + (g[o + M + 1] - g[o + M]) * u;
    const p = o + M * M;
    const x01 = g[p] + (g[p + 1] - g[p]) * u, x11 = g[p + M] + (g[p + M + 1] - g[p + M]) * u;
    const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
    return clamp(y0 + (y1 - y0) * w, -12, 12);
  }
  /** Dichtstbijzijnde oppervlak van terrein én bouwwerken. */
  query(p: THREE.Vector3, out: Hit) {
    const e = 0.9;
    out.d = this.sample(p.x, p.y, p.z);
    if (out.d < 11.9) {
      out.n.set(this.sample(p.x + e, p.y, p.z) - this.sample(p.x - e, p.y, p.z), this.sample(p.x, p.y + e, p.z) - this.sample(p.x, p.y - e, p.z), this.sample(p.x, p.y, p.z + e) - this.sample(p.x, p.y, p.z - e));
      if (out.n.lengthSq() < 1e-6) out.n.set(0, 1, 0); else out.n.normalize();
    } else out.n.set(0, 1, 0);
    this.colliders.query(p, out);
    return out;
  }
  dist(p: THREE.Vector3) { return Math.min(this.sample(p.x, p.y, p.z), this.colliders.dist(p)); }
  private _p = new THREE.Vector3();
  /** Hoe ver kun je vanuit a in richting d zonder iets te raken? */
  trace(a: THREE.Vector3, d: THREE.Vector3, max: number, r = 0.3) {
    let t = 0;
    for (let i = 0; i < 48 && t < max; i++) {
      const s = this.dist(this._p.copy(a).addScaledVector(d, t)) - r;
      if (s < 0.05) return t;
      t += Math.max(0.12, Math.min(s * 0.85, 8));
    }
    return Math.min(t, max);
  }
  private _d = new THREE.Vector3();
  visible(a: THREE.Vector3, b: THREE.Vector3, r = 0.15) {
    const l = this._d.copy(b).sub(a).length();
    return this.trace(a, this._d.multiplyScalar(1 / Math.max(l, 1e-4)), l, r) >= l - 0.8;
  }
  /** Eerste bodem onder een punt. */
  ground(x: number, y: number, z: number) {
    let yy = y;
    for (let i = 0; i < 400; i++) {
      const d = this.sample(x, yy, z);
      if (d < 0.04) break;
      yy -= Math.max(0.05, Math.min(d * 0.7, 6));
      if (yy < -470) break;
    }
    return yy;
  }

  private mesh(c: Chunk) {
    const g = c.grid, x0 = c.i * S, y0 = c.j * S, z0 = c.k * S;
    const C = M - 1; // aantal cellen per as
    const idx = new Int32Array(C * C * C).fill(-1);
    const pos: number[] = [], nor: number[] = [], colr: number[] = [], glow: number[] = [], ao: number[] = [], ind: number[] = [];
    const at = (a: number, b: number, e: number) => g[e * M * M + b * M + a];
    const rgb: [number, number, number, number] = [0, 0, 0, 0];
    for (let e = 0; e < C; e++) for (let b = 0; b < C; b++) for (let a = 0; a < C; a++) {
      let mask = 0;
      const v = [at(a, b, e), at(a + 1, b, e), at(a, b + 1, e), at(a + 1, b + 1, e), at(a, b, e + 1), at(a + 1, b, e + 1), at(a, b + 1, e + 1), at(a + 1, b + 1, e + 1)];
      for (let q = 0; q < 8; q++) if (v[q] < 0) mask |= 1 << q;
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (const [p, q] of CE) {
        if ((v[p] < 0) === (v[q] < 0)) continue;
        const t = v[p] / (v[p] - v[q]);
        sx += (p & 1) + ((q & 1) - (p & 1)) * t; sy += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t; sz += (p >> 2) + ((q >> 2) - (p >> 2)) * t; n++;
      }
      const X = x0 + (a + sx / n) * VX, Y = y0 + (b + sy / n) * VX, Z = z0 + (e + sz / n) * VX;
      const E = 1.4;
      let nx = this.sample(X + E, Y, Z) - this.sample(X - E, Y, Z), ny = this.sample(X, Y + E, Z) - this.sample(X, Y - E, Z), nz = this.sample(X, Y, Z + E) - this.sample(X, Y, Z - E);
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      idx[e * C * C + b * C + a] = pos.length / 3;
      pos.push(X, Y, Z); nor.push(nx, ny, nz);
      // schaduw in hoeken en kieren
      let occ = 0;
      for (const [r, w] of AO) occ += w * clamp(1 - this.sample(X + nx * r, Y + ny * r, Z + nz * r) / r);
      // zicht op de hemel, uitgesmeerd zodat grotmonden zacht verlopen
      let sky = 0;
      if (Y > -170) {
        sky = 1; const s = G.uSunDir.value;
        for (let t = 3; t < 60; t += 5) { const d = this.sample(X + nx * 1.5 + s.x * t, Y + ny * 1.5 + s.y * t, Z + nz * 1.5 + s.z * t); sky = Math.min(sky, clamp(0.5 + d / (1.2 + t * 0.12))); if (sky <= 0 || Y + t > 0) break; }
      }
      ao.push(clamp(1 - occ), sky);
      ground(rgb, X, Y, Z, nx, ny, nz);
      colr.push(rgb[0], rgb[1], rgb[2]); glow.push(rgb[3]);
    }
    if (!pos.length) return;
    const quad = (p: number, q: number, r: number, s: number, flip: boolean) => {
      if (p < 0 || q < 0 || r < 0 || s < 0) return;
      if (flip) ind.push(p, r, q, p, s, r); else ind.push(p, q, r, p, r, s);
    };
    const cell = (a: number, b: number, e: number) => idx[e * C * C + b * C + a];
    for (let e = 0; e < C; e++) for (let b = 0; b < C; b++) for (let a = 0; a < C; a++) {
      const s0 = at(a, b, e) < 0;
      if (a < N && b > 0 && e > 0 && s0 !== at(a + 1, b, e) < 0) quad(cell(a, b - 1, e - 1), cell(a, b, e - 1), cell(a, b, e), cell(a, b - 1, e), !s0);
      if (b < N && a > 0 && e > 0 && s0 !== at(a, b + 1, e) < 0) quad(cell(a - 1, b, e - 1), cell(a - 1, b, e), cell(a, b, e), cell(a, b, e - 1), !s0);
      if (e < N && a > 0 && b > 0 && s0 !== at(a, b, e + 1) < 0) quad(cell(a - 1, b - 1, e), cell(a, b - 1, e), cell(a, b, e), cell(a - 1, b, e), !s0);
    }
    if (!ind.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    geo.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 1));
    geo.setAttribute('aAO', new THREE.Float32BufferAttribute(ao, 2));
    geo.setIndex(ind);
    geo.computeBoundingSphere();
    this.triangles += ind.length / 3;
    c.mesh = new THREE.Mesh(geo, this.material);
    c.mesh.matrixAutoUpdate = false;
    this.group.add(c.mesh);
  }

  /** Alles wat toch in de mist verdwijnt, hoeft niet getekend te worden. */
  cull(cam: THREE.Vector3, far: number) {
    for (const c of this.chunks.values()) if (c.mesh) c.mesh.visible = c.c.distanceTo(cam) < far + 28;
  }
  /** Loop langs alle oppervlaktepunten (voor het uitstrooien van planten). */
  *points() {
    for (const c of this.chunks.values()) if (c.mesh) yield c.mesh.geometry;
  }
}
const CE: [number, number][] = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
const AO: [number, number][] = [[1.6, 0.3], [4, 0.32], [9, 0.34]];

// ---- bodemkleuren ----
const c3 = (h: number) => { const c = new THREE.Color(h); return [c.r, c.g, c.b] as const; };
const SAND = c3(0xe6c893), SAND2 = c3(0xc9a477), REEF = [c3(0xb06a70), c3(0x8c5a8e), c3(0x4f8482), c3(0xbd8454)];
const SLATE = c3(0x5b7690), SLATE2 = c3(0x38506e), SILT = c3(0x93a9b8);
const CAVE = c3(0x56688c), CAVE2 = c3(0x44706c), CSILT = c3(0x8295a8), VENT = c3(0x8a5a48);
const AB = c3(0x5d529a), AB2 = c3(0x7c5298), ASILT = c3(0x9c96c8);
type RGB = readonly [number, number, number];
const mixc = (o: number[], c: RGB, t: number) => { o[0] += (c[0] - o[0]) * t; o[1] += (c[1] - o[1]) * t; o[2] += (c[2] - o[2]) * t; };
function ground(o: [number, number, number, number], x: number, y: number, z: number, _nx: number, ny: number, _nz: number) {
  const f = smooth(0.62, 0.9, ny), n = noise3(x * 0.05, y * 0.05, z * 0.05);
  o[3] = 0;
  // rif
  const a = noise2(x * 0.02 + 8, z * 0.02) * 2 + 2, i0 = clamp(Math.floor(a), 0, 3), i1 = Math.min(3, i0 + 1);
  o[0] = REEF[i0][0]; o[1] = REEF[i0][1]; o[2] = REEF[i0][2]; mixc(o, REEF[i1], a - i0);
  mixc(o, n > 0 ? SAND : SAND2, f * 0.95);
  if (y < -38 && z < -150 || y < -60) {
    const t = smooth(-38, -62, y), q = [SLATE[0], SLATE[1], SLATE[2]];
    mixc(q, SLATE2, smooth(-0.3, 0.4, n)); mixc(q, SILT, f * 0.8);
    mixc(o, q as unknown as RGB, t);
  }
  if (y < -150) {
    const t = smooth(-150, -172, y), q = [CAVE[0], CAVE[1], CAVE[2]];
    mixc(q, CAVE2, smooth(-0.2, 0.5, n)); mixc(q, CSILT, f * 0.7);
    const v = smooth(62, 30, Math.hypot(x + 98, z + 670)) * smooth(-225, -240, y); mixc(q, VENT, v * 0.8);
    mixc(o, q as unknown as RGB, t);
  }
  if (y < -290) {
    const t = smooth(-292, -325, y), q = [AB[0], AB[1], AB[2]];
    mixc(q, AB2, smooth(-0.2, 0.5, n)); mixc(q, ASILT, f * 0.75);
    mixc(o, q as unknown as RGB, t);
  }
}
void fbm2;
