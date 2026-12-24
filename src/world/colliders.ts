import * as THREE from 'three';
import type { Hit } from './terrain';

type Shape =
  | { k: 'box'; c: THREE.Vector3; q: THREE.Quaternion; h: THREE.Vector3 }
  | { k: 'cap'; a: THREE.Vector3; b: THREE.Vector3; r: number };
const CELL = 12;
const _l = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _ba = new THREE.Vector3();

/** Bouwwerken als simpele vormen in een ruimtelijk raster. */
export class Colliders {
  private cells = new Map<string, Shape[]>();
  private put(s: Shape, lo: THREE.Vector3, hi: THREE.Vector3) {
    const m = 3.5;
    for (let x = Math.floor((lo.x - m) / CELL); x <= Math.floor((hi.x + m) / CELL); x++)
      for (let y = Math.floor((lo.y - m) / CELL); y <= Math.floor((hi.y + m) / CELL); y++)
        for (let z = Math.floor((lo.z - m) / CELL); z <= Math.floor((hi.z + m) / CELL); z++) {
          const k = x + ',' + y + ',' + z; let a = this.cells.get(k);
          if (!a) this.cells.set(k, (a = [])); a.push(s);
        }
  }
  box(c: THREE.Vector3, half: THREE.Vector3, q = new THREE.Quaternion()) {
    const r = new THREE.Vector3();
    for (const s of [[1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]]) {
      const v = new THREE.Vector3(half.x * s[0], half.y * s[1], half.z * s[2]).applyQuaternion(q);
      r.set(Math.max(r.x, Math.abs(v.x)), Math.max(r.y, Math.abs(v.y)), Math.max(r.z, Math.abs(v.z)));
    }
    this.put({ k: 'box', c: c.clone(), q: q.clone(), h: half.clone() }, c.clone().sub(r), c.clone().add(r));
  }
  capsule(a: THREE.Vector3, b: THREE.Vector3, r: number) {
    const lo = a.clone().min(b).subScalar(r), hi = a.clone().max(b).addScalar(r);
    this.put({ k: 'cap', a: a.clone(), b: b.clone(), r }, lo, hi);
  }
  private near(p: THREE.Vector3) { return this.cells.get(Math.floor(p.x / CELL) + ',' + Math.floor(p.y / CELL) + ',' + Math.floor(p.z / CELL)); }
  private one(s: Shape, p: THREE.Vector3, n: THREE.Vector3 | null) {
    if (s.k === 'cap') {
      _ba.copy(s.b).sub(s.a); _l.copy(p).sub(s.a);
      const t = Math.max(0, Math.min(1, _l.dot(_ba) / Math.max(_ba.lengthSq(), 1e-6)));
      _l.addScaledVector(_ba, -t); const d = _l.length();
      if (n) n.copy(_l).multiplyScalar(1 / Math.max(d, 1e-4));
      return d - s.r;
    }
    _l.copy(p).sub(s.c).applyQuaternion(_q.copy(s.q).conjugate());
    const h = s.h;
    _c.set(Math.max(-h.x, Math.min(h.x, _l.x)), Math.max(-h.y, Math.min(h.y, _l.y)), Math.max(-h.z, Math.min(h.z, _l.z)));
    _c.subVectors(_l, _c); const d = _c.length();
    if (d > 1e-5) { if (n) n.copy(_c).multiplyScalar(1 / d).applyQuaternion(s.q); return d; }
    const dx = h.x - Math.abs(_l.x), dy = h.y - Math.abs(_l.y), dz = h.z - Math.abs(_l.z), m = Math.min(dx, dy, dz);
    if (n) { if (m === dx) n.set(Math.sign(_l.x) || 1, 0, 0); else if (m === dy) n.set(0, Math.sign(_l.y) || 1, 0); else n.set(0, 0, Math.sign(_l.z) || 1); n.applyQuaternion(s.q); }
    return -m;
  }
  private _n = new THREE.Vector3();
  query(p: THREE.Vector3, out: Hit) {
    const l = this.near(p); if (!l) return;
    for (const s of l) { const d = this.one(s, p, this._n); if (d < out.d) { out.d = d; out.n.copy(this._n); } }
  }
  dist(p: THREE.Vector3) {
    let m = 3.4; const l = this.near(p); if (!l) return m;
    for (const s of l) m = Math.min(m, this.one(s, p, null));
    return m;
  }
}
