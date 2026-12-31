/* Buttons, tray and hint. Knows nothing about drawing: it only reports what was tapped. */
(function (Brow) {
  'use strict';
  const { icons } = Brow;
  const $ = (id) => document.getElementById(id);

  /** `tools` is [{ id, label }], `on` holds the tap handlers. */
  function build(tools, on) {
    $('tools').innerHTML = tools.map(({ id, label }) => `
      <button class="item" type="button" data-id="${id}" aria-pressed="false">
        ${icons[id]}<span class="item-label">${label}</span>
      </button>`).join('');
    $('tools').addEventListener('click', (e) => {
      const button = e.target.closest('.item');
      if (!button) return;
      bounce(button);
      on.tool(button.dataset.id);
    });
    $('undoBtn').innerHTML = icons.undo;
    $('redoBtn').innerHTML = icons.redo;
    for (const id of ['undo', 'redo', 'mute', 'zoom', 'done', 'request']) {
      $(`${id}Btn`).addEventListener('click', (e) => {
        bounce(e.currentTarget);
        on[id]();
      });
    }
    $('stars').innerHTML = icons.star.repeat(5);
    document.addEventListener('contextmenu', (e) => {
      if (e.target.id !== 'sheetPicture') e.preventDefault(); // that menu is how the picture is saved
    });
  }

  function bounce(el) {
    el.classList.remove('is-bouncing');
    void el.offsetWidth; // restarts the animation when tapped quickly
    el.classList.add('is-bouncing');
  }

  function setTool(id) {
    document.querySelectorAll('.item').forEach((el) => {
      el.setAttribute('aria-pressed', String(el.dataset.id === id));
    });
    $('stage').classList.toggle('has-tool', id !== 'move');
  }

  function setHistory({ done, undone }) {
    $('undoBtn').disabled = !done.length;
    $('redoBtn').disabled = !undone.length;
  }

  function setMuted(muted) {
    $('muteBtn').innerHTML = muted ? icons.muted : icons.sound;
    $('muteBtn').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
  }

  function setZoomed(isNear) {
    $('zoomBtn').textContent = isNear ? 'Full view' : 'Close-up';
  }

  /** The client's wish, and under it whether the outline is on. A tap switches the outline. */
  function setRequest(text, isShown, name) {
    $('requestBtn').innerHTML = `${isShown ? icons.shown : icons.hidden}
      <span><b>${text}</b><small>Outline: ${isShown ? 'on' : 'off'}</small></span>`;
    $('requestBtn').setAttribute('aria-pressed', String(isShown));
    $('requestBtn').setAttribute('aria-label', `Outline. ${name} wants: ${text}`);
  }

  /** Shows a short tip above the tray. Pass an empty string to hide it. */
  function hint(text) {
    if (text) $('hint').textContent = text;
    $('hint').classList.toggle('is-shown', Boolean(text));
  }

  /** Space covered by the brand and tray, so the face is centered in what is left. */
  function inset() {
    const tray = $('tray').getBoundingClientRect();
    const sideTray = tray.height > tray.width;
    return {
      top: sideTray ? 12 : 52,
      left: 0,
      right: sideTray ? window.innerWidth - tray.left : 0,
      bottom: sideTray ? 0 : window.innerHeight - tray.top
    };
  }

  Brow.ui = { build, setTool, setHistory, setMuted, setZoomed, setRequest, hint, inset };
})(window.Brow = window.Brow || {});
