import { noise2, noise3, fbm2, smooth, lerp, smin, smax, clamp } from '../core/math';
import { C } from './layout';

/**
 * De vorm van de oceaan als afstandsveld: > 0 is water, < 0 is rots.
 * Zowel het zichtbare terrein als alle botsingen komen hieruit voort,
 * waardoor grotten, bogen en overhangen vanzelf kloppen.
 */

export function height(x: number, z: number) {
  // -- rifplateau --
  const mound = Math.exp(-((x - 5) ** 2 + (z - 18) ** 2) / 3200);
  let reef = -27 + fbm2(x * 0.012 + 5, z * 0.012, 3) * 17;
  reef += 8 * mound;
  reef -= 11 * Math.exp(-((x + 115) ** 2 + (z + 42) ** 2) / 4200);
  reef -= 9 * smooth(-50, -140, z);
  reef -= 16 * smooth(120, 260, z);
  const ridge = Math.max(0, noise2(x * 0.045, z * 0.045 + 40) - 0.05);
  reef += ridge * 11 * smooth(110, 40, Math.hypot(x - 10, z - 10));
  // vlak plein rond het eerste heiligdom
  const s1 = smooth(34, 16, Math.hypot(x, z + 142));
  reef = lerp(reef, -39, s1);
  reef = Math.min(reef, -8);

  const ez = -170 + noise2(x * 0.021, 3.3) * 10 + noise2(x * 0.007, 9.1) * 12 * smooth(10, 80, Math.abs(x));
  const t = smooth(ez + 6, ez - 24, z);
  if (t <= 0) return reef;

  // -- kloof --
  let floor = -150 + fbm2(x * 0.018, z * 0.018 + 90, 3) * 14;
  const s2 = smooth(60, 26, Math.hypot((x - 14) * 1.2, (z + 385) * 0.75));
  floor = lerp(floor, -150, s2);
  const side = smooth(132, 184, Math.abs(x + noise2(z * 0.02, 1.7) * 16));
  const fz = -424 + noise2(x * 0.03, 7.7) * 8;
  const far = smooth(fz + 6, fz - 20, z);
  const top = -34 + fbm2(x * 0.02, z * 0.02 + 33, 3) * 14;
  const canyon = lerp(floor, top, Math.max(side, far));
  return lerp(reef, canyon, t);
}

function abyssFloor(x: number, z: number) {
  let h = -396 + fbm2(x * 0.014 + 60, z * 0.014, 3) * 17;
  const rc = Math.hypot(x, z + 1015);
  h += 26 * smooth(140, 215, rc);
  // processieweg naar het hart
  const road = smooth(26, 11, Math.abs(x + Math.sin(z * 0.02) * 3)) * smooth(-870, -900, z);
  h = lerp(h, -397, road * 0.9);
  // geul naar de verborgen grot in de westwand
  h = lerp(h, -386.5, smooth(22, 10, Math.abs(z + 1000)) * smooth(-138, -164, x));
  // amfitheater: brede treden naar het diepste punt
  const r = Math.hypot(x, z - C.pit.z);
  if (r < 74) {
    const f = clamp((66 - r) / 46);
    const steps = 6, s = f * steps;
    const st = (Math.floor(s) + smooth(0.62, 1, s - Math.floor(s))) / steps;
    h = lerp(h, -397 - 44 * st, smooth(74, 62, r));
  }
  return h;
}

// ---- vormen ----
type Kind = 0 | 1 | 2 | 3;               // ellipsoïde, capsule (r1->r2), ring, kamer met vloer
interface Prim { k: Kind; a: number[]; b: number[]; r: number[]; s: number; n: number; c: [number, number, number]; R: number }

const prim = (k: Kind, a: number[], b: number[], r: number[], s: number, n = 0): Prim => {
  let c: [number, number, number], R: number;
  if (k === 1) {
    c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    R = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2 + Math.max(r[0], r[1]);
  } else if (k === 2) { c = [a[0], a[1], a[2]]; R = r[0] + r[1]; }
  else { c = [a[0], a[1], a[2]]; R = Math.max(r[0], r[1], r[2]); }
  return { k, a, b, r, s, n, c, R: R + s + n + 3 };
};
const ell = (x: number, y: number, z: number, rx: number, ry: number, rz: number, s = 5, n = 0) => prim(0, [x, y, z], [], [rx, ry, rz], s, n);
const cap = (a: number[], b: number[], r1: number, r2 = r1, s = 4, n = 0) => prim(1, a, b, [r1, r2], s, n);
/** Ring in het vlak loodrecht op de as (cos yaw, 0, sin yaw). */
const ring = (x: number, y: number, z: number, yaw: number, R: number, r: number, s = 4, n = 0) => prim(2, [x, y, z], [Math.cos(yaw), Math.sin(yaw)], [R, r], s, n);
const room = (x: number, y: number, z: number, rx: number, ry: number, rz: number, floorY: number, n = 3) => prim(3, [x, y, z], [floorY], [rx, ry, rz], 5, n);

function pd(p: Prim, x: number, y: number, z: number) {
  const a = p.a, r = p.r;
  if (p.k === 1) {
    const b = p.b, bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
    return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (r[0] + (r[1] - r[0]) * h);
  }
  if (p.k === 2) {
    const dx = x - a[0], dy = y - a[1], dz = z - a[2];
    const ax = dx * p.b[0] + dz * p.b[1];             // langs de as
    const ix = -dx * p.b[1] + dz * p.b[0];            // in het vlak
    const q = Math.hypot(ix, dy) - r[0];
    return Math.hypot(q, ax) - r[1];
  }
  const dx = x - a[0], dy = y - a[1], dz = z - a[2];
  const k0 = Math.hypot(dx / r[0], dy / r[1], dz / r[2]);
  const k1 = Math.hypot(dx / (r[0] * r[0]), dy / (r[1] * r[1]), dz / (r[2] * r[2]));
  const d = k1 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
  return p.k === 3 ? smax(d, p.b[0] - y, 7) : d;
}

/** Rots die wordt toegevoegd. */
const ADD: Prim[] = [
  // oriëntatiepunt zone 1: de grote koraalboog
  ring(38, -30, -80, Math.PI / 2 - 0.35, 20, 4.6, 6, 2),
  ell(18, -36, -74, 11, 12, 10, 6, 2), ell(58, -36, -88, 12, 13, 10, 6, 2),
  // koraaltorens
  cap([-28, -30, 34], [-25, -13, 32], 7, 3.4, 5, 1.6), cap([34, -28, 14], [36, -11, 12], 6.5, 3, 5, 1.6),
  cap([-14, -28, -28], [-15, -14, -29], 6, 3, 5, 1.6), cap([62, -32, -30], [60, -14, -32], 7.5, 3.4, 5, 1.6),
  cap([118, -32, 26], [116, -12, 24], 9, 3.6, 6, 2), cap([-60, -30, 78], [-62, -15, 78], 8, 3.5, 6, 2),
  cap([-150, -40, 20], [-148, -14, 18], 11, 5, 6, 2), cap([20, -38, -112], [22, -25, -113], 5, 2.4, 4, 1),
  cap([-52, -40, -118], [-50, -20, -120], 8, 3.6, 5, 1.6),
  // heuvel met grot
  ell(80, -32, 50, 31, 19, 25, 8, 2),
  // rand onder het rif (geheime richel)
  ell(64, -68, -184, 17, 7, 13, 4, 1),
  // wrakplateau
  ell(120, -122, -262, 64, 25, 46, 8, 3),
  // rotsnaalden en brug in de kloof
  cap([-66, -155, -246], [-62, -62, -250], 19, 5, 8, 4), cap([-30, -155, -345], [-34, -92, -342], 15, 4.5, 8, 3.5),
  cap([52, -155, -336], [55, -104, -340], 14, 4.5, 8, 3), cap([-108, -155, -372], [-104, -76, -376], 20, 6, 8, 4),
  cap([-62, -84, -250], [-150, -92, -262], 6, 9, 9, 3),
  cap([100, -155, -385], [104, -88, -388], 17, 5, 8, 3.5),
];

/** Water dat uit de rots wordt gesneden. */
const CUT: Prim[] = [
  // grot in de heuvel
  ell(82, -27, 50, 13, 7.5, 11, 3, 1), cap([80, -26, 50], [46, -20, 64], 6, 7, 3, 1),
  // zuidelijke doorkijk in de heuvel: daglicht in de grot
  cap([82, -22, 50], [88, -6, 40], 3.6, 4.6, 2, 0.5),
  // geheime grot in de kloofwand
  cap([-118, -106, -300], [-168, -106, -300], 8, 6.5, 4, 1.5), ell(-173, -106, -300, 15, 11, 14, 4, 2),
  // toegang tot middernacht
  cap([10, -141, -405], [10, -146, -434], 15, 13, 6, 2), cap([10, -146, -434], [5, -165, -455], 13, 11, 6, 2),
  cap([5, -165, -455], [-22, -190, -486], 11, 12, 6, 2),
  room(-30, -200, -515, 54, 25, 46, -214), 
  cap([-60, -198, -528], [-90, -194, -537], 6, 5, 3, 1), ell(-116, -188, -546, 17, 11, 14, 3, 2), cap([-90, -194, -537], [-112, -189, -545], 5, 5, 3, 1),
  cap([-8, -206, -545], [35, -223, -590], 10, 9.5, 5, 2), 
  room(70, -230, -640, 88, 36, 64, -252, 4),
  cap([8, -238, -650], [-60, -246, -662], 9.5, 9.5, 5, 2),
  room(-95, -248, -670, 56, 34, 50, -266, 3),
  cap([-95, -258, -706], [-80, -266, -738], 9, 9, 5, 2), cap([-80, -266, -738], [-40, -266, -764], 9, 10, 5, 2),
  cap([70, -246, -688], [55, -256, -718], 9.5, 9, 5, 2), cap([55, -256, -718], [28, -264, -752], 9, 10, 5, 2),
  room(-5, -266, -772, 56, 30, 42, -280, 3),
  cap([-5, -278, -800], [-5, -318, -832], 12, 12, 5, 2), cap([-5, -318, -832], [0, -338, -872], 12, 16, 6, 2),
  // de afgrond
  ell(C.abyss.x, C.abyss.y, C.abyss.z, 208, 88, 202, 8, 6),
  cap([-168, -380, -1000], [-208, -377, -1000], 7, 6.5, 3, 1), ell(-214, -376, -1000, 15, 10, 13, 3, 2),
];

/** Rots binnenin de grotten, ná het uitsnijden. */
const INNER: Prim[] = [
  // zuilen en druipstenen
  cap([-62, -222, -498], [-60, -172, -500], 5, 6.5, 6, 2), cap([2, -178, -528], [0, -199, -526], 6, 1.4, 4, 1),
  cap([-38, -176, -540], [-39, -198, -541], 5, 1.2, 4, 1), cap([-14, -216, -492], [-13, -207, -491], 4, 1.4, 3, 1),
  cap([118, -262, -612], [114, -194, -616], 9, 11, 8, 3), cap([24, -262, -676], [28, -196, -672], 7, 10, 8, 3), cap([96, -198, -662], [97, -224, -660], 8, 1.6, 5, 1.5),
  cap([50, -196, -606], [49, -219, -608], 7, 1.5, 5, 1.5),
  // schoorstenen
  cap([-112, -270, -684], [-110, -243, -683], 5, 2.6, 3, 1.2), cap([-84, -270, -690], [-85, -249, -690], 4.4, 2.2, 3, 1),
  cap([-122, -270, -654], [-121, -238, -655], 5.6, 2.8, 3, 1.2), cap([-74, -270, -650], [-75, -253, -650], 4, 2, 3, 1),
  cap([-100, -270, -662], [-100, -255, -662], 3.6, 1.9, 3, 1),
  // afgrond: rotsbogen en ribben
  ring(-110, -398, -1060, 0.6, 26, 5, 6, 2.5), cap([-128, -400, -930], [-120, -340, -936], 13, 4, 8, 3),
  cap([128, -400, -1050], [120, -345, -1045], 14, 4, 8, 3), cap([100, -400, -925], [104, -362, -922], 10, 3, 7, 2.5),
];

export interface FieldCtx { add: Prim[]; cut: Prim[]; inner: Prim[]; abyss: boolean; under: boolean }
const near = (p: Prim, x: number, y: number, z: number, R: number) => Math.hypot(p.c[0] - x, p.c[1] - y, p.c[2] - z) < p.R + R + 9;

/** Alleen de vormen die in de buurt van een bol (x,y,z,R) meetellen. */
export function context(x: number, y: number, z: number, R: number): FieldCtx {
  const f = (l: Prim[]) => l.filter((p) => near(p, x, y, z, R));
  return { add: f(ADD), cut: f(CUT), inner: f(INNER), abyss: y - R < -300 && z - R < -820, under: y + R < -170 };
}

/** hh = hoogte van het boventerrein, hs = 1/sqrt(1+helling²) zodat steile wanden echte afstanden geven. */
export function field(c: FieldCtx, x: number, y: number, z: number, hh: number, hs: number, ah: number) {
  let d: number;
  if (c.under) d = -30;
  else {
    d = (y - hh) * hs;
    if (z < -160 && y < -40 && d < 14 && d > -14) {
      const w = smooth(-40, -56, y) * smooth(-152, -138, y);
      if (w > 0) d += w * (noise3(x * 0.055, y * 0.05, z * 0.055) * 5.5 + Math.sin(y * 0.42 + noise2(x * 0.03, z * 0.03) * 5) * 1.1);
    }
  }
  for (const p of c.add) {
    let q = pd(p, x, y, z);
    if (p.n && q < 9) q += noise3(x * 0.12 + 7, y * 0.12, z * 0.12) * p.n;
    d = smin(d, q, p.s);
  }
  for (const p of c.cut) {
    let q = pd(p, x, y, z);
    if (p.n && q < 11 && q > -11) q += noise3(x * 0.075, y * 0.075 + 3, z * 0.075) * p.n;
    d = smax(d, -q, p.s);
  }
  if (c.abyss) d = smin(d, y - ah, 5);
  for (const p of c.inner) {
    let q = pd(p, x, y, z);
    if (p.n && q < 9) q += noise3(x * 0.12 + 7, y * 0.12, z * 0.12) * p.n;
    d = smin(d, q, p.s);
  }
  return d;
}
export { abyssFloor };
