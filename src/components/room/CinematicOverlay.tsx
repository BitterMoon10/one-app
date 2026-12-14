import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useDialogFocusTrap } from './useDialogFocusTrap';

type CinematicOverlayProps = {
  kind: 'about' | 'lyrics' | 'quote';
  label: string;
  children: ReactNode;
  onClose: () => void;
  onAdvance?: () => void;
  panel?: string;
  className?: string;
  quoteType?: 'movie' | 'book';
  quoteIndex?: number;
};

const CinematicOverlay = ({
  kind,
  label,
  children,
  onClose,
  onAdvance,
  panel,
  className = '',
  quoteType,
  quoteIndex,
}: CinematicOverlayProps) => {
  const rootRef = useDialogFocusTrap(true, onClose);

  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true });
  }, [rootRef]);

  return (
    <div
      ref={rootRef}
      className={`cinematic-overlay ${className}`}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      data-cinematic={kind}
      data-room-panel={panel}
      data-quote-type={quoteType}
      data-quote-index={quoteIndex}
      tabIndex={0}
      onClick={onClose}
    >
      <div className="cinematic-letterbox cinematic-letterbox-top" aria-hidden="true" />
      <section
        className="cinematic-center room-panel-content"
        onClick={(event) => {
          event.stopPropagation();
          if (kind === 'lyrics') onAdvance?.();
          else onClose();
        }}
      >
        {children}
      </section>
      <div className="cinematic-letterbox cinematic-letterbox-bottom" aria-hidden="true" />
    </div>
  );
};

export default CinematicOverlay;
