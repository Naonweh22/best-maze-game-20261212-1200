// Synthesised WebAudio: lantern crackle steps, brass keys, gate groans, wraith sighs.
// No audio files, nothing loads over the network.
let ctx = null, master = null;
export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  } catch { ctx = null; }
}
function tone(freq, dur, type = 'sine', vol = 0.5, slide = 0, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}
export const sfx = {
  step() { tone(140 + Math.random() * 40, 0.06, 'triangle', 0.10, -60); },
  bump() { tone(82, 0.10, 'square', 0.12, -30); },
  chalk() { tone(1900, 0.05, 'sawtooth', 0.05, -900); },
  key() { tone(880, 0.14, 'sine', 0.4); tone(1318, 0.22, 'sine', 0.35, 0, 0.09); },
  gem() { tone(1568, 0.12, 'sine', 0.32); tone(2093, 0.2, 'sine', 0.28, 0, 0.07); },
  gate() { tone(98, 0.7, 'sawtooth', 0.30, 55); tone(196, 0.6, 'triangle', 0.22, 40, 0.08); },
  locked() { tone(220, 0.12, 'square', 0.18, -70); tone(220, 0.12, 'square', 0.18, -70, 0.16); },
  wraith() { tone(620, 0.8, 'sine', 0.34, -430); tone(466, 0.8, 'sine', 0.2, -300, 0.05); },
  exit() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.36, 0, i * 0.13)); },
  win() { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.7, 'triangle', 0.36, 0, i * 0.15)); },
};
