let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtor = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtor) return null;
    audioCtx = new AudioCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'square',
  gainPeak = 0.04,
  delaySec = 0,
  endFreq?: number,
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playSfx(
  kind: 'step' | 'open' | 'talk' | 'save' | 'anomaly' | 'close',
  enabled: boolean,
) {
  if (!enabled) return;
  switch (kind) {
    case 'step':
      playTone(170, 0.04, 'triangle', 0.018, 0, 110);
      break;
    case 'open':
      playTone(440, 0.06, 'square', 0.028, 0);
      playTone(660, 0.09, 'square', 0.028, 0.055);
      break;
    case 'talk':
      playTone(520, 0.05, 'triangle', 0.035, 0, 610);
      break;
    case 'save':
      playTone(523.25, 0.08, 'triangle', 0.04, 0);
      playTone(659.25, 0.08, 'triangle', 0.04, 0.07);
      playTone(783.99, 0.14, 'triangle', 0.045, 0.14);
      break;
    case 'anomaly':
      playTone(280, 0.06, 'sawtooth', 0.022, 0, 190);
      playTone(410, 0.05, 'square', 0.018, 0.065, 260);
      playTone(320, 0.09, 'sawtooth', 0.02, 0.12, 480);
      break;
    case 'close':
      playTone(360, 0.05, 'triangle', 0.025, 0, 240);
      break;
  }
}
