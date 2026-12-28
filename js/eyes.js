/* Eyes with moving lids and gaze. Drawn once facing right, then mirrored. */
(function (Brow) {
  'use strict';
  const { lerp, cubicAt, glow, linear, alpha, mix } = Brow.util;
  const CENTER = 67;

  /** Lid curves for an eye shape, at the current openness. Outer corner is +x. */
  function lids(eye, mood) {
    const { w, top, bottom, tilt } = eye;
    const low = lerp(bottom, bottom * 0.1, mood.cheek);
    const shut = lerp(low * 0.95 + 4, -7, mood.squeeze); // squeezed lids bow upward
    const open = mood.lid;
    const upper = [-w, 3,
      -w * 0.52, lerp(shut, -top * 1.05, open),
      w * 0.5, lerp(shut, -top * 1.22 - tilt * 0.5, open),
      w, -tilt];
    const lower = [-w, 3, -w * 0.4, lerp(low + 3, shut, mood.squeeze), w * 0.62, lerp(low + 2 - tilt * 0.3, shut, mood.squeeze), w, -tilt];
    return { upper, lower };
  }

  const along = (ctx, c) => ctx.bezierCurveTo(c[2], c[3], c[4], c[5], c[6], c[7]);
  const backAlong = (ctx, c) => ctx.bezierCurveTo(c[4], c[5], c[2], c[3], c[0], c[1]);

  function opening(ctx, upper, lower) {
    ctx.beginPath();
    ctx.moveTo(upper[0], upper[1]);
    along(ctx, upper);
    backAlong(ctx, lower);
    ctx.closePath();
  }

  function ball(ctx, eye, iris, gaze, side) {
    ctx.fillStyle = linear(ctx, 0, -20, 0, 14, [[0, '#d9c8c4'], [0.4, '#fbf4f0'], [1, '#f2e4df']]);
    ctx.fillRect(-60, -60, 120, 120);
    glow(ctx, -eye.w, 3, 10, 9, '#e79a92', 0.7);

    const x = gaze.x * side;
    const y = -3 + gaze.y;
    const r = eye.iris;
    const g = ctx.createRadialGradient(x, y + r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, iris.light);
    g.addColorStop(0.55, iris.base);
    g.addColorStop(0.86, iris.rim);
    g.addColorStop(1, alpha(iris.rim, 0.75));
    disc(ctx, x, y, r, g);
    fibres(ctx, x, y, r, iris);
    disc(ctx, x, y, r * 0.44, '#150d0d');
    ctx.fillStyle = linear(ctx, 0, -20, 0, 0, [[0, 'rgba(60,28,30,.5)'], [1, 'rgba(60,28,30,0)']]);
    ctx.fillRect(-60, -60, 120, 60);
    disc(ctx, x - r * 0.34 * side, y - r * 0.4, r * 0.25, 'rgba(255,255,255,.95)');
    disc(ctx, x + r * 0.36 * side, y + r * 0.38, r * 0.12, 'rgba(255,255,255,.6)');
  }

  function disc(ctx, x, y, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function fibres(ctx, x, y, r, iris) {
    ctx.strokeStyle = alpha(iris.light, 0.4);
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      ctx.moveTo(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45);
      ctx.lineTo(x + Math.cos(a) * r * (0.68 + (i % 3) * 0.06), y + Math.sin(a) * r * (0.68 + (i % 3) * 0.06));
    }
    ctx.stroke();
  }

  /** A soft liner that thickens outward, plus curved lashes in one batch. */
  function lashes(ctx, eye, upper, lower, open) {
    const ink = '#2a1719';
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(upper[0], upper[1]);
    along(ctx, upper);
    ctx.lineTo(eye.w + 7.5, -eye.tilt - 5.5 * open + 2);
    ctx.bezierCurveTo(upper[4] + 3, upper[5] - 4.4, upper[2], upper[3] - 2.4, upper[0], upper[1]);
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i <= 17; i++) {
      const t = 0.14 + (i / 17) * 0.84;
      const [x, y] = cubicAt(upper, t);
      const size = lerp(4, 10.5, t) * (i % 2 ? 1 : 0.8);
      const a = lerp(-1.9, -0.45, t);
      const lift = lerp(-0.75, 1, open); // closed lids point the lashes down
      const dx = Math.cos(a) * size;
      const dy = Math.sin(a) * size * lift;
      ctx.moveTo(x - 0.7, y);
      ctx.quadraticCurveTo(x + dx * 0.7, y + dy * 0.3, x + dx, y + dy);
      ctx.quadraticCurveTo(x + dx * 0.75 + 0.6, y + dy * 0.3, x + 0.8, y);
    }
    ctx.fill();

    ctx.strokeStyle = alpha(ink, 0.42);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let i = 0; i < 11; i++) {
      const t = 0.36 + i * 0.056;
      const [x, y] = cubicAt(lower, t);
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 0.6, y + 2, x + 2.2, y + 3.6);
    }
    ctx.stroke();
  }

  function creases(ctx, eye, upper, skin, mood) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = alpha(skin.deep, 0.62);
    ctx.lineWidth = 1.5;
    const gap = eye.crease + (1 - mood.lid) * 13;
    ctx.beginPath();
    ctx.moveTo(upper[0] + 4, upper[1] - gap * 0.72);
    ctx.bezierCurveTo(upper[2], upper[3] - gap, upper[4], upper[5] - gap, upper[6] + 3, upper[7] - gap * 0.55);
    ctx.stroke();
    if (mood.squeeze < 0.05) return;
    ctx.strokeStyle = alpha(skin.deep, 0.5 * mood.squeeze);
    ctx.beginPath();
    [[-5, -7], [0, 0], [5, 7]].forEach(([from, to]) => {
      ctx.moveTo(eye.w + 9, from - eye.tilt);
      ctx.quadraticCurveTo(eye.w + 14, from - eye.tilt, eye.w + 19, to * 1.3 - eye.tilt);
    });
    ctx.stroke();
  }

  function drawOne(ctx, look, mood, gaze, side, tug) {
    const eye = Brow.looks.eyes[look.eye];
    const skin = Brow.palette.skins[look.skin];
    const { upper, lower } = lids(eye, mood);
    ctx.save();
    ctx.translate(tug.x * 0.4, tug.y * 0.4);
    ctx.scale(side, 1);
    ctx.translate(CENTER, 0);
    glow(ctx, 2, -10, 47, 27, mix(skin.shade, skin.blush, 0.4), 0.55);
    glow(ctx, 3, 16, 38, 12, skin.shade, 0.32);
    opening(ctx, upper, lower);
    ctx.save();
    ctx.clip();
    ball(ctx, eye, Brow.palette.irises[look.iris], gaze, side);
    ctx.restore();
    ctx.strokeStyle = alpha(skin.deep, 0.5);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(lower[0], lower[1]);
    along(ctx, lower);
    ctx.stroke();
    creases(ctx, eye, upper, skin, mood);
    lashes(ctx, eye, upper, lower, mood.lid);
    ctx.restore();
  }

  function draw(ctx, look, mood, gaze, tug) {
    drawOne(ctx, look, mood, gaze, -1, tug[-1]);
    drawOne(ctx, look, mood, gaze, 1, tug[1]);
  }

  Brow.eyes = { draw };
})(window.Brow = window.Brow || {});
