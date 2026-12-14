import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { createDeepSpaceScene } from './deepSpaceScene';
import { createSpacePiano } from './spacePiano';
import { createSpaceBurst } from './spaceBurst';
import type { RoomActionOrigin } from './types';

type SpacePortalProps = {
  origin: RoomActionOrigin;
  onStartReturn: () => void;
  onReturn: () => void;
};

const INPUT_ARM_DELAY_MS = 1500;
const EXIT_DURATION_MS = 1300;
const DOUBLE_TAP_MS = 280;

export default function SpacePortal({ origin, onStartReturn, onReturn }: SpacePortalProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const spaceHostRef = useRef<HTMLDivElement | null>(null);
  const pianoRef = useRef<ReturnType<typeof createSpacePiano> | null>(null);
  const burstRef = useRef<ReturnType<typeof createSpaceBurst> | null>(null);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const mountedAtRef = useRef(0);
  const closingRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const [closing, setClosing] = useState(false);

  const requestReturn = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    onStartReturn();

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      onReturn();
      return;
    }
    exitTimerRef.current = window.setTimeout(onReturn, EXIT_DURATION_MS);
  }, [onReturn, onStartReturn]);

  useEffect(() => {
    const host = spaceHostRef.current;
    const root = rootRef.current;
    if (!host || !root) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scene = createDeepSpaceScene(host, { reducedMotion });
    const piano = createSpacePiano();
    const burst = createSpaceBurst(root, reducedMotion);
    pianoRef.current = piano;
    burstRef.current = burst;
    return () => {
      pianoRef.current = null;
      burstRef.current = null;
      burst.dispose();
      piano.dispose();
      scene.dispose();
    };
  }, []);

  useEffect(() => {
    mountedAtRef.current = performance.now();
    rootRef.current?.focus({ preventScroll: true });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      requestReturn();
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
    };
  }, [requestReturn]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0 || closingRef.current) return;
    pointerDownRef.current = { x: event.clientX, y: event.clientY };
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0 || closingRef.current) return;
    const start = pointerDownRef.current;
    pointerDownRef.current = null;
    if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12) return;
    if (mountedAtRef.current === 0 || performance.now() - mountedAtRef.current < INPUT_ARM_DELAY_MS) return;

    const now = performance.now();
    const lastTap = lastTapRef.current;
    lastTapRef.current = { time: now, x: event.clientX, y: event.clientY };
    if (lastTap && now - lastTap.time < DOUBLE_TAP_MS && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 36) {
      lastTapRef.current = null;
      requestReturn();
      return;
    }

    const xNorm = event.clientX / Math.max(window.innerWidth, 1);
    const { noteIndex, hue } = pianoRef.current?.play(xNorm) ?? { noteIndex: 0, hue: 210 };
    burstRef.current?.burst(event.clientX, event.clientY, hue, noteIndex);
  };

  const portalStyle = {
    '--space-origin-x': `${origin.x}px`,
    '--space-origin-y': `${origin.y}px`,
  } as CSSProperties;

  return (
    <div
      ref={rootRef}
      className="space-portal"
      data-space-portal="open"
      data-closing={closing}
      role="dialog"
      aria-modal="true"
      aria-label="太空钢琴彩蛋，点击或触摸星空弹奏音符，双击或按 Escape 返回书房"
      tabIndex={-1}
      style={portalStyle}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      <div ref={spaceHostRef} className="space-webgl-host" data-space-renderer="webgl-3d" aria-hidden="true" />
      <div className="space-portal-flash" aria-hidden="true" />
      <div className="space-portal-vignette" aria-hidden="true" />
    </div>
  );
}
