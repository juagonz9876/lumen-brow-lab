/* The shop panel over the stars card: six items, two taps to buy, one tap to turn on or off. */
(function (Brow) {
  'use strict';
  const { shop, coins, save, icons, audio } = Brow;
  const $ = (id) => document.getElementById(id);
  const PAUSE = 350; // milliseconds before the second tap counts, so a double tap never buys

  class ShopView {
    /** `onChange` is called when an item is bought, or turned on or off. */
    constructor(onChange) {
      this.onChange = onChange;
      this.asked = null; // the item waiting for a second tap: { id, time }
      $('shopItems').innerHTML = shop.ITEMS.map(({ id, name, about }) => `
        <div class="ware" data-id="${id}">
          ${icons[id]}<p><b>${name}</b><small>${about}</small></p>
          <button class="btn" type="button"></button>
        </div>`).join('');
      $('shopItems').addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (button) this.tap(button.parentElement.dataset.id);
        else this.ask(null);
      });
      $('shopBtn').addEventListener('click', () => this.open());
      $('closeShopBtn').addEventListener('click', () => {
        audio.tap();
        this.close();
      });
    }

    get isOpen() {
      return !$('shop').hidden;
    }

    open() {
      audio.tap();
      save.refresh(); // another tab may have earned or spent coins
      this.asked = null;
      this.render();
      $('shop').hidden = false;
      $('card').inert = true;
      $('closeShopBtn').focus({ preventScroll: true });
    }

    close() {
      if (!this.isOpen) return;
      $('shop').hidden = true;
      $('card').inert = false;
      document.querySelector('#coins .total').textContent = `Total ${coins.total()}`;
      $('shopBtn').focus({ preventScroll: true });
    }

    tap(id) {
      if (shop.owns(id)) {
        shop.setOn(id, !shop.isOn(id));
        audio.tap();
        this.onChange();
      } else if (!this.asked || this.asked.id !== id) {
        audio.tap();
        this.ask(id);
        return;
      } else if (performance.now() - this.asked.time < PAUSE) {
        return;
      } else if (shop.buy(id)) {
        audio.coin();
        this.onChange();
      }
      this.ask(null);
    }

    ask(id) {
      this.asked = id && { id, time: performance.now() };
      this.render();
    }

    render() {
      const total = coins.total();
      $('shopCoins').innerHTML = `${icons.coin}<b>${total}</b>`;
      $('shopCoins').setAttribute('aria-label', `You have ${total} coins`);
      for (const { id, name, price } of shop.ITEMS) {
        const button = document.querySelector(`.ware[data-id=${id}] button`);
        const isAsked = Boolean(this.asked) && this.asked.id === id;
        const isOn = shop.isOn(id);
        let [html, label] = [`${icons.coin}${price}`, `${name}, ${price} coins`];
        if (shop.owns(id)) [html, label] = [isOn ? 'On' : 'Off', `${name}, yours`];
        else if (isAsked) [html, label] = [`Buy for ${price}?`, `Buy ${name} for ${price} coins?`];
        button.innerHTML = html;
        button.setAttribute('aria-label', shop.owns(id) ? `${label}, ${isOn ? 'on' : 'off'}` : label);
        button.disabled = !shop.owns(id) && total < price;
        button.classList.toggle('btn-gold', isAsked);
        button.classList.toggle('is-on', isOn);
      }
    }
  }

  Brow.shopView = { ShopView };
})(window.Brow = window.Brow || {});
