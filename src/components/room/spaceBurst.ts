type Spark = {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  size: number;
  hue: number;
  born: number;
  life: number;
};

type Shockwave = {
  x: number;
  y: number;
  hue: number;
  born: number;
  life: number;
};

type FloatingNote = {
  x: number;
  y: number;
  glyph: string;
  hue: number;
  born: number;
  life: number;
  sway: number;
};

type Flash = {
  x: number;
  y: number;
  hue: number;
  born: number;
};

const NOTE_GLYPHS = ['♪', '♫', '♩', '♬'];

export type SpaceBurstController = {
  burst: (x: number, y: number, hue: number, noteIndex: number) => void;
  getBurstCount: () => number;
  dispose: () => void;
};

export function createSpaceBurst(host: HTMLElement, reducedMotion = false): SpaceBurstController {
  const canvas = document.createElement('canvas');
  canvas.className = 'space-burst-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);
  const context = canvas.getContext('2d');

  let width = 1;
  let height = 1;
  let dpr = 1;
  let frameId: number | null = null;
  let disposed = false;
  let burstCount = 0;
  let sparks: Spark[] = [];
  let shockwaves: Shockwave[] = [];
  let notes: FloatingNote[] = [];
  let flashes: Flash[] = [];

  const resize = () => {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  };

  let lastDrawAt = 0;

  const draw = (now: number) => {
    frameId = null;
    if (disposed || !context) return;
    const dt = lastDrawAt === 0 ? 0.016 : Math.min(0.05, Math.max(0.001, (now - lastDrawAt) / 1000));
    lastDrawAt = now;

    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = 'lighter';

    flashes = flashes.filter((flash) => now - flash.born < 460);
    flashes.forEach((flash) => {
      const t = Math.min(1, Math.max(0, (now - flash.born) / 460));
      const radius = Math.max(1, 20 + (1 - Math.pow(1 - t, 3)) * 105);
      const alpha = Math.pow(1 - t, 2);
      const grad = context.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, radius);
      grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      grad.addColorStop(0.22, `hsla(${flash.hue}, 95%, 78%, ${alpha * 0.7})`);
      grad.addColorStop(1, `hsla(${flash.hue}, 90%, 60%, 0)`);
      context.fillStyle = grad;
      context.beginPath();
      context.arc(flash.x, flash.y, radius, 0, Math.PI * 2);
      context.fill();
    });

    shockwaves = shockwaves.filter((wave) => now - wave.born < wave.life);
    shockwaves.forEach((wave) => {
      if (now < wave.born) return;
      const t = Math.min(1, Math.max(0, (now - wave.born) / wave.life));
      const ease = 1 - Math.pow(1 - t, 3);
      const radius = Math.max(1, 8 + ease * 190);
      const alpha = (1 - t) * 0.7;
      context.strokeStyle = `hsla(${wave.hue}, 92%, 82%, ${alpha})`;
      context.lineWidth = 2 * (1 - t) + 0.5;
      context.beginPath();
      context.arc(wave.x, wave.y, radius, 0, Math.PI * 2);
      context.stroke();
    });

    const damping = Math.pow(0.12, dt);
    sparks = sparks.filter((spark) => now - spark.born < spark.life);
    sparks.forEach((spark) => {
      const t = Math.min(1, Math.max(0, (now - spark.born) / spark.life));
      spark.px = spark.x;
      spark.py = spark.y;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vx *= damping;
      spark.vy *= damping;
      const alpha = Math.pow(1 - t, 1.4);
      context.strokeStyle = `hsla(${spark.hue}, 95%, ${82 - t * 18}%, ${alpha})`;
      context.lineWidth = spark.size * (1 - t * 0.45);
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(spark.x - spark.vx * 0.045, spark.y - spark.vy * 0.045);
      context.lineTo(spark.x, spark.y);
      context.stroke();

      context.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      context.beginPath();
      context.arc(spark.x, spark.y, Math.max(0.6, spark.size * 0.65 * (1 - t)), 0, Math.PI * 2);
      context.fill();
    });

    notes = notes.filter((note) => now - note.born < note.life);
    notes.forEach((note) => {
      const t = Math.min(1, Math.max(0, (now - note.born) / note.life));
      const rise = 1 - Math.pow(1 - t, 2);
      const alpha = Math.min(1, t < 0.08 ? t / 0.08 : Math.pow(1 - (t - 0.08) / 0.92, 1.3));
      const scale = t < 0.14 ? 0.6 + (t / 0.14) * 0.65 : 1.25 - (t - 0.14) * 0.2;
      const x = note.x + Math.sin(t * 4 + note.sway) * 14;
      const y = note.y - rise * 92;
      context.save();
      context.translate(x, y);
      context.scale(scale, scale);
      context.rotate(Math.sin(t * 3 + note.sway) * 0.18);
      context.font = '52px "Apple Symbols", "Segoe UI Symbol", "Noto Music", serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.shadowColor = `hsla(${note.hue}, 100%, 75%, ${alpha})`;
      context.shadowBlur = 26;
      context.fillStyle = `rgba(250, 252, 255, ${alpha})`;
      context.fillText(note.glyph, 0, 0);
      context.restore();
    });

    if (sparks.length || shockwaves.length || notes.length || flashes.length) {
      frameId = window.requestAnimationFrame(draw);
    } else {
      lastDrawAt = 0;
    }
  };

  const burst = (x: number, y: number, hue: number, noteIndex: number) => {
    burstCount += 1;
    const now = performance.now();
    canvas.dataset.bursts = String(burstCount);

    if (reducedMotion) {
      notes.push({
        x, y,
        glyph: NOTE_GLYPHS[noteIndex % NOTE_GLYPHS.length],
        hue,
        born: now,
        life: 800,
        sway: noteIndex,
      });
      if (frameId === null) frameId = window.requestAnimationFrame(draw);
      return;
    }

    flashes.push({ x, y, hue, born: now });
    shockwaves.push({ x, y, hue, born: now, life: 760 });
    shockwaves.push({ x, y, hue: (hue + 28) % 360, born: now + 80, life: 920 });

    const count = 68;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const ray = i % 5 === 0;
      const speed = ray ? 420 + Math.random() * 280 : 90 + Math.random() * 320;
      sparks.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: ray ? 2.4 : 1.3 + Math.random() * 1.6,
        hue: (hue + (Math.random() - 0.5) * 40 + 360) % 360,
        born: now,
        life: 850 + Math.random() * 900,
      });
    }

    notes.push({
      x,
      y: y - 10,
      glyph: NOTE_GLYPHS[noteIndex % NOTE_GLYPHS.length],
      hue,
      born: now,
      life: 1750,
      sway: noteIndex * 0.7,
    });

    if (sparks.length > 700) sparks = sparks.slice(sparks.length - 700);
    if (frameId === null) frameId = window.requestAnimationFrame(draw);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  return {
    burst,
    getBurstCount: () => burstCount,
    dispose: () => {
      disposed = true;
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      observer.disconnect();
      canvas.remove();
    },
  };
}
