// Controleert het eindmonster: eerlijk, te winnen, en netjes bij flauwvallen, pauze en herstart.
// Gebruik (met `npm run dev -- --port 5199` ernaast): node tools/play.mjs /tmp/uit tools/dover.mjs
// DEEL=gevecht of DEEL=rand draait de helft, zodat je ze naast elkaar kunt laten lopen.
import fs from 'fs';
export default async ({ p, errors }) => {
  await p.evaluate(fs.readFileSync(new URL('bot.js', import.meta.url), 'utf8')); let fails = 0; const ok = (n, v, x = '') => { if (!v) fails++; console.log((v ? 'goed ' : 'FOUT ') + n, x); };
  const fight = (o) => p.evaluate((o) => { const g = __game; localStorage.clear(); g.reset(); g.play(); g.jump(5); g.sim(5); Object.assign(__bot, { careful: true, dark: false, slow: 0.1 }, o); let hits = 0, h0 = 0, t = 0, faints = 0, was = false; while (t++ < 30 * 150 && g.save.foe < 4) { __bot.step(1 / 30); if (g.hurt > h0 + 0.2) hits++; h0 = g.hurt; const f = g.faint > 0; if (f && !was) faints++; was = f; } Object.assign(__bot, { careful: true, dark: false, slow: 0.1 }); return { won: g.save.foe === 4, s: Math.round(t / 30), hits, faints }; }, o);
  const D = process.env.DEEL;
  if (D !== 'rand') for (const [n, o, f] of [['gewone speler wint', {}, (r) => r.won && r.faints === 0], ['trage reactie (0,36 s) wint', { slow: 0.36 }, (r) => r.won && r.faints === 0], ['lamp uit en stil wint', { dark: true }, (r) => r.won && r.faints === 0], ['nooit ontwijken wint niet', { careful: false }, (r) => !r.won && r.hits > 2]]) { const r = await fight(o); ok(n, f(r), JSON.stringify(r)); }
  if (D !== 'gevecht') {
  // flauwvallen midden in het gevecht: teruggave blijft bewaard, monster weg, daarna gewoon verder
  ok('flauwvallen in het gevecht', ...(await p.evaluate(() => { const g = __game; localStorage.clear(); g.reset(); g.play(); g.jump(5); let t = 0; while (t++ < 4000 && g.save.foe < 1) __bot.step(1 / 30); const n = g.save.species.length; g.hurt = 1.5; let i = 0; while (i++ < 400 && !(g.wake > 0)) g.sim(1); const idle = g.foe.state === 'idle' && !g.foe.body.group.visible, calm = g.env.gloom; g.sim(200); const kept = g.save.foe >= 1 && g.save.species.length === n; t = 0; while (t++ < 6000 && g.save.foe < 4) __bot.step(1 / 30); return [idle && kept && g.save.foe === 4, `ronde bewaard ${kept}, monster weg ${idle}, daarna gewonnen ${g.save.foe === 4}`]; })));
  // opnieuw beginnen en springen tijdens het gevecht laat niets achter
  ok('weg uit het gevecht', ...(await p.evaluate(() => { const g = __game; localStorage.clear(); g.reset(); g.play(); g.jump(5); let t = 0; while (t++ < 3000 && g.foe.state !== 'stalk') __bot.step(1 / 30); g.jump(0); g.sim(120); g.draw(); return [!g.foe.body.group.visible && g.env.gloom < 0.05 && g.p.lampLock !== true && g.foe.control === 1, `gloom ${g.env.gloom.toFixed(2)}, staat ${g.foe.state}`]; })));
  // wie de vorige versie al uitspeelde, ontmoet hem alsnog
  ok('oud opslagbestand', ...(await p.evaluate(() => { const g = __game; localStorage.clear(); g.reset(); g.play(); g.jump(4); g.save.ended = true; g.save.foe = 0; delete g.save.moments; g.save.moments = []; g.p.teleport(g.st.heart.pos.clone().add(g.p.pos.clone().set(0, 15, 40)), Math.PI); let t = 0; while (t++ < 2400 && g.foe.state === 'idle') __bot.step(1 / 30); return [g.foe.state !== 'idle', `staat ${g.foe.state} na ${(t / 30).toFixed(0)} s`]; })));
  }
  console.log(fails ? fails + ' FOUT(EN)' : 'alles klopt'); if (fails) errors.push(fails + ' dover');
};
