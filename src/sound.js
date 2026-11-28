// Tiny sound helper (no audio files needed). Browsers need one click before sound can play,
// so the projector screen has a "Sound" button.
let ctx = null;
let enabled = false;

export function enableSound() {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume();
    enabled = true;
    beep(660, 0.12);
  } catch (e) { /* sound is optional */ }
}
export const soundOn = () => enabled;

function beep(freq = 880, dur = 0.15, type = 'sine', vol = 0.2) {
  if (!enabled || !ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.value = vol;
  o.connect(g);
  g.connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + dur);
}

export const tickBeep = () => beep(880, 0.08);
export const endBeep = () => beep(300, 0.6, 'sawtooth', 0.15);
export const buzzBeep = () => beep(520, 0.4, 'square', 0.15);
export const goodBeep = () => { beep(660, 0.15); setTimeout(() => beep(990, 0.25), 150); };
export const badBeep = () => beep(200, 0.5, 'sawtooth', 0.15);
