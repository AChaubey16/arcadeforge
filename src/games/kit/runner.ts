import { Input } from "./input";
import { sound } from "./sound";
import type { Game, GameModule, Host, Phase } from "./types";

export interface Result {
  won: boolean;
  title: string;
  score: number;
  coins: number;
  stars: number;
  /** Two-player matches only: who won, or -1 for a draw. */
  duel?: 0 | 1 | -1;
}

export interface Hooks {
  onScore(n: number): void;
  onStat(s: string): void;
  onCoins(n: number): void;
  onToast(s: string, big: boolean): void;
  onEnd(r: Result): void;
}

declare global {
  interface Window {
    __bopzi?: Runner;
  }
}

/** Owns the frame loop and bridges a game to the React chrome around it. */
export class Runner implements Host {
  w = 1;
  h = 1;
  input: Input;
  sound = sound;
  phase: Phase = "ready";
  auto = true;
  clean = false;
  duo = false;
  skin = "";
  level = 1;
  best = 0;
  /** Crashes hand back control sooner, for games that restart on the spot. */
  quick = false;
  paused = false;
  game: Game;
  private runScore = 0;
  private runCoins = 0;
  private raf = 0;
  private last = 0;
  private ro: ResizeObserver;
  private scale = 1;
  private slow = 0;
  private frames = 0;
  private endIn = 0;
  private pending: Result | null = null;
  private capture = window.location.hash === "#capture";

  constructor(
    public el: HTMLElement,
    private mod: GameModule,
    private hooks: Hooks,
    init: { skin: string; level: number; best: number; quick?: boolean }
  ) {
    Object.assign(this, init);
    this.input = new Input(el);
    this.measure();
    this.game = mod.create(this);
    this.fit();
    this.game.reset();
    this.ro = new ResizeObserver(() => {
      this.measure();
      this.fit();
    });
    this.ro.observe(el);
    document.addEventListener("visibilitychange", this.vis);
    if (this.capture) {
      window.__bopzi = this;
      this.game.draw(0);
    } else this.raf = requestAnimationFrame(this.frame);
  }

  private measure() {
    this.w = Math.max(1, this.el.clientWidth);
    this.h = Math.max(1, this.el.clientHeight);
  }
  private fit() {
    const cap = this.w < 700 ? 1.75 : 2;
    this.game.resize(this.w, this.h, Math.min(window.devicePixelRatio || 1, cap) * this.scale);
  }
  private vis = () => {
    if (document.hidden) sound.quiet();
    else if (this.phase === "play" && !this.paused) sound.play(this.mod.music);
  };

  private frame = (t: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const raw = (t - this.last) / 1000;
    this.last = t;
    if (raw > 0.5) return;
    this.tick(Math.min(raw, 1 / 30));
    // Drop render resolution on machines that cannot keep up.
    this.frames++;
    if (raw > 1 / 42) this.slow++;
    if (this.frames >= 90) {
      if (this.slow > 55 && this.scale > 0.5) {
        this.scale *= 0.8;
        this.fit();
      }
      this.frames = this.slow = 0;
    }
  };

  tick(dt: number) {
    if (!this.paused) {
      this.game.update(dt);
      if (this.pending && (this.endIn -= dt) <= 0) {
        const r = this.pending;
        this.pending = null;
        this.hooks.onEnd(r);
      } else if (!this.pending && this.phase !== "ready" && this.phase !== "play") {
        /* result card is showing; keep animating the aftermath */
      }
    }
    this.game.draw(this.paused ? 0 : dt);
    this.input.endFrame();
  }
  /** Advance deterministically; used by the capture and test scripts. */
  steps(n: number, dt = 1 / 60) {
    for (let i = 0; i < n; i++) {
      this.game.update(dt);
      this.input.endFrame();
      if (n - i <= 45) this.game.draw(dt);
    }
  }

  start() {
    this.runScore = this.runCoins = 0;
    this.pending = null;
    this.phase = "play";
    this.auto = this.capture;
    this.paused = false;
    this.input.clear();
    this.input.enabled = true;
    this.hooks.onScore(0);
    this.hooks.onCoins(0);
    this.hooks.onStat("");
    this.game.reset();
    sound.unlock();
    sound.play(this.mod.music);
  }
  toMenu() {
    this.duo = false;
    this.phase = "ready";
    this.auto = true;
    this.paused = false;
    this.pending = null;
    this.input.enabled = false;
    sound.quiet();
    this.game.reset();
  }
  revive() {
    this.phase = "play";
    this.paused = false;
    this.input.clear();
    this.input.enabled = true;
    this.game.revive?.();
    sound.play(this.mod.music);
  }
  pause(p: boolean) {
    this.paused = p;
    this.input.clear();
    if (p) sound.quiet();
    else if (this.phase === "play") sound.play(this.mod.music);
  }

  get coins() {
    return this.runCoins;
  }
  get canRevive() {
    return !this.duo && !!this.game.revive;
  }
  score(n: number) {
    n = Math.floor(n);
    if (n === this.runScore || this.phase !== "play") return;
    this.runScore = n;
    this.hooks.onScore(n);
  }
  coin(n = 1) {
    if (this.phase !== "play" || this.duo) return;
    this.runCoins += n;
    this.hooks.onCoins(this.runCoins);
  }
  stat(s: string) {
    if (this.phase === "play") this.hooks.onStat(s);
  }
  toast(s: string, big = false) {
    if (this.phase === "play") this.hooks.onToast(s, big);
  }
  private end(won: boolean, title: string, stars: number, wait: number, duel?: 0 | 1 | -1) {
    if (this.phase === "ready") {
      // Attract mode: quietly start the demo again.
      this.phase = "over";
      window.setTimeout(() => {
        if (this.phase !== "over" || this.input.enabled) return;
        this.phase = "ready";
        this.game.reset();
      }, 1200);
      return;
    }
    if (this.phase !== "play") return;
    this.phase = won ? "won" : "over";
    this.input.enabled = false;
    this.input.clear();
    sound.quiet();
    if (won) sound.winner();
    else sound.lose();
    this.pending = { won, title, score: this.runScore, coins: this.runCoins, stars, duel };
    this.endIn = wait;
  }
  over(title = "Game over") {
    this.end(false, title, 0, this.quick ? 0.55 : 0.9);
  }
  win(stars: number, title = "Level clear!") {
    this.end(true, title, stars, 0.8);
  }
  duel(winner: 0 | 1 | -1, line: string) {
    this.end(true, line, 0, 1.1, winner);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    document.removeEventListener("visibilitychange", this.vis);
    this.ro.disconnect();
    this.input.destroy();
    sound.quiet();
    this.game.destroy();
    if (window.__bopzi === this) delete window.__bopzi;
  }
}
