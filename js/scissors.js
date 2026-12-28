/* Scissors: drag across the tips and each hair is cut where the blades pass. */
(function (Brow) {
  'use strict';
  const { StrokeTool, toSegment } = Brow.stroke;
  const STUB = 0.4; // this share of the full length always stays
  const CLIPPINGS = 4; // falling pieces per movement, at most

  class Scissors extends StrokeTool {
    constructor(game) {
      super(game, { mouse: 6, pen: 4, touch: 9 });
      this.closing = 0; // 1 right after a snip, easing back to 0
    }

    begin() {
      this.snip();
    }

    snip() {
      this.closing = 1;
      this.game.audio.snip();
    }

    paint(from, to) {
      const { brows, effects, camera } = this.game;
      const steps = Math.min(24, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / (this.radius * 0.5)) || 1);
      let cuts = 0;
      for (const hair of brows.near(from, to, this.radius + 2)) { // trim() checks exactly
        if (hair.drawn) continue;
        const old = hair.length;
        for (let i = 1; i <= steps; i++) {
          this.trim(hair, { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps });
        }
        if (hair.length === old) continue;
        brows.changed(hair.side);
        if (cuts++ < CLIPPINGS) effects.clip(hair, old - hair.length, 1 / camera.scale);
      }
      if (cuts && this.closing < 0.35) this.snip();
    }

    trim(hair, blade) {
      const end = { x: hair.x + Math.cos(hair.angle) * hair.length, y: hair.y + Math.sin(hair.angle) * hair.length };
      const { distance, t } = toSegment(blade, hair, end);
      const length = Math.max(hair.full * STUB, hair.length * t);
      if (distance > this.radius || length > hair.length - 0.2) return;
      const { before } = this.stroke;
      if (!before.has(hair)) before.set(hair, { length: hair.length, bend: hair.bend });
      hair.bend *= length / hair.length;
      hair.length = length;
    }

    finish() {
      const changes = [];
      this.stroke.before.forEach((before, hair) => {
        changes.push({ hair, before, after: { length: hair.length, bend: hair.bend } });
      });
      if (changes.length) this.game.history.record(changes);
    }

    revert() {
      this.stroke.before.forEach((before, hair) => {
        Object.assign(hair, before);
        this.game.brows.changed(hair.side);
      });
    }

    findPreview() {
      return super.findPreview().filter((hair) => !hair.drawn);
    }

    update(dt) {
      const snapping = this.closing > 0.01;
      this.closing = snapping ? this.closing * Math.exp(-dt * 13) : 0;
      return super.update(dt) || snapping;
    }

    drawCursor(ctx) {
      if (this.shown < 0.02) return;
      Brow.toolArt.scissors(ctx, this.tip.x, this.tip.y, this.angle, 0.3 * (1 - this.closing), this.shown);
    }
  }

  Brow.scissors = { Scissors };
})(window.Brow = window.Brow || {});
