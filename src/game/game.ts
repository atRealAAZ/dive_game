import * as THREE from 'three';
import { Input } from '../core/input';
import { Audio } from '../core/audio';
import { clearSave, freshSave, loadSave, loadSettings, writeSave, writeSettings } from '../core/save';
import { clamp, damp, lerp, smooth, v3 } from '../core/math';
import { unpack, upload } from '../render/assets';
import { G, PL } from '../render/materials';
import { Environment } from '../render/environment';
import { Post } from '../render/post';
import { Motes } from '../render/motes';
import { Terrain } from '../world/terrain';
import { Structures } from '../world/structures';
import { Flora } from '../world/flora';
import { HEART_NEED, START, toDepth, zoneAt } from '../world/layout';
import { NODES, nearest, route } from '../world/nav';
import { Player } from '../player/player';
import { Fauna, type Animal, type Senses } from '../creatures/fauna';
import { Colossus, Shark, Squid, type Ctx } from '../creatures/threats';
import { GIANTS, SPECIES, TRICK_HINT, byId } from '../creatures/species';
import { Album } from './album';
import { Ending } from './ending';
import { Foe } from './foe';
import { Shadows } from '../render/shadow';
import { Beam } from '../render/beam';
import { Streams } from '../world/streams';
import { Moments, type Mount } from './moments';
import { Bodies } from './bodies';
import { UI } from './ui';

/** Veilige diepte per pak (y). Dieper mag, maar niet lang. */
const LIMIT = [-48, -158, -292, -1e6];
const VENTS = [[-110, -242, -683], [-85, -248, -690], [-121, -237, -655], [-75, -252, -650], [-100, -254, -662]].map((p) => v3(...(p as [number, number, number])));
/** Van mooi naar snel; de game schuift zelf op als de framerate zakt. */
// p = deeltjes, sh = schaduwkaart (px), ev = om de hoeveel beelden, bm = stappen in de lichtbundel
const QUALITY = [{ pr: 1.5, aa: 4, p: 0, sh: 1536, ev: 2, bm: 14 }, { pr: 1.5, aa: 2, p: 0, sh: 1536, ev: 2, bm: 12 }, { pr: 1.25, aa: 2, p: 1, sh: 1024, ev: 2, bm: 10 }, { pr: 1, aa: 2, p: 1, sh: 1024, ev: 3, bm: 8 }, { pr: 0.85, aa: 0, p: 2, sh: 0, ev: 1, bm: 0 }, { pr: 0.7, aa: 0, p: 3, sh: 0, ev: 1, bm: 0 }];
type Mode = 'load' | 'title' | 'play' | 'pause' | 'log' | 'end';

export class Game {
  save = loadSave(); set = loadSettings(); mode: Mode = 'load'; private back: Mode = 'title'; t = 0;
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); input: Input; audio = new Audio(); ui: UI; post: Post; env!: Environment; w!: Terrain; st!: Structures; flora!: Flora; fauna!: Fauna; p!: Player; motes = new Motes(); album!: Album; ending!: Ending; foe!: Foe; streams!: Streams; shadows = new Shadows(); beam = new Beam(); moments!: Moments;
  shark!: Shark; squid!: Squid; colossus!: Colossus; private ctx!: Ctx;
  pressure = 0; hurt = 0; private hurtAt = 0; danger = 0; faint = 0; private fade = 0; private fadeT = 1; private strain = 0;
  prog: Record<string, number> = {}; watching: Animal | null = null; private tickAt = 0; private calmFor = 0;
  wake = 0; private wk = 0; private wakeI = -1; private idle = 0; private wispT = 0; private wisp: { p: THREE.Vector3; path: THREE.Vector3[]; i: number; life: number } | null = null; goalName = ''; nodes = NODES; nav = { nearest, route };
  private q = 0; private qCap = 0; private frames: number[] = []; private last = 0; private lastTick = 0; private good = 0; private trail: number[] = []; private hold = 0; stats = { fps: 0, calls: 0, tris: 0, ms: 0 }; overlay = false; debug = new URLSearchParams(location.search).has('debug'); god = false; auto = true;
  private bodies = new Bodies(); private stall = 0; private rideW = 0; private rideP = v3(); private overT = 0; private wayT = 0; private wayP: THREE.Vector3 | null = null; riding: Mount | null = null; rideT = 0;
  private lampHint = 0; private moved = 0; private titleT = 0; private near8: { pos: THREE.Vector3; color: THREE.Color; r: number; k: number }[] = []; private seen: Set<string> = new Set();

  constructor(private canvas: HTMLCanvasElement, root: HTMLElement) {
    this.ui = new UI(root, this.set); this.input = new Input(canvas); this.input.onPause = () => { if (this.mode === 'play') this.pause(); };
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); this.r.info.autoReset = true; this.post = new Post(this.r); this.audio.vol = this.set.volume;
    this.ui.on = {
      play: () => this.play(), fresh: () => { this.reset(); this.play(); }, log: () => this.openLog(), closeLog: () => this.closeLog(), resume: () => this.resume(), restart: () => { this.reset(); this.play(); }, settings: (s) => { writeSettings(s); this.audio.setVolume(s.volume); },
      cont: () => { this.ending.stop(); this.spawn('r6'); this.play(); }, title: () => { this.ending.stop(); this.spawn('start'); this.save.checkpoint = 'start'; writeSave(this.save); this.toTitle(); },
    };
    addEventListener('resize', () => this.resize()); this.resize();
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.mode === 'play' && !this.ending?.on) this.pause(); this.audio.suspend(true); } else if (this.mode !== 'pause') this.audio.suspend(false); });
  }

  /** Bouwt de wereld in stukjes op, zodat de laadbalk soepel loopt. */
  async load() {
    const nap = () => new Promise<void>((f) => { if (document.hidden) setTimeout(f, 0); else requestAnimationFrame(() => f()); }); await Promise.all([nap(), unpack()]); let c = performance.now();
    this.env = new Environment({ snow: 2600 }); this.w = new Terrain(); for (const k of this.w.build()) if (performance.now() - c > 24) { this.ui.load(k * 0.72); await nap(); c = performance.now(); }
    this.ui.load(0.74); await nap(); this.st = new Structures(this.w); this.ui.load(0.8); await nap(); this.flora = new Flora(this.w, this.st.clear); this.st.firm(); this.ui.load(0.86); await nap(); this.fauna = new Fauna(this.w, this.flora);
    this.shark = new Shark(); this.squid = new Squid(); this.colossus = new Colossus(); await nap(); this.p = new Player(this.w, this.env.bubbles);
    this.p.onExhale = () => this.audio.breathe(this.strain, true); this.p.onDash = () => this.audio.dash(); this.p.onKick = (at, n) => { this.audio.kick(); for (let i = 0; i < 16; i++) this.motes.add(at, G.uFogUp.value, { v: n.clone().multiplyScalar(1.5).add(v3((Math.random() - 0.5) * 3, Math.random() * 1.6, (Math.random() - 0.5) * 3)), life: 1.5, s: 0.32, spread: 0.3, k: 0.22 }); }; this.ending = new Ending(this); await nap(); this.foe = new Foe(this); this.streams = new Streams(this.w); this.moments = new Moments(this); this.album = new Album(this.env);
    this.ctx = { w: this.w, p: this.p, t: 0, safe: false, hurt: (k, from, f) => this.hit(k, from, f), cue: (who, c2, pos) => { this.audio.cue(who, c2, pos, this.p.cam); if (c2 === 'charge') this.p.shake = Math.max(this.p.shake, 0.25); if (c2 === 'miss') { this.p.shake = Math.max(this.p.shake, 0.4); this.met(who); } if (c2 === 'warn' && who === 'shark') this.hint('dash2', '<b>Shift</b> wegschieten'); if ((c2 === 'warn' && who === 'squid') || (c2 === 'near' && who === 'colossus')) this.hint('dark' + who, '<b>F</b> lamp uit'); } };
    this.scene.add(this.st.group, this.flora.group, this.w.group, this.fauna.group, this.shark.group, this.squid.group, this.colossus.group, this.env.group, this.p.diver.root, this.p.diver.ribbon.mesh, this.motes.points, this.foe.group, this.streams.group, this.moments.group, this.beam.mesh); this.shadows.add(this.scene, [this.flora.group, this.env.group]); for (const m of this.flora.casters()) this.shadows.add(m);
    for (const v of VENTS) this.st.glows.push({ pos: v, color: new THREE.Color(0xff8a40), r: 26, k: 1.2 });
    this.ui.load(0.9); await nap(); this.ui.thumbs = this.album.thumbs(this.r); this.ui.load(0.95); await nap(); this.apply(); this.spawn(this.save.checkpoint);
    // alle shaders alvast klaarzetten, dan hapert er onderweg niets
    for (const g of [this.shark.group, this.squid.group, this.colossus.group, this.foe.group, this.foe.body.group, this.foe.body.echo.group, this.moments.whale.group, this.moments.tornado.mesh, this.foe.pet]) g.visible = true; this.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.userData.v = o.visible; }); upload(this.r); this.r.compile(this.scene, this.p.cam); this.shadows.warm(this.r, this.scene); this.shark.group.visible = this.squid.group.visible = this.colossus.group.visible = false; this.foe.stop(); this.moments.stop(); this.moments.tornado.mesh.visible = false; this.step(1 / 60, true); this.draw(); this.ui.load(1); await nap(); this.ui.loaded(this.save); this.toTitle();
  }
  /** Zet de wereld in de toestand van het opslagbestand. */
  private apply() {
    const s = this.save; this.motes.companions = []; for (const id of s.species) if (byId[id]) this.motes.companion(id, byId[id].color, START); this.st.shrines.forEach((h, i) => { h.target = i < s.shrines ? 1 : 0; h.awake = h.target; }); this.p.diver.tier = s.shrines; this.dress(); for (const r of this.st.relics) { r.found = s.relics.includes(r.id); r.k = r.found ? 1 : 0; } for (const r of this.st.rests) r.on = s.rests.includes(r.id);
    this.count(); this.prog = {}; this.pressure = this.hurt = 0; this.colossus.peace = s.ended; this.colossus.light = this.colossus.lightT = s.ended ? 1 : 0; this.st.heart.k = s.ended ? 1.1 : 0; if (s.ended) G.uWave.value.set(this.st.heart.pos.x, this.st.heart.pos.y, this.st.heart.pos.z, 900); else G.uWave.value.w = -1; this.env.dawn.value = 0; this.foe.stop();
  }
  private dress() { const n = this.save.shrines; this.p.diver.tier = n; this.p.diver.ribbon.len = 16 + n * 5; this.p.diver.ribbon.glow = n * 0.12; }
  found(z: number) { return SPECIES.filter((s) => s.zone === z && this.save.species.includes(s.id)).length; }
  private count() { this.st.shrines.forEach((h, i) => (h.count = Math.min(h.need, this.found(i)))); this.st.heart.count = Math.min(HEART_NEED, this.found(3)); }
  reset() { const h = this.save.hints; clearSave(); this.save = freshSave(); void h; this.apply(); this.spawn('start'); this.seen.clear(); for (const t of [this.shark, this.squid]) { t.rest(45); t.met = 0; } this.colossus.reset(); this.colossus.met = 0; }
  spotOf(id: string) { return this.st.rests.find((r) => r.id === id)?.spawn ?? this.st.shrines.find((h) => h.id === id)?.standing ?? START; }
  spawn(id: string) {
    const p = this.spotOf(id).clone(); let yaw = Math.PI; if (id !== 'start') { const g = this.goal(), path = g ? route(nearest(p, (n) => this.w.visible(p, n, 0.4)), g.node) : []; const n = path.map((k) => NODES[k]).find((k) => k.distanceTo(p) > 9); if (n) yaw = Math.atan2(n.x - p.x, n.z - p.z); }
    if (this.riding) { this.riding.ridden = false; this.riding = null; } this.overT = 0; this.p.teleport(p, yaw); this.wake = this.wk = 0; this.wakeI = -1; this.pressure = this.hurt = 0; this.fade = 0; this.fadeT = 1; this.shark?.rest(60); this.squid?.rest(60); if (this.colossus.state !== 'patrol' || this.colossus.pos.distanceTo(p) < 60) { let b = Colossus.PATH[0]; for (const q of Colossus.PATH) if (q.distanceTo(p) > b.distanceTo(p)) b = q; this.colossus.reset(b, v3(-1, 0, 0)); } this.colossus.timer = 25; this.moments?.stop(); this.foe?.stop(); this.audio.quietT = 1; for (const c of this.motes.companions) c.p.copy(p); for (const h of this.st.shrines) h.awake = h.target;
  }

  // ---- schermen ----
  private toTitle() { this.mode = 'title'; this.titleT = 0; this.input.active = false; this.input.unlock(); this.ui.menu(this.save); this.ui.show('title'); }
  play() { this.audio.start(); this.audio.setVolume(this.set.volume); this.mode = 'play'; this.input.active = true; this.input.lock(); this.ui.show(null); this.idle = 0; this.moved = this.save.time < 5 ? 0 : 99; this.p.look(); this.p.control = 1; this.audio.quietT = 1; }
  pause() { if (this.ending.on) return; this.mode = 'pause'; this.input.active = false; this.input.unlock(); this.ui.show('pause'); this.audio.suspend(true); writeSave(this.save); }
  resume() { this.mode = 'play'; this.input.active = true; this.input.lock(); this.ui.show(null); this.audio.suspend(false); }
  openLog() { if (this.ending.on) return; this.back = this.mode; this.mode = 'log'; this.input.active = false; this.input.unlock(); const pick = (id: string) => this.album.show(id, this.save.species.includes(id)); this.ui.log(this.save, pick); pick(this.ui.sel); this.ui.show('log'); }
  closeLog() { this.scene.add(this.env.group); if (this.back === 'play') this.resume(); else { this.mode = this.back; this.ui.show(this.back); } }
  finish() { this.save.ended = true; this.save.checkpoint = 'r6'; if (!this.save.species.includes('slaper')) this.save.species.push('slaper'); writeSave(this.save); this.mode = 'end'; this.input.active = false; this.input.unlock(); const m = Math.max(1, Math.round(this.save.time / 60)); this.ui.el.es.textContent = `${SPECIES.filter((s) => this.save.species.includes(s.id)).length} van ${SPECIES.length} soorten ontdekt, ${this.save.relics.length} van 4 verloren lampen gevonden`; this.ui.el.es2.textContent = `Duiktijd: ${m} ${m === 1 ? 'minuut' : 'minuten'}`; this.ui.show('end'); }

  hint(id: string, text: string, s = 6) { if (this.save.hints.includes(id)) return; this.save.hints.push(id); this.ui.hint(text, s); }
  hit(k: number, from: THREE.Vector3, force: number) { if (this.god || this.faint > 0) return; this.p.letGo(); this.hurt = Math.min(1.1, this.hurt + k); this.hurtAt = this.t; this.p.shake = 1; this.p.push.add(this.p.pos.clone().sub(from).normalize().multiplyScalar(force)); for (let i = 0; i < 26; i++) this.env.bubbles.emit(this.p.pos.x, this.p.pos.y, this.p.pos.z, 0.09, 0.7, 0, 0.6, 0); }
  private met(who: string) { const id = { shark: 'witpunthaai', squid: 'reuzeninktvis', colossus: 'slaper' }[who]!; this.meet(id); }
  meet(id: string) { if (this.save.species.includes(id)) return; this.save.species.push(id); const s = GIANTS.find((x) => x.id === id)!; setTimeout(() => this.audio.discover(1, true, s.zone), 2500); writeSave(this.save); }

  /** Waar moet de duiker nu heen? Eerst genoeg soorten, dan het heiligdom, dan verder. */
  goal(): { node: string; pos: THREE.Vector3 } | null {
    const z = this.save.shrines, P = this.p.pos; if (this.save.ended && (this.save.foe >= 4 || this.save.shrines < 3)) return null; const need = z < 3 ? this.st.shrines[z].need : HEART_NEED;
    if (this.found(z) >= need) { this.goalName = z < 3 ? 'heiligdom' : 'hart'; return z < 3 ? { node: ['s1', 's2', 's3'][z], pos: this.st.shrines[z].standing } : { node: 'heart', pos: this.st.heart.pos }; }
    let b: Animal | null = null, d = 1e9; for (const a of this.fauna.all) if (a.s.zone === z && !this.save.species.includes(a.s.id)) { const q = a.pos.distanceTo(P) * (a.s.rare ? 2.5 : 1) * (LIMIT[z] > a.pos.y ? 9 : 1); if (q < d) { d = q; b = a; } } if (!b) return null; this.goalName = b.s.id; const pos = b.pos; return { node: nearest(pos, (n) => this.w.visible(pos, n, 0.3)), pos };
  }

  // ---- één stap van de wereld ----
  step(dt: number, passive = false) {
    this.t += dt; G.uTime.value = this.t; const p = this.p, E = this.ending, playing = this.mode === 'play' && !passive; let inp: Input | null = playing && !E.on ? this.input : null; const y = p.pos.y, z = zoneAt(y);
    if (playing) this.save.time += dt; this.ctx.t = this.t;
    // ontwaken van een heiligdom: even helemaal stil
    if (this.wake > 0) { this.wake -= dt; p.control = 0.15; const h = this.st.shrines[this.wakeI]; p.vel.lerp(h.standing.clone().add(v3(0, 0.6, 0)).sub(p.pos).multiplyScalar(0.6).clampLength(0, 2), damp(2, dt)); if (this.wake <= 0) { p.control = 1; this.wakeI = -1; } } else if (this.faint <= 0 && !E.on) p.control = playing ? this.foe.control : 1;
    if (this.faint > 0) p.control = 0; if (E.on) E.pre(dt); this.current(dt);
    if (inp && inp.hit('KeyF') && this.foe.lampLock) this.audio.click(false); else if (inp && inp.hit('KeyF')) { p.lamp = !p.lamp; this.audio.click(p.lamp); this.lampHint = -1; if (!this.save.hints.includes('lamp')) this.save.hints.push('lamp'); }
    this.bodies.update(dt, this); const fear = this.danger; p.breathRate = 1 + this.strain * 1.7 + fear * 0.6; p.update(dt, inp, this.strain); if (E.on) E.post(dt); else this.wakeCam(dt); if (playing && !E.on) { this.foe.update(dt); this.moments.update(dt); } else if (E.on) this.foe.idle(dt);
    if (playing && !E.on) { this.press(dt); this.guide(dt); this.pointer(dt); this.ride(dt); this.discover(dt); this.places(dt); this.teach(dt, inp!); }
    // bedreigingen
    const th = this.active(), fo = (this.foe.on && this.foe.state !== 'lure') || this.moments.chase.on ? this.foe.body.pos : null, scare = fo ?? (th && th.danger > 0.12 ? th.pos : null); const c = this.ctx; c.safe = this.safe() || this.wake > 0 || this.faint > 0; const run = playing && !E.on;
    if (run) { this.shark.update(dt, c, y < -56 && y > -162 && p.pos.z > -440 && this.save.shrines >= 1); this.squid.update(dt, c, y < -166 && y > -288); } this.colossus.update(dt, c, (y < -296 && p.pos.z < -820 && !this.foe.on && !this.foe.near) || (E.on && E.t < 27)); this.foe.shade();
    if (run) for (const [q, who] of [[this.shark, 'shark'], [this.squid, 'squid']] as const) { if (q.group.visible && !q.seen && q.pos.distanceTo(p.pos) < 32 && this.w.visible(p.cam.position, q.pos, 0.2)) q.seen = true; if (q.state === 'leave' && q.seen) this.met(who); }
    this.lookAround(scare);
    const dg = E.on ? 0 : Math.max(this.shark.danger, this.squid.danger, this.colossus.danger, this.foe.danger, this.moments.chase.danger); this.env.gloom = E.on ? 0 : lerp(this.env.gloom, Math.max(this.foe.gloom, this.moments.chase.on ? 0.72 : 0), damp(1.4, dt)); this.danger += (dg - this.danger) * damp(2, dt); this.env.darken += (this.danger * 0.8 - this.env.darken) * damp(1.2, dt);
    const s: Senses = { pos: p.pos, vel: p.vel, noise: p.noise, cam: p.cam.position, lamp: p.lampK, scare, scareR: 30, still: p.still, look: p.look(), bubble: (q) => this.env.bubbles.emit(q.x, q.y, q.z, 0.1, 0.4) }; this.fauna.update(dt, this.t, s); this.watchGlow(dt);
    // sfeer: als de Slaper inademt, stroomt al het licht naar zijn bek
    if ((this.colossus.state === 'aim' || this.colossus.state === 'charge') && this.colossus.group.visible) for (let k = 0; k < 2; k++) if (Math.random() < dt * 40) this.motes.add(p.pos.clone().add(v3((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 22)), new THREE.Color([0x9ff0ff, 0xffc0e8, 0xffe0a0][Math.floor(Math.random() * 3)]), { to: this.colossus.pos, pull: 1.6, life: 5, s: 0.2, k: 0.8 });
    if (y < -225 && Math.abs(p.pos.x + 95) < 90 && p.pos.z < -600) for (const v of VENTS) if (Math.random() < dt * 9) { this.motes.add(v, new THREE.Color(0xff7a30), { v: v3((Math.random() - 0.5) * 0.8, 2 + Math.random() * 2.5, (Math.random() - 0.5) * 0.8), life: 3, s: 0.12 + Math.random() * 0.2, spread: 0.7, k: 0.5 }); if (Math.random() < 0.3) this.env.bubbles.emit(v.x, v.y, v.z, 0.12, 0.6, 0, 1.6, 0); }
    this.st.update(dt, this.t, p.pos, this.save.shrines, this.st.heart.k); this.motes.companionK = E.on ? 1.4 : lerp(1, 0.35, this.danger); this.motes.update(dt, this.t, p.pos, p.vel, this.px());
    { const zz = this.save.shrines; this.audio.progress = this.save.ended ? 1 : clamp(this.found(zz) / (zz < 3 ? this.st.shrines[zz].need : HEART_NEED)); }
    this.audio.update(dt, p.cam.position.y > 0 ? -1 : y, this.danger, this.strain, clamp(p.vel.length() / 9), p.cam.position.y < 0);
    // beeld
    const u = this.post.u; u.uBeat.value = this.audio.beatPulse; u.uPress.value += (clamp(this.pressure * 0.95 + this.danger * 0.05) - u.uPress.value) * damp(3, dt); u.uHurt.value += (clamp(this.hurt) - u.uHurt.value) * damp(6, dt); if (!E.on) { this.fade += (this.fadeT - this.fade) * damp(this.fadeT ? 1.5 : 2.6, dt); u.uFade.value = this.fade > 0.985 ? 1 : this.fade; }
  }
  /** Bij het ontwaken kijkt de camera heel even van opzij mee. */
  private wakeCam(dt: number) {
    const on = this.wake > 0.9 ? 1 : 0; this.wk += (on - this.wk) * damp(on ? 1.5 : 2.2, dt); if (this.wk < 0.004 || this.wakeI < 0 && this.wk < 0.01) return; const h = this.st.shrines[this.save.shrines - 1]; if (!h) return;
    const c = this.p.cam, look = h.pos.clone().add(v3(0, 4.4, -2)), a = 0.62 + Math.sin(this.t * 0.12) * 0.08, to = h.pos.clone().add(v3(Math.sin(a) * 17, 5.2, 4 + Math.cos(a) * 15)); this.clip(look, to, 0.6);
    const k = this.wk * this.wk * (3 - 2 * this.wk), q0 = c.quaternion.clone(); c.position.lerp(to, k); c.lookAt(look); c.quaternion.copy(q0.slerp(c.quaternion.clone(), k)); c.updateMatrixWorld(); this.p.diver.root.visible = true;
  }
  /** Schuift een camerapunt naar het onderwerp toe tot er geen rots meer tussen zit. */
  clip(from: THREE.Vector3, to: THREE.Vector3, r = 0.8) { const d = to.clone().sub(from), l = d.length(); d.multiplyScalar(1 / l); const f = this.w.trace(from, d, l, r); if (f < l) to.copy(from).addScaledVector(d, Math.max(f, 2)); }
  active() { let b = null as Shark | Squid | Colossus | null; for (const q of [this.shark, this.squid, this.colossus]) if (q.group.visible && q.danger > (b?.danger ?? 0.02)) b = q; return b; }
  safe() { const P = this.p.pos; for (const r of this.st.rests) if (r.on && r.pos.distanceTo(P) < 13) return true; for (const h of this.st.shrines) if (h.pos.distanceTo(P) < 17) return true; return this.st.heart.pos.distanceTo(P) < 70 && this.found(3) >= HEART_NEED; }
  /** Zachte stroming aan de randen van de wereld. */
  private current(dt: number) { if (!this.p.mount && !this.ending.on && !this.foe.on && this.faint <= 0) this.streams.update(dt, this.p.pos, this.p.push, this.p.vel, this.save.shrines, this.save.moments.includes('jacht')); const P = this.p.pos, v = v3(); if (P.y > -160) { v.x -= Math.sign(P.x) * smooth(178, 196, Math.abs(P.x)); if (P.z > 152) v.z -= smooth(152, 172, P.z); if (P.y > -138 && P.z < -418) v.z += smooth(-418, -436, P.z); } if (v.lengthSq() > 0) this.p.push.addScaledVector(v, dt * 19); }

  private press(dt: number) {
    const y = this.p.pos.y, over = LIMIT[Math.min(3, this.save.shrines)] - y; if (this.faint > 0) { this.faint -= dt; this.p.push.y += dt * 2.2; if (this.faint <= 0) { this.spawn(this.save.checkpoint); this.p.control = 1; } return; }
    // te diep: zeggen wat er is, laten zien hoeveel soorten er nog nodig zijn, en het lint wijst de weg
    if (over > 0.5 && !this.god) {
      if (this.overT <= 0) { this.hint('deep', 'Te diep voor je pak. <b>Spatie</b> omhoog', 6); this.showPips(9); }
      this.overT = 7; const z = Math.min(2, this.save.shrines); this.hint('deep2', `Ontdek <b>${this.st.shrines[z].need} soorten</b> en wek het heiligdom`, 8);
    } else this.overT = Math.max(0, this.overT - dt);
    // net te diep: ruim twintig tellen; veel te diep: zes
    if (over > 0 && !this.god) this.pressure += dt * lerp(1 / 60, 1 / 6, Math.pow(clamp(over / 29), 1.6)); else this.pressure -= dt * 0.24; this.pressure = clamp(this.pressure, 0, 1.02); if (this.t - this.hurtAt > 5) this.hurt = Math.max(0, this.hurt - dt * 0.05); this.strain = clamp(Math.max(this.pressure, this.hurt * 0.7));
    if (this.pressure >= 1 || this.hurt >= 1) { this.faint = 2.6; this.fadeT = 0; this.audio.faint(); this.ui.clearHints(); for (const q of [this.shark, this.squid]) if (q.group.visible) q.go('leave'); }
  }

  /** Observeren: dichtbij, in beeld en rustig. */
  private discover(dt: number) {
    const p = this.p, cam = p.cam, f = v3(), d = v3(), look = p.look(), calm = 1 - smooth(0.42, 0.78, p.noise); let best: Animal | null = null, bs = 1e9; if (this.faint > 0) return;
    for (const a of this.fauna.all) {
      if (a.near > 70 || this.save.species.includes(a.s.id) || a.s.zone > this.save.shrines) continue; a.focus(p.pos, f); const D = f.distanceTo(p.pos); if (D > a.s.obs * 1.12) continue; d.copy(f).sub(cam.position).normalize(); const dot = d.dot(look); if (dot < 0.72 && D > 3.5) continue; if (a.s.beh === 'burrow' && a.out < 0.45) continue; if (!this.w.visible(cam.position, f, 0.05) && !this.w.visible(p.pos, f, 0.05)) continue; const sc = D / a.s.obs - dot; if (sc < bs) { bs = sc; best = a; }
    }
    this.watching = best; for (const k in this.prog) if (k !== best?.s.id) this.prog[k] = Math.max(0, this.prog[k] - dt * 0.045); if (!best) return; const s = best.s, a = best; this.hint('watch', 'Blijf rustig in de buurt', 5);
    // een derde gaat vanzelf; daarna wil de soort echt gekend worden
    const o = this.prog[s.id] ?? 0, need = s.trick && o >= 0.34 && !this.trick(s.trick, a); if (need) { this.stall += dt; if (this.stall > 2.2) this.hint('k-' + s.id, TRICK_HINT[s.trick!], 6); } else this.stall = 0;
    if (s.trick === 'follow' && o >= 0.3) a.led = 1.5;
    const g = need ? 0 : (dt / s.time) * (s.trick === 'ride' || s.trick === 'dance' ? 1 : calm) * (a.alarm > 0.5 && s.shy > 0.3 && s.trick !== 'dance' ? 0.15 : 1), n = (this.prog[s.id] = Math.min(1, o + g)); if (g > 0) this.idle = Math.min(this.idle, 6); a.focus(p.pos, f);
    if (Math.floor(n * 5) !== Math.floor(o * 5) && n < 1) this.audio.tick(n, s.zone); if (Math.random() < dt * 14 * calm) this.motes.add(f, new THREE.Color(s.color), { to: p.pos, pull: 1.4, life: 4, s: 0.10, spread: 0.5, k: 0.9 });
    if (n >= 1) this.discovered(s.id, f);
  }
  /** Doet de duiker wat deze soort wil zien? */
  private trick(t: string, a: Animal) { const p = this.p; return t === 'still' ? p.still > 0.8 : t === 'lamp' ? p.lampK > 0.5 : t === 'dark' ? p.lampK < 0.5 : t === 'follow' ? p.vel.length() > 0.9 : t === 'ride' ? this.riding === a : p.sinceDash < 3; }
  showPips(s = 5, fresh = false) { const z = this.save.shrines; if (this.save.ended) return; const h = z < 3 ? this.st.shrines[z] : null; this.ui.pips(h ? h.count : this.st.heart.count, h ? h.need : HEART_NEED, h ? '#' + h.color.getHexString() : '#9fe8ff', fresh, s); }
  /** Bovenop de rug van een dier waar je op mee kunt liften: het punt op de rug, de richting en de vaart. */
  private backOf(a: Animal, out: THREE.Vector3) { return out.set(0, a.s.id === 'manta' ? 0.75 : 1.15, a.s.id === 'manta' ? 0.1 : 0).multiplyScalar(a.s.scale).applyQuaternion(a.quat).add(a.pos); }
  /** Meeliften. Komt het dier niet verder, of duurt het erg lang, dan zet het je af. */
  private ride(dt: number) {
    const p = this.p, b = v3(); if (this.riding && !p.mount) { this.riding.ridden = false; this.riding = null; }
    const wh = this.moments.whale; if (!this.riding && wh.on && p.t > p.freeAt && wh.back(b).distanceTo(p.pos) < 3.4) this.grab(wh, b);
    if (!this.riding && p.t > p.freeAt && this.faint <= 0) for (const a of this.fauna.all) if (a.s.trick === 'ride' && a.near < 9 && a.s.zone <= this.save.shrines && this.backOf(a, b).distanceTo(p.pos) < 2.3 * a.s.scale) { this.grab(a, b); break; }
    const a = this.riding; if (a && p.mount) { this.rideT += dt; if ((this.rideW -= dt) <= 0) { const far = this.rideP.distanceTo(a.pos); this.rideP.copy(a.pos); this.rideW = 7; if (far < 9 || this.rideT > 70) { p.letGo(); p.freeAt = p.t + 14; return; } } if (a === wh) wh.back(p.mount.p); else this.backOf(a as Animal, p.mount.p); p.mount.d.copy(v3(0, 0, 1).applyQuaternion(a.quat)); p.mount.v = a.speed; }
  }
  private grab(a: Mount, b: THREE.Vector3) { this.riding = a; a.ridden = true; this.rideT = 0; this.rideW = 7; this.rideP.set(0, 9999, 0); this.p.mount = { p: b.clone(), d: a.dir.clone(), v: a.speed }; this.audio.hold(); this.hint('letgo', '<b>Shift</b> of <b>Spatie</b> loslaten', 6); }
  /** Eerstvolgende punt op de route naar het doel. */
  way() { const g = this.goal(); if (!g) return null; const P = this.p.pos, path = this.pathTo(g); return path[0] ?? null; }
  private pathTo(g: { node: string; pos: THREE.Vector3 }) { const P = this.p.pos, a = nearest(P, (n) => this.w.visible(P, n, 0.4)), path = route(a, g.node).map((k) => NODES[k].clone()); path.push(g.pos.clone()); while (path.length > 1 && this.w.visible(P, path[1], 0.5)) path.shift(); return path; }
  /** Het lint wijst de weg als je te diep bent of net genoeg soorten hebt gevonden. */
  private pointer(dt: number) {
    const rb = this.p.diver.ribbon, ready = this.save.shrines < 3 && this.found(this.save.shrines) >= this.st.shrines[this.save.shrines].need, on = this.overT > 0 || (ready && this.p.vel.length() < 7) || !!this.wisp; this.wayT -= dt;
    if (on && this.wayT <= 0) { this.wayT = 1.2; this.wayP = this.way(); } const w = on ? this.wayP : null; rb.pullK = w ? (this.overT > 0 ? 1 : 0.75) : 0; if (w) { const d = w.clone().sub(this.p.pos).normalize(); if (this.overT > 0 && this.pressure > 0.05) d.y = Math.max(d.y, 0.55); rb.pull.lerp(d.normalize(), damp(3, dt)); }
  }
  /** De duiker kijkt naar wat er dichtbij gebeurt: gevaar eerst, dan het dier dat je bekijkt, dan wat er langs zwemt. */
  private lookAround(scare: THREE.Vector3 | null) {
    const p = this.p; if (scare && scare.distanceTo(p.pos) < 45) { p.interest = scare; return; } let b: Animal | null = this.watching, d = 9; if (!b) for (const a of this.fauna.all) if (a.near < d + a.s.scale * 2 && a !== this.riding) { d = a.near; b = a; } p.interest = b && b !== this.riding ? b.focus(p.pos, v3()) : null;
  }
  discovered(id: string, at: THREE.Vector3) {
    if (this.save.species.includes(id)) return; const s = byId[id]; this.save.species.push(id); this.count(); this.audio.discover(SPECIES.indexOf(s), !!s.rare, s.zone); const c = new THREE.Color(s.color); this.motes.burst(at, c, s.rare ? 60 : 34, 4.2, 2.6, 0.22); this.motes.companion(id, s.color, at); this.idle = 0; this.wisp = null; this.ui.sel = id; writeSave(this.save); this.hint('log', '<b>Tab</b> logboek', 6);
    // een vonk vliegt vooruit naar het heiligdom; de rij lichtjes laat zien hoeveel er nog missen
    if (s.zone === this.save.shrines) {
      const z = s.zone, h = z < 3 ? this.st.shrines[z] : null, n = h ? h.count : this.st.heart.count, need = h ? h.need : HEART_NEED, w = this.way(), to = h ? h.pos : this.st.heart.pos; void w; this.showPips(5.5, true);
      const dir = to.clone().sub(at).normalize(); for (let i = 0; i < 9; i++) this.motes.add(at, c, { v: dir.clone().multiplyScalar(15 + i * 1.4), life: 3.4, s: 0.26, spread: 0.6, k: 1.5, float: true });
      if (n === need) { this.idle = 99; this.wispT = 0; this.hint('ready' + z, h ? '<b>Het heiligdom wacht.</b> Je lint wijst de weg' : '<b>Het hart wacht</b>, helemaal op de bodem', 8); }
    }
  }
  /** Gloed op het dier dat je aankijkt; loopt op met je geduld. */
  private watchGlow(dt: number) { for (const a of this.fauna.all) { if (a.near > 80) continue; const on = a === this.watching && this.mode === 'play', T = on ? 0.16 + (this.prog[a.s.id] ?? 0) * 0.75 : 0; a.hi += (T - a.hi) * damp(on ? 4 : 1.6, dt); for (const m of a.mats) (m.uniforms.uHi.value as THREE.Color).set(a.s.color).multiplyScalar(a.hi < 0.004 ? 0 : a.hi * [1, 0.7, 0.2, 0.13][a.s.zone]); } }

  /** Rustpunten, heiligdommen, lampen van eerdere duikers en het hart. */
  private places(dt: number) {
    const P = this.p.pos, S = this.save; void dt; if (this.faint > 0) return;
    for (const r of this.st.rests) if (r.pos.distanceTo(P) < 8 && r.pos.y > LIMIT[S.shrines] - 1) { if (!r.on) { r.on = true; S.rests.push(r.id); this.audio.rest(); this.motes.burst(r.pos.clone().add(v3(0, 2, 0)), new THREE.Color(0xffc887), 30, 3); this.idle = Math.min(this.idle, 8); } if (S.checkpoint !== r.id) { S.checkpoint = r.id; writeSave(S); } }
    this.st.shrines.forEach((h, i) => { const d = h.pos.distanceTo(P); if (d < 15 && S.shrines > i && S.checkpoint !== h.id) { S.checkpoint = h.id; writeSave(S); } if (d < 14.5 && S.shrines === i && h.count >= h.need && this.wake <= 0) this.awaken(i); });
    for (const r of this.st.relics) if (!r.found && r.pos.distanceTo(P) < 4.2) { r.found = true; S.relics.push(r.id); this.audio.relic(this.st.relics.indexOf(r)); this.motes.burst(r.pos, r.color, 60, 4, 3.4, 0.24); writeSave(S); }
    const H = this.st.heart; if (!S.ended && S.shrines === 3 && this.save.foe >= 4 && H.pos.distanceTo(P) < 17 && !this.ending.on && !this.foe.on) { this.ending.start(); }
  }
  awaken(i: number) { const h = this.st.shrines[i]; this.save.shrines = i + 1; h.target = 1; this.wake = 6.5; this.wakeI = i; this.save.checkpoint = h.id; writeSave(this.save); this.audio.awaken(i); this.p.shake = 0.35; this.idle = 0; this.wisp = null; this.pressure = this.hurt = 0; setTimeout(() => this.dress(), 1600); for (let k = 0; k < 70; k++) { const a = Math.random() * 6.28; this.motes.add(h.pos.clone().add(v3(Math.cos(a) * 7, 0.6 + Math.random() * 3, Math.sin(a) * 7)), h.color, { to: this.p.pos, pull: 0.5 + Math.random(), life: 6, s: 0.22 }); } }

  /** Dwaalt de duiker, dan wijst een sliert oplichtend plankton de weg. */
  private guide(dt: number) {
    this.idle += dt; const first = this.save.species.length === 0; if (this.wisp) {
      const W = this.wisp, P = this.p.pos; W.life -= dt; const to = W.path[W.i]; if (!to || W.life < 0) { this.wisp = null; this.wispT = 9; return; } const lead = W.p.distanceTo(P), sp = lead > 26 ? 1.2 : lead > 16 ? 4 : 8.5; W.p.add(to.clone().sub(W.p).clampLength(0, sp * dt)); if (W.p.distanceTo(to) < 1.5) W.i++; const w = W.p.clone().add(v3(Math.sin(this.t * 2.1) * 0.7, Math.sin(this.t * 2.9) * 0.5, Math.cos(this.t * 1.8) * 0.7));
      if (Math.random() < dt * 60) this.motes.add(w, new THREE.Color(Math.random() < 0.5 ? 0xffe2a8 : 0x9ff0ff), { life: 3.2, s: 0.15 + Math.random() * 0.12, spread: 0.35, k: 0.85 }); return;
    }
    if (this.danger > 0.25 || this.wake > 0 || this.watching) return; if (this.idle < (first ? 14 : 24) || (this.wispT -= dt) > 0) return; const g = this.goal(); if (!g) { this.wispT = 20; return; }
    const P = this.p.pos, path = this.pathTo(g); this.wisp = { p: P.clone().addScaledVector(path[0].clone().sub(P).normalize(), 4), path, i: 0, life: 34 };
  }
  /** Korte besturingshints, elk maar één keer. */
  private teach(dt: number, inp: Input) {
    if (this.save.time > 1.2) this.hint('swim', '<b>W</b> of muisknop ingedrukt: zwemmen', 6); if (inp.moveZ || inp.moveX) this.moved += dt; if (this.moved > 5) this.hint('rise', '<b>Spatie</b> stijgen, <b>C</b> dalen', 5); if (this.moved > 14) this.hint('dash', '<b>Shift</b> sprint', 5);
    if (this.p.pos.y < -168 && !this.p.lamp && this.lampHint >= 0) { this.lampHint += dt; if (this.lampHint > 3) this.hint('lamp', '<b>F</b> lamp', 8); }
  }

  // ---- beeld ----
  private px() { return this.r.domElement.height; }
  resize() { const q = QUALITY[this.q], pr = Math.min(window.devicePixelRatio || 1, q.pr); this.r.setPixelRatio(pr); this.r.setSize(innerWidth, innerHeight, false); this.post.resize(Math.floor(innerWidth * pr), Math.floor(innerHeight * pr), q.aa); this.shadows.resize(q.sh); this.env?.quality(q.p); if (this.p) { this.p.cam.aspect = innerWidth / innerHeight; this.p.cam.updateProjectionMatrix(); } }
  draw() {
    G.uGloom.value = this.mode === 'log' ? 0 : this.env.gloom;
    const p = this.p; if (this.mode === 'log') { G.uShK.value.set(0, 0, 0, 0); this.shadows.stale(); this.album.frame(0.016, this.t, innerWidth / innerHeight); const u = this.post.u, k = [u.uPress.value, u.uHurt.value, u.uFade.value, u.uExp.value]; u.uPress.value = u.uHurt.value = 0; u.uFade.value = 1; u.uExp.value = 1; this.post.render(this.album.scene, this.album.cam); [u.uPress.value, u.uHurt.value, u.uFade.value, u.uExp.value] = k; return; }
    if (this.env.group.parent !== this.scene) this.scene.add(this.env.group); const cam = p.cam; if (cam.aspect !== innerWidth / innerHeight) { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
    this.w.cull(cam.position, this.env.far); this.flora.cull(cam.position, this.env.far, [1, 1, 0.85, 0.7][QUALITY[this.q].p]); G.uPlayer.value.copy(p.pos);
    const jit = this.squid.danger > 0.5 ? 0.75 + 0.25 * Math.sin(this.t * 31) * Math.sin(this.t * 17) : 1; G.uLampC.value.set(0xffe2b0).multiplyScalar(p.lampK * 5 * jit); const l = p.look(); G.uLampD.value.copy(l); G.uLampP.value.copy(p.pos).addScaledVector(l, 0.8);
    const gl = this.st.glows, P = p.pos; if (this.near8.length !== gl.length) this.near8 = gl.slice(); this.near8.sort((a, b) => a.pos.distanceToSquared(P) - b.pos.distanceToSquared(P)); for (let i = 0; i < PL; i++) { const g = this.near8[i]; let k = g.k; if (i === PL - 1) k *= smooth(g.r * 2.2, g.r, g.pos.distanceTo(P)); G.uPL.value[i].set(g.pos.x, g.pos.y, g.pos.z, g.r); G.uPLc.value[i].copy(g.color).multiplyScalar(k); }
    if (this.colossus.light > 0.05 && this.colossus.group.visible) { const c = this.colossus.pos; G.uPL.value[PL - 1].set(c.x, c.y + 3, c.z, 46); G.uPLc.value[PL - 1].setRGB(0.6, 0.85, 1).multiplyScalar(1.1 * this.colossus.light); }
    this.post.u.uExp.value = this.env.exposure * (1 - 0.72 * this.env.dawn.value); this.post.u.uBloom.value = 0.9 - 0.45 * this.env.dawn.value; this.post.u.uTime.value = this.t;
    const Q = QUALITY[this.q], sh = this.shadows; sh.update(this.r, this.scene, p.pos, l, G.uLampP.value, p.lampK, Q.ev, (on) => this.flora.shadow(on, p.pos, 30)); this.beam.update(p.lampK * smooth(-60, -190, p.pos.y), Q.bm);
    const s = this.post.render(this.scene, cam); this.stats.calls = s.calls + sh.calls; this.stats.tris = s.tris + sh.tris;
  }
  private titleCam(dt: number) { this.titleT += dt; const c = this.p.cam, a = 2.5 + Math.sin(this.titleT * 0.05) * 0.35, P = this.p.pos; c.position.set(P.x + Math.sin(a) * 8.5, P.y - 1.3 + Math.sin(this.titleT * 0.11) * 0.4, P.z + Math.cos(a) * 8.5); const s = this.w.dist(c.position); if (s < 1) c.position.lerp(P, 0.4); c.lookAt(P.x, P.y + 0.7, P.z); c.updateMatrixWorld(); }

  /** Browserlus: maximaal 60 à 72 beelden per seconde, ook op een 120 Hz-scherm. */
  frame = (now: number) => {
    if (this.auto) requestAnimationFrame(this.frame); if (now - this.last < 1000 / 60 - 4) return; const raw = now - this.last; this.last = now; const dt = Math.min(raw / 1000, 0.05); this.input.update(dt, this.set.sens, this.set.invertY); this.menuKeys();
    if (this.mode === 'load') return; const t0 = performance.now(); this.tick(dt); this.input.endFrame(); this.draw(); this.stats.ms = lerp(this.stats.ms, performance.now() - t0, 0.05); this.stats.fps = lerp(this.stats.fps, 1000 / Math.max(raw, 1), 0.05); this.adapt(raw);
    if (this.overlay && now - this.lastTick > 200) { this.lastTick = now; this.info(); }
  };
  tick(dt: number) {
    if (this.mode === 'log') { this.t += dt; G.uTime.value = this.t; return; } if (this.mode === 'pause') { this.env.update(this.p.cam.position, 0, 1, this.px()); return; } this.step(dt, this.mode === 'title'); if (this.mode === 'title') this.titleCam(dt);
    this.env.update(this.p.cam.position, dt, 1, this.px()); if (this.mode === 'play' && !this.ending.on) this.ui.update(dt, toDepth(this.p.pos.y));
  }
  private menuKeys() {
    const i = this.input; if (i.hit('F3')) { this.overlay = !this.overlay; this.ui.el.dbg.style.display = this.overlay ? 'block' : 'none'; if (this.overlay) this.info(); } if (this.mode === 'load') { i.endFrame(); return; }
    if (this.mode === 'play') { if (i.hit('Escape')) this.pause(); else if (i.hit('Tab')) this.openLog(); if (this.debug) this.debugKeys(); }
    else { let used = true; if (this.mode === 'log') { const pick = (id: string) => this.album.show(id, this.save.species.includes(id)); if (i.hit('Tab') || i.hit('Escape') || i.hit('PadB')) this.closeLog(); else if (i.hit('ArrowLeft')) this.ui.step(-1, this.save, pick); else if (i.hit('ArrowRight')) this.ui.step(1, this.save, pick); else used = false; } else if (this.mode === 'pause' && (i.hit('Escape') || i.hit('PadA') || i.hit('PadB'))) this.resume(); else if (this.mode === 'title' && i.hit('PadA')) this.play(); else if (this.mode === 'end' && i.hit('PadA')) this.ui.on.cont(); else used = false; if (used) i.endFrame(); }
  }
  /** Houdt de framerate in de gaten en kiest zo nodig een lichtere stand. */
  private adapt(ms: number) {
    if (document.hidden || ms > 400 || this.mode === 'log') return; this.frames.push(ms); if (this.frames.length < 90) return; const s = this.frames.sort((a, b) => a - b), med = s[45], p80 = s[72]; this.frames = [];
    if (this.hold > 0) { this.hold--; return; }
    // Helemaal onderaan en nog steeds geen winst? Dan zit de rem ergens anders (zoals de energiebesparing van Safari)
    // en gaat het beeld terug naar waar het begon. Niet eerder oordelen: door vsync springt de framerate in stappen.
    const n = this.trail.length; if (n >= 2 && this.q === QUALITY.length - 1 && med > 18.6 && med > this.trail[0] * 0.92) { this.q -= n; this.trail = []; this.hold = 200; this.resize(); return; }
    if ((med > 18.6 || p80 > 24) && this.q < QUALITY.length - 1) { this.trail.push(med); this.q++; this.qCap = Math.max(this.qCap, this.q); this.good = 0; this.resize(); } else if (this.stats.ms < 7 && med < 17.4) { if (++this.good > 40 && this.q > 0 && this.q > this.qCap - 1) { this.q--; this.trail = []; this.good = -200; this.resize(); } }
  }
  private info() { const p = this.p.pos, g = this.debug ? this.goal() : null; this.ui.el.dbg.textContent = `${this.stats.fps.toFixed(0)} fps   ${this.stats.ms.toFixed(1)} ms cpu   stand ${this.q}\n${this.stats.calls} draw calls   ${(this.stats.tris / 1e6).toFixed(2)} M driehoeken\ndiepte ${Math.round(toDepth(p.y))} m` + (this.debug ? `\nxyz ${p.x.toFixed(0)} ${p.y.toFixed(0)} ${p.z.toFixed(0)}   druk ${this.pressure.toFixed(2)}   letsel ${this.hurt.toFixed(2)}\nhaai ${this.shark.state}   inktvis ${this.squid.state}   Slaper ${this.colossus.state}\ndoel ${g ? this.goalName : 'geen'}\n\n1 rif  2 schemering  3 middernacht  4 afgrond  5 hart  6 vlak voor het monster\nN soorten van deze zone   G onkwetsbaar ${this.god ? 'aan' : 'uit'}   T roep gevaar` : ''); }
  // ---- testmodus ----
  jump(n: number) { if (n === 5) { this.jump(4); this.save.foe = 0; this.foe.stop(); this.p.teleport(this.st.heart.pos.clone().add(v3(0, 15, 40)), Math.PI); this.p.lamp = true; return; } const S = this.save; const want = [0, 1, 2, 3, 3][n]; S.shrines = Math.max(want, 0); for (let z = 0; z < want; z++) this.learn(z); if (n === 4) this.learn(3); this.count(); this.apply(); this.dress(); const id = ['start', 'h1', 'h2', 'h3', 'r6'][n]; S.checkpoint = id; writeSave(S); this.spawn(id); if (n === 4) this.p.teleport(NODES.terrace.clone(), Math.PI); }
  learn(z: number) { for (const s of SPECIES) if (s.zone === z && !this.save.species.includes(s.id)) { this.save.species.push(s.id); this.motes.companion(s.id, s.color, this.p.pos); } this.count(); }
  private debugKeys() { const i = this.input; for (let k = 0; k < 6; k++) if (i.hit('Digit' + (k + 1))) this.jump(k); if (i.hit('KeyN')) this.learn(zoneAt(this.p.pos.y)); if (i.hit('KeyG')) this.god = !this.god; if (i.hit('KeyT')) { this.shark.timer = this.squid.timer = this.colossus.timer = 0; this.p.lamp = true; } }
  /** Voor geautomatiseerde tests: zonder beeld vooruitspoelen. */
  sim(n: number, dt = 1 / 30) { for (let i = 0; i < n; i++) { this.input.update(dt, this.set.sens, this.set.invertY); this.tick(dt); this.input.endFrame(); } }
}
