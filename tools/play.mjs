// Testhulp: start de game in een echte browser en voert stappen uit.
// Gebruik: node tools/play.mjs <uitmap> <script.mjs> [breedte hoogte]   (URL=... voor een ander adres)
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PW ?? '/opt/node22/lib/node_modules/playwright')); }
const [out, script, w = 960, h = 600] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
const errors = [];
p.on('console', (m) => { const t = m.text(); if (/GPU stall|\[vite\]|GL Driver Message/.test(t)) return; if (m.type() === 'error') errors.push(t); console.log('[' + m.type() + ']', t.slice(0, 1200)); });
p.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message, e.stack?.slice(0, 900)); });
await p.goto(process.env.URL ?? 'http://localhost:5199/?debug'); const t0 = Date.now();
await Promise.race([p.waitForFunction('window.ready===true', null, { timeout: 60000 }), new Promise((_, no) => p.once('pageerror', (e) => no(new Error('laden mislukt: ' + e.message))))]).catch(async (e) => { console.log(e.message); await b.close(); process.exit(1); }); console.log('geladen in', ((Date.now() - t0) / 1000).toFixed(1), 's');
// De tests sturen de tijd zelf: geen eigen lus, geen automatische kwaliteit.
await p.evaluate(() => { const g = window.__game; if (!window.__live) g.auto = false; });
const shot = async (n) => { await p.evaluate(() => { const g = window.__game; g.tick(1 / 60); g.draw(); }); await p.screenshot({ path: path.join(out, n + '.png') }); console.log('beeld', n); };
await (await import(path.resolve(script))).default({ p, shot, out, b, errors });
console.log(errors.length ? 'FOUTEN: ' + errors.length : 'geen consolefouten'); await b.close();
