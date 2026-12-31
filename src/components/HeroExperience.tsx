import { memo, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronsDown, Sparkles } from 'lucide-react';
import { DeviceProfile } from '../utils/device';
import { animationScheduler } from '../utils/AnimationScheduler';
import { adaptivePerformance } from '../utils/AdaptivePerformanceEngine';

interface HeroExperienceProps {
  device: DeviceProfile;
  onOpeningSalvo: () => void;
  onExploreClick: () => void;
}

export const HeroExperience = memo(function HeroExperience({
  device,
  onOpeningSalvo,
  onExploreClick,
}: HeroExperienceProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const isHeroVisibleRef = useRef(true);
  const [stage, setStage] = useState(0);
  const [hasScrolled, setHasScrolled] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY > 40 : false
  );
  const salvoTriggeredRef = useRef(false);

  // Batch scroll-hide state update with requestAnimationFrame
  useEffect(() => {
    if (hasScrolled) return;
    let scheduled = false;
    const onScroll = () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        if (window.scrollY > 40) {
          setHasScrolled(true);
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [hasScrolled]);

  // Suspend Three.js WebGL rendering when #hero is scrolled outside the viewport
  useEffect(() => {
    const el = heroRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        isHeroVisibleRef.current = entry.isIntersecting;
      },
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Staged cinematic opening sequence
  useEffect(() => {
    if (device.prefersReducedMotion) {
      setStage(5);
      return;
    }

    const timers = [
      window.setTimeout(() => setStage(1), 250),
      window.setTimeout(() => setStage(2), 900),
      window.setTimeout(() => {
        if (!salvoTriggeredRef.current) {
          salvoTriggeredRef.current = true;
          onOpeningSalvo();
        }
        setStage(3);
      }, 1500),
      window.setTimeout(() => setStage(4), 2200),
      window.setTimeout(() => setStage(5), 2900),
    ];

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [device.prefersReducedMotion, onOpeningSalvo]);

  // Three.js 3D Golden Particle Field driven by shared AnimationScheduler
  useEffect(() => {
    const container = mountRef.current;
    if (!container || !device.hasWebGL) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const width = window.innerWidth;
    const height = window.innerHeight;
    let currentDpr = adaptivePerformance.getSettings().webglDpr;
    renderer.setPixelRatio(currentDpr);
    renderer.setSize(width, height);
    renderer.setClearColor(0x050505, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
    camera.position.z = 260;

    // Pre-baked radial glow sprite texture
    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = 64;
    spriteCanvas.height = 64;
    const sCtx = spriteCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255, 250, 230, 1)');
      grad.addColorStop(0.28, 'rgba(247, 231, 206, 0.85)');
      grad.addColorStop(0.65, 'rgba(212, 175, 55, 0.35)');
      grad.addColorStop(1, 'rgba(212, 175, 55, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 64, 64);
    }
    const spriteTex = new THREE.CanvasTexture(spriteCanvas);

    const particleCount = Math.round(
      (device.isMobile ? 1100 : 2200) * device.particleScale
    );
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);

    const gold1 = new THREE.Color('#D4AF37');
    const gold2 = new THREE.Color('#F7E7CE');
    const gold3 = new THREE.Color('#FFF8DC');

    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * 650;
      positions[i3 + 1] = (Math.random() - 0.5) * 520;
      positions[i3 + 2] = (Math.random() - 0.5) * 420;

      const c = i % 3 === 0 ? gold3 : i % 2 === 0 ? gold2 : gold1;
      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: device.isMobile ? 3.2 : 3.6,
      map: spriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    scene.add(points);

    let lastW = width;
    let lastH = height;
    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const unsubAdaptive = adaptivePerformance.subscribe((settings) => {
      if (settings.webglDpr !== currentDpr) {
        currentDpr = settings.webglDpr;
        renderer.setPixelRatio(currentDpr);
      }
    });

    const startTime = performance.now();
    const unsubscribe = animationScheduler.subscribe(
      (now) => {
        if (!isHeroVisibleRef.current) return;
        const elapsed = (now - startTime) * 0.001;
        if (!device.prefersReducedMotion) {
          points.rotation.y = elapsed * 0.025;
          points.rotation.x = Math.sin(elapsed * 0.15) * 0.04;
          points.position.y = Math.sin(elapsed * 0.35) * 6;
        }
        renderer.render(scene, camera);
      },
      { pauseDuringMobileScroll: true }
    );

    return () => {
      unsubscribe();
      unsubAdaptive();
      window.removeEventListener('resize', onResize);
      geometry.dispose();
      material.dispose();
      spriteTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [device]);

  return (
    <section
      ref={heroRef}
      id="hero"
      style={{
        position: 'relative',
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 'max(clamp(1.5rem, 5.5vh, 5rem), env(safe-area-inset-top))',
        paddingBottom: 'max(clamp(6.75rem, 14vh, 8.5rem), calc(env(safe-area-inset-bottom) + 6rem))',
        paddingLeft: 'max(1.25rem, env(safe-area-inset-left))',
        paddingRight: 'max(1.25rem, env(safe-area-inset-right))',
        textAlign: 'center',
        overflow: 'hidden',
      }}
    >
      {/* 3D WebGL Golden Starfield (scoped to #hero so offscreen sections have zero WebGL overdraw) */}
      <motion.div
        ref={mountRef}
        initial={{ opacity: 0 }}
        animate={{ opacity: stage >= 1 ? 1 : 0 }}
        transition={{ duration: 1.6, ease: 'easeOut' }}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          pointerEvents: 'none',
        }}
      />

      {/* Fallback radial shimmer for non-WebGL devices */}
      {!device.hasWebGL && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1,
            pointerEvents: 'none',
            background:
              'radial-gradient(circle at 50% 35%, rgba(212, 175, 55, 0.16), transparent 60%)',
          }}
        />
      )}

      {/* Subtle Volumetric Golden Light Beam (soft radial gradient without GPU blur pass) */}
      <motion.div
        initial={{ opacity: 0, scaleY: 0.4 }}
        animate={{
          opacity: stage >= 2 ? 0.72 : 0,
          scaleY: stage >= 2 ? 1 : 0.4,
        }}
        transition={{ duration: 1.8, ease: [0.22, 1, 0.36, 1] }}
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '-10%',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(560px, 98vw)',
          height: '88vh',
          background:
            'radial-gradient(ellipse at 50% 25%, rgba(247, 231, 206, 0.2) 0%, rgba(212, 175, 55, 0.11) 38%, transparent 72%)',
          zIndex: 2,
          pointerEvents: 'none',
        }}
      />

      {/* Hero Content */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          maxWidth: '920px',
          width: '100%',
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: stage >= 3 ? 1 : 0, y: stage >= 3 ? 0 : 12 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.4rem 1rem',
            borderRadius: '9999px',
            border: '1px solid rgba(212, 175, 55, 0.35)',
            background: 'rgba(18, 14, 8, 0.75)',
            color: '#F7E7CE',
            fontSize: 'clamp(0.64rem, 2.2vw, 0.72rem)',
            letterSpacing: 'clamp(0.16em, 0.5vw, 0.26em)',
            textTransform: 'uppercase',
            marginBottom: 'clamp(0.9rem, 2.5vh, 1.5rem)',
          }}
        >
          <Sparkles size={13} color="#D4AF37" />
          <span>Celebration 2027</span>
          <Sparkles size={13} color="#D4AF37" />
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, scale: 0.9, y: 24 }}
          animate={{
            opacity: stage >= 3 ? 1 : 0,
            scale: stage >= 3 ? 1 : 0.9,
            y: stage >= 3 ? 0 : 24,
          }}
          transition={{ duration: 1.15, ease: [0.16, 1, 0.3, 1] }}
          className="gold-metallic-text"
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: 'clamp(1.75rem, 7.8vw, 5.2rem)',
            lineHeight: 1.08,
            letterSpacing: 'clamp(0.06em, 0.25vw, 0.12em)',
            margin: 0,
          }}
        >
          HAPPY NEW YEAR
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, scale: 0.78, y: 18 }}
          animate={{
            opacity: stage >= 4 ? 1 : 0,
            scale: stage >= 4 ? 1 : 0.78,
            y: stage >= 4 ? 0 : 18,
          }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
          className="gold-3d-year"
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 900,
            fontSize: 'clamp(4.1rem, 20vw, 11.5rem)',
            lineHeight: 0.95,
            letterSpacing: '0.06em',
            margin: '0.15rem 0 clamp(0.75rem, 2.2vh, 1.2rem)',
            userSelect: 'none',
          }}
        >
          2027
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: stage >= 5 ? 1 : 0, y: stage >= 5 ? 0 : 16 }}
          transition={{ duration: 1.0, ease: 'easeOut' }}
        >
          <div className="gold-divider" style={{ marginBottom: 'clamp(0.85rem, 2.4vh, 1.4rem)' }} />
          <p
            className="champagne-glow"
            style={{
              fontFamily: 'var(--font-editorial)',
              fontStyle: 'italic',
              fontWeight: 500,
              fontSize: 'clamp(1.08rem, 3.8vw, 2rem)',
              color: '#F7E7CE',
              letterSpacing: '0.04em',
              margin: '0 auto clamp(0.9rem, 2.4vh, 1.6rem)',
              maxWidth: '34rem',
            }}
          >
            &ldquo;A New Chapter. Endless Possibilities.&rdquo;
          </p>

          <p
            className="no-select-interactive"
            style={{
              color: 'rgba(247, 231, 206, 0.58)',
              fontFamily: 'var(--font-sans)',
              fontSize: 'clamp(0.62rem, 2.1vw, 0.7rem)',
              letterSpacing: 'clamp(0.12em, 0.4vw, 0.2em)',
              textTransform: 'uppercase',
              margin: '0 auto 0.5rem',
            }}
          >
            Tap for fireworks • Hold for grand burst
          </p>
        </motion.div>
      </div>

      {/* Reliable Fixed Scroll Down Indicator — independent of stage, zIndex 35 above all canvases */}
      <AnimatePresence>
        {!hasScrolled && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.6, delay: 0.4, ease: 'easeOut' }}
            onClick={(e) => {
              e.stopPropagation();
              setHasScrolled(true);
              onExploreClick();
            }}
            className="no-select-interactive"
            aria-label="Scroll down to discover more"
            style={{
              position: 'fixed',
              bottom: 'max(0.85rem, env(safe-area-inset-bottom))',
              left: 0,
              right: 0,
              marginInline: 'auto',
              width: 'fit-content',
              maxWidth: 'calc(100vw - 2rem)',
              zIndex: 35,
              display: 'inline-flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.2rem',
              padding: 'clamp(0.45rem, 1.4vh, 0.6rem) clamp(1rem, 4vw, 1.4rem)',
              borderRadius: '18px',
              border: '1px solid rgba(212, 175, 55, 0.42)',
              background: 'rgba(10, 8, 5, 0.86)',
              boxShadow: '0 8px 28px rgba(0, 0, 0, 0.65), 0 0 24px rgba(212, 175, 55, 0.14)',
              cursor: 'pointer',
              textAlign: 'center',
            }}
          >
            <span
              style={{
                fontFamily: 'var(--font-sans)',
                fontSize: '0.64rem',
                fontWeight: 700,
                letterSpacing: '0.28em',
                textTransform: 'uppercase',
                color: '#D4AF37',
              }}
            >
              DISCOVER MORE
            </span>
            <span
              className="champagne-glow"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '0.86rem',
                fontWeight: 700,
                letterSpacing: '0.22em',
                textTransform: 'uppercase',
                color: '#FFF3C4',
              }}
            >
              SCROLL DOWN
            </span>
            <motion.span
              animate={device.prefersReducedMotion ? undefined : { y: [0, 5, 0] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                display: 'inline-flex',
                margin: '0.05rem 0',
                filter: 'drop-shadow(0 0 8px rgba(212, 175, 55, 0.6))',
              }}
            >
              <ChevronsDown size={22} color="#D4AF37" strokeWidth={2.2} />
            </motion.span>
            <span
              style={{
                fontFamily: 'var(--font-editorial)',
                fontStyle: 'italic',
                fontSize: '0.9rem',
                color: 'rgba(247, 231, 206, 0.86)',
                letterSpacing: '0.03em',
              }}
            >
              There&apos;s more to celebrate...
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </section>
  );
});
