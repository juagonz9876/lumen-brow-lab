/* How a wax strip looks: glossy when wet, matte when set, and curling as it peels. */
(function (Brow) {
  'use strict';
  const { mix, alpha } = Brow.util;

  function trace(ctx, lines, dx = 0, dy = 0) {
    ctx.beginPath();
    lines.forEach((points) => line(ctx, points, dx, dy));
  }

  function line(ctx, points, dx, dy) {
    ctx.moveTo(points[0].x + dx, points[0].y + dy);
    if (points.length === 1) ctx.lineTo(points[0].x + dx + 0.01, points[0].y + dy);
    for (let i = 1; i < points.length - 1; i++) {
      const next = points[i + 1];
      ctx.quadraticCurveTo(points[i].x + dx, points[i].y + dy, (points[i].x + next.x) / 2 + dx, (points[i].y + next.y) / 2 + dy);
    }
    const end = points[points.length - 1];
    ctx.lineTo(end.x + dx, end.y + dy);
  }

  function strip(ctx, lines, half, set) {
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(120,64,40,.16)';
    ctx.lineWidth = half * 2;
    trace(ctx, lines, half * 0.08, half * 0.2);
    ctx.stroke();
    ctx.strokeStyle = alpha(mix('#c98632', '#cfa877', set), 0.9);
    trace(ctx, lines);
    ctx.stroke();
    ctx.strokeStyle = alpha(mix('#f0b65a', '#efd6b0', set), 0.88);
    ctx.lineWidth = half * 1.78;
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,252,240,${0.72 - set * 0.52})`; // the shine fades as it sets
    ctx.lineWidth = half * (0.3 + set * 0.3);
    trace(ctx, lines, -half * 0.12, -half * 0.42);
    ctx.stroke();
  }

  /** Takes `left` face units off the start of the strip. Returns where it was cut, and the rest. */
  function split(lines, left) {
    for (let n = 0; n < lines.length; n++) {
      const points = lines[n];
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]];
        const size = Math.hypot(b.x - a.x, b.y - a.y);
        if (left <= size && size > 0) {
          const t = left / size;
          const cut = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
          return { cut, rest: [[cut].concat(points.slice(i))].concat(lines.slice(n + 1)) };
        }
        left -= size;
      }
    }
    const last = lines[lines.length - 1].slice(-1);
    return { cut: last[0], rest: [last] };
  }

  /** The stuck part stays flat, and the loose part reaches up to the tool. */
  function peeling(ctx, wax, peel, tip) {
    const { cut, rest } = split(peel.lines, peel.tension * Math.min(peel.curl, wax.length * 0.7));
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

  /** A point halfway along. */
  function middle(lines) {
    const line = lines[Math.floor(lines.length / 2)];
    return line[Math.floor(line.length / 2)];
  }

  Brow.waxArt = { strip, peeling, middle };
})(window.Brow = window.Brow || {});
