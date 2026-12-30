export type Swipe = "left" | "right" | "up" | "down";

const GAME_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);

export class Input {
  private keys = new Set<string>();
  private hits = new Set<string>();
  x = 0;
  y = 0;
  down = false;
  pressed = false;
  released = false;
  swipe: Swipe | null = null;
  /** Where the current press started. */
  sx = 0;
  sy = 0;
  touch = false;
  enabled = false;
  /** Every finger on the stage, for games with on-screen buttons. */
  fingers = new Map<number, { x: number; y: number }>();
  private ax = 0;
  private ay = 0;
  private id = -1;

  constructor(private el: HTMLElement) {
    window.addEventListener("keydown", this.kd);
    window.addEventListener("keyup", this.ku);
    window.addEventListener("blur", this.clear);
    el.addEventListener("pointerdown", this.pd);
    window.addEventListener("pointermove", this.pm);
    window.addEventListener("pointerup", this.pu);
    window.addEventListener("pointercancel", this.pu);
  }

  held(...codes: string[]) {
    return codes.some((c) => this.keys.has(c));
  }
  hit(...codes: string[]) {
    return codes.some((c) => this.hits.has(c));
  }
  /** -1..1 from arrow keys or A/D. */
  get axis() {
    return (this.held("ArrowRight", "KeyD") ? 1 : 0) - (this.held("ArrowLeft", "KeyA") ? 1 : 0);
  }
  /** Screen-half steering for touch: -1, 0 or 1. */
  get side() {
    if (!this.down) return 0;
    return this.x < this.el.clientWidth / 2 ? -1 : 1;
  }
  endFrame() {
    this.hits.clear();
    this.pressed = this.released = false;
    this.swipe = null;
  }
  clear = () => {
    this.keys.clear();
    this.hits.clear();
    this.down = this.pressed = this.released = false;
    this.swipe = null;
    this.fingers.clear();
  };

  private kd = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if (!this.enabled) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat) this.hits.add(e.code);
    this.keys.add(e.code);
  };
  private ku = (e: KeyboardEvent) => this.keys.delete(e.code);

  private at(e: PointerEvent) {
    const r = this.el.getBoundingClientRect();
    this.x = e.clientX - r.left;
    this.y = e.clientY - r.top;
  }
  private pd = (e: PointerEvent) => {
    if (!this.enabled) return;
    const r = this.el.getBoundingClientRect();
    this.fingers.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
    if (this.down) return;
    this.id = e.pointerId;
    this.touch = e.pointerType !== "mouse";
    this.at(e);
    this.sx = this.ax = this.x;
    this.sy = this.ay = this.y;
    this.down = this.pressed = true;
  };
  private pm = (e: PointerEvent) => {
    const f = this.fingers.get(e.pointerId);
    if (f) {
      const r = this.el.getBoundingClientRect();
      f.x = e.clientX - r.left;
      f.y = e.clientY - r.top;
    }
    if (this.down && e.pointerId !== this.id) return;
    this.at(e);
    if (!this.down) return;
    const dx = this.x - this.ax;
    const dy = this.y - this.ay;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 26) {
      this.swipe = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
      this.ax = this.x;
      this.ay = this.y;
    }
  };
  private pu = (e: PointerEvent) => {
    this.fingers.delete(e.pointerId);
    if (!this.down || e.pointerId !== this.id) return;
    this.down = false;
    this.released = true;
  };

  destroy() {
    window.removeEventListener("keydown", this.kd);
    window.removeEventListener("keyup", this.ku);
    window.removeEventListener("blur", this.clear);
    this.el.removeEventListener("pointerdown", this.pd);
    window.removeEventListener("pointermove", this.pm);
    window.removeEventListener("pointerup", this.pu);
    window.removeEventListener("pointercancel", this.pu);
  }
}
