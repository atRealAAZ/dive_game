import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const [out, js] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
p.on('console', (m) => { if (m.text().includes('models') || m.type() === 'error') console.log(m.text().slice(0, 900)); }); p.on('pageerror', (e) => console.log('ERR', e.message, e.stack?.slice(0, 500)));
await p.goto('http://localhost:5199/'); await p.waitForFunction('window.ready===true', null, { timeout: 120000 });
for (const [n, ...a] of JSON.parse(js)) { await p.evaluate((a) => window.gal(...a), a); await p.screenshot({ path: `${out}/${n}.png` }); } await b.close();
