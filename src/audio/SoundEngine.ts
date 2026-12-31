/**
 * Web Audio API Celebration SFX Engine.
 * Zero background music — only crisp firework launches, explosions,
 * confetti poppers, and celebration fanfare SFX.
 * Idle pre-allocation (strictly suspended) eliminates first-tap audio spikes.
 */

const MAX_SFX_VOICES = 10;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private isMuted = false;
  private activeSfxVoices = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const prewarm = () => {
        if (!this.ctx) {
          this.initGraph();
        }
      };
      if ('requestIdleCallback' in window) {
        (
          window as Window & {
            requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
          }
        ).requestIdleCallback(prewarm, { timeout: 1800 });
      } else {
        setTimeout(prewarm, 1200);
      }
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden && this.ctx.state === 'running') {
          void this.ctx.suspend();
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

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.isMuted ? 0 : 0.78;
      this.sfxGain.connect(this.ctx.destination);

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

  public isSoundEnabled(): boolean {
    return !this.isMuted;
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    const ctx = this.ensureContext();
    if (ctx && this.sfxGain) {
      const now = ctx.currentTime;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(this.isMuted ? 0.0001 : 0.78, now, 0.08);
    }
    return !this.isMuted;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx && this.sfxGain) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(muted ? 0.0001 : 0.78, now, 0.08);
    }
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
