/* Remembers choices between visits. Works without storage too, such as in private browsing. */
(function (Brow) {
  'use strict';
  const KEY = 'little-arch-studio';
  let data = {};

  try {
    data = JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (error) {
    data = {};
  }

  function get(name, fallback) {
    return name in data ? data[name] : fallback;
  }

  function set(name, value) {
    data[name] = value;
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (error) {
      // Storage is full or blocked. The game carries on without saving.
    }
  }

  Brow.save = { get, set };
})(window.Brow = window.Brow || {});
