import { memo, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';

interface FinalCelebrationProps {
  onEnterFinale: (inView: boolean) => void;
  onReplayFireworks: () => void;
}

export const FinalCelebration = memo(function FinalCelebration({
  onEnterFinale,
  onReplayFireworks,
}: FinalCelebrationProps) {
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        onEnterFinale(entry.isIntersecting);
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [onEnterFinale]);

  return (
    <section
      ref={sectionRef}
      id="finale"
      style={{
        position: 'relative',
        zIndex: 10,
        minHeight: '92dvh',
        paddingTop: 'clamp(3.5rem, 8vh, 5rem)',
        paddingBottom: 'clamp(4rem, 9vh, 6rem)',
        paddingLeft: 'max(1.25rem, env(safe-area-inset-left))',
        paddingRight: 'max(1.25rem, env(safe-area-inset-right))',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
      }}
    >
      {/* Warm golden backdrop aura (soft radial gradient without GPU blur pass) */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: '12% 8%',
          background:
            'radial-gradient(circle at 50% 50%, rgba(212, 175, 55, 0.13), transparent 68%)',
          pointerEvents: 'none',
          zIndex: -1,
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 34 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 1.0, ease: [0.16, 1, 0.3, 1] }}
        style={{ maxWidth: '780px', width: '100%' }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            color: '#D4AF37',
            fontSize: '0.72rem',
            letterSpacing: '0.28em',
            textTransform: 'uppercase',
            marginBottom: '1.2rem',
          }}
        >
          <Sparkles size={14} />
          <span>Grand Finale</span>
          <Sparkles size={14} />
        </div>

        <h2
          className="gold-3d-year"
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 900,
            fontSize: 'clamp(1.75rem, 7.6vw, 4.7rem)',
            lineHeight: 1.12,
            letterSpacing: 'clamp(0.05em, 0.2vw, 0.09em)',
            margin: '0 0 2rem',
          }}
        >
          HAPPY NEW YEAR 2027
        </h2>

        <p
          className="champagne-glow"
          style={{
            fontFamily: 'var(--font-editorial)',
            fontStyle: 'italic',
            fontSize: 'clamp(1.3rem, 4.2vw, 1.95rem)',
            color: '#F7E7CE',
            margin: '0 auto 2.2rem',
            maxWidth: '38rem',
            lineHeight: 1.55,
          }}
        >
          &ldquo;Here&apos;s to a year filled with happiness, success, love and
          unforgettable moments.&rdquo;
        </p>

        <div className="gold-divider" style={{ marginBottom: '2.2rem' }} />

        <motion.button
          type="button"
          className="secondary-gold-btn"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          onClick={(e) => {
            e.stopPropagation();
            onReplayFireworks();
          }}
        >
          <span>Launch More Fireworks ✨</span>
        </motion.button>
      </motion.div>
    </section>
  );
});
