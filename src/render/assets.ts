// Modellen uit Blender: één .bin (vorm, skelet, zwembeweging) en drie texturen per model, uit blender/uit. Alles zit in het HTML-bestand.
import * as THREE from 'three';

const FILES = import.meta.glob('../../blender/uit/*.{bin,webp}', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;
export interface Asset { geo: THREE.BufferGeometry; tex: THREE.Texture[] }
const DONE: Record<string, Asset> = {};

/** Kop: punten, hoeken, vlaggen (1 = skelet, 2 = zwembeweging), maat. Daarna de rijen, van breed naar smal. */
function model(src: string) {
  const s = atob(src.slice(src.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  const [n, m, fl] = new Uint32Array(b.buffer, 0, 3), size = new Float32Array(b.buffer, 12, 1)[0]; let o = 16; const take = (l: number) => b.buffer.slice(o, (o += l));
  const P = new Int16Array(take(n * 6)), U = new Uint16Array(take(n * 4)), I = new Uint16Array(take(m * 2)), N = new Int8Array(take(n * 3)), L = new Uint8Array(take(n));
  const g = new THREE.BufferGeometry(), f = (a: ArrayLike<number>, k: number, d: number) => new THREE.BufferAttribute(Float32Array.from(a, (x) => x / d), k);
  g.setAttribute('position', f(P, 3, 32767 / size)); g.setAttribute('normal', f(N, 3, 127)); g.setAttribute('aUV', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(255), 4, true)); g.setAttribute('aGlow', f(L, 1, 20));
  if (fl & 1) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(take(n * 4)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(take(n * 4)), 4, true)); }
  if (fl & 2) { const q = new Float32Array(take(4))[0]; g.setAttribute('aDef', f(new Int8Array(take(n * 3)), 3, 127 / q)); }
  g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
}
async function image(src: string, srgb: boolean) {
  const i = new Image(); i.src = src; await i.decode(); const t = new THREE.Texture(i); t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
/** Pakt alles uit, vóór de wereld gebouwd wordt. */
export async function unpack() {
  const at = (n: string) => FILES[`../../blender/uit/${n}`], names = Object.keys(FILES).filter((k) => k.endsWith('.bin')).map((k) => k.slice(k.lastIndexOf('/') + 1, -4));
  await Promise.all(names.map(async (n) => { DONE[n] = { geo: model(at(n + '.bin')), tex: await Promise.all([image(at(n + '-kleur.webp'), true), image(at(n + '-normaal.webp'), false), image(at(n + '-stof.webp'), false)]) }; }));
}
export const asset = (n: string) => { const a = DONE[n]; if (!a) throw new Error('model ontbreekt: ' + n); return a; };
/** Zet alle texturen alvast op de videokaart, zodat het beeld niet hapert als een dier voor het eerst opduikt. */
export const upload = (r: THREE.WebGLRenderer) => { for (const a of Object.values(DONE)) for (const t of a.tex) r.initTexture(t); };
