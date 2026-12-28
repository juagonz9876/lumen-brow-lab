/* Skin, ears, neck, nose and shading. Puts the parts of the client together. */
(function (Brow) {
  'use strict';
  const { smoothClosed, glow, linear, random, alpha, mix } = Brow.util;

  function outline(shape) {
    const { brow, cheek, low, jaw, chin, depth } = shape;
    const right = [
      [0, -212], [78, -196], [brow - 5, -128], [cheek, -30], [low + 3, 58],
      [jaw, depth - 72], [chin, depth - 14]
    ];
    const left = right.slice(1).reverse().map(([x, y]) => [-x, y]);
    return smoothClosed(new Path2D(), right.concat([[0, depth]], left));
  }

  function neck(ctx, skin) {
    ctx.fillStyle = linear(ctx, 0, 150, 0, 300, [[0, skin.shade], [0.35, mix(skin.shade, skin.base, 0.35)], [1, skin.base]]);
    ctx.beginPath();
    ctx.moveTo(-56, 120);
    ctx.bezierCurveTo(-52, 220, -58, 256, -112, 290);
    ctx.lineTo(0, 330);
    ctx.lineTo(112, 290);
    ctx.bezierCurveTo(58, 256, 52, 220, 56, 120);
    ctx.fill();
  }

  function ears(ctx, skin, shape) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.translate(shape.cheek + 1, 16);
      ctx.rotate(0.12);
      ctx.fillStyle = linear(ctx, -12, 0, 18, 0, [[0, skin.shade], [1, skin.base]]);
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = alpha(skin.deep, 0.4);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(1, -2, 8, 20, 0, -1.7, 1.4);
      ctx.stroke();
      ctx.fillStyle = Brow.palette.gold.base;
      ctx.beginPath();
      ctx.arc(1, 35, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff6df';
      ctx.beginPath();
      ctx.arc(-0.5 * side, 33.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function skinShading(ctx, skin, shape) {
    const { cheek, depth } = shape;
    glow(ctx, 0, -92, 100, 62, skin.light, 0.6);
    for (const side of [-1, 1]) {
      glow(ctx, side * (cheek + 12), 10, 58, 210, skin.shade, 0.62);
      glow(ctx, side * 104, depth - 44, 78, 66, skin.shade, 0.55);
      glow(ctx, side * 74, 46, 40, 22, skin.light, 0.55);
      glow(ctx, side * 84, 62, 52, 34, skin.blush, 0.42);
    }
    glow(ctx, 0, depth + 14, 90, 36, skin.shade, 0.6);
    glow(ctx, 0, depth - 28, 26, 14, skin.light, 0.5);
    ctx.fillStyle = linear(ctx, 0, -176, 0, -112, [[0, alpha(skin.deep, 0.5)], [0.4, alpha(skin.shade, 0.4)], [1, alpha(skin.shade, 0)]]);
    ctx.fillRect(-170, -230, 340, 130);
  }

  function nose(ctx, skin) {
    for (const side of [-1, 1]) {
      glow(ctx, side * 21, 0, 15, 44, skin.shade, 0.42);
      glow(ctx, side * 20, 72, 14, 13, skin.shade, 0.4);
    }
    glow(ctx, 0, 14, 9, 58, skin.light, 0.75);
    glow(ctx, 0, 64, 12, 10, skin.light, 0.9);
    glow(ctx, 0, 92, 24, 9, skin.shade, 0.7);
    ctx.lineCap = 'round';
    ctx.strokeStyle = alpha(skin.deep, 0.5);
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(side * 22, 65);
      ctx.bezierCurveTo(side * 28, 72, side * 26, 82, side * 18, 82);
    }
    ctx.moveTo(-7, 85);
    ctx.quadraticCurveTo(0, 89, 7, 85);
    ctx.stroke();
    ctx.fillStyle = alpha(skin.deep, 0.72);
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(side * 7, 83);
      ctx.quadraticCurveTo(side * 12, 77.5, side * 17, 81);
      ctx.quadraticCurveTo(side * 12, 83, side * 7, 83);
    }
    ctx.fill();
  }

  /** Two short lines between the brows while the client winces. */
  function frown(ctx, skin, amount) {
    if (amount < 0.05) return;
    ctx.strokeStyle = alpha(skin.deep, 0.42 * amount);
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(side * 7, -58);
      ctx.quadraticCurveTo(side * 4.5, -47, side * 7.5, -37);
    }
    ctx.stroke();
  }

  /** Freckles, a beauty mark and fine pores. Each set of dots is a single batch. */
  function skinDetail(ctx, look, skin, scale) {
    const rnd = random(look.seed + 77);
    const dots = (count, color, place) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const [x, y, r] = place();
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, 6.3);
      }
      ctx.fill();
    };
    if (look.freckles) {
      dots(58, alpha(skin.deep, 0.3), () => [rnd.bell() * 104, 44 + rnd.bell() * 26, rnd.range(0.7, 1.7)]);
    }
    if (look.mole) dots(1, alpha(skin.deep, 0.85), () => [look.mole * 52, 108, 2.3]);
    if (scale > 2.2) {
      dots(420, alpha(skin.shade, 0.18), () => [rnd.range(-126, 126), rnd.range(-112, -24), rnd.range(0.2, 0.42)]);
    }
  }

  /** Everything that never moves. The scene keeps a picture of this and reuses it. */
  function drawStill(ctx, look, scale) {
    const skin = Brow.palette.skins[look.skin];
    const shape = Brow.looks.faces[look.face];
    const path = outline(shape);
    Brow.hairstyle.back(ctx, look);
    neck(ctx, skin);
    Brow.hairstyle.cape(ctx);
    ears(ctx, skin, shape);
    ctx.fillStyle = skin.base;
    ctx.fill(path);
    ctx.save();
    ctx.clip(path);
    skinShading(ctx, skin, shape);
    ctx.restore();
    nose(ctx, skin);
    skinDetail(ctx, look, skin, scale);
    Brow.hairstyle.front(ctx, look);
  }

  /** Eyes, mouth, blush and frown. `tug` is how far each side's skin is being pulled. */
  function drawLive(ctx, look, mood, gaze, tug) {
    const skin = Brow.palette.skins[look.skin];
    for (const side of [-1, 1]) glow(ctx, side * 84, 62, 52, 34, skin.blush, mood.cheek * 0.26);
    frown(ctx, skin, mood.squeeze);
    Brow.eyes.draw(ctx, look, mood, gaze, tug);
    Brow.mouth.draw(ctx, look, mood);
  }

  Brow.face = { drawStill, drawLive };
})(window.Brow = window.Brow || {});
