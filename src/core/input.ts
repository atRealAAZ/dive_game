import { clamp } from './math';

/**
 * Toetsenbord, muis/trackpad en gamepad, teruggebracht tot één toestand.
 * Alleen-trackpad: ingedrukt houden = vooruit zwemmen, dubbelklik (en vasthouden) = sprint,
 * twee vingers scrollen = stijgen/dalen, klik met twee vingers = lamp.
 */
export class Input {
  moveX = 0; moveZ = 0; moveY = 0;
  lookX = 0; lookY = 0;
  private keys = new Set<string>();
  private dx = 0; private dy = 0;
  private press = false; private lastDown = -1e9; private burst = false;
  private scroll = 0;
  private events = new Set<string>();
  private padPrev: boolean[] = [];
  locked = false;
  active = false;
  onPause: () => void = () => {};

  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || e.code === 'F3' || (this.active && e.code === 'Space')) e.preventDefault();
      if (e.metaKey || e.ctrlKey) return;
      if (!e.repeat) this.events.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.key === 'Meta') this.keys.clear(); // macOS slikt keyup in zolang cmd ingedrukt is
    });
    addEventListener('blur', () => { this.keys.clear(); this.press = false; this.burst = false; });
    el.addEventListener('mousedown', (e) => {
      if (!this.active) return;
      if (!this.locked) this.lock();
      if (e.button === 0) {
        const now = performance.now();
        this.press = true;
        this.burst = now - this.lastDown < 320;
        this.lastDown = now;
      } else if (e.button === 2) this.events.add('KeyF');
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) { this.press = false; this.burst = false; } });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (!this.active || (!this.locked && !this.press)) return;
      // Sommige browsers geven bij het vergrendelen één enorme sprong door.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.dx += e.movementX; this.dy += e.movementY;
    });
    el.addEventListener('wheel', (e) => {
      if (!this.active) return;
      e.preventDefault();
      this.scroll = clamp(this.scroll + e.deltaY * 0.012, -1.4, 1.4);
    }, { passive: false });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === el;
      if (was && !this.locked && this.active) this.onPause();
    });
  }
  lock() {
    try {
      const p = this.el.requestPointerLock?.() as unknown as Promise<void> | undefined;
      p?.catch?.(() => { /* te snel na Esc: een klik in beeld vergrendelt alsnog */ });
    } catch { /* slepen werkt als terugval */ }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  hit(code: string) { return this.events.has(code); }
  /** Voor tests: doe alsof een toets is ingedrukt of losgelaten. */
  fake(code: string, down: boolean) { if (down) { this.keys.add(code); this.events.add(code); } else this.keys.delete(code); }
  sprint = false; private padHeld = false;

  update(dt: number, sens: number, invertY: boolean) {
    const k = this.keys;
    const ax = (n: string[], p: string[]) => (p.some((c) => k.has(c)) ? 1 : 0) - (n.some((c) => k.has(c)) ? 1 : 0);
    this.moveX = ax(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    this.moveZ = ax(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']);
    this.moveY = ax(['KeyC'], ['Space']);
    if (this.press && this.moveZ === 0) this.moveZ = 1;
    if (Math.abs(this.scroll) > 0.05 && this.moveY === 0) this.moveY = clamp(-this.scroll, -1, 1);
    this.scroll *= Math.exp(-dt * 3.2);
    this.sprint = k.has('ShiftLeft') || k.has('ShiftRight') || this.burst;
    const s = 0.0023 * sens;
    this.lookX = this.dx * s; this.lookY = this.dy * s * (invertY ? -1 : 1);
    this.dx = this.dy = 0;
    this.pad(dt, sens, invertY);
  }

  private pad(dt: number, sens: number, invertY: boolean) {
    const g = navigator.getGamepads?.().find((p) => p && p.connected);
    if (!g) return;
    const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
    const lx = dz(g.axes[0] ?? 0), ly = dz(g.axes[1] ?? 0), rx = dz(g.axes[2] ?? 0), ry = dz(g.axes[3] ?? 0);
    if (lx || ly) { this.moveX = lx; this.moveZ = -ly; }
    this.lookX += rx * Math.abs(rx) * 2.9 * dt * sens;
    this.lookY += ry * Math.abs(ry) * 2.1 * dt * sens * (invertY ? -1 : 1);
    const b = (i: number) => !!g.buttons[i]?.pressed;
    const up = (g.buttons[7]?.value ?? 0) - (g.buttons[6]?.value ?? 0);
    if (Math.abs(up) > 0.1) this.moveY = up;
    // de A waarmee je een menu sluit, mag niet meteen een sprint worden
    if (!this.active) this.padHeld = true; else if (!b(0)) this.padHeld = false;
    if ((b(0) && !this.padHeld) || b(5)) this.sprint = true;
    const map: Record<number, string> = { 2: 'KeyF', 3: 'KeyF', 8: 'Tab', 9: 'Escape', 1: 'PadB', 0: 'PadA', 14: 'ArrowLeft', 15: 'ArrowRight' };
    for (const i in map) if (b(+i) && !this.padPrev[+i]) this.events.add(map[i]);
    this.padPrev = g.buttons.map((x) => x.pressed);
  }
  endFrame() { this.events.clear(); }
}
