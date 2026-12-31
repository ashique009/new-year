import {
  forwardRef,
  memo,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { DeviceProfile } from '../utils/device';
import { soundEngine } from '../audio/SoundEngine';
import { animationScheduler } from '../utils/AnimationScheduler';
import { adaptivePerformance } from '../utils/AdaptivePerformanceEngine';

export type ExplosionShape =
  | 'chrysanthemum'
  | 'willow'
  | 'ring'
  | 'doubleBurst'
  | 'cascade'
  | 'starburst'
  | 'megaChrysanthemum'
  | 'waterfall'
  | 'multiLayer'
  | 'symmetricalRing';

export interface LaunchOptions {
  shape?: ExplosionShape;
  scale?: number;
  withSound?: boolean;
  instant?: boolean;
}

export interface FireworksHandle {
  launchAt: (targetX: number, targetY: number, options?: LaunchOptions) => void;
  launchRandom: (options?: LaunchOptions) => void;
  launchOpeningSalvo: () => void;
  launchFirstMajorCelebration: () => void;
  launchGrandCelebration: () => void;
  launchFinaleShow: () => void;
}

const ROCKET_POOL_SIZE = 48;
const ROCKET_TRAIL_LEN = 10;
const SPARK_POOL_SIZE = 1800;
const SPARK_TRAIL_LEN = 7;

interface PooledRocket {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  trailX: Float32Array;
  trailY: Float32Array;
  trailHead: number;
  trailCount: number;
  colorIdx: number;
  shape: ExplosionShape;
  scale: number;
  withSound: boolean;
}

interface PooledSpark {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  gravity: number;
  drag: number;
  size: number;
  colorIdx: number;
  trailX: Float32Array;
  trailY: Float32Array;
  trailHead: number;
  trailCount: number;
  trailCap: number;
  twinkle: boolean;
  canSubBurst: boolean;
  subBurstDone: boolean;
}

const GOLD_PALETTE = [
  '#FFF8DC', // 0: Champagne white-gold
  '#F7E7CE', // 1: Champagne
  '#FFE28A', // 2: Bright light gold
  '#D4AF37', // 3: Classic metallic gold
  '#F5C542', // 4: Rich celebration gold
  '#E8A838', // 5: Warm amber gold
  '#FFFFFF', // 6: White-gold flash
];

const ALL_SHAPES: ExplosionShape[] = [
  'chrysanthemum',
  'willow',
  'ring',
  'doubleBurst',
  'cascade',
  'starburst',
  'megaChrysanthemum',
  'waterfall',
  'multiLayer',
  'symmetricalRing',
];

function createRocketPool(): PooledRocket[] {
  const pool: PooledRocket[] = new Array(ROCKET_POOL_SIZE);
  for (let i = 0; i < ROCKET_POOL_SIZE; i++) {
    pool[i] = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      targetY: 0,
      trailX: new Float32Array(ROCKET_TRAIL_LEN),
      trailY: new Float32Array(ROCKET_TRAIL_LEN),
      trailHead: 0,
      trailCount: 0,
      colorIdx: 0,
      shape: 'chrysanthemum',
      scale: 1,
      withSound: false,
    };
  }
  return pool;
}

function createSparkPool(): PooledSpark[] {
  const pool: PooledSpark[] = new Array(SPARK_POOL_SIZE);
  for (let i = 0; i < SPARK_POOL_SIZE; i++) {
    pool[i] = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      alpha: 0,
      decay: 0.015,
      gravity: 0.045,
      drag: 0.968,
      size: 2,
      colorIdx: 0,
      trailX: new Float32Array(SPARK_TRAIL_LEN),
      trailY: new Float32Array(SPARK_TRAIL_LEN),
      trailHead: 0,
      trailCount: 0,
      trailCap: 5,
      twinkle: false,
      canSubBurst: false,
      subBurstDone: false,
    };
  }
  return pool;
}

interface Props {
  device: DeviceProfile;
  intensityMultiplier?: number;
}

export const FireworksEngine = memo(
  forwardRef<FireworksHandle, Props>(({ device, intensityMultiplier = 1 }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const rocketPoolRef = useRef<PooledRocket[]>(createRocketPool());
    const sparkPoolRef = useRef<PooledSpark[]>(createSparkPool());
    const sparkCursorRef = useRef(0);
    const sizeRef = useRef({ w: 0, h: 0 });
    const intensityRef = useRef(intensityMultiplier);
    intensityRef.current = intensityMultiplier;
    const adaptiveRef = useRef(adaptivePerformance.getSettings());

    const allocSpark = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      alpha: number,
      decay: number,
      gravity: number,
      drag: number,
      size: number,
      colorIdx: number,
      twinkle: boolean,
      canSubBurst: boolean,
      trailCap: number
    ) => {
      const pool = sparkPoolRef.current;
      const len = pool.length;
      let chosen: PooledSpark | null = null;
      for (let attempt = 0; attempt < len; attempt++) {
        const idx = (sparkCursorRef.current + attempt) % len;
        if (!pool[idx].active) {
          chosen = pool[idx];
          sparkCursorRef.current = (idx + 1) % len;
          break;
        }
      }
      if (!chosen) {
        chosen = pool[sparkCursorRef.current];
        sparkCursorRef.current = (sparkCursorRef.current + 1) % len;
      }

      chosen.active = true;
      chosen.x = x;
      chosen.y = y;
      chosen.vx = vx;
      chosen.vy = vy;
      chosen.alpha = alpha;
      chosen.decay = decay;
      chosen.gravity = gravity;
      chosen.drag = drag;
      chosen.size = size;
      chosen.colorIdx = colorIdx;
      chosen.trailHead = 0;
      chosen.trailCount = 0;
      chosen.trailCap = trailCap;
      chosen.twinkle = twinkle;
      chosen.canSubBurst = canSubBurst;
      chosen.subBurstDone = false;
    };

    const createExplosion = (
      x: number,
      y: number,
      shape: ExplosionShape,
      scale = 1,
      withSound = true
    ) => {
      if (withSound) {
        soundEngine.playFireworkExplosion(Math.min(1.25, scale));
      }

      const baseMultiplier =
        shape === 'megaChrysanthemum' || shape === 'multiLayer'
          ? 125
          : shape === 'willow' || shape === 'waterfall'
            ? 96
            : shape === 'doubleBurst'
              ? 110
              : 80;

      const count = Math.max(
        18,
        Math.round(baseMultiplier * adaptiveRef.current.particleScale * scale)
      );

      if (shape === 'ring' || shape === 'symmetricalRing') {
        const isDouble = shape === 'symmetricalRing';
        const tilt = isDouble ? 0 : (Math.random() - 0.5) * 0.65;
        const speed = (isDouble ? 4.1 : 3.4 + Math.random() * 1.2) * scale;
        const ringCount = isDouble ? Math.round(count * 0.65) : count;

        for (let i = 0; i < ringCount; i++) {
          const angle = (Math.PI * 2 * i) / ringCount;
          const colorIdx = isDouble ? (i % 2 === 0 ? 6 : 1) : i % 4;
          allocSpark(
            x,
            y,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed * (isDouble ? 0.72 : 0.45 + Math.abs(tilt)),
            1,
            0.012 + Math.random() * 0.007,
            0.032,
            0.97,
            1.9 + Math.random() * 1.3,
            colorIdx,
            i % 2 === 0,
            false,
            isDouble ? 7 : 5
          );
        }

        if (isDouble) {
          const innerCount = Math.round(ringCount * 0.65);
          for (let i = 0; i < innerCount; i++) {
            const angle = (Math.PI * 2 * i) / innerCount;
            allocSpark(
              x,
              y,
              Math.cos(angle) * speed * 0.58,
              Math.sin(angle) * speed * 0.42,
              1,
              0.014,
              0.032,
              0.97,
              1.8,
              3,
              true,
              false,
              5
            );
          }
        }
        return;
      }

      if (shape === 'starburst') {
        const points = Math.random() > 0.5 ? 5 : 8;
        for (let i = 0; i < count; i++) {
          const baseAngle = (Math.PI * 2 * i) / count;
          const starFactor = 0.55 + 0.65 * Math.abs(Math.cos((baseAngle * points) / 2));
          const speed = (2.6 + Math.random() * 2.2) * starFactor * scale;
          allocSpark(
            x,
            y,
            Math.cos(baseAngle) * speed,
            Math.sin(baseAngle) * speed,
            1,
            0.014 + Math.random() * 0.008,
            0.045,
            0.965,
            1.7 + Math.random() * 1.5,
            Math.floor(Math.random() * GOLD_PALETTE.length),
            true,
            false,
            5
          );
        }
        return;
      }

      if (shape === 'waterfall') {
        for (let i = 0; i < count; i++) {
          const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
          const speed = (1.2 + Math.random() * 2.8) * scale;
          allocSpark(
            x + (Math.random() - 0.5) * 28,
            y,
            Math.cos(angle) * speed * 0.85,
            Math.sin(angle) * speed * 0.45,
            1,
            0.0065 + Math.random() * 0.005,
            0.088,
            0.975,
            1.6 + Math.random() * 1.4,
            i % 4 === 0 ? 0 : 4,
            true,
            false,
            7
          );
        }
        return;
      }

      if (shape === 'multiLayer') {
        const layers = [
          { ratio: 0.3, speed: 1.8 * scale, colorIdx: 6 },
          { ratio: 0.35, speed: 3.1 * scale, colorIdx: 1 },
          { ratio: 0.35, speed: 4.5 * scale, colorIdx: 3 },
        ];
        layers.forEach((layer, lIdx) => {
          const layerCount = Math.max(10, Math.round(count * layer.ratio));
          for (let i = 0; i < layerCount; i++) {
            const angle = (Math.PI * 2 * i) / layerCount + (Math.random() - 0.5) * 0.12;
            const speed = layer.speed * (0.85 + Math.random() * 0.3);
            allocSpark(
              x,
              y,
              Math.cos(angle) * speed,
              Math.sin(angle) * speed,
              1,
              0.011 + lIdx * 0.002 + Math.random() * 0.005,
              0.042,
              0.968,
              1.7 + (2 - lIdx) * 0.4,
              layer.colorIdx,
              true,
              lIdx === 2 && i % 9 === 0,
              5
            );
          }
        });
        return;
      }

      const isMega = shape === 'megaChrysanthemum';
      const isWhiteGold = isMega && Math.random() > 0.65;

      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const isInner = shape === 'doubleBurst' && i < count * 0.38;
        const speedBase =
          shape === 'willow'
            ? 1.6 + Math.random() * 3.2
            : isMega
              ? 2.8 + Math.random() * 4.4
              : isInner
                ? 1.4 + Math.random() * 1.8
                : 2.0 + Math.random() * 4.0;
        const speed = speedBase * scale;

        const colorIdx = isInner
          ? 0
          : isWhiteGold
            ? i % 2 === 0
              ? 6
              : 1
            : Math.floor(Math.random() * GOLD_PALETTE.length);

        allocSpark(
          x,
          y,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          1,
          shape === 'willow'
            ? 0.007 + Math.random() * 0.006
            : isMega
              ? 0.0095 + Math.random() * 0.007
              : 0.012 + Math.random() * 0.01,
          shape === 'willow' ? 0.075 : 0.048,
          shape === 'willow' ? 0.955 : 0.968,
          isInner ? 2.2 : isMega ? 2.0 + Math.random() * 1.6 : 1.5 + Math.random() * 1.7,
          colorIdx,
          Math.random() > 0.4,
          (shape === 'cascade' && i % 10 === 0) || (isMega && i % 14 === 0),
          isMega || (shape === 'willow' && i % 3 === 0) ? 7 : 5
        );
      }
    };

    const spawnRocket = (
      targetX: number,
      targetY: number,
      options: LaunchOptions = {}
    ) => {
      const { w, h } = sizeRef.current;
      if (!w || !h) return;

      const shape =
        options.shape ?? ALL_SHAPES[Math.floor(Math.random() * ALL_SHAPES.length)];
      const scale = options.scale ?? 0.85 + Math.random() * 0.45;
      const withSound = options.withSound ?? true;

      if (options.instant) {
        createExplosion(targetX, targetY, shape, scale, withSound);
        return;
      }

      const pool = rocketPoolRef.current;
      let rocket: PooledRocket | null = null;
      for (let i = 0; i < pool.length; i++) {
        if (!pool[i].active) {
          rocket = pool[i];
          break;
        }
      }
      if (!rocket) return;

      const startX = targetX + (Math.random() - 0.5) * Math.min(140, w * 0.18);
      const startY = h + 10;
      const dx = targetX - startX;
      const dy = targetY - startY;
      const flightFrames = 34 + Math.random() * 14;

      if (withSound) {
        soundEngine.playFireworkLaunch();
      }

      rocket.active = true;
      rocket.x = startX;
      rocket.y = startY;
      rocket.vx = dx / flightFrames;
      rocket.vy = dy / flightFrames - 0.03 * flightFrames * 0.5;
      rocket.targetY = targetY;
      rocket.trailHead = 0;
      rocket.trailCount = 0;
      rocket.colorIdx = Math.floor(Math.random() * 4);
      rocket.shape = shape;
      rocket.scale = scale;
      rocket.withSound = withSound;
    };

    useImperativeHandle(ref, () => ({
      launchAt(targetX, targetY, options) {
        spawnRocket(targetX, targetY, options);
      },
      launchRandom(options) {
        const { w, h } = sizeRef.current;
        if (!w || !h) return;
        const tx = w * (0.14 + Math.random() * 0.72);
        const ty = h * (0.12 + Math.random() * 0.42);
        spawnRocket(tx, ty, options);
      },
      launchOpeningSalvo() {
        const { w, h } = sizeRef.current;
        if (!w || !h) return;
        const targets = [
          { x: w * 0.28, y: h * 0.28, shape: 'chrysanthemum' as ExplosionShape, delay: 0 },
          { x: w * 0.72, y: h * 0.25, shape: 'symmetricalRing' as ExplosionShape, delay: 220 },
          { x: w * 0.5, y: h * 0.2, shape: 'multiLayer' as ExplosionShape, delay: 480 },
        ];
        targets.forEach((t) => {
          window.setTimeout(() => {
            spawnRocket(t.x, t.y, { shape: t.shape, scale: 1.08, withSound: false });
          }, t.delay);
        });
      },
      launchFirstMajorCelebration() {
        const { w, h } = sizeRef.current;
        if (!w || !h) return;
        spawnRocket(w * 0.5, h * 0.24, {
          shape: 'megaChrysanthemum',
          scale: 1.35,
          withSound: false,
        });
        window.setTimeout(() => {
          spawnRocket(w * 0.24, h * 0.3, {
            shape: 'willow',
            scale: 1.1,
            withSound: false,
          });
          spawnRocket(w * 0.76, h * 0.3, {
            shape: 'willow',
            scale: 1.1,
            withSound: false,
          });
        }, 280);
      },
      launchGrandCelebration() {
        const { w, h } = sizeRef.current;
        if (!w || !h) return;
        const count = device.isMobile ? 7 : 11;
        for (let i = 0; i < count; i++) {
          window.setTimeout(() => {
            const tx = w * (0.12 + Math.random() * 0.76);
            const ty = h * (0.12 + Math.random() * 0.42);
            spawnRocket(tx, ty, {
              scale: 1.15 + Math.random() * 0.35,
              withSound: i % 2 === 0,
              shape: ALL_SHAPES[i % ALL_SHAPES.length],
            });
          }, i * 150);
        }
      },
      launchFinaleShow() {
        const { w, h } = sizeRef.current;
        if (!w || !h) return;
        const sequence: Array<{ x: number; y: number; shape: ExplosionShape; delay: number; scale: number }> = [
          { x: w * 0.25, y: h * 0.26, shape: 'waterfall', delay: 0, scale: 1.2 },
          { x: w * 0.75, y: h * 0.26, shape: 'waterfall', delay: 120, scale: 1.2 },
          { x: w * 0.5, y: h * 0.18, shape: 'megaChrysanthemum', delay: 320, scale: 1.4 },
          { x: w * 0.35, y: h * 0.32, shape: 'symmetricalRing', delay: 620, scale: 1.18 },
          { x: w * 0.65, y: h * 0.32, shape: 'multiLayer', delay: 780, scale: 1.25 },
        ];
        sequence.forEach((item, idx) => {
          window.setTimeout(() => {
            spawnRocket(item.x, item.y, {
              shape: item.shape,
              scale: item.scale,
              withSound: idx % 2 === 0,
            });
          }, item.delay);
        });
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const updateSize = (force = false) => {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const dpr = adaptiveRef.current.canvasDpr;
        if (!force && sizeRef.current.w === w && sizeRef.current.h === h) return;
        sizeRef.current = { w, h };
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      updateSize(true);
      const onResize = () => updateSize(false);
      window.addEventListener('resize', onResize);

      const unsubAdaptive = adaptivePerformance.subscribe((settings) => {
        const prevDpr = adaptiveRef.current.canvasDpr;
        adaptiveRef.current = settings;
        if (settings.canvasDpr !== prevDpr) {
          updateSize(true);
        }
      });

      let lastAutoLaunch = performance.now();
      let hadActiveLastFrame = false;

      const unsubscribe = animationScheduler.subscribe((now) => {
        const { w, h } = sizeRef.current;
        if (!w || !h) return;

        const interval =
          (device.prefersReducedMotion ? 3200 : device.isMobile ? 1600 : 1200) /
          Math.max(0.5, intensityRef.current);

        if (now - lastAutoLaunch > interval) {
          lastAutoLaunch = now + Math.random() * 550;
          const launches = Math.random() > 0.78 ? 2 : 1;
          for (let l = 0; l < launches; l++) {
            const tx = w * (0.12 + Math.random() * 0.76);
            const ty = h * (0.1 + Math.random() * 0.42);
            const isGrand = Math.random() > 0.84;
            spawnRocket(tx, ty, {
              scale: isGrand ? 1.3 : 0.78 + Math.random() * 0.4,
              withSound: false,
            });
          }
        }

        const rockets = rocketPoolRef.current;
        const sparks = sparkPoolRef.current;
        let hasActive = false;
        for (let i = 0; i < ROCKET_POOL_SIZE; i++) {
          if (rockets[i].active) {
            hasActive = true;
            break;
          }
        }
        if (!hasActive) {
          for (let i = 0; i < SPARK_POOL_SIZE; i++) {
            if (sparks[i].active) {
              hasActive = true;
              break;
            }
          }
        }

        if (!hasActive && !hadActiveLastFrame) {
          return;
        }
        hadActiveLastFrame = hasActive;

        ctx.globalCompositeOperation = 'destination-out';
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.fillRect(0, 0, w, h);

        ctx.globalCompositeOperation = 'lighter';

        // Update & draw pooled rockets
        ctx.strokeStyle = 'rgba(247, 231, 206, 0.65)';
        ctx.lineWidth = 2;

        for (let i = 0; i < ROCKET_POOL_SIZE; i++) {
          const r = rockets[i];
          if (!r.active) continue;

          r.trailX[r.trailHead] = r.x;
          r.trailY[r.trailHead] = r.y;
          r.trailHead = (r.trailHead + 1) % ROCKET_TRAIL_LEN;
          if (r.trailCount < ROCKET_TRAIL_LEN) r.trailCount++;

          r.x += r.vx + (Math.random() - 0.5) * 0.25;
          r.y += r.vy;
          r.vy += 0.03;

          if (r.trailCount > 1) {
            ctx.beginPath();
            const startIdx =
              (r.trailHead - r.trailCount + ROCKET_TRAIL_LEN) % ROCKET_TRAIL_LEN;
            ctx.moveTo(r.trailX[startIdx], r.trailY[startIdx]);
            for (let t = 1; t < r.trailCount; t++) {
              const idx = (startIdx + t) % ROCKET_TRAIL_LEN;
              ctx.lineTo(r.trailX[idx], r.trailY[idx]);
            }
            ctx.stroke();
          }

          ctx.fillStyle = GOLD_PALETTE[r.colorIdx];
          ctx.fillRect(r.x - 2, r.y - 2, 4, 4);

          if (r.y <= r.targetY || r.vy >= -0.3) {
            r.active = false;
            createExplosion(r.x, r.y, r.shape, r.scale, r.withSound);
          }
        }

        // Update pooled sparks and batch draw by palette color to minimize Canvas state changes
        for (let cIdx = 0; cIdx < GOLD_PALETTE.length; cIdx++) {
          const color = GOLD_PALETTE[cIdx];
          ctx.strokeStyle = color;
          ctx.fillStyle = color;

          for (let i = 0; i < SPARK_POOL_SIZE; i++) {
            const s = sparks[i];
            if (!s.active || s.colorIdx !== cIdx) continue;

            // Update physics once per spark
            s.trailX[s.trailHead] = s.x;
            s.trailY[s.trailHead] = s.y;
            s.trailHead = (s.trailHead + 1) % s.trailCap;
            if (s.trailCount < s.trailCap) s.trailCount++;

            s.vx *= s.drag;
            s.vy *= s.drag;
            s.vy += s.gravity;
            s.x += s.vx;
            s.y += s.vy;
            s.alpha -= s.decay;

            if (s.canSubBurst && !s.subBurstDone && s.alpha < 0.45) {
              s.subBurstDone = true;
              for (let k = 0; k < 8; k++) {
                const a = (Math.PI * 2 * k) / 8;
                allocSpark(
                  s.x,
                  s.y,
                  Math.cos(a) * 1.7,
                  Math.sin(a) * 1.7,
                  0.92,
                  0.024,
                  0.04,
                  0.96,
                  1.35,
                  0,
                  true,
                  false,
                  4
                );
              }
            }

            if (s.alpha <= 0.02) {
              s.active = false;
              continue;
            }

            const flicker = s.twinkle ? 0.55 + ((i * 7 + (now | 0)) % 45) * 0.01 : 1;
            ctx.globalAlpha = s.alpha * flicker;

            if (s.trailCount > 1 && adaptiveRef.current.enableTrails) {
              const oldest =
                (s.trailHead - s.trailCount + s.trailCap) % s.trailCap;
              ctx.beginPath();
              ctx.moveTo(s.trailX[oldest], s.trailY[oldest]);
              ctx.lineTo(s.x, s.y);
              ctx.lineWidth = s.size * 0.8;
              ctx.stroke();
            }

            const d = s.size * 1.85;
            ctx.fillRect(s.x - s.size * 0.9, s.y - s.size * 0.9, d, d);
          }
        }

        ctx.globalAlpha = 1;
      });

      return () => {
        unsubscribe();
        unsubAdaptive();
        window.removeEventListener('resize', onResize);
      };
    }, [device]);

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 3,
          pointerEvents: 'none',
        }}
      />
    );
  })
);

FireworksEngine.displayName = 'FireworksEngine';
