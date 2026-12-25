// Vergelijkt de oude en de nieuwe duiker (proef) op dezelfde plek en in dezelfde houding.
// JOB=stand[,stand…]; standen: dicht achter zij voor sprint diep banden
export default async ({ p, out }) => {
  await p.evaluate(() => { localStorage.clear(); const g = __game; g.auto = false; g.reset(); g.play(); g.q = 0; g.resize(); g.overlay = false; g.ui.el.dbg.style.display = 'none'; g.sim(4); g.hint = () => {}; });
  // stand: diepteplek, camera (hoek opzij, hoek omhoog, afstand), snelheid, heiligdommen
  const T = { dicht: ['ondiep', 2.55, 0.75, 1.25, 'hang', 0], achter: ['ondiep', 2.75, 0.32, 2.5, 'zwem', 0], zij: ['ondiep', 1.35, 0.12, 2.3, 'hang', 0], voor: ['ondiep', 0.42, -0.05, 1.7, 'hang', 0], sprint: ['ondiep', 2.2, 0.5, 2.9, 'sprint', 0], diep: ['diep', 2.5, 0.35, 2.4, 'zwem', 1], banden: ['diep', 2.2, 0.6, 2.7, 'hang', 3], spel: ['ondiep', 0, 0, 0, 'zwem', 0] };
  for (const n of process.env.JOB.split(',')) for (const v of [false, true]) {
    const r = await p.evaluate(([[plek, az, el, d, doe, sh], v]) => {
      const g = __game, V = (x, y, z) => g.p.pos.clone().set(x, y, z), N = g.nodes; g.save.shrines = sh; g.p.diver.tier = sh; const at = plek === 'diep' ? N.s3 : N.s1; __duiker.set(v); g.god = true; g.p.lamp = plek === 'diep';
      g.p.teleport(V(at.x + 4, at.y + (plek === 'diep' ? 3 : 9), at.z + 16), 3.14); g.p.pitch = 0; g.hurt = 0; g.sim(sh ? 160 : 60); g.p.pitch = 0; g.p.quat.setFromAxisAngle(V(0, 1, 0), 3.14); g.p.diver.root.quaternion.copy(g.p.quat); g.p.diver.phase = 0;
      for (let i = 0; i < 90; i++) { if (doe !== 'hang') g.p.vel.copy(V(0, 0, 1).applyQuaternion(g.p.quat).multiplyScalar(doe === 'sprint' ? 9 : 3.4)); g.p.diver.animate(1 / 60, doe === 'hang' ? 0 : doe === 'sprint' ? 9 : 3.4, doe === 'hang' ? 0 : 1, 0, 0, doe === 'sprint' ? 1 : 0, 0); }
      g.p.diver.root.visible = true; g.p.diver.ribbon.mesh.visible = false; const c = g.p.cam, R = g.p.diver.root; if (d) { const o = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).applyQuaternion(R.quaternion), m = V(0, 0.03, n0(az)).applyQuaternion(R.quaternion).add(R.position); function n0(a) { return a < 0.6 ? 0.45 : -0.25; } c.position.copy(m).add(o); c.up.set(0, 1, 0); c.lookAt(m); c.updateMatrixWorld(); }
      for (let i = 0; i < 4; i++) g.draw(); return [g.stats.calls, (g.stats.tris / 1e6).toFixed(2) + 'M']; }, [T[n], v]);
    await p.screenshot({ path: `${out}/${n}-${v ? 'nieuw' : 'oud'}.png` }); console.log(n, v ? 'nieuw' : 'oud', r.join(' '));
  }
};
