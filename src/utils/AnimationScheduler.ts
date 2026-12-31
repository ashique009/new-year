import { adaptivePerformance } from './AdaptivePerformanceEngine';

type TickCallback = (now: number, dt: number) => void;

/**
 * Single shared requestAnimationFrame scheduler with adaptive frame pacing,
 * runtime frame-time telemetry, and visibility-aware pause/resume.
 */
class AnimationScheduler {
  private subscribers = new Set<TickCallback>();
  private rafId: number | null = null;
  private lastTickTime = 0;
  private lastFrameCheck = 0;
  private minFrameInterval = 0;

  constructor() {
    this.syncInterval(adaptivePerformance.getSettings().targetFps);
    adaptivePerformance.subscribe((settings) => {
      this.syncInterval(settings.targetFps);
    });

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          const now = performance.now();
          this.lastTickTime = now;
          this.lastFrameCheck = now;
        }
      });
    }
  }

  private syncInterval(targetFps: number): void {
    this.minFrameInterval = targetFps >= 58 ? 0 : 1000 / targetFps;
  }

  private loop = (now: number) => {
    if (this.subscribers.size === 0) {
      this.rafId = null;
      return;
    }

    if (!document.hidden) {
      const rawDt = this.lastFrameCheck ? now - this.lastFrameCheck : 16.67;
      this.lastFrameCheck = now;
      adaptivePerformance.recordFrame(rawDt);

      const sinceLastTick = now - this.lastTickTime;
      if (this.minFrameInterval === 0 || sinceLastTick >= this.minFrameInterval * 0.9) {
        const dt = Math.min(sinceLastTick || 16.67, 50);
        this.lastTickTime = now;
        for (const cb of this.subscribers) {
          cb(now, dt);
        }
      }
    } else {
      this.lastTickTime = now;
      this.lastFrameCheck = now;
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  public subscribe(cb: TickCallback): () => void {
    this.subscribers.add(cb);
    if (this.rafId === null) {
      const now = performance.now();
      this.lastTickTime = now;
      this.lastFrameCheck = now;
      this.rafId = requestAnimationFrame(this.loop);
    }

    return () => {
      this.subscribers.delete(cb);
      if (this.subscribers.size === 0 && this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    };
  }
}

export const animationScheduler = new AnimationScheduler();
