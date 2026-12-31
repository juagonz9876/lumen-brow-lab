/* The client's feelings: relaxed, wincing or happy, with blinks and a wandering gaze. */
(function (Brow) {
  'use strict';
  const { lerp, clamp } = Brow.util;

  // lid = eye openness, cheek = raised cheeks, squeeze = wince lines, lift = brow height.
  const MOODS = {
    relaxed: { lid: 1, cheek: 0.05, squeeze: 0, smile: 0.25, open: 0, lift: 0 },
    happy: { lid: 0.74, cheek: 0.62, squeeze: 0, smile: 1, open: 0.62, lift: 2.2 }
  };
  const WINCE = { lid: 0, cheek: 0.6, squeeze: 1, smile: -0.4, open: 0.62, lift: 0 };
  const BIG_WINCE = Object.assign({}, WINCE, { open: 1, smile: -0.6, cheek: 0.85 });
  // Eyes shut and cheeks up, but a small mouth: it looks sensitive, never really hurt.
  const SHY_WINCE = { lid: 0, cheek: 0.72, squeeze: 0.8, smile: -0.1, open: 0, lift: 0 };

  // How sensitive a client is. seconds = how long a wince lasts, brace = how far the eyes close
  // while a hair or the wax is pulled, ease = how quickly the face relaxes (lower is slower).
  const FEELS = {
    calm: { brace: 0.22, ease: 9, pluck: { face: WINCE, seconds: 0.5 }, peel: { face: BIG_WINCE, seconds: 0.95 } },
    tender: { brace: 0.42, ease: 7, pluck: { face: WINCE, seconds: 0.8 }, peel: { face: WINCE, seconds: 1.3 } },
    extra: { brace: 0.62, ease: 5, pluck: { face: SHY_WINCE, seconds: 1.1 }, peel: { face: SHY_WINCE, seconds: 1.7 } }
  };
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
      this.feels = FEELS.calm;
      this.wincing = WINCE; // the face of the current wince
      this.flinch = 0; // 0..1, how hard a hair is being pulled right now
    }

    set(name) {
      this.name = name;
    }

    /** Sets how sensitive this client is: calm, tender or extra. */
    feel(name) {
      this.feels = FEELS[name];
    }

    /** A wince that melts back to relaxed. `cause` is pluck or peel. */
    wince(cause) {
      const { face, seconds } = this.feels[cause];
      this.set('wincing');
      this.wincing = face;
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
      const goal = this.name === 'wincing' ? this.wincing : MOODS[this.name];
      const speed = 1 - Math.exp(-dt * (this.name === 'wincing' ? 22 : this.feels.ease));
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
      this.face.lid = lerp(this.now.lid, 0.02, shut) * (1 - this.flinch * this.feels.brace);
      this.face.squeeze = Math.max(this.now.squeeze, this.flinch * 0.35);
      return moving || wasBlinking || this.winceLeft > 0;
    }
  }

  Brow.mood = { Mood };
})(window.Brow = window.Brow || {});
