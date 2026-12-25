import * as THREE from 'three';
import { Mesher, hex, mixRGB, mul, M4, type Def, type Paint, type RGB } from '../geo/mesher';
import { asset } from '../render/assets';
import type { MatOpts } from '../render/materials';
import { clamp, lerp, noise3, rng, smooth, TAU, v3 } from '../core/math';

export interface Model { geo: THREE.BufferGeometry; o: MatOpts; jelly?: THREE.BufferGeometry; jo?: MatOpts; size: number }
const cos = Math.cos, sin = Math.sin;
/** Buigfactor: neus stil, staart zwaait. */
const bend = (z0: number, L: number, pw = 1.5): Def => (p) => [Math.pow(clamp((z0 - p.z) / L), pw), 0, 0];
const up = (u: number) => cos(u * TAU);                       // 1 = rug, -1 = buik
const band = (v: number, c: number, w: number, s = 0.012) => smooth(c - w - s, c - w, v) * (1 - smooth(c + w, c + w + s, v));

/** Huid per soort: [fijnheid, 1 = schubben of 2 = poriën en vlekken]. */
export const SKIN: Record<string, [number, number]> = {
  clownvis: [44, 1], doktersvis: [48, 1], wimpelvis: [46, 1], zeeschildpad: [11, 2], manta: [7, 2], zeepaardje: [16, 2], murene: [13, 2], maanvis: [8, 2], bijlvis: [50, 1], nautilus: [10, 2], tonoogvis: [34, 1], riemvis: [15, 2], hengelvis: [15, 2],
  vampierinktvis: [12, 2], pelikaanaal: [9, 2], pissebed: [14, 2], lantaarndrager: [9, 2], echovis: [30, 1], witpunthaai: [6, 2], reuzeninktvis: [5, 2], bultrug: [2.4, 2],
};
/** Model uit Blender (blender/dieren): vorm, texturen en zwembeweging liggen vast in het bestand. */
const blend = (n: string, o: MatOpts, size: number): Model => { const a = asset(n); return { geo: a.geo, o: { ...o, tex: a.tex }, size }; };
export const MODELS: Record<string, () => Model> = {
  /** Wat er van de Dover overblijft: een bleek visje van niets, met veel te grote ogen. */
  dover() {
    const m = new Mesher(), d = bend(0.12, 0.42), A = hex(0xf6e6d8), B = hex(0xe9b8b0);
    m.body([[0.17, 0.02, 0.03, 0.03], [0.12, 0.062, 0.07, 0.066], [0.04, 0.066, 0.078, 0.074], [-0.07, 0.036, 0.05, 0.046], [-0.17, 0.014, 0.026, 0.024], [-0.21, 0.006, 0.02, 0.02]], { paint: (_u, v, p) => [mixRGB(A, B, clamp(noise3(p.x * 14, p.y * 14, p.z * 9) * 0.5 + v * 0.35)), 0.22], def: d }, 16, 22);
    const f: { paint: Paint; def: Def } = { paint: (_u, v) => [mixRGB(B, hex(0xffffff), v), 0.22 + v * 0.3], def: d }; m.fin([0, 0.05, 0.03], [0, 0.03, -0.08], [0, 0.12, -0.03], [0, 0.08, -0.12], f, 5, 4); for (const s of [1, -1]) { m.fin([0, 0, -0.19], [0, s * 0.015, -0.205], [0, s * 0.02, -0.29], [0, s * 0.085, -0.32], f, 5, 5); m.fin([s * 0.05, -0.02, 0.05], [s * 0.045, -0.03, 0.01], [s * 0.13, -0.05, 0.0], [s * 0.11, -0.06, -0.05], f, 5, 4); }
    m.eyes(0.052, 0.022, 0.115, 0.034, { iris: 0x141018 }); m.tube([v3(0, 0.07, 0.11), v3(0, 0.13, 0.15), v3(0, 0.12, 0.21)], () => 0.004, { paint: A, glow: 0.2 }, 5, 8); m.ball(0, 0.118, 0.215, 0.013, { paint: 0xffd9a0, glow: 1 }, 8, 6);
    return { geo: m.build(), o: { swim: [0.35, 6, 0, 9], double: true }, size: 0.5 };
  },
  clownvis() {
    const m = new Mesher(), d = bend(0.25, 0.6), O = hex(0xff7a1f), W = hex(0xfff6e8), K = hex(0x1a1210);
    const pt: Paint = (_u, v) => { let c = O; for (const [a, w] of [[0.27, 0.045], [0.56, 0.05], [0.86, 0.03]]) { c = mixRGB(c, K, band(v, a, w + 0.022)); c = mixRGB(c, W, band(v, a, w)); } return [c, 0.05]; };
    m.body([[0.27, 0.015, 0.03, 0.02], [0.2, 0.05, 0.08, 0.07], [0.06, 0.075, 0.135, 0.12], [-0.1, 0.06, 0.12, 0.11], [-0.2, 0.025, 0.055, 0.05], [-0.25, 0.012, 0.05, 0.05]], { paint: pt, def: d }, 16, 26);
    const f = { paint: ((_u: number, v: number) => [v > 0.8 ? K : O, 0.05]) as Paint, def: d };
    m.fin([0, 0.1, 0.1], [0, 0.07, -0.16], [0, 0.2, 0.02], [0, 0.15, -0.2], f, 10, 4, 0.03, 0.25); m.fin([0, 0.04, -0.23], [0, -0.04, -0.23], [0, 0.11, -0.4], [0, -0.11, -0.4], f, 6, 4); m.fin([0, -0.09, 0], [0, -0.06, -0.16], [0, -0.17, -0.08], [0, -0.13, -0.21], f, 6, 4);
    for (const s of [-1, 1]) m.fin([s * 0.07, 0, 0.1], [s * 0.07, -0.05, 0.08], [s * 0.19, 0.02, -0.02], [s * 0.16, -0.08, 0.0], { ...f, def: () => [0, 0, 0.0] }, 5, 4);
    m.eyes(0.052, 0.035, 0.19, 0.022, { iris: 0xffa040 }); return { geo: m.build(), o: { swim: [0.09, 5, 0, 0], double: true, glow: 1 }, size: 0.6 };
  },
  doktersvis() {
    const m = new Mesher(), d = bend(0.35, 0.8), B = hex(0x1c5cf0), K = hex(0x0a0f2c), Y = hex(0xffd52e);
    const pt: Paint = (u, v) => { const h = up(u); let c = mixRGB(B, hex(0x4f9cff), smooth(0.2, -1, h) * 0.6); const p = smooth(0.24, 0.32, v) * smooth(0.92, 0.8, v) * smooth(-0.15, 0.1, h - 0.25 * sin((v - 0.3) * 6)); c = mixRGB(c, K, p * (1 - band(v, 0.52, 0.09) * (h < 0.45 ? 1 : 0))); return [mixRGB(c, Y, smooth(0.93, 0.97, v)), 0.07]; };
    m.body([[0.4, 0.015, 0.03, 0.02, -0.02], [0.32, 0.045, 0.1, 0.09], [0.12, 0.065, 0.2, 0.2], [-0.1, 0.055, 0.19, 0.19], [-0.27, 0.025, 0.08, 0.08], [-0.36, 0.014, 0.05, 0.05]], { paint: pt, def: d }, 14, 24);
    m.fin([0, 0.17, 0.2], [0, 0.07, -0.28], [0, 0.29, 0.08], [0, 0.2, -0.34], { paint: B, glow: 0.05, def: d }, 10, 3); m.fin([0, -0.18, 0.1], [0, -0.07, -0.28], [0, -0.28, 0.0], [0, -0.18, -0.34], { paint: B, glow: 0.05, def: d }, 8, 3);
    m.fin([0, 0.05, -0.34], [0, -0.05, -0.34], [0, 0.2, -0.58], [0, -0.2, -0.58], { paint: Y, glow: 0.06, def: d }, 8, 4, 0, 0.35);
    for (const s of [-1, 1]) m.fin([s * 0.06, 0.02, 0.16], [s * 0.06, -0.05, 0.14], [s * 0.18, 0.04, -0.04], [s * 0.14, -0.06, -0.02], { paint: Y }, 4, 3); m.eyes(0.045, 0.055, 0.28, 0.022); return { geo: m.build(), o: { swim: [0.12, 4.5, 0, 0], double: true }, size: 0.95 };
  },
  wimpelvis() {
    const m = new Mesher(), d = bend(0.3, 0.75), W = hex(0xf4f2e6), K = hex(0x16181c), Y = hex(0xffd63a);
    const pt: Paint = (_u, v) => { let c = W; c = mixRGB(c, K, band(v, 0.36, 0.09, 0.02)); c = mixRGB(c, K, band(v, 0.71, 0.09, 0.02)); return [mixRGB(c, Y, smooth(0.86, 0.9, v)), 0.05]; };
    m.body([[0.42, 0.012, 0.02, 0.02, -0.03], [0.32, 0.03, 0.06, 0.06, -0.02], [0.18, 0.05, 0.19, 0.18], [-0.02, 0.05, 0.25, 0.23], [-0.2, 0.03, 0.13, 0.13], [-0.32, 0.014, 0.05, 0.05]], { paint: pt, def: d }, 14, 26);
    m.fin([0, 0.21, 0.1], [0, 0.23, 0.02], [0, 0.76, -0.45], [0, 0.72, -0.475], { paint: W, glow: 0.08, def: (p) => [clamp((0.2 - p.z) * 1.2), 0, 0] }, 4, 14, -0.18); m.fin([0, 0.22, 0.0], [0, 0.07, -0.28], [0, 0.31, -0.12], [0, 0.18, -0.36], { paint: Y, def: d }, 7, 3); m.fin([0, -0.2, 0.0], [0, -0.07, -0.28], [0, -0.34, -0.12], [0, -0.17, -0.34], { paint: K, def: d }, 7, 3); m.fin([0, 0.05, -0.31], [0, -0.05, -0.31], [0, 0.12, -0.5], [0, -0.12, -0.5], { paint: Y, def: d }, 6, 3);
    m.eyes(0.032, 0.035, 0.27, 0.024); return { geo: m.build(), o: { swim: [0.08, 4, 0, 0], double: true }, size: 1.0 };
  },
  zeeschildpad: () => blend('zeeschildpad', { swim: [0, 0, 0.5, 0.7] }, 2.4),
  manta: () => blend('manta', { swim: [0.25, 1.2, 0.95, 0.55] }, 6.4),
  zeepaardje() {
    const m = new Mesher(), Y = hex(0xffc23a), O = hex(0xf0803a), pts = [v3(0, 0.42, 0.02), v3(0, 0.3, -0.03), v3(0, 0.12, 0.03), v3(0, -0.06, 0.05), v3(0, -0.24, -0.02), v3(0, -0.38, -0.05), v3(0, -0.47, 0.02), v3(0, -0.44, 0.1), v3(0, -0.38, 0.09), v3(0, -0.38, 0.045)];
    m.tube(pts, (v) => { const b = 0.055 + 0.06 * Math.exp(-Math.pow((v - 0.33) / 0.14, 2)); return b * (1 - smooth(0.42, 1, v) * 0.82) * (1 + 0.07 * sin(v * 130)); }, { paint: (u, v) => [mixRGB(mixRGB(Y, O, 0.5 + 0.5 * sin(v * 130)), hex(0xfff0b0), smooth(0.55, 0.9, cos((u - 0.25) * TAU)) * 0.4), 0.12], def: (p) => [0, 0, clamp(-p.y) * 0.4] }, 12, 90, 1);
    m.sculpt([{ a: [0, 0.47, 0.06], r: [0.062, 0.075, 0.085], c: Y, g: 0.12 }, { a: [0, 0.45, 0.12], b: [0, 0.41, 0.27], r: 0.034, r2: 0.022, c: O, g: 0.12 }, { a: [0, 0.41, 0.275], r: 0.03, c: Y, g: 0.12 }, { a: [0, 0.54, 0.02], b: [0, 0.6, -0.02], r: 0.026, r2: 0.012, c: O, g: 0.12 }], 0.016, { k: 0.03 });
    for (let i = 0; i < 7; i++) m.tube([v3(0, 0.3 - i * 0.09, -0.08 + (i > 1 && i < 5 ? -0.02 : 0)), v3(0, 0.32 - i * 0.09, -0.16)], (v) => 0.016 * (1 - v), { paint: O, glow: 0.12 }, 5, 2);
    m.fin([0, 0.2, -0.06], [0, 0.02, -0.06], [0, 0.22, -0.22], [0, 0.0, -0.2], { paint: hex(0xfff0c0), glow: 0.2, def: (p) => [clamp((-p.z - 0.06) * 5), 0, 0] }, 7, 4); m.eyes(0.052, 0.485, 0.085, 0.022, { iris: 0xffe9a0 });
    return { geo: m.build(), o: { swim: [0.05, 14, 0, 0], double: true, glow: 1.2 }, size: 1.1 };
  },
  murene() {
    const m = new Mesher(), d = bend(1.2, 3.2, 1.1), pt: Paint = (_u, v, p) => { const n = noise3(p.x * 6, p.y * 6, p.z * 5); return [mixRGB(n > 0.08 ? hex(0x3a2c18) : hex(0x8a6a2a), hex(0xf0d890), smooth(0.25, 0.4, noise3(p.x * 11, p.y * 11, p.z * 9 + 5)) * 0.9), 0.05 + v * 0.02]; };
    m.body([[1.35, 0.03, 0.03, 0.02], [1.22, 0.07, 0.07, 0.03], [1.0, 0.11, 0.14, 0.06], [0.7, 0.13, 0.2, 0.17], [0.2, 0.13, 0.2, 0.18], [-0.6, 0.11, 0.18, 0.15], [-1.5, 0.06, 0.12, 0.1], [-2.1, 0.01, 0.03, 0.03]], { paint: pt, def: d }, 14, 44); m.body([[1.24, 0.02, 0.0, 0.03, -0.075], [1.1, 0.06, 0.0, 0.05, -0.075], [0.85, 0.09, 0.02, 0.09, -0.06], [0.6, 0.08, 0.05, 0.1, -0.02]], { paint: hex(0x9a7a34), def: d }, 12, 8);
    m.fin([0, 0.14, 0.8], [0, 0.03, -2.05], [0, 0.32, 0.6], [0, 0.12, -2.25], { paint: hex(0x5a4420), def: d }, 34, 3); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) m.tube([v3(s * 0.045, -0.02, 1.22 - i * 0.06), v3(s * 0.045, -0.055, 1.215 - i * 0.06)], (v) => 0.009 * (1 - v), { paint: 0xffffff, glow: 0.1 }, 4, 1); m.eyes(0.075, 0.075, 1.12, 0.026, { iris: 0xf0e8c0 }); return { geo: m.build(), o: { swim: [0.28, 2.4, 0, 0], double: true }, size: 3 };
  },
  maanvis: () => blend('maanvis', { swim: [0.42, 0.6, 0, 0] }, 4.2),
  bijlvis() {
    const m = new Mesher(), d = bend(0.15, 0.5), Sv = hex(0xc4d8e4);
    m.body([[0.24, 0.02, 0.03, 0.05, 0.05], [0.16, 0.04, 0.09, 0.16, 0.02], [0.02, 0.045, 0.12, 0.27, 0.02], [-0.08, 0.035, 0.1, 0.2, 0.02], [-0.16, 0.016, 0.05, 0.05, 0.04], [-0.25, 0.01, 0.035, 0.03, 0.05]], { paint: (u, v, p) => [mixRGB(Sv, hex(0x2c3c50), smooth(0.5, 0.9, up(u))), p.y < -0.16 ? 0.05 : 0.08 + 0 * v], def: d }, 14, 20);
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) m.ball(s * 0.03, -0.2 + Math.abs(i - 2.5) * 0.028, 0.13 - i * 0.035, 0.013, { paint: 0x6fd8ff, glow: 2 }, 5, 4); m.fin([0, 0.08, -0.24], [0, 0.02, -0.24], [0, 0.15, -0.4], [0, -0.06, -0.4], { paint: Sv, def: d }, 5, 3); m.fin([0, 0.13, 0.02], [0, 0.11, -0.08], [0, 0.22, -0.06], [0, 0.17, -0.12], { paint: Sv }, 3, 3); m.eyes(0.034, 0.075, 0.165, 0.04, { iris: 0xbfe8f0, glow: 0.3 }); return { geo: m.build(), o: { swim: [0.07, 7, 0, 0], double: true, shiny: true }, size: 0.6 };
  },
  nautilus() {
    const m = new Mesher(), W = hex(0xf2e8d6), R = hex(0xb4502c), pts: THREE.Vector3[] = [], N = 60, rad = (v: number) => 0.045 * Math.exp(v * 2.1);
    for (let i = 0; i <= N; i++) { const t = i / N, a = -1.45 - (1 - t) * TAU * 1.85, q = 0.062 * Math.exp(t * 2.1); pts.push(v3(0, sin(a) * q + 0.1, cos(a) * q)); }
    m.tube(pts, rad, { paint: (u, v, p) => { const st = sin(v * 62 + noise3(p.x * 4, p.y * 4, p.z * 4) * 2.5), o = smooth(1.0, 0.84, v); void u; return [mixRGB(W, R, smooth(0.05, 0.4, st) * o * smooth(-0.5, -0.05, p.y - p.z * 0.35)), 0.06]; } }, 20, 90, 0.86);
    const e = pts[N], dir = e.clone().sub(pts[N - 2]).normalize(), M = new THREE.Matrix4().compose(e.clone(), new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), dir), v3(1, 1, 1)); m.ball(0, 0, 0.02, [0.3, 0.33, 0.16], { paint: hex(0xd8926a), m: M }, 16, 8); m.fin([-0.2, 0.2, -0.02], [0.2, 0.2, -0.02], [-0.12, 0.27, 0.26], [0.12, 0.27, 0.26], { paint: R, m: M }, 8, 4);
    const r = rng(4); for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 0.04 + r() * 0.15, x = cos(a) * d, y = sin(a) * d - 0.05, l = 0.16 + r() * 0.26; m.tube([v3(x, y, 0.08), v3(x * 1.5, y * 1.4, 0.08 + l * 0.6), v3(x * 2.0 + (r() - 0.5) * 0.12, y * 1.9 - 0.04, 0.08 + l)], (v) => 0.016 * (1 - v * 0.6), { paint: 0xe8b090, m: M, def: (_p, _u, v) => [v * 0.35, 0, 0] }, 5, 6); } m.eyes(0.285, e.y + 0.05, e.z + 0.07, 0.06, { iris: 0xe8d8b8 }); return { geo: m.build(), o: { swim: [0.1, 8, 0, 0], double: true, shiny: true }, size: 1.4 };
  },
  kamkwal() {
    const j = new Mesher(), m = new Mesher(), rad = (v: number) => 0.34 * Math.pow(sin(Math.PI * clamp(v * 0.93 + 0.04)), 0.75);
    j.grid(32, 22, (u, v, o) => { const a = u * TAU, q = rad(v) * (1 + 0.05 * cos(a * 8)); o.set(cos(a) * q, sin(a) * q, 0.5 - v); }, { paint: (_u, _v) => [hex(0xa8d8ff), 0.15], def: () => [0, 0, 0.5] }, true);
    const rain = [0xff4f6a, 0xffb03a, 0xf6ff5a, 0x4fffa0, 0x4fc8ff, 0x9a6fff]; for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; m.grid(1, 48, (u, v, o) => { const q = rad(v * 0.86 + 0.05) * 1.055, b = a + (u - 0.5) * 0.17; o.set(cos(b) * q, sin(b) * q, 0.45 - v * 0.86); }, { paint: (_u, v) => { const t = (v * 3.4 + k * 0.4) % 1 * 6, i = Math.floor(t); return [mixRGB(hex(rain[i % 6]), hex(rain[(i + 1) % 6]), t - i), 1.1 * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * sin(v * 120), 2))]; }, def: () => [0, 0, 0.5] }); }
    m.tube([v3(0, 0, 0.4), v3(0, 0, -0.1)], (v) => 0.05 + 0.03 * sin(v * 3), { paint: 0xffc0d0, glow: 0.35 }, 8, 6); for (const s of [-1, 1]) m.tube([v3(s * 0.12, 0, -0.3), v3(s * 0.3, 0.05, -1.0), v3(s * 0.22, -0.1, -1.9)], () => 0.008, { paint: 0xffb0c0, glow: 0.5, def: (_p, _u, v) => [v * 1.4, 0, 0] }, 4, 16); return { geo: m.build(), o: { swim: [0.14, 2.4, 0, 0], pulse: -0.09, double: true }, jelly: j.build(), jo: { jelly: true, swim: [0, 0, 0, 0], pulse: -0.09 }, size: 1.3 };
  },
  tonoogvis() {
    const m = new Mesher(), j = new Mesher(), d = bend(0.3, 1.0), K = hex(0x4a3430), K2 = hex(0x7a5a4a);
    m.body([[0.5, 0.045, 0.05, 0.06, -0.05], [0.42, 0.11, 0.05, 0.13, -0.04], [0.2, 0.15, 0.09, 0.17], [-0.05, 0.14, 0.17, 0.17], [-0.35, 0.09, 0.13, 0.12], [-0.6, 0.03, 0.05, 0.05]], { paint: (u, v, p) => { const sc = sin(p.z * 34) * sin(u * TAU * 7); return [mixRGB(K, K2, smooth(0, 0.6, sc) * 0.7 + 0.1), 0.05 + 0 * v]; }, def: d }, 18, 26);
    j.ball(0, 0.07, 0.27, [0.155, 0.15, 0.24], { paint: hex(0x9fe0ff), glow: 0.25 }, 22, 14); for (const s of [-1, 1]) { m.tube([v3(s * 0.062, 0.02, 0.24), v3(s * 0.062, 0.14, 0.25)], (v) => 0.052 + 0.006 * v, { paint: 0x2f9a5a, glow: 0.4 }, 12, 4); m.ball(s * 0.062, 0.145, 0.25, [0.055, 0.035, 0.055], { paint: 0x7dffb0, glow: 1.0 }, 12, 8); m.ball(s * 0.05, -0.02, 0.475, 0.016, { paint: 0x0a0a0a }, 6, 5); m.fin([s * 0.13, -0.03, 0.02], [s * 0.12, -0.06, -0.1], [s * 0.5, 0.02, -0.12], [s * 0.36, -0.05, -0.3], { paint: hex(0x3a2826) }, 6, 6); m.fin([s * 0.07, -0.13, -0.15], [s * 0.06, -0.12, -0.26], [s * 0.3, -0.24, -0.32], [s * 0.2, -0.2, -0.42], { paint: hex(0x3a2826) }, 5, 4); }
    m.fin([0, 0.13, -0.3], [0, 0.08, -0.48], [0, 0.32, -0.46], [0, 0.18, -0.58], { paint: hex(0x3a2826), def: d }, 5, 4); m.fin([0, 0.045, -0.58], [0, -0.045, -0.58], [0, 0.2, -0.86], [0, -0.2, -0.86], { paint: hex(0x3a2826), def: d }, 7, 4, 0, 0.3); return { geo: m.build(), o: { swim: [0.09, 4, 0, 0], double: true }, jelly: j.build(), jo: { jelly: true }, size: 1.3 };
  },
  riemvis() {
    const m = new Mesher(), d = bend(5, 10, 0.7), S = hex(0xcfdfe8), R = hex(0xff3f4a);
    m.body([[5.2, 0.05, 0.1, 0.12], [5.0, 0.1, 0.24, 0.26], [4.5, 0.12, 0.3, 0.32], [2, 0.11, 0.3, 0.3], [-1.5, 0.08, 0.24, 0.24], [-4, 0.045, 0.14, 0.14], [-5.6, 0.01, 0.03, 0.03]], { paint: (u, v, p) => { const n = noise3(p.y * 5, p.z * 1.6, 3), sp = noise3(p.y * 9, p.z * 4, 8); return [mixRGB(mixRGB(S, hex(0x7f9ab4), smooth(-0.2, 1, up(u)) * 0.5 + n * 0.2), hex(0x2c3a52), smooth(0.38, 0.48, sp) * 0.8), 0.16 + 0 * v]; }, def: d }, 14, 90);
    m.grid(110, 3, (u, v, o) => { const z = 4.95 - u * 10.3, t = clamp((5 - z) / 10.5); o.set(0, 0.27 * (1 - t * 0.75) + v * (0.24 + 0.06 * sin(u * 220)), z - v * 0.12); }, { paint: (_u, v) => [mixRGB(hex(0xc02a3a), R, v), 0.3], def: d }); for (let i = 0; i < 7; i++) m.tube([v3(0, 0.26, 4.95 - i * 0.07), v3(0, 0.95 - i * 0.05, 4.75 - i * 0.18), v3(0, 1.35 - i * 0.09, 4.1 - i * 0.25)], (v) => 0.014 + 0.03 * smooth(0.85, 1, v), { paint: R, glow: 0.4, def: (p) => [clamp((p.y - 0.2) * 0.5), 0, 0] }, 5, 12);
    for (const s of [-1, 1]) { m.tube([v3(s * 0.08, -0.28, 4.5), v3(s * 0.2, -1.0, 4.0), v3(s * 0.26, -1.9, 3.1)], (v) => 0.014 + 0.05 * smooth(0.9, 1, v), { paint: R, glow: 0.4, def: (p) => [clamp(-p.y * 0.4), 0, 0] }, 5, 14); m.fin([s * 0.11, -0.02, 4.55], [s * 0.11, -0.1, 4.5], [s * 0.3, 0.02, 4.3], [s * 0.26, -0.14, 4.3], { paint: R }, 3, 3); } m.eyes(0.095, 0.06, 4.93, 0.075, { iris: 0xe8f0f4 }); return { geo: m.build(), o: { swim: [0.8, 0.95, 0, 0], double: true, shiny: true }, size: 11 };
  },
  hengelvis: () => blend('hengelvis', { swim: [0.16, 2.6, 0, 0] }, 1.9),
  vampierinktvis() {
    const m = new Mesher(), R = hex(0x8a1f2a), D = hex(0x3c0d18), pul: Def = (p) => [0, 0, clamp((-p.z + 0.1) * 0.55)];
    m.body([[0.75, 0.04, 0.04, 0.04], [0.62, 0.2, 0.2, 0.2], [0.35, 0.28, 0.28, 0.28], [0.05, 0.27, 0.26, 0.26], [-0.15, 0.3, 0.29, 0.29]], { paint: (_u, v) => [mixRGB(R, D, v * 0.6), 0.1] }, 20, 16);
    m.grid(48, 12, (u, v, o) => { const a = u * TAU, lob = Math.pow(0.5 + 0.5 * cos(a * 8), 0.7), l = lerp(0.62, 1.0, lob) * v, q = 0.28 + 0.52 * Math.pow(v, 0.75) * (0.86 + 0.14 * lob); o.set(cos(a) * q, sin(a) * q, -0.12 - l * 0.95); }, { paint: (u, v) => { const lob = 0.5 + 0.5 * cos(u * TAU * 8); return [mixRGB(mixRGB(R, D, v * 0.4), hex(0xff6a5a), Math.pow(lob, 8) * 0.5), 0.09]; }, def: pul }, true);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; for (let i = 1; i < 6; i++) { const v = i / 6, q = 0.28 + 0.52 * Math.pow(v, 0.75) + 0.015; m.ball(cos(a) * q, sin(a) * q, -0.12 - v * 0.95, 0.018, { paint: 0x8fdcff, glow: 1.3, def: pul }, 5, 4); } } for (const s of [-1, 1]) { m.fin([s * 0.2, 0.06, 0.55], [s * 0.26, 0.04, 0.3], [s * 0.58, 0.1, 0.42], [s * 0.5, 0.06, 0.18], { paint: R, glow: 0.1, def: (p) => [0, clamp(Math.abs(p.x) - 0.2) * 2, 0] }, 7, 5); m.ball(s * 0.245, 0.02, 0.13, [0.06, 0.1, 0.1], { paint: 0x5fc8ff, glow: 0.9 }, 12, 8); m.ball(s * 0.285, 0.02, 0.13, [0.03, 0.045, 0.045], { paint: 0x05070c }, 8, 6); } return { geo: m.build(), o: { swim: [0, 0, 0.32, 1], pulse: -0.22, double: true }, size: 1.7 };
  },
  dumbo() {
    const m = new Mesher(), P = hex(0xf2a08c), Q = hex(0xffd2b8), pul: Def = (p) => [0, 0, clamp((-p.y - 0.05) * 1.1)];
    m.sculpt([{ a: [0, 0.18, 0], r: [0.34, 0.4, 0.34], c: P, g: 0.12 }, { a: [0, -0.08, 0.02], r: [0.3, 0.2, 0.3], c: Q, g: 0.12 }], 0.05, { k: 0.12 }); m.grid(48, 9, (u, v, o) => { const a = -u * TAU, lob = Math.pow(0.5 + 0.5 * cos(a * 8), 0.8), q = 0.24 + 0.5 * v * lerp(0.62, 1, lob); o.set(cos(a) * q, -0.12 - 0.34 * v + 0.16 * v * v * lob, sin(a) * q); }, { paint: (_u, v) => [mixRGB(Q, P, v), 0.14], def: pul }, true);
    for (const s of [-1, 1]) m.fin([s * 0.24, 0.42, 0.06], [s * 0.3, 0.24, -0.1], [s * 0.78, 0.62, 0.02], [s * 0.72, 0.28, -0.14], { paint: (_u, v) => [mixRGB(P, hex(0xffe2d0), v), 0.14], def: (p) => [0, clamp((Math.abs(p.x) - 0.26) * 2.2), 0] }, 9, 8, -0.05); m.eyes(0.265, 0.06, 0.2, 0.075, { iris: 0x2a2230, pupil: 0x05060a }); m.tube([v3(0, 0.0, 0.3), v3(0, -0.08, 0.42)], () => 0.05, { paint: Q }, 8, 3); return { geo: m.build(), o: { swim: [0, 0, 0.26, 1.5], pulse: 0.13, double: true, glow: 1.2 }, size: 1.5 };
  },
  pelikaanaal() {
    const m = new Mesher(), K = hex(0x3a3048), d = bend(0.5, 3.6, 1.1);
    m.body([[1.35, 0.03, 0.03, 0.02, 0.05], [1.1, 0.12, 0.05, 0.03, 0.05], [0.6, 0.18, 0.09, 0.05, 0.04], [0.2, 0.14, 0.12, 0.1], [-0.3, 0.09, 0.1, 0.1], [-1.5, 0.05, 0.06, 0.06], [-2.8, 0.02, 0.025, 0.025], [-3.4, 0.006, 0.01, 0.01]], { paint: (_u, v) => [mul(K, 1.1 - v * 0.3), 0.06], def: d }, 12, 44);
    m.grid(20, 14, (u, v, o) => { const a = (u - 0.5) * Math.PI, w = 0.24 * sin(Math.PI * Math.pow(v, 0.75) * 0.97 + 0.04) + 0.02, h = 0.62 * sin(Math.PI * Math.pow(v, 0.62) * 0.98); o.set(sin(a) * w, 0.03 - cos(a) * h, 1.38 - v * 1.35); }, { paint: (_u, v) => [mixRGB(hex(0x6a4a78), K, v), 0.12], def: (p) => [0, 0, clamp(-p.y * 0.6)] }); m.fin([0, 0.1, 0.1], [0, 0.03, -2.6], [0, 0.24, -0.1], [0, 0.1, -2.8], { paint: hex(0x5a4a70), def: d }, 30, 2); m.ball(0, 0, -3.42, [0.035, 0.035, 0.09], { paint: 0xff5a8a, glow: 2.4, def: d }, 8, 6); for (let i = 0; i < 12; i++) m.ball(0.0, -0.07 + i * 0.003, -0.5 - i * 0.22, 0.014, { paint: 0xff7aa8, glow: 1.4, def: d }, 5, 4); m.eyes(0.07, 0.085, 1.24, 0.024, { iris: 0xd0f0f0, glow: 0.5 }); return { geo: m.build(), o: { swim: [0.55, 1.5, 0, 0], pulse: -0.2, double: true }, size: 4 };
  },
  staatskwal() {
    const m = new Mesher(), j = new Mesher(), d: Def = (p) => [clamp((9 - p.z) / 9), 0, 0], path = (t: number) => v3(sin(t * 9) * 1.6 * t, cos(t * 7) * 1.4 * t, 9 - t * 20), r = rng(3);
    m.tube(Array.from({ length: 26 }, (_, i) => path(i / 25)), () => 0.03, { paint: 0xffa0c8, glow: 0.6, def: d }, 5, 90); j.ball(0, 0, 9.3, [0.2, 0.2, 0.32], { paint: 0xffc0d8, glow: 0.5 }, 14, 10); for (let i = 0; i < 15; i++) { const t = i / 15 * 0.17, p = path(t), a = i * 2.4; j.ball(p.x + cos(a) * 0.22, p.y + sin(a) * 0.22, p.z, [0.17, 0.17, 0.24], { paint: 0x9fd8ff, glow: 0.4, def: d }, 9, 6); }
    for (let i = 0; i < 80; i++) { const t = 0.18 + (i / 80) * 0.82, p = path(t), a = i * 2.4, l = 0.7 + r() * 1.7, x = cos(a), y = sin(a); m.ball(p.x + x * 0.1, p.y + y * 0.1, p.z, [0.06, 0.06, 0.1], { paint: i % 3 ? 0xff7ab0 : 0x7ad8ff, glow: 1.3, def: d }, 6, 4); m.tube([p, v3(p.x + x * 0.3, p.y - l * 0.5, p.z + y * 0.2), v3(p.x + x * 0.4, p.y - l, p.z + y * 0.3)], () => 0.009, { paint: 0xff9ac8, glow: 0.7, def: (q, _u, v) => [clamp((9 - q.z) / 9) + v * 0.12, 0, 0] }, 3, 5); } return { geo: m.build(), o: { swim: [1.0, 0.5, 0, 0], double: true }, jelly: j.build(), jo: { jelly: true, swim: [1.0, 0.5, 0, 0] }, size: 20 };
  },
  pissebed() {
    const m = new Mesher(), S = hex(0xb9a8a0), D = hex(0x7c6c6c); for (let i = 0; i < 9; i++) { const t = i / 8, w = 0.27 * sin(Math.PI * (0.22 + t * 0.62)), z = 0.36 - t * 0.68; m.grid(16, 4, (u, v, o) => { const a = (u - 0.5) * Math.PI * 1.02; o.set(sin(a) * w * (1.06 - v * 0.05), cos(a) * 0.2 * (0.75 + 0.35 * sin(Math.PI * t)) + 0.03, z + 0.05 - v * 0.115); }, { paint: (_u, v) => [mixRGB(S, D, v), 0.04] }); }
    m.ball(0, 0.07, 0.4, [0.16, 0.1, 0.09], { paint: S }, 14, 8); for (const s of [-1, 1]) { m.ball(s * 0.115, 0.1, 0.44, [0.05, 0.035, 0.035], { paint: 0xd8e8d8, glow: 0.45 }, 8, 6); m.tube([v3(s * 0.06, 0.09, 0.47), v3(s * 0.2, 0.16, 0.66), v3(s * 0.42, 0.1, 0.7)], (v) => 0.012 * (1 - v * 0.6), { paint: D, def: (_p, _u, v) => [v * 0.4, 0, 0] }, 5, 8); for (let i = 0; i < 7; i++) { const z = 0.26 - i * 0.085; m.tube([v3(s * 0.2, 0.05, z), v3(s * 0.36, 0.07, z + 0.02), v3(s * 0.42, -0.09, z + 0.03)], (v) => 0.018 * (1 - v * 0.6), { paint: D, def: (_p, _u, v) => [0, v * ((i % 2) - 0.5) * 2, 0] }, 5, 5); } m.fin([s * 0.03, 0.05, -0.36], [s * 0.13, 0.05, -0.34], [s * 0.04, 0.03, -0.55], [s * 0.2, 0.03, -0.48], { paint: D }, 3, 3); } return { geo: m.build(), o: { swim: [0.03, 3, 0.03, 0], double: true, shiny: true }, size: 1.0 };
  },
  lantaarndrager() {
    const m = new Mesher(), j = new Mesher(), fl: Def = (p) => [0, Math.pow(clamp(Math.abs(p.x) / 3.4), 1.25), 0], half = (a: number) => [lerp(1.4, -1.4, Math.pow(a, 1.6)), lerp(-1.6, -1.8, a) + 1.0 * sin(a * Math.PI) * 0.7, 0.34 * Math.pow(1 - a, 1.5) + 0.01];
    for (const s of [1, -1]) j.grid(46, 14, (u, v, o) => { const x = (u - 0.5) * 6.8 * s, a = clamp(Math.abs(x) / 3.4), [f, b, t] = half(a); o.set(x, s * t * sin(Math.PI * Math.pow(v, 0.7)), lerp(f, b, v)); }, { paint: (u, v) => { const x = Math.abs(u - 0.5) * 2; const vn = Math.pow(0.5 + 0.5 * sin(x * 26 + v * 5), 6); return [mixRGB(hex(0x5a3fd0), hex(0x50e0ff), x * 0.8 + vn * 0.4), 0.1 + vn * 0.5 + 0.7 * smooth(0.93, 1, x)]; }, def: fl });
    m.body([[1.5, 0.05, 0.05, 0.05], [1.2, 0.24, 0.2, 0.18], [0.3, 0.34, 0.26, 0.24], [-0.9, 0.18, 0.14, 0.14], [-1.8, 0.03, 0.03, 0.03]], { paint: (_u, v) => [mixRGB(hex(0x3c2a90), hex(0x8f6cff), v), 0.25] }, 14, 20); for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.7, a = Math.abs(x) / 3.4, z = lerp(-1.3, -1.7, a), l = 1.9 - Math.abs(i - 4) * 0.22; const dd: Def = (p, _u, v) => [v * 0.5, Math.pow(clamp(Math.abs(x) / 3.4), 1.25), 0]; m.tube([v3(x, 0, z + 0.4), v3(x * 1.02, -l * 0.5, z), v3(x * 1.05, -l, z - 0.35)], () => 0.02, { paint: 0x9f8cff, glow: 0.5, def: dd }, 4, 10); m.ball(x * 1.05, -l - 0.18, z - 0.36, [0.14, 0.2, 0.14], { paint: i % 2 ? 0xffc36a : 0xffe2a8, glow: 1.9, def: () => [0.5, Math.pow(clamp(Math.abs(x) / 3.4), 1.25), 0] }, 9, 7); }
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) m.ball(s * (0.12 + i * 0.06), 0.13, 1.18 - i * 0.2, 0.05, { paint: 0xeafcff, glow: 1.3 }, 8, 6); m.tube([v3(0, 0, -1.7), v3(0, 0.05, -3.2), v3(0, 0, -5)], (v) => 0.03 * (1 - v * 0.8), { paint: 0x9f8cff, glow: 0.7, def: bend(-1.6, 3.5) }, 5, 18); return { geo: m.build(), o: { swim: [0.4, 1.3, 1.15, 0.5], double: true }, jelly: j.build(), jo: { jelly: true, swim: [0.4, 1.3, 1.15, 0.5] }, size: 7 };
  },
  glasslang() {
    const m = new Mesher(), j = new Mesher(), d = bend(3.4, 7.5, 0.7); j.body([[3.6, 0.05, 0.05, 0.05], [3.3, 0.26, 0.2, 0.2], [2.8, 0.22, 0.18, 0.18], [1.5, 0.2, 0.34, 0.34], [-0.5, 0.17, 0.4, 0.4], [-2.5, 0.1, 0.26, 0.26], [-4.2, 0.01, 0.02, 0.02]], { paint: (_u, v) => [mixRGB(hex(0x8ffcff), hex(0xff9ae8), v), 0.22], def: d }, 16, 70);
    for (let i = 0; i < 46; i++) { const t = i / 45, z = 3.0 - t * 6.9; m.ball(0, 0, z, 0.055 * (1 - t * 0.6), { paint: mixRGB(hex(0x7ffcff), hex(0xff7ad8), t), glow: 1.4, def: d }, 6, 4); if (i % 2 === 0) for (const s of [-1, 1]) m.tube([v3(0, 0, z), v3(0, s * 0.3 * sin(Math.PI * clamp(t * 0.85 + 0.12)), z - 0.14)], () => 0.011, { paint: 0xc8f8ff, glow: 0.7, def: d }, 4, 3); }
    for (const s of [-1, 1]) { m.ball(s * 0.16, 0.06, 3.32, 0.055, { paint: 0xffffff, glow: 1.6 }, 8, 6); m.fin([s * 0.14, 0.05, 3.1], [s * 0.14, 0, 2.8], [s * 0.9, 0.5, 2.3], [s * 0.7, 0.2, 2.0], { paint: hex(0xff9ae8), glow: 0.5, def: (p) => [clamp((3.2 - p.z) * 0.3), clamp(Math.abs(p.x) - 0.14), 0] }, 5, 8); } return { geo: m.build(), o: { swim: [0.75, 1.15, 0.3, 1], double: true }, jelly: j.build(), jo: { jelly: true, swim: [0.75, 1.15, 0.3, 1] }, size: 8 };
  },
  kroonwever() {
    const m = new Mesher(), j = new Mesher(), pul: Def = (p) => [0, 0, 0.55 + 0 * p.x]; j.grid(48, 14, (u, v, o) => { const a = -u * TAU, e = sin(v * 1.9) * 1.15 * (1 + 0.06 * cos(a * 12) * v); o.set(cos(a) * e, 0.95 * cos(v * 1.9) * 0.9, sin(a) * e); }, { paint: (u, v) => { const r = Math.pow(0.5 + 0.5 * cos(u * TAU * 12), 10); return [mixRGB(hex(0x6a3fe8), hex(0xffb05a), v * v), 0.2 + r * 0.8 * v + smooth(0.92, 1, v) * 0.8]; }, def: pul }, true);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, c = cos(a), s = sin(a), H = k % 3 === 0 ? 1.5 : 1.0; m.tube([v3(c * 0.72, 0.45, s * 0.72), v3(c * 0.98, 0.95, s * 0.98), v3(c * 0.86, 0.9 + H * 0.6, s * 0.86)], (v) => 0.05 * (1 - v * 0.7), { paint: 0xffd27a, glow: 0.8, def: pul }, 6, 8); m.ball(c * 0.86, 0.95 + H * 0.6, s * 0.86, 0.075, { paint: 0xfff0c0, glow: 2, def: pul }, 7, 5); m.tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8, b = a + t * 1.7, q = 1.0 - t * 0.35; return v3(cos(b) * q, -0.3 - t * 3.4, sin(b) * q); }), (v) => 0.028 * (1 - v * 0.6), { paint: k % 2 ? 0xff7ad0 : 0x7ad8ff, glow: 0.8, def: (_p, _u, v) => [v * 0.8, 0, 0.55 * (1 - v)] }, 4, 30); } m.ball(0, 0.25, 0, [0.3, 0.36, 0.3], { paint: 0xffa8f0, glow: 0.9, def: pul }, 14, 10); return { geo: m.build(), o: { swim: [0.35, 0, 0, 0], pulse: 0.16, double: true }, jelly: j.build(), jo: { jelly: true, swim: [0, 0, 0, 0], pulse: 0.16 }, size: 4.5 };
  },
  echovis() {
    const m = new Mesher(), d = bend(0.4, 1.3), A = hex(0x1d2a6a), B = hex(0x52f0e0); m.body([[0.62, 0.03, 0.04, 0.04], [0.48, 0.12, 0.14, 0.13], [0.15, 0.17, 0.24, 0.22], [-0.25, 0.12, 0.18, 0.17], [-0.6, 0.03, 0.05, 0.05]], { paint: (_u, v, p) => { const r = Math.pow(0.5 + 0.5 * sin(Math.hypot(p.y * 1.3, p.z - 0.12) * 42), 5); return [mixRGB(A, B, r), 0.12 + r * 0.9 + 0 * v]; }, def: d }, 18, 30);
    const hl: THREE.Vector3[] = []; for (let i = 0; i <= 28; i++) { const a = (i / 28) * TAU; hl.push(v3(cos(a) * 0.56, sin(a) * 0.56, -0.08 - 0.06 * cos(a * 4))); } m.tube(hl, () => 0.024, { paint: 0x8ffcff, glow: 1.3, def: () => [0.2, 0, 0] }, 5, 56); for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.785, c = cos(a), s = sin(a); m.fin([c * 0.14, s * 0.18, 0.12], [c * 0.12, s * 0.15, -0.14], [c * 0.55, s * 0.55, -0.02], [c * 0.55, s * 0.55, -0.16], { paint: (_u, v) => [mixRGB(A, B, v), 0.15 + v * 0.4], def: () => [0.15, 0, 0] }, 4, 5); }
    m.fin([0, 0.05, -0.56], [0, -0.05, -0.56], [0, 0.42, -1.2], [0, -0.42, -1.2], { paint: (_u, v) => [mixRGB(A, B, v), 0.15 + v * 0.5], def: d }, 9, 7, 0, 0.55); m.eyes(0.1, 0.05, 0.47, 0.055, { iris: 0xffffff, glow: 1 }); return { geo: m.build(), o: { swim: [0.2, 3.4, 0, 0], double: true }, size: 1.8 };
  },
  witpunthaai: () => blend('witpunthaai', { swim: [0.5, 1.15, 0, 0] }, 5.4),
  reuzeninktvis: () => blend('reuzeninktvis', { swim: [1.0, 0.75, 0.3, 0.6], pulse: -0.02 }, 18),
};
void M4; export type { RGB };
