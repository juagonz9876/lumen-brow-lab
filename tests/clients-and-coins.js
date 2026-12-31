/* The five clients, how sensitive they are, coins and tips, two open tabs, and damaged saves. */
'use strict';
const { chromium } = require('playwright');
const { check, totals, open } = require('./helpers');

const KEY = 'little-arch-studio';
const NAMES = ['Clover', 'Maple', 'Wren', 'Pippin', 'Juniper'];

const settled = (page) => page.waitForFunction(() => !window.game.camera.flight);
const save = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
const coinLine = async (page) => (await page.innerText('#coins')).replace(/\s+/g, ' ').trim();
const who = (page) => page.evaluate(() => window.game.client.name);

/** Opens the reveal. `stars` makes up a result, so that every tip can be tried. */
async function finish(page, stars) {
  await page.evaluate((wanted) => {
    window.realScore = window.realScore || Brow.scoring.score;
    Brow.scoring.score = (...args) => Object.assign(window.realScore(...args), wanted ? { stars: wanted } : {});
  }, stars);
  await page.click('#doneBtn');
  await page.waitForSelector('#reveal:not([hidden])');
  return coinLine(page);
}

async function next(page) {
  await page.click('#nextBtn');
  await settled(page);
}

async function keepWorking(page) {
  await page.click('#keepBtn');
  await settled(page);
}

/** One short pencil stroke, so the visit counts as work. */
async function work(g) {
  await g.choose('pencil');
  await g.drag([[-75, -80], [-55, -80]]);
}

/** Opens the game again on the same browser storage, like closing and reopening it. */
async function reopen(page) {
  await page.reload();
  await page.waitForFunction(() => window.game && window.game.tools);
  await settled(page);
}

/** Puts a made-up save in place, then opens the game with it. */
async function openWith(g, text) {
  await g.page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, text]);
  await reopen(g.page);
}

async function turns(browser) {
  const g = await open(browser, 'mouse');
  const seen = [];
  for (let i = 0; i < 6; i++) {
    const now = await g.page.evaluate(() => {
      const { look, name, wish } = window.game.client;
      const { growth, ...face } = look;
      return { name, wish, face: JSON.stringify(face), hairs: window.face(), said: window.hints.filter(({ text }) => text.includes(': ')).pop().text };
    });
    seen.push(now);
    await finish(g.page);
    await next(g.page);
  }
  check(seen.slice(0, 5).map(({ name }) => name).join() === NAMES.join(), `clients: they come in order: ${NAMES.join(', ')}`);
  check(seen.every(({ name, wish, said }) => said === `${name}: ${wish}, please.`), 'clients: each one asks for their own wish');
  check(new Set(seen.map(({ face }) => face)).size === 5 && new Set(seen.map(({ wish }) => wish)).size === 5, 'clients: five different faces and wishes');
  check(seen[5].name === 'Clover' && seen[5].face === seen[0].face, 'clients: the first one comes back with the same face');
  check(seen[5].hairs !== seen[0].hairs, 'clients: and with hairs that grew a little differently');
  check(!(await g.page.evaluate((key) => localStorage.getItem(key), KEY)), 'clients: skipping everyone saves nothing');
}

/** Real plucks and peels on each client. Reads how long the wince lasts and what the face does. */
async function feelings(browser) {
  const g = await open(browser, 'mouse');
  const { page } = g;
  const found = {};
  for (const name of NAMES) {
    await page.evaluate(() => {
      window.winces = [];
      const { mood } = window.game;
      const { wince } = Object.getPrototypeOf(mood);
      mood.wince = (cause) => {
        wince.call(mood, cause);
        window.winces.push({ cause, seconds: mood.winceLeft, mouth: mood.wincing.open });
      };
    });
    const pluck = async () => {
      const hair = await page.evaluate(() => {
        const h = window.hairs().find((one) => one.state === 0 && one.stray);
        return window.onScreen(h.x + Math.cos(h.angle) * h.length * 0.5, h.y + Math.sin(h.angle) * h.length * 0.5);
      });
      await g.send('move', hair.x, hair.y);
      await g.send('down', hair.x, hair.y);
      for (let i = 1; i <= 8; i++) await g.send('move', hair.x + i * 8, hair.y + i * 8);
      await g.send('up', hair.x + 64, hair.y + 64);
    };
    await g.choose('tweezers');
    await pluck();
    const wasWincing = (await g.state()).mood === 'wincing';
    await pluck();
    const { plucked } = await g.state();
    await page.waitForFunction(() => window.game.mood.name === 'relaxed', null, { timeout: 5000 });
    check(wasWincing && plucked === 2, `${name}: winces on a pluck, the next pluck works during it, then relaxes`);

    await g.choose('wax');
    await g.drag([[-110, -40], [-60, -46]]);
    await page.waitForFunction(() => window.game.tools.tools.wax.strip.set >= 1);
    const p = await g.drag([[-85, -43]], { keep: true });
    for (let i = 1; i <= 8; i++) await g.send('move', p.x + i * 14, p.y + i * 14);
    await g.send('up', p.x + 112, p.y + 112);
    await page.waitForFunction(() => window.game.mood.name === 'relaxed', null, { timeout: 5000 });

    const { length } = await page.evaluate(() => window.winces);
    await g.choose('scissors');
    await g.drag([[-95, -62], [-60, -66]]);
    await g.choose('pencil');
    await g.drag([[60, -80], [80, -80]]);
    await g.choose('comb');
    await g.drag([[60, -55], [100, -55]]);
    const winces = await page.evaluate(() => window.winces);
    check(length === 3 && winces.length === 3, `${name}: scissors, pencil and comb never hurt`);
    const [one, , peel] = winces;
    found[name] = { pluck: one.seconds, peel: peel.seconds, mouth: Math.max(one.mouth, peel.mouth) };
    await finish(page);
    await next(page);
  }
  const { Clover, Maple, Wren, Pippin, Juniper } = found;
  const same = (a, b) => a.pluck === b.pluck && a.peel === b.peel;
  check(same(Clover, Maple) && same(Wren, Pippin), 'feelings: Clover and Maple are calm, Wren and Pippin are tender');
  check(Clover.pluck === 0.5 && Clover.peel === 0.95, 'feelings: calm lasts as long as before');
  check(Clover.pluck < Wren.pluck && Wren.pluck < Juniper.pluck && Clover.peel < Wren.peel && Wren.peel < Juniper.peel,
    `feelings: each level lasts longer: pluck ${[Clover, Wren, Juniper].map((f) => f.pluck).join(', ')}, wax ${[Clover, Wren, Juniper].map((f) => f.peel).join(', ')} seconds`);
  check(Juniper.mouth === 0 && Wren.mouth < Clover.mouth, 'feelings: extra tender keeps the mouth closed, so it never looks really hurt');
}

async function pay(browser) {
  const g = await open(browser, 'mouse');
  const { page } = g;
  check(await finish(page, 5) === 'Shape a few hairs to earn coins. Total 0', 'pay: untouched brows earn nothing');
  check(await save(page) === null, 'pay: and nothing is saved');
  await keepWorking(page);

  await work(g);
  check(await finish(page, 3) === '+16 10 pay + 6 tip Total 16', 'pay: 3 stars give 16 coins');
  check((await page.evaluate(() => window.sounds)).filter((name) => name === 'coin').length <= 1, 'pay: at most one coin sound');
  await keepWorking(page);
  check(await finish(page, 3) === 'Already paid: 16 Total 16', 'pay: Done again for the same stars pays nothing more');
  await keepWorking(page);
  check(await finish(page, 5) === '+4 more tip Total 20', 'pay: better stars add only the difference');
  await keepWorking(page);
  check(await finish(page, 1) === 'Already paid: 20 Total 20', 'pay: fewer stars never take coins away');
  await keepWorking(page);
  await g.undo();
  check(await finish(page, 5) === 'Already paid: 20 Total 20', 'pay: undoing everything takes nothing away either');
  await next(page);

  let sum = 20;
  for (const stars of [1, 2, 4]) {
    await work(g);
    sum += 10 + 2 * stars;
    check(await finish(page, stars) === `+${10 + 2 * stars} 10 pay + ${2 * stars} tip Total ${sum}`, `pay: ${stars} star${stars > 1 ? 's' : ''} give ${10 + 2 * stars}`);
    await next(page);
  }
  check(await who(page) === 'Juniper' && JSON.stringify(await save(page)) === `{"coins":${sum},"turn":4}`, `pay: the save holds ${sum} coins and turn 4`);

  await work(g);
  await finish(page, 5);
  await reopen(page); // closed on the stars card, before Next client
  check(await who(page) === 'Clover' && (await save(page)).coins === sum + 20, 'pay: closing on the stars card keeps the coins, and the next client comes');
  await work(g);
  await reopen(page);
  check(await who(page) === 'Clover' && (await save(page)).coins === sum + 20, 'pay: closing before Done keeps the client and the coins');
}

/** Two tabs share one save. Neither may undo what the other one earned. */
async function tabs(browser) {
  const one = await open(browser, 'mouse');
  const page = await one.page.context().newPage();
  page.on('pageerror', (error) => check(false, `tabs: page error: ${error.message}`));
  await page.addInitScript(() => {
    const Brow = (window.Brow = {});
    let tools;
    Object.defineProperty(Brow, 'tools', {
      get: () => tools,
      set(value) {
        const { Toolbox } = value;
        value.Toolbox = class extends Toolbox {
          constructor(game) {
            super(game);
            window.game = game;
          }
        };
        tools = value;
      }
    });
  });
  await page.goto(one.page.url());
  await page.waitForFunction(() => window.game && window.game.tools);
  await settled(page);
  const stroke = async () => {
    const [a, b] = await page.evaluate(() => [window.game.camera.toScreen(-75, -80), window.game.camera.toScreen(-55, -80)]);
    await page.click('[data-id=pencil]');
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 5 });
    await page.mouse.up();
  };

  await one.page.bringToFront();
  for (let i = 0; i < 3; i++) {
    await work(one);
    await finish(one.page, 5);
    await next(one.page);
  }
  check((await save(one.page)).coins === 60, 'tabs: the first tab earns 60');
  await page.bringToFront(); // opened when there were no coins
  await page.click('#muteBtn');
  let now = await save(page);
  check(now.coins === 60 && now.turn === 3 && now.muted === true, 'tabs: muting in the older tab keeps them');
  await stroke();
  check(/Total 72$/.test(await finish(page, 1)), 'tabs: the older tab adds its 12 to the 60');
  now = await save(page);
  check(now.coins === 72 && now.turn === 3, 'tabs: and does not move the turn back');
  await one.page.bringToFront();
  await work(one);
  check(/Total 92$/.test(await finish(one.page, 5)), 'tabs: the first tab adds 20 to the 72');
  now = await save(one.page);
  check(now.coins === 92 && now.turn === 4 && now.muted === true, 'tabs: nothing is lost, and mute from the other tab stays');
}

async function damaged(browser) {
  const g = await open(browser, 'mouse');
  const { page } = g;
  const bad = {
    'a negative number': '-5', 'text': '"50"', 'nothing': 'null', 'a fraction': '1.5', 'far too large to be a number': '1e999',
    'a list': '[7]', 'an object': '{"a":1}', 'true': 'true'
  };
  for (const [name, value] of Object.entries(bad)) {
    await openWith(g, `{"muted":true,"coins":${value},"turn":${value}}`);
    const start = await page.evaluate(() => [Brow.coins.total(), window.game.client.name, Brow.audio.isMuted()].join());
    await work(g);
    const line = await finish(page, 5);
    const after = await save(page);
    check(start === '0,Clover,true' && /Total 20$/.test(line) && after.coins === 20 && after.turn === 1 && after.muted, `bad coins: ${name} counts as 0, then the game pays 20`);
  }
  await openWith(g, '{"coins":5000000000,"turn":2}');
  await work(g);
  check(/Total 999999$/.test(await finish(page, 5)), 'bad coins: a huge number stops at 999999');
  for (const text of ['{broken', '[]', '5', 'null', '"x"', '']) {
    await openWith(g, text);
    await work(g);
    check(/Total 20$/.test(await finish(page, 5)) && (await save(page)).coins === 20, `damaged save: ${text || 'empty'} starts again at 0 and saves again`);
  }
  await openWith(g, '{"coins":140,"turn":7,"muted":false,"madeUpItem":3}');
  check(await who(page) === 'Wren' && await page.evaluate(() => Brow.coins.total()) === 140, 'good save: 140 coins and turn 7 open with Wren');
  await page.evaluate(() => localStorage.clear());
  await reopen(page);
  check(await who(page) === 'Clover' && await page.evaluate(() => Brow.coins.total()) === 0, 'cleared data: starts again with 0 coins and Clover');
}

/** Private browsing and full storage: coins still count until the page closes. */
async function blocked(browser) {
  for (const [name, broken] of Object.entries({ 'cannot be written': ['setItem'], 'cannot be used at all': ['getItem', 'setItem'] })) {
    const g = await open(browser, 'mouse');
    await g.page.addInitScript((names) => names.forEach((one) => {
      Storage.prototype[one] = () => {
        throw new Error('blocked');
      };
    }), broken);
    await g.page.goto(g.page.url());
    await settled(g.page);
    await work(g);
    await finish(g.page, 5);
    await next(g.page);
    await work(g);
    check(/Total 40$/.test(await finish(g.page, 5)), `storage that ${name}: the game still counts coins`);
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  await Promise.all([turns(browser), feelings(browser), pay(browser), tabs(browser), damaged(browser), blocked(browser)]);
  await browser.close();
  console.log(`${totals.passed} passed, ${totals.failed} failed`);
  process.exit(totals.failed ? 1 : 0);
})();
