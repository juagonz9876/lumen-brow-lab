/* Pointer Events for mouse, touch and pencil: drag to pan, pinch or wheel to zoom. */
(function (Brow) {
  'use strict';

  /** Wires the canvas. `on` receives pan(dx, dy), zoom(x, y, factor) and hover(x, y). */
  function attach(canvas, on) {
    const active = new Map();

    const point = (e) => {
      const box = canvas.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };

    /** Middle point and spread of the first two fingers, or of one pointer. */
    const grip = () => {
      const [a, b] = Array.from(active.values());
      if (!b) return { x: a.x, y: a.y, spread: 0 };
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.hypot(a.x - b.x, a.y - b.y) };
    };

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      active.set(e.pointerId, point(e));
      canvas.classList.add('is-dragging');
    });

    canvas.addEventListener('pointermove', (e) => {
      const p = point(e);
      on.hover(p.x, p.y);
      if (!active.has(e.pointerId)) return;
      const before = grip();
      active.set(e.pointerId, p);
      const after = grip();
      on.pan(after.x - before.x, after.y - before.y);
      if (before.spread > 0 && after.spread > 0) on.zoom(after.x, after.y, after.spread / before.spread);
    });

    const end = (e) => {
      active.delete(e.pointerId);
      if (!active.size) canvas.classList.remove('is-dragging');
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('lostpointercapture', end);

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const p = point(e);
      const unit = e.deltaMode === 1 ? 18 : 1; // some mice report lines instead of pixels
      const pull = Math.max(-120, Math.min(120, e.deltaY * unit));
      on.zoom(p.x, p.y, Math.exp(-pull * (e.ctrlKey ? 0.011 : 0.0022)));
    }, { passive: false });

    for (const name of ['contextmenu', 'selectstart', 'dragstart']) {
      canvas.addEventListener(name, (e) => e.preventDefault());
    }
  }

  Brow.input = { attach };
})(window.Brow = window.Brow || {});
