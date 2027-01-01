/* Line icons for the buttons, drawn as inline SVG. */
(function (Brow) {
  'use strict';
  const icon = (body) => `<svg viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;

  Brow.icons = {
    tweezers: icon('<path d="M6 27C8 19 14 10 24 4l3 3C21 17 13 24 6 27z"/><path class="line" d="M6 27C12 21 19 14 25.500 5.500"/>'),
    wax: icon('<path d="M9 18l12-14a3.500 3.500 0 0 1 5 5L13 22z"/><path d="M4 24c1-5 5-8 9-6s4 7 0 9-9 1-9-3z"/>'),
    scissors: icon('<path class="line" d="M26 5L11.500 20.500M6 5l14.500 15.500"/><circle cx="9" cy="23.500" r="4"/><circle cx="23" cy="23.500" r="4"/>'),
    pencil: icon('<path d="M5 27l2-8L21 5l6 6-14 14z"/><path class="line" d="M7 19l6 6M18 8l6 6"/>'),
    comb: icon('<path d="M4 9h24v6H4z"/><path class="line" d="M7 15v9M11.500 15v9M16 15v9M20.500 15v9M25 15v9"/>'),
    move: icon('<path d="M16 4l4 4.500h-8zM16 28l4-4.500h-8zM4 16l4.500-4v8zM28 16l-4.500-4v8z"/><path class="line" d="M16 9v14M9 16h14"/>'),
    shown: icon('<path d="M3 16c4-6.500 8-9 13-9s9 2.500 13 9c-4 6.500-8 9-13 9S7 22.500 3 16z"/><circle class="line" cx="16" cy="16" r="4"/>'),
    hidden: icon('<path d="M3 16c4-6.500 8-9 13-9s9 2.500 13 9c-4 6.500-8 9-13 9S7 22.500 3 16z"/><path class="line" d="M6 27L26 5"/>'),
    star: icon('<path d="M16 3.500l3.900 8 8.700 1.200-6.300 6.100 1.500 8.700L16 23.300l-7.800 4.200 1.500-8.700-6.300-6.100 8.700-1.200z"/>'),
    coin: icon('<circle cx="16" cy="16" r="12"/><path class="line" d="M10 18.500c3-6 9-6 12 0"/>'),
    roses: icon('<circle cx="16" cy="9" r="5.500"/><circle cx="9.500" cy="14" r="4.500"/><circle cx="22.500" cy="14" r="4.500"/><path d="M10 19h12l-2 9.500h-8z"/>'),
    lights: icon('<path class="line" d="M2 7c8 9 20 9 28 0"/><path d="M8 12.500a3 3.800 0 1 0 .1 0zM16 15a3 3.800 0 1 0 .1 0zM24 12.500a3 3.800 0 1 0 .1 0z"/>'),
    curtains: icon('<path d="M5 6h9c0 8-3 12-8 13 2 3 2.500 5 2.500 8H5zM27 6h-9c0 8 3 12 8 13-2 3-2.500 5-2.500 8H27z"/><path class="line" d="M3 5h26"/>'),
    undo: icon('<path class="line" d="M12 7L6 13l6 6M7 13h11a7 7 0 0 1 0 14h-5"/>'),
    redo: icon('<path class="line" d="M20 7l6 6-6 6M25 13H14a7 7 0 0 0 0 14h5"/>'),
    sound: icon('<path d="M5 12.500h5l7-6v19l-7-6H5z"/><path class="line" d="M21.500 12a6 6 0 0 1 0 8M25 8.500a11 11 0 0 1 0 15"/>'),
    muted: icon('<path d="M5 12.500h5l7-6v19l-7-6H5z"/><path class="line" d="M22 13l6 6M28 13l-6 6"/>')
  };
})(window.Brow = window.Brow || {});
