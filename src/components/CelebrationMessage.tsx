import { memo } from 'react';
import { motion } from 'framer-motion';

const STAGGERED_LINES = [
  'NEW BEGINNINGS.',
  'NEW DREAMS.',
  'NEW ADVENTURES.',
  'NEW MEMORIES.',
];

export const CelebrationMessage = memo(function CelebrationMessage() {
  return (
    <section
      id="story"
      style={{
        position: 'relative',
        zIndex: 10,
        paddingTop: 'clamp(3.25rem, 8vh, 5rem)',
        paddingBottom: 'clamp(3.25rem, 8vh, 5rem)',
        paddingLeft: 'max(1.25rem, env(safe-area-inset-left))',
        paddingRight: 'max(1.25rem, env(safe-area-inset-right))',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
      }}
    >
      <div style={{ maxWidth: '780px', width: '100%' }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'clamp(1.4rem, 4vw, 2.2rem)',
            marginBottom: '3.2rem',
          }}
        >
          {STAGGERED_LINES.map((line, index) => (
            <motion.div
              key={line}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.5 }}
              transition={{
                duration: 0.85,
                delay: index * 0.14,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="gold-metallic-text"
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: 'clamp(1.22rem, 5.2vw, 3.1rem)',
                letterSpacing: 'clamp(0.05em, 0.2vw, 0.1em)',
                lineHeight: 1.2,
              }}
            >
              {line}
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 1.0, delay: 0.25, ease: 'easeOut' }}
        >
          <div className="gold-divider" style={{ marginBottom: '2rem' }} />
          <p
            className="champagne-glow"
            style={{
              fontFamily: 'var(--font-editorial)',
              fontStyle: 'italic',
              fontWeight: 500,
              fontSize: 'clamp(1.3rem, 4.3vw, 2.05rem)',
              lineHeight: 1.6,
              color: '#F7E7CE',
              maxWidth: '40rem',
              margin: '0 auto',
            }}
          >
            &ldquo;May every sunrise bring new hope, every challenge make you
            stronger, and every moment give you something beautiful to
            remember.&rdquo;
          </p>
        </motion.div>
      </div>
    </section>
  );
});
