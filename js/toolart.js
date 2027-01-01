/* Pictures of the tools that follow the pointer. Drawn in screen pixels, tip at (0, 0). */
(function (Brow) {
  'use strict';
  const { linear } = Brow.util;
  const LENGTH = 122;
  const SHINE = [[0, '#ffe9a8'], [0.25, '#e8ab2e'], [0.45, '#fff6d2'], [0.7, '#dd9a1c'], [1, '#ffe08a']];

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

  /** gap = how open the tips are, angle = direction of the handle. isGold = the pair from the shop. */
  function tweezers(ctx, x, y, angle, gap, opacity, isGold) {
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
      ctx.fillStyle = isGold ? linear(ctx, 0, 0, LENGTH, side * 6, SHINE) : linear(ctx, 0, -9, 0, 9, side < 0
        ? [[0, '#fff1cd'], [0.45, '#e9c17c'], [1, '#b98842']]
        : [[0, '#c4934b'], [0.6, '#edc886'], [1, '#b17f39']]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,76,28,.45)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.fillStyle = linear(ctx, 0, -6, 0, 6, isGold ? SHINE : [[0, '#ffe3df'], [0.5, '#efaaa8'], [1, '#cb7a7d']]);
    ctx.beginPath();
    ctx.ellipse(LENGTH - 4, 0, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isGold) {
      ctx.fillStyle = '#fffaf0'; // a pearl
      ctx.beginPath();
      ctx.arc(LENGTH - 4, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Moves to the tip, casts a soft shadow, then paints. `paint` runs twice. */
  function withShadow(ctx, x, y, angle, opacity, paint) {
    for (const shadow of [true, false]) {
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.translate(x + (shadow ? 4 : 0), y + (shadow ? 7 : 0));
      ctx.rotate(angle);
      paint((fill) => {
        ctx.fillStyle = shadow ? 'rgba(110,55,50,.14)' : fill;
        ctx.fill();
      }, shadow);
      ctx.restore();
    }
  }

  function bar(ctx, x, half, length, round) {
    ctx.beginPath();
    ctx.roundRect(x, -half, length, half * 2, round);
  }

  const GOLD = [[0, '#fff1cd'], [0.45, '#e9c17c'], [1, '#b98842']];
  const ROSE = [[0, '#ffe3df'], [0.5, '#efaaa8'], [1, '#cb7a7d']];
  const WOOD = [[0, '#fbe9cf'], [0.5, '#e8c89c'], [1, '#c79d6b']];

  /** A wooden spatula, with warm wax on the end when it is loaded. */
  function spatula(ctx, x, y, angle, loaded, opacity) {
    withShadow(ctx, x, y, angle, opacity, (fill, shadow) => {
      bar(ctx, -4, 7.5, 128, 7.5);
      fill(linear(ctx, 0, -7.5, 0, 7.5, WOOD));
      if (!loaded) return;
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.bezierCurveTo(-10, -13, 14, -13, 30, -8.5);
      ctx.quadraticCurveTo(40, 0, 27, 8.5);
      ctx.bezierCurveTo(12, 13, -10, 12, -9, 0);
      fill(linear(ctx, 0, -11, 0, 11, [[0, '#ffdf9c'], [0.5, '#efb455'], [1, '#c98632']]));
      if (shadow) return;
      ctx.beginPath();
      ctx.ellipse(8, -5, 10, 2, 0.1, 0, Math.PI * 2);
      fill('rgba(255,255,255,.75)');
    });
  }

  /** open = angle between each blade and the middle. */
  function blades(ctx, x, y, angle, open, opacity) {
    withShadow(ctx, x, y, angle, opacity, (fill, shadow) => {
      ctx.scale(0.8, 0.8);
      ctx.translate(46, 0); // the screw
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.rotate(side * open);
        ctx.beginPath();
        ctx.moveTo(-50, side * 0.6);
        ctx.quadraticCurveTo(-24, side * 7.5, 4, side * 5);
        ctx.lineTo(34, side * 7);
        ctx.lineTo(34, side * 2);
        ctx.lineTo(-2, -side * 3);
        ctx.closePath();
        fill(linear(ctx, 0, -8, 0, 8, GOLD));
        ctx.lineWidth = 5;
        ctx.strokeStyle = shadow ? 'rgba(110,55,50,.14)' : '#e59c9c';
        ctx.beginPath();
        ctx.ellipse(48, side * 6, 15, 9, side * 0.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      fill('#fff6e0');
    });
  }

  /** `clear` (0..1) makes everything behind the tips see-through, so the hairs there stay in view. */
  function scissors(ctx, x, y, angle, open, opacity, clear) {
    if (clear < 0.01) {
      blades(ctx, x, y, angle, open, opacity);
      return;
    }
    for (const [from, to, seen] of [[-20, 12, 1], [12, 24, 0.5], [24, 140, 0.22]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.rect(from, -70, to - from, 140);
      ctx.rotate(-angle);
      ctx.translate(-x, -y);
      ctx.clip();
      blades(ctx, x, y, angle, open, opacity * (1 - (1 - seen) * clear));
      ctx.restore();
    }
  }

  function pencil(ctx, x, y, angle, color, opacity) {
    withShadow(ctx, x, y, angle, opacity, (fill) => {
      bar(ctx, 20, 6.5, 92, 3);
      fill(linear(ctx, 0, -6.5, 0, 6.5, ROSE));
      bar(ctx, 98, 6.8, 9, 1);
      fill(linear(ctx, 0, -6.8, 0, 6.8, GOLD));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(22, -6.5);
      ctx.lineTo(22, 6.5);
      ctx.closePath();
      fill(linear(ctx, 0, -6.5, 0, 6.5, WOOD));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(8, -2.4);
      ctx.lineTo(8, 2.4);
      ctx.closePath();
      fill(color);
    });
  }

  /** A little brow comb with a row of fine teeth. */
  function comb(ctx, x, y, angle, opacity, isWide) {
    const teeth = isWide ? 15 : 10;
    const more = (teeth - 10) * 4.4;
    withShadow(ctx, x, y, angle, opacity, (fill) => {
      ctx.beginPath();
      for (let i = 0; i < teeth; i++) ctx.rect(-6 + i * 4.4, -10, 1.9, 13);
      fill('#c98a8c');
      bar(ctx, -9, 4, 50 + more, 4);
      fill(linear(ctx, 0, -4, 0, 4, ROSE));
      bar(ctx, 38 + more, 4.6, 84, 4.6);
      fill(linear(ctx, 0, -4.6, 0, 4.6, GOLD));
    });
  }

  Brow.toolArt = { tweezers, spatula, scissors, pencil, comb };
})(window.Brow = window.Brow || {});
