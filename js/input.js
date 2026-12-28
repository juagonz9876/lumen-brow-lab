/* Pointer Events for mouse, touch and pencil. One pointer works the tool, two move the view. */
(function (Brow) {
  'use strict';

  /**
   * `on` receives down, move, up and hover as (point, kind), plus cancel(), leave(),
   * pan(dx, dy) and zoom(x, y, factor). on.hasTool() says whether one pointer works a tool.
   *
   * Phones sometimes never say that a finger lifted. Such a lost finger must not count, or
   * every new touch would be a second finger and only move the view. So a finger is dropped
   * when the phone's own list of touches is shorter than ours, when a new touch says it is
   * the only one, when the game is hidden, and when the player picks a tool: see forget().
   */
  function attach(canvas, on) {
    const active = new Map(); // pointerId -> { x, y, kind }
    let toolId = null;
    let check = 0; // a look for lost fingers that is about to happen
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

    const startTool = (id, p, kind) => {
      toolId = id;
      on.down(p, kind);
    };

    const rest = () => {
      if (active.size) return;
      viewing = false;
      canvas.classList.remove('is-dragging');
    };

    const drop = (ids) => {
      if (ids.includes(toolId)) dropTool();
      ids.forEach((id) => active.delete(id));
      rest();
    };

    /** Lets go of every pointer. Fingers still on the screen do nothing until they lift. */
    const forget = () => drop(Array.from(active.keys()));

    /** Drops fingers that are not in the phone's own list. Returns true if there were any. */
    const dropLost = (touches) => {
      const box = canvas.getBoundingClientRect();
      const real = Array.from(touches).filter((touch) => touch.target === canvas && touch.touchType !== 'stylus');
      const away = ([, p]) => Math.min(...real.map((t) => Math.hypot(t.clientX - box.left - p.x, t.clientY - box.top - p.y)));
      const fingers = Array.from(active).filter(([, p]) => p.kind === 'touch').sort((a, b) => away(b) - away(a));
      const lost = fingers.slice(0, Math.max(0, fingers.length - real.length));
      drop(lost.map(([id]) => id));
      return lost.length > 0;
    };

    canvas.addEventListener('pointerdown', (e) => {
      const kind = e.pointerType || 'mouse';
      clearTimeout(check); // it knows nothing of this new touch
      // The first of its kind to land, so any other we still remember has already lifted.
      if (e.isPrimary) drop(Array.from(active.keys()).filter((id) => active.get(id).kind === kind));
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
        startTool(e.pointerId, p, kind);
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
      rest();
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('lostpointercapture', end);
    canvas.addEventListener('pointerleave', () => {
      if (!active.size) on.leave();
    });

    window.addEventListener('touchstart', (e) => {
      if (!dropLost(e.touches) || active.size !== 1 || !viewing || !on.hasTool()) return;
      // This touch was taken for a second finger. It is the only one, so it works the tool.
      const [[id, p]] = active;
      viewing = false;
      canvas.classList.remove('is-dragging');
      startTool(id, p, p.kind);
    }, { capture: true, passive: true });
    for (const name of ['touchend', 'touchcancel']) {
      window.addEventListener(name, (e) => {
        clearTimeout(check);
        check = setTimeout(() => dropLost(e.touches)); // a moment later, so a normal lift finishes its stroke first
      }, { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) forget();
    });
    document.addEventListener('gesturestart', (e) => e.preventDefault()); // iPhone: a pinch never zooms the page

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
    return { forget };
  }

  Brow.input = { attach };
})(window.Brow = window.Brow || {});
