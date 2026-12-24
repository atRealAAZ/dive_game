import * as THREE from 'three';
import { rng, TAU } from '../core/math';

/** Scherm-effecten: gloed, vignet, druk op het masker, scheuren en overvloeiers. */
export class Post {
  rt!: THREE.WebGLRenderTarget; private mips: THREE.WebGLRenderTarget[] = [];
  private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private quad: THREE.Mesh;
  private down; private up; private final;
  u: Record<string, THREE.IUniform>;
  constructor(private r: THREE.WebGLRenderer) {
    const vs = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
    const mk = (fs: string, u: Record<string, THREE.IUniform>, add = false) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, transparent: add, blending: add ? THREE.AdditiveBlending : THREE.NoBlending });
    this.down = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(vec2 o){ vec3 c = texture2D(t, vUv + o*px).rgb; if (first > 0.5) { c = min(c, vec3(8.0)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.55, 1.5, l) * 0.9 + 0.035; } return c; }
      void main(){ vec3 c = s(vec2(0.0))*0.25; c += (s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*0.125; c += (s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*0.0625; gl_FragColor = vec4(c,1.0); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec3 c = texture2D(t,vUv).rgb*4.0; c += (texture2D(t,vUv+vec2(px.x,0)).rgb+texture2D(t,vUv-vec2(px.x,0)).rgb+texture2D(t,vUv+vec2(0,px.y)).rgb+texture2D(t,vUv-vec2(0,px.y)).rgb)*2.0;
      c += texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb; gl_FragColor = vec4(c/16.0*k,1.0); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, true);
    this.u = {
      t: { value: null }, b: { value: null }, crack: { value: crackTexture() }, uExp: { value: 1 }, uTime: { value: 0 }, uAsp: { value: 1.6 },
      uPress: { value: 0 }, uHurt: { value: 0 }, uBeat: { value: 0 }, uFade: { value: 1 }, uFadeC: { value: new THREE.Color(0, 0.01, 0.02) }, uBloom: { value: 0.9 }, uFocus: { value: 0 }, uBars: { value: 0 },
    };
    this.final = mk(`varying vec2 vUv; uniform sampler2D t, b, crack; uniform float uExp, uTime, uPress, uHurt, uBeat, uFade, uBloom, uAsp, uFocus, uBars; uniform vec3 uFadeC;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
      void main(){
        vec2 q = vUv - 0.5; vec2 qa = q*vec2(uAsp,1.0)/max(uAsp,1.0)*1.15; float r = length(qa)*2.0;
        vec3 cr = texture2D(crack, vUv).rgb; float dmg = clamp(uHurt*0.75 + uPress*0.95, 0.0, 1.0);
        float show = cr.r * smoothstep(cr.g - 0.02, cr.g + 0.05, dmg*1.05 - 0.12);
        vec2 uv = vUv + q * uPress * (0.02 + 0.03*uBeat) * -r + (cr.b-0.5)*show*0.03;
        float ca = 0.0008 + 0.006*uPress*r + 0.004*uHurt*r;
        vec3 c = vec3(texture2D(t, uv + q*ca).r, texture2D(t, uv).g, texture2D(t, uv - q*ca).b);
        if (uPress > 0.02) { vec3 s = vec3(0.0); for (int i=0;i<8;i++){ float a = float(i)*0.785; s += texture2D(t, uv + vec2(cos(a),sin(a)*uAsp)*0.007*uPress*r*2.0).rgb; } c = mix(c, s/8.0, clamp(uPress*r*1.3,0.0,1.0)); }
        c += texture2D(b, uv).rgb * uBloom;
        c *= uExp;
        c *= 1.0 - 0.34*smoothstep(0.55, 1.45, r);
        float tun = mix(1.75, 0.42 - 0.07*uBeat, pow(uPress, 0.8));
        c *= 1.0 - smoothstep(tun*0.45, tun, r) * smoothstep(0.0, 0.12, uPress) * 0.985;
        c = mix(c, c*vec3(1.25,0.55,0.5), clamp(uHurt*0.45*smoothstep(0.3,1.3,r),0.0,1.0));
        c += show * (vec3(0.55,0.75,0.85)*0.35 + c*0.8);
        c = aces(c*1.02);
        c = pow(c, vec3(1.0/2.2));
        c = mix(c, c*c*(3.0-2.0*c), 0.22);
        c = mix(uFadeC, c, uFade);
        float bar = uBars*0.10; if (vUv.y < bar || vUv.y > 1.0-bar) c = vec3(0.0);
        float g = fract(sin(dot(gl_FragCoord.xy + fract(uTime)*97.0, vec2(12.9898,78.233)))*43758.5453);
        c += (g-0.5)*0.018;
        gl_FragColor = vec4(c,1.0); }`, this.u);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.final); this.quad.frustumCulled = false; this.scene.add(this.quad);
  }
  resize(w: number, h: number, samples: number) {
    this.rt?.dispose(); this.mips.forEach((m) => m.dispose());
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthBuffer: true });
    this.mips = [];
    let a = w, b = h;
    for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false })); }
    this.u.uAsp.value = w / h;
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  render(scene: THREE.Scene, cam: THREE.Camera) {
    const r = this.r; r.autoClear = true;
    r.setRenderTarget(this.rt); r.render(scene, cam);
    const calls = r.info.render.calls, tris = r.info.render.triangles;
    r.autoClear = false;
    let src = this.rt;
    this.mips.forEach((m, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.down.uniforms.first.value = i === 0 ? 1 : 0; this.pass(this.down, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i]; this.up.uniforms.t.value = s.texture; this.up.uniforms.px.value.set(1 / s.width, 1 / s.height); this.up.uniforms.k.value = 0.85; this.pass(this.up, this.mips[i - 1]); }
    this.u.t.value = this.rt.texture; this.u.b.value = this.mips[0].texture;
    this.pass(this.final, null);
    r.autoClear = true;
    return { calls, tris };
  }
}

/** Scheuren die vanaf de rand naar binnen groeien. R = lijn, G = vanaf welke schade, B = breking. */
function crackTexture() {
  const W = 1024, H = 640, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!; g.fillStyle = 'rgb(0,0,128)'; g.fillRect(0, 0, W, H);
  const r = rng(1234); g.lineCap = 'round';
  const crack = (x: number, y: number, a: number, len: number, w: number, t: number, depth: number) => {
    for (let s = 0; s < len; s++) {
      const nx = x + Math.cos(a) * 15, ny = y + Math.sin(a) * 15;
      g.strokeStyle = `rgb(${Math.round(150 + 105 * w / 3)},${Math.min(250, Math.round((t + s * 0.018) * 255))},${r() > 0.5 ? 235 : 20})`; g.lineWidth = Math.max(0.8, w * (1 - (s / len) * 0.7));
      g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      x = nx; y = ny; a += (r() - 0.5) * 0.75;
      if (depth < 3 && r() < 0.24) crack(x, y, a + (r() > 0.5 ? 1 : -1) * (0.5 + r() * 0.7), len * (0.3 + r() * 0.4), w * 0.65, t + s * 0.018 + 0.03, depth + 1);
    }
  };
  const seeds: [number, number, number][] = [[0.02, 0.2, 0.15], [0.98, 0.72, 0.22], [0.8, 0.0, 0.42], [0.1, 1.0, 0.5], [1.0, 0.15, 0.62], [0.35, 0.0, 0.7]];
  for (const [u, v, t] of seeds) {
    const x = u * W, y = v * H, a = Math.atan2(H / 2 - y, W / 2 - x);
    for (let i = 0; i < 4; i++) crack(x, y, a + (i - 1.5) * 0.42 + (r() - 0.5) * 0.2, 13 + r() * 9, 3, t + i * 0.03, 0);
    for (let i = 0; i < 3; i++) { g.strokeStyle = `rgb(150,${Math.round((t + 0.05) * 255)},200)`; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 34 + i * 30, a - 0.7, a + 0.6 * r()); g.stroke(); }
  }
  void TAU;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}
