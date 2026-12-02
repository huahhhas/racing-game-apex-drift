// Apex Drift — sound, synthesized live with WebAudio.
// No audio files: the engine is two detuned oscillators, the skid is
// filtered noise, the beeps are short sine blips, and the music is a tiny
// original sequencer. Everything starts on the first user gesture.

let ctx = null;
let master = null;
let engineOsc = null;
let engineOsc2 = null;
let engineGain = null;
let skidSource = null;
let skidGain = null;
let skidFilter = null;
let musicTimer = null;
let muted = false;

export function audioUnlocked() {
  return ctx !== null;
}

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);

    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 900;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    engineOsc2.start();

    // Looping noise for tyre skids.
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    skidSource = ctx.createBufferSource();
    skidSource.buffer = buffer;
    skidSource.loop = true;
    skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 800;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skidSource.connect(skidFilter);
    skidFilter.connect(skidGain);
    skidGain.connect(master);
    skidSource.start();
  } catch (err) {
    ctx = null;
  }
}

export function setMuted(m) {
  muted = m;
  if (master && ctx) master.gain.value = m ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

// Engine note follows the player's speed; called every frame.
export function engineSound(speedRatio, drifting) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const freq = 55 + speedRatio * 165 + (drifting ? 12 : 0);
  engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
  engineOsc2.frequency.setTargetAtTime(freq * 1.5, t, 0.06);
  engineGain.gain.setTargetAtTime(0.05 + speedRatio * 0.06, t, 0.1);
  skidGain.gain.setTargetAtTime(drifting ? 0.11 : 0, t, 0.05);
}

function blip(freq, dur, type, vol, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function countdownBeep(final) {
  blip(final ? 880 : 440, final ? 0.5 : 0.18, 'sine', 0.25);
}

// A short original fanfare for the finish: four rising notes.
export function finishFanfare() {
  [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.35, 'triangle', 0.22, i * 0.13));
}

export function overtakeBlip() {
  blip(660, 0.12, 'sine', 0.12);
}

// ---- music --------------------------------------------------------------
// A cheerful 8-step loop, original, played on a triangle wave with a soft
// bass underneath. 132 BPM, C major pentatonic so it never clashes.
const MELODY = [523, 0, 659, 784, 0, 659, 587, 0, 523, 0, 659, 880, 784, 659, 587, 523];
const BASS = [131, 0, 0, 0, 175, 0, 0, 0, 196, 0, 0, 0, 175, 0, 147, 0];
let step = 0;

export function startMusic() {
  if (!ctx || musicTimer) return;
  const stepDur = 60 / 132 / 2;
  musicTimer = setInterval(() => {
    if (muted || !ctx) return;
    const m = MELODY[step % MELODY.length];
    const b = BASS[step % BASS.length];
    if (m) blip(m, stepDur * 0.9, 'triangle', 0.07);
    if (b) blip(b, stepDur * 1.8, 'sine', 0.1);
    step++;
  }, stepDur * 1000);
}

export function stopMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}
