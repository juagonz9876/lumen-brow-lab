/* Sparkles, hearts, flying hairs and wax, pink marks, a gentle shake, and springy skin. */
(function (Brow) {
  'use strict';
  const { alpha, clamp } = Brow.util;
  const MAX_BITS = 90;
  const MAX_FLYING = 40;
  const COLORS = ['#fff3cf', '#f3cf86', '#ffd9d6', '#f5a9ab'];
  const between = (lo, hi) => lo + Math.random() * (hi - lo);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  class Effects {
    constructor() {
      this.bits = [];
      this.marks = [];
      this.flying = [];
      this.skin = { [-1]: { x: 0, y: 0, vx: 0, vy: 0 }, 1: { x: 0, y: 0, vx: 0, vy: 0 } };
      this.pull = null;
      this.strips = [];
      this.shaking = 0;
    }

    /** Sparkles around a point. `unit` is one screen pixel in face space. */
    burst(x, y, unit, count, hearts) {
      const total = calm.matches ? Math.ceil(count / 3) : count;
      for (let i = 0; i < total + hearts; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = between(35, 130) * unit;
        this.bits.push({
          x, y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 40 * unit,
          size: between(3, 7) * unit * (i >= total ? 1.3 : 1),
          turn: between(-3, 3),
          angle: between(0, 3),
          fall: 90 * unit,
          age: 0,
          life: between(0.4, 0.85),
          heart: i >= total,
          color: i >= total ? '#ee8f97' : COLORS[i % COLORS.length]
        });
      }
      if (this.bits.length > MAX_BITS) this.bits.splice(0, this.bits.length - MAX_BITS);
    }

    /** Sends a plucked hair away along the pull, turning gently. */
    fly(hair, dx, dy, unit) {
      this.flying.push({
        hair,
        vx: dx * 250 * unit + between(-30, 30) * unit,
        vy: dy * 250 * unit - 110 * unit,
        spin: between(3, 7) * (Math.random() < 0.5 ? -1 : 1),
        fall: 520 * unit,
        age: 0
      });
      if (this.flying.length > MAX_FLYING) this.flying.splice(0, this.flying.length - MAX_FLYING);
    }

    /** Drops the piece that scissors cut off the end of a hair. */
    clip(hair, length, unit) {
      this.fly(Object.assign({}, hair, {
        x: hair.x + Math.cos(hair.angle) * hair.length,
        y: hair.y + Math.sin(hair.angle) * hair.length,
        length,
        bend: 0
      }), between(-0.12, 0.12), 0.25, unit);
    }

    /** Sends a peeled wax strip away along the pull. */
    flyStrip(strip, dx, dy, unit) {
      this.strips = [{
        strip, x: 0, y: 0, angle: 0, age: 0,
        vx: dx * 420 * unit,
        vy: dy * 420 * unit - 120 * unit,
        spin: between(1.5, 3) * (dx < 0 ? -1 : 1),
        fall: 900 * unit
      }];
    }

    /** A gentle shake of the whole picture. Skipped when the device asks for less motion. */
    shake() {
      this.shaking = calm.matches ? 0 : 1;
    }

    /** Current shake in screen pixels. */
    get offset() {
      const wave = this.shaking * 3.2;
      return { x: Math.sin(this.shaking * 34) * wave, y: Math.cos(this.shaking * 27) * wave * 0.6 };
    }

    mark(x, y, unit) {
      this.marks.push({ x, y, unit, age: 0 });
    }

    /** Holds the skin toward a pull, or lets it bounce back when `pull` is null. */
    tug(pull) {
      this.pull = pull;
    }

    update(dt) {
      this.bits = this.bits.filter((b) => {
        b.age += dt;
        b.vy += b.fall * dt;
        b.vx *= 1 - 2.2 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle += b.turn * dt;
        return b.age < b.life;
      });
      this.flying = this.flying.filter((f) => {
        f.age += dt;
        f.vy += f.fall * dt;
        f.hair.x += f.vx * dt;
        f.hair.y += f.vy * dt;
        f.hair.angle += f.spin * dt;
        return f.age < 0.75;
      });
      this.marks = this.marks.filter((m) => (m.age += dt) < 1.3);
      this.strips = this.strips.filter((s) => {
        s.age += dt;
        s.vy += s.fall * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.angle += s.spin * dt;
        return s.age < 0.6;
      });
      const shaking = this.shaking > 0;
      this.shaking = this.shaking > 0.03 ? this.shaking * Math.exp(-dt * 9) : 0;
      const moving = this.updateSkin(dt);
      return moving || shaking || this.bits.length + this.flying.length + this.marks.length + this.strips.length > 0;
    }

    /** A damped spring for each side. Small steps keep it stable on slow frames. */
    updateSkin(dt) {
      let moving = false;
      for (const side of [-1, 1]) {
        const s = this.skin[side];
        const goal = this.pull && this.pull.side === side ? this.pull : { x: 0, y: 0 };
        if (Math.hypot(goal.x - s.x, goal.y - s.y) + Math.hypot(s.vx, s.vy) * 0.03 < 0.01) {
          Object.assign(s, { x: goal.x, y: goal.y, vx: 0, vy: 0 });
          continue;
        }
        moving = true;
        for (let i = 0; i < 4; i++) {
          s.vx += ((goal.x - s.x) * 1100 - s.vx * 19) * (dt / 4);
          s.vy += ((goal.y - s.y) * 1100 - s.vy * 19) * (dt / 4);
          s.x += s.vx * (dt / 4);
          s.y += s.vy * (dt / 4);
        }
      }
      return moving;
    }

    /** Soft pink spots with one widening ring where hairs came out. */
    drawMarks(ctx, blush) {
      for (const m of this.marks) {
        const t = m.age / 1.3;
        const ring = clamp(m.age / 0.35, 0, 1);
        const r = 5 * m.unit;
        ctx.fillStyle = alpha(blush, 0.5 * (1 - t));
        ctx.beginPath();
        ctx.arc(m.x, m.y, r * (0.75 + 0.35 * Math.sin(ring * Math.PI)), 0, 7);
        ctx.fill();
        if (ring >= 1) continue;
        ctx.strokeStyle = `rgba(255,250,240,${0.75 * (1 - ring)})`;
        ctx.lineWidth = 2 * m.unit;
        ctx.beginPath();
        ctx.arc(m.x, m.y, r + ring * 15 * m.unit, 0, 7);
        ctx.stroke();
      }
    }

    drawFlying(ctx) {
      for (const s of this.strips) {
        const middle = s.strip.points[Math.floor(s.strip.points.length / 2)];
        ctx.save();
        ctx.globalAlpha = 1 - Math.pow(s.age / 0.6, 2);
        ctx.translate(s.x + middle.x, s.y + middle.y);
        ctx.rotate(s.angle);
        ctx.translate(-middle.x, -middle.y);
        Brow.waxArt.strip(ctx, s.strip.points, s.strip.half, 1);
        ctx.restore();
      }
      for (const f of this.flying) {
        ctx.globalAlpha = 1 - Math.pow(f.age / 0.75, 2);
        Brow.hairs.drawOne(ctx, f.hair);
      }
      ctx.globalAlpha = 1;
      for (const b of this.bits) {
        const t = b.age / b.life;
        const size = b.size * Math.min(1, t * 8) * (1 - t * t);
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.heart ? Math.sin(b.angle) * 0.3 : b.angle);
        ctx.scale(size, size);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        (b.heart ? heart : star)(ctx);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function star(ctx) {
    ctx.moveTo(0, -1);
    ctx.quadraticCurveTo(0.12, -0.12, 1, 0);
    ctx.quadraticCurveTo(0.12, 0.12, 0, 1);
    ctx.quadraticCurveTo(-0.12, 0.12, -1, 0);
    ctx.quadraticCurveTo(-0.12, -0.12, 0, -1);
  }

  function heart(ctx) {
    ctx.moveTo(0, 0.9);
    ctx.bezierCurveTo(-1.5, -0.2, -0.7, -1.1, 0, -0.4);
    ctx.bezierCurveTo(0.7, -1.1, 1.5, -0.2, 0, 0.9);
  }

  Brow.effects = { Effects };
})(window.Brow = window.Brow || {});
