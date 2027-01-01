/* Comb: drag any way through a brow. The hairs turn to follow, sway a little, and settle. */
(function (Brow) {
  'use strict';
  const { smooth, clamp } = Brow.util;
  const { StrokeTool, Heading, toSegment, turnTo } = Brow.stroke;

  const WIDE = 1.4; // the wide comb from the shop

  /** A small lean of its own for every hair, always the same, so a combed brow looks natural. */
  function lean(hair) {
    const n = Math.abs(hair.x * 7.13 + hair.y * 3.77);
    return (n - Math.floor(n) - 0.5) * 0.36;
  }

  class Comb extends StrokeTool {
    constructor(game) {
      super(game, { mouse: 20, pen: 15, touch: 26 });
      this.moving = new Map(); // hair -> { goal, speed }
      this.lifted = new Set(); // hairs drawn on their own, so the rest of the brow stays a picture
    }

    get wider() {
      return Brow.shop.isOn('comb') ? WIDE : 1;
    }

    begin() {
      this.stroke.heading = new Heading();
    }

    paint(from, to) {
      const { brows, audio, camera } = this.game;
      const distance = Math.hypot(to.x - from.x, to.y - from.y);
      if (!distance) return;
      const strength = 1 - Math.exp(-distance / (this.radius * 1.1));
      const { heading } = this.stroke;
      heading.add((to.x - from.x) * camera.scale, (to.y - from.y) * camera.scale);
      if (!heading.known) return;
      const touched = brows.near(from, to, this.radius);
      if (touched.some((hair) => !this.lifted.has(hair))) this.lift(to);
      for (const hair of touched) {
        this.lifted.add(hair);
        hair.loose = true;
        const motion = this.moving.get(hair) || { goal: hair.angle, speed: 0 };
        if (!this.stroke.before.has(hair)) this.stroke.before.set(hair, motion.goal);
        // Full strength in the middle of the comb, fading toward its edge.
        const middle = {
          x: hair.x + Math.cos(hair.angle) * hair.length * 0.5,
          y: hair.y + Math.sin(hair.angle) * hair.length * 0.5
        };
        const grip = 1 - smooth(0.45, 1.25, toSegment(middle, from, to).distance / this.radius);
        motion.goal += turnTo(motion.goal, heading.angle + lean(hair)) * strength * grip;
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
        const after = motion ? motion.goal : hair.angle;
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
        hair.angle = motion.goal;
      });
      this.moving.clear();
      super.settle();
      this.lower();
    }

    /** A springy turn toward each goal. */
    update(dt) {
      const busy = this.lifted.size > 0;
      this.moving.forEach((motion, hair) => {
        let { angle } = hair;
        for (let i = 0; i < 3; i++) {
          motion.speed += ((motion.goal - angle) * 760 - motion.speed * 34) * (dt / 3);
          angle += motion.speed * (dt / 3);
        }
        if (Math.abs(motion.goal - angle) + Math.abs(motion.speed) * 0.05 < 0.004) {
          angle = motion.goal;
          if (!this.stroke) this.moving.delete(hair);
        }
        hair.angle = angle;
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
      Brow.toolArt.comb(ctx, this.tip.x, this.tip.y, this.angle, this.shown, this.wider > 1);
    }
  }

  Brow.comb = { Comb };
})(window.Brow = window.Brow || {});
