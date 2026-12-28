/* Turns two finished brows into 1 to 5 stars. Worked out once, when the player taps Done. */
(function (Brow) {
  'use strict';
  const { clamp } = Brow.util;
  const { STATE } = Brow.hairs;

  const CELL = 2.5; // face units. The brow area is checked in small squares.
  const AREA = { left: 5, top: -100, columns: 54, rows: 32 };
  const FILLED = 2; // hairs crossing a square before it looks filled
  const MARGIN = 2; // a hair this close to the outline still counts as inside

  // Each part goes from 0 at the first number to full at the second.
  const SHAPE = [0.4, 0.88]; // share of the outline that is filled
  const SYMMETRY = [0.45, 0.8]; // share of filled squares that match on the other side
  const STRAYS = [90, 20]; // hairs outside the outline, both brows together
  const WEIGHTS = { shape: 0.5, symmetry: 0.25, clean: 0.25 };
  const STARS = [0.3, 0.52, 0.72, 0.88]; // points needed for 2, 3, 4 and 5 stars

  const WORDS = [
    'A soft start. Want to keep shaping?',
    'Coming along nicely!',
    'Looking good! I like where this is going.',
    'Beautiful! I keep looking in the mirror.',
    'Perfect! These are my dream brows.'
  ];
  const HINTS = {
    shape: 'The outline still has room for a few more hairs.',
    symmetry: 'The two brows could match a little more.',
    clean: 'A few hairs sit outside the outline.'
  };

  const isThere = (hair) => hair.state === STATE.GROWN || hair.state === STATE.DRAWN;
  const share = (value, [none, full]) => clamp((value - none) / (full - none), 0, 1);

  /** How many hairs cross each square. Uses the way a hair grows, so combing changes nothing. */
  function countHairs(hairs) {
    const { left, top, columns, rows } = AREA;
    const counts = new Uint16Array(columns * rows);
    for (const hair of hairs) {
      const dx = Math.cos(hair.grows) * hair.side;
      const dy = Math.sin(hair.grows);
      let before = -1;
      for (let along = 0; along <= hair.length; along += CELL / 3) {
        const column = Math.floor((hair.x * hair.side + dx * along - left) / CELL);
        const row = Math.floor((hair.y + dy * along - top) / CELL);
        const cell = row * columns + column;
        if (cell === before || column < 0 || column >= columns || row < 0 || row >= rows) continue;
        counts[cell]++;
        before = cell;
      }
    }
    return counts;
  }

  /** A hair is outside when its middle is. Trimming a long hair can bring it back in. */
  function isOutside(hair, shape) {
    const x = hair.x + Math.cos(hair.grows) * hair.length * 0.5;
    const y = hair.y + Math.sin(hair.grows) * hair.length * 0.5;
    return !Brow.requests.holds(shape, x, y, MARGIN);
  }

  /** `sides` holds the hairs of both brows. `shape` is the target. */
  function score(sides, shape) {
    const { left, top, columns } = AREA;
    const hairs = { [-1]: sides[-1].filter(isThere), 1: sides[1].filter(isThere) };
    const counts = { [-1]: countHairs(hairs[-1]), 1: countHairs(hairs[1]) };
    const total = { wanted: 0, filled: 0, both: 0, either: 0 };
    for (let cell = 0; cell < counts[1].length; cell++) {
      const a = counts[-1][cell] >= FILLED;
      const b = counts[1][cell] >= FILLED;
      total.both += a && b;
      total.either += a || b;
      const x = left + ((cell % columns) + 0.5) * CELL;
      const y = top + (Math.floor(cell / columns) + 0.5) * CELL;
      if (!Brow.requests.holds(shape, x, y, 0)) continue;
      total.wanted += 2;
      total.filled += a + b;
    }
    const outside = [-1, 1].reduce((sum, side) => sum + hairs[side].filter((hair) => isOutside(hair, shape)).length, 0);
    const filled = total.filled / total.wanted;
    const matching = total.either ? total.both / total.either : 0;
    const parts = { shape: share(filled, SHAPE), symmetry: share(matching, SYMMETRY), clean: share(outside, STRAYS) };
    // Bare brows are neither even nor tidy, so these two need some hair to count.
    const enough = clamp(filled / 0.5, 0, 1);
    parts.symmetry *= enough;
    parts.clean *= enough;
    const points = parts.shape * WEIGHTS.shape + parts.symmetry * WEIGHTS.symmetry + parts.clean * WEIGHTS.clean;
    const stars = 1 + STARS.filter((least) => points >= least).length;
    const lost = (name) => (1 - parts[name]) * WEIGHTS[name];
    const weakest = Object.keys(parts).sort((a, b) => lost(b) - lost(a))[0];
    return { stars, points, parts, filled, matching, outside, words: WORDS[stars - 1], hint: stars < 5 ? HINTS[weakest] : '' };
  }

  Brow.scoring = { score };
})(window.Brow = window.Brow || {});
