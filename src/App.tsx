import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Instagram } from 'lucide-react';
import { adaptivePerformance } from './utils/AdaptivePerformanceEngine';
import { soundEngine } from './audio/SoundEngine';
import { FireworksEngine, FireworksHandle } from './components/FireworksEngine';
import { ConfettiSystem, ConfettiHandle } from './components/ConfettiSystem';
import { PartyPopper } from './components/PartyPopper';
import { MusicController } from './components/MusicController';
import { HeroExperience } from './components/HeroExperience';
import { PersonalizedGreeting } from './components/PersonalizedGreeting';
import { CelebrationMessage } from './components/CelebrationMessage';
import { FinalCelebration } from './components/FinalCelebration';

export function App() {
  const device = useMemo(() => adaptivePerformance.getProfile(), []);

  const fireworksRef = useRef<FireworksHandle | null>(null);
  const confettiRef = useRef<ConfettiHandle | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const finaleTriggeredRef = useRef(false);

  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [popperBurstKey, setPopperBurstKey] = useState(0);
  const [celebratedCount, setCelebratedCount] = useState(0);
  const [isFinaleActive, setIsFinaleActive] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  useEffect(() => {
    const unlockAudio = () => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
    window.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleToggleMusic = useCallback(() => {
    const playing = soundEngine.toggleMusic();
    setIsMusicPlaying(playing);
  }, []);

  const handleOpeningSalvo = useCallback(() => {
    fireworksRef.current?.launchOpeningSalvo();
  }, []);

  const handleFirstMajorCelebration = useCallback(() => {
    fireworksRef.current?.launchFirstMajorCelebration();
    confettiRef.current?.fireCannons();
    setPopperBurstKey((k) => k + 1);
  }, []);

  const handleCelebrate = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playCelebrationFanfare();
    fireworksRef.current?.launchGrandCelebration();
    confettiRef.current?.fireCannons();
    confettiRef.current?.burstCenter();
    setPopperBurstKey((k) => k + 1);
    setCelebratedCount((c) => c + 1);
    showToast('🎆 Happy New Year 2027! Let the celebration shine!');
    if (!soundEngine.getMusicState().playing) {
      window.setTimeout(() => {
        const started = soundEngine.startMusic();
        setIsMusicPlaying(started);
      }, 45);
    }
  }, [showToast]);

  const handleEnterFinale = useCallback((inView: boolean) => {
    setIsFinaleActive(inView);
    if (inView && !finaleTriggeredRef.current) {
      finaleTriggeredRef.current = true;
      fireworksRef.current?.launchFinaleShow();
    }
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, a')) return;

      soundEngine.unlock();
      longPressTriggeredRef.current = false;
      const clientX = e.clientX;
      const clientY = e.clientY;

      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }

      longPressTimerRef.current = window.setTimeout(() => {
        longPressTriggeredRef.current = true;
        fireworksRef.current?.launchAt(clientX, clientY, {
          shape: 'megaChrysanthemum',
          scale: 1.45,
          withSound: true,
        });
        confettiRef.current?.burstCenter();
        showToast('✨ Grand Golden Burst!');
      }, 450);
    },
    [showToast]
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, a')) return;

    if (!longPressTriggeredRef.current) {
      fireworksRef.current?.launchAt(e.clientX, e.clientY, {
        scale: 0.8 + Math.random() * 0.2,
        withSound: true,
      });
    }
  }, []);

  const handlePointerCancel = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const handleExploreClick = useCallback(() => {
    const el = document.getElementById('greeting');
    el?.scrollIntoView({ behavior: device.prefersReducedMotion ? 'auto' : 'smooth' });
  }, [device.prefersReducedMotion]);

  const handleReplayFireworks = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playCelebrationFanfare();
    fireworksRef.current?.launchFinaleShow();
    confettiRef.current?.fireCannons();
    setPopperBurstKey((k) => k + 1);
    showToast('🎆 Launching Grand Finale Fireworks!');
  }, [showToast]);

  return (
    <div
      className="celebration-surface"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      style={{
        position: 'relative',
        minHeight: '100dvh',
        backgroundColor: '#050505',
        overflowX: 'hidden',
        cursor: 'crosshair',
      }}
    >
      {/* Background & Particle Engines */}
      <FireworksEngine
        ref={fireworksRef}
        device={device}
        intensityMultiplier={isFinaleActive ? 1.6 : 1}
      />
      <ConfettiSystem ref={confettiRef} device={device} continuousRain={isFinaleActive} />
      <PartyPopper burstKey={popperBurstKey} />

      {/* Combined Gold Light Reflection & Cinematic Vignette */}
      <div className="cinematic-vignette" aria-hidden="true" />

      {/* Floating Audio Controller */}
      <MusicController isPlaying={isMusicPlaying} onToggle={handleToggleMusic} />

      {/* Floating Celebration Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            key={toastMessage}
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.3 }}
            role="status"
            aria-live="polite"
            style={{
              position: 'fixed',
              bottom: 'max(1.25rem, env(safe-area-inset-bottom))',
              left: 0,
              right: 0,
              marginInline: 'auto',
              width: 'fit-content',
              zIndex: 60,
              padding: '0.75rem 1.35rem',
              borderRadius: '9999px',
              border: '1px solid rgba(212, 175, 55, 0.55)',
              background: 'rgba(10, 8, 5, 0.94)',
              color: '#FFF3C4',
              fontFamily: 'var(--font-sans)',
              fontSize: '0.84rem',
              fontWeight: 500,
              letterSpacing: '0.02em',
              whiteSpace: 'nowrap',
              maxWidth: 'calc(100vw - 2rem)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.72)',
              pointerEvents: 'none',
            }}
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Universal Narrative Experience */}
      <main style={{ position: 'relative', zIndex: 10 }}>
        <HeroExperience
          device={device}
          onOpeningSalvo={handleOpeningSalvo}
          onExploreClick={handleExploreClick}
        />

        <PersonalizedGreeting
          celebratedCount={celebratedCount}
          onCelebrate={handleCelebrate}
          onFirstView={handleFirstMajorCelebration}
        />

        <CelebrationMessage />

        <FinalCelebration
          onEnterFinale={handleEnterFinale}
          onReplayFireworks={handleReplayFireworks}
        />
      </main>

      <footer
        style={{
          position: 'relative',
          zIndex: 30,
          display: 'flex',
          justifyContent: 'center',
          padding: '2.25rem 1rem max(2.5rem, env(safe-area-inset-bottom))',
        }}
      >
        <a
          href="https://www.instagram.com/axhiqueee/"
          target="_blank"
          rel="noopener noreferrer"
          className="instagram-credit"
          aria-label="@axhiqueee on Instagram"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <Instagram size={14} strokeWidth={1.75} />
          <span>@axhiqueee</span>
        </a>
      </footer>
    </div>
  );
}

export default App;
