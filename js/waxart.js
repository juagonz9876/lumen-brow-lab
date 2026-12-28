/* How a wax strip looks: glossy when wet, matte when set, and curling as it peels. */
(function (Brow) {
  'use strict';
  const { mix, alpha } = Brow.util;

  function line(ctx, points, dx = 0, dy = 0) {
    ctx.beginPath();
    ctx.moveTo(points[0].x + dx, points[0].y + dy);
    if (points.length === 1) ctx.lineTo(points[0].x + dx + 0.01, points[0].y + dy);
    for (let i = 1; i < points.length - 1; i++) {
      const next = points[i + 1];
      ctx.quadraticCurveTo(points[i].x + dx, points[i].y + dy, (points[i].x + next.x) / 2 + dx, (points[i].y + next.y) / 2 + dy);
    }
    const end = points[points.length - 1];
    ctx.lineTo(end.x + dx, end.y + dy);
  }

  function strip(ctx, points, half, set) {
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(120,64,40,.16)';
    ctx.lineWidth = half * 2;
    line(ctx, points, half * 0.08, half * 0.2);
    ctx.stroke();
    ctx.strokeStyle = alpha(mix('#c98632', '#cfa877', set), 0.9);
    line(ctx, points);
    ctx.stroke();
    ctx.strokeStyle = alpha(mix('#f0b65a', '#efd6b0', set), 0.88);
    ctx.lineWidth = half * 1.78;
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,252,240,${0.72 - set * 0.52})`; // the shine fades as it sets
    ctx.lineWidth = half * (0.3 + set * 0.3);
    line(ctx, points, -half * 0.12, -half * 0.42);
    ctx.stroke();
  }

  /** Splits a line of points at a share of its length. */
  function split(points, share) {
    const sizes = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
    let left = sizes.reduce((sum, size) => sum + size, 0) * share;
    for (let i = 0; i < sizes.length; i++) {
      if (left <= sizes[i] && sizes[i] > 0) {
        const t = left / sizes[i];
        const cut = {
          x: points[i].x + (points[i + 1].x - points[i].x) * t,
          y: points[i].y + (points[i + 1].y - points[i].y) * t
        };
        return { cut, rest: [cut].concat(points.slice(i + 1)) };
      }
      left -= sizes[i];
    }
    return { cut: points[points.length - 1], rest: points.slice(-1) };
  }

  /** The stuck part stays flat, and the loose part reaches up to the tool. */
  function peeling(ctx, wax, peel, tip) {
    const { cut, rest } = split(peel.points, peel.tension * 0.7);
    strip(ctx, rest, wax.half, 1);
    const reach = 0.35 + peel.tension * 0.5;
    const end = { x: cut.x + (tip.x - cut.x) * reach, y: cut.y + (tip.y - cut.y) * reach };
    const bend = { x: (cut.x + end.x) / 2, y: (cut.y + end.y) / 2 - wax.half * 0.8 };
    ctx.lineCap = 'round';
    for (const [color, width, drop] of [['rgba(110,60,40,.2)', 2, 0.5], ['#c99a62', 1.9, 0], ['#fbe6c6', 1.6, 0]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wax.half * width;
      ctx.beginPath();
      ctx.moveTo(cut.x, cut.y + wax.half * drop);
      ctx.quadraticCurveTo(bend.x, bend.y + wax.half * drop, end.x, end.y + wax.half * drop);
      ctx.stroke();
    }
  }

  Brow.waxArt = { strip, peeling };
})(window.Brow = window.Brow || {});
