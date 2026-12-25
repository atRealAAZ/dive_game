// Botst de duiker echt tegen alles wat stevig oogt, zonder ergens vast te raken?
// Gebruik: JOB=vorm|koraal|dieren|vrij|vast node tools/play.mjs /tmp/uit tools/botsen.mjs   (zonder JOB: alles)
export default async ({ p, errors }) => {
  const J = process.env.JOB?.split(','), run = (j) => !J || J.includes(j); let fails = 0; const ok = (n, v, x = '') => { if (!v) fails++; console.log((v ? 'goed ' : 'FOUT ') + n, x); };
  await p.evaluate(() => {
    localStorage.clear(); const g = __game; g.reset(); g.play(); g.jump(4); g.save.foe = 4; g.streams.update = () => {}; g.shark.update = g.squid.update = () => {}; g.colossus.peace = true; g.press = () => {}; g.places = () => {}; g.ending.start = () => {};
    const V = (x = 0, y = 0, z = 0) => g.p.pos.clone().set(x, y, z); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, dirR = () => V(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
    const keys = (c, d) => g.input.fake(c, d), look = (d) => { g.p.yaw = Math.atan2(d.x, d.z); g.p.pitch = Math.asin(Math.max(-0.98, Math.min(0.98, d.y))); }, T = { pen: 0, n: V(), body: null };
    const pen = (q, r, m = true) => { T.pen = Math.max(0, r - g.w.dist(q)); g.w.solids.touch(q, r, T, true, m); return T.pen; };
    // zwem met echte toetsen naar een punt toe; geeft terug hoe diep het midden van de duiker ergens in kwam
    const ram = (from, to, sec, sprint, each) => { g.p.teleport(from.clone(), 0); g.p.freeAt = 1e9; g.p.vel.copy(to()).sub(from).setLength(4.5); let deep = 0; for (let i = 0; i < sec * 60; i++) { look(to().clone().sub(g.p.pos).normalize()); keys('KeyW', true); keys('ShiftLeft', !!sprint && i === 5); g.sim(1, 1 / 60); deep = Math.max(deep, pen(g.p.pos, 0.62, false)); each?.(); } keys('KeyW', false); keys('ShiftLeft', false); return deep; };
    // alleen binnen het speelgebied: aan de rand duwt de stroming je terug
    const inside = (c) => Math.abs(c.x) < 165 && c.z < 140 && !(c.y > -140 && c.z < -405), blobs = [...new Set([...g.w.solids.blobs.values()].flat())].filter((b) => inside(b.c)); window.B = { V, R, dirR, keys, look, pen, ram, blobs };
  });
  if (run('vorm')) {
    const r = await p.evaluate(() => { const { V, R, pen, ram } = B, g = __game, T = g.w.solids.T, n = g.w.solids.count, bad = []; let done = 0, worst = 0, tries = 0, raak = 0; const t0 = performance.now();
      while (done < 130 && tries++ < 6000) { const i = Math.floor(R() * n) * 9, a = V(T[i], T[i + 1], T[i + 2]), b = V(T[i + 3], T[i + 4], T[i + 5]), c = V(T[i + 6], T[i + 7], T[i + 8]), m = a.clone().add(b).add(c).multiplyScalar(1 / 3), N = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); if (R() < 0.5) N.negate(); const s = m.clone().addScaledVector(N, 3); if (pen(s, 0.8) > 0 || pen(m.clone().addScaledVector(N, 1.6), 0.8) > 0) continue;
        const d = ram(s, () => m, 1.5, done % 3 === 0); done++; if (g.p.touched > g.p.t - 1.5) raak++; worst = Math.max(worst, d); if (d > 0.3) bad.push(m.toArray().map((x) => x.toFixed(0)).join(',') + ' ' + d.toFixed(2)); }
      return { done, raak, driehoeken: n, diepst: +worst.toFixed(2), bad, s: +((performance.now() - t0) / 1000).toFixed(1) }; });
    ok('bouwwerken houden je tegen', r.done >= 100 && r.raak > r.done * 0.95 && r.bad.length === 0, JSON.stringify(r));
  }
  if (run('koraal')) {
    const r = await p.evaluate(() => { const { V, R, dirR, pen, ram, blobs } = B, g = __game; let done = 0, tries = 0, inside = 0, worst = 0, raak = 0; const t0 = performance.now(), bad = [];
      while (done < 170 && tries++ < 9000) { const s = blobs[Math.floor(R() * blobs.length)]; if (Math.max(s.h.x, s.h.y, s.h.z) < 0.45) continue; const d = dirR(); if (d.y < -0.2) d.y *= -1; const f = s.c.clone().addScaledVector(d, Math.max(s.h.x, s.h.y, s.h.z) + 2.4); if (pen(f, 0.8) > 0) continue; const Q = s.q.clone().conjugate(); let k = 9; const dd = ram(f, () => s.c, 1.9, done % 3 === 0, () => { const l = g.p.pos.clone().sub(s.c).applyQuaternion(Q); k = Math.min(k, Math.hypot(l.x / s.h.x, l.y / s.h.y, l.z / s.h.z)); }); done++; if (g.p.touched > g.p.t - 1.9) raak++; worst = Math.max(worst, dd); if (k < 1) { inside++; bad.push(k.toFixed(2)); } }
      return { done, raak, planten: blobs.length, binnenin: inside, diepst: +worst.toFixed(2), bad, s: +((performance.now() - t0) / 1000).toFixed(1) }; });
    ok('koraal en paddenstoelen houden je tegen', r.done >= 120 && r.raak > r.done * 0.95 && r.binnenin === 0, JSON.stringify(r));
  }
  if (run('dieren')) {
    const r = await p.evaluate(() => { const { V, dirR, ram, pen } = B, g = __game, out = {}, seen = new Set(); let bad = 0;
      for (const a of g.fauna.all) { if (seen.has(a.s.id) || a.mem) continue; seen.add(a.s.id); let deep = 0, hit = 0, big = 0; for (let k = 0; k < 4; k++) { const d = dirR(); d.y = Math.abs(d.y) * 0.5; d.normalize(); const f = a.pos.clone().addScaledVector(d, 5); if (pen(f, 0.8) > 0) continue; ram(f, () => a.pos, 2, false, () => { g.p.freeAt = 1e9; const Q = V(); for (const b of g.w.solids.bodies) { if (b.owner && b.owner !== a) continue; big++; Q.copy(g.p.pos).sub(b.c).applyQuaternion(b.q.clone().conjugate()); const q = Math.hypot(Q.x / b.h.x, Q.y / b.h.y, Q.z / b.h.z); if (b.soft === 0 && q < 0.8) deep++; if (Math.hypot(Q.x / (b.h.x + 0.7), Q.y / (b.h.y + 0.7), Q.z / (b.h.z + 0.7)) < 1) hit++; } }); } if (big) out[a.s.id] = `raak ${hit} erin ${deep}`; if (deep > 6) bad++; }
      return { bad, out }; });
    ok('dieren zijn stevig', r.bad === 0, JSON.stringify(r.out));
  }
  if (run('vrij')) {
    const r = await p.evaluate(() => { const { pen } = B, g = __game, o = []; for (const [k, v] of Object.entries(g.nodes)) { const d = pen(v, 0.62, false); if (d > 0.12) o.push(k + ' ' + d.toFixed(2)); } for (const q of [...g.st.rests.map((x) => [x.id, x.spawn]), ...g.st.shrines.map((x) => [x.id, x.standing])]) { const d = pen(q[1], 0.62, false); if (d > 0.12) o.push(q[0] + ' ' + d.toFixed(2)); }
      // tijd per beeld: midden in het drukste rif, in het wrak en bij het hart
      const T = { pen: 0, n: g.p.pos.clone(), body: null }, ms = {}; for (const [n, q] of [['rif', g.nodes.start], ['wrak', g.nodes.wreck1 ?? g.nodes.west2], ['hart', g.nodes.heart]]) { const t = performance.now(); for (let i = 0; i < 4000; i++) { T.pen = 0; g.w.solids.touch(q.clone().set(q.x + (i % 20) - 10, q.y + ((i / 20) % 12) - 6, q.z + ((i / 240) % 16) - 8), 0.62, T); } ms[n] = +((performance.now() - t) / 4000).toFixed(4); } return { dicht: o, 'ms per vraag': ms }; });
    ok('routepunten en startplekken zijn vrij', r.dicht.length === 0, JSON.stringify(r));
  }
  if (run('vast')) {
    // zet de duiker op lastige plekken (net naast iets stevigs) en kijk of er altijd een uitweg is
    const r = await p.evaluate(() => { const { V, R, dirR, keys, look, pen, blobs } = B, g = __game, T = g.w.solids.T, n = g.w.solids.count, bad = [], t0 = performance.now(); let done = 0, tries = 0; const D = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) D.push(V(x, y, z).normalize()); D.sort((a, b) => b.y - a.y);
      while (done < 150 && tries++ < 9000) { let q; if (R() < 0.5) { const s = blobs[Math.floor(R() * blobs.length)]; q = s.c.clone().addScaledVector(dirR(), Math.max(s.h.x, s.h.y, s.h.z) + 0.7); } else { const i = Math.floor(R() * n) * 9; q = V(T[i], T[i + 1], T[i + 2]).addScaledVector(dirR(), 0.9); } if (g.w.dist(q) < 0.62 || pen(q, 0.62) > 0.15) continue; done++; let free = 0;
        for (const d of D) { g.p.teleport(q.clone(), 0); g.p.freeAt = 1e9; for (let i = 0; i < 45; i++) { look(d); keys('KeyW', true); g.sim(1, 1 / 30); if (g.p.pos.distanceTo(q) > 2.2) { free = 1; break; } } if (free) break; } keys('KeyW', false); if (!free) bad.push(q.toArray().map((x) => x.toFixed(1)).join(',')); }
      return { plekken: done, vast: bad, s: +((performance.now() - t0) / 1000).toFixed(1) }; });
    ok('nergens vast', r.vast.length === 0, JSON.stringify(r));
  }
  console.log(fails ? fails + ' FOUT(EN)' : 'botsingen kloppen'); if (fails) errors.push(fails + ' botsfouten');
};
