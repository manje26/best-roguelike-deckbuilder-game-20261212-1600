// Synthesised sound for Cinder Atlas — no audio files, everything is
// WebAudio oscillators and filtered noise, created lazily on the first
// user gesture (browser autoplay rules) and mutable with M.
//
// The palette: parchment-and-ember. Card plays are soft paper swishes with
// a pitched pluck, hits are low thuds with a noise crack, Block is a wooden
// knock, Cinder is a hiss, and a slow two-oscillator drone in D minor sits
// under exploration, rising in combat. A tiny generative lute line picks
// notes from a D-minor pentatonic scale so no two minutes sound identical.

let ctx = null;
let master = null;
let muted = false;
let droneNodes = null;
let luteTimer = null;
let mood = 'map';

const SCALE = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46]; // D F G A C D F

function ensure() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startDrone();
  startLute();
  return true;
}

function tone(freq, dur, type = 'sine', gain = 0.18, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, filterFreq, gain = 0.15, type = 'lowpass', delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

function startDrone() {
  const g = ctx.createGain();
  g.gain.value = 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const a = ctx.createOscillator();
  a.type = 'sawtooth';
  a.frequency.value = 73.42; // D2
  const b = ctx.createOscillator();
  b.type = 'sawtooth';
  b.frequency.value = 110; // A2
  b.detune.value = 4;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 140;
  lfo.connect(lfoGain).connect(filter.frequency);
  a.connect(filter);
  b.connect(filter);
  filter.connect(g).connect(master);
  a.start(); b.start(); lfo.start();
  droneNodes = { gain: g, filter };
}

function startLute() {
  const step = () => {
    if (!muted && ctx && Math.random() < (mood === 'combat' ? 0.75 : 0.45)) {
      const note = SCALE[Math.floor(Math.random() * SCALE.length)];
      tone(note, 1.4, 'triangle', mood === 'combat' ? 0.05 : 0.07);
      if (Math.random() < 0.3) tone(note * 2, 0.9, 'sine', 0.025, null, 0.18);
    }
    luteTimer = setTimeout(step, mood === 'combat' ? 620 : 1150);
  };
  step();
}

export const audio = {
  unlock() { ensure(); },
  toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  },
  get muted() { return muted; },
  setMood(next) {
    mood = next;
    if (droneNodes) {
      droneNodes.filter.frequency.linearRampToValueAtTime(
        next === 'combat' ? 760 : 420, ctx.currentTime + 1.2);
      droneNodes.gain.gain.linearRampToValueAtTime(
        next === 'combat' ? 0.05 : 0.035, ctx.currentTime + 1.2);
    }
  },
  click() { if (ensure()) tone(660, 0.07, 'triangle', 0.08); },
  hover() { if (ctx) tone(880, 0.04, 'sine', 0.02); },
  card() {
    if (!ensure()) return;
    noise(0.16, 2600, 0.1, 'bandpass');
    tone(SCALE[Math.floor(Math.random() * 4)], 0.35, 'triangle', 0.09);
  },
  hit(big = false) {
    if (!ensure()) return;
    noise(0.18, big ? 500 : 900, big ? 0.3 : 0.2);
    tone(big ? 70 : 105, 0.25, 'sine', 0.28, 42);
  },
  block() {
    if (!ensure()) return;
    tone(190, 0.12, 'square', 0.07, 120);
    noise(0.08, 1400, 0.08, 'bandpass');
  },
  hurt() {
    if (!ensure()) return;
    tone(220, 0.3, 'sawtooth', 0.12, 110);
    noise(0.2, 700, 0.14);
  },
  cinder() { if (ensure()) noise(0.45, 3800, 0.07, 'highpass'); },
  heal() {
    if (!ensure()) return;
    tone(523.25, 0.5, 'sine', 0.1);
    tone(783.99, 0.7, 'sine', 0.09, null, 0.12);
  },
  gold() {
    if (!ensure()) return;
    tone(1318.5, 0.18, 'triangle', 0.1);
    tone(1760, 0.3, 'triangle', 0.09, null, 0.07);
  },
  relic() {
    if (!ensure()) return;
    [440, 554.37, 659.25, 880].forEach((f, i) => tone(f, 0.8, 'triangle', 0.1, null, i * 0.11));
  },
  potion() {
    if (!ensure()) return;
    tone(392, 0.25, 'sine', 0.12, 784);
    noise(0.2, 2000, 0.05, 'bandpass', 0.05);
  },
  turn() { if (ensure()) tone(329.63, 0.2, 'triangle', 0.09); },
  victory() {
    if (!ensure()) return;
    [293.66, 440, 587.33, 880].forEach((f, i) => tone(f, 1.1, 'triangle', 0.12, null, i * 0.14));
  },
  defeat() {
    if (!ensure()) return;
    [440, 349.23, 293.66, 146.83].forEach((f, i) => tone(f, 1.4, 'sawtooth', 0.07, f * 0.94, i * 0.22));
  },
  travel() {
    if (!ensure()) return;
    noise(0.5, 600, 0.06, 'bandpass');
    tone(196, 0.6, 'triangle', 0.08, 293.66);
  },
};
