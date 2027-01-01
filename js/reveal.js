/* The reveal: stars, a kind word, the before and after slider, and what to do next. */
(function (Brow) {
  'use strict';
  const { photo, audio } = Brow;
  const { clamp } = Brow.util;
  const $ = (id) => document.getElementById(id);
  const ZOOM_OUT = 0.9; // seconds before the mirror opens
  const STAR_GAP = 220; // milliseconds between stars
  const FIRST_STAR = 550;
  const BEHIND = ['tray', 'requestBtn', 'muteBtn']; // out of reach while the mirror is open

  /** What this visit earned, and all coins together. */
  function coinLine({ added, paid, isFirst, pay, tip, total }) {
    let news = '<small>Shape a few hairs to earn coins.</small>';
    if (added) news = `<b>+${added}</b><small>${isFirst ? `${pay} pay + ${tip} tip` : 'more tip'}</small>`;
    else if (paid) news = `<small>Already paid: ${paid}</small>`;
    return `${Brow.icons.coin}${news}<span class="total">Total ${total}</span>`;
  }

  class Reveal {
    /** `on` holds what happens on a choice: keep(), next() and shopped(). */
    constructor(game, on) {
      this.game = game;
      this.on = on;
      this.result = null; // null while the player is still working
      this.timers = [];
      this.hold = null; // the finger or mouse button on the slider
      $('photoBtn').addEventListener('click', () => this.savePhoto());
      $('keepBtn').addEventListener('click', on.keep);
      $('nextBtn').addEventListener('click', on.next);
      $('closeSheetBtn').addEventListener('click', () => this.closeSheet());
      this.shop = new Brow.shopView.ShopView(on.shopped);
      this.listen($('mirror'));
    }

    get isOpen() {
      return Boolean(this.result);
    }

    /** Scores the brows and starts the reveal. `pay` turns the stars into coins. */
    open(before, pay) {
      const { game } = this;
      const { brows, request } = game;
      this.result = Brow.scoring.score(brows.sides, request.shape);
      this.before = before;
      this.after = photo.remember(brows);
      this.picture = null;
      this.coins = pay(this.result.stars);
      $('coins').innerHTML = coinLine(this.coins);
      $('words').textContent = this.result.words;
      $('hintLine').textContent = this.result.hint;
      $('stars').setAttribute('aria-label', `${this.result.stars} of 5 stars`);
      [...$('stars').children].forEach((star, i) => star.classList.toggle('is-full', i < this.result.stars));
      document.body.classList.add('is-revealing');
      for (const id of BEHIND) $(id).inert = true;
      this.later(() => this.show(), ZOOM_OUT * 1000);
    }

    show() {
      $('reveal').hidden = false;
      this.resize();
      this.slide(0.5);
      audio.sparkle();
      for (let i = 0; i < this.result.stars; i++) this.later(() => audio.star(i), FIRST_STAR + i * STAR_GAP);
      if (this.coins.added) this.later(() => audio.coin(), FIRST_STAR + this.result.stars * STAR_GAP + 120);
      // Made ready early, because phones only allow saving straight after a tap.
      this.later(() => this.makePicture(), FIRST_STAR + 5 * STAR_GAP + 300);
      $('words').focus({ preventScroll: true });
    }

    close() {
      this.timers.forEach(clearTimeout);
      this.timers = [];
      this.result = this.before = this.after = this.picture = this.hold = null;
      this.closeSheet();
      this.shop.close();
      $('reveal').hidden = true;
      document.body.classList.remove('is-revealing');
      for (const id of BEHIND) $(id).inert = false;
    }

    /** The Escape key: closes the shop or the picture first, then the mirror. */
    back() {
      if (this.shop.isOpen) this.shop.close();
      else if ($('sheet').hidden) this.on.keep();
      else this.closeSheet();
    }

    later(action, delay) {
      this.timers.push(setTimeout(action, delay));
    }

    /** Paints both pictures at the size of the mirror. Sliding then only moves an edge. */
    resize() {
      if (!this.isOpen || $('reveal').hidden) return;
      const { look, brows } = this.game;
      const box = $('mirror').getBoundingClientRect();
      const sharp = Math.min(window.devicePixelRatio || 1, 2.5);
      for (const name of ['before', 'after']) {
        const canvas = $(`${name}Picture`);
        canvas.width = Math.round(box.width * sharp);
        canvas.height = Math.round(box.height * sharp);
        photo.paint(canvas.getContext('2d'), look, brows, this[name], canvas.width, canvas.height);
      }
    }

    // --- Slider ---

    listen(mirror) {
      const follow = (e) => {
        const box = mirror.getBoundingClientRect();
        this.slide((e.clientX - box.left) / box.width);
      };
      mirror.addEventListener('pointerdown', (e) => {
        if (this.hold !== null || e.button > 0) return;
        this.hold = e.pointerId;
        mirror.setPointerCapture(e.pointerId);
        follow(e);
      });
      mirror.addEventListener('pointermove', (e) => {
        if (e.pointerId === this.hold) follow(e);
      });
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        mirror.addEventListener(name, (e) => {
          if (e.pointerId === this.hold) this.hold = null;
        });
      }
      mirror.addEventListener('keydown', (e) => {
        const step = { ArrowLeft: -0.05, ArrowDown: -0.05, ArrowRight: 0.05, ArrowUp: 0.05 }[e.key];
        if (!step) return;
        e.preventDefault();
        this.slide(this.part + step);
      });
    }

    /** `part` is how much of the mirror shows the before picture, from the left. */
    slide(part) {
      this.part = clamp(part, 0, 1);
      $('mirror').style.setProperty('--part', `${(this.part * 100).toFixed(2)}%`);
      $('mirror').setAttribute('aria-valuenow', String(Math.round(this.part * 100)));
      $('mirror').classList.toggle('no-before', this.part < 0.24);
      $('mirror').classList.toggle('no-after', this.part > 0.76);
    }

    // --- Save picture ---

    makePicture() {
      if (!this.picture) {
        const { look, brows, request } = this.game;
        const { before, after, result } = this;
        this.picture = photo.compose({ look, brows, before, after, stars: result.stars, wish: request.text });
      }
      return this.picture;
    }

    async savePhoto() {
      audio.tap();
      const blob = await this.makePicture();
      if (blob && this.isOpen && await photo.save(blob) === 'blocked' && this.isOpen) this.openSheet(blob);
    }

    /** Where saving is not allowed, the picture itself is shown, to press and hold. */
    openSheet(blob) {
      this.closeSheet();
      $('sheetPicture').src = URL.createObjectURL(blob);
      $('sheet').hidden = false;
      $('closeSheetBtn').focus({ preventScroll: true });
    }

    closeSheet() {
      if ($('sheet').hidden) return;
      URL.revokeObjectURL($('sheetPicture').src);
      $('sheetPicture').removeAttribute('src');
      $('sheet').hidden = true;
    }
  }

  Brow.reveal = { Reveal };
})(window.Brow = window.Brow || {});
