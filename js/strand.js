/* A single hair in a tool's grip: how it stretches, and how it glows when chosen. */
(function (Brow) {
  'use strict';
  const { clamp } = Brow.util;
  const { drawOne } = Brow.hairs;
  const GRIP = 0.7; // how far along the hair the tips hold it

  /** The same hair with its grip moved by (x, y): longer, straighter and a little thinner. */
  function stretched(hair, pull) {
    const reach = hair.length * GRIP;
    const gx = Math.cos(hair.angle) * reach + pull.x;
    const gy = Math.sin(hair.angle) * reach + pull.y;
    const length = Math.hypot(gx, gy);
    const strain = clamp(length / reach - 1, 0, 1.5);
    return Object.assign({}, hair, {
      angle: length > 0.01 ? Math.atan2(gy, gx) : hair.angle,
      length: length + hair.length * (1 - GRIP),
      thickness: hair.thickness * (1 - strain * 0.2),
      bend: hair.bend * (1 - Math.min(1, strain))
    });
  }

  function highlight(ctx, hair, unit) {
    const halo = (extra, color) => {
      drawOne(ctx, Object.assign({}, hair, { thickness: hair.thickness + extra * unit }), color);
    };
    halo(9, 'rgba(255,214,120,.5)');
    halo(4, 'rgba(255,240,200,.9)');
    halo(0.8, hair.color); // a touch bolder, so the chosen hair stands out
  }

  Brow.strand = { GRIP, stretched, highlight };
})(window.Brow = window.Brow || {});
