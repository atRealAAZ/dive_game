import * as THREE from 'three';
import { Mesher, hex, mixRGB, mul, M4, type RGB, type Paint } from '../geo/mesher';
import { mat, type MatOpts } from '../render/materials';
import { clamp, noise2, noise3, rng, smooth, TAU, v3, type Rng } from '../core/math';
import type { Terrain } from './terrain';

type Kind = 'kelp' | 'grass' | 'branch' | 'brain' | 'fan' | 'table' | 'tubes' | 'anem' | 'pebble' | 'star' | 'whip' | 'gorg' | 'vase' | 'crin' | 'polyp' | 'cap' | 'worm' | 'thread' | 'crystal' | 'fern' | 'reed' | 'tree' | 'orbs' | 'dot';
interface Def { g: THREE.BufferGeometry[]; o: MatOpts; far: number }

/** Stevige soorten: hoe ver de botsvorm uitsteekt voorbij het drukste deel van de plant. De rest is zacht en buigt weg. */
const FIRM: Partial<Record<Kind, number>> = { branch: 1.3, brain: 1.3, table: 1.5, tubes: 1.2, fan: 1.25, gorg: 1.2, vase: 1.2, cap: 1.15, crystal: 1.2, pebble: 1.3, orbs: 1.2 };
/** Past een ronde vorm om een model: het midden en de halve maten van de middelste 80 procent. */
const fit = (g: THREE.BufferGeometry, k: number) => { const P = g.attributes.position, a = [0, 1, 2].map((d) => { const l = new Float32Array(P.count); for (let i = 0; i < P.count; i++) l[i] = P.getComponent(i, d); l.sort(); return [l[Math.floor(P.count * 0.1)], l[Math.floor(P.count * 0.9)]]; }); return { c: v3(...(a.map(([p, q]) => (p + q) / 2) as [number, number, number])), h: v3(...(a.map(([p, q]) => ((q - p) / 2) * k) as [number, number, number])) }; };

const HEAVY = new Set(['branch', 'brain', 'tubes', 'fan']);
const swayY = (h: number) => (p: THREE.Vector3) => clamp(p.y / h);
const grad = (a: number, b: number, g0 = 0, g1 = 0): Paint => (_u, v) => [mixRGB(hex(a), hex(b), v), g0 + (g1 - g0) * v];

function models(): Record<Kind, Def> {
  const R = rng(11);
  const one = (f: (m: Mesher, r: Rng) => void, n = 1) => Array.from({ length: n }, () => { const m = new Mesher(); f(m, R); return m.build(); });
  const tuft = (m: Mesher, r: Rng, n: number, h: number, w: number, spread: number, p: Paint, bend = 0.4, nv = 5) => {
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, d = r() * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, H = h * (0.6 + r() * 0.6), b = bend * H * (0.4 + r()), t = r() * TAU, ca = Math.cos(t) * w, sa = Math.sin(t) * w;
      m.grid(1, nv, (u, v, o) => { const s = (u - 0.5) * (1 - v * 0.85); o.set(x + ca * s + Math.cos(a) * b * v * v, H * v, z + sa * s + Math.sin(a) * b * v * v); }, { paint: p, sway: swayY(h) });
    }
  };
  const branch = (m: Mesher, r: Rng, p: THREE.Vector3, d: THREE.Vector3, l: number, rad: number, depth: number, H: number, c: Paint) => {
    const e = p.clone().addScaledVector(d, l), mid = p.clone().lerp(e, 0.5).add(v3((r() - 0.5) * l * 0.2, 0, (r() - 0.5) * l * 0.2));
    m.tube([p, mid, e], (v) => rad * (1 - v * 0.3) * (depth === 0 && v > 0.95 ? 0.4 : 1), { paint: (u) => c(u, clamp(e.y / H), p), sway: (q) => clamp(q.y / H) * 0.25 }, 5, 3);
    if (depth > 0) { const n = 2 + (r() > 0.45 ? 1 : 0); for (let i = 0; i < n; i++) branch(m, r, e, d.clone().add(v3((r() - 0.5) * 1.5, 0.15 + r() * 0.3, (r() - 0.5) * 1.5)).normalize(), l * (0.65 + r() * 0.25), rad * 0.68, depth - 1, H, c); }
  };
  return {
    kelp: { far: 999, o: { sway: [1.5, 0.22, 1.2], double: true }, g: one((m, r) => {
      const H = 18;
      for (let k = 0; k < 3; k++) {
        const x = (r() - 0.5) * 1.6, z = (r() - 0.5) * 1.6, h = H * (0.7 + r() * 0.35), tw = r() * 6;
        m.tube([v3(x, 0, z), v3(x + 0.2, h * 0.5, z), v3(x, h, z + 0.2)], () => 0.05, { paint: grad(0x5e5a24, 0x9a8f33), sway: swayY(H) }, 4, 8);
        for (let i = 2; i < 26; i++) {
          const y = (i / 26) * h, a = tw + i * 2.2, l = 1.5 + r() * 0.9, dx = Math.cos(a), dz = Math.sin(a), up = 0.25 + r() * 0.6;
          m.grid(1, 4, (u, v, o) => { const s = (u - 0.5) * 0.42 * Math.sin(Math.PI * clamp(v * 0.9 + 0.08)); o.set(x + dx * l * v - dz * s, y + l * up * v - v * v * 0.5, z + dz * l * v + dx * s); }, { paint: (_u, v) => [mixRGB(hex(0x7f7a2a), hex(i > 18 ? 0xe0c04a : 0xb3a63a), v * 0.8), 0.03 + (i / 26) * 0.05], sway: swayY(H) });
        }
      }
    }, 2) },
    grass: { far: 55, o: { sway: [0.32, 0.8, 0.7], double: true }, g: one((m, r) => tuft(m, r, 13, 1.3, 0.13, 0.75, grad(0x2f7a55, 0x9fcf6a, 0, 0.03)), 2) },
    branch: { far: 75, o: { sway: [0.05, 0.5, 0.12] }, g: one((m, r) => { for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(); branch(m, r, v3(Math.cos(a) * 0.15, -0.1, Math.sin(a) * 0.15), v3(Math.cos(a) * 0.7, 1, Math.sin(a) * 0.7).normalize(), 0.55, 0.11, 2, 1.9, (_u, v) => [mixRGB(mul(hex(0xffffff), 0.45), hex(0xffffff), v), 0.05 * v]); } }, 3) },
    brain: { far: 90, o: {}, g: one((m, r) => { const s = r() * 9; m.grid(40, 18, (u, v, o) => { const a = u * TAU, b = v * 1.75 - 0.18, e = 1 + 0.06 * Math.sin((a * 5 + Math.sin(b * 7 + s) * 2) * 2.2) + noise3(Math.cos(a) * 2 + s, b * 2, Math.sin(a) * 2) * 0.12; o.set(-Math.cos(a) * Math.cos(b) * e, Math.sin(b) * 0.78 * e, Math.sin(a) * Math.cos(b) * e); }, { paint: (u, v) => { const g = 0.5 + 0.5 * Math.sin((u * TAU * 5 + Math.sin((v * 1.75 - 0.18) * 7 + s) * 2) * 2.2); return [mul(hex(0xffffff), 0.5 + 0.5 * g)]; } }, true); }, 2) },
    fan: { far: 95, o: { sway: [0.28, 0.4, 0.4], double: true }, g: one((m, r) => {
      const rec = (x: number, y: number, a: number, l: number, w: number, d: number) => { const x2 = x + Math.sin(a) * l, y2 = y + Math.cos(a) * l, Z = (q: number, h: number) => Math.sin(q * 1.4) * 0.12 + Math.sin(h * 2.3 + q) * 0.07; if (d > 0 || Mesher.lod === 1) m.tube([v3(x, y, Z(x, y)), v3(x2, y2, Z(x2, y2))], (v) => w * (0.42 - 0.1 * v), { paint: [1, 1, 1], sway: swayY(3), glow: 0.04 }, 3, 1); if (d > 0) for (const s of [-1, 1, ...(r() > 0.4 ? [0.1] : [])]) rec(x2, y2, a + s * (0.35 + r() * 0.3), l * (0.72 + r() * 0.16), w * 0.72, d - 1); };
      rec(0, -0.1, 0, 0.55, 0.13, 5);
    }, 2) },
    table: { far: 95, o: {}, g: one((m, r) => { m.tube([v3(0, -0.2, 0), v3(0.05, 0.7, 0)], (v) => 0.26 - 0.08 * v, { paint: [0.45, 0.45, 0.45] }, 8, 3); const s = r() * 9; for (const [y, q] of [[0.7, 1.5], [1.05, 0.95]]) m.grid(22, 5, (u, v, o) => { const a = -u * TAU, e = q * (1 + noise2(Math.cos(a) * 1.5 + s, Math.sin(a) * 1.5 + y) * 0.35) * Math.sin(v * Math.PI * 0.5), t = v; o.set(Math.cos(a) * e, y + 0.18 * e * e / q - 0.02, Math.sin(a) * e); void t; }, { paint: (_u, v) => [mul([1, 1, 1], 0.55 + 0.45 * v), v > 0.9 ? 0.1 : 0] }, true); }, 2) },
    tubes: { far: 75, o: { double: true }, g: one((m, r) => { for (let i = 0; i < 6; i++) { const a = r() * TAU, d = r() * 0.5, h = 0.7 + r() * 1.3, x = Math.cos(a) * d, z = Math.sin(a) * d, w = 0.13 + r() * 0.09; m.tube([v3(x * 0.8, -0.6, z * 0.8), v3(x * 1.4, h * 0.5, z * 1.4), v3(x * 1.7, h, z * 1.7)], (v) => w * (0.75 + 0.45 * v), { paint: (_u, v) => [mul([1, 1, 1], 0.45 + 0.55 * v), v > 0.93 ? 0.15 : 0.0] }, 9, 6); } }, 2) },
    anem: { far: 55, o: { sway: [0.22, 1.4, 0.5] }, g: one((m, r) => { m.ball(0, 0.12, 0, [0.55, 0.3, 0.55], { paint: [0.6, 0.4, 0.45], sway: () => 0 }, 12, 6); for (let i = 0; i < 32; i++) { const a = i * 2.4, d = 0.108 * Math.sqrt(i), x = Math.cos(a) * d, z = Math.sin(a) * d, l = 0.75 + r() * 0.25; m.tube([v3(x, 0.25, z), v3(x * 1.35, 0.3 + l * 0.5, z * 1.35), v3(x * 1.7, 0.3 + l * (1 - d * 0.35), z * 1.7)], (v) => 0.045 * (v > 0.85 ? 1.25 : 1), { paint: (_u, v) => [v > 0.85 ? [1, 1, 1] : mul([1, 1, 1], 0.55 + 0.3 * v), v > 0.85 ? 0.25 : 0.02], sway: swayY(1.2) }, 4, 4); } }) },
    pebble: { far: 60, o: { stone: true }, g: one((m, r) => { const s = r() * 50; m.grid(9, 6, (u, v, o) => { const a = u * TAU, b = (v - 0.5) * Math.PI, e = 1 + noise3(Math.cos(a) + s, Math.sin(b) * 1.4, Math.sin(a) + s) * 0.5; o.set(-Math.cos(a) * Math.cos(b) * e, Math.sin(b) * 0.6 * e, Math.sin(a) * Math.cos(b) * e); }, { paint: [1, 1, 1] }, true); }, 3) },
    star: { far: 40, o: {}, g: one((m) => m.grid(20, 4, (u, v, o) => { const a = -u * TAU, e = v * (0.16 + 0.3 * Math.pow(0.5 + 0.5 * Math.cos(a * 5), 2)); o.set(Math.cos(a) * e, 0.07 * (1 - v * v), Math.sin(a) * e); }, { paint: (_u, v) => [mul([1, 1, 1], 0.7 + 0.3 * v)] }, true)) },
    whip: { far: 110, o: { sway: [0.5, 0.35, 0.8] }, g: one((m, r) => { for (let i = 0; i < 4; i++) { const h = 2.6 + r() * 3, a = r() * TAU, q = r() * 0.6; m.tube(Array.from({ length: 7 }, (_, k) => { const t = k / 6, s = t * t * 1.3; return v3(Math.cos(a + t * 3) * (q + s * 0.4), t * h, Math.sin(a + t * 3) * (q + s * 0.4)); }), (v) => 0.05 * (1 - v * 0.6), { paint: grad(0x8a4a5a, 0xf0b0a0, 0.02, 0.12), sway: swayY(5) }, 5, 16); } }, 2) },
    gorg: { far: 120, o: { sway: [0.35, 0.3, 0.6], double: true }, g: one((m, r) => { const rec = (x: number, y: number, a: number, l: number, w: number, d: number) => { const x2 = x + Math.sin(a) * l, y2 = y + Math.cos(a) * l; const Z = (q: number, h: number) => Math.sin(q) * 0.25 + Math.sin(h * 1.3 + q) * 0.12; if (d > 0 || Mesher.lod === 1) m.tube([v3(x, y, Z(x, y)), v3(x2, y2, Z(x2, y2))], (v) => w * (0.42 - 0.1 * v), { paint: mixRGB([0.4, 0.4, 0.5], [1, 1, 1], clamp(y2 / 6)), sway: swayY(6), glow: 0.05 + 0.1 * clamp(y2 / 6) }, 3, 1); if (d > 0) for (const s of [-1, 1]) rec(x2, y2, a + s * (0.22 + r() * 0.4), l * (0.74 + r() * 0.18), w * 0.7, d - 1); }; rec(0, -0.2, 0, 1.3, 0.22, 6); }, 2) },
    vase: { far: 110, o: { double: true }, g: one((m, r) => { for (let i = 0; i < 3; i++) { const x = (r() - 0.5) * 1.4, z = (r() - 0.5) * 1.4, h = 1.4 + r() * 1.4; m.tube([v3(x, -0.1, z), v3(x, h * 0.5, z), v3(x * 1.2, h, z * 1.2)], (v) => 0.12 + 0.42 * Math.pow(v, 0.7) - 0.18 * smooth(0.7, 1, v), { paint: (u, v) => [mul([1, 1, 1], 0.55 + 0.45 * (Math.sin(u * 50) * Math.sin(v * 30) > 0 ? 1 : 0)), 0.06 + 0.1 * v] }, 14, 10); } }) },
    crin: { far: 70, o: { sway: [0.18, 1.1, 0.7], double: true }, g: one((m) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, dx = Math.cos(a), dz = Math.sin(a); m.grid(1, 7, (u, v, o) => { const s = (u - 0.5) * 0.22 * Math.sin(v * 3.1 + 0.05), l = 1.1; o.set(dx * l * Math.sin(v * 1.9) * 0.9 - dz * s, l * (v * 0.9 + 0.3 * v * v), dz * l * Math.sin(v * 1.9) * 0.9 + dx * s); }, { paint: (_u, v) => [mul([1, 1, 1], 0.4 + 0.6 * (Math.floor(v * 7) % 2)), 0.05], sway: swayY(1.3) }); } }) },
    polyp: { far: 60, o: { sway: [0.16, 0.9, 0.5] }, g: one((m, r) => { for (let i = 0; i < 7; i++) { const a = r() * TAU, d = r() * 0.6, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.4 + r() * 1.1, e = v3(x * 1.4, h, z * 1.4); m.tube([v3(x, -0.05, z), v3(x * 1.1, h * 0.6, z * 1.1), e], (v) => 0.035 * (1 - v * 0.4), { paint: grad(0x24505a, 0x5a9a9a, 0, 0.2), sway: swayY(1.5) }, 3, 4); m.ball(e.x, e.y + 0.04, e.z, [0.09, 0.12, 0.09], { paint: [1, 1, 1], glow: 0.75, sway: () => clamp(h / 1.5) }, 7, 4); } }, 3) },
    cap: { far: 75, o: { sway: [0.06, 0.6, 0.2], double: true }, g: one((m, r) => { for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 1.5, z = (r() - 0.5) * 1.5, h = 0.5 + r() * 1.7, q = 0.35 + r() * 0.5; m.tube([v3(x, -0.1, z), v3(x + 0.08, h * 0.6, z), v3(x, h, z)], (v) => 0.08 - 0.03 * v, { paint: [0.25, 0.4, 0.45], sway: swayY(2.2), glow: 0.05 }, 6, 5); m.grid(20, 5, (u, v, o) => { const a = -u * TAU, e = q * Math.sin(v * 1.75); o.set(x + Math.cos(a) * e, h + q * 0.45 * Math.cos(v * 1.75), z + Math.sin(a) * e); }, { paint: (u, v) => [mul([1, 1, 1], 0.35 + 0.65 * v), 0.12 + 0.75 * smooth(0.6, 0.95, v) * (0.6 + 0.4 * Math.sin(u * TAU * 8))], sway: () => clamp(h / 2.2) }, true); } }, 3) },
    worm: { far: 75, o: { sway: [0.10, 0.9, 0.3] }, g: one((m, r) => { for (let i = 0; i < 9; i++) { const a = r() * TAU, d = r() * 0.8, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 1 + r() * 2.2, e = v3(x * 1.35, h, z * 1.35); m.tube([v3(x, -0.1, z), v3(x * 1.15 + r() * 0.1, h * 0.5, z * 1.15), e], () => 0.075, { paint: grad(0xb9b2a0, 0xf0ead8), sway: swayY(3.2) }, 5, 4); m.ball(e.x, e.y + 0.16, e.z, [0.11, 0.26, 0.11], { paint: 0xe0503a, glow: 0.12, sway: () => clamp(h / 3.2) }, 7, 5); } }, 2) },
    thread: { far: 80, o: { sway: [0.5, 0.25, 0.8] }, g: one((m, r) => { for (let i = 0; i < 7; i++) { const x = (r() - 0.5) * 2.6, z = (r() - 0.5) * 2.6, l = 1.5 + r() * 4.5; m.tube([v3(x, 0.2, z), v3(x, -l * 0.5, z), v3(x + 0.1, -l, z)], () => 0.014, { paint: [0.5, 0.8, 0.9], glow: 0.18, sway: (p) => clamp(-p.y / 6) }, 3, 6); for (let k = 1; k <= 5; k++) m.ball(x + 0.02 * k, -l * (k / 5), z, 0.035 + 0.02 * (k === 5 ? 1.6 : 0.4), { paint: [1, 1, 1], glow: 1, sway: () => clamp((l * k) / 5 / 6) }, 5, 4); } }, 2) },
    crystal: { far: 90, o: { shiny: true }, g: one((m, r) => { for (let i = 0; i < 6; i++) { const d = v3((r() - 0.5) * 1.3, 0.6 + r(), (r() - 0.5) * 1.3).normalize(), l = 0.6 + r() * 1.7, w = 0.1 + r() * 0.14; m.tube([v3(0, -0.15, 0).addScaledVector(d, 0), v3(0, 0, 0).addScaledVector(d, l)], (v) => (v < 0.78 ? w * (0.8 + 0.25 * v) : w * 4.4 * (1 - v)), { paint: (_u, v) => [mul([1, 1, 1], 0.5 + v * 0.5), 0.12 + 0.35 * v] }, 5, 9); } }, 2) },
    fern: { far: 110, o: { sway: [0.35, 0.3, 1.0], double: true }, g: one((m, r) => { for (let k = 0; k < 3; k++) { const a0 = r() * TAU, H = 3 + r() * 3.5; const pts = Array.from({ length: 26 }, (_, i) => { const t = i / 25, q = t < 0.6 ? 0 : (t - 0.6) / 0.4, R0 = 0.85 * (1 - q * 0.82), an = q * 7.5; const x = t < 0.6 ? t * 0.9 : 0.54 + 0.85 - Math.cos(an) * R0, y = t < 0.6 ? (t / 0.6) * H : H + Math.sin(an) * R0; return v3(Math.cos(a0) * x, y, Math.sin(a0) * x); }); m.tube(pts, (v) => 0.1 * (1 - v * 0.7), { paint: (_u, v) => [mixRGB([0.3, 0.25, 0.5], [1, 1, 1], v), 0.05 + 0.7 * smooth(0.45, 1, v)], sway: swayY(6.5) }, 5, 30); } }, 2) },
    reed: { far: 100, o: { sway: [0.7, 0.25, 1.4], double: true }, g: one((m, r) => { for (let i = 0; i < 8; i++) { const a = r() * TAU, d = r() * 1.0, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 2 + r() * 4; m.tube([v3(x, -0.1, z), v3(x * 1.1, h * 0.5, z * 1.1), v3(x * 1.4, h, z * 1.4)], (v) => 0.045 * (1 - v * 0.6), { paint: (_u, v) => [mixRGB([0.25, 0.3, 0.55], [1, 1, 1], v * v), 0.03 + 0.5 * v * v], sway: swayY(6) }, 3, 6); m.ball(x * 1.4, h, z * 1.4, [0.07, 0.28, 0.07], { paint: [1, 1, 1], glow: 0.8, sway: () => clamp(h / 6) }, 5, 4); } }, 2) },
    tree: { far: 999, o: { sway: [0.9, 0.12, 0.6], double: true }, g: one((m, r) => {
      const H = 14; m.tube([v3(0, -0.6, 0), v3(0.5, 4, 0.2), v3(-0.3, 9, 0.3), v3(0.1, 13, 0)], (v) => 0.55 * (1 - v * 0.75) + 0.25 * Math.pow(1 - v, 8), { paint: (u, v) => [mixRGB([0.2, 0.17, 0.4], [0.55, 0.5, 0.85], v), 0.02 + 0.16 * (Math.sin(v * 40 + u * TAU) > 0.85 ? 1 : 0)], sway: swayY(H) }, 9, 22);
      for (let i = 0; i < 15; i++) { const a = i * 2.4, y = 13 - i * 0.13, l = 3 + r() * 2.6; const e = v3(Math.cos(a) * l, y - 1.6 - r() * 3.6, Math.sin(a) * l); m.tube([v3(0.1, y, 0), v3(Math.cos(a) * l * 0.6, y + 1.2, Math.sin(a) * l * 0.6), e], (v) => 0.09 * (1 - v * 0.7), { paint: (_u, v) => [mixRGB([0.5, 0.45, 0.8], [1, 1, 1], v), 0.03 + 0.22 * v], sway: swayY(H) }, 4, 7); m.ball(e.x, e.y - 0.3, e.z, [0.2, 0.36, 0.2], { paint: [1, 1, 1], glow: 0.7, sway: () => 0.95 }, 7, 5); }
    }, 2) },
    orbs: { far: 80, o: {}, g: one((m, r) => { for (let i = 0; i < 7; i++) { const s = 0.12 + r() * 0.34, a = r() * TAU, d = r() * 0.8; m.ball(Math.cos(a) * d, s * 0.7, Math.sin(a) * d, s, { paint: (_u, v) => [mixRGB([0.4, 0.3, 0.6], [1, 1, 1], v), 0.12 + 0.6 * smooth(0.45, 1, v)] }, 12, 8); } }, 2) },
    dot: { far: 170, o: {}, g: one((m) => m.ball(0, 0, 0, 0.16, { paint: [1, 1, 1], glow: 1.6 }, 5, 4)) },
  };
}

const pal = (...h: number[]) => h.map((x) => hex(x));
const CORAL = pal(0xff7f6b, 0xffa94d, 0xf46fa0, 0xb067d8, 0xffd36b, 0x6fd0c0, 0xe85d75, 0xf7efe0);
const FANS = pal(0x9a4fd0, 0xf0508a, 0xffb347, 0xd84a4a), SPONGE = pal(0xffb23e, 0xc46bff, 0xff7a5c, 0x74c7e8), ANEM = pal(0xf3a0c0, 0xc9f0a0, 0xffd9a0, 0xb8a0f0);
const GORG = pal(0x6a7fe0, 0x9a6fd0, 0x4fb0d0), PALE = pal(0x9fb4c8, 0x8aa6c4, 0xb0a8a0), GLOW3 = pal(0x35f0c8, 0x3fb0ff, 0x7dffb0), CAPS = pal(0x38e6d0, 0x5a9cff, 0x2fd890);
const GLOW4 = pal(0xff6fd0, 0x6fd8ff, 0xffd27a, 0xb58cff), CRY = pal(0x7fd8ff, 0xa0a8ff, 0x80ffd8);

export interface Clear { x: number; y: number; z: number; r: number }
interface Item { k: Kind; v: number; m: THREE.Matrix4; c: RGB; p: number }

export class Flora {
  group = new THREE.Group();
  private sets: { k: string; cast: boolean; mesh: THREE.InstancedMesh; low: THREE.InstancedMesh; near: number; far: number; c: THREE.Vector3; r: number }[] = [];
  count = 0; anemones: THREE.Vector3[] = [];

  constructor(world: Terrain, clear: Clear[]) {
    const defs = models(); Mesher.lod = 0.5; const low = models(); Mesher.lod = 1; const r = rng(2024), items = new Map<string, Item[]>(), fits = new Map<string, { c: THREE.Vector3; h: THREE.Vector3 }>();
    const P = v3(), N = v3(), Q = new THREE.Quaternion(), Y = v3(0, 1, 0), S = v3(), T = v3();
    const put = (k: Kind, s: number, align: number, c: RGB, ds = 0.35, sink = 0.05, jit = 0.9) => {
      for (const q of clear) if (Math.hypot(q.x - P.x, q.z - P.z) < q.r && Math.abs(q.y - P.y) < q.r + 6) return;
      const sc = s * (1 - ds + r() * ds * 2);
      T.copy(Y).lerp(N, align).normalize(); if (align < 0) T.set(0, 1, 0);
      Q.setFromUnitVectors(Y, T).multiply(new THREE.Quaternion().setFromAxisAngle(Y, r() * TAU));
      const p = P.clone().addScaledVector(N, -sink * sc); p.x += (r() - 0.5) * 2 * jit * N.y; p.z += (r() - 0.5) * 2 * jit * N.y;
      const v = Math.floor(r() * defs[k].g.length), b = 0.85 + r() * 0.3;
      const C = HEAVY.has(k) ? 38 : 72, id = `${k}|${v}|${Math.floor(p.x / C)}|${Math.floor(p.y / 90)}|${Math.floor(p.z / C)}`;   // zware soorten in kleinere vakken: dan is alleen vlakbij alles tot in detail
      let l = items.get(id); if (!l) items.set(id, (l = []));
      l.push({ k, v, m: new THREE.Matrix4().compose(p, Q, S.set(sc, sc, sc)), c: mul(c, b), p: r() * TAU });
      if (k === 'anem') this.anemones.push(p);
      const firm = FIRM[k]; if (firm) { let e = fits.get(k + v); if (!e) fits.set(k + v, (e = fit(defs[k].g[v], firm))); world.solids.blob(e.c.clone().multiplyScalar(sc).applyQuaternion(Q).add(p), Q, e.h.clone().multiplyScalar(sc)); }
      if (k === 'tree') world.colliders.capsule(p, p.clone().add(v3(0, 13 * sc, 0)), 0.45 * sc);
    };
    const pick = (a: RGB[], q = r()) => a[Math.min(a.length - 1, Math.floor(q * a.length))];
    for (const g of world.points()) {
      const pos = g.attributes.position.array, nor = g.attributes.normal.array, ao = g.attributes.aAO.array;
      for (let i = 0; i < pos.length / 3; i++) {
        P.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); N.set(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
        const { x, y, z } = P, up = N.y, q = r(), n1 = noise2(x * 0.045 + 3, z * 0.045), n2 = noise2(x * 0.03 - 20, z * 0.03 + 7), sky = ao[i * 2 + 1];
        if (y > -47 && z > -172) {
          if (Math.abs(x) > 235 || z > 215) continue;
          const kelpD = Math.max(smooth(62, 34, Math.hypot(x + 112, z + 42)), smooth(34, 18, Math.hypot(x - 128, z + 88)));
          const rich = smooth(130, 40, Math.hypot(x - 8, z - 8)) * 0.75 + smooth(46, 16, Math.hypot(x - 38, z + 80)) * 0.7 + 0.16;
          if (sky < 0.12) { if (up > 0.4 && q < 0.05) put('polyp', 0.8, 0.3, pick(GLOW3)); continue; }
          if (kelpD > 0.05 && up > 0.6) { if (q < 0.15 * kelpD) put('kelp', 0.95, 0, [1, 1, 1], 0.28, 0.02); else if (q < 0.4) put('grass', 1.2, 0.3, [0.8, 1, 0.7]); else if (q < 0.43) put('fan', 1, 0.2, pick(FANS)); continue; }
          if (n1 > 0.02 && r() < rich * 1.25) {
            if (up > 0.45) {
              const c = clamp(n2 * 0.5 + 0.5 + (r() - 0.5) * 0.5, 0, 0.999);
              if (q < 0.25) put('branch', 1.15, 0.5, pick(CORAL, c)); else if (q < 0.35) put('brain', 1.0, 0.6, pick(CORAL, 1 - c), 0.55, 0.15); else if (q < 0.44) put('table', 1.1, 0.4, pick(CORAL, c)); else if (q < 0.54) put('tubes', 1.1, 0.5, pick(SPONGE)); else if (q < 0.61) put('fan', 1.15, 0.35, pick(FANS)); else if (q < 0.645) put('anem', 1.3, 0.6, pick(ANEM)); else if (q < 0.70) put('pebble', 0.6, 0.5, [0.55, 0.42, 0.38]); else if (q < 0.715) put('star', 1, 1, pick(CORAL, 0.05));
            } else if (up > -0.3 && q < 0.3) put(q < 0.14 ? 'fan' : q < 0.25 ? 'tubes' : 'branch', 1.0, 0.85, pick(q < 0.14 ? FANS : SPONGE));
          } else if (up > 0.8) { if (n2 > 0.12 && q < 0.5) put('grass', 0.95, 0.4, [1, 1, 1]); else if (q < 0.012) put('pebble', 0.7, 0.5, [0.62, 0.5, 0.4], 0.6); else if (q < 0.016) put('star', 1, 1, pick(CORAL)); else if (q < 0.022) put('brain', 0.8, 0.6, pick(CORAL)); }
        } else if (y > -158) {
          if (Math.abs(x) > 200 && y > -60) continue;
          const shelf = up > 0.55;
          if (y > -90 && z > -215) { if (q < 0.14) put(q < 0.06 ? 'fan' : q < 0.1 ? 'gorg' : 'whip', q < 0.06 ? 1.4 : 0.8, 0.7, pick(q < 0.06 ? FANS : GORG)); }
          else if (shelf) { if (n1 > 0.1 && q < 0.10) put(q < 0.04 ? 'whip' : q < 0.07 ? 'gorg' : q < 0.085 ? 'vase' : 'crin', 1.1, 0.2, pick(q < 0.04 || q > 0.07 ? PALE : GORG)); else if (q < 0.02) put('pebble', 0.9, 0.5, [0.35, 0.45, 0.55], 0.6); else if (q < 0.026) put('crin', 1, 0.5, pick(SPONGE)); }
          else if (up > -0.25 && q < 0.02) put(q < 0.013 ? 'gorg' : 'whip', 1.0, 0.75, pick(GORG), 0.4, 0.12);
        } else if (y > -300 && z > -835) {
          const vent = smooth(62, 30, Math.hypot(x + 98, z + 670)) * (y < -235 ? 1 : 0);
          if (up > 0.5) { if (vent > 0.2) { if (q < 0.17 * vent) put('worm', 0.95, 0.2, [1, 1, 1]); else if (q < 0.21) put('pebble', 0.7, 0.4, [0.35, 0.25, 0.22], 0.6); } else if (n1 > -0.05 && q < 0.30) put(q < 0.15 ? 'polyp' : q < 0.25 ? 'cap' : 'crystal', q < 0.25 ? 1.1 : 0.8, 0.4, pick(q < 0.15 ? GLOW3 : q < 0.25 ? CAPS : CRY, clamp(n2 + 0.5 + (r() - 0.5) * 0.4, 0, 0.99)), 0.45); else if (q < 0.03) put('pebble', 0.8, 0.4, [0.25, 0.3, 0.4], 0.6); }
          else if (up < -0.35) { if (q < 0.10 && n1 > -0.25) put('thread', 0.9, -1, pick(GLOW3)); }
          else if (q < 0.055) put(q < 0.035 ? 'cap' : 'crystal', 0.8, 0.85, pick(q < 0.035 ? CAPS : CRY));
        } else {
          if (up < -0.1) { if (q < 0.085) put('dot', 1, 0, pick(GLOW4, r() * 0.99), 0.6); }
          else if (up > 0.6) {
            const road = Math.abs(x) < 13 && z < -880, pit = Math.hypot(x, z + 1100) < 30;
            const forest = smooth(70, 30, Math.hypot(x + 92, z + 965)) + smooth(44, 20, Math.hypot(x - 118, z + 1000)) * 0.8;
            if (road || pit) { if (q < 0.02) put('orbs', 0.6, 0.4, pick(GLOW4)); }
            else if (forest > 0.1 && q < 0.013 * forest) put('tree', 1.1, 0, pick(GLOW4, clamp(n2 * 1.5 + 0.5 + (r() - 0.5) * 0.5, 0, 0.99)), 0.35);
            else if (n1 > 0 && q < 0.17) put(q < 0.07 ? 'reed' : q < 0.13 ? 'fern' : 'orbs', 1, 0.15, pick(GLOW4, clamp(n2 * 1.2 + 0.5 + (r() - 0.5) * 0.3, 0, 0.99)));
            else if (q < 0.02) put('orbs', 1.2, 0.5, pick(GLOW4));
          } else if (q < 0.05) put(q < 0.03 ? 'orbs' : 'fern', 0.9, 0.7, pick(GLOW4));
        }
      }
    }
    const mats = new Map<Kind, THREE.Material>();
    for (const [id, l] of items) {
      const [k, v] = id.split('|') as [Kind, string], d = defs[k], src = d.g[+v];
      const g = new THREE.BufferGeometry(); for (const n in src.attributes) g.setAttribute(n, src.attributes[n]); g.setIndex(src.index);
      const c = new Float32Array(l.length * 3), ph = new Float32Array(l.length * 2);
      let m = mats.get(k); if (!m) mats.set(k, (m = mat({ ...d.o, inst: true })));
      const im = new THREE.InstancedMesh(g, m, l.length);
      l.forEach((it, i) => { im.setMatrixAt(i, it.m); c.set(it.c, i * 3); ph[i * 2] = it.p; ph[i * 2 + 1] = 1; });
      g.setAttribute('aICol', new THREE.InstancedBufferAttribute(c, 3)); g.setAttribute('aIPh', new THREE.InstancedBufferAttribute(ph, 2));
      im.computeBoundingSphere(); im.matrixAutoUpdate = false; this.group.add(im);
      // zelfde planten met minder driehoeken voor verderop
      const ls = low[k].g[+v], lg = new THREE.BufferGeometry(); for (const n in ls.attributes) lg.setAttribute(n, ls.attributes[n]); lg.setIndex(ls.index); lg.setAttribute('aICol', g.attributes.aICol); lg.setAttribute('aIPh', g.attributes.aIPh);
      const lm = new THREE.InstancedMesh(lg, m, l.length); lm.instanceMatrix = im.instanceMatrix; lm.boundingSphere = im.boundingSphere; lm.matrixAutoUpdate = false; lm.visible = false; this.group.add(lm);
      this.sets.push({ k, cast: !['grass', 'pebble', 'star', 'dot', 'thread', 'polyp'].includes(k), mesh: im, low: lm, near: k === 'cap' || k === 'fern' || k === 'tree' ? 22 : k === 'pebble' ? 15 : k === 'brain' || k === 'tubes' || k === 'vase' ? 11 : 7, far: d.far, c: im.boundingSphere!.center, r: im.boundingSphere!.radius }); this.count += l.length;
    }
  }
  /** Voor de schaduwkaart: alleen de eenvoudige planten, en alleen in de buurt. */
  casters() { return this.sets.filter((s) => s.cast).map((s) => s.low); }
  shadow(on: boolean, p: THREE.Vector3, r: number) { for (const s of this.sets) { if (on) { this.keep.push(s.low.visible); s.low.visible = s.cast && s.c.distanceTo(p) - s.r < r; } else s.low.visible = this.keep.shift()!; } }
  private keep: boolean[] = [];
  cull(cam: THREE.Vector3, far: number, q = 1) { for (const s of this.sets) { const d = s.c.distanceTo(cam) - s.r, on = d < Math.min(far * 0.92, s.far * q), near = d < s.near * q; s.mesh.visible = on && near; s.low.visible = on && !near; } }
}
void M4;
