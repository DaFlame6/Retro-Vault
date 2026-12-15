/**
 * Retro Web Audio API Synthesizer — Zero external audio files.
 * Generates crisp 8-bit / 16-bit square, triangle, sawtooth, and filtered noise FX.
 */

type OscillatorWave = OscillatorType;

class RetroSoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      const saved = localStorage.getItem('retro_vault_prefs_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.muted === 'boolean') {
          this.muted = parsed.muted;
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorWave = 'square',
    volume: number = 0.08,
    endFreq?: number,
    delay: number = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  private playNoise(duration: number, volume: number = 0.08, filterFreq: number = 1400, delay: number = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const sampleRate = ctx.sampleRate;
    const frameCount = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start(now);
    noise.stop(now + duration + 0.01);
  }

  public click(): void {
    this.playTone(620, 0.045, 'square', 0.055, 840);
  }

  public move(): void {
    this.playTone(260, 0.035, 'triangle', 0.05, 310);
  }

  public eat(): void {
    this.playTone(520, 0.06, 'square', 0.075, 780, 0);
    this.playTone(780, 0.08, 'square', 0.075, 1040, 0.055);
  }

  public bonus(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.08, 'square', 0.07, undefined, idx * 0.055);
    });
  }

  public cardFlip(): void {
    this.playNoise(0.045, 0.06, 2600);
    this.playTone(420, 0.035, 'triangle', 0.04, 580);
  }

  public cardPlace(): void {
    this.playTone(300, 0.05, 'triangle', 0.065, 220);
  }

  public flag(): void {
    this.playTone(440, 0.04, 'square', 0.055, 660);
  }

  public reveal(): void {
    this.playTone(340, 0.04, 'triangle', 0.045, 510);
  }

  public bounce(high: boolean = false): void {
    this.playTone(high ? 680 : 440, 0.055, 'square', 0.07, high ? 560 : 360);
  }

  public brickBreak(rowIndex: number = 0): void {
    const base = 360 + (rowIndex % 6) * 75;
    this.playTone(base, 0.07, 'square', 0.075, base * 1.4);
    this.playNoise(0.04, 0.04, 1800);
  }

  public laser(): void {
    this.playTone(980, 0.07, 'sawtooth', 0.055, 220);
  }

  public explosion(): void {
    this.playNoise(0.28, 0.12, 720);
    this.playTone(130, 0.24, 'sawtooth', 0.09, 36);
  }

  public hit(): void {
    this.playNoise(0.12, 0.09, 900);
    this.playTone(190, 0.11, 'square', 0.08, 70);
  }

  public nitro(): void {
    this.playTone(220, 0.16, 'sawtooth', 0.06, 620);
  }

  public checkpoint(): void {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.09, 'square', 0.075, undefined, idx * 0.065);
    });
  }

  public victory(): void {
    const melody = [
      { f: 523.25, d: 0.1, t: 0 },
      { f: 659.25, d: 0.1, t: 0.1 },
      { f: 783.99, d: 0.1, t: 0.2 },
      { f: 1046.5, d: 0.22, t: 0.3 },
      { f: 783.99, d: 0.1, t: 0.54 },
      { f: 1046.5, d: 0.32, t: 0.65 },
    ];
    melody.forEach((m) => this.playTone(m.f, m.d, 'square', 0.08, undefined, m.t));
  }

  public gameOver(): void {
    const melody = [
      { f: 392.0, d: 0.14, t: 0 },
      { f: 349.23, d: 0.14, t: 0.15 },
      { f: 311.13, d: 0.14, t: 0.3 },
      { f: 261.63, d: 0.36, t: 0.45 },
    ];
    melody.forEach((m) => this.playTone(m.f, m.d, 'sawtooth', 0.075, m.f * 0.92, m.t));
  }
}

export const sound = new RetroSoundEngine();
