"use client";

import { getStoredMuted, setStoredMuted } from "./storage";

type MuteListener = (muted: boolean) => void;

/**
 * ArcadeAudio — Zero-dependency procedural Web Audio API sound engine.
 * Synthesizes tire drift screeches, synth bass pulses, combo chimes, boosts,
 * explosions, slices, and UI clicks with automatic mute & gesture unlocking.
 */
class ArcadeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted: boolean = false;
  private listeners = new Set<MuteListener>();

  // Continuous drift tire-screech nodes
  private driftNoise: AudioBufferSourceNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;

  // Synth bass loop timer
  private bassTimer: number | null = null;
  private bassStep = 0;

  constructor() {
    if (typeof window !== "undefined") {
      this.muted = getStoredMuted();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public subscribe(listener: MuteListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    setStoredMuted(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.03);
    }
    if (muted && this.driftGain && this.ctx) {
      this.driftGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    }
    this.listeners.forEach((fn) => fn(muted));
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): AudioContext | null {
    if (typeof window === "undefined") return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.65;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec = 1.5): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  // ---- Drift tire screech (filtered continuous noise) ----
  public setDriftSound(intensity: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const clamped = Math.max(0, Math.min(1, intensity));

    if (clamped <= 0.01 || this.muted) {
      if (this.driftGain) {
        this.driftGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      }
      return;
    }

    if (!this.driftNoise || !this.driftFilter || !this.driftGain) {
      try {
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer(ctx, 1.8);
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = 1150;
        filter.Q.value = 4.2;

        const gain = ctx.createGain();
        gain.gain.value = 0;

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        src.start();

        this.driftNoise = src;
        this.driftFilter = filter;
        this.driftGain = gain;
      } catch {
        return;
      }
    }

    this.driftFilter.frequency.setTargetAtTime(920 + clamped * 680, ctx.currentTime, 0.04);
    this.driftGain.gain.setTargetAtTime(clamped * 0.095, ctx.currentTime, 0.04);
  }

  public stopDriftLoop(): void {
    if (this.driftGain && this.ctx) {
      this.driftGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    }
    try {
      this.driftNoise?.stop();
    } catch {
      // already stopped
    }
    this.driftNoise = null;
    this.driftFilter = null;
    this.driftGain = null;
  }

  // ---- Driving synthwave bass pulse ----
  public startSynthBass(bpm = 122): void {
    this.stopSynthBass();
    if (typeof window === "undefined") return;
    const notes = [55, 55, 65.41, 55, 49, 49, 73.42, 65.41]; // A1, C2, G1, D2 synthwave progression
    const stepMs = (60 / bpm / 2) * 1000;
    this.bassStep = 0;
    this.bassTimer = window.setInterval(() => {
      if (this.muted) return;
      const ctx = this.ctx;
      if (!ctx || !this.masterGain || ctx.state !== "running") return;
      const freq = notes[this.bassStep % notes.length];
      this.bassStep++;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, now);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(380, now);
      filter.frequency.exponentialRampToValueAtTime(110, now + 0.19);

      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.22);
    }, stepMs);
  }

  public stopSynthBass(): void {
    if (this.bassTimer !== null) {
      window.clearInterval(this.bassTimer);
      this.bassTimer = null;
    }
  }

  // ---- Orb / Coin pickup chime (pitch rises with combo) ----
  public playOrb(combo = 1): void {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const semitoneShift = Math.min(12, Math.max(0, combo - 1));
    const baseFreq = 587.33 * Math.pow(2, semitoneShift / 12); // D5 upwards

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, now + 0.1);

    osc2.type = "sine";
    osc2.frequency.setValueAtTime(baseFreq * 2, now);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.26);
    osc2.stop(now + 0.26);
  }

  // ---- Boost pad surge ----
  public playBoost(): void {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [220, 329.63, 440].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.85, now + 0.38);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.44);
    });
  }

  // ---- Crash / Game over impact thud ----
  public playCrash(): void {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Low impact punch
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.36);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.42);

    // Filtered noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.38);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.35);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.38);
  }

  // ---- UI Click ----
  public playClick(): void {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.055);
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // ---- Jump / Dash ----
  public playJump(): void {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.12);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  // ---- Line Clear / Multi-Combo Chord ----
  public playLineClear(lines = 1): void {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const freqs = lines >= 2 ? [440, 554.37, 659.25, 880] : [392, 523.25, 659.25];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  // ---- Plasma Blade Slice ----
  public playSlice(combo = 1): void {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.14);
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(1600 + Math.min(combo, 8) * 180, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.14);

    this.playOrb(combo);
  }

  // ---- Victory Fanfare ----
  public playWin(): void {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const melody = [523.25, 659.25, 783.99, 1046.5];
    melody.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      const t = now + idx * 0.095;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }
}

export const arcadeAudio = new ArcadeAudioEngine();
