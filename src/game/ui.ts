import type { SaveData, Settings } from '../core/save';
import { ALL, SPECIES, GIANTS } from '../creatures/species';

const CSS = `
:root{--ink:#eaf6f7;--dim:rgba(234,246,247,.62);--faint:rgba(234,246,247,.16);--warm:#ffc98a}
*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:#04141f;color:var(--ink);font-family:"Avenir Next","Avenir","Century Gothic","Nunito Sans",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
#c{position:fixed;inset:0;width:100vw;height:100vh;display:block;outline:none}
#ui{position:fixed;inset:0;pointer-events:none;user-select:none;-webkit-user-select:none}
.scr{position:absolute;inset:0;opacity:0;visibility:hidden;transition:opacity .7s,visibility 0s .7s}.scr.on{opacity:1;visibility:visible;transition:opacity .9s;pointer-events:auto}
h1{font-family:Optima,Candara,"Gill Sans","Avenir Next",sans-serif;font-weight:400;font-size:clamp(56px,10.5vw,150px);letter-spacing:.24em;margin:0 -.24em 0 0;line-height:1;text-shadow:0 2px 50px rgba(3,30,50,.45)}
button{all:unset;cursor:pointer;font-size:18px;letter-spacing:.03em;padding:11px 26px;border-radius:99px;transition:background .25s,color .25s;color:var(--ink);text-align:center;text-shadow:0 1px 12px rgba(0,20,35,.5)}
button:hover{background:rgba(234,246,247,.16)}button:focus-visible{outline:2px solid var(--warm);outline-offset:2px}button.go{background:rgba(234,246,247,.92);color:#0b3247;text-shadow:none}button.go:hover{background:#fff}
#title{background:linear-gradient(0deg,rgba(2,34,54,.6),rgba(2,34,54,.28) 18%,transparent 36%);display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:15vh 24px 6vh;text-align:center}
#title .m{display:flex;flex-direction:column;gap:8px;align-items:stretch;min-width:230px}
#title p{margin:0;color:var(--ink);font-size:15px;line-height:1.6;max-width:62ch;text-shadow:0 1px 12px rgba(0,20,35,.7)}
#title>div{margin-top:auto;margin-bottom:5vh}
#load{width:230px;height:2px;background:var(--faint);border-radius:2px;overflow:hidden;margin:22px auto}#load i{display:block;height:100%;width:0;background:var(--ink);transition:width .15s}
#pause{display:flex;overflow:auto;padding:20px 0;background:rgba(3,18,30,.5);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
#pause .box{margin:auto;width:min(440px,88vw);display:flex;flex-direction:column;gap:6px}#pause h2{font-family:Optima,Candara,"Avenir Next",sans-serif;font-weight:400;font-size:38px;margin:0 0 16px;text-align:center}
.row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:9px 26px;font-size:16px;color:var(--ink)}.row input[type=range]{width:180px;accent-color:var(--warm)}.row input[type=checkbox]{width:20px;height:20px;accent-color:var(--warm)}
#pause .set{border-top:1px solid var(--faint);border-bottom:1px solid var(--faint);margin:10px 0;padding:10px 0}
.keys{display:grid;grid-template-columns:1fr 1fr;gap:5px 26px;padding:10px 26px;font-size:14px;color:var(--dim)}.keys b{color:var(--ink);font-weight:500}
#log .l{position:absolute;left:0;top:0;bottom:0;width:min(56vw,860px);padding:4.5vh 2vw 4vh 4vw;overflow:auto;scrollbar-width:none;background:linear-gradient(90deg,rgba(2,16,28,.62),rgba(2,16,28,.5) 45%,rgba(2,16,28,.22) 78%,transparent)}
#log h2{font-family:Optima,Candara,"Avenir Next",sans-serif;font-weight:400;font-size:34px;margin:0 0 2.2vh}#log h3{font-weight:500;font-size:15px;margin:1.7vh 0 7px;color:var(--dim);display:flex;justify-content:space-between;max-width:760px}
.g{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:7px;max-width:760px}
.card{padding:0;border-radius:12px;aspect-ratio:1.28;background:rgba(234,246,247,.07);position:relative;overflow:hidden}.card:hover{background:rgba(234,246,247,.14)}.card.sel{background:rgba(234,246,247,.2);box-shadow:inset 0 0 0 1.5px var(--ink)}
.card img{width:100%;height:100%;object-fit:contain;display:block;padding:4px}.card.no img{filter:brightness(0);opacity:.42}
#log .d{position:absolute;right:5vw;bottom:9vh;width:min(32vw,460px);text-align:center;text-shadow:0 1px 14px rgba(0,16,28,.8)}#log .d h4{font-family:Optima,Candara,"Avenir Next",sans-serif;font-weight:400;font-size:clamp(26px,2.9vw,42px);margin:0 0 6px}#log .d span{color:var(--warm);font-size:15px}#log .d p{font-size:17px;line-height:1.5;margin:12px 0 0;text-wrap:balance}
#log .x{position:absolute;right:3vw;top:4vh}
.rel{display:flex;gap:12px;margin-top:2.4vh;align-items:center;color:var(--dim);font-size:15px}.rel i{width:13px;height:13px;border-radius:50%;background:var(--faint)}
#depth{position:absolute;left:50%;bottom:3.6vh;transform:translateX(-50%);font-size:17px;letter-spacing:.06em;font-variant-numeric:tabular-nums;opacity:0;transition:opacity 1.6s;text-shadow:0 0 14px rgba(0,16,28,.9)}
#hint{position:absolute;left:50%;bottom:13vh;transform:translateX(-50%);font-size:19px;opacity:0;transition:opacity 1.1s;text-align:center;text-shadow:0 0 18px rgba(0,16,28,.95),0 0 4px rgba(0,16,28,.6);width:90vw}#hint b{font-weight:600;color:var(--warm)}
#end{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:0;padding-top:15vh;text-align:center;background:linear-gradient(180deg,rgba(38,18,52,.62),rgba(38,18,52,.35) 45%,transparent 62%)}#end p{font-size:18px;color:var(--ink);margin:18px 0 4px;text-shadow:0 1px 16px rgba(20,10,30,.6)}#end .m{position:absolute;bottom:8vh;display:flex;gap:12px}
#pips{position:absolute;left:50%;bottom:8.4vh;transform:translateX(-50%);display:flex;gap:13px;opacity:0;transition:opacity 1.1s}#pips i{width:11px;height:11px;border-radius:50%;box-shadow:inset 0 0 0 1.5px rgba(234,246,247,.75),0 0 10px rgba(0,16,28,.7);transition:background .7s,box-shadow .7s,transform .7s}#pips i.on{background:var(--c);box-shadow:0 0 16px var(--c)}#pips i.new{transform:scale(1.45)}
#dbg{position:absolute;left:14px;bottom:12px;font:12px/1.5 ui-monospace,Menlo,monospace;white-space:pre;background:rgba(0,12,20,.55);padding:8px 11px;border-radius:8px;display:none}
@media (max-width:900px){#log .l{width:60vw}.g{grid-template-columns:repeat(4,1fr)}}
@media (max-height:620px){#title{padding-top:9vh}#title p{font-size:13px}}
@media (prefers-reduced-motion:reduce){*{transition-duration:.01s!important}}
`;
const ZN = ['Het rif', 'De schemering', 'Middernacht', 'De afgrond'];

export class UI {
  el: Record<string, HTMLElement> = {}; private hintQ: { t: string; s: number }[] = []; private hintT = 0; sel = ''; thumbs: Record<string, string> = {};
  on: { play(): void; fresh(): void; log(): void; closeLog(): void; resume(): void; restart(): void; settings(s: Settings): void; cont(): void; title(): void } = null!;
  constructor(root: HTMLElement, private set: Settings) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    root.innerHTML = `
<div id="depth" aria-hidden="true"></div><div id="hint" role="status"></div><div id="pips" role="img"></div>
<div id="title" class="scr on"><h1>DIEPTE</h1><div><div id="load"><i></i></div><div class="m" hidden><button class="go" id="bplay">Duiken</button><button id="bnew">Nieuwe duik</button><button id="blog0">Logboek</button></div></div>
<p><b>W A S D</b> of muisknop ingedrukt: zwemmen. <b>Muis of trackpad</b>: kijken. <b>Spatie</b> en <b>C</b>: stijgen en dalen. Een koptelefoon maakt de oceaan groter.</p></div>
<div id="pause" class="scr"><div class="box"><h2>Even stil</h2><button class="go" id="bres">Verder duiken</button><button id="blog1">Logboek</button>
<div class="set"><label class="row">Gevoeligheid<input type="range" id="ssens" min="0.3" max="2.5" step="0.05"></label><label class="row">Volume<input type="range" id="svol" min="0" max="1" step="0.02"></label><label class="row">Omhoog en omlaag kijken omkeren<input type="checkbox" id="sinv"></label></div>
<div class="keys"><div><b>W A S D</b> zwemmen</div><div><b>Shift</b> sprint</div><div><b>Spatie</b> stijgen</div><div><b>C</b> dalen</div><div><b>F</b> lamp</div><div><b>Tab</b> logboek</div><div><b>Klik vasthouden</b> vooruit</div><div><b>Dubbelklik</b> sprint</div><div><b>Scrollen</b> stijgen, dalen</div><div><b>Tik met twee vingers</b> lamp</div></div>
<button id="bre">Opnieuw beginnen</button></div></div>
<div id="log" class="scr"><div class="l"><h2>Logboek</h2><div id="lg"></div><div class="rel" id="lr"></div></div><button class="x" id="bx">Sluiten</button><div class="d"><h4></h4><span></span><p></p></div></div>
<div id="end" class="scr"><h1>DIEPTE</h1><p id="es"></p><p id="es2"></p><div class="m"><button class="go" id="bcont">Verder verkennen</button><button id="bhome">Naar het begin</button></div></div>
<div id="dbg"></div>`;
    for (const e of root.querySelectorAll<HTMLElement>('[id]')) this.el[e.id] = e;
    const c = (id: string, f: () => void) => this.el[id].addEventListener('click', (e) => { e.stopPropagation(); (e.currentTarget as HTMLElement).blur(); f(); });
    c('bplay', () => this.on.play()); c('bnew', () => this.confirm('bnew', 'Alles wissen en opnieuw?', () => this.on.fresh())); c('blog0', () => this.on.log()); c('blog1', () => this.on.log()); c('bres', () => this.on.resume()); c('bx', () => this.on.closeLog()); c('bre', () => this.confirm('bre', 'Zeker weten? Alles wordt gewist', () => this.on.restart())); c('bcont', () => this.on.cont()); c('bhome', () => this.on.title());
    const s = this.el.ssens as HTMLInputElement, v = this.el.svol as HTMLInputElement, i = this.el.sinv as HTMLInputElement; s.value = String(set.sens); v.value = String(set.volume); i.checked = set.invertY; const ch = () => { this.set.sens = +s.value; this.set.volume = +v.value; this.set.invertY = i.checked; this.on.settings(this.set); }; s.oninput = v.oninput = i.onchange = ch;
  }
  private confirm(id: string, q: string, f: () => void) { const b = this.el[id]; if (b.dataset.ask) { b.textContent = b.dataset.ask; delete b.dataset.ask; f(); return; } b.dataset.ask = b.textContent!; b.textContent = q; setTimeout(() => { if (b.dataset.ask) { b.textContent = b.dataset.ask; delete b.dataset.ask; } }, 3500); }
  load(k: number) { (this.el.load.firstElementChild as HTMLElement).style.width = k * 100 + '%'; }
  loaded(s: SaveData) { this.el.load.style.display = 'none'; const m = this.el.title.querySelector<HTMLElement>('.m')!; m.hidden = false; this.menu(s); }
  menu(s: SaveData) { const has = s.time > 5; this.el.bplay.textContent = has ? 'Verder duiken' : 'Duiken'; this.el.bnew.hidden = !has; this.el.bnew.style.display = has ? '' : 'none'; this.el.blog0.style.display = s.species.length ? '' : 'none'; }
  show(id: string | null) { for (const k of ['title', 'pause', 'log', 'end']) this.el[k].classList.toggle('on', k === id); if (id) { this.el.depth.style.opacity = '0'; this.el.hint.style.opacity = '0'; this.el.pips.style.opacity = '0'; } }
  hint(t: string, s = 6) { if (this.hintQ.some((h) => h.t === t)) return; this.hintQ.push({ t, s }); }
  clearHints() { this.hintQ = []; this.hintT = 0; this.el.hint.style.opacity = '0'; }
  /** Rij lichtjes: hoeveel soorten er nog nodig zijn voor het heiligdom. */
  private pipT = 0;
  pips(n: number, need: number, color: string, fresh = false, s = 5) { const e = this.el.pips; e.style.setProperty('--c', color); e.setAttribute('aria-label', `${n} van ${need} soorten`); e.innerHTML = Array.from({ length: need }, (_, i) => `<i class="${i < n ? 'on' : ''}${fresh && i === n - 1 ? ' new' : ''}"></i>`).join(''); e.style.opacity = '1'; this.pipT = s; }
  private dT = 0; private dLast = 0;
  update(dt: number, depth: number) {
    if (this.pipT > 0 && (this.pipT -= dt) <= 0) this.el.pips.style.opacity = '0';
    if (this.hintT > 0) { this.hintT -= dt; if (this.hintT <= 1.2) this.el.hint.style.opacity = '0'; } else if (this.hintQ.length) { const h = this.hintQ.shift()!; this.el.hint.innerHTML = h.t; this.el.hint.style.opacity = '1'; this.hintT = h.s + 1.2; }
    const r = depth < 200 ? Math.round(depth) : depth < 1000 ? Math.round(depth / 5) * 5 : Math.round(depth / 20) * 20; if (Math.abs(depth - this.dLast) > Math.max(3, depth * 0.012)) { this.dLast = depth; this.dT = 3.2; } this.dT -= dt; this.el.depth.textContent = r.toLocaleString('nl-NL') + ' m'; this.el.depth.style.opacity = this.dT > 0 ? '0.85' : '0';
  }
  /** Logboek opbouwen; sel is de soort die groot in beeld draait. */
  log(s: SaveData, pick: (id: string) => void) {
    const has = (id: string) => s.species.includes(id); if (!this.sel) this.sel = s.species[s.species.length - 1] ?? 'clownvis'; const g = this.el.lg; g.innerHTML = '';
    for (let z = 0; z < 4; z++) { const l = [...SPECIES, ...GIANTS].filter((q) => q.zone === z), h = document.createElement('h3'); h.innerHTML = `<span>${ZN[z]}</span><span>${l.filter((q) => has(q.id)).length} van ${l.length}</span>`; const d = document.createElement('div'); d.className = 'g'; for (const q of l) { const b = document.createElement('button'); b.className = 'card' + (has(q.id) ? '' : ' no') + (this.sel === q.id ? ' sel' : ''); b.setAttribute('aria-label', has(q.id) ? q.name : 'Nog niet ontdekt'); const im = new Image(); im.alt = ''; im.src = this.thumbs[q.id] ?? ''; b.append(im); b.onclick = (e) => { e.stopPropagation(); this.sel = q.id; this.log(s, pick); pick(q.id); }; d.append(b); } g.append(h, d); }
    const cols = ['#5fd08a', '#5fa8ff', '#ffe06a', '#ff8fc0']; this.el.lr.innerHTML = ['d1', 'd2', 'd3', 'd4'].map((d, i) => `<i style="${s.relics.includes(d) ? `background:${cols[i]};box-shadow:0 0 14px ${cols[i]}` : ''}"></i>`).join('') + `<span>${s.relics.length} van 4 verloren lampen</span>`;
    const q = ALL.find((x) => x.id === this.sel)!, d = this.el.log.querySelector('.d')!, k = has(q.id); d.querySelector('h4')!.textContent = k ? q.name : 'Nog niet ontdekt'; d.querySelector('span')!.textContent = k ? q.depth : ''; d.querySelector('p')!.textContent = k ? q.fact : ('clue' in q ? (q as { clue: string }).clue : '');
  }
  step(dir: number, s: SaveData, pick: (id: string) => void) { const l = [0, 1, 2, 3].flatMap((z) => ALL.filter((q) => q.zone === z)); const i = l.findIndex((q) => q.id === this.sel); this.sel = l[(i + dir + l.length) % l.length].id; this.log(s, pick); pick(this.sel); }
}
