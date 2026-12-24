import * as THREE from 'three';
import { clamp, smooth, v3 } from '../core/math';
import { G, type UMat } from './materials';

const CAST = 1;                                   // laag voor alles wat een schaduw werpt
const REACH = 38;                                 // halve breedte van het zonnevlak rond de duiker

/**
 * Eén schaduwkaart voor de hele game. Boven in het water kijkt hij mee met de zon,
 * beneden in het donker met de duiklamp. De kaart wordt getekend met dezelfde vertexshaders
 * als het beeld, dus alles wat zwaait en zwemt heeft een kloppende schaduw.
 */
export class Shadows {
  private rt: THREE.WebGLRenderTarget | null = null; private sun = new THREE.OrthographicCamera(-REACH, REACH, REACH, -REACH, 1, 150); private lamp = new THREE.PerspectiveCamera(84, 1, 0.35, 48); private list: { o: THREE.Mesh; m: THREE.Material; t: THREE.Material }[] = []; private twins = new Map<THREE.Material, THREE.Material>(); private size = 0; private tick = 0; private bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); private mode = ''; calls = 0; tris = 0;
  constructor() { this.sun.layers.set(CAST); this.lamp.layers.set(CAST); }
  /** Laat alles onder dit object een schaduw werpen. */
  add(root: THREE.Object3D, skip: THREE.Object3D[] = []) {
    if (skip.includes(root)) return; for (const c of root.children) this.add(c, skip);
    ((o: THREE.Object3D) => {
      if (!(o instanceof THREE.Mesh)) return; const m = o.material as UMat; if (!m.isShaderMaterial || m.transparent || !m.uniforms.uHi) return;
      let t = this.twins.get(m); if (!t) { const q = new THREE.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }', defines: { ...m.defines }, side: THREE.DoubleSide, colorWrite: false }); q.uniforms = m.uniforms; this.twins.set(m, (t = q)); }
      o.layers.enable(CAST); this.list.push({ o, m, t });
    })(root);
  }
  /** Alle schaduwshaders alvast bouwen tijdens het laden, zodat er later niets hapert. */
  warm(r: THREE.WebGLRenderer, scene: THREE.Scene) { for (const e of this.list) e.o.material = e.t; const m = G.uShMap.value; G.uShMap.value = null; r.compile(scene, this.lamp); G.uShMap.value = m; for (const e of this.list) e.o.material = e.m; }
  /** Na een ander beeld (logboek) meteen opnieuw tekenen. */
  stale() { this.mode = ''; }
  /** 0 = uit. */
  resize(n: number) {
    if (n === this.size) return; this.size = n; this.rt?.dispose(); this.rt = null; G.uShMap.value = null; this.mode = ''; if (!n) { G.uShK.value.set(0, 0, 0, 0); return; }
    const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; this.rt = new THREE.WebGLRenderTarget(n, n, { depthTexture: d, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  }
  update(r: THREE.WebGLRenderer, scene: THREE.Scene, p: THREE.Vector3, look: THREE.Vector3, lampP: THREE.Vector3, lampK: number, every: number, prep: (on: boolean) => void) {
    const k = G.uShK.value; this.calls = this.tris = 0; if (!this.rt) { k.set(0, 0, 0, 0); return; }
    const sun = p.y > -168, on = sun || lampK > 0.05; if (!on) { k.set(0, 0, 0, 0); this.mode = ''; return; } const mode = sun ? 'zon' : 'lamp'; if (mode === this.mode && this.tick++ % every) return; this.mode = mode; const c = sun ? this.sun : this.lamp;
    if (sun) {
      // vastklikken op hele texels: anders kruipen de randen als je zwemt
      const d = G.uSunDir.value, at = p.clone().addScaledVector(v3(look.x, 0, look.z), 16); c.up.set(0, 0, 1); c.position.copy(at).addScaledVector(d, 75); c.lookAt(at); c.updateMatrixWorld(); const px = (REACH * 2) / this.size, q = at.clone().applyQuaternion(c.quaternion.clone().invert()), s = v3(Math.round(q.x / px) * px - q.x, Math.round(q.y / px) * px - q.y, 0).applyQuaternion(c.quaternion); c.position.add(s); k.set(smooth(-168, -140, p.y) * 0.86, 0, 1 / this.size, px * 1.6);
    } else { c.up.set(0, 1, 0); if (Math.abs(look.y) > 0.97) c.up.set(1, 0, 0); c.position.copy(lampP); c.lookAt(v3().copy(lampP).add(look)); k.set(0, clamp(lampK) * smooth(-168, -178, p.y), 1 / this.size, 0.05); }
    c.updateMatrixWorld(); if (c instanceof THREE.PerspectiveCamera) c.updateProjectionMatrix(); G.uShM.value.copy(this.bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // tijdens het tekenen van de kaart mag niemand hem lezen
    const map = this.rt.depthTexture; G.uShMap.value = null; prep(true); for (const e of this.list) e.o.material = e.t; const rt = r.getRenderTarget(), ac = r.autoClear; r.autoClear = true; r.setRenderTarget(this.rt); r.render(scene, c); this.calls = r.info.render.calls; this.tris = r.info.render.triangles; r.setRenderTarget(rt); r.autoClear = ac; for (const e of this.list) e.o.material = e.m; prep(false); G.uShMap.value = map;
  }
}
