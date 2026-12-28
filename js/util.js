/* Small shared helpers: maths, easing, seeded randomness, color mixing, curves. */
(function (Brow) {
  'use strict';

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (lo, hi, v) => {
    const t = clamp((v - lo) / (hi - lo), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /** Seeded random generator, so the same seed always draws the same client. */
  function random(seed) {
    let s = seed >>> 0;
    const next = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.range = (lo, hi) => lo + (hi - lo) * next();
    next.pick = (list) => list[Math.floor(next() * list.length)];
    next.bell = () => (next() + next() + next()) / 1.5 - 1; // about -1..1, mostly near 0
    return next;
  }

  const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, t) => {
    const p = channels(a);
    const q = channels(b);
    return '#' + p.map((v, i) => Math.round(lerp(v, q[i], t)).toString(16).padStart(2, '0')).join('');
  };
  const alpha = (hex, a) => `rgba(${channels(hex).join(',')},${a})`;

  /** Adds a smooth closed curve through the points to a canvas path. */
  function smoothClosed(path, pts) {
    const n = pts.length;
    path.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]];
      path.bezierCurveTo(
        b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6,
        c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6,
        c[0], c[1]
      );
    }
    path.closePath();
    return path;
  }

  /** Point at t on a cubic curve stored as [x0,y0, x1,y1, x2,y2, x3,y3]. */
  function cubicAt(c, t) {
    const u = 1 - t;
    const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [
      k[0] * c[0] + k[1] * c[2] + k[2] * c[4] + k[3] * c[6],
      k[0] * c[1] + k[1] * c[3] + k[2] * c[5] + k[3] * c[7]
    ];
  }

  /** Paints a soft elliptical glow of one color, fading to nothing at the edge. */
  function glow(ctx, x, y, rx, ry, hex, strength) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, alpha(hex, strength));
    g.addColorStop(0.5, alpha(hex, strength * 0.5));
    g.addColorStop(1, alpha(hex, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }

  function linear(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    return g;
  }

  Brow.util = {
    clamp, lerp, smooth, easeInOut, random, mix, alpha, smoothClosed, cubicAt, glow, linear
  };
})(window.Brow = window.Brow || {});
