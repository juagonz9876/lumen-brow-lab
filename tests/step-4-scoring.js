/* Plays whole visits: the wish, the outline, the score, the reveal, the slider and the picture. */
'use strict';
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright');
const { check, totals, open } = require('./helpers');

const BROWS = ['Natural', 'Bushy', 'Sparse', 'Straight', 'Uneven'];
const SIZES = [[390, 760], [320, 568], [360, 640], [820, 1180], [844, 390], [667, 375], [568, 320], [1180, 820], [1920, 1080]];

const rate = (g) => g.page.evaluate(() => Brow.scoring.score(window.game.brows.sides, window.game.request.shape));
const settled = (g) => g.page.waitForFunction(() => !window.game.camera.flight);
const revealed = async (g) => {
  await g.page.waitForSelector('#reveal:not([hidden])');
  await g.wait(650); // the card slides in
};

/** Finishes this client and moves on to one with the wanted kind of brow. */
async function meet(g, brow, nth = 0) {
  await g.page.click('#doneBtn');
  await revealed(g);
  await g.page.evaluate(([name, rounds]) => {
    const { LIST } = Brow.clients;
    const place = LIST.findIndex(({ look }) => Brow.browShape.presets[look.brow].name === name);
    window.game.turn = rounds * LIST.length + place - 1; // so this client comes next
    document.getElementById('nextBtn').click();
  }, [brow, nth]);
  await settled(g);
}

/** Tidies both brows with the real tools: wax around the outline, then pencil inside it. */
async function shapeUp(g) {
  const plan = () => g.page.evaluate(() => {
    const { shape } = window.game.request;
    const line = (side, away) => Array.from({ length: 9 }, (_, i) => {
      const p = Brow.requests.at(shape, i / 8);
      return [p.x * side, p.y + away(p.half)];
    });
    const wax = Math.min(7.5, window.game.tools.tools.wax.radius); // half a strip
    return [-1, 1].map((side) => ({
      wax: [1, 2.6, 4.2].flatMap((row) => [(half) => half + 1 + wax * row, (half) => -half - 1 - wax * row]).map((away) => line(side, away))
        .concat([Array.from({ length: 9 }, (_, i) => [side * (shape.start - wax - 2), shape.y - 22 + i * 4.5])]), // the inner end
      pencil: [0.75, 0.25, -0.25, -0.6].map((part) => line(side, (half) => half * part + 2))
    }));
  });
  await g.choose('wax');
  for (const { wax } of await plan()) {
    for (const line of wax) {
      await g.drag(line, { steps: 2 });
      await g.page.waitForFunction(() => window.game.tools.tools.wax.strip.set >= 1);
      const p = await g.drag([line[4]], { keep: true });
      for (let i = 1; i <= 7; i++) await g.send('move', p.x + i * 14, p.y + i * 14);
      await g.send('up', p.x + 98, p.y + 98);
    }
  }
  await g.choose('pencil');
  for (const { pencil } of await plan()) for (const line of pencil) await g.drag(line, { steps: 2 });
  await g.wait(400);
}

/** Every wish, with made-up results from untouched to finished. */
async function scores(browser, brow, first) {
  const g = await open(browser, 'mouse');
  await meet(g, brow, first);
  const wish = await g.page.evaluate(() => window.game.request.text);
  const untouched = await rate(g);

  await g.choose('comb');
  for (const y of [-68, -58, -48]) await g.drag([[-118, y], [-20, y + 6], [-118, y + 4]]);
  await g.drag([[20, -50], [118, -50]]);
  await g.wait(700);
  const combed = await rate(g);
  check(JSON.stringify(combed) === JSON.stringify(untouched), `${brow}: combing never changes the score`);
  for (let i = 0; i < 4; i++) await g.undo();

  await shapeUp(g);
  const finished = await rate(g);
  if (finished.stars < 5) console.log('info', brow, JSON.stringify(finished));
  check(finished.stars === 5, `${brow}: "${wish}" reaches 5 stars with the real tools (${finished.points.toFixed(2)})`);
  check(untouched.stars >= 1 && untouched.stars <= 3, `${brow}: doing nothing gives ${untouched.stars}, not 5`);
  await g.undo();
  await g.undo();
  await g.redo();
  await g.redo();
  await g.wait(300);
  check(JSON.stringify(await rate(g)) === JSON.stringify(finished), `${brow}: undo, redo and waiting do not change the score`);

  const pluckedTo = (keep) => g.page.evaluate((part) => {
    const { brows, request } = window.game;
    const left = (side) => brows.sides[side].filter((hair, i) => i % 100 < part * 100);
    return Brow.scoring.score({ [-1]: left(-1), 1: left(1) }, request.shape);
  }, keep);
  const over = await pluckedTo(0.15);
  const bare = await pluckedTo(0);
  check(over.stars < untouched.stars + 1 && over.stars <= 2, `${brow}: over-plucked gives ${over.stars}`);
  check(bare.stars === 1 && /soft start/.test(bare.words), `${brow}: no hair left still gives 1 star and a kind word`);
  const show = (r) => `${r.stars} (${Math.round(r.points * 100)})`;
  console.log(`info scores: ${wish}: untouched ${show(untouched)}, combed only ${show(combed)}, finished ${show(finished)}, over-plucked ${show(over)}, bare ${show(bare)}`);

  if (!process.env.SHOTS) return;
  await g.page.click('#doneBtn');
  await revealed(g);
  await g.wait(1900);
  await g.page.screenshot({ path: path.join(process.env.SHOTS, `finished-${brow}.png`) });
}

/** After the greeting, the first-time hint fades by itself. A press gives way to the tweezers tip. */
async function outlineHint(browser) {
  const quiet = await open(browser, 'touch');
  await quiet.page.waitForFunction(() => window.hints.length > 2, null, { timeout: 20000 });
  const [, shown, gone] = await quiet.page.evaluate(() => window.hints);
  const seconds = (gone.at - shown.at) / 1000;
  check(/dashed outline/.test(shown.text) && gone.text === '' && seconds > 5.5, `hint: it fades by itself after ${seconds.toFixed(1)} seconds`);
  await quiet.page.click('#requestBtn');
  await quiet.page.click('#requestBtn');
  check((await quiet.page.evaluate(() => window.hints.length)) === 3, 'hint: it shows only once');

  const busy = await open(browser, 'touch');
  const [hair] = await busy.page.evaluate(() => window.hairs().filter((h) => h.state === 0).slice(0, 1).map((h) => window.onScreen(h.x, h.y)));
  await busy.send('down', hair.x, hair.y);
  const { hint } = await busy.state();
  check(hint !== '' && !/dashed outline/.test(hint), 'hint: a first press shows the tweezers tip instead');
  await busy.send('up', hair.x, hair.y);
}

/** Done, slider, Keep working and Next client, with each kind of input. */
async function visit(browser, kind) {
  const g = await open(browser, kind);
  const { page } = g;
  const outlined = () => page.evaluate(() => window.game.outlined);
  check(await outlined(), `${kind}: the outline starts visible`);
  const card = async () => (await page.innerText('#requestBtn')).split('\n').map((line) => line.trim()).filter(Boolean).join(' / ');
  const wish = await page.evaluate(() => window.game.request.text);
  check(await card() === `${wish} / Outline: on`, `${kind}: the card says "${await card()}"`);
  check((await page.evaluate(() => window.hints[0] || { text: '' })).text === `Clover: ${wish}, please.`, `${kind}: the client asks for it first`);
  await page.click('#requestBtn');
  check(await card() === `${wish} / Outline: off` && (await g.state()).hint === '', `${kind}: after a tap it says "${await card()}", and the hint goes away`);
  check(!(await outlined()) && await page.getAttribute('#requestBtn', 'aria-pressed') === 'false', `${kind}: a tap on the card hides it`);
  await page.click('#requestBtn');
  check(await outlined() && await card() === `${wish} / Outline: on`, `${kind}: another tap shows it`);

  await g.choose('pencil');
  await g.drag([[-70, -60], [-50, -60]]);
  await g.drag([[50, -60], [70, -60]]);
  await g.wait(400);
  await g.undo();
  const devicePoint = (await g.spots([[-60, -50]]))[0];
  await page.evaluate(({ x, y }) => window.game.camera.zoomAt(x, y, 1.4), devicePoint);
  const look = () => page.evaluate(() => [window.game.camera.x, window.game.camera.y, window.game.camera.scale].map((v) => v.toFixed(3)).join());
  const [face, view, before] = [await g.face(), await look(), await g.state()];
  await page.click('#doneBtn');
  await page.keyboard.press('Control+z'); // must do nothing behind the mirror
  await revealed(g);
  check((await g.state()).mood === 'happy', `${kind}: the client smiles`);
  const said = await page.evaluate(() => ({
    full: document.querySelectorAll('#stars .is-full').length,
    label: document.getElementById('stars').getAttribute('aria-label'),
    words: document.getElementById('words').textContent
  }));
  check(said.full >= 1 && said.label === `${said.full} of 5 stars` && said.words, `${kind}: ${said.full} stars: "${said.words}"`);

  const box = await page.locator('#mirror').boundingBox();
  const part = () => page.getAttribute('#mirror', 'aria-valuenow').then(Number);
  const y = box.y + box.height * 0.4 - (kind === 'touch' ? 54 : 0); // send() adds the finger's distance
  await g.send('down', box.x + box.width * 0.5, y);
  for (const at of [0.4, 0.3, 0.2, 0.1]) await g.send('move', box.x + box.width * at, y);
  /** Waits for the last move to arrive: a busy computer can take longer. */
  const reaches = (low, high) => page.waitForFunction(([from, to]) => {
    const now = Number(document.getElementById('mirror').getAttribute('aria-valuenow'));
    return now >= from && now <= to;
  }, [low, high], { timeout: 3000 }).catch(() => {});
  await reaches(9, 11);
  const low = await part();
  await g.send('move', box.x + box.width + 10, y);
  await reaches(100, 100);
  const high = await part();
  await g.send('up', box.x + box.width + 10, y);
  check(Math.abs(low - 10) <= 1 && high === 100, `${kind}: the slider follows to ${low} and stops at ${high}`);
  await page.focus('#mirror');
  await page.keyboard.press('ArrowLeft');
  check(await part() === 95, `${kind}: arrow keys move it too`);
  const differs = await page.evaluate(() => {
    const [a, b] = ['before', 'after'].map((name) => {
      const canvas = document.getElementById(`${name}Picture`);
      return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    });
    let count = 0;
    for (let i = 0; i < a.length; i += 4) count += Math.abs(a[i] - b[i]) > 12;
    return { count, share: count / (a.length / 4) };
  });
  check(differs.count > 20 && differs.share < 0.05, `${kind}: only the new hairs differ between the pictures (${(differs.share * 100).toFixed(2)}%)`);

  await page.click('#keepBtn');
  await settled(g);
  const after = await g.state();
  check(await g.face() === face && after.done === before.done && after.undone === before.undone && await outlined(),
    `${kind}: Keep working brings back the hairs, the undo steps and the outline`);
  check(await look() === view, `${kind}: and the same view`);
  await page.click('#doneBtn');
  await revealed(g);
  await page.click('#keepBtn');
  await g.wait(150);
  await page.evaluate(() => window.dispatchEvent(new Event('resize'))); // such as a slow device lowering its sharpness
  await settled(g);
  check(await look() === view, `${kind}: even if the page is laid out again on the way back`);
  await g.redo();
  check((await g.state()).done === before.done + 1, `${kind}: redo still works after the reveal`);
  await page.click('#doneBtn');
  await revealed(g);
  await page.click('#nextBtn');
  await settled(g);
  const next = await g.state();
  check(!/dashed outline/.test(next.hint), `${kind}: the first-time hint does not come back`);
  check(next.done === 0 && next.drawn === 0 && await page.isHidden('#reveal') && next.mood === 'relaxed', `${kind}: Next client starts fresh`);
  await page.click('#requestBtn');
  await page.click('#doneBtn');
  await revealed(g);
  await page.keyboard.press('Escape');
  check(!(await outlined()) && await page.isHidden('#reveal'), `${kind}: a hidden outline stays hidden, and Escape means Keep working`);
  const heard = await page.evaluate(() => window.sounds);
  check(heard.includes('sparkle') && heard.includes('tap'), `${kind}: the reveal has sound`);
  check(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('little-arch-studio'))).sort().join()) === 'coins,turn', `${kind}: only the coins and the turn are saved`);
}

/** Size of a JPEG, read from the file itself. */
function jpegSize(data) {
  for (let i = 2; i < data.length;) {
    const [mark, length] = [data[i + 1], data.readUInt16BE(i + 2)];
    if (mark >= 0xc0 && mark <= 0xc2) return `${data.readUInt16BE(i + 7)} x ${data.readUInt16BE(i + 5)}`;
    i += 2 + length;
  }
  return 'unknown';
}

async function picture(browser) {
  const desk = await open(browser, 'mouse');
  const asked = [];
  desk.page.on('request', (request) => asked.push(request.url()));
  await desk.page.click('#doneBtn');
  await revealed(desk);
  const [download] = await Promise.all([desk.page.waitForEvent('download'), desk.page.click('#photoBtn')]);
  const data = fs.readFileSync(await download.path());
  if (process.env.SHOTS) fs.copyFileSync(await download.path(), path.join(process.env.SHOTS, 'saved-picture.jpg'));
  check(download.suggestedFilename() === 'before-and-after.jpg' && jpegSize(data) === '1080 x 1350', `picture: a computer downloads it, ${jpegSize(data)}, ${Math.round(data.length / 1024)} KB`);
  check(asked.every((url) => /^(blob|data):/.test(url)), 'picture: nothing is sent anywhere');
  check(!data.includes('Exif') && !data.includes('GPS'), 'picture: the file carries no hidden details');

  const phone = await open(browser, 'touch');
  await phone.page.evaluate(() => {
    window.shared = [];
    navigator.canShare = () => true;
    navigator.share = ({ files }) => {
      window.shared.push(`${files[0].name} ${files[0].type}`);
      return window.refuse ? Promise.reject(new DOMException('', window.refuse)) : Promise.resolve();
    };
  });
  await phone.page.click('#doneBtn');
  await revealed(phone);
  await phone.page.click('#photoBtn');
  await phone.page.waitForFunction(() => window.shared.length === 1);
  check(await phone.page.evaluate(() => window.shared[0]) === 'before-and-after.jpg image/jpeg' && await phone.page.isHidden('#sheet'), 'picture: a phone opens its own save and share sheet');
  await phone.page.evaluate(() => { window.refuse = 'AbortError'; });
  await phone.page.click('#photoBtn');
  await phone.wait(300);
  check(await phone.page.isHidden('#sheet'), 'picture: closing that sheet is fine');
  await phone.page.evaluate(() => { window.refuse = 'NotAllowedError'; });
  await phone.page.click('#photoBtn');
  await phone.page.waitForSelector('#sheet:not([hidden])');
  check(await phone.page.evaluate(() => document.getElementById('sheetPicture').decode().then(() => true)), 'picture: if saving is refused, it is shown to press and hold');
  await phone.page.click('#closeSheetBtn');
  check(await phone.page.isHidden('#sheet') && await phone.page.isVisible('#reveal'), 'picture: Close goes back to the reveal');

  // A private test page keeps the game in a locked frame, where saving a file is refused.
  const page = await (await browser.newContext({ viewport: { width: 900, height: 700 } })).newPage();
  page.on('pageerror', (error) => check(false, `framed: page error: ${error.message}`));
  const root = path.join(__dirname, '..');
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
  const server = http.createServer((request, response) => {
    const name = request.url.split('?')[0].slice(1);
    response.setHeader('Content-Type', types[path.extname(name)] || 'text/html');
    if (types[path.extname(name)]) response.end(fs.readFileSync(path.join(root, name)));
    else response.end('<iframe sandbox="allow-scripts" style="width:880px;height:680px" src="index.html"></iframe>');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const frame = page.frameLocator('iframe');
  await frame.locator('[data-id=tweezers][aria-pressed=true]').waitFor(); // the game has started
  await frame.locator('#doneBtn').click();
  await frame.locator('#photoBtn').click();
  await frame.locator('#sheet').waitFor({ timeout: 8000 });
  check(await frame.locator('#sheetPicture').isVisible(), 'picture: inside a locked frame the picture is shown instead');
  server.close();
}

/** The card, the mirror and its buttons must fit, and the card must not cover the brows. */
async function layout(browser, sizes) {
  const g = await open(browser, 'mouse');
  const boxes = (selector) => g.page.evaluate((list) => [...document.querySelectorAll(list)].map((el) => {
    const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
    return { id: el.id || el.className, left, top, right, bottom, width, height, spills: el.scrollWidth > el.clientWidth + 1 };
  }), selector);
  const over = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  const crossing = (list) => list.flatMap((a, i) => list.slice(i + 1).filter((b) => over(a, b)).map((b) => `${a.id} over ${b.id}`));
  for (const [width, height] of sizes) {
    await g.page.setViewportSize({ width, height });
    await g.wait(120);
    const outside = (b) => b.left < 0 || b.top < 0 || b.right > width + 0.5 || b.bottom > height + 0.5;
    // The longest wish, so every wish fits.
    await g.page.evaluate(() => Brow.ui.setRequest(Object.values(Brow.requests.WISHES).map((wish) => wish.text).sort((a, b) => b.length - a.length)[0], false));
    const top = await boxes('.brand, #muteBtn, #requestBtn, #tray');
    const [brow] = await g.spots([[-125, -72]]);
    const [end] = await g.spots([[125, -33]]);
    const brows = { id: 'brows', left: brow.x, top: brow.y, right: end.x, bottom: end.y };
    const badTop = crossing(top.concat(brows)).concat(top.filter((b) => outside(b) || b.spills || (b.id === 'requestBtn' && b.height < 44)).map((b) => b.id));
    await g.page.click('#doneBtn');
    await revealed(g);
    // The longest words, so every message fits.
    await g.page.evaluate(() => {
      document.getElementById('words').textContent = 'Looking good! I like where this is going.';
      document.getElementById('hintLine').textContent = 'The outline still has room for a few more hairs.';
      document.getElementById('coins').querySelector('small').outerHTML = '<b>+20</b><small>10 pay + 10 tip</small>';
      document.querySelector('#coins .total').textContent = 'Total 999999';
    });
    await g.wait(80);
    const list = await boxes('#mirror, #stars, #words, #hintLine, #coins, #photoBtn, #keepBtn, #shopBtn, #nextBtn');
    const small = list.filter((b) => /Btn/.test(b.id) && (b.width < 44 || b.height < 44)).map((b) => `${b.id} small`);
    const spill = list.filter((b) => /Btn|words|hint|coins/.test(b.id) && b.spills).map((b) => `${b.id} spills`);
    const mirror = list.find((b) => b.id === 'mirror');
    const bad = badTop.concat(crossing(list), list.filter(outside).map((b) => b.id), small, spill, mirror.height < 150 ? ['mirror small'] : []);
    check(!bad.length, `layout: card and reveal fit at ${width} x ${height}, mirror ${mirror.width.toFixed(0)} x ${mirror.height.toFixed(0)} ${bad.join()}`);
    await g.page.click('#keepBtn');
    await settled(g);
  }
}

/** Turning the phone while the mirror is open, and a device that asks for less motion. */
async function turning(browser) {
  const g = await open(browser, 'touch');
  await g.page.click('#doneBtn');
  await revealed(g);
  await g.page.setViewportSize({ width: 760, height: 390 });
  await g.wait(200);
  const fits = await g.page.evaluate(() => {
    const box = document.getElementById('mirror').getBoundingClientRect();
    const canvas = document.getElementById('afterPicture');
    return Math.abs(canvas.width / canvas.height - box.width / box.height) < 0.02 && document.getElementById('nextBtn').getBoundingClientRect().bottom <= innerHeight;
  });
  check(fits, 'turning: the mirror is painted again at its new shape');
  await g.page.click('#keepBtn');
  await settled(g);
  const inView = await g.spots([[-115, -50], [115, -50]]);
  check(inView[0].x > 0 && inView[1].x < 760 - 200, 'turning: Keep working then shows both brows');

  const calm = await open(browser, 'touch', { viewport: { width: 390, height: 760 }, hasTouch: true, reducedMotion: 'reduce' });
  await calm.page.click('#doneBtn');
  await revealed(calm);
  const still = await calm.page.evaluate(() => [...document.querySelectorAll('.card, #stars svg')].every((el) => getComputedStyle(el).opacity === '1')
    && document.getAnimations().length === 0);
  check(still, 'less motion: stars and mirror appear at once, without moving');
}

/** With the processor slowed 6 times. For information, not pass or fail. */
async function speed(browser) {
  const g = await open(browser, 'touch');
  await g.devtools.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const time = await g.page.evaluate(() => {
    const start = performance.now();
    Brow.scoring.score(window.game.brows.sides, window.game.request.shape);
    return performance.now() - start;
  });
  await g.page.evaluate(() => {
    const { resize } = Brow.reveal.Reveal.prototype;
    Brow.reveal.Reveal.prototype.resize = function timed() {
      const start = performance.now();
      resize.call(this);
      if (this.isOpen && this.before) window.painting = performance.now() - start;
    };
  });
  await g.page.click('#doneBtn');
  await revealed(g);
  await g.wait(3500);
  const box = await g.page.locator('#mirror').boundingBox();
  await g.page.evaluate(() => {
    window.gaps = [];
    let last = performance.now();
    const tick = (now) => {
      window.gaps.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await g.send('down', box.x + 20, box.y + 40);
  for (let i = 0; i < 60; i++) await g.send('move', box.x + 20 + i * 5, box.y + 40);
  await g.send('up', box.x + 320, box.y + 40);
  const { gaps, painting } = await g.page.evaluate(() => ({ gaps: window.gaps.slice(1).sort((a, b) => a - b), painting: window.painting }));
  console.log(`info speed: score ${time.toFixed(0)} ms once, both pictures ${painting.toFixed(0)} ms once, slider typical frame ${gaps[gaps.length >> 1].toFixed(0)} ms, slowest ${gaps[gaps.length - 1].toFixed(0)} ms`);
}

// Name a part to run it alone: `node tests/step-4-scoring.js visits` or `scores`.
const only = process.argv[2];

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  if (only !== 'scores') await Promise.all([
    ...['mouse', 'touch', 'pen'].map((kind) => visit(browser, kind)),
    outlineHint(browser), picture(browser), turning(browser), layout(browser, SIZES.slice(0, 5)), layout(browser, SIZES.slice(5))
  ]);
  if (only !== 'visits') await Promise.all(BROWS.map((brow, i) => scores(browser, brow, i)));
  if (!only) await speed(browser); // on its own, so other tests do not slow it down
  await browser.close();
  console.log(`${totals.passed} passed, ${totals.failed} failed`);
  process.exit(totals.failed ? 1 : 0);
})();
