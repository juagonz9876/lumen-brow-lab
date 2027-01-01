/* The boutique studio behind the client. Painted once, then reused as a picture. */
(function (Brow) {
  'use strict';
  const { glow, linear, random } = Brow.util;
  const gold = Brow.palette.gold;

  const WIDTH = 2000;
  const HEIGHT = 1700;
  const SCALE = 0.7; // Painted small on purpose: enlarging it gives a soft, out-of-focus look.
  let picture = null;

  function wall(ctx) {
    ctx.fillStyle = linear(ctx, 0, -850, 0, 850, [[0, '#fbe9e1'], [0.55, '#f5d3ca'], [1, '#e9b8b0']]);
    ctx.fillRect(-1000, -850, WIDTH, HEIGHT);
    for (let x = -960; x < 1000; x += 240) panel(ctx, x, -560, 200, 640);
    ctx.fillStyle = '#fbeadf';
    ctx.fillRect(-1000, 130, WIDTH, 16);
    ctx.fillStyle = 'rgba(178,112,104,.22)';
    ctx.fillRect(-1000, 146, WIDTH, 7);
    glow(ctx, -420, -420, 640, 620, '#fff6e6', 0.75);
    glow(ctx, 520, -380, 560, 560, '#fff1de', 0.6);
  }

  function panel(ctx, x, y, w, h) {
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,250,244,.75)';
    ctx.strokeRect(x, y, w, h);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(196,132,122,.28)';
    ctx.strokeRect(x + 4, y + 4, w, h);
  }

  function archPath(ctx, half, top, bottom) {
    ctx.beginPath();
    ctx.moveTo(-half, bottom);
    ctx.lineTo(-half, top + half);
    ctx.arc(0, top + half, half, Math.PI, 0);
    ctx.lineTo(half, bottom);
    ctx.closePath();
  }

  function mirror(ctx) {
    glow(ctx, 0, -170, 430, 470, '#fff3d6', 0.9);
    archPath(ctx, 238, -412, 420);
    ctx.fillStyle = linear(ctx, -238, -400, 238, 300, [[0, gold.light], [0.35, gold.base], [0.6, gold.light], [1, gold.shade]]);
    ctx.fill();
    archPath(ctx, 224, -398, 420);
    ctx.fillStyle = linear(ctx, -200, -400, 200, 300, [[0, '#fffaf3'], [0.45, '#fbe6dc'], [1, '#efc9bf']]);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    [[-190, 70], [-90, 24]].forEach(([x, w]) => {
      ctx.beginPath();
      ctx.moveTo(x + 230, -420);
      ctx.lineTo(x + 230 + w, -420);
      ctx.lineTo(x - 130 + w, 300);
      ctx.lineTo(x - 130, 300);
      ctx.fill();
    });
    ctx.restore();
  }

  function lamp(ctx, x, y) {
    ctx.strokeStyle = gold.shade;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, -850);
    ctx.lineTo(x, y - 34);
    ctx.stroke();
    glow(ctx, x, y + 6, 130, 130, '#ffedc0', 0.95);
    ctx.fillStyle = gold.base;
    ctx.fillRect(x - 9, y - 42, 18, 18);
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.arc(x, y, 27, 0, Math.PI * 2);
    ctx.fill();
  }

  function shelf(ctx, x, y, w) {
    ctx.fillStyle = 'rgba(160,96,88,.16)';
    ctx.fillRect(x + 6, y + 14, w - 12, 16);
    ctx.fillStyle = '#fff8f0';
    ctx.fillRect(x, y, w, 13);
    ctx.fillStyle = gold.base;
    ctx.fillRect(x, y + 12, w, 4);
  }

  function bottle(ctx, x, y, w, h, color, cap) {
    ctx.fillStyle = linear(ctx, x, 0, x + w, 0, [[0, color], [0.3, '#fffaf5'], [0.5, color], [1, color]]);
    ctx.beginPath();
    ctx.roundRect(x, y - h, w, h, Math.min(w, h) * 0.24);
    ctx.fill();
    ctx.fillStyle = cap;
    ctx.fillRect(x + w * 0.28, y - h - h * 0.2, w * 0.44, h * 0.2);
  }

  function shelves(ctx) {
    const rnd = random(12);
    const tints = ['#f0b0ab', '#f8dcc0', '#e6c088', '#d6dabf', '#f6cdc8', '#d98f8c'];
    [[-660, -250], [-660, -60], [350, -250], [350, -60]].forEach(([x, y]) => {
      shelf(ctx, x, y, 310);
      for (let at = x + 20; at < x + 250;) {
        const w = rnd.range(24, 46);
        bottle(ctx, at, y, w, rnd.range(38, 92), rnd.pick(tints), rnd() < 0.6 ? gold.base : '#fff5ea');
        at += w + rnd.range(8, 24);
      }
    });
    plant(ctx, 612, -250, rnd);
    plant(ctx, -410, -60, rnd);
  }

  function plant(ctx, x, y, rnd) {
    for (let i = 0; i < 15; i++) {
      const a = rnd.range(-2.75, -0.4);
      const r = rnd.range(46, 94);
      ctx.save();
      ctx.translate(x, y - 34);
      ctx.rotate(a);
      ctx.fillStyle = rnd.pick(['#a3b08a', '#8a9b74', '#bcc7a2']);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(r * 0.5, -17, r, 0);
      ctx.quadraticCurveTo(r * 0.5, 17, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#fff6ee';
    ctx.beginPath();
    ctx.roundRect(x - 26, y - 42, 52, 42, 10);
    ctx.fill();
  }

  function paint() {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH * SCALE;
    canvas.height = HEIGHT * SCALE;
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);
    ctx.translate(WIDTH / 2, HEIGHT / 2);
    wall(ctx);
    shelves(ctx);
    mirror(ctx);
    [[-310, -400], [310, -400], [-780, -330], [780, -330]].forEach(([x, y]) => lamp(ctx, x, y));
    return canvas;
  }

  /** Where the room is on the screen for a view: its middle, and its scale. */
  function place(camera, view) {
    const depth = 0.3;
    const home = camera.home;
    const ratio = Math.pow(view.scale / home.scale, depth);
    const scale = Math.max(home.scale * ratio, camera.width / WIDTH, camera.height / HEIGHT);
    const spareX = (WIDTH * scale - camera.width) / 2;
    const spareY = (HEIGHT * scale - camera.height) / 2;
    const { clamp } = Brow.util;
    const x = camera.focusX + clamp((home.x - view.x) * scale * depth - home.x * scale, -spareX, spareX);
    const y = camera.focusY + clamp((home.y - view.y) * scale * depth - home.y * scale, -spareY, spareY);
    return { x, y, scale };
  }

  /** Draws the studio further away than the client, so it drifts less when zooming. */
  function draw(ctx, camera) {
    picture = picture || paint();
    const { x, y, scale } = place(camera, camera);
    ctx.drawImage(picture, x - WIDTH * scale / 2, y - HEIGHT * scale / 2, WIDTH * scale, HEIGHT * scale);
  }

  Brow.studio = { draw, place };
})(window.Brow = window.Brow || {});
