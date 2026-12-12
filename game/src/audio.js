// Tiny procedural audio: parchment-and-brass blips, no audio files.
// The context is created lazily on the first user gesture, as browsers demand.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
  return ctx;
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo) {
  if (muted || !ensureAudio()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  step() { tone(210 + Math.random() * 40, 0.05, "triangle", 0.015); },
  shard() { tone(880, 0.16, "sine", 0.06); setTimeout(() => tone(1318, 0.22, "sine", 0.05), 70); },
  gateOpen() { tone(523, 0.3, "triangle", 0.07, 1046); },
  locked() { tone(196, 0.18, "square", 0.035); setTimeout(() => tone(147, 0.22, "square", 0.03), 90); },
  caught() { tone(220, 0.35, "sawtooth", 0.05, 110); },
  dash() { tone(400, 0.14, "sine", 0.04, 900); },
  pulse() { tone(660, 0.4, "sine", 0.045, 990); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, "triangle", 0.06), i * 110)); },
  lose() { [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.34, "triangle", 0.055), i * 140)); },
};
