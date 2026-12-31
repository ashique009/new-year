import { adaptivePerformance } from './AdaptivePerformanceEngine';

type TickCallback = (now: number, dt: number) => void;

export interface SubscribeOptions {
  pauseDuringMobileScroll?: boolean;
}

interface SubscriberEntry {
  cb: TickCallback;
  pauseDuringMobileScroll: boolean;
}

/**
 * Single shared requestAnimationFrame scheduler with adaptive frame pacing,
 * runtime frame-time telemetry, mobile scroll-aware yielding, and visibility pause.
 */
class AnimationScheduler {
  private subscribers = new Set<SubscriberEntry>();
  private rafId: number | null = null;
  private lastTickTime = 0;
  private lastFrameCheck = 0;
  private minFrameInterval = 0;
  private isMobile = false;
  private scrollActiveUntil = 0;

  constructor() {
    this.isMobile = adaptivePerformance.getProfile().isMobile;
    this.syncInterval(adaptivePerformance.getSettings().targetFps);
    adaptivePerformance.subscribe((settings) => {
      this.syncInterval(settings.targetFps);
    });

    if (typeof window !== 'undefined') {
      const markScrolling = () => {
        if (this.isMobile) {
          this.scrollActiveUntil = performance.now() + 140;
        }
      };
      window.addEventListener('scroll', markScrolling, { passive: true });
      window.addEventListener('touchmove', markScrolling, { passive: true });
    }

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
        const isMobileScrolling = this.isMobile && now < this.scrollActiveUntil;

        for (const entry of this.subscribers) {
          if (isMobileScrolling && entry.pauseDuringMobileScroll) {
            continue;
          }
          entry.cb(now, dt);
        }
      }
    } else {
      this.lastTickTime = now;
      this.lastFrameCheck = now;
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  public subscribe(cb: TickCallback, options: SubscribeOptions = {}): () => void {
    const entry: SubscriberEntry = {
      cb,
      pauseDuringMobileScroll: Boolean(options.pauseDuringMobileScroll),
    };
    this.subscribers.add(entry);
    if (this.rafId === null) {
      const now = performance.now();
      this.lastTickTime = now;
      this.lastFrameCheck = now;
      this.rafId = requestAnimationFrame(this.loop);
    }

    return () => {
      this.subscribers.delete(entry);
      if (this.subscribers.size === 0 && this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    };
  }
}

export const animationScheduler = new AnimationScheduler();
