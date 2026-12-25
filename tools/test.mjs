// Regels van de game controleren in een echte browser: geheimen, rustpunten, flauwvallen, lichtspoor, opslag.
// Gebruik (met `npm run dev -- --port 5199` ernaast): node tools/play.mjs /tmp/uit tools/test.mjs
import fs from 'fs';
const here = new URL('.', import.meta.url);
export default async ({ p, shot, errors }) => {
  await p.evaluate(fs.readFileSync(new URL('bot.js', here), 'utf8')); let fails = 0; const ok = (n, v, x = '') => { if (!v) fails++; console.log((v ? 'goed ' : 'FOUT ') + n, x); };
  await p.evaluate(() => { localStorage.clear(); __game.reset(); __game.play(); __game.ui.el.dbg.style.display = 'none'; });
  // verloren lampen: elke geheime plek is zwemmend te bereiken
  for (const [i, from, node, zone] of [[0, 'edge', 'ledge', 0], [1, 'west2', 'pocket2', 1], [2, 'garden', 'pocket3', 2], [3, 'forestW', 'pocket4', 3]]) {
    const r = await p.evaluate(([i, from, node, zone]) => { const g = __game; g.jump(zone); g.p.teleport(g.nodes[from].clone(), 0); const R = g.st.relics[i], real = g.goal; g.goal = () => { g.goalName = R.id; return { node, pos: R.pos.clone() }; }; const t = g.save.time; __bot.run(150, () => R.found); g.goal = real; return { found: R.found, s: Math.round(g.save.time - t), druk: +g.pressure.toFixed(2), saved: JSON.parse(localStorage.getItem('diepte-save-v1')).relics }; }, [i, from, node, zone]);
    ok('verloren lamp ' + (i + 1), r.found && r.saved.length === i + 1, `${r.s} s, druk ${r.druk}`); await shot('lamp' + (i + 1));
  }
  // rustpunten branden als je erlangs zwemt en worden het nieuwe startpunt
  ok('rustpunten', ...(await p.evaluate(() => { const g = __game; const o = g.st.rests.map((r) => { g.p.teleport(r.spawn.clone(), 0); g.sim(5); return r.on && g.save.checkpoint === r.id; }); return [o.every(Boolean), o.join(' ')]; })));
  // te diep: eerst voelbaar, dan flauwvallen en terug bij het laatste rustpunt, met behoud van ontdekkingen
  await p.evaluate(() => { for (const c of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyC', 'ShiftLeft', 'KeyF']) __game.input.fake(c, false); });   // de testspeler kan nog een toets vasthouden
  const f = await p.evaluate(() => { const g = __game; g.reset(); g.play(); g.discovered('manta', g.p.pos); g.save.checkpoint = 'r1'; g.p.teleport(g.nodes.mid2.clone(), 0); const t0 = g.save.time; let warn = 0; while (g.faint <= 0 && g.save.time - t0 < 60) { g.sim(1); if (!warn && g.post.u.uPress.value > 0.15) warn = g.save.time - t0; } const t1 = g.save.time - t0; g.sim(150); return { warn: +warn.toFixed(1), t: +t1.toFixed(1), ver: +g.p.pos.distanceTo(g.spotOf('r1')).toFixed(1), soorten: g.save.species.length, fade: +g.post.u.uFade.value.toFixed(2), druk: g.pressure }; });
  ok('flauwvallen', f.t > 4 && f.t < 30 && f.warn < f.t * 0.5 && f.ver < 6 && f.soorten === 1 && f.fade > 0.8, JSON.stringify(f));
  // even te diep mag
  ok('even te diep mag', ...(await p.evaluate(() => { const g = __game; g.p.teleport(g.nodes.ledge.clone().setY(-55), 0); g.sim(300); const d = g.pressure; g.p.teleport(g.nodes.arch.clone(), 0); g.sim(150); return [d > 0.12 && d < 0.6 && g.pressure < 0.05, 'na 10 s ' + d.toFixed(2) + ', terug boven ' + g.pressure.toFixed(2) + ' op y ' + g.p.pos.y.toFixed(0)]; })));
  // het lichtspoor verschijnt als je dwaalt
  ok('lichtspoor', ...(await p.evaluate(() => { const g = __game; g.jump(0); /* gezelschap weghalen: met een dier erbij zwijgt het spoor */ for (const a of g.fauna.all) if (a.pos.distanceTo(g.p.pos) < 70) { a.pos.x -= 90; a.home.x -= 90; a.goal.copy(a.home); } g.p.yaw = 3.1; g.idle = 0; g.wisp = null; g.wispT = 0; let t = 0; while (!g.wisp && t < 60) { g.sim(1); t += 1 / 30; } const ver = g.wisp ? g.wisp.path[g.wisp.path.length - 1].distanceTo(g.p.pos) : 0; g.sim(75); /* is het dier vlakbij, dan is het spoor zo klaar met wijzen */ return [ver > 0 && t > 10 && (!!g.wisp || ver < 25), 'na ' + t.toFixed(0) + ' s, doel op ' + ver.toFixed(0) + ' m']; }))); await shot('lichtspoor');
  // automatische kwaliteit, met nagebootste machines (vsync op 60 Hz): [naam, rekentijd per beeld in de hoogste stand, vaste rem]
  const q = await p.evaluate(() => { const g = __game, px = [1, 0.85, 0.62, 0.38, 0.24, 0.17], out = {}; const run = (f, n) => { for (let i = 0; i < 90 * n; i++) g.adapt(f(g.q)); return g.q; };
    const fresh = () => { g.q = 0; g.qCap = 0; g.good = 0; g.hold = 0; g.trail = []; g.frames = []; g.stats.ms = 3; g.resize(); }; const sync = (ms) => Math.max(1, Math.ceil(ms / 16.67)) * 16.67;
    fresh(); out.snel = run(() => 16.67, 60); fresh(); out.krap = run((k) => sync(22 * px[k]), 30); fresh(); out.traag = run((k) => sync(40 * px[k]), 30); fresh(); out.heelTraag = run((k) => sync(90 * px[k]), 30); fresh(); out.energiebesparing = run(() => 33.3, 30); fresh(); return out; });
  ok('automatische kwaliteit', q.snel === 0 && q.krap === 2 && q.traag === 3 && q.heelTraag === 5 && q.energiebesparing === 0, JSON.stringify(q));
  console.log(fails ? fails + ' FOUT(EN)' : 'alle regels kloppen'); if (fails) errors.push(fails + ' regels');
};
