/* Tweezers: press to grab one hair, pull until it snaps free, or let go to spring it back. */
(function (Brow) {
  'use strict';
  const { lerp, clamp, glow } = Brow.util;
  const { STATE, drawOne } = Brow.hairs;
  const { GRIP, stretched, highlight } = Brow.strand;

  // Screen pixels. reach = grab radius, pull = distance to snap, lift = tips above the finger.
  const FEEL = {
    mouse: { reach: 14, pull: 46, lift: 0, angle: 0.95 },
    pen: { reach: 17, pull: 44, lift: 0, angle: 0.85 },
    touch: { reach: 32, pull: 54, lift: 54, angle: 1.4 }
  };
  const EASIER = 1.25; // how much further the gold tweezers from the shop reach
  const REST_TO_GRAB = 0.08; // seconds of holding still over a hair after sliding onto it

  class Tweezers {
    /** `game` offers camera, brows, effects, mood, history and audio. */
    constructor(game) {
      this.game = game;
      this.feel = FEEL.mouse;
      this.at = { x: 0, y: 0 }; // pointer
      this.tip = { x: 0, y: 0 }; // where the tips are drawn
      this.kick = { x: 0, y: 0 }; // leftover offset that eases away after a snap
      this.springs = [];
      this.reset();
      this.shown = 0;
      this.visible = false;
      this.gap = 6;
    }

    reset() {
      this.held = null;
      this.target = null;
      this.aiming = false;
      this.still = 0;
    }

    // --- Pointer events ---

    hover(p, kind) {
      this.place(p, kind);
      this.target = this.find(this.tip);
    }

    down(p, kind) {
      this.place(p, kind);
      // The tips decide. A finger placed right on a hair, with only skin above, works as well.
      const hair = this.find(this.tip) || (kind === 'touch' ? this.find(p) : null);
      if (hair) this.grab(hair);
      else this.aiming = true;
    }

    move(p, kind) {
      const jump = Math.hypot(p.x - this.at.x, p.y - this.at.y);
      this.place(p, kind);
      if (this.held) this.pull();
      else if (this.aiming) {
        this.target = this.find(this.tip);
        if (jump > 1.5) this.still = 0;
      }
    }

    up() {
      this.letGo();
      this.aiming = false;
      if (this.feel.lift) this.leave();
    }

    /** A second finger landed: the hair springs back. */
    cancel() {
      this.up();
    }

    leave() {
      this.visible = false;
      this.target = null;
    }

    // --- Grabbing and pulling ---

    place(p, kind) {
      this.feel = FEEL[kind] || FEEL.mouse;
      this.at = p;
      this.tip = { x: p.x, y: p.y - this.feel.lift };
      this.visible = true;
    }

    find(point) {
      const { camera, brows } = this.game;
      const p = camera.toFace(point.x, point.y);
      return brows.pick(p.x, p.y, (this.feel.reach * (Brow.shop.isOn('tweezers') ? EASIER : 1)) / camera.scale);
    }

    grab(hair) {
      this.settle(hair);
      this.held = {
        hair,
        from: this.at,
        limit: this.feel.pull * lerp(0.85, 1.2, clamp((hair.thickness - 0.35) / 0.55, 0, 1)),
        x: 0, y: 0, // stretch in face space
        dx: 0, dy: -1, tension: 0
      };
      this.aiming = false;
      this.target = null;
      this.setLoose(hair, true);
      this.game.audio.grab();
    }

    /** Easy at first, then stiffer: the tips fall behind the pointer as tension builds. */
    pull() {
      const { held } = this;
      const { camera, effects, mood, audio } = this.game;
      const dx = this.at.x - held.from.x;
      const dy = this.at.y - held.from.y;
      const distance = Math.hypot(dx, dy);
      const t = Math.min(1, distance / held.limit);
      if (distance > 0) Object.assign(held, { dx: dx / distance, dy: dy / distance });
      const stretch = (held.limit * 0.44 * (1 - (1 - t) * (1 - t))) / camera.scale;
      Object.assign(held, { x: held.dx * stretch, y: held.dy * stretch, tension: t });
      if (t >= 1) return this.snap();
      const give = (t * 7) / camera.scale;
      effects.tug({ side: held.hair.side, x: held.dx * give, y: held.dy * give });
      mood.flinch = t;
      audio.tension(t);
      return undefined;
    }

    snap() {
      const { held } = this;
      const { camera, effects, mood, audio, history } = this.game;
      const { hair } = held;
      const unit = 1 / camera.scale;
      const grip = this.gripPoint();
      this.kick = { x: grip.x - this.tip.x, y: grip.y - this.tip.y };
      effects.fly(stretched(hair, held), held.dx, held.dy, unit);
      effects.mark(hair.x, hair.y, unit);
      effects.burst(grip.face.x, grip.face.y, unit, 9, Math.random() < 0.3 ? 2 : 0);
      this.endPull();
      hair.loose = false;
      history.commit([{ hair, after: { state: STATE.PLUCKED } }]);
      this.game.brows.changed(hair.side);
      mood.wince('pluck');
      audio.pluck();
      if (navigator.vibrate) navigator.vibrate(8);
    }

    /** Released early: the hair swings back into place. */
    letGo() {
      const { held } = this;
      if (!held) return;
      this.springs.push({ hair: held.hair, x: held.x, y: held.y, vx: 0, vy: 0, age: 0 });
      this.endPull();
      this.game.audio.release();
    }

    endPull() {
      this.held = null;
      this.game.effects.tug(null);
      this.game.mood.flinch = 0;
      this.game.audio.tension(0);
    }

    /** Puts one hair, or every moving hair, back at rest right away. */
    settle(only) {
      if (!only && this.held) {
        this.setLoose(this.held.hair, false);
        this.endPull();
      }
      this.springs = this.springs.filter((spring) => {
        if (only && spring.hair !== only) return true;
        this.setLoose(spring.hair, false);
        return false;
      });
      if (!only) this.reset();
    }

    setLoose(hair, loose) {
      hair.loose = loose;
      this.game.brows.changed(hair.side);
    }

    // --- Every frame ---

    update(dt) {
      if (this.aiming && this.target) {
        this.still += dt;
        if (this.still > REST_TO_GRAB) this.grab(this.target);
      }
      const before = this.springs.length;
      this.springs = this.springs.filter((s) => this.swing(s, dt));
      const ease = Math.exp(-dt * 20);
      this.kick.x *= ease;
      this.kick.y *= ease;
      const fade = this.visible ? 1 : 0;
      const fading = Math.abs(fade - this.shown) > 0.01;
      this.shown = fading ? lerp(this.shown, fade, 1 - Math.exp(-dt * (fade ? 40 : 9))) : fade;
      const gap = this.held ? 0.7 : this.target ? 4 : 6;
      const closing = Math.abs(gap - this.gap) > 0.05;
      this.gap = lerp(this.gap, gap, 1 - Math.exp(-dt * 40));
      return before > 0 || fading || closing || this.aiming || Boolean(this.held)
        || Math.hypot(this.kick.x, this.kick.y) > 0.3;
    }

    swing(s, dt) {
      s.age += dt;
      for (let i = 0; i < 4; i++) {
        s.vx += (-s.x * 1500 - s.vx * 22) * (dt / 4);
        s.vy += (-s.y * 1500 - s.vy * 22) * (dt / 4);
        s.x += s.vx * (dt / 4);
        s.y += s.vy * (dt / 4);
      }
      if (s.age < 0.4) return true;
      this.setLoose(s.hair, false);
      return false;
    }

    gripPoint() {
      const { hair, x, y } = this.held;
      const skin = this.game.effects.skin[hair.side];
      const face = {
        x: hair.x + Math.cos(hair.angle) * hair.length * GRIP + x + skin.x,
        y: hair.y + Math.sin(hair.angle) * hair.length * GRIP + y + skin.y
      };
      return Object.assign({ face }, this.game.camera.toScreen(face.x, face.y));
    }

    // --- Drawing ---

    /** Moving and highlighted hairs, in face space. */
    drawOnFace(ctx) {
      const { effects, camera } = this.game;
      for (const s of this.springs) this.drawLoose(ctx, s.hair, s, effects.skin);
      if (this.target) highlight(ctx, this.target, 1 / camera.scale);
      const { held } = this;
      if (!held) return;
      const skin = effects.skin[held.hair.side];
      const r = 9 / camera.scale;
      glow(ctx, held.hair.x + skin.x * 0.5, held.hair.y + skin.y * 0.5, r * 1.5, r, '#fff6ea', 0.6 * held.tension);
      ctx.save();
      ctx.translate(skin.x, skin.y);
      const hair = stretched(held.hair, held);
      const halo = Object.assign({}, hair, { thickness: hair.thickness + 5 / camera.scale });
      drawOne(ctx, halo, 'rgba(255,226,150,.5)');
      drawOne(ctx, hair);
      ctx.restore();
    }

    drawLoose(ctx, hair, pull, skin) {
      ctx.save();
      ctx.translate(skin[hair.side].x, skin[hair.side].y);
      drawOne(ctx, stretched(hair, pull));
      ctx.restore();
    }

    /** The tweezers themselves, in screen space. */
    drawCursor(ctx) {
      if (this.shown < 0.02) return;
      let { x, y } = this.tip;
      let lean = 0;
      if (this.held) {
        const { tension, dx } = this.held;
        const shiver = tension > 0.65 ? (tension - 0.65) * 3 : 0;
        ({ x, y } = this.gripPoint());
        x += (Math.random() - 0.5) * shiver;
        y += (Math.random() - 0.5) * shiver;
        lean = -dx * tension * 0.16;
      } else {
        x += this.kick.x;
        y += this.kick.y;
      }
      Brow.toolArt.tweezers(ctx, x, y, this.feel.angle + lean, this.gap, this.shown, Brow.shop.isOn('tweezers'));
    }
  }

  Brow.tweezers = { Tweezers };
})(window.Brow = window.Brow || {});
