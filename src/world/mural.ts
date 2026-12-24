import * as THREE from 'three';
import { G, WATER_GLSL } from '../render/materials';
import { rng } from '../core/math';

/**
 * Het verhaal, zonder woorden, in vier tekeningen:
 * 0  Een groot wezen op de zeebodem geeft licht aan alles wat leeft. Mensen kijken vanaf hun boten.
 * 1  Duikers dalen af langs linten en brengen lichtjes naar het wezen; samen vormen ze een kring.
 * 2  De mensen nemen het licht mee naar boven. Het wezen dooft.
 * 3  Eén duiker daalt af met alle lichtjes om zich heen, en geeft ze terug.
 */
const W = 1024, H = 512;
type Ctx = CanvasRenderingContext2D;
const line = (g: Ctx, p: number[][], w = 5) => { g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const circ = (g: Ctx, x: number, y: number, r: number, w = 5, fill = false) => { g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); if (fill) g.fill(); else g.stroke(); };
function wave(g: Ctx, y: number, x0 = 40, x1 = W - 40, a = 8) { g.lineWidth = 5; g.beginPath(); for (let x = x0; x <= x1; x += 6) { const v = y + Math.sin(x * 0.05) * a; if (x === x0) g.moveTo(x, v); else g.lineTo(x, v); } g.stroke(); }
function boat(g: Ctx, x: number, y: number, s = 1) { line(g, [[x - 42 * s, y - 14 * s], [x - 28 * s, y + 6 * s], [x + 28 * s, y + 6 * s], [x + 42 * s, y - 14 * s], [x - 42 * s, y - 14 * s]]); }
function man(g: Ctx, x: number, y: number, s = 1, up = false) { circ(g, x, y - 30 * s, 9 * s, 5, true); line(g, [[x, y - 20 * s], [x, y + 8 * s]], 6 * s); line(g, [[x - 11 * s, y + 30 * s], [x, y + 8 * s], [x + 11 * s, y + 30 * s]]); line(g, up ? [[x - 14 * s, y - 36 * s], [x, y - 14 * s], [x + 14 * s, y - 36 * s]] : [[x - 15 * s, y + 2 * s], [x, y - 14 * s], [x + 15 * s, y + 2 * s]]); }
function diver(g: Ctx, x: number, y: number, a: number, s = 1, rib = 60) {
  g.save(); g.translate(x, y); g.rotate(a); circ(g, 30 * s, 0, 9 * s, 5, true); line(g, [[20 * s, 0], [-12 * s, 0]], 7 * s); line(g, [[16 * s, 0], [2 * s, 13 * s]]); line(g, [[-12 * s, 0], [-38 * s, -9 * s], [-54 * s, -12 * s]]); line(g, [[-12 * s, 0], [-38 * s, 8 * s], [-54 * s, 12 * s]]);
  g.lineWidth = 4; g.beginPath(); g.moveTo(0, -5 * s); for (let i = 0; i <= rib; i += 4) g.lineTo(-i, -14 * s + Math.sin(i * 0.12) * 7); g.stroke(); g.restore();
}
function fish(g: Ctx, x: number, y: number, s = 1, f = 1) { g.lineWidth = 4; g.beginPath(); g.ellipse(x, y, 20 * s, 9 * s, 0, 0, 7); g.stroke(); line(g, [[x - 19 * s * f, y], [x - 32 * s * f, y - 9 * s], [x - 32 * s * f, y + 9 * s], [x - 19 * s * f, y]], 4); circ(g, x + 10 * s * f, y - 2 * s, 2.5 * s, 3, true); }
function giant(g: Ctx, x: number, y: number, r: number, lit: boolean, rays = 22) {
  // opgerold wezen: spiraal met kop
  g.lineWidth = 13; g.beginPath(); for (let i = 0; i <= 150; i++) { const a = i * 0.085 + 2.4, q = r * (0.22 + (i / 150) * 0.78); const px = x + Math.cos(a) * q, py = y + Math.sin(a) * q * 0.62; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke();
  const a = 150 * 0.085 + 2.4, hx = x + Math.cos(a) * r, hy = y + Math.sin(a) * r * 0.62; g.beginPath(); g.ellipse(hx, hy, 34, 20, a + 1.4, 0, 7); g.fill();
  g.globalCompositeOperation = 'destination-out'; circ(g, hx + 3, hy - 3, lit ? 6 : 4, 5, true); g.globalCompositeOperation = 'source-over';
  if (lit) { circ(g, x, y, 17, 5, true); for (let i = 0; i < rays; i++) { const b = (i / rays) * Math.PI * 2, c = Math.cos(b), s = Math.sin(b), l = i % 2 ? 1.22 : 1.42; line(g, [[x + c * r * 1.12, y + s * r * 0.74], [x + c * r * l, y + s * r * 0.62 * l * 1.1]], 5); } } else circ(g, x, y, 15, 4);
}
function star(g: Ctx, x: number, y: number, r = 6) { circ(g, x, y, r, 4, true); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.785; line(g, [[x + Math.cos(a) * r * 1.8, y + Math.sin(a) * r * 1.8], [x + Math.cos(a) * r * 2.8, y + Math.sin(a) * r * 2.8]], 3); } }

function draw(i: number) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; const r = rng(40 + i);
  if (i === 0) { wave(g, 92); [170, 480, 830].forEach((x, k) => { boat(g, x, 78, 1.1); man(g, x - 12, 42, 0.8, k === 1); }); giant(g, 512, 345, 112, true); for (let k = 0; k < 11; k++) { const a = (k / 11) * 6.28; fish(g, 512 + Math.cos(a) * (270 + r() * 120), 300 + Math.sin(a) * (110 + r() * 30), 0.8 + r() * 0.5, Math.cos(a) > 0 ? -1 : 1); } }
  if (i === 1) { wave(g, 66); boat(g, 512, 52, 1.2); giant(g, 512, 330, 86, true, 16); for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28 + 0.2, x = 512 + Math.cos(a) * 300, y = 305 + Math.sin(a) * 150; diver(g, x, y, a + Math.PI * 0.82, 0.95, 90); star(g, x - Math.cos(a) * 74, y - Math.sin(a) * 42, 7); } }
  if (i === 2) { wave(g, 110); boat(g, 230, 92, 1.3); boat(g, 780, 92, 1.3); [200, 250, 750, 800].forEach((x) => man(g, x, 52, 0.8, true)); [215, 262, 748, 812].forEach((x) => star(g, x, 14, 6)); for (let k = 0; k < 5; k++) { const x = 250 + k * 130, y = 200 + (k % 2) * 46; diver(g, x, y, -1.25 + (k - 2) * 0.1, 0.9, 40); star(g, x + 18, y - 56, 7); } giant(g, 512, 398, 92, false); line(g, [[80, 480], [330, 480]], 4); line(g, [[700, 480], [950, 480]], 4); }
  if (i === 3) { wave(g, 60); boat(g, 512, 46, 0.9); g.lineWidth = 4; g.beginPath(); for (let y = 70; y < 210; y += 4) { const x = 512 + Math.sin(y * 0.06) * 14; if (y === 70) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); diver(g, 512, 236, Math.PI / 2, 1.3, 10); for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.28; star(g, 512 + Math.cos(a) * (110 + (k % 3) * 34), 236 + Math.sin(a) * (66 + (k % 3) * 16), 6); } giant(g, 512, 418, 78, true, 14); [140, 250, 780, 890].forEach((x, k) => { diver(g, x, 330 - (k % 2) * 60, -1.3, 0.9, 40); }); }
  // slijtage
  g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 420; k++) { g.globalAlpha = r() * 0.8; circ(g, r() * W, r() * H, 1 + r() * 5, 1, true); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; return t;
}

export class Mural {
  mesh: THREE.Mesh; private mat: THREE.ShaderMaterial; reveal = 0;
  constructor(i: number, w: number, h: number, color: number, public pos: THREE.Vector3, yaw: number) {
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...G, map: { value: draw(i) }, uRev: { value: 0 }, uCol: { value: new THREE.Color(color) } },
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: WATER_GLSL + `varying vec2 vUv; varying vec3 vW; uniform sampler2D map; uniform float uRev, uGlow; uniform vec3 uCol, uPlayer;
        void main(){ float a = texture2D(map, vUv).a; float n = texture2D(uNoise, vUv*vec2(0.9,0.45)).r;
          // de tekening licht op waar de duiker is geweest, van het midden naar buiten
          float d = length((vUv-0.5)*vec2(1.7,1.0)); float r = smoothstep(d - 0.12 + n*0.16, d + 0.10 + n*0.16, uRev*1.35);
          float edge = exp(-abs(d + n*0.14 - uRev*1.35)*16.0) * step(uRev, 0.98) * step(0.01, uRev);
          float near = exp(-pow(distance(vW, uPlayer)/7.0, 2.0));
          vec3 c = uCol * (r*(0.75 + 0.5*near + 0.12*sin(uTime*0.8 + vUv.x*9.0)) + edge*2.0);
          float f = fogAmt(distance(vW, cameraPosition));
          float al = a*(0.55 + 0.45*r); gl_FragColor = vec4(mix(mix(vec3(0.02,0.03,0.05), c, clamp(r+edge,0.0,1.0)), waterCol(normalize(vW-cameraPosition)), f), al*(1.0-f*0.7)); }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat); this.mesh.position.copy(pos); this.mesh.rotation.y = yaw; this.mesh.renderOrder = 2;
  }
  update(dt: number, player: THREE.Vector3) {
    const d = player.distanceTo(this.pos); this.reveal = Math.min(1, Math.max(0, this.reveal + (d < 15 ? dt * 0.16 : 0)));
    this.mat.uniforms.uRev.value = this.reveal; this.mesh.visible = d < 90;
  }
}
