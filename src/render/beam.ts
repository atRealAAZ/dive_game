import * as THREE from 'three';
import { addMat, G, type UMat } from './materials';

const LEN = 30, HALF = 0.62;                        // lengte in meters, halve openingshoek in radialen

/** De lichtbundel van de lamp: per beeldpunt een wandeling door het water, met stof en schaduw. */
export class Beam {
  mesh: THREE.Mesh; mt: UMat;
  constructor() {
    const g = new THREE.ConeGeometry(Math.tan(HALF) * LEN, LEN, 30, 1, true).translate(0, -LEN / 2, 0).rotateX(-Math.PI / 2);   // punt in de oorsprong, langs +Z
    this.mt = addMat(`varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      `varying vec3 vP; uniform float uK, uSteps; uniform vec3 uLampP, uLampD, uLampC; uniform highp sampler2DShadow uShMap; uniform mat4 uShM; uniform vec4 uShK;
      void main(){
        vec3 rd = normalize(vP - cameraPosition); float t0 = distance(vP, cameraPosition), jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        // snijpunten van de kijkstraal met de kegel: we weten waar we erin gaan, nu nog waar we eruit komen
        vec3 co = vP + rd * 0.02 - uLampP; float ca = ${Math.cos(HALF).toFixed(5)}, c2 = ca * ca, dv = dot(rd, uLampD), cv = dot(co, uLampD), a = dv * dv - c2, b = 2.0 * (dv * cv - dot(rd, co) * c2), c = cv * cv - dot(co, co) * c2, h = b * b - 4.0 * a * c, L = ${LEN.toFixed(1)};
        if (h > 0.0) { h = sqrt(h); float r1 = (-b - h) / (2.0 * a), r2 = (-b + h) / (2.0 * a); if (r1 > 0.05 && cv + r1 * dv > 0.0) L = min(L, r1); if (r2 > 0.05 && cv + r2 * dv > 0.0) L = min(L, r2); }
        float st = L / uSteps, s = 0.0; for (float i = 0.0; i < 14.0; i += 1.0) { if (i >= uSteps) break;
          vec3 p = vP + rd * (i + jit) * st, l = p - uLampP; float d = length(l), k = smoothstep(${Math.cos(HALF).toFixed(4)}, 0.99, dot(l / max(d, 0.01), uLampD)); if (d > ${LEN.toFixed(1)}) continue;
          float dust = texture2D(uNoise, p.xz * 0.055 + vec2(uTime * 0.006, p.y * 0.05)).r * texture2D(uNoise, p.xy * 0.13 - vec2(uTime * 0.009, p.z * 0.06)).g * 2.6 + 0.35;
          float sh = 1.0; if (uShK.y > 0.0) { vec4 q = uShM * vec4(p, 1.0); q.xyz /= q.w; if (q.w > 0.0 && q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 && q.z < 1.0) sh = mix(1.0, texture(uShMap, vec3(q.xy, q.z - 0.0004)), uShK.y); }
          s += k * dust * sh / (1.0 + d * d * 0.02) * smoothstep(1.0, 7.0, d) * smoothstep(${LEN.toFixed(1)}, ${(LEN * 0.6).toFixed(1)}, d); }
        gl_FragColor = vec4(uLampC * s * st * uK * (1.0 - fogAmt(t0) * 0.7), 1.0); }`,
      { uK: { value: 0.0042 }, uSteps: { value: 12 } }, THREE.FrontSide);
    this.mesh = new THREE.Mesh(g, this.mt); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  update(k: number, steps: number) { this.mesh.visible = k > 0.01 && steps > 0; this.mt.uniforms.uSteps.value = steps; this.mesh.position.copy(G.uLampP.value); this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), G.uLampD.value); }
}
