// Tideworks Yard — every sound is synthesized with WebAudio. Nothing is
// loaded from a file, so the game stays silent until the player first
// touches it, and stays quiet in headless runs too.

let ctx = null;
let enabled = true;
let noiseBuffer = null;

export function initSound() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const len = Math.floor(ctx.sampleRate * 0.5);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  } catch (err) {
    ctx = null;
  }
}

export function setSoundEnabled(on) {
  enabled = on;
}

export function soundEnabled() {
  return enabled;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || !enabled) return;
  try {
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch (err) { /* a failed blip never breaks the game */ }
}

function noise(dur, gain, filterFreq) {
  if (!ctx || !enabled || !noiseBuffer) return;
  try {
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  } catch (err) { /* a failed blip never breaks the game */ }
}

export function playClick() {
  tone(660, 0.06, 'sine', 0.12);
}

export function playThud(strength) {
  const s = Math.min(1, strength);
  noise(0.12, 0.10 + s * 0.20, 300);
  tone(90, 0.12, 'sine', 0.10 + s * 0.15, 55);
}

export function playCrack() {
  noise(0.18, 0.30, 2400);
  tone(180, 0.10, 'square', 0.10, 70);
}

export function playPop() {
  tone(520, 0.09, 'sine', 0.18, 940);
}

export function playSplash() {
  noise(0.35, 0.22, 900);
  tone(300, 0.25, 'sine', 0.08, 120);
}

export function playChime() {
  tone(523, 0.35, 'sine', 0.16);
  setTimeout(() => tone(784, 0.4, 'sine', 0.16), 110);
  setTimeout(() => tone(1046, 0.5, 'sine', 0.14), 230);
}

export function playFanfare() {
  const notes = [523, 659, 784, 1046];
  notes.forEach((n, i) => setTimeout(() => tone(n, 0.45, 'triangle', 0.18), i * 130));
}
