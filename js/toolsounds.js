/* Sounds for wax, scissors, pencil and comb. Built from the helpers in audio.js. */
(function (Brow) {
  'use strict';
  const { kit } = Brow.audio;
  const { tone, puff } = kit;
  // Each rub is soft noise through one filter, and its loudness follows the hand.
  const RUBS = {
    wax: { type: 'lowpass', frequency: 520, q: 2, peak: 0.24 },
    pencil: { type: 'bandpass', frequency: 3600, q: 1.6, peak: 0.1 },
    comb: { type: 'bandpass', frequency: 1900, q: 0.7, peak: 0.13 }
  };
  let rubbing = null;
  let lastSnip = -1;

  const when = (play) => (...args) => {
    if (kit.ready()) play(...args);
  };

  /** Keeps a rubbing sound going while the hand moves. Pass null to end it. */
  function rub(kind, level) {
    if (!kit.ready()) return;
    const now = kit.now();
    if (rubbing && rubbing.kind !== kind) {
      rubbing.gain.gain.cancelScheduledValues(now);
      rubbing.gain.gain.setTargetAtTime(0, now, 0.03);
      rubbing.source.stop(now + 0.25);
      rubbing = null;
    }
    if (!kind) return;
    if (!rubbing) rubbing = Object.assign({ kind }, kit.noiseLoop(RUBS[kind]));
    const { gain } = rubbing.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(RUBS[kind].peak * level, now, 0.025);
    gain.setTargetAtTime(0, now + 0.09, 0.05); // fades by itself when the hand stops
  }

  function snip() {
    if (kit.now() - lastSnip < 0.06) return;
    lastSnip = kit.now();
    puff(5200, 0.2, 0.03);
    tone('triangle', 2300, 1700, 0.05, 0.05);
    puff(7400, 0.24, 0.035, 0.045);
    tone('triangle', 3100, 2500, 0.05, 0.05, 0.004, 0.045);
  }

  function rip() {
    puff(900, 0.5, 0.3, 0, 5200);
    for (let i = 0; i < 7; i++) puff(2600 + i * 420, 0.13, 0.03, 0.02 + i * 0.032);
    tone('sine', 190, 70, 0.32, 0.2);
  }

  function ready() {
    tone('sine', 784, 784, 0.1, 0.3);
    tone('sine', 1175, 1175, 0.08, 0.38, 0.004, 0.08);
  }

  function sparkle() {
    [1319, 1568, 2093].forEach((pitch, i) => tone('sine', pitch, pitch, 0.045, 0.2, 0.004, i * 0.05));
  }

  /** One bell per star, each a step higher. */
  function star(index) {
    const pitch = [784, 880, 988, 1175, 1568][index];
    tone('sine', pitch, pitch, 0.14, 0.5);
    tone('sine', pitch * 2.01, pitch * 2, 0.04, 0.34);
  }

  function coin() {
    [1976, 2637].forEach((pitch, i) => tone('triangle', pitch, pitch, 0.07, 0.26, 0.004, i * 0.07));
  }

  Object.assign(Brow.audio, {
    rub,
    snip: when(snip),
    rip: when(rip),
    ready: when(ready),
    sparkle: when(sparkle),
    star: when(star),
    coin: when(coin),
    squish: when(() => {
      puff(380, 0.3, 0.12);
      tone('sine', 210, 150, 0.12, 0.12, 0.01);
    }),
    full: when(() => tone('sine', 523, 494, 0.09, 0.32, 0.03))
  });
})(window.Brow = window.Brow || {});
