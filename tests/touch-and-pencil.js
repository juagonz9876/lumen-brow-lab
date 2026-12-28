/* Lost fingers, page zoom, and tools on pencil hairs. Touch parts also run on the version before. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const { check, totals, open, SCREENS } = require('./helpers');

const BEFORE = 'ddeceda'; // the last version without the fixes
const TOOLS = ['tweezers', 'wax', 'scissors', 'pencil', 'comb'];
const GAP = [[-75, -80], [-50, -80]]; // clear of the client's own hairs

/** What the phone can fail to say when a finger lifts. `alone` also hides that a new touch is the only one. */
const SILENCES = {
  'no pointer event': { events: ['pointerup', 'pointercancel', 'lostpointercapture'] },
  'nothing at all': { events: ['pointerup', 'pointercancel', 'lostpointercapture', 'touchend', 'touchcancel'] },
  'nothing at all, and the next touch is not marked as first': { events: ['pointerup', 'pointercancel', 'lostpointercapture', 'touchend', 'touchcancel'], alone: true }
};

/** Places fingers on the screen: each entry is a point, in order. */
const touch = (g, type, points) => g.devtools.send('Input.dispatchTouchEvent', {
  type, touchPoints: points.map(([x, y], id) => ({ x, y, id }))
});

/** Hides the lift of every finger from the game until `restore` is called. */
async function hideLifts(g, { events, alone }) {
  await g.page.evaluate(([names, hidden]) => {
    window.hush = (e) => e.stopImmediatePropagation();
    window.hushed = names;
    names.forEach((name) => window.addEventListener(name, window.hush, true));
    if (hidden) Object.defineProperty(PointerEvent.prototype, 'isPrimary', { configurable: true, get: () => false });
  }, [events, Boolean(alone)]);
  return () => g.page.evaluate(() => window.hushed.forEach((name) => window.removeEventListener(name, window.hush, true)));
}

/** One finger drags on the face. Does the tool work, or does only the view move? */
async function drag(g) {
  const read = () => g.page.evaluate(() => {
    const { camera, tools } = window.game;
    return { view: [camera.x, camera.y, camera.scale].join(), busy: Boolean(tools.current && (tools.current.stroke || tools.current.held || tools.current.aiming)) };
  });
  const before = await read();
  await touch(g, 'touchStart', [[120, 330]]);
  await touch(g, 'touchMove', [[135, 336]]);
  await g.wait(40);
  const during = await read();
  await touch(g, 'touchEnd', []);
  await g.wait(40);
  return during.busy && during.view === before.view;
}

/** For each silence: one finger lost, or one of two. Returns which next touches worked a tool. */
async function lostFingers(browser, address, report) {
  for (const [name, silence] of Object.entries(SILENCES)) {
    for (const fingers of [1, 2]) {
      const g = await open(browser, 'touch', SCREENS.touch, address);
      const points = [[120, 330], [250, 420]].slice(0, fingers);
      const restore = await hideLifts(g, silence);
      await touch(g, 'touchStart', points);
      await touch(g, 'touchMove', points.map(([x, y]) => [x + 9, y + 5]));
      await touch(g, 'touchEnd', []);
      await g.wait(60);
      await restore();
      const worked = [await drag(g)]; // the very next touch, with no other help
      for (const id of TOOLS) {
        await g.page.evaluate((tool) => document.querySelector(`[data-id=${tool}]`).click(), id);
        worked.push(await drag(g));
        if (id === 'wax' && worked[worked.length - 1]) await g.undo(); // take the strip off again
      }
      report(`${fingers} finger${fingers > 1 ? 's' : ''} lost, ${name}`, worked);
      await g.page.context().close();
    }
  }
}

/** Normal two-finger use must not be mistaken for a lost finger. */
async function normalFingers(browser) {
  const g = await open(browser, 'touch');
  const scale = () => g.page.evaluate(() => window.game.camera.scale);
  const stroke = () => g.page.evaluate(() => Boolean(window.game.tools.current.stroke));
  await g.choose('comb');
  const start = await scale();
  await touch(g, 'touchStart', [[120, 330]]);
  await touch(g, 'touchStart', [[120, 330], [250, 420]]);
  for (let i = 1; i <= 6; i++) await touch(g, 'touchMove', [[120 - i * 6, 330 - i * 4], [250 + i * 6, 420 + i * 4]]);
  await g.wait(60);
  const zoomed = await scale();
  check(zoomed > start * 1.2, `pinch: two fingers on the face still zoom, ${(zoomed / start).toFixed(2)} times`);
  await touch(g, 'touchEnd', [[84, 306]]);
  await g.wait(60);
  await touch(g, 'touchMove', [[100, 330]]);
  await g.wait(60);
  check(!(await stroke()), 'pinch: the finger that stays after a pinch still only moves the view');
  await touch(g, 'touchEnd', []);
  await g.wait(60);
  check(await drag(g), 'pinch: the next touch works the tool');

  // The page is kept busy, so a lift and the next touch arrive in the same moment.
  let kept = 0;
  for (let i = 0; i < 8; i++) {
    await touch(g, 'touchStart', [[120, 330]]);
    await touch(g, 'touchMove', [[130, 330]]);
    g.page.evaluate(() => { const end = performance.now() + 120; while (performance.now() < end); });
    await Promise.all([touch(g, 'touchEnd', []), touch(g, 'touchStart', [[150, 340]]), touch(g, 'touchMove', [[160, 345]])]);
    await g.wait(60);
    kept += await stroke();
    await touch(g, 'touchEnd', []);
    await g.wait(30);
  }
  check(kept === 8, `quick touches: a new touch right after a lift is kept, ${kept} of 8 times`);

  await touch(g, 'touchStart', [[120, 330]]);
  await touch(g, 'touchMove', [[170, 330]]);
  await g.choose('scissors').catch(() => {});
  await touch(g, 'touchEnd', []);
  await g.wait(60);
  check(await drag(g), 'switching tools with a finger down: the next touch works the new tool');
}

/** Pinches with both fingers on the tray and on the stars card, and one on each side. */
async function pageZoom(browser, address, isNew) {
  const spots = { 'the tray': [[100, 650], [250, 720]], 'the tray and the face': [[200, 700], [200, 450]] };
  if (isNew) Object.assign(spots, { 'the stars card': [[120, 590], [270, 605]], 'the stars card and mirror': [[150, 300], [240, 590]], 'the wish card': [[60, 85], [150, 90]] });
  const zooms = {};
  for (const [name, [a, b]] of Object.entries(spots)) {
    const g = await open(browser, 'touch', SCREENS.touch, address);
    if (/stars/.test(name)) {
      await g.page.click('#doneBtn');
      await g.page.waitForSelector('#reveal:not([hidden])');
      await g.wait(700);
    }
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [dx, dy] = [(b[0] - a[0]) / size, (b[1] - a[1]) / size];
    await touch(g, 'touchStart', [a]);
    await touch(g, 'touchStart', [a, b]);
    for (let i = 1; i <= 8; i++) {
      await touch(g, 'touchMove', [[a[0] - dx * i * 5, a[1] - dy * i * 5], [b[0] + dx * i * 5, b[1] + dy * i * 5]]);
      await g.wait(16);
    }
    await touch(g, 'touchEnd', []);
    await g.wait(200);
    zooms[name] = await g.page.evaluate(() => window.visualViewport.scale);
    await g.page.context().close();
  }
  return zooms;
}

const counts = (g) => g.page.evaluate(() => {
  const list = window.hairs().filter((h) => h.drawn);
  return {
    seen: list.filter((h) => h.state === 3).length,
    plucked: list.filter((h) => h.state === 2).length,
    short: list.filter((h) => h.state === 3 && h.length < h.full - 0.1).length,
    stubs: list.filter((h) => h.length < h.full * 0.4 - 0.001).length
  };
});
/** Every visible hair, exactly. */
const picture = (g) => g.page.evaluate(() => JSON.stringify(window.hairs().filter((h) => h.state === 0 || h.state === 3)
  .map((h) => [h.x, h.y, h.angle, h.length].map((v) => +v.toFixed(4))).sort()));

async function pullOne(g) {
  await g.choose('tweezers');
  const [x, y] = await g.page.evaluate(() => {
    const hair = window.hairs().find((h) => h.drawn && h.state === 3);
    return [hair.x + Math.cos(hair.angle) * hair.length * 0.5, hair.y + Math.sin(hair.angle) * hair.length * 0.5];
  });
  const p = await g.drag([[x, y]], { keep: true });
  for (let i = 1; i <= 7; i++) await g.send('move', p.x - i * 10, p.y - i * 10);
  await g.send('up', p.x - 70, p.y - 70);
  await g.wait(60);
}

async function peel(g, line) {
  await g.choose('wax');
  await g.drag(line);
  await g.page.waitForFunction(() => window.game.tools.tools.wax.strip.set >= 1);
  const p = await g.drag([[(line[0][0] + line[1][0]) / 2, line[0][1]]], { keep: true });
  for (let i = 1; i <= 7; i++) await g.send('move', p.x + i * 14, p.y + i * 14);
  await g.send('up', p.x + 98, p.y + 98);
  await g.wait(60);
}

async function pencilHairs(browser, kind) {
  const g = await open(browser, kind);
  const pictures = [await picture(g)];
  const mark = async () => pictures.push(await picture(g));
  await g.choose('pencil');
  await g.drag(GAP);
  await g.wait(400);
  await mark();
  const start = await counts(g);

  await pullOne(g);
  await mark();
  let c = await counts(g);
  check(c.plucked === 1 && c.seen === start.seen - 1, `${kind}: tweezers pull exactly one pencil hair`);

  await g.choose('scissors');
  await g.drag([[-75, -83], [-45, -83]], { steps: 10 });
  await g.wait(200);
  await mark();
  c = await counts(g);
  check(c.short > 0 && c.stubs === 0, `${kind}: scissors trim pencil hairs (${c.short}) and leave a stub`);

  // A new pencil stroke clears old hairs. The plucked one must stay for undo.
  await g.choose('pencil');
  await g.drag([[-70, -84], [-55, -84]]);
  await g.wait(400);
  await mark();
  check((await counts(g)).plucked === 1, `${kind}: a new pencil stroke keeps the plucked hair for undo`);

  await peel(g, [[-85, -82], [-40, -82]]);
  await mark();
  c = await counts(g);
  check(c.seen < start.seen / 2, `${kind}: wax takes pencil hairs (${c.seen} of them left)`);

  let same = true;
  for (let i = pictures.length - 2; i >= 0; i--) {
    await g.undo();
    same = same && await picture(g) === pictures[i];
  }
  check(same, `${kind}: 5 undos give back every pencil hair, one step at a time`);
  for (let i = 1; i < pictures.length; i++) {
    await g.redo();
    same = same && await picture(g) === pictures[i];
  }
  check(same, `${kind}: 5 redos repeat every step exactly`);

  // Undo part of the way, then draw: only strokes that were undone are cleared.
  await g.undo();
  await g.undo();
  await g.choose('pencil');
  await g.drag([[-95, -80], [-85, -80]]);
  await g.wait(400);
  await g.undo();
  check(await picture(g) === pictures[3], `${kind}: drawing after two undos, then undo, is exact`);
  await g.undo();
  await g.undo();
  check(await picture(g) === pictures[1] && (await counts(g)).seen === start.seen, `${kind}: and older plucked pencil hairs still come back`);
}

/** The 200 limit counts only hairs you can see, and the score follows what is there. */
async function limitAndScore(browser) {
  const g = await open(browser, 'mouse');
  const rate = () => g.page.evaluate(() => Brow.scoring.score(window.game.brows.sides, window.game.request.shape));
  await g.choose('pencil');
  const clean = await rate();
  for (let i = 0; i < 6; i++) await g.drag([[-105, -92 + i * 2], [-35, -92 + i * 2]], { steps: 12 });
  await g.wait(400);
  const full = await counts(g);
  const messy = await rate();
  check(messy.outside > clean.outside + 50 && messy.points < clean.points, `score: pencil hairs outside the outline lower it (${Math.round(clean.points * 100)} to ${Math.round(messy.points * 100)})`);
  await pullOne(g);
  await g.choose('pencil');
  await g.drag([[-80, -90], [-60, -90]]);
  await g.wait(400);
  const again = await counts(g);
  check(full.seen === 200 && again.seen === 200 && again.plucked === 1, 'limit: pulling one pencil hair makes room for one more');
  await peel(g, [[-108, -88], [-32, -88]]);
  await peel(g, [[-108, -80], [-32, -80]]);
  const tidy = await rate();
  check(tidy.outside < messy.outside - 50 && tidy.points > messy.points, `score: waxing them off raises it again (${Math.round(tidy.points * 100)})`);
  await g.undo();
  await g.undo();
  check((await counts(g)).seen === 200, 'limit: two undos bring back all 200');
}

(async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brow-before-'));
  execFileSync('git', ['-C', path.join(__dirname, '..'), 'archive', '-o', path.join(folder, 'old.tar'), BEFORE]);
  execFileSync('tar', ['-xf', path.join(folder, 'old.tar'), '-C', folder]);
  const old = pathToFileURL(path.join(folder, 'index.html')).href;
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  await Promise.all([
    lostFingers(browser, undefined, (name, worked) => check(worked.every(Boolean), `lost finger: ${name}: the next touch and all 5 tools work`)),
    lostFingers(browser, old, (name, worked) => check(!worked.some(Boolean), `old version: ${name}: every tool is stuck, so this test finds the fault`)),
    normalFingers(browser)
  ]);
  await Promise.all([
    pageZoom(browser, undefined, true).then((zooms) => Object.entries(zooms).forEach(([name, zoom]) => check(zoom === 1, `page zoom: a pinch on ${name} does not zoom the page`))),
    pageZoom(browser, old, false).then((zooms) => check(zooms['the tray'] > 1.3, `old version: a pinch on the tray zooms the page ${zooms['the tray'].toFixed(1)} times`)),
    ...['mouse', 'touch', 'pen'].map((kind) => pencilHairs(browser, kind)),
    limitAndScore(browser)
  ]);
  await browser.close();
  fs.rmSync(folder, { recursive: true });
  console.log(`${totals.passed} passed, ${totals.failed} failed`);
  process.exit(totals.failed ? 1 : 0);
})();
