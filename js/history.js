/* Undo and redo, shared by every tool. Each entry lists what it touched, before and after. */
(function (Brow) {
  'use strict';

  class History {
    constructor(onChange) {
      this.onChange = onChange;
      this.clear();
    }

    clear() {
      this.done = [];
      this.undone = [];
      this.onChange(this);
    }

    /** Applies and records changes: [{ hair, after: { state: ... } }]. */
    commit(changes) {
      changes.forEach((change) => {
        change.before = {};
        for (const key in change.after) change.before[key] = change.hair[key];
        Object.assign(change.hair, change.after);
      });
      this.record(changes);
    }

    /** Records changes already made: [{ hair, before: {...}, after: {...} }]. */
    record(changes) {
      this.done.push(changes);
      this.undone.length = 0;
      this.onChange(this);
    }

    /** Drops the entry that spread this wax strip, once the strip has been peeled. */
    forget(strip) {
      this.done = this.done.filter((changes) => changes[0].after.strip !== strip);
      this.onChange(this);
    }

    /** Both return the changes that were applied, or null when there is nothing left. */
    undo() {
      return this.step(this.done, this.undone, 'before');
    }

    redo() {
      return this.step(this.undone, this.done, 'after');
    }

    step(from, to, key) {
      const changes = from.pop();
      if (!changes) return null;
      changes.forEach((change) => Object.assign(change.hair, change[key]));
      to.push(changes);
      this.onChange(this);
      return changes;
    }
  }

  Brow.history = { History };
})(window.Brow = window.Brow || {});
