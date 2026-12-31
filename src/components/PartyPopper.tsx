import { memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface PartyPopperProps {
  burstKey: number;
}

export const PartyPopper = memo(function PartyPopper({ burstKey }: PartyPopperProps) {
  return (
    <AnimatePresence>
      {burstKey > 0 && (
        <motion.div
          key={burstKey}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.0 }}
          aria-hidden="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 24,
            pointerEvents: 'none',
            overflow: 'hidden',
          }}
        >
          <motion.div
            initial={{ scale: 0.4, opacity: 0.9, x: -20, y: 20 }}
            animate={{ scale: 1.6, opacity: 0, x: 40, y: -40 }}
            transition={{ duration: 0.85, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              left: 0,
              bottom: '18%',
              width: '180px',
              height: '180px',
              background:
                'radial-gradient(circle at 10% 90%, rgba(255, 243, 196, 0.78), rgba(212, 175, 55, 0.28) 42%, transparent 72%)',
            }}
          />

          <motion.div
            initial={{ scale: 0.4, opacity: 0.9, x: 20, y: 20 }}
            animate={{ scale: 1.6, opacity: 0, x: -40, y: -40 }}
            transition={{ duration: 0.85, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              right: 0,
              bottom: '18%',
              width: '180px',
              height: '180px',
              background:
                'radial-gradient(circle at 90% 90%, rgba(255, 243, 196, 0.78), rgba(212, 175, 55, 0.28) 42%, transparent 72%)',
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
});
