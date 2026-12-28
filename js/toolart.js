/* Pictures of the tools that follow the pointer. Drawn in screen pixels, tip at (0, 0). */
(function (Brow) {
  'use strict';
  const { linear } = Brow.util;
  const LENGTH = 122;

  /** One arm, running along +x from the tip. `side` is 1 or -1. */
  function arm(ctx, side, gap) {
    ctx.beginPath();
    ctx.moveTo(0, side * gap);
    ctx.bezierCurveTo(24, side * (gap + 1.5), 44, side * (gap * 0.6 + 8), 78, side * 6.5);
    ctx.quadraticCurveTo(104, side * 5.5, LENGTH, side * 3.5);
    ctx.lineTo(LENGTH, 0);
    ctx.quadraticCurveTo(100, side * 0.6, 78, side * 1.6);
    ctx.bezierCurveTo(46, side * (gap * 0.5 + 3.2), 26, side * (gap * 0.75), 1.5, side * gap * 0.55);
    ctx.closePath();
  }

  /** gap = how open the tips are, angle = direction of the handle. */
  function tweezers(ctx, x, y, angle, gap, opacity) {
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.translate(x, y);
    ctx.save();
    ctx.translate(4, 7);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(110,55,50,.16)';
    for (const side of [-1, 1]) {
      arm(ctx, side, gap);
      ctx.fill();
    }
    ctx.restore();

    ctx.rotate(angle);
    for (const side of [-1, 1]) {
      arm(ctx, side, gap);
      ctx.fillStyle = linear(ctx, 0, -9, 0, 9, side < 0
        ? [[0, '#fff1cd'], [0.45, '#e9c17c'], [1, '#b98842']]
        : [[0, '#c4934b'], [0.6, '#edc886'], [1, '#b17f39']]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,76,28,.45)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.fillStyle = linear(ctx, 0, -6, 0, 6, [[0, '#ffe3df'], [0.5, '#efaaa8'], [1, '#cb7a7d']]);
    ctx.beginPath();
    ctx.ellipse(LENGTH - 4, 0, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  Brow.toolArt = { tweezers };
})(window.Brow = window.Brow || {});
