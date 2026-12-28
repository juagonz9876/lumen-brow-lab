/* The tool in hand. Passes pointer events to it, and keeps undo safe in the middle of a pull. */
(function (Brow) {
  'use strict';

  // 'move' has no tool object: dragging then pans the view.
  const LIST = [
    { id: 'tweezers', label: 'Tweezers' },
    { id: 'move', label: 'Move' }
  ];

  class Toolbox {
    constructor(game) {
      this.game = game;
      this.tools = { tweezers: new Brow.tweezers.Tweezers(game) };
      this.select('tweezers');
    }

    get current() {
      return this.tools[this.id] || null;
    }

    select(id) {
      this.rest();
      this.id = id;
    }

    /** Drops whatever is held and puts every moving hair back at rest. */
    rest() {
      Object.values(this.tools).forEach((tool) => {
        tool.settle();
        tool.leave();
      });
    }

    undo() {
      return this.travel('undo');
    }

    redo() {
      return this.travel('redo');
    }

    travel(direction) {
      const { history, brows, effects, camera, audio } = this.game;
      if (this.current) this.current.settle();
      const changes = history[direction]();
      if (!changes) return;
      changes.forEach(({ hair }) => brows.changed(hair.side));
      const unit = 1 / camera.scale;
      changes.slice(0, 12).forEach(({ hair }) => effects.burst(hair.x, hair.y, unit, 4, 0));
      audio.undo(direction === 'redo');
    }

    update(dt) {
      let busy = false;
      Object.values(this.tools).forEach((tool) => {
        busy = tool.update(dt) || busy;
      });
      return busy;
    }
  }

  Brow.tools = { Toolbox, LIST };
})(window.Brow = window.Brow || {});
