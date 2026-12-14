import { useEffect, useRef, useState } from 'react';

type RoomEntryProps = {
  progress: number;
  ready: boolean;
  sceneFailed: boolean;
  loFi: boolean;
  onFinish: () => void;
};

const MORSE_SYMBOLS = ['.', '-', ' ', '.', '.', '.'];
// 点短、划长、字母间留白：模拟发报逐字敲出的节奏
const STEP_DELAYS = [320, 560, 380, 240, 240, 240];
const MIN_DISPLAY_MS = 2700;
const FADE_OUT_MS = 780;
const TOTAL_TYPING_MS = STEP_DELAYS.reduce((sum, value) => sum + value, 0);

export default function RoomEntry({ progress, ready, sceneFailed, loFi, onFinish }: RoomEntryProps) {
  const [typedCount, setTypedCount] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const timersRef = useRef<number[]>([]);
  const onFinishRef = useRef(onFinish);
  const readyRef = useRef(ready || sceneFailed);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    readyRef.current = ready || sceneFailed;
  }, [ready, sceneFailed]);

  useEffect(() => {
    const timers = timersRef.current;
    const startedAt = performance.now();

    const scheduleFadeOut = () => {
      const elapsed = performance.now() - startedAt;
      const typingLeft = loFi ? 0 : TOTAL_TYPING_MS + 260 - elapsed;
      const minLeft = (loFi ? 500 : MIN_DISPLAY_MS) - elapsed;
      const wait = Math.max(0, typingLeft, minLeft);
      timers.push(window.setTimeout(() => {
        setLeaving(true);
        timers.push(window.setTimeout(() => onFinishRef.current(), loFi ? 80 : FADE_OUT_MS));
      }, wait));
    };

    if (!loFi) {
      let cumulative = 0;
      STEP_DELAYS.forEach((delay, index) => {
        cumulative += delay;
        timers.push(window.setTimeout(() => setTypedCount(index + 1), cumulative));
      });
    }

    const poll = window.setInterval(() => {
      if (!readyRef.current) return;
      window.clearInterval(poll);
      scheduleFadeOut();
    }, 80);
    if (readyRef.current) {
      window.clearInterval(poll);
      scheduleFadeOut();
    }

    return () => {
      window.clearInterval(poll);
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.length = 0;
    };
  }, [loFi]);

  const typedText = loFi ? MORSE_SYMBOLS.join('') : MORSE_SYMBOLS.slice(0, typedCount).join('');
  const typingDone = loFi || typedCount >= MORSE_SYMBOLS.length;

  return (
    <section
      className="room-entry"
      data-entered={leaving}
      data-ready={ready}
      data-typed-count={typedCount}
      aria-label="进入书房"
    >
      <div className="room-entry-card">
        <h2 className="room-entry-brand" aria-label=".- ...">
          <span aria-hidden="true">{typedText || '\u00a0'}</span>
        </h2>
        <div className="room-entry-meter">
          <div
            className="room-entry-progress"
            role="progressbar"
            aria-label="书房资产加载进度"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <span style={{ transform: `scaleX(${progress / 100})` }} />
          </div>
          <output className="room-entry-percent" aria-live="polite">{progress}%</output>
        </div>
        <p className="room-entry-status" role="status">
          {sceneFailed ? '当前设备无法启动 WebGL，已直接打开可读资料。' : ready && typingDone ? '信号已就绪' : '正在连接书房信号'}
        </p>
      </div>
    </section>
  );
}
