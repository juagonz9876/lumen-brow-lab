/* Shared by the step 3 tests: opens the game, reads its state, and drags with any input. */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');

const PAGE = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const LIFT = 54; // on touch, a tool sits this many pixels above the finger
const SCREENS = {
  mouse: { viewport: { width: 1280, height: 800 } },
  touch: { viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  pen: { viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true }
};
const totals = { passed: 0, failed: 0 };

function check(ok, name) {
  totals[ok ? 'passed' : 'failed']++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
}

/** Runs in the page before the game. Lets the tests see hairs, history and sounds. */
function spy() {
  const Brow = (window.Brow = {});
  let tools;
  Object.defineProperty(Brow, 'tools', {
    get: () => tools,
    set(value) {
      const Original = value.Toolbox;
      value.Toolbox = class extends Original {
        constructor(game) {
          super(game);
          window.game = game;
        }
      };
      tools = value;
      window.sounds = [];
      for (const name of Object.keys(Brow.audio)) {
        const original = Brow.audio[name];
        if (typeof original !== 'function') continue;
        Brow.audio[name] = (...args) => {
          window.sounds.push(name === 'rub' ? `rub ${args[0]}` : name);
          return original(...args);
        };
      }
    }
  });
  /** Every hint that was shown or hidden, with the time, so a slow computer cannot miss one. */
  window.hints = [];
  new MutationObserver(() => {
    const hint = document.getElementById('hint');
    if (!hint) return;
    const text = hint.classList.contains('is-shown') ? hint.textContent : '';
    const last = window.hints[window.hints.length - 1];
    if (text !== (last ? last.text : '')) window.hints.push({ text, at: performance.now() });
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  window.hairs = () => window.game.brows.sides[-1].concat(window.game.brows.sides[1]);
  /** Every value the tools can change, as text. Two equal texts mean two equal faces. */
  window.face = () => JSON.stringify(window.hairs().filter((h) => !(h.drawn && h.state === 1))
    .map((h) => [h.state, h.loose, +h.angle.toFixed(4), +h.length.toFixed(4)]));
  window.onScreen = (x, y) => window.game.camera.toScreen(x, y);
  window.state = () => {
    const all = window.hairs();
    const count = (test) => all.filter(test).length;
    const wax = window.game.tools.tools.wax;
    return {
      tool: window.game.tools.id,
      done: window.game.history.done.length,
      undone: window.game.history.undone.length,
      plucked: count((h) => h.state === 2),
      drawn: count((h) => h.state === 3),
      trimmed: count((h) => h.length < h.full - 0.1),
      stubs: count((h) => h.length < h.full * 0.4 - 0.001),
      loose: count((h) => h.loose),
      strip: Boolean(wax.strip),
      set: wax.strip ? wax.strip.set : 0,
      hint: document.getElementById('hint').classList.contains('is-shown') ? document.getElementById('hint').textContent : '',
      mood: window.game.mood.name,
      flying: window.game.effects.flying.length
    };
  };
}

async function open(browser, kind, screen = SCREENS[kind], address = PAGE) {
  const context = await browser.newContext(screen);
  const page = await context.newPage();
  page.on('pageerror', (error) => check(false, `${kind}: page error: ${error.message}`));
  await page.addInitScript(spy);
  await page.goto(address);
  await page.waitForTimeout(1700); // the opening zoom
  await page.waitForFunction(() => !window.game.camera.flight); // a busy computer can take longer
  const devtools = await context.newCDPSession(page);

  const send = (step, x, y) => {
    if (kind === 'touch') {
      const type = { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[step];
      return devtools.send('Input.dispatchTouchEvent', { type, touchPoints: step === 'up' ? [] : [{ x, y: y + LIFT, id: 0 }] });
    }
    const type = { down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' }[step];
    return devtools.send('Input.dispatchMouseEvent', {
      type, x, y, button: 'left', buttons: step === 'up' ? 0 : 1, clickCount: 1, pointerType: kind
    });
  };
  const spots = (points) => page.evaluate((list) => list.map(([x, y]) => window.onScreen(x, y)), points);

  return {
    page, devtools, send, spots,
    wait: (ms) => page.waitForTimeout(ms),
    state: () => page.evaluate(() => window.state()),
    face: () => page.evaluate(() => window.face()),
    choose: (id) => page.click(`[data-id=${id}]`),
    undo: () => page.click('#undoBtn'),
    redo: () => page.click('#redoBtn'),
    /** Drags the tool tip through face points. Options: keep = stay pressed. */
    async drag(points, { keep = false, steps = 6 } = {}) {
      const [first, ...rest] = await spots(points);
      await send('down', first.x, first.y);
      let from = first;
      for (const to of rest) {
        for (let i = 1; i <= steps; i++) {
          await send('move', from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
        }
        from = to;
      }
      if (!keep) await send('up', from.x, from.y);
      return from;
    }
  };
}

module.exports = { check, totals, open, SCREENS, LIFT };
