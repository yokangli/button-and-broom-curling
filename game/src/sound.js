// sound.js — tiny generated sound effects (WebAudio, no audio files):
// stone clicks scaled by impact, a soft delivery whoosh, brush noise while
// sweeping, and a short chime when an end is scored. M toggles mute.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() { muted = !muted; return muted; }
export const isMuted = () => muted;

/** Granite-on-granite click; harder hits are louder and brighter. */
export function stoneClick(impact) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(900 + Math.min(900, impact * 2.2), t);
  osc.frequency.exponentialRampToValueAtTime(320, t + 0.07);
  gain.gain.setValueAtTime(Math.min(0.5, 0.08 + impact / 500), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.1);
}

/** Filtered noise burst: delivery slide and sweeping brush. */
export function noiseBurst(duration, volume, freq) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const gain = ctx.createGain(); gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

export const deliverySound = () => noiseBurst(0.5, 0.12, 500);
export const sweepSound = () => noiseBurst(0.16, 0.05, 2400);

/** Two-note chime for a scored end. */
export function scoreChime() {
  if (muted || !ensure()) return;
  [660, 880].forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.14;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.4);
  });
}
