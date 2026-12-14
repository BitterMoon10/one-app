const PENTATONIC_MIDI = [48, 50, 52, 55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];

const NOTE_HUES = [210, 224, 198, 44, 32, 262, 286, 188, 205, 48, 38, 268, 292, 200, 218, 46];

export type SpacePianoController = {
  play: (xNorm: number) => { noteIndex: number; hue: number };
  getPlayedCount: () => number;
  dispose: () => void;
};

function createReverbImpulse(context: AudioContext) {
  const duration = 2.4;
  const length = Math.floor(context.sampleRate * duration);
  const impulse = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      const t = i / length;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2) * 0.5;
    }
  }
  return impulse;
}

export function createSpacePiano(): SpacePianoController {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let reverb: ConvolverNode | null = null;
  let compressor: DynamicsCompressorNode | null = null;
  let playedCount = 0;

  const ensureContext = () => {
    if (context) return context;
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
    compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.ratio.value = 4;
    master = context.createGain();
    master.gain.value = 0.65;
    reverb = context.createConvolver();
    reverb.buffer = createReverbImpulse(context);
    const wet = context.createGain();
    wet.gain.value = 0.36;
    master.connect(compressor);
    master.connect(reverb);
    reverb.connect(wet);
    wet.connect(compressor);
    compressor.connect(context.destination);
    return context;
  };

  const play = (xNorm: number) => {
    const clamped = Math.min(0.999, Math.max(0, xNorm));
    const noteIndex = Math.floor(clamped * PENTATONIC_MIDI.length);
    const midi = PENTATONIC_MIDI[noteIndex];
    const hue = NOTE_HUES[noteIndex];
    playedCount += 1;

    const ctx = ensureContext();
    if (!ctx || !master) return { noteIndex, hue };
    if (ctx.state === 'suspended') void ctx.resume();

    const now = ctx.currentTime;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const decay = 1.7 + (84 - midi) * 0.028;

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(0.34, now + 0.005);
    voiceGain.gain.exponentialRampToValueAtTime(0.12, now + 0.18);
    voiceGain.gain.exponentialRampToValueAtTime(0.0008, now + decay);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(7200, freq * 9), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(600, freq * 2.2), now + decay);
    filter.Q.value = 0.6;

    voiceGain.connect(filter);
    filter.connect(master);

    [-2.5, 0, 2.5].forEach((cents, index) => {
      const osc = ctx.createOscillator();
      osc.type = index === 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(cents, now);
      const stringGain = ctx.createGain();
      stringGain.gain.value = index === 1 ? 0.55 : 0.28;
      osc.connect(stringGain);
      stringGain.connect(voiceGain);
      osc.start(now);
      osc.stop(now + decay + 0.05);
    });

    [
      { ratio: 2, gain: 0.2, length: decay * 0.55 },
      { ratio: 3, gain: 0.08, length: decay * 0.3 },
      { ratio: 4.02, gain: 0.045, length: 0.22 },
    ].forEach((partial) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * partial.ratio, now);
      const partialGain = ctx.createGain();
      partialGain.gain.setValueAtTime(partial.gain, now);
      partialGain.gain.exponentialRampToValueAtTime(0.0005, now + partial.length);
      osc.connect(partialGain);
      partialGain.connect(voiceGain);
      osc.start(now);
      osc.stop(now + partial.length + 0.05);
    });

    return { noteIndex, hue };
  };

  return {
    play,
    getPlayedCount: () => playedCount,
    dispose: () => {
      if (context) {
        void context.close();
        context = null;
        master = null;
        reverb = null;
        compressor = null;
      }
    },
  };
}
