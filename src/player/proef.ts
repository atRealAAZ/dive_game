// Proef: de duiker uit Blender naast de oude uit code. Zit alleen in `npm run build:proef`, niet in de gewone game.
import * as THREE from 'three';
import data from '../../proef/duiker/uit/duiker.bin?inline';
import kleur from '../../proef/duiker/uit/kleur.webp?inline';
import normaal from '../../proef/duiker/uit/normaal.webp?inline';
import stof from '../../proef/duiker/uit/stof.webp?inline';
import type { Game } from '../game/game';
import { mat, type UMat } from '../render/materials';
import { damp, lerp } from '../core/math';
import { BONES, type Diver } from './diver';

const HANDS: [string, string, number[]][] = [['handL', 'foreL', [0.315, -0.062, -0.012]], ['handR', 'foreR', [-0.315, -0.062, -0.012]]];

function model() {
  const s = atob(data.slice(data.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  const [n, m] = new Uint32Array(b.buffer, 0, 2); let o = 8; const take = (l: number) => b.buffer.slice(o, (o += l));
  const P = new Int16Array(take(n * 6)), U = new Uint16Array(take(n * 4)), I = new Uint16Array(take(m * 2)), N = new Int8Array(take(n * 3)), K = new Uint8Array(take(n * 4)), W = new Uint8Array(take(n * 4)), L = new Uint8Array(take(n));
  const g = new THREE.BufferGeometry(), f = (a: ArrayLike<number>, k: number, d: number) => new THREE.BufferAttribute(Float32Array.from(a, (x) => x / d), k);
  g.setAttribute('position', f(P, 3, 32767 / 2)); g.setAttribute('normal', f(N, 3, 127)); g.setAttribute('aUV', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(255), 4, true));
  g.setAttribute('aGlow', f(L, 1, 20)); g.setAttribute('skinIndex', new THREE.BufferAttribute(K, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
}
const load = async (src: string, srgb: boolean) => { const i = new Image(); i.src = src; await i.decode(); const t = new THREE.Texture(i); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };

/** Hangt het nieuwe lichaam aan het bestaande skelet, met polsen erbij. */
function dress(d: Diver, g: THREE.BufferGeometry, tex: THREE.Texture[]) {
  const pos: Record<string, number[]> = Object.fromEntries(BONES.map((b) => [b[0], b[2]])), bones = BONES.map((b) => d.bone(b[0])), rest = BONES.map((b) => b[2]);
  const hands = HANDS.map(([n, p, q]) => { const h = new THREE.Bone(), o = pos[p]; h.name = n; h.position.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]); d.bone(p).add(h); bones.push(h); rest.push(q); return h; });
  const m = mat({ own: true, tex }), body = new THREE.SkinnedMesh(g, m); body.frustumCulled = false; d.root.add(body);
  body.bind(new THREE.Skeleton(bones, rest.map((q) => new THREE.Matrix4().makeTranslation(-q[0], -q[1], -q[2]))), new THREE.Matrix4());
  const old = d.animate.bind(d), k = [0, 0, 0]; let t = 0, hover = 1, on = true;
  d.animate = (dt, speed, thrust, turn, pitch, dash, strain) => {
    // polsen slepen na: wrikken bij stilhangen, gestrekt bij vaart
    t += dt; hover += ((1 - Math.min(1, speed / 2.2)) * (1 - thrust) - hover) * damp(2.4, dt);
    hands.forEach((h, i) => { const s = i ? -1 : 1, a = t * 1.35 + (i ? 0.7 : 0) - 0.9; h.rotation.set(hover * Math.sin(a) * 0.38 - 0.06, s * (hover * (0.12 + Math.cos(a) * 0.2) + turn * s * 0.08), s * lerp(0.1, -0.25, hover)); });
    old(dt, speed, thrust, turn, pitch, dash, strain);
    for (let i = 0; i < 3; i++) k[i] += ((d.tier > i ? 1 : 0) - k[i]) * damp(0.8, dt);
    (m.uniforms.uBand.value as THREE.Vector3).fromArray(k.map((v, i) => v * (0.5 + 0.16 * Math.sin(t * 1.5 - i)))); body.visible = on; d.body.visible = !on; if (on) for (const b of d.bands) b.visible = false;
  };
  return { body, m: m as UMat, set: (v: boolean) => { on = v; body.visible = v; d.body.visible = !v; } };
}

export async function proef(g: Game) {
  const [a, b, c] = await Promise.all([load(kleur, true), load(normaal, false), load(stof, false)]), geo = model(), n = dress(g.p.diver, geo, [a, b, c]);
  g.shadows.add(n.body); let nieuw = !/[?&]duiker=oud/.test(location.search); const tag = document.createElement('div');
  tag.style.cssText = 'position:fixed;left:18px;bottom:16px;font:13px system-ui;color:#eaf6f7;opacity:.75;pointer-events:none;text-shadow:0 1px 3px #0008;z-index:9'; document.body.append(tag);
  const set = (v: boolean) => { nieuw = v; n.set(v); tag.textContent = `Proef: ${v ? 'nieuwe' : 'oude'} duiker (toets B wisselt)`; }; set(nieuw);
  addEventListener('keydown', (e) => { if (e.code === 'KeyB' && !e.repeat) set(!nieuw); }); (window as unknown as { __duiker: unknown }).__duiker = { ...n, set };
}
