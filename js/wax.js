/* Wax: spread a strip, let it set, then press it and pull to peel. */
(function (Brow) {
  'use strict';
  const { clamp } = Brow.util;
  const { StrokeTool, toSegment } = Brow.stroke;
  const { STATE } = Brow.hairs;
  const SET_TIME = 1; // seconds
  const QUICK_TIME = 0.5; // with the quick wax from the shop
  const SPACING = 0.4; // share of the strip's half width between points, so long strips stay quick
  const LONGEST_CURL = 60; // face units that lift off before the strip comes away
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
      return gapTo(this.strip.lines, p) < this.strip.half + spare / this.game.camera.scale;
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
      const { last } = this.stroke;
      // `lines` is the path of the strip. It has gaps where the spatula went over wax again.
      this.stroke.strip = { lines: [[last]], half, length: 0, set: 0, hairs: new Set() };
      this.stroke.end = last;
      this.stroke.over = false; // true while the spatula moves over wax that is already there
      this.stroke.dots = new Dots(half * SPACING * 0.95);
      this.stroke.dots.add(last);
      this.stick(last, last);
    }

    /** Spreads for as long as the finger stays down, in even steps. */
    paint(from, to) {
      const { stroke } = this;
      const size = stroke.strip.half * SPACING;
      const distance = Math.hypot(to.x - stroke.end.x, to.y - stroke.end.y);
      const count = Math.floor(distance / size);
      const step = { x: ((to.x - stroke.end.x) / distance) * size, y: ((to.y - stroke.end.y) / distance) * size };
      for (let i = 0; i < count; i++) this.extend({ x: stroke.end.x + step.x, y: stroke.end.y + step.y });
      const moved = Math.hypot(to.x - from.x, to.y - from.y) * this.game.camera.scale;
      this.game.audio.rub('wax', moved ? clamp(moved / 12, 0.2, 1) : 0);
    }

    /** Adds a point, unless there is wax there already. Going over wax again changes nothing. */
    extend(p) {
      const { stroke } = this;
      const { lines } = stroke.strip;
      const before = stroke.end;
      stroke.end = p;
      const covered = stroke.dots.has(p);
      if (!covered) {
        if (stroke.over) lines.push([before]);
        lines[lines.length - 1].push(p);
        stroke.strip.length += Math.hypot(p.x - before.x, p.y - before.y);
        stroke.dots.add(p);
        this.stick(before, p);
      }
      stroke.over = covered;
    }

    /** Remembers the hairs under the newest piece, so a long strip never has to look for them. */
    stick(from, to) {
      const { strip } = this.stroke;
      this.game.brows.under(from, to, strip.half).forEach((hair) => strip.hairs.add(hair));
    }

    finish() {
      this.game.history.record([{ hair: this.slot, before: { strip: null }, after: { strip: this.stroke.strip } }]);
      this.slot.strip = this.stroke.strip;
    }

    revert() {} // nothing on the face has changed yet

    // --- Peeling ---

    grab() {
      const { lines } = this.strip;
      const p = this.spot();
      const far = (a) => Math.hypot(a.x - p.x, a.y - p.y);
      const last = lines[lines.length - 1];
      const ordered = far(lines[0][0]) <= far(last[last.length - 1]) ? lines : lines.map((line) => line.slice().reverse()).reverse();
      this.waiting = false;
      this.peel = { from: this.at, lines: ordered, curl: LONGEST_CURL, side: p.x < 0 ? -1 : 1, dx: 0, dy: -1, tension: 0 };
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
      const hairs = Array.from(strip.hairs).filter((hair) => hair.state !== STATE.PLUCKED);
      const every = Math.max(1, hairs.length / SHOW_FLYING);
      for (let i = 0; i < hairs.length; i += every) {
        effects.fly(Object.assign({}, hairs[Math.floor(i)]), peel.dx, peel.dy, unit);
      }
      effects.flyStrip(strip, peel.dx, peel.dy, unit);
      const middle = Brow.waxArt.middle(strip.lines);
      effects.burst(middle.x, middle.y, unit, 16, 3);
      effects.shake();
      this.endPeel();
      this.slot.strip = null;
      // The peel takes the place of the strip in history, so one undo brings back every hair.
      history.forget(strip);
      if (hairs.length) history.commit(hairs.map((hair) => ({ hair, after: { state: STATE.PLUCKED } })));
      [-1, 1].forEach((side) => brows.changed(side));
      mood.wince('peel');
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
      return this.strip ? [] : this.game.brows.near(this.spot(), this.spot(), this.radius);
    }

    update(dt) {
      const { strip } = this;
      const setting = Boolean(strip) && strip.set < 1;
      if (setting) {
        strip.set = Math.min(1, strip.set + dt / (Brow.shop.isOn('wax') ? QUICK_TIME : SET_TIME));
        if (strip.set >= 1) {
          const line = strip.lines[strip.lines.length - 1];
          const end = line[line.length - 1];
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
      else Brow.waxArt.strip(ctx, strip.lines, strip.half * swell, strip.set);
    }

    drawCursor(ctx) {
      if (this.shown < 0.02) return;
      if (!this.strip && !this.stroke) this.drawRing(ctx);
      const loaded = !this.strip;
      Brow.toolArt.spatula(ctx, this.tip.x, this.tip.y, this.angle, loaded, this.shown);
    }
  }

  /** Points on a grid, to tell quickly if any of them is within `reach`. */
  class Dots {
    constructor(reach) {
      this.reach = reach;
      this.cells = new Map();
    }

    cell(x, y) {
      return `${x},${y}`;
    }

    add(p) {
      const key = this.cell(Math.floor(p.x / this.reach), Math.floor(p.y / this.reach));
      if (this.cells.has(key)) this.cells.get(key).push(p);
      else this.cells.set(key, [p]);
    }

    has(p) {
      const x = Math.floor(p.x / this.reach);
      const y = Math.floor(p.y / this.reach);
      for (let i = x - 1; i <= x + 1; i++) {
        for (let j = y - 1; j <= y + 1; j++) {
          const list = this.cells.get(this.cell(i, j));
          if (list && list.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < this.reach)) return true;
        }
      }
      return false;
    }
  }

  /** Shortest distance from a point to a strip. */
  function gapTo(lines, p) {
    let best = Infinity;
    for (const points of lines) {
      points.forEach((point, i) => {
        best = Math.min(best, toSegment(p, points[Math.max(0, i - 1)], point).distance);
      });
    }
    return best;
  }

  Brow.wax = { Wax };
})(window.Brow = window.Brow || {});
