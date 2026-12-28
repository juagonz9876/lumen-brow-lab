/* Lips that smile, purse and open a little. */
(function (Brow) {
  'use strict';
  const { linear, alpha, mix, glow, lerp } = Brow.util;
  const Y = 130;

  function draw(ctx, look, mood) {
    const skin = Brow.palette.skins[look.skin];
    const w = 41 + mood.smile * 7;
    const corner = Y - mood.smile * 8;
    const middle = Y + 1.5 + mood.smile * 2.5;
    const gap = mood.open * 13;
    const full = lerp(1, 0.82, mood.open);
    const floor = middle + gap + 15 * full;

    glow(ctx, 0, floor + 9, 32, 9, skin.shade, 0.6);

    if (gap > 0.3) {
      ctx.beginPath();
      ctx.moveTo(-w + 3, corner);
      ctx.quadraticCurveTo(0, middle * 2 - corner - 3, w - 3, corner);
      ctx.quadraticCurveTo(0, (middle + gap) * 2 - corner + 3, -w + 3, corner);
      ctx.fillStyle = '#6d2830';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#fffaf5';
      ctx.fillRect(-w * 0.76, corner - 4, w * 1.52, middle - corner + 4 + gap * 0.55);
      ctx.restore();
    }

    // Lower lip
    ctx.beginPath();
    ctx.moveTo(-w, corner);
    ctx.quadraticCurveTo(0, (middle + gap) * 2 - corner, w, corner);
    ctx.bezierCurveTo(w * 0.62, floor - 1, w * 0.34, floor + 1, 0, floor);
    ctx.bezierCurveTo(-w * 0.34, floor + 1, -w * 0.62, floor - 1, -w, corner);
    ctx.fillStyle = linear(ctx, 0, middle + gap, 0, floor, [[0, skin.lip], [0.55, mix(skin.lip, skin.light, 0.28)], [1, skin.lip]]);
    ctx.fill();

    // Upper lip
    ctx.beginPath();
    ctx.moveTo(-w, corner);
    ctx.bezierCurveTo(-w * 0.6, Y - 6, -20, Y - 12, -10, Y - 11.5);
    ctx.quadraticCurveTo(-4, Y - 11.5, 0, Y - 8.5);
    ctx.quadraticCurveTo(4, Y - 11.5, 10, Y - 11.5);
    ctx.bezierCurveTo(20, Y - 12, w * 0.6, Y - 6, w, corner);
    ctx.quadraticCurveTo(0, middle * 2 - corner, -w, corner);
    ctx.fillStyle = linear(ctx, 0, Y - 12, 0, middle + 2, [[0, mix(skin.lip, skin.base, 0.12)], [1, mix(skin.lip, skin.deep, 0.35)]]);
    ctx.fill();

    ctx.lineCap = 'round';
    ctx.strokeStyle = alpha(skin.deep, 0.75);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-w - 1, corner - 0.5);
    ctx.quadraticCurveTo(0, middle * 2 - corner, w + 1, corner - 0.5);
    ctx.stroke();

    glow(ctx, 3, middle + gap + 7 * full, 17, 4, '#ffffff', 0.5);
    for (const side of [-1, 1]) glow(ctx, side * (w + 3), corner, 7, 6, skin.shade, 0.32);
  }

  Brow.mouth = { draw };
})(window.Brow = window.Brow || {});
