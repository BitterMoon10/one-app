import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { radio } from '../../utils/radio';
import { getTheme, setTheme } from '../../utils/theme';
import RoomCanvas from './RoomCanvas';
import SpacePortal from './SpacePortal';
import RoomPanel from './RoomPanel';
import LyricsBook from './LyricsBook';
import PhotoLightbox from './PhotoLightbox';
import QuoteCard from './QuoteCard';
import SecretLetter from './SecretLetter';
import RoomEntry from './RoomEntry';
import type { RoomAction, RoomActionOrigin, RoomChannel, RoomFocusTarget, RoomPanelKind, RoomQuote, RoomChairPosition } from './types';
import '../../room.css';

const CAT_TOAST = '美短起司：今日营业结束，拒绝加班。';

const PANEL_CHANNELS: Record<RoomPanelKind, RoomChannel> = {
  about: 1,
  works: 2,
  media: 3,
  thoughts: 4,
};

const CHANNEL_PANELS: Record<1 | 2 | 4, RoomPanelKind> = {
  1: 'about',
  2: 'works',
  4: 'thoughts',
};

const KEY_ACTIONS: Record<string, RoomAction> = {
  c: 'about',
  m: 'radio',
  n: 'lyrics',
  b: 'media',
  v: 'works',
  l: 'lamp',
  z: 'zoom',
};

const KEY_FOCUS: Record<string, RoomFocusTarget> = {
  c: 'crt',
  m: 'cassette',
};

const isTypingTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  );
};

const InteractiveRoom = () => {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState(0);
  const [entryFinished, setEntryFinished] = useState(false);
  const handleEntryFinish = useCallback(() => setEntryFinished(true), []);
  const [channel, setChannel] = useState<RoomChannel>(0);
  const [panel, setPanel] = useState<RoomPanelKind | null>(null);
  const [lampOn, setLampOn] = useState(true);
  const [focusTarget, setFocusTarget] = useState<RoomFocusTarget>(null);
  const [catPulse, setCatPulse] = useState(0);
  const [loFi, setLoFi] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [catToast, setCatToast] = useState('');
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [letterOpen, setLetterOpen] = useState(false);
  const [photoViewer, setPhotoViewer] = useState<'personalPhoto' | 'catPhoto' | null>(null);
  const [quote, setQuote] = useState<RoomQuote | null>(null);
  const [radioPlaying, setRadioPlaying] = useState(radio.playing);
  const [radioTime, setRadioTime] = useState(radio.currentTime);
  const [radioIndex, setRadioIndex] = useState(radio.currentIndex);
  const [chairPosition, setChairPosition] = useState<RoomChairPosition>({ x: -0.4, z: 1.85 });
  const [sceneFailed, setSceneFailed] = useState(false);
  const [spaceOrigin, setSpaceOrigin] = useState<RoomActionOrigin | null>(null);
  const [spaceLeaving, setSpaceLeaving] = useState(false);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const catToastTimerRef = useRef<number | null>(null);

  const focusScene = useCallback(() => {
    (document.querySelector('canvas[data-room-scene]') as HTMLElement | null)?.focus({ preventScroll: true });
  }, []);
  const closeLetter = useCallback(() => {
    setLetterOpen(false);
    focusScene();
  }, [focusScene]);
  const startSpaceReturn = useCallback(() => {
    setSpaceLeaving(true);
  }, []);
  const closeSpacePortal = useCallback(() => {
    setSpaceOrigin(null);
    setSpaceLeaving(false);
    focusScene();
  }, [focusScene]);
  const handleChairMove = useCallback((position: RoomChairPosition) => {
    setChairPosition(position);
  }, []);

  useEffect(() => radio.subscribe(() => {
    setRadioPlaying(radio.playing);
    setRadioTime(radio.currentTime);
    setRadioIndex(radio.currentIndex);
  }), []);
  useEffect(() => () => radio.stop(), []);
  useEffect(
    () => () => {
      if (catToastTimerRef.current !== null) window.clearTimeout(catToastTimerRef.current);
    },
    []
  );

  const openPanel = useCallback((kind: RoomPanelKind, trigger?: HTMLElement) => {
    lastTriggerRef.current = trigger ?? null;
    setChannel(PANEL_CHANNELS[kind]);
    setPanel(kind);
  }, []);

  const closePanel = useCallback(() => {
    setPanel(null);
    setFocusTarget(null);
    setChannel(0);
    lastTriggerRef.current?.focus({ preventScroll: true });
  }, []);

  const showCatToast = useCallback(() => {
    setCatPulse((pulse) => pulse + 1);
    setCatToast(CAT_TOAST);
    if (catToastTimerRef.current !== null) window.clearTimeout(catToastTimerRef.current);
    catToastTimerRef.current = window.setTimeout(() => {
      setCatToast('');
      catToastTimerRef.current = null;
    }, 3600);
  }, []);

  const closeLyrics = useCallback(() => {
    setLyricsOpen(false);
    focusScene();
  }, [focusScene]);

  const closePhoto = useCallback(() => {
    setPhotoViewer(null);
    focusScene();
  }, [focusScene]);

  const closeQuote = useCallback(() => {
    setQuote(null);
    focusScene();
  }, [focusScene]);

  const activateAction = useCallback(
    (action: RoomAction, itemQuote?: RoomQuote, trigger?: HTMLElement, nextFocus?: RoomFocusTarget) => {
      if (action === 'blur') {
        setPanel(null);
        setFocusTarget(null);
        setChannel(0);
      } else if (action === 'cat') {
        setChannel(5);
        setPanel(null);
        showCatToast();
      } else if (action === 'radio') {
        setFocusTarget((current) => current === 'cassette' ? null : 'cassette');
        radio.toggle();
      } else if (action === 'nextTrack') {
        radio.next();
      } else if (action === 'lyrics') {
        setLyricsOpen(true);
      } else if (action === 'letter') {
        setLetterOpen(true);
      } else if (action === 'personalPhoto' || action === 'catPhoto') {
        setPhotoViewer(action);
      } else if (action === 'lamp') {
        setLampOn((on) => !on);
      } else if (action === 'zoom') {
        setFocusTarget((current) => {
          const next = current === 'crt' ? null : 'crt';
          if (next === null) setChannel(0);
          return next;
        });
      } else if (itemQuote) {
        setPanel(null);
        setChannel(3);
        setQuote(itemQuote);
      } else if (action === 'media') {
        setPanel(null);
        setChannel(3);
        setQuote({ type: 'movie', index: 0 });
      } else if (action === 'about' || action === 'works' || action === 'thoughts') {
        openPanel(action, trigger);
        if (nextFocus !== undefined) setFocusTarget(nextFocus);
      }
    },
    [openPanel, showCatToast]
  );

  const handleCanvasAction = useCallback(
    (action: RoomAction, itemQuote?: RoomQuote, origin?: RoomActionOrigin) => {
      if (action === 'space') {
        setSpaceLeaving(false);
        setSpaceOrigin(origin ?? {
          x: window.innerWidth * 0.68,
          y: window.innerHeight * 0.38,
        });
        return;
      }
      activateAction(action, itemQuote);
    },
    [activateAction]
  );

  const selectChannel = useCallback((next: Exclude<RoomChannel, 0>) => {
    if (next === 5) {
      activateAction('cat');
    } else if (next === 6) {
      setPanel(null);
      setChannel(6);
    } else if (next === 3) {
      activateAction('media');
    } else {
      openPanel(CHANNEL_PANELS[next]);
    }
  }, [activateAction, openPanel]);

  const handleSceneReady = useCallback(() => {
    setProgress(100);
    setReady(true);
  }, []);
  const handleSceneProgress = useCallback((value: number) => setProgress(value), []);
  const handleSceneError = useCallback(() => {
    setSceneFailed(true);
    setReady(false);
    setProgress(0);
    openPanel('about');
  }, [openPanel]);

  const entered = ready || sceneFailed;

  const cycleTheme = useCallback(() => {
    const current = getTheme();
    setTheme(current === 'pirate' ? 'cyber' : current === 'cyber' ? 'interactive' : 'pirate');
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!entered) return;
      if (spaceOrigin) return;
      if (event.repeat) return;
      if (lyricsOpen || photoViewer || quote || letterOpen) return;
      if (event.key === 'Escape') {
        if (panel !== null || focusTarget !== null || channel !== 0) {
          event.preventDefault();
          closePanel();
          setFocusTarget(null);
          setChannel(0);
        }
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey || isTypingTarget(event.target)) return;

      const key = event.key.toLowerCase();
      if (key === 't') {
        event.preventDefault();
        cycleTheme();
        return;
      }
      if (key === 'f') {
        event.preventDefault();
        setLoFi((enabled) => !enabled);
        return;
      }
      if (/^[1-6]$/.test(key)) {
        event.preventDefault();
        selectChannel(Number(key) as Exclude<RoomChannel, 0>);
        return;
      }
      const action = KEY_ACTIONS[key];
      if (!action) return;
      event.preventDefault();
      activateAction(action, undefined, undefined, KEY_FOCUS[key]);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [activateAction, channel, closePanel, cycleTheme, entered, focusTarget, letterOpen, lyricsOpen, panel, photoViewer, quote, selectChannel, spaceOrigin]);

  const handleWatch = () => {
    setTheme('pirate');
    navigate('/works');
  };

  return (
    <main
      className="room-shell"
      data-lo-fi={loFi}
      data-scene-failed={sceneFailed}
      data-entered={entered}
      data-ready={ready}
      data-progress={progress}
      data-channel={channel}
      data-radio-playing={radioPlaying}
      data-radio-time={radioTime}
      data-radio-index={radioIndex}
      data-chair-x={chairPosition.x}
      data-chair-z={chairPosition.z}
      data-focus-target={focusTarget ?? ''}
      data-space-portal={spaceOrigin ? 'open' : 'closed'}
      aria-label="白开水的交互书房"
    >
      <div
        className="room-scene-fallback"
        data-lamp-on={lampOn}
        data-zoomed={focusTarget === 'crt'}
        data-focus-target={focusTarget ?? ''}
        data-cat-pulse={catPulse}
        data-scene-fallback={sceneFailed}
        aria-hidden="true"
      />
      {!sceneFailed && (
        <div className="room-scene-layer">
          <RoomCanvas
            loFi={loFi}
            lampOn={lampOn}
            focusTarget={focusTarget}
            channel={channel}
            catPulse={catPulse}
            spaceActive={spaceOrigin !== null && !spaceLeaving}
            spaceOrigin={spaceOrigin}
            onAction={handleCanvasAction}
            onChairMove={handleChairMove}
            onReady={handleSceneReady}
            onProgress={handleSceneProgress}
            onError={handleSceneError}
          />
        </div>
      )}

      <header className="room-header">
        <h1 className="room-brand">.- ...</h1>
      </header>

      <RoomPanel kind={panel} onClose={closePanel} onWatch={handleWatch} />
      {quote && <QuoteCard quote={quote} onClose={closeQuote} />}
      {lyricsOpen && <LyricsBook onClose={closeLyrics} />}
      <PhotoLightbox photo={photoViewer} onClose={closePhoto} />
      {letterOpen && <SecretLetter onClose={closeLetter} />}
      {spaceOrigin && (
        <SpacePortal
          origin={spaceOrigin}
          onStartReturn={startSpaceReturn}
          onReturn={closeSpacePortal}
        />
      )}

      {focusTarget === 'cassette' && !lyricsOpen && (
        <div className="turntable-controls" role="group" aria-label="唱片播放控制">
          <button type="button" onClick={() => radio.previous()} aria-label="上一首">上一首</button>
          <button type="button" onClick={() => radio.toggle()} aria-label={radioPlaying ? '暂停' : '播放'}>
            {radioPlaying ? '暂停' : '播放'}
          </button>
          <button type="button" onClick={() => radio.next()} aria-label="下一首">下一首</button>
        </div>
      )}

      {catToast && (
        <div className="room-toast" role="status" aria-live="polite">
          {catToast}
        </div>
      )}

      <p className="room-keyboard-hint">
        1–6 频道 · C 电脑 · M 唱片机 · N 歌词本 · Z 聚焦 · L 台灯 · T 主题 · F 流畅 · Esc 返回
      </p>

      {!entryFinished && (
        <RoomEntry
          progress={progress}
          ready={ready}
          sceneFailed={sceneFailed}
          loFi={loFi}
          onFinish={handleEntryFinish}
        />
      )}
    </main>
  );
};

export default InteractiveRoom;
