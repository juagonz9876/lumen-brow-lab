/* Before and after pictures of the client: for the slider, and to save on the device. */
(function (Brow) {
  'use strict';
  const { STATE } = Brow.hairs;
  const NAME = 'before-and-after.jpg';
  const HAPPY = { lid: 0.74, cheek: 0.62, squeeze: 0, smile: 1, open: 0.62, lift: 2.2 };
  const STRAIGHT_ON = { x: 0, y: 0 };
  const STILL = { [-1]: { x: 0, y: 0 }, 1: { x: 0, y: 0 } };
  const VIEW = { width: 292, height: 190, y: -8 }; // the part of the face that is always in the picture
  const ROUND = 'ui-rounded, "SF Pro Rounded", Nunito, Quicksand, system-ui, sans-serif';

  /** Copies the hairs you can see now, so they can be drawn later. */
  function remember(brows) {
    return brows.sides[-1].concat(brows.sides[1])
      .filter((hair) => hair.state === STATE.GROWN || hair.state === STATE.DRAWN)
      .map((hair) => Object.assign({}, hair));
  }

  /** Paints the client with the given hairs into a box of w x h canvas pixels. */
  function paint(ctx, look, brows, hairs, w, h) {
    const camera = new Brow.camera.Camera();
    const scale = Math.min(w / VIEW.width, h / VIEW.height);
    const spare = Math.max(0, h / scale - VIEW.height); // a tall box shows the smile too
    const spot = { x: 0, y: VIEW.y + Math.min(36, spare * 0.3), scale };
    Object.assign(camera, spot, { width: w, height: h, focusX: w / 2, focusY: h / 2, home: Object.assign({}, spot, { scale: scale * 0.6 }) });
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    Brow.studio.draw(ctx, camera);
    camera.apply(ctx, 1);
    Brow.face.drawStill(ctx, look, scale);
    Brow.face.drawLive(ctx, look, HAPPY, STRAIGHT_ON, STILL);
    ctx.translate(0, -HAPPY.lift);
    brows.drawSome(ctx, hairs);
    ctx.restore();
  }

  function canvasOf(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }

  function pill(ctx, text, x, y) {
    ctx.font = `700 34px ${ROUND}`;
    const w = ctx.measureText(text).width + 52;
    ctx.fillStyle = 'rgba(255,250,244,.94)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 62, 31);
    ctx.fill();
    ctx.fillStyle = '#5b3a3a';
    ctx.fillText(text, x + 26, y + 43);
  }

  function star(ctx, x, y, size, isFull) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 ? size * 0.5 : size;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = isFull ? '#e3b765' : '#f0dcd2';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.28;
    ctx.fill();
    ctx.stroke();
  }

  /** The picture to save: before above, after below, with the wish and the stars. */
  function compose({ look, brows, before, after, stars, wish }) {
    const canvas = canvasOf(1080, 1350);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fbeee6';
    ctx.fillRect(0, 0, 1080, 1350);
    [[before, 'Before', 40], [after, 'After', 634]].forEach(([hairs, label, y]) => {
      const part = canvasOf(1000, 570);
      paint(part.getContext('2d'), look, brows, hairs, 1000, 570);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(40, y, 1000, 570, 44);
      ctx.clip();
      ctx.drawImage(part, 40, y);
      ctx.restore();
      ctx.strokeStyle = '#d9ae68';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(40, y, 1000, 570, 44);
      ctx.stroke();
      pill(ctx, label, 66, y + 26);
    });
    ctx.fillStyle = '#5b3a3a';
    ctx.font = `700 40px ${ROUND}`;
    ctx.fillText(wish, 48, 1292);
    for (let i = 0; i < 5; i++) star(ctx, 776 + i * 60, 1278, 21, i < stars);
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.93));
  }

  /**
   * Hands the picture to the device. Phones and tablets open their share sheet, computers
   * download it. Returns 'saved', 'stopped' (the player closed the sheet) or 'blocked'.
   */
  async function save(blob) {
    const isFramed = window.self !== window.top; // pages inside another page may not save files
    const file = new File([blob], NAME, { type: blob.type });
    const byTouch = window.matchMedia('(pointer: coarse)').matches;
    if (byTouch && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return 'saved';
      } catch (error) {
        if (error.name === 'AbortError') return 'stopped';
      }
    }
    if (isFramed || byTouch) return 'blocked';
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = NAME;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 20000);
    return 'saved';
  }

  Brow.photo = { remember, paint, compose, save };
})(window.Brow = window.Brow || {});
