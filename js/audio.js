/* Every sound is made from oscillators and noise. Nothing plays before the first tap. */
(function (Brow) {
  'use strict';
  const NOTES = [0, 2, 4, 7, 9, 12, 14, 16]; // quick plucks climb a gentle scale
  let ctx = null;
  let master = null;
  let noise = null;
  let strain = null;
  let muted = Brow.save.get('muted', false);
  let streak = 0;
  let lastPluck = -10;

  /** Call from a tap. Also wakes the sound after a phone call or app switch. */
  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!ctx) {
      ctx = new Audio();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.8;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  const ready = () => ctx && ctx.state === 'running';

  /** A gain that rises quickly to `peak`, then fades out over `length` seconds. */
  function envelope(peak, length, attack, delay = 0) {
    const now = ctx.currentTime + delay;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    gain.connect(master);
    return gain;
  }

  function tone(type, from, to, peak, length, attack = 0.004, delay = 0) {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + length * 0.7);
    osc.connect(envelope(peak, length, attack, delay));
    osc.start(start);
    osc.stop(start + length + 0.02);
  }

  /** A short burst of noise. With `sweep`, its pitch slides to that frequency. */
  function puff(frequency, peak, length, delay = 0, sweep = 0) {
    const start = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(frequency, start);
    if (sweep) filter.frequency.exponentialRampToValueAtTime(sweep, start + length);
    filter.Q.value = 1.2;
    source.connect(filter).connect(envelope(peak, length, 0.002, delay));
    source.start(start, Math.random() * 0.5);
    source.stop(start + length + 0.02);
  }

  /** Endless soft noise through a filter, silent until its gain is raised. */
  function noiseLoop({ type, frequency, q }) {
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = noise;
    source.loop = true;
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    return { source, gain };
  }

  function pluck() {
    if (!ready()) return;
    streak = ctx.currentTime - lastPluck < 1.6 ? Math.min(streak + 1, NOTES.length - 1) : 0;
    lastPluck = ctx.currentTime;
    const pitch = 392 * Math.pow(2, NOTES[streak] / 12) * (0.99 + Math.random() * 0.02);
    puff(3200, 0.3, 0.045);
    tone('sine', pitch * 1.9, pitch, 0.34, 0.17);
    tone('triangle', pitch * 3, pitch * 2, 0.07, 0.09);
    tone('sine', 170, 95, 0.2, 0.09);
  }

  function grab() {
    if (ready()) tone('sine', 1500, 1150, 0.07, 0.035, 0.002);
  }

  function release() {
    if (ready()) tone('sine', 250, 430, 0.12, 0.13, 0.01);
  }

  function tap() {
    if (ready()) tone('sine', 620, 780, 0.12, 0.07);
  }

  function undo(isRedo) {
    if (ready()) tone('sine', isRedo ? 480 : 720, isRedo ? 720 : 480, 0.13, 0.11);
  }

  /** Faint rising creak while a hair stretches. Pass 0 to stop it. */
  function tension(amount) {
    if (!ready()) return;
    const now = ctx.currentTime;
    if (amount <= 0) {
      if (!strain) return;
      strain.gain.gain.setTargetAtTime(0, now, 0.015);
      strain.parts.forEach((part) => part.stop(now + 0.12));
      strain = null;
      return;
    }
    if (!strain) strain = startStrain();
    strain.osc.frequency.setTargetAtTime(150 + amount * amount * 210, now, 0.02);
    strain.gain.gain.setTargetAtTime(amount * 0.05, now, 0.02);
  }

  function startStrain() {
    const osc = ctx.createOscillator();
    const wobble = ctx.createOscillator();
    const depth = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 150;
    wobble.frequency.value = 23;
    depth.gain.value = 9;
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    gain.gain.value = 0;
    wobble.connect(depth).connect(osc.frequency);
    osc.connect(filter).connect(gain).connect(master);
    osc.start();
    wobble.start();
    return { osc, gain, parts: [osc, wobble] };
  }

  function setMuted(value) {
    muted = value;
    Brow.save.set('muted', value);
    if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.015);
  }

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else ctx.resume().catch(() => {});
  });

  Brow.audio = {
    unlock, pluck, grab, release, tap, undo, tension, setMuted, isMuted: () => muted,
    kit: { ready, tone, puff, noiseLoop, now: () => ctx.currentTime }
  };
})(window.Brow = window.Brow || {});
