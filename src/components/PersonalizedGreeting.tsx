import { memo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, PartyPopper as PartyIcon } from 'lucide-react';

interface PersonalizedGreetingProps {
  celebratedCount: number;
  onCelebrate: () => void;
  onFirstView?: () => void;
}

export const PersonalizedGreeting = memo(function PersonalizedGreeting({
  celebratedCount,
  onCelebrate,
  onFirstView,
}: PersonalizedGreetingProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const triggeredRef = useRef(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || !onFirstView || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !triggeredRef.current) {
          triggeredRef.current = true;
          onFirstView();
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [onFirstView]);

  return (
    <section
      ref={sectionRef}
      id="greeting"
      style={{
        position: 'relative',
        zIndex: 10,
        paddingTop: 'clamp(3rem, 7vh, 4.5rem)',
        paddingBottom: 'clamp(3rem, 7vh, 4.5rem)',
        paddingLeft: 'max(1.25rem, env(safe-area-inset-left))',
        paddingRight: 'max(1.25rem, env(safe-area-inset-right))',
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 36 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="luxury-card"
        style={{
          maxWidth: '700px',
          width: '100%',
          borderRadius: '28px',
          padding: 'clamp(1.85rem, 5.5vw, 3.8rem) clamp(1.15rem, 5vw, 3.2rem)',
          textAlign: 'center',
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, delay: 0.1 }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            color: '#D4AF37',
            fontSize: '0.72rem',
            letterSpacing: '0.26em',
            textTransform: 'uppercase',
            marginBottom: '1.25rem',
          }}
        >
          <Sparkles size={14} />
          <span>2027 Wishes</span>
          <Sparkles size={14} />
        </motion.div>

        <p
          className="champagne-glow"
          style={{
            fontFamily: 'var(--font-editorial)',
            fontStyle: 'italic',
            fontWeight: 500,
            fontSize: 'clamp(1.35rem, 4.3vw, 2rem)',
            lineHeight: 1.55,
            color: '#F7E7CE',
            margin: '0 auto 1.8rem',
            maxWidth: '36rem',
          }}
        >
          &ldquo;May this New Year bring you endless happiness, beautiful
          memories, unexpected opportunities and countless reasons to
          smile.&rdquo;
        </p>

        <div className="gold-divider" style={{ marginBottom: '2.1rem' }} />

        <div>
          <motion.button
            type="button"
            className="celebrate-btn"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={(e) => {
              e.stopPropagation();
              onCelebrate();
            }}
          >
            <PartyIcon size={20} strokeWidth={2.2} />
            <span>LET&apos;S CELEBRATE!</span>
          </motion.button>
        </div>

        <AnimatePresence mode="wait">
          {celebratedCount > 0 && (
            <motion.div
              key={celebratedCount}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
              style={{
                marginTop: '1.75rem',
                padding: '0.95rem 1.25rem',
                borderRadius: '16px',
                border: '1px solid rgba(212, 175, 55, 0.4)',
                background: 'rgba(212, 175, 55, 0.1)',
                color: '#FFF3C4',
                fontFamily: 'var(--font-editorial)',
                fontSize: 'clamp(1.05rem, 3.4vw, 1.3rem)',
                letterSpacing: '0.03em',
              }}
            >
              ✨ Cheers to 2027! May every single moment shine brighter than
              gold. ✨
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </section>
  );
});
