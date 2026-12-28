/* Wax: spread a strip, let it set, then press it and pull to peel. */
(function (Brow) {
  'use strict';
  const { clamp } = Brow.util;
  const { StrokeTool, toSegment } = Brow.stroke;
  const { STATE } = Brow.hairs;
  const SET_TIME = 1; // seconds
  const LONGEST = 75; // face units
  const PULL = { mouse: 84, pen: 80, touch: 96 }; // screen pixels to peel it off
  const SHOW_FLYING = 40;

  class Wax extends StrokeTool {
    constructor(game) {
      super(game, { mouse: 13, pen: 10, touch: 15 });
      this.slot = { strip: null }; // undo and redo put strips in and out of here
      this.wobble = 0;
      this.rest();
    }

    rest() {
      this.waiting = false; // pressing a strip that has not set yet
      this.peel = null;
    }

    get strip() {
      return this.slot.strip;
    }

    /** True if a screen point is on the strip, with a little to spare. */
    covers(point, spare = 6) {
      if (!this.strip) return false;
      const p = this.game.camera.toFace(point.x, point.y);
      return gapTo(this.strip.points, p) < this.strip.half + spare / this.game.camera.scale;
    }

    // --- Pointer events ---

    down(p, kind) {
      if (!this.strip) {
        super.down(p, kind);
        return;
      }
      this.place(p, kind);
      this.preview = [];
      if (!this.covers(this.tip, 12) && !(kind === 'touch' && this.covers(p, 12))) {
        this.game.say('Peel this strip first, or undo it.', 2);
      } else if (this.strip.set >= 1) {
        this.grab();
      } else {
        this.waiting = true;
        this.wobble = 1;
        this.game.audio.squish();
        this.game.say('Almost set. Keep holding, or give it a moment.', 1.8);
      }
    }

    move(p, kind) {
      super.move(p, kind);
      if (this.peel) this.pull();
    }

    up() {
      if (this.peel) this.layBack();
      this.waiting = false;
      super.up();
    }

    cancel() {
      if (this.peel) this.layBack();
      this.waiting = false;
      super.cancel();
    }

    settle() {
      super.settle();
      if (this.peel) this.endPeel();
      this.rest();
    }

    // --- Spreading ---

    begin() {
      const half = clamp(this.radius, 2.2, 7.5);
      this.stroke.strip = { points: [this.stroke.last], half, length: 0, set: 0 };
    }

    paint(from, to) {
      const { strip } = this.stroke;
      const end = strip.points[strip.points.length - 1];
      const step = Math.hypot(to.x - end.x, to.y - end.y);
      if (step < 0.7 || strip.length >= LONGEST) {
        this.game.audio.rub('wax', 0);
        return;
      }
      const part = Math.min(1, (LONGEST - strip.length) / step);
      strip.points.push({ x: end.x + (to.x - end.x) * part, y: end.y + (to.y - end.y) * part });
      strip.length += step * part;
      this.game.audio.rub('wax', clamp((step * this.game.camera.scale) / 12, 0.2, 1));
    }

    finish() {
      this.game.history.record([{ hair: this.slot, before: { strip: null }, after: { strip: this.stroke.strip } }]);
      this.slot.strip = this.stroke.strip;
    }

    revert() {} // nothing on the face has changed yet

    // --- Peeling ---

    grab() {
      const { points } = this.strip;
      const p = this.spot();
      const far = (a) => Math.hypot(a.x - p.x, a.y - p.y);
      const ordered = far(points[0]) <= far(points[points.length - 1]) ? points : points.slice().reverse();
      this.waiting = false;
      this.peel = { from: this.at, points: ordered, side: p.x < 0 ? -1 : 1, dx: 0, dy: -1, tension: 0 };
      this.game.audio.grab();
    }

    pull() {
      const { peel } = this;
      const { camera, effects, mood, audio } = this.game;
      const dx = this.at.x - peel.from.x;
      const dy = this.at.y - peel.from.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 0) Object.assign(peel, { dx: dx / distance, dy: dy / distance });
      peel.tension = Math.min(1, distance / PULL[this.kind]);
      if (peel.tension >= 1) {
        this.rip();
        return;
      }
      const give = (peel.tension * 10) / camera.scale;
      effects.tug({ side: peel.side, x: peel.dx * give, y: peel.dy * give });
      mood.flinch = peel.tension;
      audio.tension(peel.tension);
    }

    rip() {
      const { peel, strip } = this;
      const { brows, effects, history, mood, audio, camera } = this.game;
      const unit = 1 / camera.scale;
      const hairs = brows.under(strip.points, strip.half);
      const every = Math.max(1, hairs.length / SHOW_FLYING);
      for (let i = 0; i < hairs.length; i += every) {
        effects.fly(Object.assign({}, hairs[Math.floor(i)]), peel.dx, peel.dy, unit);
      }
      effects.flyStrip(strip, peel.dx, peel.dy, unit);
      const middle = strip.points[Math.floor(strip.points.length / 2)];
      effects.burst(middle.x, middle.y, unit, 16, 3);
      effects.shake();
      this.endPeel();
      this.slot.strip = null;
      // The peel takes the place of the strip in history, so one undo brings back every hair.
      history.forget(strip);
      if (hairs.length) history.commit(hairs.map((hair) => ({ hair, after: { state: STATE.PLUCKED } })));
      [-1, 1].forEach((side) => brows.changed(side));
      mood.wince(0.95, true);
      audio.rip();
      if (navigator.vibrate) navigator.vibrate([12, 20, 18]);
    }

    /** Let go early: the strip lies back down. */
    layBack() {
      this.endPeel();
      this.wobble = 1;
      this.game.audio.release();
    }

    endPeel() {
      this.peel = null;
      this.game.effects.tug(null);
      this.game.mood.flinch = 0;
      this.game.audio.tension(0);
    }

    // --- Every frame ---

    findPreview() {
      return this.strip ? [] : this.game.brows.near(this.spot(), this.spot(), this.radius).filter((h) => !h.drawn);
    }

    update(dt) {
      const { strip } = this;
      const setting = Boolean(strip) && strip.set < 1;
      if (setting) {
        strip.set = Math.min(1, strip.set + dt / SET_TIME);
        if (strip.set >= 1) {
          const end = strip.points[strip.points.length - 1];
          this.game.audio.ready();
          this.game.effects.burst(end.x, end.y, 1 / this.game.camera.scale, 4, 0);
          if (this.waiting) this.grab();
        }
      }
      const wobbling = this.wobble > 0.02;
      this.wobble = wobbling ? this.wobble * Math.exp(-dt * 7) : 0;
      return super.update(dt) || setting || wobbling || Boolean(this.peel);
    }

    drawOnFace(ctx) {
      super.drawOnFace(ctx);
      const strip = this.stroke ? this.stroke.strip : this.strip;
      if (!strip) return;
      const swell = 1 + Math.sin(this.wobble * 14) * this.wobble * 0.12;
      if (this.peel) Brow.waxArt.peeling(ctx, strip, this.peel, this.spot());
      else Brow.waxArt.strip(ctx, strip.points, strip.half * swell, strip.set);
    }

    drawCursor(ctx) {
      if (this.shown < 0.02) return;
      if (!this.strip && !this.stroke) this.drawRing(ctx);
      const loaded = !this.strip;
      Brow.toolArt.spatula(ctx, this.tip.x, this.tip.y, this.angle, loaded, this.shown);
    }
  }

  /** Shortest distance from a point to a line of points. */
  function gapTo(points, p) {
    let best = Math.hypot(points[0].x - p.x, points[0].y - p.y);
    for (let i = 1; i < points.length; i++) best = Math.min(best, toSegment(p, points[i - 1], points[i]).distance);
    return best;
  }

  Brow.wax = { Wax, gapTo };
})(window.Brow = window.Brow || {});
