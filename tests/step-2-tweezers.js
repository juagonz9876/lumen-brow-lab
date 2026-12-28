/* Plays the tweezers in a hidden browser. See tests/README.md for how to run it. */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const PAGE = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const SIZES = [[390, 760], [320, 568], [820, 1180], [844, 390], [667, 375], [568, 320], [1920, 1080]];
const LIFT = 54; // on touch, the tips sit this many pixels above the finger
let passed = 0;
let failed = 0;

function check(ok, name) {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
}

/** Runs in the page before the game. Lets the tests see hairs, history and sounds. */
function spy() {
  const Brow = (window.Brow = {});
  const wrap = (name, change) => {
    let part;
    Object.defineProperty(Brow, name, { get: () => part, set: (value) => { change(value); part = value; } });
  };
  window.sounds = [];
  wrap('tools', (tools) => {
    const Original = tools.Toolbox;
    tools.Toolbox = class extends Original {
      constructor(game) {
        super(game);
        window.game = game;
      }
    };
  });
  wrap('audio', (audio) => {
    for (const name of ['pluck', 'grab', 'release', 'undo']) {
      const original = audio[name];
      audio[name] = (...args) => {
        window.sounds.push(name);
        return original(...args);
      };
    }
  });
  const hairs = () => window.game.brows.sides[-1].concat(window.game.brows.sides[1]);
  /** Screen position of the middle of one hair that is easy to reach. */
  window.findHair = (n, stray = true) => {
    const spots = hairs().filter((h) => h.state === 0 && h.stray === stray).map((h) => window.game.camera.toScreen(
      h.x + Math.cos(h.angle) * h.length * 0.5, h.y + Math.sin(h.angle) * h.length * 0.5
    )).filter((p) => p.x > 30 && p.x < innerWidth - 60 && p.y > 130 && p.y < innerHeight * 0.7);
    return spots[n % spots.length];
  };
  window.state = () => ({
    done: window.game.history.done.length,
    undone: window.game.history.undone.length,
    plucked: hairs().filter((h) => h.state === 2).length,
    loose: hairs().filter((h) => h.loose).length,
    mood: window.game.mood.name,
    held: Boolean(window.game.tools.current && window.game.tools.current.held)
  });
}

async function open(browser, options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (error) => check(false, `page error: ${error.message}`));
  await page.addInitScript(spy);
  await page.goto(PAGE);
  await page.waitForTimeout(1700); // the opening zoom
  return {
    page,
    devtools: await context.newCDPSession(page),
    state: () => page.evaluate(() => window.state()),
    hair: (n, stray) => page.evaluate(([i, s]) => window.findHair(i, s), [n, stray])
  };
}

async function mouse(browser) {
  const { page, state, hair } = await open(browser, { viewport: { width: 1280, height: 800 } });
  let h = await hair(3);
  await page.mouse.move(h.x, h.y);
  await page.waitForTimeout(150);
  check(await page.evaluate(() => Boolean(window.game.tools.current.target)), 'mouse: hair under the tool is highlighted');

  await page.mouse.down();
  await page.mouse.move(h.x + 14, h.y - 18, { steps: 4 });
  let s = await state();
  check(s.held && s.loose === 1, 'mouse: exactly one hair is held');
  await page.mouse.up();
  await page.waitForTimeout(600);
  s = await state();
  check(s.done === 0 && s.loose === 0 && !s.held, 'mouse: early release springs back');

  await page.mouse.move(h.x, h.y);
  await page.mouse.down();
  await page.mouse.move(h.x + 60, h.y - 60, { steps: 6 });
  s = await state();
  check(s.plucked === 1 && s.mood === 'wincing', 'mouse: a full pull plucks one hair and the client winces');
  await page.mouse.move(h.x - 80, h.y + 20, { steps: 10 });
  check((await state()).plucked === 1, 'mouse: one press never plucks two hairs');
  await page.mouse.up();
  await page.waitForTimeout(900);
  check((await state()).mood === 'relaxed', 'mouse: the client relaxes again');

  await page.keyboard.press('Control+z');
  check((await state()).plucked === 0, 'keyboard: undo');
  await page.keyboard.press('Control+Shift+z');
  check((await state()).plucked === 1, 'keyboard: redo');

  for (let i = 0; i < 150; i++) {
    h = await hair(i * 7, i % 3 === 0);
    await page.mouse.move(h.x, h.y);
    await page.mouse.down();
    await page.mouse.move(h.x + 70, h.y - 40);
    await page.mouse.up();
  }
  s = await state();
  const total = s.done;
  check(total === 151 && s.plucked === total, `history: matches the hairs after ${total} quick plucks`);
  for (let i = 0; i < total; i++) await page.click('#undoBtn');
  s = await state();
  check(s.plucked === 0 && await page.isDisabled('#undoBtn'), 'history: undo button brings every hair back');
  for (let i = 0; i < total; i++) await page.click('#redoBtn');
  check((await state()).plucked === total, 'history: redo button removes them all again');

  h = await hair(5);
  await page.mouse.move(h.x, h.y);
  await page.mouse.down();
  await page.mouse.move(h.x + 15, h.y - 10);
  await page.keyboard.press('Control+z');
  s = await state();
  check(s.plucked === total - 1 && s.loose === 0 && !s.held, 'history: undo in the middle of a pull is safe');
  await page.mouse.move(h.x + 90, h.y - 90);
  await page.mouse.up();
  check((await state()).plucked === total - 1, 'history: that pull is dropped');

  const heard = await page.evaluate(() => [...new Set(window.sounds)].sort().join());
  await page.click('#muteBtn');
  await page.reload();
  await page.waitForTimeout(300);
  const label = await page.getAttribute('#muteBtn', 'aria-label');
  check(heard === 'grab,pluck,release,undo' && label === 'Turn sound on', 'sound: every sound is triggered, and mute is remembered');
}

async function touch(browser) {
  const { page, devtools, state, hair } = await open(browser, {
    viewport: { width: 390, height: 760 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true
  });
  const send = (type, ...points) => devtools.send('Input.dispatchTouchEvent', {
    type, touchPoints: points.map(([x, y, id = 0]) => ({ x, y, id }))
  });

  let h = await hair(4);
  await send('touchStart', [h.x, h.y + LIFT]);
  check((await state()).held, 'touch: tips above the finger grab a hair');
  for (let i = 1; i < 16; i++) await send('touchMove', [h.x + i * 5, h.y + LIFT + i * 4]);
  check((await state()).plucked === 1, 'touch: a full pull plucks it');
  await send('touchEnd');

  h = await hair(9);
  await send('touchStart', [h.x, h.y]);
  check((await state()).held, 'touch: a finger right on a hair also grabs it');
  await send('touchStart', [h.x, h.y, 0], [h.x + 60, h.y + 60, 1]);
  check(!(await state()).held, 'touch: a second finger lets the hair go');

  const before = await page.evaluate(() => window.game.camera.scale);
  for (let i = 1; i <= 6; i++) await send('touchMove', [h.x - i * 8, h.y, 0], [h.x + 60 + i * 8, h.y + 60, 1]);
  const after = await page.evaluate(() => window.game.camera.scale);
  check(after > before * 1.5, 'touch: pinch zooms in');
  await send('touchEnd', [h.x - 48, h.y, 0]);
  await send('touchMove', [h.x + 80, h.y + 50, 0]);
  await send('touchEnd');
  check((await state()).plucked === 1, 'touch: a pinch never plucks');
  await page.tap('#undoBtn');
  check((await state()).plucked === 0, 'touch: undo button');
  check(await page.evaluate(() => visualViewport.scale) === 1, 'touch: the page itself does not zoom');

  await page.tap('#zoomBtn');
  await page.waitForTimeout(900);
  h = await hair(2);
  await send('touchStart', [195, 560]);
  for (let i = 1; i <= 8; i++) {
    await send('touchMove', [195 + ((h.x - 195) * i) / 8, 560 + ((h.y + LIFT - 560) * i) / 8]);
  }
  await page.waitForTimeout(250);
  check((await state()).held, 'touch: sliding onto a hair and pausing grabs it');
  await send('touchEnd');
}

async function pencil(browser) {
  const { devtools, state, hair } = await open(browser, {
    viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true
  });
  const send = (type, x, y) => devtools.send('Input.dispatchMouseEvent', {
    type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen'
  });
  const h = await hair(6);
  await send('mousePressed', h.x, h.y);
  check((await state()).held, 'pencil: grabs right at its tip');
  await devtools.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 700, y: 700, id: 3 }] });
  check((await state()).held, 'pencil: a resting palm is ignored');
  await devtools.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await send('mouseMoved', h.x + 30, h.y - 20);
  await send('mouseMoved', h.x + 60, h.y - 40);
  check((await state()).plucked === 1, 'pencil: a full pull plucks one hair');
  await send('mouseReleased', h.x + 60, h.y - 40);
}

/** Buttons must fit on screen, keep their text inside, and be at least 44px. */
async function layout(browser) {
  const { page } = await open(browser, { viewport: { width: 390, height: 760 } });
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(80);
    const problems = await page.evaluate(() => [...document.querySelectorAll('button')].filter((el) => !el.closest('[hidden]')).filter((el) => {
      const box = el.getBoundingClientRect();
      return el.scrollWidth > el.clientWidth + 1 || box.width < 44 || box.height < 44 || box.top < 0
        || box.left < 0 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5;
    }).map((el) => el.id || el.dataset.id));
    check(!problems.length, `layout: buttons fit at ${width} x ${height} ${problems.join()}`);
  }
}

/** Reports drawing time with the processor slowed 6 times. For information, not pass or fail. */
async function speed(browser) {
  const { page, devtools } = await open(browser, {
    viewport: { width: 390, height: 760 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true
  });
  await devtools.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const times = await page.evaluate(async () => {
    const scene = Brow.scene.Scene.prototype;
    const { draw } = scene;
    const list = [];
    scene.draw = function timed(...args) {
      const start = performance.now();
      const result = draw.apply(this, args);
      list.push(performance.now() - start);
      return result;
    };
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    for (let i = 0; i < 15; i++) {
      const spot = window.findHair(i * 37, false);
      const tool = window.game.tools.current;
      tool.down(spot, 'mouse');
      tool.move({ x: spot.x + 20, y: spot.y - 10 }, 'mouse');
      await wait(60);
      tool.move({ x: spot.x + 70, y: spot.y - 30 }, 'mouse');
      tool.up();
      await wait(100);
    }
    return list.sort((a, b) => a - b);
  });
  const at = (part) => times[Math.floor((times.length - 1) * part)].toFixed(0);
  console.log(`info speed: typical frame ${at(0.5)} ms, slowest ${at(1)} ms, ${times.length} frames`);
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  await Promise.all([mouse, touch, pencil, layout].map((group) => group(browser)));
  await speed(browser); // on its own, so other tests do not slow it down
  await browser.close();
  console.log(`${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
