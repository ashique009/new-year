import { memo } from 'react';
import { motion } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';

interface MusicControllerProps {
  isPlaying: boolean;
  onToggle: () => void;
}

export const MusicController = memo(function MusicController({
  isPlaying,
  onToggle,
}: MusicControllerProps) {
  return (
    <div
      style={{
        position: 'fixed',
        top: 'max(1rem, env(safe-area-inset-top))',
        right: 'max(1rem, env(safe-area-inset-right))',
        zIndex: 50,
      }}
    >
      <div style={{ position: 'relative', display: 'inline-flex' }}>
        {isPlaying && (
          <span
            aria-hidden="true"
            className="music-pulse-ring"
            style={{
              position: 'absolute',
              inset: -4,
              borderRadius: '9999px',
              border: '1px solid rgba(212, 175, 55, 0.55)',
              pointerEvents: 'none',
            }}
          />
        )}
        <motion.button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          whileTap={{ scale: 0.94 }}
          aria-label={isPlaying ? 'Mute celebration music' : 'Play celebration music'}
          aria-pressed={isPlaying}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.55rem',
            padding: '0.6rem 1rem',
            borderRadius: '9999px',
            border: '1px solid rgba(212, 175, 55, 0.45)',
            background: 'rgba(10, 8, 5, 0.92)',
            color: '#F7E7CE',
            fontFamily: 'var(--font-sans)',
            fontSize: '0.75rem',
            fontWeight: 600,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            cursor: 'pointer',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.55)',
            touchAction: 'manipulation',
            userSelect: 'none',
            WebkitUserSelect: 'none',
          }}
        >
          {isPlaying ? (
            <Volume2 size={16} color="#D4AF37" />
          ) : (
            <VolumeX size={16} color="rgba(247, 231, 206, 0.65)" />
          )}

          <span>{isPlaying ? 'Sound On' : 'Sound Off'}</span>

          {/* GPU-only scaleY equalizer bars (zero layout recalculation) */}
          <span
            aria-hidden="true"
            style={{
              display: 'inline-flex',
              alignItems: 'flex-end',
              gap: '2px',
              height: '12px',
              marginLeft: '2px',
            }}
          >
            {[0, 1, 2].map((bar) => (
              <motion.span
                key={bar}
                animate={
                  isPlaying
                    ? { scaleY: [0.3, 1, 0.45, 0.85, 0.3] }
                    : { scaleY: 0.25 }
                }
                transition={
                  isPlaying
                    ? {
                        duration: 0.9 + bar * 0.2,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }
                    : { duration: 0.2 }
                }
                style={{
                  width: '2.5px',
                  height: '12px',
                  transformOrigin: 'bottom',
                  borderRadius: '2px',
                  backgroundColor: isPlaying
                    ? '#D4AF37'
                    : 'rgba(247, 231, 206, 0.35)',
                }}
              />
            ))}
          </span>
        </motion.button>
      </div>
    </div>
  );
});
