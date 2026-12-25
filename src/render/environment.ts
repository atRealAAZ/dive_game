import * as THREE from 'three';
import { G, addMat, WATER_GLSL } from './materials';
import { clamp, lerp, rng, smooth } from '../core/math';

interface Key { y: number; up: number; mid: number; down: number; d: number; sun: number; sc: number; au: number; ad: number; ai: number; ca: number; exp: number }
/** Kleurverloop van de oceaan. Tussen twee dieptes wordt vloeiend gemengd. */
const KEYS: Key[] = [
  { y: 0,    up: 0xbff5ea, mid: 0x4cc4cd, down: 0x1b86a6, d: 0.0100, sun: 1.25, sc: 0xfff1cf, au: 0x9ff0ea, ad: 0x4a9a94, ai: 0.62, ca: 1.0, exp: 1.0 },
  { y: -28,  up: 0x8fe9e2, mid: 0x2fa6c0, down: 0x126a92, d: 0.0102, sun: 1.3, sc: 0xffefcf, au: 0x86dfe4, ad: 0x3c8790, ai: 0.62, ca: 1.0, exp: 1.0 },
  { y: -50,  up: 0x5cc6dc, mid: 0x1a7eac, down: 0x0a4374, d: 0.0098, sun: 1.45, sc: 0xdff4ff, au: 0x62bcd8, ad: 0x2a6688, ai: 0.62, ca: 0.7, exp: 1.0 },
  { y: -92,  up: 0x3488bd, mid: 0x0f558c, down: 0x05264f, d: 0.0088, sun: 1.7, sc: 0xb4e0ff, au: 0x3f8dc0, ad: 0x1c4a78, ai: 0.62, ca: 0.2, exp: 1.05 },
  { y: -148, up: 0x1d5c98, mid: 0x0a3565, down: 0x04173a, d: 0.0098, sun: 1.9, sc: 0x8fc6ff, au: 0x2c6da6, ad: 0x173a68, ai: 0.72, ca: 0, exp: 1.1 },
  { y: -178, up: 0x0f2f52, mid: 0x09233c, down: 0x061a2c, d: 0.0140, sun: 0.7, sc: 0x7fb2f0, au: 0x1f4a78, ad: 0x1a4458, ai: 1.05, ca: 0, exp: 1.12 },
  { y: -230, up: 0x0a2340, mid: 0x07202f, down: 0x07262c, d: 0.0125, sun: 0, sc: 0x7fb2f0, au: 0x2c5680, ad: 0x1e5a5c, ai: 1.4, ca: 0, exp: 1.25 },
  { y: -288, up: 0x0e1840, mid: 0x0b1434, down: 0x120f38, d: 0.0135, sun: 0, sc: 0x9f9aff, au: 0x33448a, ad: 0x2a3470, ai: 1.4, ca: 0, exp: 1.25 },
  { y: -345, up: 0x140f3a, mid: 0x1d1650, down: 0x2b1f66, d: 0.0082, sun: 0, sc: 0xb49fff, au: 0x6a5ac0, ad: 0x6a4aa8, ai: 1.5, ca: 0, exp: 1.25 },
  { y: -400, up: 0x120d36, mid: 0x1f1756, down: 0x17305e, d: 0.0085, sun: 0, sc: 0xb49fff, au: 0x6e60c8, ad: 0x4c4ca4, ai: 1.5, ca: 0, exp: 1.25 },
  { y: -445, up: 0x100c32, mid: 0x141a4c, down: 0x103050, d: 0.0105, sun: 0, sc: 0xb49fff, au: 0x5a5cb8, ad: 0x4478b0, ai: 1.4, ca: 0, exp: 1.25 },
];
const K = KEYS.map((k) => ({ ...k, up: new THREE.Color(k.up), mid: new THREE.Color(k.mid), down: new THREE.Color(k.down), sc: new THREE.Color(k.sc), au: new THREE.Color(k.au), ad: new THREE.Color(k.ad) }));

const SKY_GLSL = /* glsl */ `
uniform vec3 uSunDir2; uniform float uDawn;
vec3 skyCol(vec3 d){
  float h = max(d.y, 0.0);
  vec3 day = mix(vec3(0.62,0.82,0.92), vec3(0.16,0.42,0.72), pow(h, 0.55));
  vec3 dawn = mix(vec3(1.0,0.58,0.30), vec3(0.30,0.30,0.58), smoothstep(0.0, 0.35, h)); dawn = mix(dawn, vec3(0.07,0.10,0.28), smoothstep(0.25, 0.9, h));
  float s = max(dot(d, uSunDir2), 0.0);
  dawn += vec3(1.0,0.45,0.15) * pow(s, 6.0) * 0.6 + vec3(1.0,0.8,0.5) * (pow(s, 60.0) + 14.0 * smoothstep(0.9988, 0.9993, s));
  day += vec3(1.0,0.95,0.8) * (pow(s, 40.0) * 0.4 + 12.0 * smoothstep(0.9990, 0.9994, s));
  return mix(day, dawn, uDawn);
}`;

export class Environment {
  group = new THREE.Group();
  far = 200;
  exposure = 1;
  /** 0..1: hoe "binnen" de camera is; dempt zonnestralen in grotten. */
  dawn = { value: 0 };
  sun2 = { value: new THREE.Vector3(0.3, 0.06, -0.95).normalize() };
  surface: THREE.Mesh; dome: THREE.Mesh; rays: THREE.InstancedMesh; snow: THREE.Points; embers: THREE.Points;
  private rayMat; private snowMat; private emberMat;
  bubbles: Bubbles;
  darken = 0; gloom = 0;

  constructor(q: { snow: number }) {
    const su = { ...G, uDawn: this.dawn, uSunDir2: this.sun2 };
    // achtergrond: exact dezelfde kleur als de mist, boven water een lucht
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: su,
      vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position * 10.0, 1.0); gl_Position = p; }`,
      fragmentShader: WATER_GLSL + SKY_GLSL + `varying vec3 vD; void main(){ vec3 d = normalize(vD); gl_FragColor = vec4(cameraPosition.y > 0.0 ? skyCol(d) : waterCol(d), 1.0); }`,
    }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    this.surface = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 100, 100).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: su,
      vertexShader: `uniform float uTime; varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.0); float f = smoothstep(260.0, 40.0, length(position.xz));
        w.y += f * (sin(w.x*0.11+uTime*0.7)*0.32 + sin(w.z*0.16-uTime*0.8+w.x*0.05)*0.26); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: WATER_GLSL + SKY_GLSL + `varying vec3 vP;
      void main(){
        vec3 v = normalize(vP - cameraPosition); float dist = distance(vP, cameraPosition);
        vec4 a = texture2D(uNoise, vP.xz*0.022 + uTime*0.008), b = texture2D(uNoise, vP.xz*0.061 - uTime*0.013);
        float fl = 1.0/(1.0+dist*0.012);
        vec3 n = normalize(vec3((a.b-0.5 + (b.b-0.5)*0.8)*0.9*fl, 1.0, (a.a-0.5 + (b.a-0.5)*0.8)*0.9*fl));
        if (cameraPosition.y < 0.0) {
          // van onderaf: het heldere venster van Snell, daarbuiten spiegeling van het diepe blauw
          float c = dot(v, n); float win = smoothstep(0.60, 0.74, c);
          vec3 r = refract(v, -n, 1.33); if (dot(r,r) < 0.01) r = v;
          vec3 sky = mix(uFogUp*1.25, skyCol(normalize(r))*1.15, 0.55);
          float s = pow(max(dot(normalize(v + (n-vec3(0,1,0))*0.7), uSunDir), 0.0), 60.0);
          vec3 col = mix(waterCol(reflect(v, -n))*1.05 + uFogUp*0.10, sky, win) + vec3(1.0,0.95,0.8)*s*2.6;
          gl_FragColor = vec4(mix(col, waterCol(v), fogAmt(dist*0.8)), 1.0);
        } else {
          float f = 0.03 + 0.97*pow(1.0 - clamp(dot(-v, n), 0.0, 1.0), 5.0);
          vec3 r = reflect(v, n); r.y = abs(r.y);
          vec3 col = mix(mix(vec3(0.02,0.18,0.24), vec3(0.03,0.09,0.17), uDawn), skyCol(r), f);
          col = mix(col, skyCol(normalize(vec3(v.x, 0.02, v.z))), smoothstep(120.0, 620.0, dist));
          gl_FragColor = vec4(col, 1.0);
        }
      }`,
    }));
    this.surface.frustumCulled = false;

    // zonnestralen: verticale banen die met de camera meewandelen maar aan de wereld vastzitten
    const R = 34, rg = new THREE.PlaneGeometry(1, 1, 1, 8); rg.translate(0, -0.5, 0);
    this.rayMat = addMat(`attribute vec4 aRay; varying vec2 vUv; varying vec3 vP; varying float vS; uniform vec3 uSunDir; uniform float uTime;
      void main(){ vUv = uv; vS = aRay.w;
        vec2 c = cameraPosition.xz; float box = 130.0;
        vec2 o = mod(aRay.xy - c + box*0.5, box) - box*0.5 + c;
        vec3 ax = -uSunDir / uSunDir.y; float len = 85.0;
        vec3 p = vec3(o.x, 0.0, o.y) + ax * (-position.y) * len;
        vec3 side = normalize(cross(ax, p - cameraPosition));
        p += side * position.x * aRay.z * (0.6 - position.y * 1.1);
        vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      `varying vec2 vUv; varying vec3 vP; varying float vS; uniform float uRay;
      void main(){ float d = distance(vP, cameraPosition);
        float e = sin(vUv.x*3.14159); e *= e;
        float n = texture2D(uNoise, vec2(vUv.x*0.10 + vS, uTime*0.012 + vS*3.0)).r; n = smoothstep(0.35, 0.8, n);
        float a = e * n * smoothstep(0.0, 0.55, vUv.y) * smoothstep(1.0, 0.86, vUv.y) * smoothstep(5.0, 26.0, d) * smoothstep(95.0, 45.0, d) * (0.5 + 0.5*sin(uTime*0.35 + vS*40.0));
        gl_FragColor = vec4(uSunC * uFogUp * a * uRay, 1.0); }`, { uRay: { value: 0.2 } });
    this.rays = new THREE.InstancedMesh(rg, this.rayMat, R);
    const r = rng(3), ra = new Float32Array(R * 4);
    for (let i = 0; i < R; i++) ra.set([r() * 130, r() * 130, 5 + r() * 9, r()], i * 4);
    rg.setAttribute('aRay', new THREE.InstancedBufferAttribute(ra, 4));
    this.rays.frustumCulled = false; this.rays.renderOrder = 5;

    // zwevend stof ("zeesneeuw")
    const mk = (n: number, box: number, size: number, frag: string, rise: number) => {
      const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n);
      for (let i = 0; i < n; i++) { p[i * 3] = r() * box; p[i * 3 + 1] = r() * box; p[i * 3 + 2] = r() * box; s[i] = r(); }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
      const m = addMat(`attribute float aS; uniform float uTime, uPx; uniform vec3 uDrift; varying float vA; varying vec3 vP; varying float vS;
        void main(){ float B = ${box.toFixed(1)}; vec3 q = position + vec3(sin(uTime*0.21+aS*50.0)*1.2, uTime*(${rise.toFixed(2)})*(0.5+aS), cos(uTime*0.17+aS*70.0)*1.2) + uDrift;
          vec3 p = mod(q - cameraPosition + B*0.5, B) - B*0.5 + cameraPosition; vP = p; vS = aS;
          vec4 mv = viewMatrix * vec4(p,1.0); float d = -mv.z; vA = smoothstep(B*0.5, B*0.32, length(p-cameraPosition)) * smoothstep(0.4, 2.2, d) * step(p.y, 0.0);
          gl_PointSize = clamp(uPx * ${size.toFixed(3)} * (0.4 + aS*aS*1.4) / max(d, 0.3), 1.0, 26.0); gl_Position = projectionMatrix * mv; }`, frag,
        { uPx: { value: 800 }, uAmt: { value: 1 }, uDrift: { value: new THREE.Vector3() } });
      const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6;
      return [o, m] as const;
    };
    [this.snow, this.snowMat] = mk(q.snow, 46, 0.075, `varying float vA; varying vec3 vP; varying float vS; uniform float uAmt; uniform vec3 uLampP, uLampD, uLampC, uAmbUp;
      void main(){ float e = smoothstep(0.5, 0.05, length(gl_PointCoord-0.5)); vec3 lv = vP-uLampP; float ld = length(lv);
        float c = smoothstep(0.76,0.97,dot(lv/ld,uLampD)) * 22.0/(12.0+ld*ld*0.35);
        gl_FragColor = vec4((uAmbUp*0.55 + uSunC*0.06 + uLampC*c*0.35) * e * vA * uAmt * (0.3+vS*0.7), 1.0); }`, -0.16);
    [this.embers, this.emberMat] = mk(420, 74, 0.10, `varying float vA; varying vec3 vP; varying float vS; uniform float uAmt; uniform vec4 uDark;
      void main(){ float r = length(gl_PointCoord-0.5); float e = smoothstep(0.5, 0.0, r); e = e*e*0.8 + smoothstep(0.16,0.05,r);
        float z = smoothstep(-300.0,-330.0,vP.y);
        vec3 c = mix(mix(vec3(0.1,0.9,0.75), vec3(0.2,0.5,1.0), step(0.6,vS)), mix(vec3(0.35,0.75,1.0), vec3(1.0,0.35,0.8), step(0.55,vS)), z);
        float tw = 0.35 + 0.65*pow(0.5+0.5*sin(uTime*(0.5+vS)+vS*90.0), 2.0);
        tw *= smoothstep(uDark.w*0.45, uDark.w, distance(vP, uDark.xyz))*0.95+0.05;
        gl_FragColor = vec4(c * e * vA * uAmt * tw, 1.0); }`, 0.22);
    this.bubbles = new Bubbles();
    this.group.add(this.dome, this.surface, this.rays, this.snow, this.embers, this.bubbles.points);
  }

  update(cam: THREE.Vector3, dt: number, sky: number, px: number) {
    const y = Math.min(cam.y, 0);
    let i = 0; while (i < K.length - 2 && y < K[i + 1].y) i++;
    const a = K[i], b = K[i + 1], t = clamp((a.y - y) / (a.y - b.y));
    const mix = (c: THREE.Color, p: THREE.Color, q: THREE.Color, m = 1) => c.copy(p).lerp(q, t).multiplyScalar(m);
    const dim = (1 - 0.55 * this.darken) * (1 - 0.86 * this.gloom);
    mix(G.uFogUp.value, a.up, b.up, dim); mix(G.uFogMid.value, a.mid, b.mid, dim); mix(G.uFogDown.value, a.down, b.down, dim);
    G.uFogD.value = lerp(a.d, b.d, t) * (1 + this.darken * 0.35);
    mix(G.uSunC.value, a.sc, b.sc, lerp(a.sun, b.sun, t));
    const ai = lerp(a.ai, b.ai, t) * dim;
    mix(G.uAmbUp.value, a.au, b.au, ai); mix(G.uAmbDown.value, a.ad, b.ad, ai);
    if (this.dawn.value > 0) {
      // ochtendgloed kleurt het bovenste water goud
      const w = this.dawn.value * smooth(-60, -5, y);
      G.uFogUp.value.lerp(DAWN_UP, w * 0.75); G.uFogMid.value.lerp(DAWN_MID, w * 0.5); G.uSunC.value.lerp(DAWN_SUN, w);
    }
    G.uCaus.value = lerp(a.ca, b.ca, t);
    this.exposure = lerp(a.exp, b.exp, t);
    this.far = Math.min(260, 2.55 / G.uFogD.value);
    this.dome.position.copy(cam);
    this.surface.visible = y > -120;
    this.surface.position.set(Math.round(cam.x / 14) * 14, 0, Math.round(cam.z / 14) * 14);
    const ray = 0.42 * smooth(-105, -30, y) * smooth(0.5, -2, cam.y) * lerp(0.25, 1, sky);
    this.rays.visible = ray > 0.004; this.rayMat.uniforms.uRay.value = ray;
    this.snowMat.uniforms.uPx.value = this.emberMat.uniforms.uPx.value = px;
    this.snow.visible = cam.y < 0;
    this.snowMat.uniforms.uAmt.value = lerp(0.32, 1.25, smooth(-20, -170, y));
    const em = smooth(-168, -195, y); this.embers.visible = em > 0.01; this.emberMat.uniforms.uAmt.value = em * lerp(0.75, 1.1, smooth(-300, -330, y));
    this.bubbles.update(dt, px);
  }
  quality(l: number) { this.snow.geometry.setDrawRange(0, [2600, 1900, 1200, 800][l]); this.embers.geometry.setDrawRange(0, [420, 420, 300, 200][l]); }
}
const DAWN_UP = new THREE.Color(0xffc98a), DAWN_MID = new THREE.Color(0xc98d86), DAWN_SUN = new THREE.Color(1.9, 1.15, 0.7);

/** Kleine luchtbellen: uitgeademd, opgeschrikt of van de vinnen. */
export class Bubbles {
  points: THREE.Points; private n = 340; private i = 0;
  private p = new Float32Array(this.n * 3); private v = new Float32Array(this.n * 3); private s = new Float32Array(this.n); private l = new Float32Array(this.n);
  private m;
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(this.s, 1));
    this.m = addMat(`attribute float aS; uniform float uPx; varying float vF; void main(){ vec4 mv = viewMatrix*vec4(position,1.0); vF = fogless(-mv.z); gl_PointSize = aS <= 0.0 ? 0.0 : clamp(uPx*aS/max(-mv.z,0.3), 1.5, 60.0); gl_Position = projectionMatrix*mv; }`.replace('void main', 'float fogless(float d){ return exp(-d*0.025); }\nvoid main'),
      `varying float vF; uniform vec3 uLampC, uAmbUp; void main(){ vec2 q = gl_PointCoord-0.5; float r = length(q)*2.0; if (r>1.0) discard;
        float rim = smoothstep(0.55,0.92,r)*smoothstep(1.0,0.92,r); float hl = smoothstep(0.24,0.0,length(q-vec2(-0.16,-0.18)));
        gl_FragColor = vec4((uFogUp*0.8+uAmbUp*0.4+uLampC*0.1)*(rim*0.8+hl*1.5+0.05)*vF, 1.0); }`, { uPx: { value: 800 } });
    this.points = new THREE.Points(g, this.m); this.points.frustumCulled = false; this.points.renderOrder = 7;
  }
  emit(x: number, y: number, z: number, size = 0.08, spread = 0.1, vx = 0, vy = 0, vz = 0) {
    const i = this.i = (this.i + 1) % this.n, r = () => (Math.random() - 0.5) * 2 * spread;
    this.p.set([x + r(), y + r(), z + r()], i * 3); this.v.set([vx + r(), vy + 0.6 + r(), vz + r()], i * 3);
    this.s[i] = size * (0.4 + Math.random() * 0.9); this.l[i] = 5 + Math.random() * 3;
  }
  update(dt: number, px: number) {
    this.m.uniforms.uPx.value = px;
    for (let i = 0; i < this.n; i++) {
      if (this.s[i] <= 0) continue;
      this.l[i] -= dt; const k = i * 3, t = this.l[i];
      this.v[k] += (Math.sin(t * 7 + i) * 0.5 - this.v[k]) * dt * 2.5; this.v[k + 2] += (Math.cos(t * 6 + i * 2) * 0.5 - this.v[k + 2]) * dt * 2.5;
      this.v[k + 1] += (2.1 - this.v[k + 1]) * dt * 2;
      this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt;
      this.s[i] *= 1 + dt * 0.06;
      if (t < 0 || this.p[k + 1] > -0.1) this.s[i] = 0;
    }
    this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.aS.needsUpdate = true;
  }
}
