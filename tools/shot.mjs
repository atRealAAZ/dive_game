// Hulpje: maakt schermbeelden met Playwright. Gebruik: node tools/shot.mjs <uitmap> <json met [naam, x,y,z,yaw,pitch,opts]>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PW ?? '/opt/node22/lib/node_modules/playwright')); }
import fs from 'fs';
const [out, js, w = 960, h = 600] = process.argv.slice(2);
const list = JSON.parse(js); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => console.log('[' + m.type() + ']', m.text().slice(0, 1500))); p.on('pageerror', (e) => console.log('[pageerror]', e.message, e.stack?.slice(0, 600)));
await p.goto(process.env.URL ?? 'http://localhost:5199/');
await p.waitForFunction('window.ready===true', null, { timeout: 120000 });
for (const [name, ...a] of list) { const r = await p.evaluate((a) => { const r = window.shot(...a); return JSON.stringify(r); }, a); console.log(name, r); await p.screenshot({ path: `${out}/${name}.png` }); }
await b.close();
