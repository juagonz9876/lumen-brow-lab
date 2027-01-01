/* The shop: buying, turning on and off, what each item does, two open tabs, damaged saves and sizes. */
'use strict';
const { chromium } = require('playwright');
const { check, totals, open } = require('./helpers');

const KEY = 'little-arch-studio';
const PRICES = { roses: 20, tweezers: 30, lights: 35, comb: 40, curtains: 45, wax: 50 };
const SIZES = [[390, 760], [320, 568], [360, 640], [820, 1180], [844, 390], [667, 375], [568, 320], [1180, 820], [1920, 1080]];

const settled = (page) => page.waitForFunction(() => !window.game.camera.flight);
const save = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
const button = (id) => `.ware[data-id=${id}] button`;
const label = async (page, id) => (await page.innerText(button(id))).trim();
const shown = async (page) => Number((await page.innerText('#shopCoins')).trim());

async function openShop(page) {
  await page.click('#doneBtn');
  await page.waitForSelector('#reveal:not([hidden])');
  await page.click('#shopBtn');
}

async function buy(g, id) {
  await g.page.click(button(id));
  await g.wait(400);
  await g.page.click(button(id));
}

/** Opens the game with a made-up save. */
async function openWith(browser, data, kind = 'mouse') {
  const g = await open(browser, kind);
  await g.page.evaluate(([key, text]) => localStorage.setItem(key, text), [KEY, typeof data === 'string' ? data : JSON.stringify(data)]);
  await g.page.reload();
  await g.page.waitForFunction(() => window.game && window.game.tools);
  await settled(g.page);
  return g;
}

const turn = (page, id, value) => page.evaluate(([name, on]) => {
  Brow.save.update((data) => {
    data.shop = Object.assign({}, data.shop, { [name]: on });
  });
}, [id, value]);

async function buying(browser, kind) {
  const g = await openWith(browser, { coins: 50 }, kind);
  const { page } = g;
  check(await page.evaluate(() => Brow.shop.inUse()) === '' && await page.isHidden('#shop'), `${kind}: nothing is on at the start`);
  await openShop(page);
  check(await shown(page) === 50 && await label(page, 'wax') === '50' && await page.isEnabled(button('wax')), `${kind}: one tap opens the shop, and exactly enough coins is enough`);
  await page.click(button('tweezers'));
  check(await label(page, 'tweezers') === 'Buy for 30?' && (await save(page)).coins === 50, `${kind}: the first tap only asks`);
  await page.click(button('roses'));
  check(await label(page, 'tweezers') === '30' && await label(page, 'roses') === 'Buy for 20?', `${kind}: a tap on another item asks about that one instead`);
  await page.click('#shopTitle');
  await page.click('.ware[data-id=wax] p');
  check(await label(page, 'roses') === '20', `${kind}: a tap beside it stops asking`);
  await page.evaluate((selector) => {
    document.querySelector(selector).click();
    document.querySelector(selector).click();
  }, button('tweezers'));
  check((await save(page)).coins === 50 && await label(page, 'tweezers') === 'Buy for 30?', `${kind}: a quick double tap never buys`);
  await g.wait(400);
  await page.click(button('tweezers'));
  let now = await save(page);
  check(now.coins === 20 && now.shop.tweezers === true && await label(page, 'tweezers') === 'On' && await shown(page) === 20, `${kind}: the second tap buys it, pays 30 and turns it on`);
  check(await page.isDisabled(button('comb')) && await page.isEnabled(button('roses')), `${kind}: items that cost too much can't be tapped`);
  await page.click(button('tweezers'));
  now = await save(page);
  check(now.shop.tweezers === false && now.coins === 20 && await label(page, 'tweezers') === 'Off', `${kind}: one tap turns it off, for free`);
  await page.click(button('tweezers'));
  await page.click('#closeShopBtn');
  check(await page.isHidden('#shop') && /Total 20$/.test((await page.innerText('#coins')).trim()), `${kind}: Close goes back to the stars card with the new total`);
  await page.click('#shopBtn');
  await page.keyboard.press('Escape');
  check(await page.isHidden('#shop') && await page.isVisible('#reveal'), `${kind}: Escape closes only the shop`);
  await page.click('#nextBtn');
  await settled(page);
  await page.reload();
  await page.waitForFunction(() => window.game && window.game.tools);
  check(await page.evaluate(() => Brow.shop.inUse() === 'tweezers' && Brow.coins.total() === 20), `${kind}: it is still there after closing the game`);
  check((await page.evaluate(() => document.querySelectorAll('body > button, .tray button').length)) === 12, `${kind}: the brow view has no new button`);
}

/** Work, spend, then keep working: spent coins stay spent, and pay does not come twice. */
async function spending(browser) {
  const g = await open(browser, 'mouse');
  const { page } = g;
  await page.evaluate(() => {
    const { score } = Brow.scoring;
    Brow.scoring.score = (...args) => Object.assign(score(...args), { stars: window.stars });
    window.stars = 5;
  });
  await g.choose('pencil');
  await g.drag([[-75, -80], [-55, -80]]);
  await g.wait(400); // pencil hairs grow to their full length
  const face = await g.face();
  await openShop(page);
  check(await shown(page) === 20, 'spending: a 5-star visit gives 20');
  await buy(g, 'roses');
  check(await shown(page) === 0 && await page.isDisabled(button('tweezers')), 'spending: fresh roses use all of it');
  await page.click('#closeShopBtn');
  await page.click('#keepBtn');
  await settled(page);
  check(await g.face() === face && (await g.state()).done === 1, 'spending: Keep working still has the hairs and the undo');
  await page.click('#doneBtn');
  await page.waitForSelector('#reveal:not([hidden])');
  check((await page.innerText('#coins')).replace(/\s+/g, ' ').trim() === 'Already paid: 20 Total 0', 'spending: Done again does not pay for the same visit twice');

  const rich = await openWith(browser, { coins: 220 });
  await openShop(rich.page);
  for (const id of Object.keys(PRICES)) await buy(rich, id);
  const all = await save(rich.page);
  check(all.coins === 0 && Object.keys(PRICES).every((id) => all.shop[id] === true), 'spending: all six cost 220 together');
}

async function upgrades(browser) {
  const g = await open(browser, 'mouse');
  const { page } = g;
  const reachOf = () => page.evaluate(() => {
    const tool = window.game.tools.tools.tweezers;
    const { camera } = window.game;
    const hair = window.hairs().filter((h) => h.state === 0).sort((a, b) => (a.y + Math.min(0, Math.sin(a.angle) * a.length)) - (b.y + Math.min(0, Math.sin(b.angle) * b.length)))[0];
    const tip = camera.toScreen(hair.x + Math.cos(hair.angle) * hair.length, hair.y + Math.sin(hair.angle) * hair.length);
    let reach = 0;
    for (let away = 0; away < 60; away += 0.25) if (tool.find({ x: tip.x, y: tip.y - away })) reach = away;
    return { reach, tip };
  });
  const usual = await reachOf();
  await turn(page, 'tweezers', true);
  const gold = await reachOf();
  check(gold.reach > usual.reach * 1.15 && gold.reach < usual.reach * 1.4, `gold tweezers: reach grows a little, from ${usual.reach} to ${gold.reach} pixels`);
  const start = await g.face();
  const { x, y } = gold.tip;
  const from = y - (usual.reach + gold.reach) / 2;
  await g.send('move', x, from);
  await g.send('down', x, from);
  for (let i = 1; i <= 8; i++) await g.send('move', x + i * 8, from - i * 4);
  await g.send('up', x + 64, from - 32);
  check((await g.state()).plucked === 1, 'gold tweezers: a press a little further away still pulls exactly one hair');
  await g.undo();
  check(await g.face() === start, 'gold tweezers: undo brings it back');

  const combed = async () => {
    await g.choose('comb');
    await g.drag([[-110, -56], [-40, -60]]);
    await g.wait(700);
    const count = await page.evaluate(() => window.game.history.done[window.game.history.done.length - 1].length);
    await g.undo();
    await g.wait(100);
    return count;
  };
  const narrow = await combed();
  await turn(page, 'comb', true);
  const wide = await combed();
  check(wide > narrow * 1.1, `wide comb: one stroke turns ${wide} hairs in place of ${narrow}`);
  check(await g.face() === start, 'wide comb: undo is exact');

  await g.choose('wax');
  const setting = async () => {
    await g.drag([[-110, -40], [-60, -46]]);
    const seconds = await page.evaluate(() => {
      const { wax } = window.game.tools.tools;
      wax.strip.set = 0;
      let time = 0;
      while (wax.strip.set < 1) {
        wax.update(0.01);
        time += 0.01;
      }
      return time;
    });
    await g.undo();
    return seconds;
  };
  const slow = await setting();
  await turn(page, 'wax', true);
  const quick = await setting();
  check(Math.abs(slow - 1) < 0.03 && Math.abs(quick - 0.5) < 0.03, `quick wax: sets in ${quick.toFixed(2)} seconds in place of ${slow.toFixed(2)}`);

  const rate = () => page.evaluate(() => JSON.stringify(Brow.scoring.score(window.game.brows.sides, window.game.request.shape)));
  const withAll = await rate();
  for (const id of Object.keys(PRICES)) await turn(page, id, false);
  check(await rate() === withAll, 'upgrades: the same brows get the same stars with and without them');
}

/** Each decor item must show in the full view, and leave no trace when it is off. */
async function decor(browser) {
  for (const size of [[390, 760], [320, 568], [568, 320], [1180, 820]]) {
    const g = await open(browser, 'touch', { viewport: { width: size[0], height: size[1] }, hasTouch: true });
    const { page } = g;
    /** Paints the full view. Returns how many pixels differ from the first time. */
    const differs = () => page.evaluate(() => {
      window.dispatchEvent(new Event('resize'));
      const { camera, look } = window.game;
      const canvas = document.createElement('canvas');
      canvas.width = innerWidth;
      canvas.height = innerHeight;
      const ctx = canvas.getContext('2d');
      Brow.studio.draw(ctx, camera);
      Brow.decor.back(ctx, camera);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      camera.apply(ctx, 1);
      Brow.face.drawStill(ctx, look, camera.scale);
      Brow.decor.front(ctx, camera);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      window.plain = window.plain || data;
      let count = 0;
      for (let i = 0; i < data.length; i += 4) count += Math.abs(data[i] - window.plain[i]) + Math.abs(data[i + 2] - window.plain[i + 2]) > 12;
      return count;
    });
    await page.click('#zoomBtn');
    await g.wait(900);
    await settled(page);
    await differs(); // without decor
    const seen = [];
    for (const id of ['roses', 'lights', 'curtains']) {
      await turn(page, id, true);
      seen.push(await differs());
      await turn(page, id, false);
    }
    check(seen.every((count) => count > 300) && await differs() === 0, `decor: all three show in Full view at ${size.join(' x ')}, and off leaves no trace (${seen.join(', ')} pixels)`);
    await page.context().close();
  }
}

/** Two tabs share one save. Neither may spend coins that are gone, or lose what the other bought. */
async function tabs(browser) {
  const one = await openWith(browser, { coins: 60 });
  const two = await one.page.context().newPage();
  two.on('pageerror', (error) => check(false, `tabs: page error: ${error.message}`));
  await two.goto(one.page.url());
  await two.waitForTimeout(1700);
  await openShop(two);
  await one.page.bringToFront();
  await openShop(one.page);
  await buy(one, 'comb');
  await two.bringToFront(); // this shop still shows 60 coins
  const second = { page: two, wait: (ms) => two.waitForTimeout(ms) };
  await buy(second, 'wax');
  let now = await save(two);
  check(now.coins === 20 && now.shop.wax === undefined && now.shop.comb === true, 'tabs: coins that are already spent can not be spent again');
  check(await shown(two) === 20 && await label(two, 'comb') === 'On', 'tabs: and the older shop then shows what is true');
  await buy(second, 'roses');
  await one.page.bringToFront(); // still shows 20 coins and no roses
  await buy(one, 'roses').catch(() => {});
  now = await save(one.page);
  check(now.coins === 0 && now.shop.roses === true && now.shop.comb === true, 'tabs: an item bought in the other tab is never paid twice');
  await one.page.click(button('comb'));
  await two.bringToFront();
  await two.click(button('roses'));
  now = await save(two);
  check(now.shop.comb === false && now.shop.roses === false, 'tabs: turning items off in both tabs keeps both choices');
}

async function damaged(browser) {
  const shelves = ['5', '"roses"', 'null', '[true,true]', 'true', '{"roses":"yes","comb":1,"wax":null,"tweezers":{}}'];
  for (const shelf of shelves) {
    const g = await openWith(browser, `{"muted":true,"coins":25,"shop":${shelf}}`);
    const start = await g.page.evaluate(() => [Brow.shop.inUse(), Brow.shop.ITEMS.some(({ id }) => Brow.shop.owns(id)), Brow.coins.total()].join());
    await openShop(g.page);
    await buy(g, 'roses');
    const now = await save(g.page);
    check(start === ',false,25' && now.coins === 5 && now.shop.roses === true && now.muted === true, `damaged shop: ${shelf} counts as nothing owned, coins stay, and buying works`);
    await g.page.context().close();
  }
  const kept = await openWith(browser, { coins: 20, turn: 3, shop: { madeUpItem: true, comb: false }, other: 7 });
  await openShop(kept.page);
  await buy(kept, 'roses');
  check(JSON.stringify(await save(kept.page)) === '{"coins":0,"turn":3,"shop":{"madeUpItem":true,"comb":false,"roses":true},"other":7}', 'good save: buying changes only the coins and that item');
  const bad = await openWith(browser, { coins: -50, shop: { roses: true } });
  await openShop(bad.page);
  check(await shown(bad.page) === 0 && await label(bad.page, 'roses') === 'On' && await bad.page.isDisabled(button('tweezers')), 'bad coins: count as 0, and owned items stay');

  const full = await open(browser, 'mouse');
  await full.page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error('blocked');
    };
    Brow.save.set('coins', 60);
  });
  await openShop(full.page);
  await buy(full, 'comb');
  check(await shown(full.page) === 20 && await label(full.page, 'comb') === 'On', 'blocked storage: the shop works until the page closes');
}

/** Everything in the shop must fit without scrolling, with the longest texts. */
async function layout(browser) {
  const g = await openWith(browser, { coins: 999999, shop: { roses: true, lights: false } });
  const { page } = g;
  await openShop(page);
  await page.click(button('wax'));
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await g.wait(120);
    const bad = await page.evaluate(() => {
      const found = [];
      const box = (el) => el.getBoundingClientRect();
      const out = (a, b) => a.left < b.left - 0.5 || a.top < b.top - 0.5 || a.right > b.right + 0.5 || a.bottom > b.bottom + 0.5;
      const card = box(document.querySelector('.shop-card'));
      if (out(card, { left: 0, top: 0, right: innerWidth, bottom: innerHeight })) found.push('card outside');
      const parts = [...document.querySelectorAll('.shop header > *, .ware, .shop-note')];
      parts.forEach((a, i) => {
        if (out(box(a), card)) found.push(`${a.id || a.className} outside`);
        parts.slice(i + 1).forEach((b) => {
          const [p, q] = [box(a), box(b)];
          if (p.left < q.right - 0.5 && q.left < p.right - 0.5 && p.top < q.bottom - 0.5 && q.top < p.bottom - 0.5) found.push('overlap');
        });
      });
      document.querySelectorAll('.ware').forEach((ware) => {
        for (const el of ware.querySelectorAll('p, button, svg')) if (out(box(el), box(ware)) || el.scrollWidth > el.clientWidth + 1) found.push(`${ware.dataset.id} spills`);
      });
      document.querySelectorAll('.shop button').forEach((el) => {
        if (box(el).width < 44 || box(el).height < 44) found.push('small button');
      });
      return found;
    });
    check(!bad.length, `layout: the shop fits at ${width} x ${height} ${bad.join()}`);
  }
}

/** Six times slower than this computer, with all decor on. For information, not pass or fail. */
async function speed(browser) {
  const g = await openWith(browser, { shop: { roses: true, lights: true, curtains: true } }, 'touch');
  await g.devtools.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const time = (on) => g.page.evaluate((value) => {
    for (const id of ['roses', 'lights', 'curtains']) Brow.shop.setOn(id, value);
    const { camera } = window.game;
    const canvas = document.createElement('canvas');
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true }); // so the drawing is really done here
    const start = performance.now();
    for (let i = 0; i < 20; i++) {
      Brow.decor.back(ctx, camera);
      Brow.decor.front(ctx, camera);
    }
    ctx.getImageData(0, 0, 1, 1);
    return (performance.now() - start) / 20;
  }, on);
  console.log(`info speed: all decor adds ${(await time(true)).toFixed(1)} ms to a zooming frame, ${(await time(false)).toFixed(2)} ms when off`);
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  await Promise.all([
    ...['mouse', 'touch', 'pen'].map((kind) => buying(browser, kind)),
    spending(browser), upgrades(browser), tabs(browser), layout(browser)
  ]);
  await Promise.all([decor(browser), damaged(browser)]);
  await speed(browser); // on its own, so other tests do not slow it down
  await browser.close();
  console.log(`${totals.passed} passed, ${totals.failed} failed`);
  process.exit(totals.failed ? 1 : 0);
})();
