import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, MouseEvent as ReactMouseEvent } from 'react';
import { LETTER_CONTENT, LETTER_PASSCODE } from './letterContent';

type SecretLetterProps = {
  onClose: () => void;
};

export default function SecretLetter({ onClose }: SecretLetterProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const errorTimerRef = useRef<number | null>(null);
  const unlockTimerRef = useRef<number | null>(null);
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    if (!unlocked) inputRef.current?.focus({ preventScroll: true });
  }, [unlocked]);

  useEffect(() => {
    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }
      if (!unlocked && event.key === 'Backspace' && document.activeElement !== inputRef.current) {
        setDigits((current) => current.slice(0, -1));
      }
    };
    window.addEventListener('keydown', handleWindowKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleWindowKeyDown, true);
      if (errorTimerRef.current !== null) window.clearTimeout(errorTimerRef.current);
      if (unlockTimerRef.current !== null) window.clearTimeout(unlockTimerRef.current);
    };
  }, [onClose, unlocked]);

  const commitDigits = (next: string) => {
    setDigits(next);
    if (next.length !== LETTER_PASSCODE.length) return;
    if (next === LETTER_PASSCODE) {
      unlockTimerRef.current = window.setTimeout(() => setUnlocked(true), 220);
    } else {
      setError(true);
      errorTimerRef.current = window.setTimeout(() => {
        setDigits('');
        setError(false);
        inputRef.current?.focus({ preventScroll: true });
      }, 520);
    }
  };

  const handleInput = (event: ChangeEvent<HTMLInputElement>) => {
    if (error) return;
    const next = event.target.value.replace(/\D/g, '').slice(0, LETTER_PASSCODE.length);
    commitDigits(next);
  };

  const stopPropagation = (event: ReactMouseEvent) => {
    event.stopPropagation();
  };

  return (
    <div
      className="cinematic-overlay letter-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={unlocked ? '一封写给你的信' : '输入信封密码'}
      data-letter-state={unlocked ? 'open' : 'locked'}
      tabIndex={-1}
      onClick={onClose}
    >
      {!unlocked ? (
        <section
          className={`letter-lock ${error ? 'is-shaking' : ''}`}
          data-letter-error={error}
          onClick={(event) => {
            stopPropagation(event);
            inputRef.current?.focus({ preventScroll: true });
          }}
        >
          <div className="letter-envelope-flap" aria-hidden="true" />
          <div className="letter-envelope-frame" aria-hidden="true" />
          <div className="letter-lock-content">
            <p className="letter-kicker"><span>PRIVATE LETTER</span></p>
            <h2>To You</h2>
            <p className="letter-lock-hint">输入四位数字密码 · 拆封阅览</p>

            <div className="letter-code-field">
              <input
                ref={inputRef}
                className="letter-code-input"
                type="tel"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={4}
                value={digits}
                onChange={handleInput}
                aria-label="四位数字密码"
                data-letter-input="true"
                autoFocus
              />
              <div className="letter-code-slots" aria-live="polite">
                {Array.from({ length: LETTER_PASSCODE.length }, (_, index) => (
                  <span
                    key={index}
                    className={`letter-code-slot ${digits.length === index && !error ? 'is-active' : ''}`}
                    data-filled={index < digits.length}
                  >
                    {digits[index] ?? ''}
                  </span>
                ))}
              </div>
            </div>
            <p className="letter-error" role="status">
              {error ? '密码不对，请再试一次' : '\u00a0'}
            </p>
          </div>
          <div className="letter-wax-seal" aria-hidden="true">
            <span>封</span>
          </div>
        </section>
      ) : (
        <section className="letter-stage" onClick={stopPropagation}>
          <article className="letter-paper" data-letter-paper="true">
            <div className="letter-paper-border" aria-hidden="true" />
            <div className="letter-paper-fold" aria-hidden="true" />
            <header className="letter-letterhead" aria-hidden="true">
              <span className="letter-monogram">B</span>
              <span className="letter-letterhead-rule" />
              <span className="letter-letterhead-meta">A PERSONAL LETTER</span>
            </header>
            <div className="letter-body">
              {LETTER_CONTENT.map((paragraph, index) => (
                <p key={index} className={paragraph === '... ...' ? 'letter-placeholder' : ''}>
                  {paragraph}
                </p>
              ))}
            </div>
          </article>
          <p className="letter-close-note">轻点信纸外任意处合上</p>
        </section>
      )}
    </div>
  );
}
