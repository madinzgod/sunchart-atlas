// Procedural atlas audio: brass compass ticks, parchment steps, sun-shard
// chimes and wraith snarls, all synthesised — the game ships no audio files
// and makes no network request. The AudioContext is born on the first user
// gesture, as browsers require, and M mutes the whole desk.

let audioCtx = null;
let deskMuted = false;

export function ensureAudio() {
  if (!audioCtx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (Ctor) audioCtx = new Ctor();
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

export function toggleMute() {
  deskMuted = !deskMuted;
  return deskMuted;
}

export function isMuted() {
  return deskMuted;
}

// One shaped note: pitch may glide (gate opening, dash whoosh, wraith drop).
function brassNote(freq, seconds, wave, volume, glideTo) {
  if (deskMuted || !ensureAudio()) return;
  const start = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const amp = audioCtx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, start);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, start + seconds);
  amp.gain.setValueAtTime(volume, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(audioCtx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function arpeggio(notes, wave, volume, gapMs) {
  notes.forEach((freq, i) => {
    setTimeout(() => brassNote(freq, 0.3, wave, volume), i * gapMs);
  });
}

export const sfx = {
  step() { brassNote(205 + Math.random() * 45, 0.05, "triangle", 0.014); },
  shard() { arpeggio([880, 1174, 1568], "sine", 0.05, 65); },
  gateOpen() { brassNote(523, 0.34, "triangle", 0.07, 1046); },
  locked() { arpeggio([196, 147], "square", 0.032, 95); },
  caught() { brassNote(233, 0.38, "sawtooth", 0.05, 104); },
  dash() { brassNote(392, 0.15, "sine", 0.04, 920); },
  pulse() { brassNote(659, 0.42, "sine", 0.042, 988); },
  win() { arpeggio([523, 659, 784, 1046, 1318], "triangle", 0.06, 105); },
  lose() { arpeggio([392, 330, 262, 196], "triangle", 0.055, 145); },
};
