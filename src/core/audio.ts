import type * as THREE from 'three';
import { clamp, lerp, smooth } from './math';

/** Alle geluid wordt live gemaakt: drones, akkoorden, adem, hartslag, bellen en stemmen in de verte. */
interface Mood { root: number; scale: number[]; pad: number; bright: number; pluck: number; noise: number; type: OscillatorType }
const MOODS: Mood[] = [
  { root: 146.83, scale: [0, 2, 4, 7, 9, 12, 14, 16], pad: 0.50, bright: 1500, pluck: 0.9, noise: 0.5, type: 'triangle' },   // D majeur-pentatonisch
  { root: 110.0, scale: [0, 3, 5, 7, 10, 12, 15], pad: 0.55, bright: 800, pluck: 0.5, noise: 0.42, type: 'sine' },          // A mineur-pentatonisch
  { root: 73.42, scale: [0, 2, 3, 7, 8, 12, 14], pad: 0.55, bright: 480, pluck: 0.42, noise: 0.35, type: 'sine' },          // D, donker
  { root: 82.41, scale: [0, 2, 6, 7, 11, 12, 14, 18], pad: 0.60, bright: 950, pluck: 0.65, noise: 0.28, type: 'triangle' },   // E lydisch: vreemd en wijd
];
const LOUD = 1.9;
const semi = (n: number) => Math.pow(2, n / 12);

export class Audio {
  end: AudioNode | null = null;
  ctx: AudioContext | null = null; private out!: GainNode; private wet!: GainNode; private music!: GainNode; private lp!: BiquadFilterNode; private noiseBuf!: AudioBuffer;
  private water!: { g: GainNode; f: BiquadFilterNode }; private drone!: { o: OscillatorNode[]; g: GainNode; f: BiquadFilterNode }; private dread!: { g: GainNode; f: BiquadFilterNode; o: OscillatorNode[] }; private swimN!: { g: GainNode; f: BiquadFilterNode };
  private next = 0; private chord = 0; private plk = 4; private whale = 14; private beat = 0; private creak = 0; vol = 0.8; private quiet = 1; quietT = 1; private final_ = 0;
  beatPulse = 0; ready = false;

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC(), t = c.currentTime; const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    // begrenzer: ook als gevaar, druk en muziek samenvallen mag er niets vervormen
    const lim = this.end = c.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12;
    const trim = c.createGain(); trim.gain.value = 0.8; comp.connect(trim); trim.connect(lim); lim.connect(c.destination);
    this.out = c.createGain(); this.out.gain.value = 0; this.out.gain.linearRampToValueAtTime(this.vol * LOUD, t + 3); this.out.connect(comp);
    const n = c.sampleRate * 2; this.noiseBuf = c.createBuffer(1, n, c.sampleRate); { const d = this.noiseBuf.getChannelData(0); let b = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b = b * 0.985 + w * 0.12; d[i] = w * 0.35 + b * 0.9; } }
    // galm: uitstervende ruis, donkerder naarmate hij langer duurt
    const L = c.sampleRate * 5, ir = c.createBuffer(2, L, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < L; i++) { const k = i / L, a = lerp(0.5, 0.04, Math.sqrt(k)); y += ((Math.random() * 2 - 1) - y) * a; d[i] = y * Math.pow(1 - k, 2.6) * 1.8; } }
    const rev = c.createConvolver(); rev.buffer = ir; this.wet = c.createGain(); this.wet.gain.value = 0.75; this.wet.connect(rev); rev.connect(this.out);
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 6000; this.lp.connect(this.out); this.lp.connect(this.wet); this.music = c.createGain(); this.music.gain.value = 0.8; this.music.connect(this.lp);
    const noise = (type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(this.out); s.start(0, Math.random()); return { g, f: fl }; };
    this.water = noise('lowpass', 420, 0.4); this.swimN = noise('bandpass', 520, 0.7);
    const osc = (l: number[], type: OscillatorType, f: number) => { const g = c.createGain(); g.gain.value = 0; const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = f; const o = l.map((x) => { const q = c.createOscillator(); q.type = type; q.frequency.value = x; q.connect(fl); q.start(); return q; }); fl.connect(g); g.connect(this.lp); return { o, g, f: fl }; };
    this.drone = osc([73.4, 73.8, 110.1], 'sawtooth', 180); this.dread = osc([41.2, 43.6, 58.3], 'sawtooth', 140); this.next = t + 0.5; this.ready = true;
  }
  setVolume(v: number) { this.vol = v; if (this.ctx) this.out.gain.setTargetAtTime(v * LOUD, this.ctx.currentTime, 0.1); }
  suspend(b: boolean) { if (!this.ctx) return; this.out.gain.setTargetAtTime((b ? this.vol * 0.25 : this.vol) * LOUD, this.ctx.currentTime, 0.25); }

  private tone(f: number, at: number, a: number, h: number, r: number, g: number, type: OscillatorType = 'sine', dst: AudioNode = this.music, pan = 0, glide = 0) {
    const c = this.ctx!, o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(18, f * glide), at + a + h + r);
    e.gain.setValueAtTime(0.0001, at); e.gain.linearRampToValueAtTime(g, at + a); e.gain.setValueAtTime(g, at + a + h); e.gain.exponentialRampToValueAtTime(0.0001, at + a + h + r); o.connect(e); let last: AudioNode = e; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); e.connect(p); last = p; } last.connect(dst); o.start(at); o.stop(at + a + h + r + 0.05); return o;
  }
  private puff(at: number, d: number, g: number, f0: number, f1: number, q = 1, type: BiquadFilterType = 'bandpass', wet = 0.2) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), e = c.createGain(); s.buffer = this.noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + d); e.gain.setValueAtTime(0.0001, at); e.gain.linearRampToValueAtTime(g, at + d * 0.3); e.gain.exponentialRampToValueAtTime(0.0001, at + d); s.connect(f).connect(e); e.connect(this.out); if (wet) { const w = c.createGain(); w.gain.value = wet; e.connect(w).connect(this.wet); } s.start(at, Math.random() * 1.5); s.stop(at + d + 0.05);
  }
  private pan(p?: THREE.Vector3, cam?: THREE.Camera) { if (!p || !cam) return 0; const v = p.clone().applyMatrix4(cam.matrixWorldInverse); return clamp(v.x / (Math.abs(v.z) + 6), -0.9, 0.9); }

  /** y = diepte, danger/strain 0..1, k = snelheid 0..1 */
  update(dt: number, y: number, danger: number, strain: number, speed: number, under: boolean) {
    const c = this.ctx; if (!c || c.state !== 'running') { this.beatPulse = Math.max(0, this.beatPulse - dt * 3); return; }
    const t = c.currentTime, z = y > -48 ? 0 : y > -160 ? 1 : y > -300 ? 2 : 3, m = MOODS[z], S = (p: AudioParam, v: number, k = 0.6) => p.setTargetAtTime(v, t, k); this.quiet += (this.quietT - this.quiet) * Math.min(1, dt * 0.7); const Q = this.quiet;
    S(this.lp.frequency, lerp(under ? m.bright * 3 : 9000, 380, strain * 0.85)); S(this.water.g.gain, under ? 0.05 * m.noise * 2 * Q + 0.015 : 0.05); S(this.water.f.frequency, under ? lerp(420, 130, clamp(-y / 400)) : 900); S(this.swimN.g.gain, under ? 0.055 * speed * speed : 0, 0.15); S(this.swimN.f.frequency, 320 + speed * 520, 0.2);
    S(this.drone.g.gain, (0.022 + 0.03 * smooth(-60, -260, y)) * Q * (1 - danger * 0.4)); this.drone.o.forEach((o, i) => S(o.frequency, m.root * (i === 2 ? 0.75 : 0.5) * (i === 1 ? 1.004 : 1), 2)); S(this.drone.f.frequency, 130 + 60 * Math.sin(t * 0.13));
    S(this.dread.g.gain, 0.16 * danger * danger, 0.5); S(this.dread.f.frequency, 90 + danger * 260 + 40 * Math.sin(t * 2.2 * (1 + danger)), 0.1); S(this.music.gain, lerp(0.85, 0.22, danger) * Q, 0.8);
    // langzame akkoorden
    if (t > this.next) {
      const pick = [[0, 2, 4], [1, 3, 5], [0, 3, 5], [2, 4, 6]][this.chord++ % 4], len = 9 + Math.random() * 4; this.next = t + len * 0.72; for (const i of pick) { const f = m.root * semi(m.scale[i % m.scale.length]) * (i > 4 ? 1 : 1); for (const d of [-0.18, 0.2]) this.tone(f * semi(d * 0.12), t + 0.05 + Math.random() * 1.2, len * 0.42, len * 0.1, len * 0.6, 0.030 * m.pad, m.type, this.music, d * 3); this.tone(f * 2, t + 1.5 + Math.random() * 2, len * 0.3, 0, len * 0.5, 0.007 * m.pad, 'sine', this.music, Math.random() - 0.5); }
    }
    if ((this.plk -= dt) < 0 && Q > 0.4) { this.plk = 2.2 + Math.random() * 6.5; if (danger < 0.4) { let i = Math.floor(Math.random() * m.scale.length); const n = Math.random() < 0.5 ? 1 : 3; for (let k = 0; k < n; k++) { const f = m.root * 2 * semi(m.scale[i % m.scale.length]) * (z < 2 ? 1 : 2); this.bell(f, t + k * 0.42, 0.035 * m.pluck, Math.random() * 1.4 - 0.7); i += Math.random() < 0.5 ? 1 : 2; } } }
    if ((this.whale -= dt) < 0) { this.whale = 26 + Math.random() * 38; if (danger < 0.3 && under) this.song(z); }
    // hartslag: sneller en luider onder druk
    const stress = Math.max(strain, danger * 0.55); this.beat -= dt; if (stress > 0.12 && this.beat < 0) { this.beat = lerp(1.05, 0.46, stress); const g = 0.4 * stress; this.tone(62, t, 0.012, 0.02, 0.16, g, 'sine', this.out, 0, 0.55); this.tone(54, t + 0.17, 0.012, 0.02, 0.2, g * 0.7, 'sine', this.out, 0, 0.55); this.beatPulse = 1; }
    this.beatPulse = Math.max(0, this.beatPulse - dt * 3);
    if (strain > 0.16 && (this.creak -= dt) < 0) { this.creak = lerp(2.6, 0.5, strain) * (0.6 + Math.random()); this.groan(strain); }
  }
  bell(f: number, at: number, g: number, pan = 0) { this.tone(f, at, 0.008, 0.02, 2.4, g, 'sine', this.music, pan); this.tone(f * 2.01, at, 0.006, 0, 1.2, g * 0.35, 'sine', this.music, pan); this.tone(f * 3.98, at, 0.004, 0, 0.4, g * 0.14, 'sine', this.music, pan); }
  private groan(k: number) { const t = this.ctx!.currentTime; const f = 90 + Math.random() * 150; this.tone(f, t, 0.05, 0.1, 0.35 + Math.random() * 0.4, 0.05 * k, 'sawtooth', this.lp, Math.random() - 0.5, 0.7 + Math.random() * 0.5); if (k > 0.35) for (let i = 0; i < 3 + k * 5; i++) this.puff(t + Math.random() * 0.3, 0.03 + Math.random() * 0.03, 0.3 * k, 3800 + Math.random() * 2500, 2200, 7, 'bandpass', 0.1); }
  private song(z: number) { const t = this.ctx!.currentTime + 0.1, b = [230, 170, 120, 95][z], p = Math.random() * 1.4 - 0.7; let s = t; for (let i = 0; i < 2 + Math.random() * 3; i++) { const l = 1.4 + Math.random() * 2.2, f = b * (0.8 + Math.random() * 0.7), o = this.tone(f, s, l * 0.3, l * 0.25, l * 0.5, 0.035, 'sine', this.wet, p, 0.55 + Math.random() * 1.1); const c = this.ctx!, v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 4.5; vg.gain.value = f * 0.018; v.connect(vg).connect(o.frequency); v.start(s); v.stop(s + l * 1.1); s += l * 0.9; } }

  breathe(strain: number, out: boolean) { if (!this.ctx) return; const t = this.ctx.currentTime, k = 0.045 + strain * 0.09; if (out) { this.puff(t, 1.5 - strain * 0.6, k * 0.9, 620, 300, 0.8); for (let i = 0; i < 9; i++) this.blip(t + 0.1 + Math.random() * 1.1, 0.02 + strain * 0.01); } else this.puff(t, 1.1 - strain * 0.4, k, 900, 1700, 1.6, 'bandpass', 0.1); }
  private blip(at: number, g: number) { const f = 260 + Math.random() * 620; this.tone(f, at, 0.008, 0.01, 0.07, g, 'sine', this.lp, Math.random() - 0.5, 1.7); }
  dash() { if (!this.ctx) return; const t = this.ctx.currentTime; this.puff(t, 0.75, 0.32, 260, 900, 0.6); for (let i = 0; i < 12; i++) this.blip(t + Math.random() * 0.5, 0.03); }
  kick() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(84, t, 0.004, 0.02, 0.16, 0.3, 'sine', this.out, 0, 0.5); this.puff(t, 0.5, 0.2, 700, 220, 0.6, 'bandpass', 0.3); }
  hold() { if (!this.ctx) return; const t = this.ctx.currentTime; [0, 7, 12, 14].forEach((s, i) => this.bell(196 * semi(s), t + i * 0.14, 0.05)); this.tone(98, t, 0.6, 1.2, 3, 0.09, 'triangle'); }
  click(on: boolean) { if (!this.ctx) return; const t = this.ctx.currentTime; this.puff(t, 0.04, 0.35, on ? 2600 : 1700, 900, 3, 'bandpass', 0.3); }
  /** Elke soort heeft een eigen motief; zeldzame soorten klinken langer door. */
  discover(i: number, rare: boolean, zone: number) { if (!this.ctx) return; const t = this.ctx.currentTime, m = MOODS[zone], n = m.scale.length, r = m.root * (zone > 1 ? 4 : 2); const seq = [i % n, (i + 2) % n, (i + 4) % n, ...(rare ? [(i + 5) % n, (i + 7) % n] : [])]; seq.forEach((k, j) => this.bell(r * semi(m.scale[k]) * (j > 1 && k < i % n ? 2 : 1), t + j * 0.17, 0.11, (j - 1) * 0.3)); this.tone(r * 0.5, t, 0.4, 0.6, 2.5, 0.05, 'triangle'); }
  tick(k: number, zone: number) { if (!this.ctx) return; const m = MOODS[zone]; this.bell(m.root * 4 * semi(m.scale[Math.floor(k * 5) % m.scale.length]), this.ctx.currentTime, 0.018); }
  awaken(zone: number) { if (!this.ctx) return; const t = this.ctx.currentTime, m = MOODS[zone]; [0, 7, 12, 16, 19, 24, 28].forEach((s, i) => { this.tone(m.root * semi(s), t + i * 0.32, 1.4, 2.4, 5, 0.055, 'triangle', this.music, (i % 2 ? 0.4 : -0.4)); this.bell(m.root * 2 * semi(s), t + 0.8 + i * 0.32, 0.05, i % 2 ? -0.4 : 0.4); }); this.tone(m.root * 0.5, t, 1.5, 3, 5, 0.22, 'sine', this.out); this.puff(t, 4, 0.18, 200, 1800, 0.5, 'bandpass', 0.8); }
  rest() { if (!this.ctx) return; const t = this.ctx.currentTime; [0, 7, 12].forEach((s, i) => this.bell(220 * semi(s), t + i * 0.22, 0.06)); }
  relic(i: number) { if (!this.ctx) return; const t = this.ctx.currentTime; [0, 3, 7, 10, 14, 12].forEach((s, k) => this.bell(174.6 * semi(s + (i === 1 ? 2 : 0)), t + k * 0.34, 0.07, k % 2 ? 0.3 : -0.3)); this.tone(87.3, t, 1, 1.5, 4, 0.10, 'triangle'); }
  cue(who: string, cue: string, p: THREE.Vector3, cam: THREE.Camera) {
    if (!this.ctx) return; const t = this.ctx.currentTime, x = this.pan(p, cam), low = who === 'colossus' ? 0.5 : who === 'squid' ? 0.75 : 1;
    if (cue === 'warn' || cue === 'near') { this.tone(88 * low, t, 0.8, 0.8, 3, 0.22, 'sawtooth', this.lp, x, 0.72); this.tone(66 * low, t + 0.4, 1, 1, 3, 0.26, 'sine', this.out, x, 0.7); if (who === 'squid') for (let i = 0; i < 12; i++) this.puff(t + 0.3 + i * 0.09 + (i > 5 ? 0.6 : 0), 0.02, 0.35, 2200, 1500, 8, 'bandpass', 1); }
    if (cue === 'aim') { this.tone(140 * low, t, 1.1, 0.1, 0.25, 0.2, 'sawtooth', this.lp, x, 2.1); this.tone(147 * low, t, 1.1, 0.1, 0.25, 0.16, 'square', this.lp, x, 2.2); if (who === 'colossus') { this.puff(t, 2.6, 0.5, 120, 700, 0.8, 'bandpass', 0.8); this.tone(38, t, 1.8, 0.6, 1.5, 0.45, 'sine', this.out, x, 1.5); } if (who === 'squid') for (let i = 0; i < 14; i++) this.puff(t + i * 0.085, 0.018, 0.4, 2600, 1700, 8, 'bandpass', 0.6); }
    if (cue === 'charge') { this.puff(t, 0.9, 0.55, 180, 1300, 0.7, 'bandpass', 0.6); this.tone(70 * low, t, 0.05, 0.3, 1, 0.4, 'sawtooth', this.lp, x, 0.5); } if (cue === 'miss') this.puff(t, 0.9, 0.35, 900, 160, 0.6, 'bandpass', 0.6); if (cue === 'hit') { this.tone(64, t, 0.005, 0.05, 0.7, 0.8, 'sine', this.out, 0, 0.4); this.puff(t, 0.45, 0.8, 900, 120, 0.5, 'lowpass', 0.6); this.groan(1); }
    if (cue === 'lost') this.tone(105 * low, t, 0.5, 0.2, 1.8, 0.09, 'sine', this.wet, x, 0.6); if (cue === 'call') { this.tone(58, t, 1.6, 1.4, 3.5, 0.16, 'sine', this.wet, x, 0.62); this.tone(87, t + 0.7, 1.4, 1, 3, 0.08, 'triangle', this.wet, x, 0.75); }
  }
  faint() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(220, t, 0.3, 0.4, 3, 0.12, 'sine', this.wet, 0, 0.35); this.tone(110, t, 0.3, 0.8, 3, 0.16, 'triangle', this.wet, 0, 0.4); }
  /** Slotmuziek: vier zonethema's die eindelijk samenvallen. */
  finale(step: number) { if (!this.ctx) return; const t = this.ctx.currentTime, R = 73.42; const prog = [[0, 7, 12, 16, 19], [-5, 7, 11, 14, 19], [-3, 9, 12, 16, 21], [5, 9, 12, 17, 21]]; for (let b = 0; b < 4; b++) prog[(b + step) % 4].forEach((s, i) => { const at = t + b * 5.2; this.tone(R * semi(s) * (i > 1 ? 2 : 1), at + i * 0.12, 1.6, 1.8, 3.4, 0.055, 'triangle', this.music, i % 2 ? 0.5 : -0.5); if (i > 0) for (let q = 0; q < 3; q++) this.bell(R * 4 * semi(s), at + q * 1.72 + i * 0.29, 0.034, i % 2 ? -0.6 : 0.6); }); void this.final_; }
}
