import * as THREE from 'three';
import { v3 } from '../core/math';
import type { Body } from '../world/solids';
import type { Game } from './game';

/** Stevige delen per dier: midden, halve maten (in modelmaten), hoeveel het dier zelf wijkt, en hoe zacht het is. */
const PARTS: Record<string, { c: number[]; h: number[]; give: number; soft?: number }[]> = {
  manta: [{ c: [0, 0, 0.3], h: [1.0, 0.32, 1.35], give: 0.25 }, { c: [0, 0, 0], h: [2.7, 0.16, 0.8], give: 0.25 }],
  zeeschildpad: [{ c: [0, 0.08, 0.2], h: [0.62, 0.3, 0.95], give: 0.45 }], maanvis: [{ c: [0, 0, 0.1], h: [0.28, 1.1, 1.1], give: 0.45 }],
  hengelvis: [{ c: [0, 0, 0], h: [0.42, 0.45, 0.85], give: 0.6 }], echovis: [{ c: [0, 0, 0], h: [0.3, 0.3, 0.7], give: 0.75 }], dumbo: [{ c: [0, 0.05, 0], h: [0.42, 0.42, 0.4], give: 0.75, soft: 0.5 }], vampierinktvis: [{ c: [0, 0, -0.2], h: [0.5, 0.5, 0.7], give: 0.7, soft: 0.4 }],
  nautilus: [{ c: [0, -0.05, 0.1], h: [0.24, 0.42, 0.42], give: 0.7 }], tonoogvis: [{ c: [0, 0, 0], h: [0.18, 0.16, 0.55], give: 0.75 }], pissebed: [{ c: [0, 0.1, 0.05], h: [0.36, 0.18, 0.5], give: 0 }], murene: [{ c: [0, 0.05, 0.9], h: [0.14, 0.2, 0.5], give: 0 }],
  glasslang: [{ c: [0, 0, 1.6], h: [0.16, 0.2, 1.8], give: 0.5 }, { c: [0, 0, -1.8], h: [0.12, 0.14, 1.8], give: 0.5 }], pelikaanaal: [{ c: [0, 0, 0.4], h: [0.2, 0.26, 1.0], give: 0.7 }], riemvis: [{ c: [0, 0, 2.4], h: [0.14, 0.32, 2.6], give: 0.5 }, { c: [0, 0, -2.6], h: [0.1, 0.24, 2.6], give: 0.5 }],
  lantaarndrager: [{ c: [0, -0.1, 0.2], h: [2.0, 0.45, 1.3], give: 0.3, soft: 0.5 }], kroonwever: [{ c: [0, 1.1, 0], h: [0.95, 0.8, 0.95], give: 0.4, soft: 0.65 }], kamkwal: [{ c: [0, 0, 0], h: [0.3, 0.3, 0.4], give: 0.7, soft: 0.6 }], staatskwal: [{ c: [0, 0.4, 4.5], h: [0.8, 0.8, 4.2], give: 0.2, soft: 0.6 }, { c: [0, 0, -4.5], h: [0.8, 0.9, 5.2], give: 0.2, soft: 0.6 }],
};
const WHALE = [{ c: [0, 0.05, 1.6], h: [1.75, 1.7, 5.9] }, { c: [0, 0.15, -4.4], h: [0.95, 1.1, 4.0] }, { c: [3.9, -1.45, 1.6], h: [2.1, 0.22, 1.0] }, { c: [-3.9, -1.45, 1.6], h: [2.1, 0.22, 1.0] }];
const SHARK = [{ c: [0, 0, -0.6], h: [0.62, 0.7, 3.2] }], SQUID = [{ c: [0, 0, -3.2], h: [0.95, 0.95, 4.2] }], DOVER = [{ c: [0, 0.2, -0.6], h: [2.4, 2.0, 2.9] }, { c: [0, 0, -7], h: [1.3, 1.5, 4.6] }];

/** Zorgt dat grote dieren stevig zijn: elk beeld de plek, stand en snelheid van alles wat dichtbij is. */
export class Bodies {
  private pool = new Map<string, Body>(); private list: Body[] = [];
  private part(id: string, dt: number, pos: THREE.Vector3, q: THREE.Quaternion, s: number, c: number[], h: number[], give: number, soft: number, owner?: { pos: THREE.Vector3 }) {
    let b = this.pool.get(id); const at = v3(c[0], c[1], c[2]).multiplyScalar(s).applyQuaternion(q).add(pos); if (!b) this.pool.set(id, (b = { c: at.clone(), q: new THREE.Quaternion(), h: v3(), v: v3(), give, soft }));
    b.v.subVectors(at, b.c).multiplyScalar(1 / Math.max(dt, 1e-3)); if (b.v.lengthSq() > 1600) b.v.set(0, 0, 0); // net verplaatst of net in beeld
    b.c.copy(at); b.q.copy(q); b.h.set(h[0], h[1], h[2]).multiplyScalar(s); b.owner = owner; this.list.push(b);
  }
  update(dt: number, g: Game) {
    const p = g.p; this.list = []; g.w.solids.bodies = this.list; if (g.ending.on || p.mount) return; const P = p.pos;
    g.fauna.all.forEach((a, i) => { const l = PARTS[a.s.id]; if (!l || a.near > 16 || a.ridden || a.group.visible === false || (a.s.beh === 'burrow' && a.out < 0.5)) return; const s = a.group.scale.x; l.forEach((k, j) => this.part(i + '.' + j, dt, a.pos, a.quat, s, k.c, k.h, k.give, k.soft ?? 0, k.give > 0 ? a : undefined)); });
    const big = (n: string, on: boolean, pos: THREE.Vector3, q: THREE.Quaternion, l: { c: number[]; h: number[] }[], s = 1) => { if (on && pos.distanceTo(P) < 26) l.forEach((k, j) => this.part(n + j, dt, pos, q, s, k.c, k.h, 0, 0)); };
    const w = g.moments.whale; big('walvis', w.on && !w.ridden, w.pos, w.quat, WHALE);
    // aanvallen hebben hun eigen klap; daarbuiten zijn ook jagers gewoon van vlees
    big('haai', g.shark.group.visible && g.shark.state !== 'charge', g.shark.pos, g.shark.quat, SHARK); big('inktvis', g.squid.group.visible && g.squid.state !== 'lunge', g.squid.pos, g.squid.quat, SQUID, 0.92);
    const f = g.foe; big('dover', f.on && (f.state === 'daze' || f.state === 'shed' || f.state === 'tell'), f.body.pos, f.body.quat, DOVER);
    const c = g.colossus; if (c.group.visible && c.state !== 'charge' && c.pos.distanceTo(P) < 95) c.hull((i, pos, q, h) => { if (pos.distanceTo(P) < 14) this.part('slaper' + i, dt, pos, q, 1, [0, 0, 0], h, 0, 0); });
  }
}
