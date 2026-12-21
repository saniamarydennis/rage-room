import type { MeleeWeaponKind, PropMaterial } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private masterVolume = 0.8;
  private readonly lastPlayed = new Map<string, number>();

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // AudioContext unavailable in restricted browser contexts
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private ready(key: string, cooldownMs: number): AudioContext | null {
    if (this.muted || this.masterVolume <= 0.005 || !this.ctx || this.ctx.state !== 'running') return null;
    const now = performance.now();
    const prev = this.lastPlayed.get(key) ?? 0;
    if (now - prev < cooldownMs) return null;
    this.lastPlayed.set(key, now);
    return this.ctx;
  }

  private playNoise(
    ctx: AudioContext,
    duration: number,
    volume: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd?: number,
    q = 1.0,
  ): void {
    if (!this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    const gain = ctx.createGain();
    const scaledVol = Math.max(0.001, volume * this.masterVolume);
    gain.gain.setValueAtTime(scaledVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, Math.random() * 0.4, duration + 0.02);
  }

  private playTone(
    ctx: AudioContext,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number,
    delay = 0,
  ): void {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), start + duration);

    const gain = ctx.createGain();
    const scaledVol = Math.max(0.001, volume * this.masterVolume);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(scaledVol, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  public playPickup(): void {
    const ctx = this.ready('pickup', 70);
    if (!ctx) return;
    this.playTone(ctx, 'triangle', 190, 290, 0.065, 0.09);
  }

  public playThrow(power: number): void {
    const ctx = this.ready('throw', 80);
    if (!ctx) return;
    const p = Math.min(1, Math.max(0.1, power));
    this.playNoise(ctx, 0.14 + p * 0.08, 0.12 + p * 0.1, 'bandpass', 420, 1400 + p * 900, 1.4);
  }

  public playSwing(kind: MeleeWeaponKind): void {
    const ctx = this.ready('swing', 100);
    if (!ctx) return;
    if (kind === 'bat') {
      this.playNoise(ctx, 0.16, 0.2, 'bandpass', 650, 260, 1.2);
    } else if (kind === 'hammer') {
      this.playNoise(ctx, 0.24, 0.25, 'bandpass', 380, 140, 1.0);
    } else if (kind === 'crowbar') {
      this.playNoise(ctx, 0.14, 0.19, 'bandpass', 880, 340, 1.5);
    } else if (kind === 'pipe') {
      this.playNoise(ctx, 0.21, 0.24, 'bandpass', 460, 175, 1.1);
      this.playTone(ctx, 'triangle', 220, 140, 0.14, 0.06);
    } else {
      // Golden katana — crisp high-speed slice
      this.playNoise(ctx, 0.12, 0.18, 'highpass', 1800, 950, 1.3);
      this.playTone(ctx, 'sine', 1200, 680, 0.09, 0.05);
    }
  }

  public playSprayHiss(): void {
    const ctx = this.ready('spray', 65);
    if (!ctx) return;
    this.playNoise(ctx, 0.075, 0.06, 'highpass', 3200, 2600, 0.9);
  }

  public playSprayBurst(): void {
    const ctx = this.ready('sprayburst', 60);
    if (!ctx) return;
    this.playTone(ctx, 'sine', 165, 42, 0.28, 0.34);
    this.playNoise(ctx, 0.48, 0.32, 'bandpass', 1800, 420, 0.8);
    this.playNoise(ctx, 0.22, 0.22, 'highpass', 2400, 1100, 0.9);
  }

  public playKnifeStick(): void {
    const ctx = this.ready('knifestick', 55);
    if (!ctx) return;
    this.playTone(ctx, 'triangle', 260, 95, 0.075, 0.22);
    this.playNoise(ctx, 0.05, 0.16, 'bandpass', 1300, 500, 1.8);
  }

  public playLanding(speed: number): void {
    const ctx = this.ready('land', 180);
    if (!ctx) return;
    const intensity = Math.min(1, Math.max(0.15, (speed - 3.5) / 10));
    this.playTone(ctx, 'sine', 110, 42, 0.12, 0.16 * intensity);
    this.playNoise(ctx, 0.08, 0.08 * intensity, 'lowpass', 360, 120, 1.0);
  }

  public playMetalDent(): void {
    const ctx = this.ready('dent', 75);
    if (!ctx) return;
    this.playTone(ctx, 'triangle', 480, 310, 0.16, 0.18);
    this.playTone(ctx, 'square', 890, 540, 0.11, 0.07);
    this.playNoise(ctx, 0.09, 0.14, 'bandpass', 1400, 700, 2.2);
  }

  public playBreak(material: PropMaterial): void {
    const ctx = this.ready(`break:${material}`, 45);
    if (!ctx) return;

    switch (material) {
      case 'glass':
        this.playNoise(ctx, 0.26, 0.28, 'highpass', 2800, 4200, 0.8);
        this.playTone(ctx, 'sine', 2400 + Math.random() * 600, 1800, 0.08, 0.06, 0.01);
        this.playTone(ctx, 'sine', 3300 + Math.random() * 700, 2600, 0.07, 0.05, 0.035);
        break;
      case 'ceramic':
        this.playNoise(ctx, 0.18, 0.25, 'bandpass', 2200, 950, 1.3);
        this.playTone(ctx, 'triangle', 1450 + Math.random() * 250, 620, 0.09, 0.1);
        this.playTone(ctx, 'sine', 2100 + Math.random() * 350, 1150, 0.06, 0.06, 0.02);
        break;
      case 'electronics':
        this.playNoise(ctx, 0.28, 0.3, 'highpass', 2200, 3600, 0.9);
        this.playTone(ctx, 'sawtooth', 140, 52, 0.2, 0.16);
        this.playTone(ctx, 'square', 1100, 280, 0.09, 0.08, 0.02);
        break;
      case 'wood':
        this.playTone(ctx, 'triangle', 180, 62, 0.16, 0.28);
        this.playNoise(ctx, 0.22, 0.26, 'bandpass', 950, 320, 1.1);
        break;
      case 'concrete':
        this.playTone(ctx, 'sine', 120, 38, 0.26, 0.32);
        this.playNoise(ctx, 0.32, 0.28, 'lowpass', 900, 220, 0.9);
        break;
      default:
        this.playNoise(ctx, 0.18, 0.22, 'bandpass', 1200, 420, 1.2);
        break;
    }
  }

  public playImpact(material: PropMaterial, speed: number): void {
    const ctx = this.ready(`imp:${material}`, 75);
    if (!ctx) return;
    const vol = Math.min(1, Math.max(0.12, (speed - 1.8) / 8));

    switch (material) {
      case 'glass':
      case 'ceramic':
        this.playTone(ctx, 'sine', 1200 + Math.random() * 250, 750, 0.05, 0.08 * vol);
        break;
      case 'metal':
      case 'electronics':
        this.playTone(ctx, 'triangle', 520, 300, 0.08, 0.1 * vol);
        this.playNoise(ctx, 0.06, 0.08 * vol, 'bandpass', 1600, 800, 2.0);
        break;
      case 'concrete':
        this.playTone(ctx, 'sine', 105, 48, 0.12, 0.18 * vol);
        this.playNoise(ctx, 0.1, 0.12 * vol, 'lowpass', 620, 200, 1.0);
        break;
      default:
        this.playTone(ctx, 'triangle', 170, 78, 0.09, 0.14 * vol);
        this.playNoise(ctx, 0.07, 0.08 * vol, 'bandpass', 720, 280, 1.2);
        break;
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.noiseBuffer = null;
    }
  }
}
