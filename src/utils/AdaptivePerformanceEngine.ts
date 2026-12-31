import { DeviceProfile, PerformanceTier, getDeviceProfile } from './device';

export interface AdaptiveSettings {
  tier: PerformanceTier;
  canvasDpr: number;
  webglDpr: number;
  particleScale: number;
  targetFps: number;
  enableTrails: boolean;
}

type Listener = (settings: AdaptiveSettings) => void;

const TIER_ORDER: PerformanceTier[] = ['ultra', 'high', 'medium', 'low'];

class AdaptivePerformanceEngine {
  private profile: DeviceProfile;
  private currentTier: PerformanceTier;
  private settings: AdaptiveSettings;
  private listeners = new Set<Listener>();

  // Rolling frame-time telemetry
  private slowFrameCount = 0;
  private totalSampled = 0;
  private dtSum = 0;
  private lastDowngradeTime = 0;

  constructor() {
    this.profile = getDeviceProfile();
    this.currentTier = this.profile.tier;
    this.settings = this.computeSettings(this.currentTier);
  }

  private computeSettings(tier: PerformanceTier): AdaptiveSettings {
    const rawDpr =
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

    switch (tier) {
      case 'ultra':
        return {
          tier,
          canvasDpr: Math.min(rawDpr, 2),
          webglDpr: Math.min(rawDpr, 1.5),
          particleScale: 1,
          targetFps: 60,
          enableTrails: true,
        };
      case 'high':
        return {
          tier,
          canvasDpr: Math.min(rawDpr, 1.75),
          webglDpr: Math.min(rawDpr, 1.5),
          particleScale: 1,
          targetFps: 60,
          enableTrails: true,
        };
      case 'medium':
        return {
          tier,
          canvasDpr: Math.min(rawDpr, 1.35),
          webglDpr: Math.min(rawDpr, 1.25),
          particleScale: 0.72,
          targetFps: 60,
          enableTrails: true,
        };
      case 'low':
        return {
          tier,
          canvasDpr: 1,
          webglDpr: 1,
          particleScale: 0.48,
          targetFps: this.profile.prefersReducedMotion ? 30 : 45,
          enableTrails: !this.profile.prefersReducedMotion,
        };
    }
  }

  public getProfile(): DeviceProfile {
    return this.profile;
  }

  public getSettings(): AdaptiveSettings {
    return this.settings;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Feed actual frame delta (ms) from AnimationScheduler.
   * Steps down tier automatically if sustained frame times exceed budget.
   */
  public recordFrame(rawDt: number): void {
    if (this.currentTier === 'low') return;
    // Ignore huge spikes from tab switching or initial page load
    if (rawDt > 250) return;

    this.totalSampled++;
    this.dtSum += rawDt;
    if (rawDt > 28) {
      this.slowFrameCount++;
    }

    if (this.totalSampled >= 45) {
      const avgDt = this.dtSum / this.totalSampled;
      const slowRatio = this.slowFrameCount / this.totalSampled;
      const now = performance.now();

      if (
        (avgDt > 26 || slowRatio > 0.35) &&
        now - this.lastDowngradeTime > 2500
      ) {
        this.stepDown(now);
      }

      this.totalSampled = 0;
      this.dtSum = 0;
      this.slowFrameCount = 0;
    }
  }

  private stepDown(now: number): void {
    const idx = TIER_ORDER.indexOf(this.currentTier);
    if (idx < TIER_ORDER.length - 1) {
      this.currentTier = TIER_ORDER[idx + 1];
      this.lastDowngradeTime = now;
      this.settings = this.computeSettings(this.currentTier);
      for (const listener of this.listeners) {
        listener(this.settings);
      }
    }
  }
}

export const adaptivePerformance = new AdaptivePerformanceEngine();
