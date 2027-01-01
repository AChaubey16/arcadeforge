import type { Input } from "./input";
import type { Sound, Track } from "./sound";

export type Phase = "ready" | "play" | "over" | "won";

/** What a game sees of the page around it. */
export interface Host {
  el: HTMLElement;
  w: number;
  h: number;
  input: Input;
  sound: Sound;
  phase: Phase;
  /** True while a bot should drive: behind the start card, and when recording previews. */
  auto: boolean;
  /** Recording a small preview: leave out maps, bars and boards. */
  clean: boolean;
  /** Two people are playing on this device. */
  duo: boolean;
  skin: string;
  level: number;
  best: number;
  score(n: number): void;
  coin(n?: number): void;
  stat(text: string): void;
  toast(text: string, big?: boolean): void;
  over(title?: string): void;
  win(stars: number, title?: string): void;
  /** End a two-player match. -1 is a draw. */
  duel(winner: 0 | 1 | -1, line: string): void;
}

export interface Game {
  /** Rebuild the run for host.level and host.skin. */
  reset(): void;
  update(dt: number): void;
  draw(dt: number): void;
  resize(w: number, h: number, dpr: number): void;
  /** Continue after a crash with a moment of safety. */
  revive?(): void;
  /** Frame a hero shot for cover art. */
  poster?(): void;
  destroy(): void;
}

export interface GameModule {
  create(host: Host): Game;
  music: Track;
}

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Frame-rate independent smoothing factor. */
export const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
export function seeded(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
