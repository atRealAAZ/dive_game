import * as THREE from 'three';
import { mat, G, type UMat } from '../render/materials';
import { SKIN } from '../creatures/models';
import { model } from '../creatures/fauna';
import { ALL, byId } from '../creatures/species';
import type { Environment } from '../render/environment';
import { damp, v3 } from '../core/math';

const POSE: Record<string, [number, number]> = { zeeschildpad: [0.75, 0.5], manta: [0.7, 0.6], pissebed: [0.8, 0.55], lantaarndrager: [0.75, 0.45], slaper: [1.15, 0.08] };
const SMALL: Record<string, number> = { nautilus: 0.72, dumbo: 0.8, clownvis: 0.88, doktersvis: 0.88, zeepaardje: 0.9, wimpelvis: 0.88, maanvis: 0.85, vampierinktvis: 0.88, kroonwever: 0.9 };
const pose = (id: string) => POSE[id] ?? [1.05, 0.1];

/** Draaiende 3D-weergave van het logboek, plus de kleine plaatjes in het overzicht. */
export class Album {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1.6, 0.1, 900); private hold = new THREE.Group(); private mats: UMat[] = []; private id = ''; private spin = 0; private dark = 0; private darkT = 0; private rate = 6;
  constructor(private env: Environment) { this.scene.add(this.hold); }
  private build(id: string) {
    const m = model(id), g = new THREE.Group(), mats: UMat[] = [];
    for (const [q, o] of [[m.geo, m.o], [m.jelly, m.jo]] as const) if (q && o) { const mt = mat(o.jelly ? o : { ...o, skin: SKIN[id] }); mats.push(mt); const x = new THREE.Mesh(q, mt); x.frustumCulled = false; if (o.jelly) x.renderOrder = 3; g.add(x); }
    m.geo.computeBoundingSphere(); const s = m.geo.boundingSphere!; g.children.forEach((c) => c.position.copy(s.center).negate()); const out = new THREE.Group(); out.add(g); out.scale.setScalar((SMALL[id] ?? 1) / s.radius); return { out, mats };
  }
  private light(k: number) {
    G.uFogD.value = 0.0004; G.uCaus.value = 0; G.uAmbUp.value.setRGB(0.55, 0.72, 0.85).multiplyScalar(1.1 * k); G.uAmbDown.value.setRGB(0.12, 0.2, 0.3).multiplyScalar(k); G.uSunC.value.setRGB(1.5, 1.45, 1.3).multiplyScalar(0.8 * k); G.uPL.value.forEach((v) => v.set(0, 9999, 0, 1)); G.uDark.value.set(0, 9999, 0, 1);
    G.uLampP.value.copy(this.cam.position).add(v3(1.2, 1.6, 0)); G.uLampD.value.copy(this.hold.position).sub(G.uLampP.value).normalize(); G.uLampC.value.setRGB(1, 0.92, 0.8).multiplyScalar(0.55 * k);
  }
  show(id: string, known: boolean) {
    this.darkT = known ? 0 : 1; if (this.id === id) return; this.id = id; this.hold.clear(); const b = this.build(id); this.mats = b.mats; this.hold.add(b.out); this.dark = this.darkT; this.spin = pose(id)[0] - 0.5; this.rate = byId[id]?.beh === 'school' ? 6 : 1.8;
  }
  /** Tekent de gekozen soort rechts in beeld, zwevend in het water van zijn eigen zone. */
  frame(dt: number, t: number, asp: number) {
    const z = ALL.find((s) => s.id === this.id)!.zone, y = [-62, -104, -215, -372][z]; this.cam.aspect = asp; this.cam.position.set(0, y, 0); this.cam.lookAt(0, y, -1); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    this.env.update(this.cam.position, dt, 0, 900); this.env.rays.visible = this.env.surface.visible = false; const half = Math.tan(0.262) * 5.2; this.hold.position.set(half * asp * 0.52, y + half * 0.2, -5.2); this.dark += (this.darkT - this.dark) * damp(3, dt);
    this.spin += dt * 0.42; this.hold.rotation.set(pose(this.id)[1], this.spin, 0, 'XYZ'); this.hold.position.y += Math.sin(t * 0.8) * 0.03; this.light((1 - this.dark * 0.985) * 0.62); for (const m of this.mats) { m.uniforms.uPhase.value = t * this.rate; m.uniforms.uGlowMul.value = (1 - this.dark) * 0.7; }
    if (this.env.group.parent !== this.scene) this.scene.add(this.env.group);
  }
  /** Eenmalig tijdens het laden: alle soorten als klein plaatje. */
  thumbs(r: THREE.WebGLRenderer) {
    const W = 176, H = 136, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 50), sc = new THREE.Scene(), buf = new Uint8Array(W * H * 4), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d')!, out: Record<string, string> = {}, bg = r.getClearColor(new THREE.Color()), ba = r.getClearAlpha();
    cam.position.set(0, 0, 5.0); cam.updateMatrixWorld(); const keep = this.cam.position.clone(); this.cam.position.copy(cam.position); this.hold.position.set(0, 0, 0); this.light(0.8); G.uLampC.value.multiplyScalar(0.6);
    for (const s of ALL) {
      const b = this.build(s.id), [ya, pi] = pose(s.id); sc.clear(); sc.add(b.out); b.out.rotation.set(pi, ya + 0.35, 0); for (const m of b.mats) { m.uniforms.uPhase.value = 0.8; m.uniforms.uGlowMul.value = 0.8; }
      r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, W, H, buf); const im = g.createImageData(W, H), d = im.data;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = ((H - 1 - y) * W + x) * 4, o = (y * W + x) * 4, mx = Math.max(buf[a], buf[a + 1], buf[a + 2]) / 255, al = Math.max(buf[a + 3] / 255, Math.pow(mx, 0.6)); for (let k = 0; k < 3; k++) { const c = Math.pow(buf[a + k] / 255, 1 / 2.2); d[o + k] = 255 * Math.min(1, al > 0.02 ? c / Math.max(al, 0.35) : 0); } d[o + 3] = 255 * al; }
      g.putImageData(im, 0, 0); out[s.id] = cv.toDataURL(); for (const m of b.mats) m.dispose();
    }
    r.setRenderTarget(null); r.setClearColor(bg, ba); rt.dispose(); this.cam.position.copy(keep); return out;
  }
}
