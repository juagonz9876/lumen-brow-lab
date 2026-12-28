/* Brow pencil: draws fine hairs in the client's own color, following the natural growth. */
(function (Brow) {
  'use strict';
  const { StrokeTool } = Brow.stroke;
  const { STATE } = Brow.hairs;
  const LIMIT = 200; // drawn hairs per brow, so older phones stay smooth
  const SPACING = 1.5; // face units between hairs along a stroke
  const FADE = 0.22; // seconds for a new hair to appear
  const FULL = 'This brow is lovely and full. Undo a stroke or pull a few hairs to draw more.';

  class BrowPencil extends StrokeTool {
    constructor(game) {
      super(game, { mouse: 4, pen: 2.5, touch: 6 });
      this.fresh = []; // hairs still fading in
    }

    begin() {
      Object.assign(this.stroke, { hairs: [], left: 0, told: false });
    }

    paint(from, to) {
      const { audio, camera } = this.game;
      const distance = Math.hypot(to.x - from.x, to.y - from.y);
      const count = this.stroke.hairs.length;
      if (!distance) this.add(to);
      for (this.stroke.left += distance; this.stroke.left >= SPACING; this.stroke.left -= SPACING) {
        const t = 1 - (this.stroke.left - SPACING) / Math.max(distance, SPACING);
        this.add({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
      }
      if (this.stroke.told) audio.rub(null);
      else audio.rub('pencil', this.stroke.hairs.length > count ? Math.min(1, 0.4 + (distance * camera.scale) / 20) : 0);
    }

    add(p) {
      const { brows } = this.game;
      if (!Brow.hairs.isBrowArea(p.x, p.y)) return;
      const side = p.x < 0 ? -1 : 1;
      if (brows.drawnCount(side) >= LIMIT) {
        this.easeOff();
        return;
      }
      const spread = this.radius;
      const hair = brows.addDrawn(p.x + (Math.random() - 0.5) * spread, p.y + (Math.random() - 0.5) * spread, side);
      hair.loose = true;
      this.fresh.push({ hair, age: 0 });
      this.stroke.hairs.push(hair);
    }

    /** The brow is full: no more hairs, one soft note and a kind word. Nothing is lost. */
    easeOff() {
      if (this.stroke.told) return;
      this.stroke.told = true;
      this.game.audio.full();
      this.game.say(FULL, 3.5);
    }

    finish() {
      const { hairs, last } = this.stroke;
      if (!hairs.length) return;
      const { history, brows, effects, audio, camera } = this.game;
      history.record(hairs.map((hair) => ({
        hair, before: { state: STATE.DORMANT }, after: { state: STATE.DRAWN }
      })));
      brows.forgetUndrawn(); // safe now: a new stroke clears everything that could be redone
      effects.burst(last.x, last.y, 1 / camera.scale, 3, 0);
      audio.sparkle();
    }

    revert() {
      const { brows } = this.game;
      this.stroke.hairs.forEach((hair) => {
        hair.state = STATE.DORMANT;
      });
      this.fresh = this.fresh.filter(({ hair }) => !this.stroke.hairs.includes(hair));
      brows.remove(this.stroke.hairs);
    }

    settle() {
      super.settle();
      this.fresh.forEach(({ hair }) => this.land(hair));
      this.fresh = [];
    }

    land(hair) {
      hair.loose = false;
      this.game.brows.changed(hair.side);
    }

    findPreview() {
      return [];
    }

    update(dt) {
      const busy = this.fresh.length > 0;
      this.fresh = this.fresh.filter((item) => {
        item.age += dt;
        if (item.age < FADE) return true;
        this.land(item.hair);
        return false;
      });
      return super.update(dt) || busy;
    }

    drawOnFace(ctx) {
      for (const { hair, age } of this.fresh) {
        const t = Math.min(1, age / FADE);
        ctx.globalAlpha = 0.3 + 0.7 * t;
        Brow.hairs.drawOne(ctx, Object.assign({}, hair, { length: hair.length * (0.35 + 0.65 * t) }));
      }
      ctx.globalAlpha = 1;
    }

    drawCursor(ctx) {
      if (this.shown < 0.02) return;
      Brow.toolArt.pencil(ctx, this.tip.x, this.tip.y, this.angle, this.game.brows.tones[1], this.shown);
    }
  }

  Brow.browPencil = { BrowPencil, LIMIT };
})(window.Brow = window.Brow || {});
