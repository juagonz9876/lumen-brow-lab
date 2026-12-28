/* Wax without a length limit, scissors that face the cut, and a comb that brushes any way. */
'use strict';
const { chromium } = require('playwright');
const { check, totals, open } = require('./helpers');

const DIRECTIONS = {
  right: [1, 0], 'down right': [0.7, 0.7], down: [0, 1], 'down left': [-0.7, 0.7],
  left: [-1, 0], 'up left': [-0.7, -0.7], up: [0, -1], 'up right': [0.7, -0.7]
};
const KINDS = ['mouse', 'touch', 'pen'];
/** Back and forth over both brows, `passes` times. */
const scribble = (passes) => Array.from({ length: passes }, () => [-72, -60, -48, -36]
  .flatMap((y, i) => (i % 2 ? [[122, y], [-122, y]] : [[-122, y], [122, y]]))).flat();

async function longWax(browser, kind) {
  const g = await open(browser, kind);
  const start = await g.face();
  await g.choose('wax');
  const size = () => g.page.evaluate(() => {
    const wax = window.game.tools.tools.wax;
    const strip = wax.stroke ? wax.stroke.strip : wax.strip;
    return { length: strip.length, points: strip.lines.flat().length, hairs: strip.hairs.size };
  });
  await g.drag([[-118, -46], [-70, -60], [-15, -52], [60, -60]], { keep: true, steps: 12 });
  const one = await size();
  check(one.length > 150, `${kind}: wax keeps spreading past the old limit of 75 (${one.length.toFixed(0)})`);
  const p = (await g.spots([[60, -60]]))[0];
  await g.send('up', p.x, p.y);
  await g.undo();

  await g.drag(scribble(1), { steps: 12 });
  const once = await size();
  await g.undo();
  await g.drag(scribble(4), { steps: 12 });
  const often = await size();
  check(often.points < once.points * 1.6, `${kind}: going over wax again adds almost nothing (${once.points} points, then ${often.points})`);
  await g.wait(1200);
  const at = await g.drag([[-120, -72]], { keep: true });
  for (let i = 1; i <= 12; i++) await g.send('move', at.x + i * 9, at.y + i * 7);
  await g.send('up', at.x + 108, at.y + 84);
  await g.wait(200);
  const s = await g.state();
  check(!s.strip && s.plucked === often.hairs && s.plucked > 350 && s.flying <= 40, `${kind}: one peel takes it all off (${s.plucked} hairs, ${s.flying} flying)`);
  await g.undo();
  check(await g.face() === start && !(await g.state()).strip, `${kind}: one undo brings every hair back`);
  await g.redo();
  check((await g.state()).plucked === s.plucked, `${kind}: redo takes them off again`);
  await g.page.context().close();
}

/** The hairs a strip takes must be the ones the wax really covers. */
async function rightHairs(browser) {
  const g = await open(browser, 'mouse');
  await g.choose('wax');
  await g.drag([[-110, -50], [-40, -62], [-40, -44], [-100, -40]], { steps: 9 });
  const { taken, covered } = await g.page.evaluate(() => {
    const { strip } = window.game.tools.tools.wax;
    const reach = (h, spare) => {
      const p = { x: h.x + Math.cos(h.angle) * h.length * 0.3, y: h.y + Math.sin(h.angle) * h.length * 0.3 };
      return strip.lines.some((line) => line.some((q, i) => window.Brow.stroke.toSegment(p, line[Math.max(0, i - 1)], q).distance < strip.half + spare));
    };
    const all = window.hairs().filter((h) => h.state === 0);
    return {
      taken: all.filter((h) => strip.hairs.has(h)).length,
      covered: all.filter((h) => reach(h, 0)).length
    };
  });
  check(taken > 100 && taken === covered, `wax takes exactly the hairs under it (${taken} of ${covered})`);
  await g.page.context().close();
}

async function facing(browser, kind) {
  const g = await open(browser, kind);
  await g.choose('scissors');
  for (const [name, [x, y]] of Object.entries(DIRECTIONS)) {
    await g.drag([[-70 - x * 14, -54 - y * 14], [-70 + x * 14, -54 + y * 14]], { keep: true, steps: 12 });
    await g.wait(260);
    const found = await g.page.evaluate(([dx, dy]) => {
      const tool = window.game.tools.current;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 400;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.translate(200 - tool.tip.x, 200 - tool.tip.y);
      tool.drawCursor(ctx);
      const { data } = ctx.getImageData(0, 0, 400, 400);
      let [ahead, tip, behind] = [0, 0, 0];
      for (let j = 0; j < 400; j++) {
        for (let i = 0; i < 400; i++) {
          const alpha = data[(j * 400 + i) * 4 + 3] / 255;
          const along = (i - 200) * dx + (j - 200) * dy;
          if (along > 8) ahead = Math.max(ahead, alpha);
          if (Math.hypot(i - 200, j - 200) < 9) tip += alpha > 0.3 ? 1 : 0;
          if (along < -28) behind = Math.max(behind, alpha);
        }
      }
      const off = Math.atan2(Math.sin(tool.angle - Math.PI - Math.atan2(dy, dx)), Math.cos(tool.angle - Math.PI - Math.atan2(dy, dx)));
      return { off: Math.abs(off) * 57.3, ahead, tip: tip / 254, behind };
    }, [x, y]);
    check(found.off < 8, `${kind}: scissors face ${name} (${found.off.toFixed(0)} degrees off)`);
    check(found.ahead < 0.05 && found.tip < 0.45 && found.behind < 0.6,
      `${kind}: ${name}: nothing ahead, ${(found.tip * 100).toFixed(0)}% covered at the tips, see-through behind (${(found.behind * 100).toFixed(0)}%)`);
    const p = (await g.spots([[-70 + x * 14, -54 + y * 14]]))[0];
    await g.send('up', p.x, p.y);
    if (!(await g.page.isDisabled('#undoBtn'))) await g.undo();
  }
  // Tiny shakes must not spin the blades.
  const at = await g.drag([[-90, -54], [-60, -54]], { keep: true, steps: 12 });
  await g.wait(200);
  const angle = () => g.page.evaluate(() => window.game.tools.current.angle);
  const before = await angle();
  let most = 0;
  for (let i = 0; i < 12; i++) {
    await g.send('move', at.x + (i % 2), at.y + (i % 3 ? 1 : 0));
    await g.wait(20);
    most = Math.max(most, Math.abs(await angle() - before));
  }
  check(most < 0.3, `${kind}: tiny shakes do not spin the scissors (${(most * 57.3).toFixed(0)} degrees)`);
  await g.page.context().close();
}

async function anyWay(browser, kind) {
  const g = await open(browser, kind);
  const start = await g.face();
  await g.choose('comb');
  await g.drag([[0, 60], [1, 60]]); // off the brows, so the comb knows which pointer it has
  const radius = await g.page.evaluate(() => window.game.tools.current.radius);
  for (const [name, [x, y]] of Object.entries(DIRECTIONS)) {
    // Strokes side by side, as close as the comb is wide, until the whole brow is brushed.
    const lines = [];
    const [wide, tall] = [Math.abs(y) * 50 + Math.abs(x) * 18, Math.abs(x) * 58 + Math.abs(y) * 26];
    for (let side = -wide; side <= wide; side += radius) {
      const middle = [-70 - y * side, -52 + x * side];
      lines.push([[middle[0] - x * tall, middle[1] - y * tall], [middle[0] + x * tall, middle[1] + y * tall]]);
    }
    const roots = () => g.page.evaluate(() => JSON.stringify(window.hairs().map((h) => [h.x, h.y, h.length])));
    const before = await roots();
    for (const line of lines) await g.drag(line, { steps: 10 });
    await g.wait(700);
    const mean = await g.page.evaluate(([dx, dy]) => {
      const list = window.hairs().filter((h) => h.side < 0 && h.x > -100 && h.x < -36 && !h.stray && h.state === 0);
      const size = Math.hypot(dx, dy);
      return list.reduce((sum, h) => sum + (Math.cos(h.angle) * dx + Math.sin(h.angle) * dy) / size, 0) / list.length;
    }, [x, y]);
    check(mean > 0.8, `${kind}: comb ${name}: hairs follow (${(mean * 100).toFixed(0)}%)`);
    check(await roots() === before, `${kind}: comb ${name}: roots and lengths do not change`);
    const lowest = await g.page.evaluate(() => Math.max(...window.hairs().filter((h) => h.state === 0).map((h) => h.y + Math.sin(h.angle) * h.length)));
    if (name === 'down') check(lowest < -20, `${kind}: comb down: hairs stay above the eye (lowest at ${lowest.toFixed(0)})`);
    await g.page.evaluate(() => { // the button, pressed until nothing is left
      const button = document.getElementById('undoBtn');
      while (!button.disabled) button.click();
    });
    check(await g.face() === start, `${kind}: comb ${name}: undo restores every hair exactly`);
  }
  await g.page.context().close();
}

/** Long wax with the processor slowed 6 times. For information, not pass or fail. */
async function speed(browser) {
  const g = await open(browser, 'touch');
  await g.devtools.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await g.choose('wax');
  await g.page.evaluate(() => {
    const wax = window.game.tools.tools.wax;
    window.took = { paint: [], rip: [] };
    for (const name of ['paint', 'rip']) {
      const original = wax[name].bind(wax);
      wax[name] = (...args) => {
        const from = performance.now();
        original(...args);
        window.took[name].push(performance.now() - from);
      };
    }
  });
  await g.drag(scribble(6), { steps: 10 });
  await g.wait(1500);
  const at = await g.drag([[-120, -72]], { keep: true });
  for (let i = 1; i <= 12; i++) await g.send('move', at.x + i * 9, at.y + i * 7);
  const { paint, rip } = await g.page.evaluate(() => window.took);
  paint.sort((a, b) => a - b);
  console.log(`info speed: long scribble: spreading ${paint[paint.length >> 1].toFixed(1)} ms per move, slowest ${paint[paint.length - 1].toFixed(0)} ms; the peel itself ${rip[0].toFixed(0)} ms`);
  await g.page.context().close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  await Promise.all([...KINDS.flatMap((kind) => [longWax(browser, kind), facing(browser, kind), anyWay(browser, kind)]), rightHairs(browser)]);
  await speed(browser); // on its own, so other tests do not slow it down
  await browser.close();
  console.log(`${totals.passed} passed, ${totals.failed} failed`);
  process.exit(totals.failed ? 1 : 0);
})();
