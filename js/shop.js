/* What the shop sells, what the player owns, and what is turned on. Coins only, never real money. */
(function (Brow) {
  'use strict';
  const { save, coins } = Brow;

  const ITEMS = [
    { id: 'roses', name: 'Fresh roses', price: 20, about: 'Decor' },
    { id: 'tweezers', name: 'Gold tweezers', price: 30, about: 'Easier to grab a hair' },
    { id: 'lights', name: 'String lights', price: 35, about: 'Decor' },
    { id: 'comb', name: 'Wide comb', price: 40, about: 'Brushes a wider path' },
    { id: 'curtains', name: 'Blush curtains', price: 45, about: 'Decor' },
    { id: 'wax', name: 'Quick wax', price: 50, about: 'Sets in half the time' }
  ];

  /** The saved shelf: { roses: true } means owned and on, false means owned and off. */
  function shelf() {
    const saved = save.get('shop', null);
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  }

  const owns = (id) => typeof shelf()[id] === 'boolean'; // anything else is damage, and counts as not owned
  const isOn = (id) => shelf()[id] === true;

  /** Pays and turns the item on, in one step. Returns false if nothing was bought. */
  function buy(id) {
    const { price } = ITEMS.find((item) => item.id === id);
    let isBought = false;
    save.update((data) => {
      if (owns(id) || coins.total() < price) return; // another tab may have bought it, or spent the coins
      data.coins = coins.total() - price;
      data.shop = Object.assign({}, shelf(), { [id]: true });
      isBought = true;
    });
    return isBought;
  }

  function setOn(id, value) {
    save.update((data) => {
      if (owns(id)) data.shop = Object.assign({}, shelf(), { [id]: value });
    });
  }

  /** Everything that is on, as text. Kept pictures use it to know when the studio changed. */
  const inUse = () => ITEMS.filter(({ id }) => isOn(id)).map(({ id }) => id).join();

  Brow.shop = { ITEMS, owns, isOn, buy, setOn, inUse };
})(window.Brow = window.Brow || {});
