/* Buttons and tray. Knows nothing about drawing: it only reports what was tapped. */
(function (Brow) {
  'use strict';

  const icon = (body) => `<svg viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
  const ICONS = {
    skin: icon('<path d="M16 4c5 6 9 10 9 15a9 9 0 0 1-18 0c0-5 4-9 9-15z"/><path d="M12 20a4 4 0 0 0 4 4"/>'),
    eye: icon('<path d="M3 17c4-7 9-9 13-9s9 2 13 9c-4 5-9 7-13 7s-9-2-13-7z"/><circle cx="16" cy="16" r="4.4"/>'),
    face: icon('<path d="M7 12c0-5 4-8 9-8s9 3 9 8c0 8-4 16-9 16S7 20 7 12z"/><path d="M12.500 20.500c2 2 5 2 7 0"/>'),
    brow: icon('<path d="M3 21c5-9 13-12 26-8-11-1-17 2-22 9z"/><path d="M9 14l-1-4M14 11.500V7M19 10.500l2-4"/>'),
    mood: icon('<circle cx="16" cy="16" r="12"/><path d="M10.500 18.500c2.500 5 8.500 5 11 0"/><path d="M11 12.500v.8M21 12.500v.8"/>')
  };

  const $ = (id) => document.getElementById(id);

  /** Builds the tray. `items` is [{ id, label }], `on` holds the tap handlers. */
  function build(items, on) {
    $('trayItems').innerHTML = items.map(({ id, label }) => `
      <button class="item" type="button" data-id="${id}">
        ${ICONS[id]}<span class="item-label">${label}</span><span class="item-value"></span>
      </button>`).join('');
    $('trayItems').addEventListener('click', (e) => {
      const button = e.target.closest('.item');
      if (!button) return;
      bounce(button);
      on.item(button.dataset.id);
    });
    $('newFaceBtn').addEventListener('click', on.newFace);
    $('zoomBtn').addEventListener('click', on.zoom);
    $('tray').addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function bounce(el) {
    el.classList.remove('is-bouncing');
    void el.offsetWidth; // restarts the animation when tapped quickly
    el.classList.add('is-bouncing');
  }

  function setValue(id, text) {
    document.querySelector(`.item[data-id="${id}"] .item-value`).textContent = text;
  }

  function setZoomed(isNear) {
    $('zoomBtn').textContent = isNear ? 'Full view' : 'Close-up';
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

  Brow.ui = { build, setValue, setZoomed, inset };
})(window.Brow = window.Brow || {});
