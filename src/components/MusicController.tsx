import { memo } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

interface MusicControllerProps {
  isSoundOn: boolean;
  onToggle: () => void;
}

export const MusicController = memo(function MusicController({
  isSoundOn,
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
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        aria-label={isSoundOn ? 'Mute sound effects' : 'Enable sound effects'}
        aria-pressed={isSoundOn}
        className="no-select-interactive"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.58rem 0.95rem',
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
          transition: 'transform 0.15s ease, border-color 0.2s ease',
        }}
      >
        {isSoundOn ? (
          <Volume2 size={16} color="#D4AF37" />
        ) : (
          <VolumeX size={16} color="rgba(247, 231, 206, 0.65)" />
        )}
        <span>{isSoundOn ? 'Sound On' : 'Sound Off'}</span>
      </button>
    </div>
  );
});
