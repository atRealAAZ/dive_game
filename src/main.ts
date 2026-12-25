import { Game } from './game/game';

const canvas = document.getElementById('c') as HTMLCanvasElement, root = document.getElementById('ui') as HTMLElement;
let game: Game | null = null;
try { game = new Game(canvas, root); } catch (e) { console.error(e); root.innerHTML = '<p style="position:absolute;inset:0;margin:auto;height:3em;text-align:center;font:18px system-ui;color:#eaf6f7">Deze browser kan de oceaan niet tekenen. Zet hardwareversnelling (WebGL 2) aan en probeer het opnieuw.</p>'; }
if (game) { const g = game; void g.load().then(async () => { if (import.meta.env.MODE === 'proef') await (await import('./player/proef')).proef(g); (window as unknown as { ready: boolean }).ready = true; if (g.debug) { g.overlay = true; g.ui.el.dbg.style.display = 'block'; } }); requestAnimationFrame(g.frame); (window as unknown as { __game: Game }).__game = g; }
