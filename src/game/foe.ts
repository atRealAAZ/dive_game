import * as THREE from 'three';
import { DoverBody, Echo } from '../creatures/dover';
import { MODELS } from '../creatures/models';
import { mat, type UMat, G } from '../render/materials';
import { clamp, damp, lerp, lookQuat, smooth, v3 } from '../core/math';
import { writeSave } from '../core/save';
import type { Game } from './game';

type State = 'idle' | 'lure' | 'turn' | 'reveal' | 'stalk' | 'tell' | 'lunge' | 'daze' | 'shed' | 'last' | 'free';
const LIGHTS = [0xffb35c, 0x7fe8ff, 0xff8fc0, 0x9dff9a, 0xc9a0ff, 0xffe06a].map((c) => new THREE.Color(c));

/**
 * De ontmoeting met de Dover. Vechten kan niet. Het monster jaagt op wat schijnt en beweegt;
 * wie zijn uitval ontwijkt en hem daarna rustig blijft aankijken, krijgt een gestolen licht terug.
 * Drie keer. En dan komt hij heel dichtbij.
 */
export class Foe {
  body = new DoverBody(); decoys = [new Echo(), new Echo()]; group = new THREE.Group(); pet: THREE.Mesh; private petM: UMat; private petP = v3(); private petD = v3(0, 0, 1); private petOn = 0;
  state: State = 'idle'; st = 0; on = false; danger = 0; dark = 0; control = 1; gaze = 0; hold = 0; lampLock = false; private aim = v3(); private lunges = 0; private wait = 6; private unseen = 0; private hitDone = false; private sp = 0; private ang = 0; private seenLure = false; private glance = 0; private away = 0; private step = 0; private lookOff = 0; private base = v3(); private side = 1; private hits = 0;   // vaker geraakt: iets meer tijd en een tragere uitval
  constructor(private g: Game) {
    this.group.add(this.body.group, this.decoys[0].group, this.decoys[1].group); const m = MODELS.dover(); this.petM = mat({ ...m.o, own: true }); this.pet = new THREE.Mesh(m.geo, this.petM); this.pet.visible = false; this.pet.frustumCulled = false; this.group.add(this.pet); this.group.visible = false;
  }
  /** Hoeveel kleur er uit de wereld weg is. */
  get gloom() { return this.dark * (this.state === 'last' ? 0.97 : (1 - 0.13 * this.round) * 0.93); }
  get round() { return this.g.save.foe; }
  get face() { return this.body.face(); }
  private go(s: State) { this.state = s; this.st = 0; this.step = 0; }
  private once(n: number, at: number, f: () => void) { if (this.step === n && this.st >= at) { this.step++; f(); } }
  /** Kan hij nu verschijnen? */
  private ready() { const s = this.g.save; return s.foe < 4 && s.shrines === 3 && this.g.found(3) >= 3; }
  /** Terug in het donker: na flauwvallen, wegzwemmen of opnieuw beginnen. Gewonnen rondes blijven. */
  stop() { this.go('idle'); this.on = false; this.danger = 0; this.dark = 0; this.control = 1; this.gaze = this.hold = 0; this.lampLock = false; const b = this.body; b.group.visible = false; b.veil = 1; b.echo.onT = b.echo.on = 0; b.dis = 0; b.warm = [0, 1, 2].map((i) => (i < this.round ? 1 : 0)); b.open = [0, 0, 0]; b.openT = [0, 0, 0]; for (const d of this.decoys) d.on = d.onT = 0; this.g.st.heart.stolen = null; G.uDark.value.w = 1; }
  private begin() {
    const g = this.g, H = g.st.heart.pos, s = g.save; this.on = true; if (s.ended) { s.ended = false; g.colossus.peace = false; g.colossus.light = g.colossus.lightT = 0; G.uWave.value.w = -1; } this.go('lure'); g.st.heart.stolen = [1, 1, 1];
    const e = this.body.echo; e.pos.set(6.5, H.y + 5.5, H.z + 17); e.onT = 1; e.lampT = 1; e.wave = 0; e.twist = 0; e.tether = 0.62; lookQuat(v3(0, 0, -1), e.quat); this.body.reset(v3(6, H.y + 14, H.z + 7), v3(0, -0.45, 1)); this.body.group.visible = true; this.body.veil = 1; this.body.jawT = 0.05; this.body.pose = 'swim';
  }
  /** Draait de blik van de duiker zachtjes naar een punt. */
  turnTo(q: THREE.Vector3, k: number, dt: number) { const p = this.g.p, d = q.clone().sub(p.cam.position).normalize(); let y = Math.atan2(d.x, d.z) - p.yaw; y = Math.atan2(Math.sin(y), Math.cos(y)); p.yaw += y * damp(k, dt); p.pitch += (Math.asin(clamp(d.y, -0.95, 0.95)) - p.pitch) * damp(k, dt); }
  private move(to: THREE.Vector3, sp: number, turn: number, dt: number, acc = 2.5) {
    const b = this.body, w = this.g.w, d = v3().copy(to).sub(b.pos), L = d.length(); if (L > 0.01) b.dir.lerp(d.multiplyScalar(1 / L), damp(turn, dt)).normalize(); this.sp += (sp - this.sp) * damp(acc, dt); b.pos.addScaledVector(b.dir, this.sp * dt); const h = { d: 0, n: v3() }; w.query(b.pos, h); if (h.d < 2.9) b.pos.addScaledVector(h.n, (2.9 - h.d) * 0.5); return L;
  }
  /** Ter plaatse zweven en iets aankijken. */
  private hover(at: THREE.Vector3, to: THREE.Vector3, turn: number, dt: number, k = 1.2) { const b = this.body; b.dir.lerp(v3().copy(to).sub(b.pos).normalize(), damp(turn, dt)).normalize(); b.pos.lerp(at, damp(k, dt)); this.sp *= Math.exp(-dt * 2); }
  /** Een plek in het donker met vrije baan naar de duiker. */
  private spot(R: number, front: number) {
    const g = this.g, P = g.p.pos, H = g.st.heart.pos, yaw = g.p.yaw; let best = v3(P.x, P.y + 4, P.z - R), bs = -1e9;
    for (let i = 0; i < 26; i++) { const a = yaw + (Math.random() - 0.5) * 2 * front, y = P.y + 0.5 + Math.random() * 6, q = v3(P.x + Math.sin(a) * R, y, P.z + Math.cos(a) * R); if (g.w.dist(q) < 3) continue; const d = P.clone().sub(q), l = d.length(); const free = g.w.trace(q, d.normalize(), l, 1.3); let s = free >= l - 1.5 ? 0 : -40 + free; s -= Math.max(0, Math.hypot(q.x - H.x, q.z - H.z) - 42) + Math.random() * 3; if (s > bs) { bs = s; best = q; } }
    return best;
  }
  private light(from: THREE.Vector3, to: THREE.Vector3, n: number, s = 0.34) { for (let i = 0; i < n; i++) this.g.motes.add(from, LIGHTS[Math.floor(Math.random() * 6)], { v: v3((Math.random() - 0.5) * 9, (Math.random() - 0.3) * 8, (Math.random() - 0.5) * 9), to, pull: 0.9 + Math.random() * 0.8, life: 5, s: s * (0.6 + Math.random() * 0.8), spread: 1.4, k: 2.2 }); }
  private bubbles(p: THREE.Vector3, n: number) { for (let i = 0; i < n; i++) this.g.env.bubbles.emit(p.x + (Math.random() - 0.5) * 3, p.y + (Math.random() - 0.5) * 3, p.z + (Math.random() - 0.5) * 3, 0.12, 0.9, 0, 0.8, 0); }
  private hunt(delay: number) { this.go('stalk'); this.wait = delay; this.lunges = 0; this.away = 0; this.gaze = Math.min(this.gaze, 0.6); const g = this.g; if (this.round === 1) this.placeDecoys(); void g; }
  private placeDecoys() { const g = this.g, all = [this.body.echo, ...this.decoys], a0 = g.p.yaw; all.forEach((e, i) => { let q = v3(), a = a0 + (i - 1) * 1.15 + (Math.random() - 0.5) * 0.4; for (let k = 0; k < 8; k++) { q = v3(g.p.pos.x + Math.sin(a) * 15, g.p.pos.y + 1 + Math.random() * 3, g.p.pos.z + Math.cos(a) * 15); if (g.w.dist(q) > 2.2) break; a += 0.5; } e.pos.copy(q); e.on = 0; e.onT = 1; e.lampT = 1; e.wave = 1; e.twist = 0; e.tether = 0.35; lookQuat(g.p.pos.clone().sub(q).setY(0).normalize(), e.quat); }); }

  /** Tijdens het slot: alleen het visje. */
  idle(dt: number) { this.dark = 0; this.petUpdate(dt); }
  near = false;
  update(dt: number) {
    const g = this.g, P = g.p.pos, H = g.st.heart.pos, B = this.body, A = g.audio, dH = P.distanceTo(H), E = B.echo; this.st += dt; this.control = 1; let want = 0; this.petUpdate(dt);
    if (!this.on) {
      const near = this.ready() ? smooth(88, 52, dH) : 0; this.near = near > 0.02; this.dark += (near - this.dark) * damp(1.2, dt); this.danger += ((near > 0.5 ? 0.16 : 0) - this.danger) * damp(1, dt); if (near > 0.3) { A.quietT = 0.12; } else if (this.dark > 0.02 && !g.ending.on) A.quietT = 1;
      if (this.ready() && dH < 56 && g.wake <= 0 && g.faint <= 0) this.begin(); this.group.visible = this.pet.visible; return;
    }
    this.group.visible = true; this.dark += (1 - this.dark) * damp(1.2, dt);
    // wegzwemmen mag: hij volgt je niet buiten zijn put
    if (dH > 74 && this.state !== 'free') { this.stop(); A.quietT = 1; return; }
    const F = this.face, D = F.distanceTo(P), look = g.p.look(), toF = v3().copy(F).sub(g.p.cam.position).normalize(), dot = toF.dot(look), bright = g.p.lampK > 0.5 || g.p.noise > 0.36, r = this.round, eyes = (a: number) => { B.openT = [a, a, a]; }; B.look.copy(P);

    if (this.state === 'lure') {
      // een andere duiker, helemaal hier beneden. Hij zwaait.
      want = 0.14; const d = E.pos.distanceTo(P); E.wave = smooth(46, 34, d); A.quietT = 0.1; if (Math.random() < dt * 26) g.motes.add(E.pos.clone().add(v3(0, 0.55, -0.35)), new THREE.Color(0xffc070), { life: 0.5, s: 1.5 + Math.random() * 0.8, k: 1.1, spread: 0.1, float: true }); if (this.st > 4.6) { this.st = 0; A.mimic(E.pos, g.p.cam); }
      if (d < (this.seenLure ? 13 : 9.5) || (this.seenLure && this.st > 1 && dH < 34)) this.go('turn');
    } else if (this.state === 'turn') {
      want = 0.3; this.control = 0.25; E.wave = 0; A.quietT = 0; this.turnTo(E.pos, 1.6, dt); const f = this.seenLure ? 1.7 : 1, t = this.st * f;
      this.once(0, 0.9 / f, () => A.crack(E.pos, g.p.cam)); this.once(1, 1.5 / f, () => A.crack(E.pos, g.p.cam)); if (t > 0.9) E.twist = (t > 1.5 ? 1 : 0.45) * Math.PI; if (t > 1.9) E.lampT = Math.random() < 0.4 ? 1 : 0; if (t > 2.9) { E.lampT = 0; this.base.set(E.pos.x, E.pos.y + 3.4, E.pos.z - 7.5); this.go('reveal'); }
    } else if (this.state === 'reveal') {
      // de duisternis erachter blijkt een gezicht te hebben
      const f = this.seenLure ? 1.6 : 1, t = this.st * f; want = 0.35 + 0.5 * smooth(0.5, 4, t); this.control = 0.2; this.turnTo(B.face(), 1.8, dt); E.lampT = 0; this.hover(this.base, P, 1.6, dt, 0.9); B.veil = 1 - smooth(1.4, 4.6, t); B.pose = 'crouch';
      this.once(0, 1.0 / f, () => { B.openT[0] = 1; A.chatter(F, g.p.cam, 3); }); this.once(1, 1.8 / f, () => { B.openT[1] = 1; A.chatter(F, g.p.cam, 4); }); this.once(2, 2.5 / f, () => { B.openT[2] = 1; A.chatter(F, g.p.cam, 6); });
      this.once(3, 3.4 / f, () => { B.jawT = 0.75; A.cue('dover', 'aim', F, g.p.cam); });
      // hij slikt de drie lichten in die jij hier had aangestoken
      const s = g.st.heart.stolen; if (s && t > 3.6) for (let i = 0; i < 3; i++) { const lit = i < r ? 1 : 0; if (t > 3.6 + i * 0.35 && s[i] > lit) { s[i] = lit; const o = g.st.heart.bowls[i]; for (let k = 0; k < 14; k++) g.motes.add(o, new THREE.Color(0x9fe8ff), { to: B.pos, pull: 2.6, life: 3, s: 0.34, spread: 0.7, k: 1.8 }); } }
      if (t > 4.3) { E.pos.lerp(B.mouth(), damp(7, dt)); E.onT = 0; } this.once(4, 5.0 / f, () => { B.jawT = 1; B.pose = 'spread'; B.twitch = 1.2; A.roar(F, g.p.cam, 1); g.p.shake = 1.1; this.bubbles(B.mouth(), 40); }); if (t > 6.6) { this.seenLure = true; this.hunt(3.2); g.hint('foe1', 'Het jaagt op <b>licht</b> en beweging. Ontwijk met <b>Shift</b>', 7); }
    } else if (this.state === 'stalk') {
      // ergens in het donker, rondom je
      want = 0.5; A.quietT = 0.1; this.away += dt; B.jawT = 0.12; B.pose = 'swim'; B.veil = Math.min(1, B.veil + dt * 0.6);
      if (B.veil < 0.97) { const o = v3().copy(B.pos).sub(P).setY(0).normalize(); this.move(v3().copy(P).addScaledVector(o, 34).setY(P.y + 9), 11, 1.6, dt); eyes(0); this.ang = Math.atan2(o.x, o.z); }
      else { this.ang += dt * 0.55 * this.side; const R = 19, q = v3(P.x + Math.sin(this.ang) * R, P.y + 4 + Math.sin(this.st) * 2, P.z + Math.cos(this.ang) * R); if (B.pos.distanceTo(q) > 9) B.reset(q, v3(Math.cos(this.ang) * this.side, 0, -Math.sin(this.ang) * this.side)); this.move(q, 11, 3, dt);
        // heel even gaan er een paar ogen open
        if ((this.glance -= dt) < -1.6 - Math.random() * 2) { this.glance = 0.55; A.chatter(B.pos, g.p.cam, 4); if (Math.random() < 0.5) A.whisper(B.pos, g.p.cam); } B.openT = [0, 0, 0]; if (this.glance > 0) B.openT[Math.floor(this.ang * 3) % 3 < 0 ? 0 : Math.abs(Math.floor(this.ang * 3)) % 3] = 0.8; }
      const all = [E, ...this.decoys], touched = r === 1 && this.st > 1.5 ? all.findIndex((e) => e.pos.distanceTo(P) < 4.2) : -1;
      if ((this.st > this.wait && this.away > 1.5) || touched >= 0) {
        // nu wordt het menens: eerst laat hij zich zien
        let q: THREE.Vector3; if (r === 1 && E.on > 0.3) { const e = all[touched >= 0 ? touched : 0]; if (e !== E) { const t = e.pos.clone(); e.pos.copy(E.pos); E.pos.copy(t); } E.twist = Math.PI * 0.9; A.crack(E.pos, g.p.cam); q = E.pos.clone().addScaledVector(v3().copy(E.pos).sub(P).setY(0).normalize(), touched >= 0 ? 9 : 5).setY(E.pos.y + 1.5); if (g.w.dist(q) < 2.6) q = this.spot(19, 0.9); } else q = this.spot(19, [0.5, 0.9, 2.4][r]);
        B.reset(q, P.clone().sub(q).normalize()); this.base.copy(q); this.unseen = 0; this.go('tell'); A.cue('dover', 'aim', q, g.p.cam); A.chatter(q, g.p.cam, 5); this.sp = 0;
      }
    } else if (this.state === 'tell') {
      // leesbaar: ogen gaan branden, armen wijd, kaak open, hij zuigt water aan
      want = 0.92; const second = this.lunges > 0, behind = dot < 0.2, T = (second ? 1.05 : [1.7, 1.55, 1.4][r]) + (behind && !second ? 0.55 : 0) + Math.min(0.5, this.hits * 0.07); B.veil = Math.max(0, B.veil - dt * 3); eyes(1); B.jawT = 0.85; B.pose = 'spread'; B.twitch = 0.05; if (r === 1) { E.lampT = 0; if (this.st > 0.7) { E.onT = 0; E.pos.lerp(B.mouth(), damp(5, dt)); } for (const d of this.decoys) d.onT = 0; }
      this.hover(this.base, P, 7, dt, 2); if (!bright) this.unseen += dt; else this.unseen = Math.max(0, this.unseen - dt * 2); if (Math.random() < dt * 40) g.motes.add(P.clone().add(v3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 12)), LIGHTS[Math.floor(Math.random() * 6)], { to: B.pos, pull: 2, life: 3, s: 0.18, k: 0.9 });
      if (this.st > T) { this.lunges++; this.hitDone = false; const s = v3(P.z - B.pos.z, 0, B.pos.x - P.x).normalize(); this.aim.copy(P).addScaledVector(g.p.vel, 0.16); if (this.unseen > 0.55) this.aim.addScaledVector(s, (Math.random() < 0.5 ? -1 : 1) * 6.5); this.go('lunge'); B.pose = 'grab'; A.cue('dover', 'charge', F, g.p.cam); g.p.shake = Math.max(g.p.shake, 0.3); this.sp = 9; }
    } else if (this.state === 'lunge') {
      want = 1; B.jawT = 1; B.look.copy(this.aim); if (this.st < 0.26 && this.unseen <= 0.55) this.aim.lerp(P, damp(6, dt)); const past = v3().copy(this.aim).sub(B.pos).dot(B.dir) < 2; if (past || this.st > 0.5) this.aim.copy(B.pos).addScaledVector(B.dir, 20); this.move(this.aim, 27 - Math.min(7, this.hits * 0.8), this.st < 0.3 ? 12 : 1.2, dt, 7); if (Math.random() < 0.7) this.bubbles(B.pos, 1);
      if (!this.hitDone && (B.mouth().distanceTo(P) < 2.5 || B.pos.distanceTo(P) < 2.3)) { this.hitDone = true; this.hits++; B.jaw = 0.15; g.hit(0.36, B.pos, 15); A.cue('dover', 'hit', F, g.p.cam); g.motes.burst(P, LIGHTS[1], 14, 5, 1.6, 0.2); }
      if (this.st > 1.25) { if (this.hitDone) { this.hunt(4.5 + Math.random() * 2); } else if (r === 2 && this.lunges < 2) { A.cue('dover', 'miss', F, g.p.cam); this.base.copy(B.pos); this.unseen = 0; this.go('tell'); A.cue('dover', 'aim', F, g.p.cam); } else { A.cue('dover', 'miss', F, g.p.cam); g.p.shake = Math.max(g.p.shake, 0.45); this.base.copy(B.pos); this.go('daze'); g.hint('foe2', 'Nu. <b>Kijk het aan</b>, lamp aan, en blijf rustig', 8); } }
    } else if (this.state === 'daze') {
      // gemist: hij hangt verdwaasd in het water. Dit is het moment om te durven kijken.
      const good = D < 19 && dot > 0.86 && g.p.lampK > 0.5 && g.p.vel.length() < 5.5 && g.w.visible(g.p.cam.position, F, 0.05), T = 9; want = lerp(0.34, 0.62, this.gaze); B.pose = this.st < 1.4 ? 'swim' : 'crouch'; B.jawT = lerp(0.3, 0.12, this.gaze); B.veil = 0; if (D < 24) { const q = v3().copy(P).sub(B.pos); const L = q.length(); if (good && L > 7) this.base.addScaledVector(q.normalize(), dt * 1.3); } const hq = { d: 0, n: v3() }; g.w.query(this.base, hq); if (hq.d < 3) this.base.addScaledVector(hq.n, 3 - hq.d); this.hover(this.base, P, this.st < 0.8 ? 0.7 : 2.2, dt, 1.4); B.roll = Math.sin(this.st * 1.1) * 0.14 * (1 - this.gaze); const k = good ? 1 : 0.42; B.openT = [k, k, k]; B.openT[r] = good ? 1 : 0.7; if (good) B.twitch = Math.random() < dt * 1.5 ? 0.22 : B.twitch;
      const o = this.gaze; this.gaze = clamp(this.gaze + (good ? dt / 3.6 : -dt * 0.05)); B.warm[r] = this.gaze; if (good) { this.st -= dt; if (Math.floor(o * 7) !== Math.floor(this.gaze * 7)) A.gaze(this.gaze, r); if (Math.random() < dt * 22) g.motes.add(F, new THREE.Color(0xffc069), { to: P, pull: 1.3, life: 4, s: 0.13, spread: 1.1, k: 1.3 }); }
      if (this.gaze >= 1) { this.go('shed'); g.save.foe = r + 1; writeSave(g.save); A.roar(F, g.p.cam, 0.55); A.returned(r); B.twitch = 1.5; g.p.shake = 0.6; const to = g.st.heart.bowls[r]; this.light(B.mouth(), to, 60); } else if (this.st > T) { A.whisper(F, g.p.cam); this.hunt(2.5); }
    } else if (this.state === 'shed') {
      // een stuk duisternis laat los, en een gestolen licht keert terug
      want = 0.3; const n = r - 1; B.pose = 'spread'; B.jawT = this.st < 1.6 ? 1 : 0.15; B.dis = 0.52 * Math.sin(Math.PI * clamp(this.st / 2.2)); this.hover(this.base, P, 2, dt, 1); this.once(0, 1.5, () => { g.st.heart.stolen![n] = 1; g.motes.burst(g.st.heart.bowls[n], new THREE.Color(0xbff2ff), 40, 6, 2.6, 0.3); G.uWave.value.w = -1; }); g.hurt = Math.max(0, g.hurt - dt * 0.2); this.gaze = 0; if (this.st > 3) { B.dis = 0; if (r >= 3) this.go('last'); else this.hunt(4.5); }
    } else if (this.state === 'last') {
      // alles valt stil. Hij komt naar je toe, langzaam, tot hij vlak voor je hangt.
      A.quietT = 0; const S = g.st.heart.stolen!; if (this.st < 3.4) { want = 0.45; B.veil = Math.min(1, B.veil + dt * 0.9); eyes(0); B.jawT = 0.05; this.move(v3().copy(B.pos).sub(P).setY(0.2).normalize().multiplyScalar(40).add(P), 9, 1.4, dt); if (this.st > 1.4 && !this.lampLock) { this.lampLock = true; g.p.lamp = false; A.click(false); } this.hold = this.lookOff = 0; if (this.st > 1.6) for (let i = 0; i < 3; i++) S[i] += (0.16 - S[i]) * damp(2, dt); return void this.finishStep(dt, want); }
      if (this.step === 0) { this.step = 1; const q = this.spot(15, 0.12); B.reset(q, P.clone().sub(q).normalize()); this.sp = 0; B.veil = 1; g.hint('foe3', 'Niet vluchten. <b>Blijf kijken</b>', 9); }
      const t = this.st - 3.4, L = P.distanceTo(B.pos), stop = 5.6; this.control = 0.35; want = lerp(0.55, 0.95, smooth(14, 5, L)); B.veil = Math.max(0, 1 - t * 0.28); B.warm = [1, 1, 1].map((w, i) => w * (0.35 + 0.3 * Math.sin(this.st * 2 + i))); B.openT = [t > 0.5 ? 1 : 0, t > 1.4 ? 1 : 0, t > 2.3 ? 1 : 0]; this.once(1, 3.9, () => A.chatter(F, g.p.cam, 3)); this.once(2, 4.8, () => A.chatter(F, g.p.cam, 5)); this.once(3, 5.7, () => A.whisper(F, g.p.cam));
      B.pose = 'cradle'; B.reach.copy(P); B.jawT = smooth(11, 5.8, L) * 0.95; const at = v3().copy(P).addScaledVector(v3().copy(B.pos).sub(P).normalize(), Math.max(stop, L - (t > 2 ? 1.9 : 0) * dt * 1.0)); at.y = Math.max(at.y, P.y + 0.7); B.dir.lerp(v3().copy(P).sub(B.pos).normalize(), damp(4, dt)).normalize(); B.pos.copy(L > stop + 0.1 ? v3().copy(B.pos).addScaledVector(v3().copy(P).sub(B.pos).normalize(), t > 1.8 ? Math.min(2.1 * dt, L - stop) : 0) : at); { const h = { d: 0, n: v3() }; g.w.query(B.pos, h); if (h.d < 2.6) B.pos.addScaledVector(h.n, 2.6 - h.d); }
      // wegkijken of vluchten: dan wint de angst, en begint dit stuk opnieuw
      const good = dot > 0.7; this.lookOff = good ? Math.max(0, this.lookOff - dt * 2) : this.lookOff + dt; if (this.st > 6 && (this.lookOff > 1.5 || L > 24)) { B.jawT = 0.2; g.hit(0.3, B.pos, 13); A.roar(F, g.p.cam, 0.8); g.p.shake = 1; this.go('last'); this.st = 0.2; return; }
      if (L < 7.4 && good) { this.hold += dt; if (Math.random() < dt * 3) B.twitch = 0.1; } if (this.hold > 4.6) { this.go('free'); this.lampLock = false; this.base.copy(B.pos); }
    } else if (this.state === 'free') this.free(dt);
    this.finishStep(dt, want);
  }
  /** Het laat alles los wat het ooit heeft ingeslikt. Wat overblijft is klein, en bang in het donker. */
  private free(dt: number) {
    const g = this.g, B = this.body, A = g.audio, H = g.st.heart.pos, P = g.p.pos, t = this.st, S = g.st.heart.stolen!; this.control = 0.15; g.p.vel.multiplyScalar(Math.exp(-dt)); g.hurt = Math.max(0, g.hurt - dt * 0.3); B.pose = t < 2 ? 'cradle' : 'spread'; B.reach.copy(P); B.jawT = 1; B.look.copy(P); B.lights = 1 + smooth(0, 1.5, t) * 3; B.openT = [1, 1, 1]; B.warm = [1, 1, 1];
    this.turnTo(t < 5.5 ? B.pos : this.petP, 0.9, dt); this.once(0, 0.9, () => { A.release(); g.p.shake = 0.5; }); if (t > 0.9 && t < 5 && Math.random() < dt * 60) this.light(B.mouth(), H, 3, 0.42);
    for (let i = 0; i < 3; i++) S[i] += ((t > 1.5 + i * 0.6 ? 1 : 0.16) - S[i]) * damp(3, dt); B.dis = smooth(1.6, 6.2, t); this.hover(this.base, P, 3, dt, 1); this.dark = Math.min(this.dark, 1 - smooth(1.5, 6, t)); g.st.heart.k = Math.max(g.st.heart.k, 0.3 * smooth(1.5, 5, t));
    if (t > 4.4 && this.petOn === 0) { this.petOn = 1; this.petP.copy(this.face); this.petD.copy(B.dir); this.pet.visible = true; }
    this.once(1, 7.2, () => { A.small(); g.save.foe = 4; if (!g.save.species.includes('dover')) g.save.species.push('dover'); g.motes.companion('dover', 0xffe9cf, this.petP); writeSave(g.save); g.ui.sel = 'dover'; });
    if (t > 12.5) { this.on = false; B.group.visible = false; this.go('idle'); this.danger = 0; this.dark = 0; G.uDark.value.w = 1; S.fill(1); g.ending.start(); }
  }
  private finishStep(dt: number, want: number) {
    const g = this.g; this.danger += ((this.state === 'free' ? 0 : want) - this.danger) * damp(want > this.danger ? 3 : 1.4, dt); for (let i = 0; i < 3; i++) if (this.state !== 'daze' && this.state !== 'last' && this.state !== 'free') this.body.warm[i] += ((i < this.round ? 1 : 0) - this.body.warm[i]) * damp(1, dt);
    this.body.update(dt, g.w); for (const d of this.decoys) if (d.on > 0.02 || d.onT > 0) d.update(dt, d.pos.clone().add(v3(0.6, 9, -0.5)), g.t); this.shade();
  }
  shade() { const c = this.g.moments.chase; if (c.on) { const p = this.g.p.pos; G.uDark.value.set(p.x, p.y, p.z, 1 + 44 * smooth(0, 2, c.t)); return; } if (this.dark < 0.01) return; const H = this.g.st.heart.pos, left = Math.max(0.35, 1 - this.round * 0.14); G.uDark.value.set(H.x, H.y, H.z, Math.max(1, 108 * this.dark * left)); }
  /** Het visje dat overbleef zwemt voortaan met je mee. */
  private petUpdate(dt: number) {
    const g = this.g, has = g.save.foe >= 4 || this.petOn > 0; this.pet.visible = has; if (!has) return; this.group.visible = true; const P = g.p.pos, t = g.t; if (this.petP.distanceTo(P) > 30) this.petP.copy(P).add(v3(0, 1, -2)); const shy = this.state === 'free' ? smooth(12, 6.5, this.st) : 0, c = g.p.cam.position, s = v3(P.z - c.z, 0, c.x - P.x).normalize();
    const to = v3().copy(P).addScaledVector(s, -1.3 + Math.sin(t * 0.7) * 0.5).add(v3(Math.sin(t * 1.3) * 0.25, 0.75 + Math.sin(t * 1.1) * 0.3, Math.cos(t * 0.9) * 0.25)); if (shy > 0) to.lerp(this.petP.clone().add(v3(Math.sin(t * 9) * 0.05, -0.02, 0)), shy); const d = v3().copy(to).sub(this.petP), l = d.length(); this.petP.addScaledVector(d, damp(2.6, dt)); if (l > 0.12) this.petD.lerp(d.multiplyScalar(1 / l), damp(5, dt)).normalize(); if (this.state === 'free') this.petD.lerp(v3().copy(P).sub(this.petP).normalize(), damp(2, dt)).normalize(); this.pet.position.copy(this.petP); this.pet.scale.setScalar(this.state === 'free' ? 1.5 : 1); lookQuat(this.petD, this.pet.quaternion); this.petM.uniforms.uPhase.value += dt * (6 + Math.min(l, 2) * 6);
  }
}
