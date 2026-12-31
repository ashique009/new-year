/**
 * Original Web Audio API Soundtrack & Celebration SFX Engine.
 * Optimized for low-end mobile: fast xorshift noise buffer, voice limiting,
 * and automatic suspend/resume on backgrounding.
 */

const MAX_SFX_VOICES = 10;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private isMuted = false;
  private isMusicPlaying = false;
  private musicTimer: number | null = null;
  private chordStep = 0;
  private activeSfxVoices = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      // Pre-allocate suspended AudioContext during idle time (zero audio output, respects autoplay)
      const prewarm = () => {
        if (!this.ctx) {
          this.initGraph();
        }
      };
      if ('requestIdleCallback' in window) {
        (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(prewarm, { timeout: 1800 });
      } else {
        setTimeout(prewarm, 1200);
      }
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          if (this.musicTimer !== null) {
            window.clearTimeout(this.musicTimer);
            this.musicTimer = null;
          }
          if (this.ctx.state === 'running') {
            void this.ctx.suspend();
          }
        } else {
          if (this.ctx.state === 'suspended' && this.isMusicPlaying) {
            void this.ctx.resume().then(() => {
              if (this.isMusicPlaying && this.musicTimer === null) {
                this.scheduleNextBar();
              }
            });
          }
        }
      });
    }
  }

  private initGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx({ latencyHint: 'playback' });

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.0001;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.75;
      this.sfxGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      return this.ctx;
    } catch {
      return null;
    }
  }

  private ensureContext(): AudioContext | null {
    const ctx = this.initGraph();
    if (!ctx) return null;

    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.55);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Fast xorshift32 PRNG avoids ~72k Math.random() calls on first interaction
    let seed = 0x12345678;
    const inv = 1 / 2147483648;
    for (let i = 0; i < length; i++) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      data[i] = seed * inv;
    }
    return buffer;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public getMusicState(): { playing: boolean; muted: boolean } {
    return { playing: this.isMusicPlaying, muted: this.isMuted };
  }

  public startMusic(): boolean {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return false;

    if (this.isMusicPlaying) {
      if (this.isMuted) this.setMuted(false);
      return true;
    }

    this.isMuted = false;
    this.isMusicPlaying = true;

    const now = ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.85, now, 0.15);
    }
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(0.32, now, 0.8);

    this.scheduleNextBar();
    return true;
  }

  public stopMusic(): void {
    this.isMusicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.0001, now, 0.35);
    }
  }

  public toggleMusic(): boolean {
    if (!this.isMusicPlaying) {
      return this.startMusic();
    }
    this.stopMusic();
    return false;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.85, now, 0.15);
    }
  }

  private scheduleNextBar(): void {
    if (!this.isMusicPlaying || !this.ctx || !this.musicGain || document.hidden) return;

    const chords = [
      [174.61, 261.63, 329.63, 392.0, 523.25], // Fmaj9
      [164.81, 261.63, 329.63, 392.0, 493.88], // Cmaj7/E
      [196.0, 293.66, 329.63, 440.0, 587.33],  // G6
      [220.0, 261.63, 329.63, 392.0, 493.88],  // Am9
    ];

    const barDuration = 3.6;
    const chord = chords[this.chordStep % chords.length];
    this.chordStep++;

    const now = this.ctx.currentTime;

    chord.slice(0, 4).forEach((freq, idx) => {
      if (!this.ctx || !this.musicGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx - 1.5) * 4, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(750, now);
      filter.frequency.linearRampToValueAtTime(1350, now + barDuration * 0.5);
      filter.frequency.linearRampToValueAtTime(700, now + barDuration);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.08, now + 0.9);
      gain.gain.setValueAtTime(idx === 0 ? 0.13 : 0.075, now + barDuration - 0.9);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + barDuration + 0.4);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      osc.start(now);
      osc.stop(now + barDuration + 0.5);
    });

    const arpNotes = [chord[2] * 2, chord[3] * 2, chord[4] * 2, chord[1] * 4];
    arpNotes.forEach((freq, i) => {
      if (!this.ctx || !this.musicGain) return;
      const t = now + i * 0.85 + 0.15;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.045, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 1.5);
    });

    this.musicTimer = window.setTimeout(() => {
      this.scheduleNextBar();
    }, barDuration * 1000);
  }

  private trackVoice(node: AudioScheduledSourceNode): void {
    this.activeSfxVoices++;
    node.onended = () => {
      if (this.activeSfxVoices > 0) this.activeSfxVoices--;
    };
  }

  public playFireworkLaunch(): void {
    if (this.isMuted || this.activeSfxVoices >= MAX_SFX_VOICES) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.5;
    filter.frequency.setValueAtTime(380, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.35);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    this.trackVoice(src);
    src.start(now);
    src.stop(now + 0.4);
  }

  public playFireworkExplosion(intensity = 1): void {
    if (this.isMuted || this.activeSfxVoices >= MAX_SFX_VOICES) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const vol = Math.min(1.2, Math.max(0.3, intensity));

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.45);
    subGain.gain.setValueAtTime(0.28 * vol, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    this.trackVoice(sub);
    sub.start(now);
    sub.stop(now + 0.52);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800 * vol, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.52);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.22 * vol, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.sfxGain);
    this.trackVoice(noise);
    noise.start(now);
    noise.stop(now + 0.55);
  }

  public playConfettiPopper(): void {
    if (this.isMuted || this.activeSfxVoices >= MAX_SFX_VOICES) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;

    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
    oscGain.gain.setValueAtTime(0.32, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(oscGain);
    oscGain.connect(this.sfxGain);
    this.trackVoice(osc);
    osc.start(now);
    osc.stop(now + 0.12);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1400, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.2, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    noise.connect(hp);
    hp.connect(nGain);
    nGain.connect(this.sfxGain);
    this.trackVoice(noise);
    noise.start(now);
    noise.stop(now + 0.38);
  }

  public playCelebrationFanfare(): void {
    if (this.isMuted || this.activeSfxVoices >= MAX_SFX_VOICES + 4) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((freq, i) => {
      const t = now + i * 0.075;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);

      osc.connect(gain);
      gain.connect(this.sfxGain!);
      this.trackVoice(osc);
      osc.start(t);
      osc.stop(t + 1.6);
    });
  }
}

export const soundEngine = new SoundEngine();
