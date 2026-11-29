// Neon Rooftop Rumble — sound.
// Every effect is synthesized with WebAudio: no audio files, no network.
// The context is created on the first user gesture (a click or key press),
// because browsers block audio before that. If audio is unavailable the
// game still plays; every call here is guarded.
let ctx = null;
let muted = false;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { ctx = null; }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch { /* sound is decoration; never break the game */ }
}

function noise(dur, vol, lowpass) {
  if (!ctx || muted) return;
  try {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start();
  } catch { /* ignore */ }
}

export const sfx = {
  swing() { noise(0.08, 0.12, 1800); },
  hit() { tone(180, 0.12, 'square', 0.25, 60); noise(0.1, 0.3, 900); },
  block() { tone(900, 0.06, 'square', 0.15, 500); noise(0.05, 0.15, 3000); },
  jump() { tone(300, 0.12, 'sine', 0.12, 520); },
  bolt() { tone(700, 0.25, 'sawtooth', 0.18, 120); noise(0.2, 0.12, 2400); },
  denied() { tone(140, 0.09, 'square', 0.15, 110); },
  ko() { tone(90, 0.7, 'sawtooth', 0.3, 40); noise(0.5, 0.35, 500); },
  bell() { tone(880, 0.5, 'sine', 0.25); tone(1320, 0.4, 'sine', 0.12); },
  round() { tone(660, 0.15, 'square', 0.2); tone(990, 0.2, 'square', 0.2); },
};
