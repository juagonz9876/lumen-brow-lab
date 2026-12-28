/* Face shapes, eye shapes and the recipe for a random client. */
(function (Brow) {
  'use strict';
  const { palette } = Brow;

  // Half widths of the face at the forehead, cheeks and jaw, then chin width and chin depth.
  const faces = [
    { name: 'Oval', brow: 131, cheek: 138, low: 127, jaw: 97, chin: 42, depth: 208 },
    { name: 'Round', brow: 134, cheek: 147, low: 141, jaw: 114, chin: 53, depth: 196 },
    { name: 'Heart', brow: 139, cheek: 140, low: 121, jaw: 84, chin: 30, depth: 206 },
    { name: 'Square', brow: 134, cheek: 139, low: 134, jaw: 115, chin: 57, depth: 201 },
    { name: 'Long', brow: 125, cheek: 131, low: 122, jaw: 95, chin: 43, depth: 221 }
  ];

  // w = half width, top/bottom = lid height, tilt = outer corner lift, crease = gap above the lid.
  const eyes = [
    { name: 'Almond', w: 34, top: 20, bottom: 11, tilt: 4, crease: 7, iris: 14.5 },
    { name: 'Round', w: 31.5, top: 24, bottom: 14, tilt: 1, crease: 7, iris: 15 },
    { name: 'Upturned', w: 35, top: 19, bottom: 10, tilt: 9, crease: 6.5, iris: 14 },
    { name: 'Hooded', w: 34, top: 17, bottom: 11, tilt: 2, crease: 3.2, iris: 14 },
    { name: 'Soft', w: 34, top: 20, bottom: 11.5, tilt: -3, crease: 7, iris: 14.5 }
  ];

  const styles = ['bun', 'bob', 'waves', 'curls', 'crop'];

  /** Builds a full random look from one seed. */
  function randomLook(seed) {
    const rnd = Brow.util.random(seed);
    const index = (list) => Math.floor(rnd() * list.length);
    return {
      seed,
      skin: index(palette.skins),
      face: index(faces),
      eye: index(eyes),
      brow: index(Brow.browShape.presets),
      hair: index(palette.hairs),
      iris: index(palette.irises),
      band: index(palette.bands),
      style: rnd.pick(styles),
      freckles: rnd() < 0.35,
      mole: rnd() < 0.3 ? rnd.pick([-1, 1]) : 0
    };
  }

  Brow.looks = { faces, eyes, styles, randomLook };
})(window.Brow = window.Brow || {});
