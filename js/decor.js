/* Studio decor from the shop. Placed by the edges of the full view, so it fits every screen. */
(function (Brow) {
  'use strict';
  const { shop, studio } = Brow;
  const { linear, glow, clamp, alpha, random } = Brow.util;
  const gold = Brow.palette.gold;

  /** The part of the room that the full view shows beside the tray. */
  function edges(camera) {
    const { x, y, scale } = studio.place(camera, camera.home);
    const half = camera.free.width / 2;
    return {
      left: (camera.focusX - half - x) / scale,
      right: (camera.focusX + half - x) / scale,
      wall: (camera.width - x) / scale, // where the screen ends, behind a tray at the side
      top: -y / scale,
      bottom: (camera.focusY + camera.free.height / 2 - y) / scale
    };
  }

  /** One curtain, tied back below the middle. `spare` is the cloth beyond the edge. Mirrored for the right. */
  function curtain(ctx, w, top, bottom, spare) {
    const tie = top + (bottom - top) * 0.62;
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(-spare, top);
      ctx.lineTo(w, top);
      ctx.bezierCurveTo(w * 0.98, top + (tie - top) * 0.55, w * 0.72, tie - 50, w * 0.34, tie);
      ctx.bezierCurveTo(w * 0.62, tie + 60, w * 0.66, bottom - 40, w * 0.68, bottom + 60);
      ctx.lineTo(-spare, bottom + 60);
      ctx.closePath();
    };
    ctx.save();
    ctx.translate(7, 4);
    ctx.fillStyle = 'rgba(150,84,78,.16)';
    shape();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = linear(ctx, 0, 0, w, 0, [[0, '#d98f8c'], [0.22, '#f3bdb7'], [0.4, '#dd9a96'], [0.62, '#f6c9c3'], [0.8, '#e2a29d'], [1, '#f4c3bd']]);
    shape();
    ctx.fill();
    ctx.strokeStyle = 'rgba(166,92,90,.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -w * 0.14; x > -spare; x -= w * 0.2) {
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom + 60);
    }
    for (const part of [0.2, 0.42, 0.64, 0.84]) {
      ctx.moveTo(w * part, top);
      ctx.bezierCurveTo(w * part, top + (tie - top) * 0.6, w * part * 0.7, tie - 40, w * part * 0.36, tie);
      ctx.bezierCurveTo(w * part * 0.6, tie + 60, w * part * 0.66, bottom - 20, w * part * 0.68, bottom + 60);
    }
    ctx.stroke();
    ctx.strokeStyle = gold.base;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, tie - 9);
    ctx.quadraticCurveTo(w * 0.2, tie + 7, w * 0.36, tie - 1);
    ctx.stroke();
  }

  function curtains(ctx, { left, right, top, bottom, wall }) {
    const w = clamp((right - left) * 0.2, 70, 190);
    for (const [x, side, spare] of [[left, 1, 30], [right, -1, wall - right + 30]]) {
      ctx.save();
      ctx.translate(x, 0);
      ctx.scale(side, 1);
      curtain(ctx, w, top, bottom, spare);
      ctx.restore();
    }
    ctx.fillStyle = linear(ctx, 0, top, 0, top + 12, [[0, gold.light], [0.5, gold.base], [1, gold.shade]]);
    ctx.fillRect(left - 20, top, wall - left + 40, 11);
  }

  /** Little warm bulbs on a wire that hangs in soft waves around the client. */
  function lights(ctx, { left, right, top, bottom }) {
    const waves = Math.max(2, Math.round((right - left) / 420));
    const step = (right - left) / waves;
    const y = top + clamp((bottom - top) * 0.2, 30, 130);
    const sag = Math.min(70, step * 0.3);
    const at = (wave, t) => ({ x: left + step * (wave + t), y: y + 4 * sag * t * (1 - t) });
    ctx.strokeStyle = alpha(gold.shade, 0.9);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left, y);
    for (let i = 0; i < waves; i++) ctx.quadraticCurveTo(left + step * (i + 0.5), y + sag * 2, left + step * (i + 1), y);
    ctx.stroke();
    const each = Math.max(4, Math.round(step / 42));
    for (let i = 0; i < waves; i++) {
      for (let k = 0; k < each; k++) {
        const p = at(i, (k + 0.5) / each);
        glow(ctx, p.x, p.y + 12, 26, 26, '#ffdf94', 0.95);
        ctx.fillStyle = gold.shade;
        ctx.fillRect(p.x - 2.5, p.y, 5, 6);
        ctx.fillStyle = '#fff8df';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 12, 5, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function rose(ctx, x, y, r, [dark, base, light]) {
    const round = (dx, dy, size, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + dx * r, y + dy * r, size * r, 0, Math.PI * 2);
      ctx.fill();
    };
    for (let i = 0; i < 5; i++) round(Math.cos(i * 1.26 + 0.4) * 0.5, Math.sin(i * 1.26 + 0.4) * 0.46, 0.6, i % 2 ? base : light);
    round(0, 0, 0.62, base);
    ctx.strokeStyle = dark;
    ctx.lineWidth = r * 0.11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [size, from] of [[0.56, 0.3], [0.36, 2.6], [0.17, 4.6]]) {
      ctx.moveTo(x + Math.cos(from) * size * r, y + Math.sin(from) * size * r);
      ctx.arc(x, y, size * r, from, from + 3.6);
    }
    ctx.stroke();
  }

  /** A vase on the counter in front of the client, in the lower left corner of the full view. */
  function roses(ctx, { home, free }) {
    const x = Math.max(home.x - free.width / 2 / home.scale + 56, -250);
    const y = home.y + free.height / 2 / home.scale + 2;
    const rnd = random(8);
    ctx.save();
    ctx.translate(x, y);
    for (let i = 0; i < 12; i++) {
      const a = -2.75 + i * 0.2;
      const r = rnd.range(44, 62);
      ctx.save();
      ctx.translate(0, -52);
      ctx.rotate(a);
      ctx.fillStyle = rnd.pick(['#8f9f78', '#a7b48c', '#7f8f69']);
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.quadraticCurveTo(r * 0.6, -13, r, 0);
      ctx.quadraticCurveTo(r * 0.6, 13, 6, 0);
      ctx.fill();
      ctx.restore();
    }
    const pink = ['#b65f66', '#e39296', '#f3b7b6'];
    const cream = ['#cf9f86', '#f8dccb', '#fff1e6'];
    const blush = ['#c4757a', '#f0adac', '#fbd0cb'];
    for (const [dx, dy, r, color] of [[-25, -76, 15, cream], [24, -79, 15, pink], [1, -99, 16, blush], [-14, -58, 14, pink], [15, -57, 14, cream]]) rose(ctx, dx, dy, r, color);
    ctx.fillStyle = linear(ctx, -20, 0, 20, 0, [[0, '#f4dfd3'], [0.35, '#fffaf4'], [1, '#e2bfb1']]);
    ctx.beginPath();
    ctx.moveTo(-15, -48);
    ctx.bezierCurveTo(-26, -30, -25, -8, -16, 0);
    ctx.lineTo(16, 0);
    ctx.bezierCurveTo(25, -8, 26, -30, 15, -48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = gold.base;
    ctx.beginPath();
    ctx.roundRect(-17, -51, 34, 5, 2.5);
    ctx.fill();
    ctx.restore();
  }

  /** Behind the client. Moves with the room. */
  function back(ctx, camera) {
    const [hasCurtains, hasLights] = [shop.isOn('curtains'), shop.isOn('lights')];
    if (!hasCurtains && !hasLights) return;
    const { x, y, scale } = studio.place(camera, camera);
    const area = edges(camera);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (hasCurtains) curtains(ctx, area);
    if (hasLights) lights(ctx, area); // in front of the curtains
    ctx.restore();
  }

  /** In front of the client. Moves with the face, so it is out of sight in a close-up. */
  function front(ctx, camera) {
    if (shop.isOn('roses')) roses(ctx, camera);
  }

  Brow.decor = { back, front };
})(window.Brow = window.Brow || {});
