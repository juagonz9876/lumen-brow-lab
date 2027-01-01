/* Draws one frame. Still parts are kept as pictures, so a pluck only redraws what moved. */
(function (Brow) {
  'use strict';
  const SIDES = [-1, 1];
  const BROW_BOX = { near: 4, far: 156, top: -112, bottom: -6 }; // face space around one brow

  class Scene {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.still = picture();
      this.brow = { [-1]: picture(), 1: picture() };
      this.lastView = '';
    }

    /** Returns true if one more frame is needed to refresh the kept pictures. */
    draw(game, dpr) {
      const { ctx } = this;
      const { camera, look, brows, effects, mood, tools } = game;
      const view = [camera.x, camera.y, camera.scale, camera.focusX, camera.focusY,
        this.canvas.width, this.canvas.height, dpr, look.seed, Brow.shop.inUse()].join();
      // While zooming, every frame differs, so keeping pictures would be wasted work.
      const steady = view === this.lastView;
      this.lastView = view;

      if (steady) {
        this.keepStill(game, dpr, view);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(this.still.canvas, 0, 0);
      } else {
        paintStill(ctx, game, dpr);
      }

      camera.apply(ctx, dpr);
      Brow.face.drawLive(ctx, look, mood.face, mood.gaze, effects.skin);
      for (const side of SIDES) this.drawBrow(game, dpr, side, steady && view);

      camera.apply(ctx, dpr);
      if (game.outlined) Brow.requests.draw(ctx, game.request, camera.scale);
      effects.drawMarks(ctx, Brow.palette.skins[look.skin].blush);
      tools.drawOnFace(ctx);
      effects.drawFlying(ctx);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (tools.current) tools.current.drawCursor(ctx);
      return !steady;
    }

    keepStill(game, dpr, view) {
      if (this.still.key === view) return;
      this.still.key = view;
      fit(this.still.canvas, this.canvas.width, this.canvas.height);
      paintStill(this.still.ctx, game, dpr);
    }

    /** Draws one brow, shifted by the bounce of the skin under it. */
    drawBrow(game, dpr, side, view) {
      const { ctx } = this;
      const { camera, brows, effects, mood } = game;
      const shift = effects.skin[side];
      const x = shift.x;
      const y = shift.y - mood.face.lift;
      if (!view) {
        camera.apply(ctx, dpr);
        ctx.translate(x, y);
        brows.draw(ctx, side);
        return;
      }
      const kept = this.brow[side];
      const key = `${view},${brows.version[side]}`;
      if (kept.key !== key) this.keepBrow(kept, key, game, dpr, side);
      if (!kept.w) return; // off screen
      ctx.setTransform(1, 0, 0, 1, x * camera.scale * dpr, y * camera.scale * dpr);
      ctx.drawImage(kept.canvas, 0, 0, kept.w, kept.h, kept.x, kept.y, kept.w, kept.h);
    }

    keepBrow(kept, key, game, dpr, side) {
      const { camera, brows } = game;
      const { near, far, top, bottom } = BROW_BOX;
      const a = camera.toScreen(side < 0 ? -far : near, top);
      const b = camera.toScreen(side < 0 ? -near : far, bottom);
      const clampX = (v) => Math.round(Math.min(this.canvas.width + 20, Math.max(-20, v * dpr)));
      const clampY = (v) => Math.round(Math.min(this.canvas.height + 20, Math.max(-20, v * dpr)));
      kept.key = key;
      kept.x = clampX(a.x);
      kept.y = clampY(a.y);
      kept.w = clampX(b.x) - kept.x;
      kept.h = clampY(b.y) - kept.y;
      if (kept.w <= 0 || kept.h <= 0) {
        kept.w = 0;
        return;
      }
      fit(kept.canvas, kept.w, kept.h);
      const s = camera.scale * dpr;
      kept.ctx.setTransform(1, 0, 0, 1, 0, 0);
      kept.ctx.clearRect(0, 0, kept.canvas.width, kept.canvas.height);
      kept.ctx.setTransform(s, 0, 0, s,
        (camera.focusX - camera.x * camera.scale) * dpr - kept.x,
        (camera.focusY - camera.y * camera.scale) * dpr - kept.y);
      brows.draw(kept.ctx, side);
    }
  }

  function picture() {
    const canvas = document.createElement('canvas');
    return { canvas, ctx: canvas.getContext('2d'), key: '' };
  }

  /** Resizing a canvas is slow, so do it only when the size really changes. */
  function fit(canvas, w, h) {
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
  }

  function paintStill(ctx, game, dpr) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    Brow.studio.draw(ctx, game.camera);
    Brow.decor.back(ctx, game.camera);
    game.camera.apply(ctx, dpr);
    Brow.face.drawStill(ctx, game.look, game.camera.scale);
    Brow.decor.front(ctx, game.camera);
  }

  Brow.scene = { Scene };
})(window.Brow = window.Brow || {});
