/* The curve and thickness of a brow, shared by hair growth and target shapes. */
(function (Brow) {
  'use strict';
  const { lerp, smooth } = Brow.util;

  // start/end = distance from the middle of the face, arch = rise, drop = fall to the tail,
  // peak = where the arch sits (0..1), thick = half thickness.
  // cover = share of follicles that have grown, strays = share outside the shape.
  const presets = [
    { name: 'Natural', start: 29, end: 119, y: -47, arch: 14, drop: 12, peak: 0.64, thick: 7.6, cover: 0.97, strays: 0.1 },
    { name: 'Bushy', start: 24, end: 122, y: -47, arch: 11, drop: 11, peak: 0.6, thick: 10.5, cover: 1, strays: 0.3 },
    { name: 'Sparse', start: 34, end: 112, y: -50, arch: 15, drop: 13, peak: 0.6, thick: 5, cover: 0.5, strays: 0.06 },
    { name: 'Straight', start: 27, end: 118, y: -52, arch: 4, drop: 6, peak: 0.55, thick: 8, cover: 0.96, strays: 0.14 },
    { name: 'Uneven', start: 28, end: 119, y: -47, arch: 13, drop: 12, peak: 0.62, thick: 7.8, cover: 0.9, strays: 0.2, lopsided: true }
  ];

  /** Middle line, slope and half thickness at t (0 = inner end, 1 = tail). Right side. */
  function at(shape, t) {
    const { start, end, y, arch, drop, peak, thick } = shape;
    const quarter = Math.PI / 2;
    const width = end - start;
    let rise;
    let slope;
    if (t < peak) {
      rise = arch * Math.sin((quarter * t) / peak);
      slope = (-arch * quarter * Math.cos((quarter * t) / peak)) / peak / width;
    } else {
      const u = (t - peak) / (1 - peak);
      rise = arch - drop * (1 - Math.cos(quarter * u));
      slope = (drop * quarter * Math.sin(quarter * u)) / (1 - peak) / width;
    }
    const head = lerp(0.72, 1, smooth(0, 0.16, t));
    const tail = lerp(1, 0.14, smooth(0.42, 1, t));
    return { x: lerp(start, end, t), y: y - rise, slope, half: thick * head * tail };
  }

  /** The same shape with one side a little higher and fuller, for uneven brows. */
  function forSide(shape, side) {
    if (!shape.lopsided || side < 0) return shape;
    return Object.assign({}, shape, { y: shape.y - 5, thick: shape.thick * 1.25, arch: shape.arch * 0.7 });
  }

  Brow.browShape = { presets, at, forSide };
})(window.Brow = window.Brow || {});
