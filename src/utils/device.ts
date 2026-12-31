export type PerformanceTier = 'ultra' | 'high' | 'medium' | 'low';

export interface DeviceProfile {
  tier: PerformanceTier;
  isMobile: boolean;
  dpr: number;
  hasWebGL: boolean;
  prefersReducedMotion: boolean;
  particleScale: number;
}

export function detectWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') ||
        canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

export function getDeviceProfile(): DeviceProfile {
  const isMobile =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;

  let tier: PerformanceTier = 'high';
  if (prefersReducedMotion || cores <= 2 || memory <= 2) {
    tier = 'low';
  } else if (isMobile || cores <= 4 || memory <= 4) {
    tier = 'medium';
  } else if (cores >= 8 && memory >= 8) {
    tier = 'ultra';
  }

  const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const dpr =
    tier === 'low'
      ? 1
      : tier === 'medium'
        ? Math.min(rawDpr, 1.5)
        : Math.min(rawDpr, 2);

  const particleScale =
    tier === 'low' ? 0.45 : tier === 'medium' ? 0.72 : 1;

  return {
    tier,
    isMobile,
    dpr,
    hasWebGL: detectWebGL(),
    prefersReducedMotion,
    particleScale,
  };
}
