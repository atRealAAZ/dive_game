import * as THREE from 'three';
import { Terrain } from './world/terrain';
import { Environment } from './render/environment';
import { Post } from './render/post';
import { Player } from './player/player';
import { G } from './render/materials';
import { START } from './world/layout';
document.body.style.margin='0';
const cv = document.getElementById('c') as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: false }); r.info.autoReset = true;
r.setSize(innerWidth, innerHeight); const scene = new THREE.Scene(); const T = new Terrain();
const t0 = performance.now(); for (const _ of T.build()); console.log('build', performance.now() - t0, T.chunks.size, T.triangles);
const env = new Environment({ snow: 2600 }); const post = new Post(r); post.resize(innerWidth, innerHeight, 0);
const p = new Player(T, env.bubbles); p.teleport(START.clone());
scene.add(T.group, env.group, p.diver.root, p.diver.ribbon.mesh);
(window as any).T = T;
(window as any).shot = (x: number, y: number, z: number, yaw: number, pitch: number, o: any = {}) => {
  p.teleport(new THREE.Vector3(x, y, z), yaw); p.pitch = pitch;
  const inp: any = { lookX: o.lx ?? 0, lookY: 0, moveX: o.mx ?? 0, moveY: 0, moveZ: o.mz ?? 0, sprint: !!o.sprint };
  p.camDist = o.dist ?? 5.4; p.diver.tier = o.tier ?? 0; p.lamp = !!o.lamp;
  for (let i = 0; i < (o.n ?? 90); i++) { G.uTime.value += 1 / 60; p.update(1 / 60, inp, 0); env.bubbles.update(1 / 60, 800); }
  if (o.orbit !== undefined) { const d = o.od ?? 3; p.cam.position.set(p.pos.x + Math.sin(o.orbit) * d, p.pos.y + (o.oy ?? 0.5), p.pos.z + Math.cos(o.orbit) * d); p.cam.lookAt(p.pos); p.cam.updateMatrixWorld(); }
  p.cam.aspect = innerWidth / innerHeight; p.cam.updateProjectionMatrix();
  env.update(p.cam.position, 1 / 60, 1, innerHeight); T.cull(p.cam.position, env.far);
  G.uPlayer.value.copy(p.pos); G.uLampC.value.set(0xffe2b0).multiplyScalar(p.lampK * 1.6);
  const l = p.look(); G.uLampD.value.copy(l); G.uLampP.value.copy(p.pos).addScaledVector(l, 0.8);
  post.u.uExp.value = env.exposure;
  const s = post.render(scene, p.cam); return [p.pos.toArray().map((v) => +v.toFixed(1)), s, r.info.programs?.length];
};
(window as any).ready = true;
