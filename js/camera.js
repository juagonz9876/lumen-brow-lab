/* Zoom and pan. (x, y) is the point of the face shown at the middle of the free area. */
(function (Brow) {
  'use strict';
  const { clamp, lerp, easeInOut } = Brow.util;

  const PORTRAIT = { width: 372, height: 600, x: 0, y: -28 };
  const CLOSE_UP = { width: 282, height: 150, x: 0, y: -34 };
  // Screen pixels kept free around a brow after a turn, where there is room. More above and
  // below: a tip can sit there, and a finger works below its tool.
  const EDGE = { side: 8, end: 64 };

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
      this.free = { width: 1, height: 1, tall: true }; // the area the tray leaves free
      this.chosen = null; // the player's own view, kept while the screen turns
    }

    /**
     * Fits both framings into the area the tray leaves free. A view the player chose keeps
     * its size instead. `brows` holds the edges of both brows, so they can stay in view.
     */
    resize(width, height, inset, brows) {
      const freeW = width - inset.left - inset.right;
      const freeH = height - inset.top - inset.bottom;
      const fit = (frame) => ({ x: frame.x, y: frame.y, scale: Math.min(freeW / frame.width, freeH / frame.height) });
      if (this.view === 'free' && !this.chosen) {
        const { x, y, scale } = this.flight ? this.flight.to : this; // still gliding back: keep where it was going
        this.chosen = { x, y, scale, free: this.free };
      }
      this.width = width;
      this.height = height;
      this.focusX = inset.left + freeW / 2;
      this.focusY = inset.top + freeH / 2;
      this.free = { width: freeW, height: freeH, tall: height > width };
      this.home = fit(PORTRAIT);
      this.near = fit(CLOSE_UP);
      this.near.scale = Math.max(this.near.scale, this.home.scale * 1.3);
      this.flight = null;
      if (this.view === 'free') this.restore(brows);
      else Object.assign(this, this.view === 'near' ? this.near : this.home);
      this.limit();
    }

    /**
     * Puts the player's own view back at the same size. It always starts from the view they
     * chose, so turning there and back ends exactly where it began.
     */
    restore(brows) {
      const { chosen, free } = this;
      Object.assign(this, { x: chosen.x, y: chosen.y, scale: chosen.scale });
      if (free.width === chosen.free.width && free.height === chosen.free.height) return;
      const area = this.toHold(brows, free.tall !== chosen.free.tall);
      if (!area) return;
      this.x = this.slide(this.x, area.left, area.right, free.width, EDGE.side);
      this.y = this.slide(this.y, area.top, area.bottom, free.height, EDGE.end);
    }

    /** What must stay in view: both brows if they fit, or the one nearest the middle. */
    toHold(brows, turned) {
      const { x, y, scale, free: before } = this.chosen;
      const halfW = before.width / 2 / scale;
      const halfH = before.height / 2 / scale;
      const whole = (b) => b.left >= x - halfW && b.right <= x + halfW && b.top >= y - halfH && b.bottom <= y + halfH;
      const partly = (b) => b.right > x - halfW && b.left < x + halfW && b.bottom > y - halfH && b.top < y + halfH;
      const fits = (b) => (b.right - b.left) * scale <= this.free.width && (b.bottom - b.top) * scale <= this.free.height;
      const away = (b) => Math.hypot((b.left + b.right) / 2 - x, (b.top + b.bottom) / 2 - y);
      const nearest = (list) => list.sort((a, b) => away(a) - away(b))[0];
      const seen = brows.filter(whole);
      if (seen.length === 2) {
        const both = {
          left: Math.min(seen[0].left, seen[1].left), right: Math.max(seen[0].right, seen[1].right),
          top: Math.min(seen[0].top, seen[1].top), bottom: Math.max(seen[0].bottom, seen[1].bottom)
        };
        if (fits(both)) return both;
      }
      const one = nearest(seen) || (turned && nearest(brows.filter(partly)));
      return one && fits(one) ? one : null;
    }

    /** Moves the middle of the view just enough to show everything from `low` to `high`. */
    slide(middle, low, high, room, spare) {
      const half = room / 2 / this.scale;
      const edge = Math.min(spare / this.scale, half - (high - low) / 2);
      return clamp(middle, high + edge - half, low - edge + half);
    }

    /** Glides to the portrait ('home') or the brows ('near'). */
    flyTo(view, seconds) {
      this.view = view;
      const to = view === 'near' ? this.near : this.home;
      this.flight = { from: { x: this.x, y: this.y, scale: this.scale }, to, time: 0, seconds };
    }

    /** Remembers the view, so the player can come back to it after the reveal. */
    keepPlace() {
      const { view, x, y, scale, width, height } = this;
      return { view, x, y, scale, width, height };
    }

    /** Glides back to a kept view. If the screen turned since, it goes to the brows instead. */
    returnTo(place, seconds) {
      const isSame = place.width === this.width && place.height === this.height;
      if (place.view !== 'free' || !isSame) {
        this.flyTo(place.view === 'home' ? 'home' : 'near', seconds);
        return;
      }
      this.flyTo('near', seconds);
      this.view = 'free';
      this.flight.to = { x: place.x, y: place.y, scale: place.scale };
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
      // After a turn the size may sit just outside the usual range. Zooming on from there must not jump.
      const least = Math.min(this.scale, this.home.scale * 0.9);
      const most = Math.max(this.scale, this.near.scale * 7);
      this.scale = clamp(this.scale * factor, least, most);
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
      this.chosen = null; // a new choice replaces the old one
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
