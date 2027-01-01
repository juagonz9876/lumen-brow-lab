/* Shared by the tools that work along a drag: where the tool is, one stroke, and its cursor. */
(function (Brow) {
  'use strict';
  const { lerp, clamp } = Brow.util;
  const LIFT = { mouse: 0, pen: 0, touch: 54 }; // screen pixels between the finger and the tool
  const STEADY = 12; // screen pixels over which an old direction fades
  const SHAKE = 4; // screen pixels before a direction counts
  const ANGLE = { mouse: 0.95, pen: 0.85, touch: 1.4 };

  /**
   * Each tool fills in begin(), paint(from, to), finish() and revert().
   * `reach` is the working radius in screen pixels for mouse, pen and touch.
   */
  class StrokeTool {
    constructor(game, reach) {
      this.game = game;
      this.reach = reach;
      this.kind = 'mouse';
      this.at = { x: 0, y: 0 };
      this.tip = { x: 0, y: 0 };
      this.preview = [];
      this.stroke = null;
      this.visible = false;
      this.shown = 0;
    }

    /** How much wider than usual the tool works. The wide comb changes this. */
    get wider() {
      return 1;
    }

    get radius() {
      return (this.reach[this.kind] * this.wider) / this.game.camera.scale;
    }

    place(p, kind) {
      this.kind = kind in LIFT ? kind : 'mouse';
      this.at = p;
      this.tip = { x: p.x, y: p.y - LIFT[this.kind] };
      this.visible = true;
    }

    /** The tool tip in face space. */
    spot() {
      return this.game.camera.toFace(this.tip.x, this.tip.y);
    }

    // --- Pointer events ---

    hover(p, kind) {
      this.place(p, kind);
      this.preview = this.findPreview();
    }

    down(p, kind) {
      this.place(p, kind);
      this.preview = [];
      this.stroke = { last: this.spot(), before: new Map() };
      this.begin();
      this.paint(this.stroke.last, this.stroke.last);
    }

    move(p, kind) {
      this.place(p, kind);
      if (!this.stroke) return;
      const to = this.spot();
      this.paint(this.stroke.last, to);
      this.stroke.last = to;
    }

    up() {
      if (this.stroke) this.finish();
      this.endStroke();
      if (this.kind === 'touch') this.leave();
    }

    /** A second finger landed: the whole stroke is taken back. */
    cancel() {
      if (this.stroke) this.revert();
      this.endStroke();
      if (this.kind === 'touch') this.leave();
    }

    endStroke() {
      this.stroke = null;
      this.game.audio.rub(null);
    }

    leave() {
      this.visible = false;
      this.preview = [];
    }

    /** Puts everything at rest before undo, redo or a change of tool. */
    settle() {
      if (this.stroke) this.revert();
      this.endStroke();
      this.preview = [];
    }

    begin() {}

    findPreview() {
      const p = this.spot();
      return this.game.brows.near(p, p, this.radius);
    }

    // --- Every frame ---

    update(dt) {
      const goal = this.visible ? 1 : 0;
      const fading = Math.abs(goal - this.shown) > 0.01;
      this.shown = fading ? lerp(this.shown, goal, 1 - Math.exp(-dt * (goal ? 40 : 9))) : goal;
      return fading || Boolean(this.stroke);
    }

    /** A gold tint on the hairs this tool would touch. One path, so it stays quick. */
    drawOnFace(ctx) {
      if (!this.preview.length) return;
      ctx.fillStyle = 'rgba(255,205,105,.85)';
      ctx.beginPath();
      for (const hair of this.preview) {
        Brow.hairs.trace(ctx, Object.assign({}, hair, { thickness: hair.thickness + 0.5 / this.game.camera.scale }));
      }
      ctx.fill();
    }

    /** A faint ring that shows the working area. */
    drawRing(ctx) {
      ctx.strokeStyle = `rgba(255,250,240,${0.75 * this.shown})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.tip.x, this.tip.y, this.reach[this.kind] * this.wider, 0, Math.PI * 2);
      ctx.stroke();
    }

    get angle() {
      return ANGLE[this.kind];
    }
  }

  /** The smallest turn from one angle to another, between -PI and PI. */
  function turnTo(from, to) {
    return Math.atan2(Math.sin(to - from), Math.cos(to - from));
  }

  /** Which way a drag is going, smoothed so tiny shakes do not count. */
  class Heading {
    constructor() {
      this.x = this.y = 0;
      this.known = false;
    }

    /** Adds a move in screen pixels. */
    add(dx, dy) {
      const keep = Math.exp(-Math.hypot(dx, dy) / STEADY);
      this.x = this.x * keep + dx;
      this.y = this.y * keep + dy;
      if (Math.hypot(this.x, this.y) > SHAKE) this.known = true;
    }

    get angle() {
      return Math.atan2(this.y, this.x);
    }
  }

  /** Closest spot on the line a-b to a point: distance, and how far along (0..1). */
  function toSegment(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const size = dx * dx + dy * dy;
    const t = size ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / size, 0, 1) : 0;
    return { distance: Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t), t };
  }

  Brow.stroke = { StrokeTool, Heading, toSegment, turnTo };
})(window.Brow = window.Brow || {});
