/* Comb: drag through a brow and the hairs turn upward, sway a little, and settle. */
(function (Brow) {
  'use strict';
  const { lerp, smooth, clamp } = Brow.util;
  const { StrokeTool } = Brow.stroke;

  /** Angles are compared as if every hair were on the right side, where 0 points outward. */
  const flip = (hair, angle) => (hair.side < 0 ? Math.PI - angle : angle);

  /** Nearly straight up by the nose, leaning outward toward the tail. */
  function upward(hair) {
    return -Math.PI / 2 + lerp(0.12, 0.62, smooth(30, 115, Math.abs(hair.x)));
  }

  class Comb extends StrokeTool {
    constructor(game) {
      super(game, { mouse: 20, pen: 15, touch: 26 });
      this.moving = new Map(); // hair -> { goal, speed }
      this.lifted = new Set(); // hairs drawn on their own, so the rest of the brow stays a picture
    }

    paint(from, to) {
      const { brows, audio, camera } = this.game;
      const distance = Math.hypot(to.x - from.x, to.y - from.y);
      if (!distance) return;
      const strength = 1 - Math.exp(-distance / (this.radius * 1.1));
      const touched = brows.near(from, to, this.radius);
      if (touched.some((hair) => !this.lifted.has(hair))) this.lift(to);
      for (const hair of touched) {
        this.lifted.add(hair);
        hair.loose = true;
        const motion = this.moving.get(hair) || { goal: flip(hair, hair.angle), speed: 0 };
        if (!this.stroke.before.has(hair)) this.stroke.before.set(hair, flip(hair, motion.goal));
        motion.goal = lerp(motion.goal, upward(hair), strength);
        this.moving.set(hair, motion);
      }
      audio.rub('comb', clamp((distance * camera.scale) / 14, 0, 1) * (touched.length ? 1 : 0.3));
    }

    /** Lifts a wider patch than needed, so the brow picture is not redrawn on every move. */
    lift(p) {
      const { brows } = this.game;
      for (const hair of brows.near(p, p, this.radius * 1.6)) {
        this.lifted.add(hair);
        hair.loose = true;
      }
      [-1, 1].forEach((side) => brows.changed(side));
    }

    /** Puts every lifted hair back into the brow picture. */
    lower() {
      if (!this.lifted.size) return;
      this.lifted.forEach((hair) => {
        hair.loose = false;
      });
      this.lifted.clear();
      [-1, 1].forEach((side) => this.game.brows.changed(side));
    }

    finish() {
      const changes = [];
      this.stroke.before.forEach((angle, hair) => {
        const motion = this.moving.get(hair);
        const after = motion ? flip(hair, motion.goal) : hair.angle;
        if (after !== angle) changes.push({ hair, before: { angle }, after: { angle: after } });
      });
      if (!changes.length) return;
      this.game.history.record(changes);
      const p = this.stroke.last;
      this.game.effects.burst(p.x, p.y, 1 / this.game.camera.scale, 4, 0);
    }

    revert() {
      this.stroke.before.forEach((angle, hair) => {
        this.moving.delete(hair);
        hair.angle = angle;
      });
    }

    settle() {
      this.moving.forEach((motion, hair) => {
        hair.angle = flip(hair, motion.goal);
      });
      this.moving.clear();
      super.settle();
      this.lower();
    }

    /** A springy turn toward each goal. */
    update(dt) {
      const busy = this.lifted.size > 0;
      this.moving.forEach((motion, hair) => {
        let angle = flip(hair, hair.angle);
        for (let i = 0; i < 3; i++) {
          motion.speed += ((motion.goal - angle) * 420 - motion.speed * 21) * (dt / 3);
          angle += motion.speed * (dt / 3);
        }
        if (Math.abs(motion.goal - angle) + Math.abs(motion.speed) * 0.05 < 0.004) {
          angle = motion.goal;
          if (!this.stroke) this.moving.delete(hair);
        }
        hair.angle = flip(hair, angle);
      });
      if (!this.stroke && !this.moving.size) this.lower();
      return super.update(dt) || busy;
    }

    drawOnFace(ctx) {
      super.drawOnFace(ctx);
      if (this.lifted.size) this.game.brows.drawSome(ctx, this.lifted);
    }

    drawCursor(ctx) {
      if (this.shown < 0.02) return;
      this.drawRing(ctx);
      Brow.toolArt.comb(ctx, this.tip.x, this.tip.y, this.angle, this.shown);
    }
  }

  Brow.comb = { Comb };
})(window.Brow = window.Brow || {});
