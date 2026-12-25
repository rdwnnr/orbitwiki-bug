// Generative retro dreamcore space ambient soundtrack using Web Audio API.
// Lush VHS-warbled pads, cosmic air shimmer, and floating echoed celesta chimes.

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let noiseSource: AudioBufferSourceNode | null = null;
let chordTimer: number | null = null;
let chimeTimer: number | null = null;
let activeOscs: OscillatorNode[] = [];
let playing = false;
let chordIndex = 0;

// Soul-soothing nostalgic dreamcore progression (Fmaj9 -> Em7 -> Dm9 -> Cmaj9)
const CHORDS: Array<{root: number; pad: number[]; chime: number[]}> = [
  {
    // Fmaj9
    root: 87.31, // F2
    pad: [174.61, 220.0, 261.63, 329.63, 392.0],
    chime: [523.25, 659.25, 783.99, 880.0, 1046.5],
  },
  {
    // Em7
    root: 82.41, // E2
    pad: [164.81, 196.0, 246.94, 293.66, 392.0],
    chime: [493.88, 587.33, 659.25, 783.99, 987.77],
  },
  {
    // Dm9
    root: 73.42, // D2
    pad: [146.83, 220.0, 261.63, 329.63, 349.23],
    chime: [440.0, 523.25, 659.25, 698.46, 880.0],
  },
  {
    // Cmaj9
    root: 65.41, // C2
    pad: [130.81, 196.0, 246.94, 293.66, 329.63],
    chime: [392.0, 493.88, 587.33, 659.25, 783.99],
  },
];

function ensureAudio(): {ctx: AudioContext; master: GainNode} | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  if (!masterGain) {
    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.connect(ctx.destination);
  }
  return {ctx, master: masterGain};
}

function createDelayBus(audio: AudioContext, dest: AudioNode): AudioNode {
  const input = audio.createGain();
  input.gain.value = 0.85;

  const dry = audio.createGain();
  dry.gain.value = 0.72;
  input.connect(dry);
  dry.connect(dest);

  // Dual cosmic echo taps (380ms & 590ms) with warm retro low-pass roll-off
  const delayA = audio.createDelay(1.5);
  delayA.delayTime.value = 0.38;
  const delayB = audio.createDelay(1.5);
  delayB.delayTime.value = 0.59;

  const fbA = audio.createGain();
  fbA.gain.value = 0.42;
  const fbB = audio.createGain();
  fbB.gain.value = 0.38;

  const toneFilter = audio.createBiquadFilter();
  toneFilter.type = 'lowpass';
  toneFilter.frequency.value = 1450;

  const wet = audio.createGain();
  wet.gain.value = 0.46;

  input.connect(delayA);
  input.connect(delayB);
  delayA.connect(toneFilter);
  delayB.connect(toneFilter);
  toneFilter.connect(wet);
  wet.connect(dest);

  // Gentle cross-feedback for spacious dreamcore tail
  delayA.connect(fbA);
  fbA.connect(delayB);
  delayB.connect(fbB);
  fbB.connect(delayA);

  return input;
}

function startSpaceAir(audio: AudioContext, dest: AudioNode) {
  const len = audio.sampleRate * 3;
  const buffer = audio.createBuffer(1, len, audio.sampleRate);
  const data = buffer.getChannelData(0);
  // Soft pink-ish cosmic air noise
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    data[i] = (b0 + b1 + b2 + white * 0.01) * 0.35;
  }

  const src = audio.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 620;
  filter.Q.value = 0.6;

  const airGain = audio.createGain();
  airGain.gain.value = 0.022;

  src.connect(filter);
  filter.connect(airGain);
  airGain.connect(dest);
  src.start();
  noiseSource = src;
}

function playPadChord(audio: AudioContext, bus: AudioNode, chord: (typeof CHORDS)[number]) {
  const now = audio.currentTime;
  const chordDur = 8.4; // Overlapping 7.4s schedule for seamless breath

  // Warm retro tape filter
  const lpf = audio.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.setValueAtTime(340, now);
  lpf.frequency.exponentialRampToValueAtTime(880, now + chordDur * 0.45);
  lpf.frequency.exponentialRampToValueAtTime(320, now + chordDur);

  const chordGain = audio.createGain();
  chordGain.gain.setValueAtTime(0.0001, now);
  chordGain.gain.linearRampToValueAtTime(0.11, now + 2.1);
  chordGain.gain.linearRampToValueAtTime(0.085, now + chordDur - 2.4);
  chordGain.gain.exponentialRampToValueAtTime(0.0001, now + chordDur);

  lpf.connect(chordGain);
  chordGain.connect(bus);

  // Subtle slow VHS wow/flutter LFO
  const lfo = audio.createOscillator();
  const lfoDepth = audio.createGain();
  lfo.type = 'sine';
  lfo.frequency.value = 0.32;
  lfoDepth.gain.value = 2.6; // subtle detune wobble in cents
  lfo.connect(lfoDepth);
  lfo.start(now);
  lfo.stop(now + chordDur + 0.1);
  activeOscs.push(lfo);

  // Deep warm sub-root drone
  const sub = audio.createOscillator();
  const subGain = audio.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(chord.root, now);
  subGain.gain.value = 0.42;
  sub.connect(subGain);
  subGain.connect(lpf);
  sub.start(now);
  sub.stop(now + chordDur + 0.1);
  activeOscs.push(sub);

  // Detuned triangle/sine dreamcore pad voices
  chord.pad.forEach((freq, idx) => {
    const osc = audio.createOscillator();
    osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.detune.value = (idx % 2 === 0 ? -5.5 : 5.5) + (Math.random() * 2 - 1);
    lfoDepth.connect(osc.detune);

    const vg = audio.createGain();
    vg.gain.value = idx === 0 ? 0.24 : 0.16;

    osc.connect(vg);
    vg.connect(lpf);
    osc.start(now);
    osc.stop(now + chordDur + 0.1);
    activeOscs.push(osc);
  });

  // Prune finished oscillator references
  if (activeOscs.length > 60) {
    activeOscs = activeOscs.slice(-30);
  }
}

function playDreamChime(audio: AudioContext, bus: AudioNode, chord: (typeof CHORDS)[number]) {
  const now = audio.currentTime;
  const freq = chord.chime[Math.floor(Math.random() * chord.chime.length)];
  const dur = 3.2;

  const osc = audio.createOscillator();
  const overtone = audio.createOscillator();
  const gain = audio.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  osc.detune.value = (Math.random() - 0.5) * 6;

  overtone.type = 'triangle';
  overtone.frequency.setValueAtTime(freq * 2, now);
  const ovGain = audio.createGain();
  ovGain.gain.value = 0.08;

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.052, now + 0.035);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.connect(gain);
  overtone.connect(ovGain);
  ovGain.connect(gain);
  gain.connect(bus);

  osc.start(now);
  overtone.start(now);
  osc.stop(now + dur + 0.1);
  overtone.stop(now + dur + 0.1);
}

export function startDreamcoreMusic(): boolean {
  if (playing) return true;
  const env = ensureAudio();
  if (!env) return false;
  const {ctx: audio, master} = env;

  playing = true;
  const now = audio.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
  master.gain.linearRampToValueAtTime(0.42, now + 1.4);

  const bus = createDelayBus(audio, master);
  startSpaceAir(audio, master);

  const triggerChord = () => {
    if (!playing) return;
    const chord = CHORDS[chordIndex % CHORDS.length];
    playPadChord(audio, bus, chord);
    chordIndex = (chordIndex + 1) % CHORDS.length;
  };

  triggerChord();
  chordTimer = window.setInterval(triggerChord, 7400);

  const scheduleNextChime = () => {
    if (!playing) return;
    const chord = CHORDS[(chordIndex - 1 + CHORDS.length) % CHORDS.length];
    playDreamChime(audio, bus, chord);
    const delayMs = 1700 + Math.random() * 2100;
    chimeTimer = window.setTimeout(scheduleNextChime, delayMs);
  };
  chimeTimer = window.setTimeout(scheduleNextChime, 950);

  return true;
}

export function stopDreamcoreMusic(): void {
  if (!playing) return;
  playing = false;

  if (chordTimer !== null) {
    window.clearInterval(chordTimer);
    chordTimer = null;
  }
  if (chimeTimer !== null) {
    window.clearTimeout(chimeTimer);
    chimeTimer = null;
  }
  if (noiseSource) {
    try {
      noiseSource.stop();
    } catch {
      // already stopped
    }
    noiseSource = null;
  }

  if (ctx && masterGain) {
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
  }

  const toStop = activeOscs;
  activeOscs = [];
  window.setTimeout(() => {
    toStop.forEach((osc) => {
      try {
        osc.stop();
      } catch {
        // ignore
      }
    });
  }, 750);
}

export function isDreamcorePlaying(): boolean {
  return playing;
}
