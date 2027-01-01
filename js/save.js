/* Remembers choices between visits. Works without storage too, such as in private browsing. */
(function (Brow) {
  'use strict';
  const KEY = 'little-arch-studio';
  let data = {};
  let isBehind = false; // true if the last change could not be stored

  /** Reads the stored save. Another tab may have changed it since the last look. */
  function refresh() {
    if (isBehind) return; // what is remembered here is newer than what is stored
    try {
      const stored = JSON.parse(localStorage.getItem(KEY));
      if (stored && typeof stored === 'object' && !Array.isArray(stored)) data = stored;
    } catch (error) {
      // Damaged or blocked. The game carries on with what it remembers.
    }
  }

  function get(name, fallback) {
    return name in data ? data[name] : fallback;
  }

  /** A whole number from 0 to `most`. Anything else in the save counts as 0. */
  function count(name, most) {
    const value = get(name, 0);
    return Number.isInteger(value) && value >= 0 ? Math.min(value, most) : 0;
  }

  /** `change` gets the newest save and edits it, so nothing from another tab is lost. */
  function update(change) {
    refresh();
    change(data);
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      isBehind = false;
    } catch (error) {
      isBehind = true; // storage is full or blocked: the game carries on without saving
    }
  }

  function set(name, value) {
    update((save) => {
      save[name] = value;
    });
  }

  refresh();
  Brow.save = { get, set, count, update, refresh };
})(window.Brow = window.Brow || {});
