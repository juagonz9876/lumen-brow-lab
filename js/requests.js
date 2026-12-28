/* What each client asks for, and the target outline that shows it on both brows. */
(function (Brow) {
  'use strict';
  const { lerp, smooth, smoothClosed } = Brow.util;

  // One wish for each kind of brow. The numbers change that brow's own curve into the target,
  // so every wish suits the face and can be reached with the tools. See browshape.js.
  const WISHES = {
    Natural: { text: 'Soft natural arch', target: { thick: 6.6 } },
    Bushy: { text: 'Tidy my strays', target: { start: 27, end: 120, thick: 8.4 } },
    Sparse: { text: 'Fill my gaps', target: { start: 32, end: 114, thick: 6.4 } },
    Straight: { text: 'Soft and neat', target: { thick: 6.8 } },
    Uneven: { text: 'Make them match', target: { y: -49, arch: 12, thick: 7.6, lopsided: false } }
  };
  const TIPS = 1.6; // room for the ends of the hairs, above and below
  const TAIL = 5; // hairs at the tail reach past the last root

  function forLook(look) {
    const own = Brow.browShape.presets[look.brow];
    const { text, target } = WISHES[own.name];
    const shape = Object.assign({}, own, target);
    return { text, shape, path: outline(shape) };
  }

  /** Middle and half height of the outline at t (0 = inner end, 1 = tail). Right side. */
  function at(shape, t) {
    const p = Brow.browShape.at(shape, t);
    const rise = lerp(3, 1, smooth(0, 0.45, t)); // hairs grow upward from their roots, most at the inner end
    return { x: lerp(shape.start - 1, shape.end + TAIL, t), y: p.y - rise, half: p.half + TIPS };
  }

  /** True if a point is inside the outline, or within `margin` of it. Works for both brows. */
  function holds(shape, x, y, margin) {
    const from = shape.start - 1;
    const to = shape.end + TAIL;
    const away = Math.abs(x);
    if (away < from - margin || away > to + margin) return false;
    const p = at(shape, Math.min(1, Math.max(0, (away - from) / (to - from))));
    return Math.abs(y - p.y) <= p.half + margin;
  }

  function outline(shape) {
    const path = new Path2D();
    const steps = 12;
    for (const side of [-1, 1]) {
      const top = [];
      const bottom = [];
      for (let i = 0; i <= steps; i++) {
        const p = at(shape, i / steps);
        top.push([p.x * side, p.y - p.half]);
        bottom.unshift([p.x * side, p.y + p.half]);
      }
      smoothClosed(path, top.concat(bottom));
    }
    return path;
  }

  /** A soft dashed line, light on a darker edge, so it shows on every skin and hair color. */
  function draw(ctx, request, scale) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(110,58,56,.38)';
    ctx.lineWidth = 3.6 / scale;
    ctx.setLineDash([7 / scale, 6.5 / scale]);
    ctx.stroke(request.path);
    ctx.strokeStyle = '#fff4dc';
    ctx.lineWidth = 2 / scale;
    ctx.stroke(request.path);
    ctx.restore();
  }

  Brow.requests = { WISHES, forLook, at, holds, draw };
})(window.Brow = window.Brow || {});
