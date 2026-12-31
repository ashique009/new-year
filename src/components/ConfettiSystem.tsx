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

export interface ConfettiHandle {
  fireCannons: () => void;
  burstCenter: () => void;
}

type PieceType = 0 | 1 | 2; // 0: rect, 1: streamer, 2: spark

const CONFETTI_POOL_SIZE = 480;

interface PooledConfetti {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rotation: number;
  vRot: number;
  tilt: number;
  vTilt: number;
  gravity: number;
  drag: number;
  alpha: number;
  colorIdx: number;
  type: PieceType;
  phase: number;
}

const CONFETTI_COLORS = [
  '#D4AF37',
  '#F7E7CE',
  '#FFF3C4',
  '#C59B27',
  '#FFE082',
  '#B8860B',
  '#FFFFFF',
];

function createConfettiPool(): PooledConfetti[] {
  const pool: PooledConfetti[] = new Array(CONFETTI_POOL_SIZE);
  for (let i = 0; i < CONFETTI_POOL_SIZE; i++) {
    pool[i] = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      w: 6,
      h: 4,
      rotation: 0,
      vRot: 0,
      tilt: 0,
      vTilt: 0,
      gravity: 0.2,
      drag: 0.982,
      alpha: 1,
      colorIdx: 0,
      type: 0,
      phase: 0,
    };
  }
  return pool;
}

interface Props {
  device: DeviceProfile;
  continuousRain?: boolean;
}

export const ConfettiSystem = memo(
  forwardRef<ConfettiHandle, Props>(({ device, continuousRain = false }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const poolRef = useRef<PooledConfetti[]>(createConfettiPool());
    const cursorRef = useRef(0);
    const sizeRef = useRef({ w: 0, h: 0 });
    const rainRef = useRef(continuousRain);
    const hadActiveLastFrameRef = useRef(false);
    const adaptiveRef = useRef(adaptivePerformance.getSettings());
    rainRef.current = continuousRain;

    const allocPiece = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      w: number,
      h: number,
      vRot: number,
      vTilt: number,
      gravity: number,
      drag: number,
      alpha: number,
      colorIdx: number,
      type: PieceType
    ) => {
      const pool = poolRef.current;
      let chosen: PooledConfetti | null = null;
      for (let a = 0; a < CONFETTI_POOL_SIZE; a++) {
        const idx = (cursorRef.current + a) % CONFETTI_POOL_SIZE;
        if (!pool[idx].active) {
          chosen = pool[idx];
          cursorRef.current = (idx + 1) % CONFETTI_POOL_SIZE;
          break;
        }
      }
      if (!chosen) {
        chosen = pool[cursorRef.current];
        cursorRef.current = (cursorRef.current + 1) % CONFETTI_POOL_SIZE;
      }

      chosen.active = true;
      chosen.x = x;
      chosen.y = y;
      chosen.vx = vx;
      chosen.vy = vy;
      chosen.w = w;
      chosen.h = h;
      chosen.rotation = Math.random() * Math.PI * 2;
      chosen.vRot = vRot;
      chosen.tilt = Math.random() * Math.PI;
      chosen.vTilt = vTilt;
      chosen.gravity = gravity;
      chosen.drag = drag;
      chosen.alpha = alpha;
      chosen.colorIdx = colorIdx;
      chosen.type = type;
      chosen.phase = Math.random() * Math.PI * 2;
    };

    const spawnCannon = (fromLeft: boolean, count: number) => {
      const { w, h } = sizeRef.current;
      if (!w || !h) return;

      const originX = fromLeft ? -10 : w + 10;
      const originY = h * (0.62 + Math.random() * 0.22);

      for (let i = 0; i < count; i++) {
        const angle = fromLeft
          ? -Math.PI * (0.14 + Math.random() * 0.28)
          : -Math.PI * (0.58 + Math.random() * 0.28);
        const speed = (10 + Math.random() * 14) * (device.isMobile ? 0.88 : 1.08);
        const roll = Math.random();
        const type: PieceType = roll < 0.6 ? 0 : roll < 0.82 ? 1 : 2;

        allocPiece(
          originX,
          originY,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed - 2,
          type === 1 ? 4 : type === 2 ? 3 : 6 + Math.random() * 6,
          type === 1 ? 22 + Math.random() * 16 : type === 2 ? 3 : 4 + Math.random() * 5,
          (Math.random() - 0.5) * 0.18,
          0.08 + Math.random() * 0.14,
          type === 2 ? 0.14 : 0.22 + Math.random() * 0.1,
          0.982,
          1,
          Math.floor(Math.random() * CONFETTI_COLORS.length),
          type
        );
      }
    };

    useImperativeHandle(ref, () => ({
      fireCannons() {
        soundEngine.playConfettiPopper();
        const count = Math.round((device.isMobile ? 55 : 95) * adaptiveRef.current.particleScale);
        spawnCannon(true, count);
        spawnCannon(false, count);
      },
      burstCenter() {
        const { w, h } = sizeRef.current;
        if (!w || !h) return;
        const count = Math.round((device.isMobile ? 80 : 140) * adaptiveRef.current.particleScale);
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 4 + Math.random() * 15;
          const type: PieceType = i % 5 === 0 ? 1 : i % 3 === 0 ? 2 : 0;
          allocPiece(
            w * 0.5,
            h * 0.5,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed - 3,
            type === 1 ? 4 : type === 2 ? 3 : 7 + Math.random() * 5,
            type === 1 ? 24 : type === 2 ? 3 : 4 + Math.random() * 5,
            (Math.random() - 0.5) * 0.22,
            0.1 + Math.random() * 0.12,
            0.18 + Math.random() * 0.08,
            0.975,
            1,
            Math.floor(Math.random() * CONFETTI_COLORS.length),
            type
          );
        }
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

      const unsubscribe = animationScheduler.subscribe((now) => {
        const { w, h } = sizeRef.current;
        if (!w || !h) return;

        const pool = poolRef.current;
        let activeCount = 0;
        for (let i = 0; i < CONFETTI_POOL_SIZE; i++) {
          if (pool[i].active) activeCount++;
        }

        if (rainRef.current && activeCount < 180 * adaptiveRef.current.particleScale) {
          if (Math.random() < (device.isMobile ? 0.32 : 0.55)) {
            allocPiece(
              Math.random() * w,
              -15,
              (Math.random() - 0.5) * 1.1,
              1.4 + Math.random() * 1.8,
              6 + Math.random() * 5,
              4 + Math.random() * 4,
              (Math.random() - 0.5) * 0.08,
              0.06 + Math.random() * 0.08,
              0.02,
              0.995,
              0.85,
              Math.floor(Math.random() * CONFETTI_COLORS.length),
              Math.random() > 0.82 ? 1 : 0
            );
            activeCount++;
          }
        }

        const dpr = adaptiveRef.current.canvasDpr;

        // Zero-cost skip when no confetti is active
        if (activeCount === 0) {
          if (hadActiveLastFrameRef.current) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, w, h);
            hadActiveLastFrameRef.current = false;
          }
          return;
        }
        hadActiveLastFrameRef.current = true;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        const timeFactor = now * 0.003;

        for (let i = 0; i < CONFETTI_POOL_SIZE; i++) {
          const p = pool[i];
          if (!p.active) continue;

          p.vx *= p.drag;
          p.vy = p.vy * p.drag + p.gravity;
          p.x += p.vx + Math.sin(timeFactor + p.phase) * 0.45;
          p.y += p.vy;
          p.rotation += p.vRot;
          p.tilt += p.vTilt;

          if (p.y > h + 50) {
            p.active = false;
            continue;
          }

          if (p.y > h * 0.84) {
            p.alpha -= 0.025;
            if (p.alpha <= 0.01) {
              p.active = false;
              continue;
            }
          }

          const cosR = Math.cos(p.rotation);
          const sinR = Math.sin(p.rotation);
          const shimmer = Math.cos(p.tilt);

          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = CONFETTI_COLORS[p.colorIdx];

          if (p.type === 0) {
            const sy = Math.max(0.2, Math.abs(shimmer));
            ctx.setTransform(
              cosR * dpr,
              sinR * dpr,
              -sinR * sy * dpr,
              cosR * sy * dpr,
              p.x * dpr,
              p.y * dpr
            );
            ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
          } else if (p.type === 2) {
            ctx.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr);
            ctx.beginPath();
            ctx.arc(0, 0, p.w * 0.7, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.setTransform(cosR * dpr, sinR * dpr, -sinR * dpr, cosR * dpr, p.x * dpr, p.y * dpr);
            ctx.beginPath();
            ctx.moveTo(-p.w * 0.5, -p.h * 0.5);
            ctx.quadraticCurveTo(p.w * 1.4 * shimmer, 0, -p.w * 0.5, p.h * 0.5);
            ctx.lineTo(p.w * 0.5, p.h * 0.5);
            ctx.quadraticCurveTo(p.w * 2.2 * shimmer, 0, p.w * 0.5, -p.h * 0.5);
            ctx.closePath();
            ctx.fill();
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
          zIndex: 25,
          pointerEvents: 'none',
        }}
      />
    );
  })
);

ConfettiSystem.displayName = 'ConfettiSystem';
