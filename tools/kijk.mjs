// Zet modellen in het spel voor de camera en maakt er beelden van, om de Blender-modellen te keuren.
// JOB=duiker.dicht,manta.voor,dover.spread …; duiker: dicht achter zij voor sprint diep banden; dieren: zij voor boven onder schuin; relic: 0 1 2 3; dover: oog kop swim spread grab crouch cradle bek
export default async ({ p, out }) => {
  await p.evaluate(() => { localStorage.clear(); const g = __game; g.auto = false; g.reset(); g.play(); g.q = 0; g.resize(); g.overlay = false; g.ui.el.dbg.style.display = 'none'; g.god = true; g.sim(4); g.hint = () => {};
    window.V = (x, y, z) => g.p.pos.clone().set(x, y, z);
    window.cam = (m, o, up) => { const c = g.p.cam; c.position.copy(m).add(o); c.up.copy(up ?? V(0, 1, 0)); c.lookAt(m); c.up.set(0, 1, 0); c.updateMatrixWorld(); g.p.diver.ribbon.mesh.visible = false; for (let i = 0; i < 3; i++) g.draw(); return g.stats.calls + ' ' + (g.stats.tris / 1e6).toFixed(2) + 'M'; };
    window.dir = (az, el, d) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d); });
  const T = { dicht: ['ondiep', 2.55, 0.75, 1.25, 'hang', 0], achter: ['ondiep', 2.75, 0.32, 2.5, 'zwem', 0], zij: ['ondiep', 1.35, 0.12, 2.3, 'hang', 0], voor: ['ondiep', 0.42, -0.05, 1.7, 'hang', 0], sprint: ['ondiep', 2.2, 0.5, 2.9, 'sprint', 0], diep: ['diep', 2.5, 0.35, 2.4, 'zwem', 1], banden: ['diep', 2.2, 0.6, 2.7, 'hang', 3] };
  const H = { zij: [1.45, 0.1, 1.25], voor: [0.45, 0.05, 1.2], boven: [2.5, 0.8, 1.3], onder: [0.9, -0.6, 1.2], schuin: [0.9, 0.35, 1.15], kop: [0.7, 0.12, 0.75], achter: [2.7, 0.25, 1.3] };
  for (const job of process.env.JOB.split(',')) {
    const [wie, hoe = 'zij'] = job.split('.'); let r;
    if (wie === 'duiker') r = await p.evaluate(([plek, az, el, d, doe, sh]) => {
      const g = __game, N = g.nodes; g.save.shrines = sh; g.p.diver.tier = sh; const at = plek === 'diep' ? N.s3 : N.s1; g.p.lamp = plek === 'diep';
      g.p.teleport(V(at.x + 4, at.y + (plek === 'diep' ? 3 : 9), at.z + 16), 3.14); g.p.pitch = 0; g.hurt = 0; g.sim(sh ? 160 : 60); g.p.pitch = 0; g.p.quat.setFromAxisAngle(V(0, 1, 0), 3.14); g.p.diver.root.quaternion.copy(g.p.quat); g.p.diver.phase = 0;
      for (let i = 0; i < 90; i++) { if (doe !== 'hang') g.p.vel.copy(V(0, 0, 1).applyQuaternion(g.p.quat).multiplyScalar(doe === 'sprint' ? 9 : 3.4)); g.p.diver.animate(1 / 60, doe === 'hang' ? 0 : doe === 'sprint' ? 9 : 3.4, doe === 'hang' ? 0 : 1, 0, 0, doe === 'sprint' ? 1 : 0, 0); }
      g.p.diver.root.visible = true; const R = g.p.diver.root; return cam(V(0, 0.03, az < 0.6 ? 0.45 : -0.25).applyQuaternion(R.quaternion).add(R.position), dir(az, el, d).applyQuaternion(R.quaternion));
    }, T[hoe]);
    else if (wie === 'dover') r = await p.evaluate((hoe) => {
      const g = __game, b = g.foe.body; if (g.foe.on) g.foe.stop(); g.jump(4); g.save.foe = 4; const q = g.st.heart.pos.clone().add(V(0, 22, 10)); g.p.teleport(q.clone().add(V(0, 2, 20)), Math.PI); g.p.lamp = true; g.sim(30); b.group.visible = true; b.echo.onT = 0; b.veil = 0; b.dis = 0; b.reset(q, V(0, 0, 1)); b.look.copy(q).add(V(0, 0, 18));
      const [t, o] = { bek: [V(0, -0.6, 1), V(3.5, 0.6, 11)], oog: [V(1.2, 0.9, 1.6), V(2.6, 1.0, 4.2)], kop: [V(0, 0.4, 0), V(7.5, 3, 7.5)], zij: [V(0, 0, -7), V(24, 5, 3)], arm: [V(4, -1, -7), V(8, 3, 6)], spread: [V(0, 0, 0), V(4, 1, 19)], grab: [V(0, 0, 2), V(9, 3, 13)], crouch: [V(0, -1, -3), V(12, 5, 14)], cradle: [V(0, -1, 3), V(10, 3, 12)] }[hoe]; if (hoe !== 'zij' && hoe !== 'arm') b.look.copy(q).add(t).add(o); // hij kijkt de camera aan, zoals hij de speler aankijkt
      const pose = hoe === 'oog' || hoe === 'bek' || hoe === 'kop' || hoe === 'zij' || hoe === 'arm' ? 'swim' : hoe; b.pose = pose; b.reach.copy(q).add(V(0, -2, 8)); b.openT = [1, 1, 1]; b.jawT = hoe === 'bek' ? 0.95 : 0.12; for (let i = 0; i < 240; i++) b.update(1 / 60, g.w); g.p.diver.root.visible = false;
      return cam(t.add(q), o);
    }, hoe);
    else if (wie === 'relic') r = await p.evaluate((i) => { const g = __game, R = g.st.relics[i], q = R.group.children[0].localToWorld(V(0.2, 0.7, 0)); g.p.teleport(q.clone().add(V(0, 1, 5)), Math.PI); g.p.lamp = q.y < -160; g.sim(30); g.p.diver.root.visible = false; return cam(q, V(0.9, 0.9, 2.6).applyAxisAngle(V(0, 1, 0), i * 1.7)); }, +hoe);
    else r = await p.evaluate(([wie, h, hoe]) => {
      const g = __game; let grp, R, pos, own; g.p.diver.root.visible = false;
      if (wie === 'bultrug') { const w = g.moments.whale; own = w; grp = w.group; } else if (['witpunthaai', 'reuzeninktvis', 'slaper'].includes(wie)) { own = { witpunthaai: g.shark, reuzeninktvis: g.squid, slaper: g.colossus }[wie]; grp = own.group; }
      if (own) { if (wie !== 'slaper' && wie !== 'reuzeninktvis') { g.p.teleport(V(20, -30, -20), 0); } else g.p.teleport(V(0, -230, -650), 0); g.sim(20); grp.visible = true; if (wie === 'reuzeninktvis') { const h = g.st.rests[3].pos; g.p.teleport(V(h.x, h.y + 9, h.z + 8), 0); g.p.lamp = true; g.sim(20); grp.position.set(h.x, h.y + 14, h.z - 14); grp.visible = true; } } else { const a = g.fauna.all.find((a) => a.s.id === wie); g.p.teleport(a.pos.clone().add(V(0, 1.5, 9)), Math.PI); g.p.lamp = a.pos.y < -160; g.sim(30); grp = a.group ?? a.mesh; pos = a.pos; }
      g.p.diver.root.visible = false; grp.updateMatrixWorld(true); let big = null; grp.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) { o.geometry.computeBoundingSphere(); if (!big || o.geometry.boundingSphere.radius > big.geometry.boundingSphere.radius) big = o; } });
      const s = big.geometry.boundingSphere, m = s.center.clone().applyMatrix4(big.matrixWorld), sc = big.getWorldScale(V(1, 1, 1)).x, q = big.getWorldQuaternion(g.p.quat.clone()); let d = s.radius * sc * h[2] * 1.7; if (hoe === 'kop') m.copy(V(s.center.x, s.center.y, s.center.z + s.radius * 0.6).applyMatrix4(big.matrixWorld)); return cam(m, dir(h[0], h[1], d).applyQuaternion(q)) + ' straal ' + (s.radius * sc).toFixed(2);
    }, [wie, H[hoe], hoe]);
    await p.screenshot({ path: `${out}/${job}.png` }); console.log(job, r);
  }
};
