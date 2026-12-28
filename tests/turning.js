/* Turns the screen both ways. The brows must keep their size, stay in view, and lose no work. */
'use strict';
const { chromium } = require('playwright');
const { check, totals, open } = require('./helpers');

const SHOTS = process.env.SHOTS || ''; // a folder for pictures, if you want to look at them
const SCREENS = [
  { name: '568 x 320 phone', tall: [320, 568], wide: [568, 320] },
  { name: '393 x 852 phone', tall: [393, 852], wide: [852, 393] },
  { name: '393 x 852 phone with browser bars', tall: [393, 659], wide: [852, 340] }
];
// Sizes of the untouched views in step 3, in screen pixels per face unit. They must not change.
const STEP_3 = {
  '320x568': { near: 1.1348, home: 0.5235 },
  '568x320': { near: 1.2482, home: 0.5133 },
  '393x852': { near: 1.3936, home: 1.0565 },
  '852x393': { near: 2.2553, home: 0.635 },
  '393x659': { near: 1.3936, home: 0.7617 },
  '852x340': { near: 2.1867, home: 0.5467 }
};
const text = ([width, height]) => `${width}x${height}`;

/** Two fingers. `from` and `to` list both fingers as fractions of the free area. */
async function twoFingers(g, from, to) {
  const area = await g.page.evaluate(() => {
    const { focusX, focusY, free } = window.game.camera;
    return { x: focusX - free.width / 2, y: focusY - free.height / 2, w: free.width, h: free.height };
  });
  const at = (list) => list.map(([x, y], id) => ({ x: area.x + x * area.w, y: area.y + y * area.h, id }));
  const [a, b] = [at(from), at(to)];
  const send = (type, touchPoints) => g.devtools.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', a);
  for (let i = 1; i <= 8; i++) {
    await send('touchMove', a.map((p, id) => ({ x: p.x + ((b[id].x - p.x) * i) / 8, y: p.y + ((b[id].y - p.y) * i) / 8, id })));
  }
  await send('touchEnd', []);
  await g.wait(60);
}

const VIEWS = {
  'untouched close-up': async () => {},
  'pinched in a little': (g) => twoFingers(g, [[0.4, 0.5], [0.6, 0.5]], [[0.385, 0.5], [0.615, 0.5]]),
  'pinched in on one brow': (g) => twoFingers(g, [[0.2, 0.35], [0.3, 0.35]], [[0.17, 0.4], [0.37, 0.4]]),
  'pinched in very close': (g) => twoFingers(g, [[0.25, 0.4], [0.3, 0.4]], [[0.05, 0.4], [0.5, 0.4]]),
  'pinched out': (g) => twoFingers(g, [[0.2, 0.5], [0.8, 0.5]], [[0.32, 0.5], [0.68, 0.5]]),
  'moved with two fingers': (g) => twoFingers(g, [[0.4, 0.5], [0.6, 0.5]], [[0.42, 0.75], [0.62, 0.75]]),
  'moved with the Move tool': async (g) => {
    await g.choose('move');
    await g.drag([[0, -30], [6, -62]]);
    await g.choose('tweezers');
  },
  'Full view': async (g) => {
    await g.page.click('#zoomBtn');
    await g.wait(1000);
    await g.page.waitForFunction(() => !window.game.camera.flight); // a busy computer can take longer
  }
};

/** Reads the view, and where both brows really are on the screen. */
const look = (g) => g.page.evaluate(() => {
  const { camera, brows } = window.game;
  const tray = document.querySelector('.tray').getBoundingClientRect();
  const side = tray.height > tray.width;
  const area = { right: side ? tray.left : innerWidth, bottom: side ? innerHeight : tray.top };
  const list = [-1, 1].map((s) => {
    const points = brows.sides[s].filter((h) => h.state === 0).flatMap((h) => [
      camera.toScreen(h.x, h.y),
      camera.toScreen(h.x + Math.cos(h.angle) * h.length, h.y + Math.sin(h.angle) * h.length)
    ]);
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const box = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
    return { ...box, seen: box.left >= 0 && box.top >= 0 && box.right <= area.right && box.bottom <= area.bottom };
  });
  const middle = camera.toFace(camera.focusX, camera.focusY);
  return {
    view: camera.view, scale: camera.scale, home: camera.home.scale, x: middle.x, y: middle.y,
    brows: list, area, word: document.getElementById('zoomBtn').textContent, free: camera.free, focus: { x: camera.focusX, y: camera.focusY }
  };
});

const same = (a, b, part = 0.0001) => Math.abs(a / b - 1) <= part;
const word = (v) => (v.scale > v.home * 1.15 ? 'Full view' : 'Close-up');

/** Which brows must be in view after a turn, worked out from the screen before it. */
function inView(before, after) {
  const size = (list) => ({
    w: Math.max(...list.map((b) => b.right)) - Math.min(...list.map((b) => b.left)),
    h: Math.max(...list.map((b) => b.bottom)) - Math.min(...list.map((b) => b.top))
  });
  const fits = (list) => size(list).w <= after.free.width && size(list).h <= after.free.height;
  const seen = before.brows.filter((b) => b.seen);
  if (seen.length === 2 && fits(seen)) return { ok: after.brows.every((b) => b.seen), rule: 'both brows in view' };
  const away = (b) => Math.hypot((b.left + b.right) / 2 - before.focus.x, (b.top + b.bottom) / 2 - before.focus.y);
  const least = Math.min(...before.brows.map(away));
  const closest = before.brows.filter((b) => away(b) < least + 6); // both, if the middle is between them
  if (closest.some((b) => fits([b]))) {
    return { ok: closest.some((b) => after.brows[before.brows.indexOf(b)].seen), rule: 'the nearest brow in view' };
  }
  return { ok: Math.hypot(after.x - before.x, after.y - before.y) < 0.01, rule: 'too close for one brow, the middle stays' };
}

async function turn(g, [width, height]) {
  await g.page.setViewportSize({ width, height });
  await g.wait(150);
}

const phone = ([width, height]) => ({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });

async function views(browser, screen, from, to) {
  for (const [name, prepare] of Object.entries(VIEWS)) {
    const g = await open(browser, 'touch', phone(from));
    const label = `${screen.name}, ${from === screen.tall ? 'to sideways' : 'to portrait'}, ${name}`;
    await prepare(g);
    const before = await look(g);
    await turn(g, to);
    const after = await look(g);
    if (SHOTS) await g.page.screenshot({ path: `${SHOTS}/${text(from)}-${text(to)}-${name.replace(/ /g, '-')}.png` });
    const percent = `${((after.scale / before.scale) * 100).toFixed(0)}%`;
    if (name === 'untouched close-up' || name === 'Full view') {
      const kind = name === 'Full view' ? 'home' : 'near';
      check(before.view === kind && same(before.scale, STEP_3[text(from)][kind], 0.001) && same(after.scale, STEP_3[text(to)][kind], 0.001),
        `${label}: same sizes as step 3 (${percent})`);
      check(after.brows.every((b) => b.seen), `${label}: both brows in view`);
    } else {
      check(before.view === 'free' && same(after.scale, before.scale, 0.01), `${label}: size kept (${percent})`);
      const { ok, rule } = inView(before, after);
      check(ok, `${label}: ${rule}`);
    }
    check(after.word === word(after), `${label}: the button says "${after.word}"`);
    for (const size of [from, to, from, to, from]) await turn(g, size);
    const back = await look(g);
    check(same(back.scale, before.scale) && Math.hypot(back.x - before.x, back.y - before.y) < 0.001 && back.word === before.word,
      `${label}: turning back, three times, gives the same view`);
    await g.page.context().close();
  }
}

/** Turning in the middle of a stroke, with every tool. */
async function strokes(browser, from, to) {
  const lines = {
    wax: [[-105, -44], [-70, -41]], scissors: [[-100, -66], [-60, -64]],
    pencil: [[-70, -75], [-55, -75]], comb: [[-108, -52], [-50, -52]]
  };
  const way = `${text(from)} to ${text(to)}`;
  for (const [id, line] of Object.entries(lines)) {
    const g = await open(browser, 'touch', phone(from));
    const start = await g.face();
    await g.choose(id);
    const at = await g.drag(line, { keep: true });
    await turn(g, to);
    const kept = await g.state();
    await g.send('move', at.x + 40, at.y + 30);
    await g.send('up', at.x + 40, at.y + 30);
    await g.wait(1200);
    const s = await g.state();
    const face = await g.face();
    check(kept.done === 1 && s.done === 1 && !s.loose && (id === 'wax' ? s.strip : face !== start), `${way}: ${id}: the stroke is kept, as one undo step`);
    await g.undo();
    check((await g.face()) === start && !(await g.state()).strip, `${way}: ${id}: undo takes it back exactly`);
    await g.redo();
    check((await g.face()) === face && (await g.state()).strip === s.strip, `${way}: ${id}: redo brings it back exactly`);
    await g.page.context().close();
  }

  const g = await open(browser, 'touch', phone(from));
  const start = await g.face();
  const hair = await g.page.evaluate(() => {
    const h = window.game.brows.sides[-1].find((one) => one.state === 0 && one.stray);
    return [h.x + Math.cos(h.angle) * h.length * 0.5, h.y + Math.sin(h.angle) * h.length * 0.5];
  });
  let at = await g.drag([hair], { keep: true });
  await g.send('move', at.x + 6, at.y - 6);
  const held = (await g.state()).loose;
  await turn(g, to);
  await g.send('up', at.x, at.y);
  await g.wait(900);
  let s = await g.state();
  check(held === 1 && (await g.face()) === start && s.done === 0, `${way}: tweezers: a hair being stretched springs back`);

  await g.choose('wax');
  await g.drag(lines.wax);
  await g.wait(1200);
  await turn(g, from);
  s = await g.state();
  check(s.strip && s.done === 1, `${way}: wax on the skin is still there after a turn`);
  at = await g.drag([[-88, -43]], { keep: true });
  await g.send('move', at.x + 12, at.y + 10);
  await turn(g, to);
  await g.send('up', at.x, at.y);
  s = await g.state();
  check(s.strip && s.plucked === 0 && s.done === 1, `${way}: a half-pulled strip lies back down`);
  at = await g.drag([[-88, -43]], { keep: true });
  for (let i = 1; i <= 12; i++) await g.send('move', at.x + i * 10, at.y + i * 10);
  await g.send('up', at.x + 120, at.y + 120);
  await g.wait(300);
  s = await g.state();
  check(!s.strip && s.plucked > 0 && s.done === 1, `${way}: and it can still be peeled (${s.plucked} hairs)`);
  await turn(g, from);
  await g.undo();
  check((await g.face()) === start, `${way}: one undo brings every hair back`);
  await g.page.context().close();
}

/** Zooming on after a turn must be smooth, and a new pinch must become the view that is kept. */
async function carryOn(browser, from, to) {
  const g = await open(browser, 'touch', phone(from));
  await VIEWS['pinched out'](g);
  await turn(g, to);
  const before = await look(g);
  await twoFingers(g, [[0.4, 0.5], [0.6, 0.5]], [[0.398, 0.5], [0.602, 0.5]]);
  const after = await look(g);
  check(after.scale / before.scale > 1 && after.scale / before.scale < 1.05, `${text(from)} to ${text(to)}: a tiny pinch after a turn does not jump`);
  await turn(g, from);
  check(same((await look(g)).scale, after.scale), `${text(from)} to ${text(to)}: the new size is kept on the next turn`);
  await g.page.click('#zoomBtn');
  await g.wait(1000);
  const label = await look(g);
  check(label.view !== 'free' && label.word === word(label), `${text(from)} to ${text(to)}: the button works after a turn`);
  await g.page.context().close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const jobs = SCREENS.flatMap((screen) => [[screen.tall, screen.wide], [screen.wide, screen.tall]].map(([from, to]) => async () => {
    await views(browser, screen, from, to);
    if (screen.name.includes('bars')) return;
    await strokes(browser, from, to);
    await carryOn(browser, from, to);
  }));
  await Promise.all(jobs.map((job) => job()));
  await browser.close();
  console.log(`${totals.passed} passed, ${totals.failed} failed`);
  process.exit(totals.failed ? 1 : 0);
})();
