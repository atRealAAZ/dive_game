import * as THREE from 'three';

/** Iets dat beweegt en stevig is: een deel van een dier. `give` is het deel van de botsing dat het dier zelf opvangt. */
export interface Body { c: THREE.Vector3; q: THREE.Quaternion; h: THREE.Vector3; v: THREE.Vector3; give: number; soft: number; owner?: { pos: THREE.Vector3 } }
/** Een botsing: hoe diep, welke kant uit, en waarmee. */
export interface Touch { pen: number; n: THREE.Vector3; body: Body | null }
interface Blob { c: THREE.Vector3; q: THREE.Quaternion; h: THREE.Vector3 }

const TC = 1.6, BC = 4, key = (x: number, y: number, z: number) => (x + 4096) * 67108864 + (y + 4096) * 8192 + (z + 4096);
const L = new THREE.Vector3(), Q = new THREE.Quaternion(), N = new THREE.Vector3();

/**
 * Wat je ziet, is wat je raakt. Alleen voor de duiker (dieren en camera gebruiken de eenvoudige vormen in Colliders):
 * bouwwerken als echte driehoeken, koraal en paddenstoelen als ronde vormen waar je omheen glijdt, en dieren die bewegen.
 */
export class Solids {
  private tri: number[] = []; private T = new Float32Array(0); private cells = new Map<number, number[]>(); private blobs = new Map<number, Blob[]>(); count = 0; blobCount = 0;
  bodies: Body[] = [];

  /** Voeg een zichtbare vorm toe, driehoek voor driehoek. */
  mesh(o: THREE.Mesh) {
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], f = Math.floor;
    for (let t = 0; t + 2 < n; t += 3) {
      for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(P, I ? I.getX(t + k) : t + k).applyMatrix4(o.matrixWorld);
      const [a, b, c] = p; if (L.subVectors(b, a).cross(N.subVectors(c, a)).lengthSq() < 1e-10) continue;
      const id = this.tri.length / 9; this.tri.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      for (let x = f(Math.min(a.x, b.x, c.x) / TC); x <= f(Math.max(a.x, b.x, c.x) / TC); x++) for (let y = f(Math.min(a.y, b.y, c.y) / TC); y <= f(Math.max(a.y, b.y, c.y) / TC); y++) for (let z = f(Math.min(a.z, b.z, c.z) / TC); z <= f(Math.max(a.z, b.z, c.z) / TC); z++) {
        const k = key(x, y, z), l = this.cells.get(k); if (l) l.push(id); else this.cells.set(k, [id]);
      }
    }
  }
  done() { this.T = new Float32Array(this.tri); this.count = this.tri.length / 9; this.tri = []; }
  /** Een ronde vorm (ellipsoïde) die stilstaat. */
  blob(c: THREE.Vector3, q: THREE.Quaternion, h: THREE.Vector3) {
    const s: Blob = { c: c.clone(), q: q.clone(), h: h.clone() }, e = new THREE.Matrix4().makeRotationFromQuaternion(q).elements, m = 0.8, f = Math.floor, x = Math.hypot(e[0] * h.x, e[4] * h.y, e[8] * h.z) + m, y = Math.hypot(e[1] * h.x, e[5] * h.y, e[9] * h.z) + m, z = Math.hypot(e[2] * h.x, e[6] * h.y, e[10] * h.z) + m; this.blobCount++;
    for (let i = f((c.x - x) / BC); i <= f((c.x + x) / BC); i++) for (let j = f((c.y - y) / BC); j <= f((c.y + y) / BC); j++) for (let k = f((c.z - z) / BC); k <= f((c.z + z) / BC); k++) { const id = key(i, j, k), l = this.blobs.get(id); if (l) l.push(s); else this.blobs.set(id, [s]); }
  }
  /** Diepte van een bol met straal R in een ellipsoïde; de normaal komt in N. */
  private oval(s: Blob, p: THREE.Vector3, R: number) {
    L.subVectors(p, s.c); const hx = s.h.x + R, hy = s.h.y + R, hz = s.h.z + R, far = Math.max(hx, hy, hz); if (L.lengthSq() > far * far) return 0;
    L.applyQuaternion(Q.copy(s.q).conjugate()); const k0 = Math.hypot(L.x / hx, L.y / hy, L.z / hz); if (k0 >= 1) return 0;
    if (k0 < 0.02) { N.set(0, 1, 0); return Math.min(hx, hy, hz); }
    N.set(L.x / (hx * hx), L.y / (hy * hy), L.z / (hz * hz)); const k1 = N.length(); N.multiplyScalar(1 / k1).applyQuaternion(s.q); return Math.min((1 - k0) * k0 / k1, Math.min(hx, hy, hz));
  }
  /** De diepste botsing van een bol met alles behalve het terrein zelf. */
  touch(p: THREE.Vector3, R: number, out: Touch, plants = true, moving = true) {
    const f = Math.floor, T = this.T;
    for (let x = f((p.x - R) / TC); x <= f((p.x + R) / TC); x++) for (let y = f((p.y - R) / TC); y <= f((p.y + R) / TC); y++) for (let z = f((p.z - R) / TC); z <= f((p.z + R) / TC); z++) {
      const l = this.cells.get(key(x, y, z)); if (!l) continue;
      for (const id of l) { const d = near(T, id * 9, p.x, p.y, p.z, R - out.pen); if (d >= 0 && R - d > out.pen) { out.pen = R - d; out.n.set(CX, CY, CZ); out.body = null; } }
    }
    if (plants) { const l = this.blobs.get(key(f(p.x / BC), f(p.y / BC), f(p.z / BC))); if (l) for (const s of l) { const d = this.oval(s, p, R); if (d > out.pen) { out.pen = d; out.n.copy(N); out.body = null; } } }
    if (moving) for (const s of this.bodies) { const d = this.oval(s, p, R); if (d > out.pen) { out.pen = d; out.n.copy(N); out.body = s; } }
    return out;
  }
}

let CX = 0, CY = 1, CZ = 0;
/** Afstand van een punt tot een driehoek (of -1 als die verder is dan `max`); richting naar het punt in CX, CY, CZ. */
function near(T: Float32Array, i: number, px: number, py: number, pz: number, max: number) {
  const ax = T[i], ay = T[i + 1], az = T[i + 2], ux = T[i + 3] - ax, uy = T[i + 4] - ay, uz = T[i + 5] - az, vx = T[i + 6] - ax, vy = T[i + 7] - ay, vz = T[i + 8] - az, wx = px - ax, wy = py - ay, wz = pz - az;
  // eerst goedkoop: ligt het vlak van de driehoek wel dichtbij genoeg?
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nn = nx * nx + ny * ny + nz * nz, h = nx * wx + ny * wy + nz * wz; if (h * h > max * max * nn) return -1;
  // dichtstbijzijnde punt (Ericson, Real-Time Collision Detection)
  const d1 = ux * wx + uy * wy + uz * wz, d2 = vx * wx + vy * wy + vz * wz; let s = 0, t = 0;
  if (!(d1 <= 0 && d2 <= 0)) {
    const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, d3 = d1 - uu, d4 = d2 - uv, d5 = d1 - uv, d6 = d2 - vv;
    if (d3 >= 0 && d4 <= d3) s = 1;
    else if (d6 >= 0 && d5 <= d6) t = 1;
    else { const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) s = d1 / (d1 - d3);
      else if (vb <= 0 && d2 >= 0 && d6 <= 0) t = d2 / (d2 - d6);
      else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { t = (d4 - d3) / (d4 - d3 + (d5 - d6)); s = 1 - t; }
      else { const q = 1 / (va + vb + vc); s = vb * q; t = vc * q; } }
  }
  const x = wx - ux * s - vx * t, y = wy - uy * s - vy * t, z = wz - uz * s - vz * t, d = Math.sqrt(x * x + y * y + z * z); if (d > max) return -1;
  if (d > 1e-4) { CX = x / d; CY = y / d; CZ = z / d; } else { const q = 1 / Math.sqrt(nn); CX = nx * q; CY = ny * q; CZ = nz * q; }
  return d;
}
