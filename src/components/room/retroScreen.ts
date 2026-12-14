import * as THREE from 'three';
import type { RoomChannel } from './types';

const ABOUT_CODE = [
  'const me = {',
  '  name: "Bai Kai Shui",',
  '  role: "Infra Engineer",',
  '  work: "Outsourcing work to AI",',
  '  personality: "INFP + Libra",',
  '  cat: "American Shorthair",',
  '  loves: ["sports", "movies", "games"],',
  '  relationship: "One chapter, over three years",',
  '};',
  '',
  '// We can be windows to each other\'s worlds.',
];

const CHANNEL_CODE: Record<RoomChannel, string[]> = {
  0: ABOUT_CODE,
  1: ABOUT_CODE,
  2: [
    'const films = [',
    '  { title: "one day", status: "watch now" },',
    '  { title: "one life", status: "casting" },',
    '];',
  ],
  3: [
    'const favorites = {',
    '  movies: ["Once Upon a Time in America", "Interstellar"],',
    '  books: ["Love in the Time of Cholera",',
    '    "The Catcher in the Rye", "The Little Prince"],',
    '};',
  ],
  4: [
    'const thoughts = [',
    '  "A life with regrets can be complete",',
    '  "Accept hardship, reject hardship narratives",',
    '  "We are all survivors of this world",',
    '];',
  ],
  5: [
    'const cat = {',
    '  breed: "American Shorthair",',
    '  status: "Off duty. No overtime today.",',
    '};',
  ],
  6: ['NO SIGNAL'],
};

export function createRetroComputerScreen() {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D context is unavailable');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  // white phosphor on black glass: no neon colors anywhere.
  const WHITE = '#ffffff';
  const BLACK = '#000000';
  let channel: RoomChannel = 1;
  let startedAt: number | null = null;
  let lastDraw = -Infinity;

  const draw = (time: number, force = false) => {
    if (startedAt === null) startedAt = time;
    const lines = CHANNEL_CODE[channel] ?? ABOUT_CODE;
    const lineDuration = lines.map((line) => line.length * 35 + (line ? 220 : 80));
    const totalDuration = lineDuration.reduce((sum, value) => sum + value, 0);
    let elapsed = Math.max(0, time - startedAt);
    const typingDone = elapsed > totalDuration + 200;
    if (!force && time - lastDraw < (typingDone ? 125 : 45)) return;
    lastDraw = time;
    if (elapsed > totalDuration + 4500) {
      startedAt = time;
      elapsed = 0;
    }

    context.fillStyle = BLACK;
    context.fillRect(0, 0, canvas.width, canvas.height);

    // Deterministic monochrome static, reseeded only on animation frames.
    let seed = Math.floor(elapsed / 45) + channel * 7919;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let index = 0; index < 190; index += 1) {
      const alpha = 0.025 + random() * 0.18;
      context.fillStyle = `rgba(255,255,255,${alpha})`;
      const size = random() > 0.82 ? 2 : 1;
      context.fillRect(random() * 960, random() * 540, size, size);
    }

    context.fillStyle = WHITE;
    context.textAlign = 'left';
    context.font = '18px ui-monospace, SFMono-Regular, Consolas, monospace';
    context.fillText(`C:\\> run channel_${channel}.ts`, 38, 40);
    context.fillRect(38, 55, 884, 1);

    let remaining = elapsed;
    let y = 96;
    lines.forEach((line, index) => {
      const duration = lineDuration[index];
      const visible = remaining >= duration
        ? line
        : line.slice(0, Math.max(0, Math.floor(remaining / 35)));
      context.fillStyle = WHITE;
      context.font = `${index === 0 ? '700 ' : ''}22px ui-monospace, SFMono-Regular, Consolas, monospace`;
      context.fillText(visible, 42, y);
      remaining -= duration;
      y += line.length > 48 ? 36 : 34;
    });

    // Independent lower-right indicator: it keeps blinking after typing completes.
    const indicator = Math.floor(elapsed / 500) % 2 === 0 ? '.-' : '...';
    context.textAlign = 'right';
    context.font = '700 24px ui-monospace, SFMono-Regular, Consolas, monospace';
    context.fillStyle = WHITE;
    context.fillText(indicator, 918, 514);
    texture.needsUpdate = true;
  };

  draw(0, true);
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: 0xffffff,
    emissiveIntensity: 0.72,
    roughness: 0.32,
    metalness: 0,
  });
  const setChannel = (next: RoomChannel) => {
    if (channel === next) return;
    channel = next;
    startedAt = null;
    draw(performance.now(), true);
  };
  return { material, update: draw, setChannel };
}
