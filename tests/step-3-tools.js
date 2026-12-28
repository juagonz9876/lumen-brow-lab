/* Plays wax, scissors, pencil and comb with a mouse, a finger and an Apple Pencil. */
'use strict';
const { chromium } = require('playwright');
const { check, totals, open } = require('./helpers');

// Lines across the face, in the game's own units. Negative x is the left side of the screen.
const BELOW = [[-105, -44], [-60, -40]]; // stray hairs under the brow
const TIPS = [[-100, -66], [-40, -62]]; // the top edge of the brow
const THROUGH = [[-108, -50], [-34, -50], [-34, -58], [-108, -58]];
const GAP = [[-70, -75], [-55, -75]];
const SIZES = [[390, 760], [320, 568], [360, 640], [820, 1180], [844, 390], [667, 375], [568, 320], [1180, 820], [1920, 1080]];

/** Waits for the strip to set: about a second, or longer on a busy computer. */
async function untilSet(g) {
  await g.wait(1100);
  await g.page.waitForFunction(() => window.game.tools.tools.wax.strip.set >= 1, null, { timeout: 5000 }).catch(() => {});
}

async function wax(g, kind) {
  const start = await g.face();
  await g.choose('wax');
  await g.drag(BELOW);
  let s = await g.state();
  check(s.strip && s.set < 1 && s.done === 1, `${kind}: wax spreads one strip`);

  const press = [[-85, -42]];
  const at = await g.drag(press, { keep: true });
  await g.send('move', at.x + 60, at.y + 90);
  s = await g.state();
  check(s.strip && s.plucked === 0 && /Almost set/.test(s.hint), `${kind}: pressing before it sets pulls nothing, with a kind hint`);
  await g.send('up', at.x, at.y);
  await untilSet(g);
  s = await g.state();
  check(s.strip && s.set === 1 && s.plucked === 0, `${kind}: it still sets after an early press`);

  const pull = await g.drag(press, { keep: true });
  await g.send('move', pull.x + 20, pull.y + 20);
  await g.send('up', pull.x + 20, pull.y + 20);
  s = await g.state();
  check(s.strip && s.plucked === 0, `${kind}: letting go of a peel early lays it back down`);

  await g.drag(press, { keep: true });
  for (let i = 1; i <= 6; i++) await g.send('move', pull.x + i * 14, pull.y + i * 14);
  s = await g.state();
  check(!s.strip && s.plucked >= 5 && s.mood === 'wincing' && s.flying <= 40, `${kind}: a full pull peels it (${s.plucked} hairs)`);
  await g.send('up', pull.x + 84, pull.y + 84);
  const peeled = await g.face();
  await g.undo();
  s = await g.state();
  check(await g.face() === start && !s.strip, `${kind}: one undo brings back every hair`);
  await g.redo();
  check(await g.face() === peeled, `${kind}: redo peels it again`);
  await g.undo();

  await g.drag(BELOW);
  await g.undo();
  const gone = !(await g.state()).strip;
  await g.redo();
  check(gone && (await g.state()).strip, `${kind}: undo and redo take an unpeeled strip off and on`);
  await g.undo();
  check(await g.face() === start, `${kind}: wax leaves nothing behind`);
}

async function stroke(g, kind, id, line, changed) {
  const start = await g.face();
  await g.choose(id);
  const { done } = await g.state();
  await g.drag(line, { steps: 10 });
  await g.wait(500);
  const s = await g.state();
  const after = await g.face();
  check(after !== start && changed(s), `${kind}: ${id} works`);
  check(s.done === done + 1 && s.loose === 0, `${kind}: ${id}: one stroke is one undo`);
  await g.undo();
  check(await g.face() === start, `${kind}: ${id}: undo restores it exactly`);
  await g.redo();
  check(await g.face() === after, `${kind}: ${id}: redo repeats it exactly`);
  await g.drag(line, { keep: true });
  await g.undo();
  const p = (await g.spots([line[0]]))[0];
  await g.send('up', p.x, p.y);
  await g.wait(400);
  check(await g.face() === start, `${kind}: ${id}: undo in the middle of a stroke is safe`);
}

async function everyTool(browser, kind) {
  const g = await open(browser, kind);
  await wax(g, kind);
  await stroke(g, kind, 'scissors', TIPS, (s) => s.trimmed > 3 && s.stubs === 0);
  await stroke(g, kind, 'pencil', GAP, (s) => s.drawn >= 5);
  await stroke(g, kind, 'comb', THROUGH, () => true);
  const heard = await g.page.evaluate(() => window.sounds);
  const wanted = ['rub wax', 'squish', 'ready', 'rip', 'snip', 'rub pencil', 'sparkle', 'rub comb'];
  const missing = wanted.filter((name) => !heard.includes(name));
  check(!missing.length, `${kind}: every new sound is triggered ${missing.join()}`);
}

/** All tools share one history: the newest action is always undone first. */
async function sharedHistory(browser) {
  const g = await open(browser, 'mouse');
  const faces = [await g.face()];
  const steps = [['comb', THROUGH], ['scissors', TIPS], ['pencil', GAP], ['comb', THROUGH], ['pencil', [[60, -75], [75, -75]]]];
  for (const [id, line] of steps) {
    await g.choose(id);
    await g.drag(line);
    await g.wait(700);
    faces.push(await g.face());
  }
  let inOrder = new Set(faces).size === faces.length;
  for (let i = steps.length - 1; i >= 0; i--) {
    await g.undo();
    inOrder = inOrder && await g.face() === faces[i];
  }
  check(inOrder && await g.page.isDisabled('#undoBtn'), 'history: 5 strokes from 3 tools are undone newest first');
  for (let i = 1; i <= steps.length; i++) {
    await g.redo();
    inOrder = inOrder && await g.face() === faces[i];
  }
  check(inOrder && await g.page.isDisabled('#redoBtn'), 'history: and redone in the same order');

  await g.choose('comb');
  for (let y = -68; y <= -40; y += 4) await g.drag([[-28, y], [-112, y]]);
  await g.wait(700);
  const combed = await g.page.evaluate(() => {
    const list = window.hairs().filter((h) => h.side < 0 && h.x > -95 && h.x < -45 && !h.stray && h.state === 0);
    return list.reduce((sum, h) => sum + Math.cos(h.angle), 0) / list.length; // -1 is left, 1 is right
  });
  check(combed < -0.7, 'comb: hairs follow the brush, here to the left');
}

/** The brow pencil stops kindly at 200 hairs, and nothing already drawn is lost. */
async function pencilLimit(browser) {
  const g = await open(browser, 'mouse');
  await g.choose('pencil');
  for (let i = 0; i < 6; i++) await g.drag([[-105, -72 + i * 3], [-35, -72 + i * 3]], { steps: 12 });
  let s = await g.state();
  check(s.drawn === 200, `pencil limit: stops at ${s.drawn} hairs in one brow`);
  check(/lovely and full/.test(s.hint), `pencil limit: kind message: "${s.hint}"`);
  const { done } = s;
  await g.drag([[-80, -60], [-60, -60]]);
  s = await g.state();
  check(s.drawn === 200 && s.done === done, 'pencil limit: extra strokes change nothing and add no undo step');
  await g.drag([[60, -60], [75, -60]]);
  check((await g.state()).drawn > 200, 'pencil limit: the other brow still has room');
  await g.undo();
  await g.undo();
  const less = (await g.state()).drawn;
  await g.drag([[-80, -60], [-70, -60]]);
  check(less < 200 && (await g.state()).drawn > less, 'pencil limit: undo makes room again');
}

async function safety(browser) {
  const g = await open(browser, 'touch');
  const start = await g.face();
  for (const [id, line] of [['wax', BELOW], ['scissors', TIPS], ['pencil', GAP], ['comb', THROUGH]]) {
    await g.choose(id);
    const p = await g.drag(line, { keep: true });
    await g.devtools.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ x: p.x, y: p.y + 54, id: 0 }, { x: p.x + 80, y: p.y + 120, id: 1 }]
    });
    await g.send('up');
    await g.wait(300);
    const s = await g.state();
    check(await g.face() === start && s.done === 0 && !s.strip, `touch: a second finger cancels the ${id} stroke`);
  }

  await g.choose('wax');
  await g.drag(BELOW);
  await g.choose('scissors');
  await g.drag([[-90, -43], [-75, -41]]);
  let s = await g.state();
  check(s.strip && s.trimmed === 0 && /Peel the wax first/.test(s.hint), 'wax: other tools wait until the strip is peeled');
  await g.choose('wax');
  await g.drag([[60, -44], [100, -44]]);
  check(/Peel this strip first/.test((await g.state()).hint), 'wax: only one strip at a time');
  await g.wait(1000);
  await g.page.click('#doneBtn');
  s = await g.state();
  check(s.strip && /Peel the wax first/.test(s.hint) && await g.page.isHidden('#reveal'), 'done: asks to peel the wax first');
  await g.undo();
  await g.page.click('#doneBtn');
  await g.page.click('#nextBtn');
  await g.page.waitForFunction(() => !window.game.camera.flight);
  s = await g.state();
  check(!s.strip && s.done === 0, 'new client: no wax or history left over');

  await g.choose('pencil');
  await g.drag(GAP);
  await g.wait(400);
  const { drawn } = await g.state();
  await g.choose('wax');
  await g.drag([[-80, -75], [-45, -75]]);
  await untilSet(g);
  const p = await g.drag([[-62, -75]], { keep: true });
  for (let i = 1; i <= 6; i++) await g.send('move', p.x + i * 14, p.y + i * 14);
  await g.send('up');
  s = await g.state();
  check(!s.strip && s.drawn < drawn, 'wax: a peel takes pencil hairs too');
  await g.undo();
  check((await g.state()).drawn === drawn, 'wax: one undo brings them back');

  await g.choose('wax');
  await g.drag(BELOW);
  const held = await g.drag([[-85, -42]], { keep: true });
  await g.wait(1200); // still pressing when it sets
  for (let i = 1; i <= 6; i++) await g.send('move', held.x + i * 14, held.y + i * 14);
  await g.send('up');
  check(!(await g.state()).strip, 'wax: holding an early press until it sets, then pulling, works');
}

/** Buttons must fit, not overlap, keep their text inside, and be at least 44px. */
async function layout(browser) {
  const g = await open(browser, 'mouse');
  for (const [width, height] of SIZES) {
    await g.page.setViewportSize({ width, height });
    await g.wait(80);
    const { problems, smallest, count } = await g.page.evaluate(() => {
      const boxes = [...document.querySelectorAll('button')].filter((el) => !el.closest('[hidden]')).map((el) => ({ el, id: el.dataset.id || el.id, box: el.getBoundingClientRect() }));
      const bad = boxes.filter(({ el, box }) => {
        const label = el.querySelector('.item-label');
        return el.scrollWidth > el.clientWidth + 1 || (label && label.getBoundingClientRect().width > box.width)
          || box.width < 44 || box.height < 44 || box.top < 0 || box.left < 0
          || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5;
      }).map(({ id }) => id);
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
        if (a.box.left < b.box.right - 0.5 && b.box.left < a.box.right - 0.5
          && a.box.top < b.box.bottom - 0.5 && b.box.top < a.box.bottom - 0.5) bad.push(`${a.id} over ${b.id}`);
      }));
      return { problems: bad, count: boxes.length, smallest: Math.min(...boxes.map(({ box }) => Math.min(box.width, box.height))) };
    });
    check(!problems.length && count === 12, `layout: all ${count} buttons fit at ${width} x ${height}, smallest side ${smallest.toFixed(0)}px ${problems.join()}`);
  }
}

/** Drawing time per tool with the processor slowed 6 times. For information, not pass or fail. */
async function speed(browser) {
  const g = await open(browser, 'touch');
  await g.devtools.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await g.page.evaluate(() => {
    const scene = Brow.scene.Scene.prototype;
    const { draw } = scene;
    window.times = [];
    scene.draw = function timed(...args) {
      const start = performance.now();
      const result = draw.apply(this, args);
      window.times.push(performance.now() - start);
      return result;
    };
  });
  const lines = { wax: BELOW, scissors: TIPS, pencil: GAP, comb: THROUGH };
  for (const id of ['tweezers', 'wax', 'scissors', 'pencil', 'comb']) {
    if (id !== 'tweezers') await g.choose(id);
    await g.wait(300);
    await g.page.evaluate(() => { window.times.length = 0; });
    if (id === 'tweezers') {
      for (let i = 0; i < 6; i++) await g.drag([[-100 + i * 10, -52], [-60 + i * 10, -10]], { steps: 8 });
    } else {
      await g.drag(lines[id], { steps: 20 });
    }
    if (id === 'wax') {
      await g.wait(1300);
      await g.drag([[-85, -42], [-20, 40]], { steps: 12 });
    }
    await g.wait(500);
    const list = await g.page.evaluate(() => window.times.slice().sort((a, b) => a - b));
    const at = (part) => list[Math.floor((list.length - 1) * part)].toFixed(0);
    console.log(`info speed: ${id}: typical frame ${at(0.5)} ms, slowest ${at(1)} ms, ${list.length} frames`);
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const kinds = ['mouse', 'touch', 'pen'].map((kind) => everyTool(browser, kind));
  await Promise.all([...kinds, sharedHistory(browser), pencilLimit(browser), safety(browser), layout(browser)]);
  await speed(browser); // on its own, so other tests do not slow it down
  await browser.close();
  console.log(`${totals.passed} passed, ${totals.failed} failed`);
  process.exit(totals.failed ? 1 : 0);
})();
