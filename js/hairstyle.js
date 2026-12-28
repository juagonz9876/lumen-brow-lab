/* Head hair, spa headband and salon cape. Everything that frames the face. */
(function (Brow) {
  'use strict';
  const { smoothClosed, linear, random, alpha, mix } = Brow.util;
  const gold = Brow.palette.gold;

  const mirrored = (half) => half.concat(half.slice().reverse()
    .filter(([x]) => x !== 0).map(([x, y]) => [-x, y]));

  const backShapes = {
    bob: [[0, -248], [92, -230], [158, -150], [176, -20], [178, 90], [158, 168], [112, 182], [70, 150], [0, 140]],
    waves: [[0, -248], [94, -230], [160, -148], [172, -30], [192, 70], [178, 170], [204, 270], [182, 372], [112, 392], [60, 320], [0, 300]],
    bun: [[0, -240], [88, -224], [146, -146], [148, -50], [118, 30], [0, 60]],
    crop: [[0, -240], [92, -224], [150, -146], [151, -40], [138, 24], [0, 60]]
  };

  function blob(ctx, x, y, r) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }

  function curls(ctx, color) {
    const rnd = random(5);
    [[color.back, 0], [color.base, -9]].forEach(([fill, lift], layer) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (let i = 0; i <= 22; i++) {
        const a = Math.PI * (0.86 + (1.28 * i) / 22);
        const r = rnd.range(168, 188) - layer * 12;
        blob(ctx, Math.cos(a) * r * 0.98, Math.sin(a) * r * 1.12 - 58 + lift, rnd.range(34, 48) - layer * 7);
      }
      ctx.fill();
    });
    ctx.fillStyle = color.back;
    ctx.fillRect(-140, -190, 280, 220);
    ctx.strokeStyle = alpha(color.light, 0.45);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 34; i++) {
      const a = rnd.range(Math.PI * 0.95, Math.PI * 2.05);
      const r = rnd.range(158, 198);
      const x = Math.cos(a) * r * 0.98;
      const y = Math.sin(a) * r * 1.12 - 62;
      const size = rnd.range(8, 15);
      ctx.moveTo(x + size * Math.cos(3.5), y + size * Math.sin(3.5));
      ctx.arc(x, y, size, 3.5, 5.6);
    }
    ctx.stroke();
  }

  function back(ctx, look) {
    const color = Brow.palette.hairs[look.hair];
    if (look.style === 'curls') return curls(ctx, color);
    if (look.style === 'bun') bun(ctx, color);
    ctx.fillStyle = linear(ctx, 0, -240, 0, 380, [[0, color.base], [0.45, color.back], [1, mix(color.back, color.base, 0.6)]]);
    ctx.beginPath();
    smoothClosed(ctx, mirrored(backShapes[look.style]));
    ctx.fill();
    if (look.style !== 'waves' && look.style !== 'bob') return;
    ctx.save();
    ctx.clip();
    lengths(ctx, look.style, color);
    ctx.restore();
  }

  function lengths(ctx, style, color) {
    const end = style === 'waves' ? 400 : 190;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = side * (128 + i * 8);
        ctx.strokeStyle = alpha(i % 2 ? color.light : color.base, 0.42);
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(x, -80);
        ctx.bezierCurveTo(x + side * 24, end * 0.25, x - side * 10, end * 0.6, x + side * (i - 2) * 4, end);
        ctx.stroke();
      }
    }
  }

  function bun(ctx, color) {
    ctx.fillStyle = linear(ctx, -50, -330, 50, -220, [[0, color.light], [0.4, color.base], [1, color.back]]);
    ctx.beginPath();
    ctx.ellipse(0, -272, 62, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = alpha(color.back, 0.5);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(6, -270, 40, 31, 0.3, 0.6, 5.2);
    ctx.moveTo(24, -268);
    ctx.ellipse(4, -268, 20, 15, 0.3, 0, 4.6);
    ctx.stroke();
  }

  /** Swept-back hair above the forehead, then the plush headband over its edge. */
  function front(ctx, look) {
    const color = Brow.palette.hairs[look.hair];
    ctx.fillStyle = linear(ctx, 0, -246, 0, -120, [[0, color.base], [0.35, color.light], [0.75, color.base], [1, color.back]]);
    ctx.beginPath();
    ctx.moveTo(-146, -84);
    ctx.bezierCurveTo(-156, -190, -92, -244, 0, -244);
    ctx.bezierCurveTo(92, -244, 156, -190, 146, -84);
    ctx.bezierCurveTo(118, -140, 60, -160, 0, -160);
    ctx.bezierCurveTo(-60, -160, -118, -140, -146, -84);
    ctx.fill();
    ctx.strokeStyle = alpha(color.back, 0.4);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = -9; i <= 9; i++) {
      ctx.moveTo(i * 14, -178 + i * i * 0.5);
      ctx.quadraticCurveTo(i * 13, -210 + Math.abs(i) * 4, i * 7.4, -243 + i * i * 0.42);
    }
    ctx.stroke();
    headband(ctx, Brow.palette.bands[look.band]);
  }

  function headband(ctx, color) {
    ctx.beginPath();
    ctx.moveTo(-147, -90);
    ctx.bezierCurveTo(-128, -132, -66, -150, 0, -150);
    ctx.bezierCurveTo(66, -150, 128, -132, 147, -90);
    ctx.lineTo(151, -122);
    ctx.bezierCurveTo(128, -176, 66, -196, 0, -196);
    ctx.bezierCurveTo(-66, -196, -128, -176, -151, -122);
    ctx.closePath();
    ctx.fillStyle = linear(ctx, 0, -196, 0, -110, [[0, color.base], [0.3, color.light], [0.6, color.base], [1, color.shade]]);
    ctx.fill();
    ctx.strokeStyle = alpha(color.shade, 0.4);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = -8; i <= 8; i++) {
      const y = i * i * 0.92;
      ctx.moveTo(i * 17, -188 + y);
      ctx.quadraticCurveTo(i * 17.6 + 2, -172 + y, i * 17, -157 + y);
    }
    ctx.stroke();
    bow(ctx, color);
  }

  function bow(ctx, color) {
    ctx.save();
    ctx.translate(58, -184);
    ctx.rotate(0.3);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = linear(ctx, 0, -20, 44, 20, [[0, color.shade], [0.35, color.base], [1, color.light]]);
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.bezierCurveTo(14, -34, 54, -36, 48, -4);
      ctx.bezierCurveTo(54, 26, 16, 26, 2, 0);
      ctx.fill();
      ctx.strokeStyle = alpha(color.shade, 0.6);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(9, -1);
      ctx.quadraticCurveTo(22, -9, 33, -8);
      ctx.moveTo(9, 2);
      ctx.quadraticCurveTo(20, 7, 29, 6);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = color.light;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9.5, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = alpha(color.shade, 0.7);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function cape(ctx) {
    ctx.beginPath();
    ctx.moveTo(-64, 262);
    ctx.bezierCurveTo(-110, 296, -250, 300, -292, 392);
    ctx.lineTo(-360, 1500);
    ctx.lineTo(360, 1500);
    ctx.lineTo(292, 392);
    ctx.bezierCurveTo(250, 300, 110, 296, 64, 262);
    ctx.quadraticCurveTo(0, 318, -64, 262);
    ctx.fillStyle = linear(ctx, 0, 260, 0, 720, [[0, '#fff6ee'], [0.3, '#fbe0d8'], [1, '#eebbb3']]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(196,124,116,.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    [[-60, -190], [-26, -70], [26, 70], [60, 190]].forEach(([from, to]) => {
      ctx.moveTo(from, 306 - Math.abs(from) * 0.4);
      ctx.quadraticCurveTo(from * 1.3, 400, to, 640);
    });
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.lineWidth = 9;
    ctx.strokeStyle = gold.base;
    ctx.beginPath();
    ctx.moveTo(-65, 262);
    ctx.quadraticCurveTo(0, 320, 65, 262);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = gold.light;
    ctx.stroke();
  }

  Brow.hairstyle = { back, front, cape };
})(window.Brow = window.Brow || {});
