import * as THREE from 'three';
import { Terrain } from './world/terrain';
import { Environment } from './render/environment';
import { Post } from './render/post';
import { Player } from './player/player';
import { G } from './render/materials';
import { Structures } from './world/structures';
import { Flora } from './world/flora';
import { START } from './world/layout';
document.body.style.margin='0';
const cv = document.getElementById('c') as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: false }); r.info.autoReset = true;
r.setSize(innerWidth, innerHeight); const scene = new THREE.Scene(); const T = new Terrain();
const t0 = performance.now(); for (const _ of T.build()); console.log('build', performance.now() - t0, T.chunks.size, T.triangles);
let t1 = performance.now(); const S = new Structures(T); console.log('structures', performance.now() - t1); t1 = performance.now(); const F = new Flora(T, S.clear); console.log('flora', performance.now() - t1, F.count);
const env = new Environment({ snow: 2600 }); const post = new Post(r); post.resize(innerWidth, innerHeight, 0);
const p = new Player(T, env.bubbles); p.teleport(START.clone());
scene.add(S.group, F.group, T.group, env.group, p.diver.root, p.diver.ribbon.mesh);
(window as any).T = T;
(window as any).shot = (x: number, y: number, z: number, yaw: number, pitch: number, o: any = {}) => {
  p.teleport(new THREE.Vector3(x, y, z), yaw); p.pitch = pitch;
  const inp: any = { lookX: o.lx ?? 0, lookY: 0, moveX: o.mx ?? 0, moveY: 0, moveZ: o.mz ?? 0, sprint: !!o.sprint };
  p.camDist = o.dist ?? 5.4; p.diver.tier = o.tier ?? 0; p.lamp = !!o.lamp;
  for (let i = 0; i < (o.n ?? 90); i++) { G.uTime.value += 1 / 60; p.update(1 / 60, inp, 0); env.bubbles.update(1 / 60, 800); }
  if (o.orbit !== undefined) { const d = o.od ?? 3; p.cam.position.set(p.pos.x + Math.sin(o.orbit) * d, p.pos.y + (o.oy ?? 0.5), p.pos.z + Math.cos(o.orbit) * d); p.cam.lookAt(p.pos); p.cam.updateMatrixWorld(); }
  p.cam.aspect = innerWidth / innerHeight; p.cam.updateProjectionMatrix();
  env.update(p.cam.position, 1 / 60, 1, innerHeight); T.cull(p.cam.position, env.far);
  G.uPlayer.value.copy(p.pos); G.uLampC.value.set(0xffe2b0).multiplyScalar(p.lampK * 5);
  const l = p.look(); G.uLampD.value.copy(l); G.uLampP.value.copy(p.pos).addScaledVector(l, 0.8);
  post.u.uExp.value = env.exposure;
  F.cull(p.cam.position, env.far); S.update(1, G.uTime.value, p.pos, o.tier ?? 0, 0); for (const s of S.shrines) { s.count = o.cnt ?? 0; s.target = o.aw ?? 0; }
  { const gl = [...S.glows].sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos)); G.uPL.value.forEach((v, i) => { const g = gl[i]; v.set(g.pos.x, g.pos.y, g.pos.z, g.r); G.uPLc.value[i].copy(g.color).multiplyScalar(g.k); }); }
  const s = post.render(scene, p.cam); return [p.pos.toArray().map((v) => +v.toFixed(1)), s, r.info.programs?.length];
};
import { MODELS } from './creatures/models';
import { mat } from './render/materials';
const cam2 = new THREE.PerspectiveCamera(30, 1, 0.1, 500);
(window as any).gal = (list: string[], y: number, cols: number, yaw = 0.9, ph = 0.6) => {
  const sc = new THREE.Scene(); env.update(new THREE.Vector3(0, y, 0), 0, 1, 800); const rows = Math.ceil(list.length / cols); const t = performance.now(); let tri = '';
  list.forEach((n, i) => { const m = MODELS[n](); const g = new THREE.Group(); const a = new THREE.Mesh(m.geo, mat(m.o)); a.material.uniforms.uPhase.value = ph; g.add(a); if (m.jelly) { const b = new THREE.Mesh(m.jelly, mat(m.jo!)); b.material.uniforms.uPhase.value = ph; g.add(b); } const s = 9 / m.size; g.scale.setScalar(s); g.rotation.y = yaw; g.position.set(((i % cols) - (cols - 1) / 2) * 11, y - (Math.floor(i / cols) - (rows - 1) / 2) * 8.5, 0); sc.add(g); tri += n + ':' + m.geo.index!.count / 3 + ' '; });
  console.log('models', performance.now() - t, tri);
  cam2.aspect = innerWidth / innerHeight; cam2.position.set(0, y + 1.5, Math.max(rows * 8.5, cols * 11 / cam2.aspect) / 2 / Math.tan(0.262)); cam2.lookAt(0, y, 0); cam2.updateProjectionMatrix(); G.uFogD.value = 0.0008; G.uPL.value.forEach((v) => v.set(0, 9999, 0, 1)); G.uLampP.value.copy(cam2.position); G.uLampD.value.set(0, 0, -1); G.uLampC.value.set(0xffe2b0).multiplyScalar(1.6); env.dome.visible = true; sc.add(env.dome); post.render(sc, cam2); scene.add(env.group); env.group.add(env.dome);
};
(window as any).ready = true;
