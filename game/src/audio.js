// Original synthesized yard sounds. Nothing is fetched and nothing plays before a gesture.

let context = null;
let noise = null;
let hum = null;
let humGain = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function setMuted(next) {
  muted = next;
  if (humGain) humGain.gain.value = 0;
}

export function unlockAudio() {
  const ac = audio();
  if (ac && ac.state === 'suspended') ac.resume();
  return ac;
}

export function playNoise(kind) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  if (kind === 'place') blip(ac, 210, 0.07, 'triangle', 0.05);
  else if (kind === 'joint') blip(ac, 520, 0.05, 'square', 0.03);
  else if (kind === 'break') crunch(ac, 0.16, 0.08);
  else if (kind === 'clear') {
    blip(ac, 392, 0.12, 'sine', 0.05);
    blip(ac, 494, 0.14, 'sine', 0.05, 0.08);
    blip(ac, 587, 0.18, 'sine', 0.05, 0.16);
  } else if (kind === 'full') blip(ac, 140, 0.1, 'sawtooth', 0.03);
}

export function playImpact(mag) {
  if (muted || mag < 160) return;
  const ac = audio();
  if (!ac) return;
  crunch(ac, 0.08, Math.min(0.06, mag / 9000));
  blip(ac, 90 + Math.min(180, mag / 8), 0.07, 'triangle', 0.03);
}

export function setEmberHum(on) {
  if (muted || !audio()) {
    if (humGain) humGain.gain.value = 0;
    return;
  }
  ensureHum();
  humGain.gain.value = on ? 0.018 : 0;
}

function audio() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!context) context = new AC();
  return context;
}

function blip(ac, freq, dur, type, gain, delay = 0) {
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(amp);
  amp.connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function crunch(ac, dur, gain) {
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 380;
  const amp = ac.createGain();
  const t = ac.currentTime;
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(amp);
  amp.connect(ac.destination);
  src.start(t);
  src.stop(t + dur);
}

function noiseBuffer(ac) {
  if (noise) return noise;
  const length = Math.floor(ac.sampleRate * 0.2);
  noise = ac.createBuffer(1, length, ac.sampleRate);
  const data = noise.getChannelData(0);
  let state = 17;
  for (let i = 0; i < length; i++) {
    state = (state * 16807) % 2147483647;
    data[i] = (state / 2147483647) * 2 - 1;
  }
  return noise;
}

function ensureHum() {
  if (hum || !context) return;
  hum = context.createOscillator();
  hum.type = 'sawtooth';
  hum.frequency.value = 62;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 180;
  humGain = context.createGain();
  humGain.gain.value = 0;
  hum.connect(filter);
  filter.connect(humGain);
  humGain.connect(context.destination);
  hum.start();
}
