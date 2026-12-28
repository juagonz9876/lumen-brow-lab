/* The client's feelings: relaxed, wincing or happy, with blinks and a wandering gaze. */
(function (Brow) {
  'use strict';
  const { lerp, clamp } = Brow.util;

  // lid = eye openness, cheek = raised cheeks, squeeze = wince lines, lift = brow height.
  const MOODS = {
    relaxed: { lid: 1, cheek: 0.05, squeeze: 0, smile: 0.25, open: 0, lift: 0 },
    wincing: { lid: 0, cheek: 0.6, squeeze: 1, smile: -0.4, open: 0.62, lift: 0 },
    happy: { lid: 0.74, cheek: 0.62, squeeze: 0, smile: 1, open: 0.62, lift: 2.2 }
  };
  const BIG_WINCE = Object.assign({}, MOODS.wincing, { open: 1, smile: -0.6, cheek: 0.85 }); // for wax
  const BLINK = 0.17; // seconds

  class Mood {
    constructor() {
      this.name = 'relaxed';
      this.now = Object.assign({}, MOODS.relaxed);
      this.face = Object.assign({}, this.now);
      this.gaze = { x: 0, y: 0 };
      this.look = { x: 0, y: 0 };
      this.untilBlink = 2.4;
      this.blink = 0;
      this.winceLeft = 0;
      this.big = false;
      this.flinch = 0; // 0..1, how hard a hair is being pulled right now
    }

    set(name) {
      this.name = name;
    }

    /** A quick wince that melts back to relaxed. */
    wince(seconds, big) {
      this.set('wincing');
      this.big = Boolean(big);
      this.winceLeft = seconds;
    }

    /** Glance toward a point in face space. */
    lookAt(x, y) {
      this.look.x = clamp(x / 45, -4.5, 4.5);
      this.look.y = clamp(y / 60, -2.5, 3);
    }

    /** Moves toward the current mood. Returns true while something is still moving. */
    update(dt) {
      if (this.winceLeft > 0) {
        this.winceLeft -= dt;
        if (this.winceLeft <= 0) this.set('relaxed');
      }
      const goal = this.name === 'wincing' && this.big ? BIG_WINCE : MOODS[this.name];
      const speed = 1 - Math.exp(-dt * (this.name === 'wincing' ? 22 : 9));
      let moving = false;
      for (const key in goal) {
        const gap = goal[key] - this.now[key];
        if (Math.abs(gap) > 0.004) moving = true;
        this.now[key] = Math.abs(gap) > 0.004 ? this.now[key] + gap * speed : goal[key];
      }
      for (const axis of ['x', 'y']) {
        const gap = this.look[axis] - this.gaze[axis];
        if (Math.abs(gap) > 0.03) moving = true;
        this.gaze[axis] += gap * (1 - Math.exp(-dt * 10));
      }
      this.untilBlink -= dt;
      if (this.untilBlink <= 0) {
        this.blink = BLINK;
        this.untilBlink = 2.6 + Math.random() * 3.4;
      }
      const wasBlinking = this.blink > 0;
      this.blink = Math.max(0, this.blink - dt);
      Object.assign(this.face, this.now);
      const shut = Math.sin((this.blink / BLINK) * Math.PI);
      this.face.lid = lerp(this.now.lid, 0.02, shut) * (1 - this.flinch * 0.22);
      this.face.squeeze = Math.max(this.now.squeeze, this.flinch * 0.35);
      return moving || wasBlinking || this.winceLeft > 0;
    }
  }

  Brow.mood = { Mood, names: Object.keys(MOODS) };
})(window.Brow = window.Brow || {});
