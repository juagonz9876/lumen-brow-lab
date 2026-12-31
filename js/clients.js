/* The five made-up clients. They take turns, and each keeps the same face and wish. */
(function (Brow) {
  'use strict';
  const { palette, looks, browShape, requests, save } = Brow;
  const MOST_TURNS = 1e9;

  const place = (list, name) => list.findIndex((item) => item.name === name);

  /** `feels` is how sensitive the client is: calm, tender or extra tender. See mood.js. */
  const client = (name, brow, feels, { skin, face, eye, hair, style, iris, band, freckles = false, mole = 0 }, seed) => ({
    name,
    feels,
    wish: requests.WISHES[brow].text,
    look: {
      seed, style, iris, band, freckles, mole,
      brow: place(browShape.presets, brow),
      skin: place(palette.skins, skin),
      face: place(looks.faces, face),
      eye: place(looks.eyes, eye),
      hair: place(palette.hairs, hair)
    }
  });

  const LIST = [
    client('Clover', 'Natural', 'calm', { skin: 'Peach', face: 'Oval', eye: 'Almond', hair: 'Chestnut', style: 'waves', iris: 1, band: 1, freckles: true }, 11),
    client('Maple', 'Bushy', 'calm', { skin: 'Caramel', face: 'Round', eye: 'Round', hair: 'Espresso', style: 'curls', iris: 0, band: 2 }, 12),
    client('Wren', 'Sparse', 'tender', { skin: 'Cocoa', face: 'Heart', eye: 'Upturned', hair: 'Midnight', style: 'bun', iris: 3, band: 0 }, 13),
    client('Pippin', 'Uneven', 'tender', { skin: 'Honey', face: 'Square', eye: 'Hooded', hair: 'Copper', style: 'crop', iris: 4, band: 3, freckles: true }, 14),
    client('Juniper', 'Straight', 'extra', { skin: 'Porcelain', face: 'Long', eye: 'Soft', hair: 'Honey blonde', style: 'bob', iris: 2, band: 0, mole: 1 }, 15)
  ];

  /** Who comes on this turn. The hairs grow a little differently on every turn. */
  function at(turn) {
    const who = LIST[turn % LIST.length];
    return Object.assign({}, who, { look: Object.assign({ growth: 500 + turn }, who.look) });
  }

  /** The turn to start with: the first client who has not been served yet. */
  const savedTurn = () => save.count('turn', MOST_TURNS);

  Brow.clients = { LIST, at, savedTurn };
})(window.Brow = window.Brow || {});
