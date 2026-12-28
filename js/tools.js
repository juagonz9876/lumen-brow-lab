/* The tool in hand. Passes pointer events to it, and runs the one history all tools share. */
(function (Brow) {
  'use strict';

  // `tip` is shown the first time a tool is chosen. 'move' has no tool object: dragging pans.
  const LIST = [
    { id: 'tweezers', label: 'Tweezers' },
    { id: 'wax', label: 'Wax', tip: 'Drag to spread. Let it set, then press it and pull.' },
    { id: 'scissors', label: 'Scissors', tip: 'Drag across the tips to trim them.' },
    { id: 'pencil', label: 'Pencil', tip: 'Draw short strokes to fill the gaps.' },
    { id: 'comb', label: 'Comb', tip: 'Drag through the brow to brush it up.' },
    { id: 'move', label: 'Move' }
  ];

  class Toolbox {
    constructor(game) {
      this.game = game;
      this.tools = {
        tweezers: new Brow.tweezers.Tweezers(game),
        wax: new Brow.wax.Wax(game),
        scissors: new Brow.scissors.Scissors(game),
        pencil: new Brow.browPencil.BrowPencil(game),
        comb: new Brow.comb.Comb(game)
      };
      this.tipped = new Set();
      this.id = 'tweezers';
    }

    get current() {
      return this.tools[this.id] || null;
    }

    get all() {
      return Object.values(this.tools);
    }

    select(id) {
      this.rest();
      this.id = id;
      const { tip } = LIST.find((tool) => tool.id === id);
      if (!tip || this.tipped.has(id)) return;
      this.tipped.add(id);
      this.game.say(tip, 4);
    }

    /** Finishes or drops whatever is moving, so every hair is at rest. */
    rest() {
      this.all.forEach((tool) => {
        tool.settle();
        tool.leave();
      });
    }

    /** A new client: no wax left over. */
    clear() {
      this.rest();
      this.tools.wax.slot.strip = null;
    }

    down(p, kind) {
      const tool = this.current;
      const { wax } = this.tools;
      tool.place(p, kind);
      if (tool !== wax && wax.covers(tool.tip, 0)) this.game.say('Peel the wax first, or undo it.', 2);
      else tool.down(p, kind);
    }

    undo() {
      this.travel('undo');
    }

    redo() {
      this.travel('redo');
    }

    travel(direction) {
      const { history, brows, effects, camera, audio } = this.game;
      this.all.forEach((tool) => tool.settle());
      const changes = history[direction]();
      if (!changes) return;
      const hairs = changes.map((change) => change.hair).filter((hair) => hair.side); // not wax
      new Set(hairs.map((hair) => hair.side)).forEach((side) => brows.changed(side));
      const unit = 1 / camera.scale;
      const every = Math.max(1, hairs.length / 10);
      for (let i = 0; i < hairs.length; i += every) {
        const hair = hairs[Math.floor(i)];
        effects.burst(hair.x, hair.y, unit, hairs.length > 1 ? 2 : 4, 0);
      }
      audio.undo(direction === 'redo');
    }

    update(dt) {
      return this.all.map((tool) => tool.update(dt)).some(Boolean);
    }

    drawOnFace(ctx) {
      this.all.forEach((tool) => tool.drawOnFace(ctx));
    }
  }

  Brow.tools = { Toolbox, LIST };
})(window.Brow = window.Brow || {});
