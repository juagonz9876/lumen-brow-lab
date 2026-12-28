/* Pointer Events for mouse, touch and pencil. One pointer works the tool, two move the view. */
(function (Brow) {
  'use strict';

  /**
   * `on` receives down, move, up and hover as (point, kind), plus cancel(), leave(),
   * pan(dx, dy) and zoom(x, y, factor). on.hasTool() says whether one pointer works a tool.
   */
  function attach(canvas, on) {
    const active = new Map(); // pointerId -> { x, y, kind }
    let toolId = null;
    let viewing = false; // stays true until every finger lifts, so a pinch never plucks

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

    const dropTool = () => {
      if (toolId === null) return;
      toolId = null;
      on.cancel();
    };

    canvas.addEventListener('pointerdown', (e) => {
      const kind = e.pointerType || 'mouse';
      const kinds = Array.from(active.values(), (p) => p.kind);
      if (kind === 'touch' && kinds.includes('pen')) return; // a palm resting beside the pencil
      if (kind === 'pen' && kinds.includes('touch')) {
        dropTool();
        active.clear();
        viewing = false;
      }
      canvas.setPointerCapture(e.pointerId);
      const p = point(e);
      active.set(e.pointerId, { x: p.x, y: p.y, kind });
      if (active.size === 1 && !viewing && e.button === 0 && on.hasTool()) {
        toolId = e.pointerId;
        on.down(p, kind);
        return;
      }
      dropTool();
      viewing = true;
      canvas.classList.add('is-dragging');
    });

    canvas.addEventListener('pointermove', (e) => {
      const p = point(e);
      const kind = e.pointerType || 'mouse';
      if (!active.has(e.pointerId)) {
        if (kind !== 'touch' && !active.size) on.hover(p, kind);
        return;
      }
      if (e.pointerId === toolId) {
        active.set(e.pointerId, { x: p.x, y: p.y, kind });
        on.move(p, kind);
        return;
      }
      const before = grip();
      active.set(e.pointerId, { x: p.x, y: p.y, kind });
      const after = grip();
      on.pan(after.x - before.x, after.y - before.y);
      if (before.spread > 0 && after.spread > 0) on.zoom(after.x, after.y, after.spread / before.spread);
    });

    const end = (e) => {
      if (!active.delete(e.pointerId)) return;
      if (e.pointerId === toolId) {
        toolId = null;
        if (e.type === 'pointerup') on.up();
        else on.cancel();
      }
      if (active.size) return;
      viewing = false;
      canvas.classList.remove('is-dragging');
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('lostpointercapture', end);
    canvas.addEventListener('pointerleave', () => {
      if (!active.size) on.leave();
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (toolId !== null) return; // keep the view steady in the middle of a pull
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
