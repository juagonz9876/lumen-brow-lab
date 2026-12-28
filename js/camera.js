/* Zoom and pan. (x, y) is the point of the face shown at the middle of the free area. */
(function (Brow) {
  'use strict';
  const { clamp, lerp, easeInOut } = Brow.util;

  const PORTRAIT = { width: 372, height: 600, x: 0, y: -28 };
  const CLOSE_UP = { width: 282, height: 150, x: 0, y: -34 };

  class Camera {
    constructor() {
      this.width = this.height = 1;
      this.focusX = this.focusY = 0;
      this.x = this.y = 0;
      this.scale = 1;
      this.home = { x: 0, y: 0, scale: 1 };
      this.near = { x: 0, y: 0, scale: 1 };
      this.flight = null;
      this.view = 'home';
    }

    /** Fits both framings into the area the tray leaves free. */
    resize(width, height, inset) {
      const freeW = width - inset.left - inset.right;
      const freeH = height - inset.top - inset.bottom;
      const fit = (frame) => ({ x: frame.x, y: frame.y, scale: Math.min(freeW / frame.width, freeH / frame.height) });
      const zoom = this.scale / this.home.scale;
      this.width = width;
      this.height = height;
      this.focusX = inset.left + freeW / 2;
      this.focusY = inset.top + freeH / 2;
      this.home = fit(PORTRAIT);
      this.near = fit(CLOSE_UP);
      this.near.scale = Math.max(this.near.scale, this.home.scale * 1.3);
      this.flight = null;
      if (this.view === 'free') this.scale = this.home.scale * zoom;
      else Object.assign(this, this.view === 'near' ? this.near : this.home);
      this.limit();
    }

    /** Glides to the portrait ('home') or the brows ('near'). */
    flyTo(view, seconds) {
      this.view = view;
      const to = view === 'near' ? this.near : this.home;
      this.flight = { from: { x: this.x, y: this.y, scale: this.scale }, to, time: 0, seconds };
    }

    update(dt) {
      const f = this.flight;
      if (!f) return false;
      f.time += dt;
      const t = easeInOut(clamp(f.time / f.seconds, 0, 1));
      this.scale = f.from.scale * Math.pow(f.to.scale / f.from.scale, t);
      // Position follows the zoom, so the move feels like one lens pulling in.
      const span = 1 / f.to.scale - 1 / f.from.scale;
      const k = Math.abs(span) > 1e-6 ? (1 / this.scale - 1 / f.from.scale) / span : t;
      this.x = lerp(f.from.x, f.to.x, k);
      this.y = lerp(f.from.y, f.to.y, k);
      if (f.time >= f.seconds) this.flight = null;
      return true;
    }

    toFace(px, py) {
      return { x: (px - this.focusX) / this.scale + this.x, y: (py - this.focusY) / this.scale + this.y };
    }

    toScreen(x, y) {
      return { x: (x - this.x) * this.scale + this.focusX, y: (y - this.y) * this.scale + this.focusY };
    }

    /** Zooms by a factor while keeping the face point under (px, py) in place. */
    zoomAt(px, py, factor) {
      const before = this.toFace(px, py);
      this.release();
      this.scale = clamp(this.scale * factor, this.home.scale * 0.9, this.near.scale * 7);
      const after = this.toFace(px, py);
      this.x += before.x - after.x;
      this.y += before.y - after.y;
      this.limit();
    }

    panBy(dx, dy) {
      this.release();
      this.x -= dx / this.scale;
      this.y -= dy / this.scale;
      this.limit();
    }

    release() {
      this.flight = null;
      this.view = 'free';
    }

    limit() {
      this.x = clamp(this.x, -150, 150);
      this.y = clamp(this.y, -220, 200);
    }

    apply(ctx, dpr) {
      const s = this.scale * dpr;
      ctx.setTransform(s, 0, 0, s, this.focusX * dpr - this.x * s, this.focusY * dpr - this.y * s);
    }
  }

  Brow.camera = { Camera };
})(window.Brow = window.Brow || {});
