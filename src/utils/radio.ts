export type RadioTrack = {
  id: 'maze' | 'island';
  title: string;
  src: string;
};

export const RADIO_TRACKS: RadioTrack[] = [
  { id: 'maze', title: '迷宫的十字路口', src: '/audio/maze-crossroads.m4a' },
  { id: 'island', title: '海岛日记', src: '/audio/island-diary.m4a' },
];

let audio: HTMLAudioElement | null = null;
let currentIndex = 0;
let playing = false;
let playRequest = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function getAudio() {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'none';
    audio.addEventListener('play', emit);
    audio.addEventListener('pause', emit);
    audio.addEventListener('ended', () => {
      playing = false;
      emit();
    });
    audio.addEventListener('timeupdate', emit);
    audio.addEventListener('error', () => {
      playing = false;
      emit();
    });
  }
  return audio;
}

function start(index: number, restart: boolean) {
  const request = ++playRequest;
  currentIndex = (index + RADIO_TRACKS.length) % RADIO_TRACKS.length;
  const element = getAudio();
  if (restart || !element.src || element.ended) {
    element.src = RADIO_TRACKS[currentIndex].src;
    element.currentTime = 0;
  }
  playing = true;
  element.play().catch(() => {
    if (request === playRequest) {
      playing = false;
      emit();
    }
  });
  emit();
}

export const radio = {
  playTrack(index = currentIndex) {
    start(index, true);
  },
  resume() {
    start(currentIndex, false);
  },
  toggle() {
    if (playing) this.pause();
    else this.resume();
  },
  pause() {
    playRequest += 1;
    getAudio().pause();
    playing = false;
    emit();
  },
  stop() {
    playRequest += 1;
    const element = getAudio();
    element.pause();
    element.currentTime = 0;
    playing = false;
    emit();
  },
  next() {
    this.playTrack(currentIndex + 1);
  },
  previous() {
    this.playTrack(currentIndex - 1);
  },
  get playing() {
    return playing;
  },
  get currentTrack() {
    return RADIO_TRACKS[currentIndex];
  },
  get currentIndex() {
    return currentIndex;
  },
  get currentTime() {
    return audio?.currentTime ?? 0;
  },
  get paused() {
    return audio?.paused ?? true;
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    listener();
    return () => {
      listeners.delete(listener);
    };
  },
};
