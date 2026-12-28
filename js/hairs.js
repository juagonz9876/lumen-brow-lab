/* Brow hairs: growing about 600 per brow, and drawing them in a few batches. */
(function (Brow) {
  'use strict';
  const { lerp, clamp, smooth, random, alpha } = Brow.util;

  const PER_BROW = 600;
  const STATE = { GROWN: 0, DORMANT: 1, PLUCKED: 2 }; // dormant follicles are gaps in a sparse brow

  /** Growth direction: upright at the inner end, sweeping flat toward the tail. */
  function growthAngle(t, v, slope) {
    const upright = lerp(1.32, 0.3, smooth(0, 0.42, t));
    const settle = v * lerp(0.1, 0.38, smooth(0.1, 0.6, t)); // top hairs lean down, lower ones up
    return Math.atan(slope) - upright * lerp(1, 0.55, smooth(0.5, 1, t)) - settle;
  }

  function coreHair(rnd, shape) {
    const t = Math.pow(rnd(), 0.94);
    const v = rnd.bell() * 0.35 + rnd.range(-0.8, 0.8);
    const p = Brow.browShape.at(shape, t);
    return {
      x: p.x + rnd.range(-0.8, 0.8),
      y: p.y + v * p.half + 1.6,
      angle: growthAngle(t, v, p.slope) + rnd.bell() * 0.17,
      length: lerp(9.5, 7.2, t) * rnd.range(0.75, 1.2) * lerp(0.85, 1.1, shape.thick / 10),
      thickness: rnd.range(0.55, 0.92) * lerp(1, 0.82, t),
      stray: false
    };
  }

  function strayHair(rnd, shape) {
    const t = rnd.range(-0.1, 1.04);
    const p = Brow.browShape.at(shape, clamp(t, 0, 1));
    const below = rnd() < 0.74;
    const reach = 0.5 + Math.pow(rnd(), 1.5) * (below ? 13 : 9);
    return {
      x: lerp(shape.start, shape.end, t) + rnd.range(-2, 2),
      y: p.y + (below ? p.half + reach : -p.half - reach) + (below ? 1.5 : 0),
      angle: growthAngle(clamp(t, 0, 1), below ? 0.8 : -0.8, p.slope) + rnd.bell() * 0.6,
      length: rnd.range(4.2, 7.5),
      thickness: rnd.range(0.36, 0.58),
      stray: true
    };
  }

  /** Patchy gaps: follicles in thin patches are more likely to be dormant. */
  function isDormant(rnd, hair, cover, phase) {
    if (hair.stray || cover >= 1) return false;
    const patch = 0.5 + 0.5 * Math.sin(hair.x * 0.21 + phase) * Math.sin(hair.x * 0.083 + phase * 2);
    return rnd() > cover * lerp(0.55, 1.45, patch);
  }

  function growBrow(rnd, base, side, tones) {
    const shape = Brow.browShape.forSide(base, side);
    const phase = rnd.range(0, 6);
    const list = [];
    for (let i = 0; i < PER_BROW; i++) {
      const hair = rnd() < shape.strays ? strayHair(rnd, shape) : coreHair(rnd, shape);
      hair.state = isDormant(rnd, hair, shape.cover, phase) ? STATE.DORMANT : STATE.GROWN;
      hair.tone = hair.stray ? 2 + (rnd() < 0.5 ? 1 : 0) : Math.floor(rnd() * 3.4);
      hair.color = tones[hair.tone];
      hair.bend = rnd.range(0.04, 0.2) * hair.length;
      hair.side = side;
      hair.loose = false; // true while a tool holds it, so the batches skip it
      if (side < 0) {
        hair.x = -hair.x;
        hair.angle = Math.PI - hair.angle;
      }
      list.push(hair);
    }
    return list;
  }

  /** Adds one tapered hair to a path: wide at the root, a fine point at the tip. */
  function trace(path, hair) {
    const cos = Math.cos(hair.angle);
    const sin = Math.sin(hair.angle);
    const half = hair.thickness / 2;
    const nx = -sin * half;
    const ny = cos * half;
    const midX = hair.x + cos * hair.length * 0.55 + sin * hair.bend * hair.side;
    const midY = hair.y + sin * hair.length * 0.55 - cos * hair.bend * hair.side;
    const tipX = hair.x + cos * hair.length;
    const tipY = hair.y + sin * hair.length;
    path.moveTo(hair.x + nx, hair.y + ny);
    path.quadraticCurveTo(midX + nx * 0.9, midY + ny * 0.9, tipX, tipY);
    path.quadraticCurveTo(midX - nx * 0.9, midY - ny * 0.9, hair.x - nx, hair.y - ny);
  }

  /** Distance from a point to a hair, treating the hair as a straight line. */
  function distanceTo(hair, x, y) {
    const cos = Math.cos(hair.angle);
    const sin = Math.sin(hair.angle);
    const along = clamp((x - hair.x) * cos + (y - hair.y) * sin, 0, hair.length);
    return Math.hypot(x - hair.x - cos * along, y - hair.y - sin * along);
  }

  class Brows {
    constructor(look) {
      const rnd = random(look.seed + 1000 + look.brow * 31);
      const shape = Brow.browShape.presets[look.brow];
      this.tones = Brow.palette.hairs[look.hair].brow;
      this.shadow = Brow.palette.skins[look.skin].deep;
      this.sides = {
        [-1]: growBrow(rnd, shape, -1, this.tones),
        1: growBrow(rnd, shape, 1, this.tones)
      };
      this.batches = {};
      this.version = { [-1]: 0, 1: 0 }; // goes up with each change, so cached pictures know
    }

    /** Call after a hair on this side changes, so its batches are rebuilt. */
    changed(side) {
      this.batches[side] = null;
      this.version[side]++;
    }

    /** One path per hair tone, so 600 hairs need only a handful of draw calls. */
    build(side) {
      const paths = this.tones.map(() => new Path2D());
      for (const hair of this.sides[side]) {
        if (hair.state === STATE.GROWN && !hair.loose) trace(paths[hair.tone], hair);
      }
      this.batches[side] = paths;
      return paths;
    }

    draw(ctx, side) {
      const paths = this.batches[side] || this.build(side);
      ctx.save();
      ctx.translate(0.35, 0.7);
      ctx.fillStyle = alpha(this.shadow, 0.2);
      paths.forEach((path) => ctx.fill(path));
      ctx.translate(-0.35, -0.7);
      for (let tone = this.tones.length - 1; tone >= 0; tone--) {
        ctx.fillStyle = this.tones[tone];
        ctx.fill(paths[tone]);
      }
      ctx.restore();
    }

    /** The one closest hair within reach, or null. Strays win near ties. */
    pick(x, y, reach) {
      let best = null;
      let bestScore = reach;
      for (const hair of this.sides[x < 0 ? -1 : 1]) {
        if (hair.state !== STATE.GROWN) continue;
        const score = distanceTo(hair, x, y) * (hair.stray ? 0.8 : 1);
        if (score < bestScore) {
          best = hair;
          bestScore = score;
        }
      }
      return best;
    }
  }

  /** Draws a single hair, for the few that are moving on their own. */
  function drawOne(ctx, hair, color) {
    ctx.fillStyle = color || hair.color;
    ctx.beginPath();
    trace(ctx, hair);
    ctx.fill();
  }

  Brow.hairs = { Brows, STATE, drawOne };
})(window.Brow = window.Brow || {});
