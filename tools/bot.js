// Speelt de game zoals een speler dat zou doen: alleen kijken, zwemmen, sprinten en de lamp.
// Wordt in de pagina geladen; window.__bot.run(sec) speelt door zonder beeld.
(() => {
  const g = window.__game, V = (x, y, z) => g.p.pos.clone().set(x, y, z), key = (c, d) => g.input.fake(c, d), log = [], ev = (k, x = '') => log.push([Math.round(g.save.time), k, x, g.p.pos.toArray().map(Math.round).join(' ')]);
  let path = [], goal = null, plan = 0, stuck = 0, lastP = g.p.pos.clone(), faints = 0, n = { sp: 0, sh: 0, rel: 0 }, wasFaint = false, lampT = 0, dodge = 0, side = 1, avoid = {}, watchT = 0, st = {};
  const N = g.nodes, want = { tour: true };
  const aim = (to, k = 0.14) => { const d = to.clone().sub(g.p.cam.position).normalize(), yaw = Math.atan2(d.x, d.z), pit = Math.asin(Math.max(-0.99, Math.min(0.99, d.y))); let dy = yaw - g.p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); g.p.yaw += dy * k; g.p.pitch += (pit - g.p.pitch) * k; return Math.abs(dy) + Math.abs(pit - g.p.pitch); };
  const swim = (to) => { const d = to.clone().sub(g.p.pos), l = d.length(); const a = g.p.cam.position; const t = g.p.pos.clone().add(d.normalize().multiplyScalar(30)); const e = Math.atan2(d.x, d.z); let dy = e - g.p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); g.p.yaw += dy * 0.12; g.p.pitch += (Math.asin(Math.max(-0.99, Math.min(0.99, d.y))) - g.p.pitch) * 0.12; void a; void t; key('KeyW', Math.abs(dy) < 1.2); return l; };
  const routeTo = (node, pos) => { const p = g.p.pos, a = g.nav.nearest(p, (q) => g.w.visible(p, q, 0.5)); path = g.nav.route(a, node).map((k) => N[k].clone()); if (pos) path.push(pos); while (path.length > 1 && g.w.visible(p, path[1], 0.7)) path.shift(); };
  const step = (dt) => {
    const S = g.save, P = g.p.pos; for (const c of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyC', 'ShiftLeft', 'KeyF']) key(c, false);
    if (S.species.length > n.sp) { for (const id of S.species.slice(n.sp)) ev('soort', id); n.sp = S.species.length; plan = 0; } if (S.shrines > n.sh) { n.sh = S.shrines; ev('HEILIGDOM', n.sh); plan = 0; } if (S.relics.length > n.rel) { n.rel = S.relics.length; ev('lamp', S.relics[n.rel - 1]); }
    const f = g.faint > 0; if (f && !wasFaint) { faints++; ev('flauw', `druk ${g.pressure.toFixed(2)} letsel ${g.hurt.toFixed(2)}`); plan = 0; } wasFaint = f;
    for (const k of ['shark', 'squid', 'colossus']) if (g[k].state !== st[k]) { if (!(k === 'colossus' && !g[k].group.visible)) ev(k, g[k].state); st[k] = g[k].state; }
    if (g.ending.on || g.wake > 0 || f) { g.sim(1, dt); return; }
    const th = g.active(); const lampWant = P.y < -165 && !(th && th !== g.shark && (window.__bot.careful ?? true) && th.danger > 0.3); lampT -= dt; if (g.p.lamp !== lampWant && lampT < 0) { key('KeyF', true); lampT = 1; }
    if (th && th.state !== 'leave' && (th.state === 'charge' || th.state === 'lunge') && (window.__bot.careful ?? true)) { const d = P.clone().sub(th.pos).normalize(); if (dodge <= 0) side = Math.random() < 0.5 ? 1 : -1; dodge = 0.5; const s = V(d.z * side, 0.25, -d.x * side); swim(P.clone().add(s.multiplyScalar(12))); key('KeyW', true); if (th.st > 0.12) key('ShiftLeft', true); g.sim(1, dt); return; } dodge -= dt;
    plan -= dt; if (plan <= 0) { plan = 3; const q = g.goal(); goal = q; if (q) { const an = g.fauna.all.filter((a) => a.s.id === g.goalName).sort((a, b) => a.near - b.near)[0]; goal.an = an; routeTo(q.node, an ? null : q.pos); } }
    if (goal?.an) { const a = goal.an, F = a.focus(P, V(0, 0, 0)), d = F.distanceTo(P), see = g.w.visible(P, F, 0.1); if (see && d < a.s.obs * 2.6) { watchT += dt; aim(F, 0.12); const slow = d < a.s.obs * 1.7; if (d > a.s.obs * 0.72) key('KeyW', !slow || g.p.vel.length() < 2.1); if (d < a.s.obs * 0.35) key('KeyS', true); if (Math.abs(F.y - P.y) > 3) key(F.y > P.y ? 'Space' : 'KeyC', !slow || g.p.vel.length() < 2.1); if (watchT > 70) { ev('geeft op', a.s.id); watchT = 0; } g.sim(1, dt); return; } else watchT = 0; if (see) { swim(F); g.sim(1, dt); return; } if (!path.length) path = [F.clone()]; }
    if (path.length) { const l = swim(path[0]); if (l < 4.5 || (path.length > 1 && g.w.visible(P, path[1], 0.8))) path.shift(); if (P.y < -40 && l > 18 && g.p.cool <= 0 && Math.random() < 0.004) key('ShiftLeft', true); } else plan = Math.min(plan, 0.2);
    stuck += dt; if (stuck > 6) { if (P.distanceTo(lastP) < 2.5 && watchT === 0) { ev('vast', goal ? g.goalName : '-'); window.__bot.jam++; g.p.yaw += 1.6; key('Space', true); plan = 0; } lastP = P.clone(); stuck = 0; }
    g.sim(1, dt);
  };
  window.__bot = { log, careful: true, jam: 0, run(sec, until) { const t0 = performance.now(), T = g.save.time; let i = 0; while (i++ < sec * 30) { step(1 / 30); if (g.mode === 'end' || (until && until(g))) break; } return { spel: +(g.save.time - T).toFixed(0), echt: +((performance.now() - t0) / 1000).toFixed(1), faints, mode: g.mode, soorten: g.save.species.length, heiligdommen: g.save.shrines, pos: g.p.pos.toArray().map(Math.round) }; } };
})();
