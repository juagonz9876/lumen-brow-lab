/* Makes a save in each earlier version, then opens it in the current one. See tests/README.md. */
'use strict';
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const KEY = 'little-arch-studio';
const VERSIONS = [
  { name: 'step 1', commit: '57e8de2', saves: false },
  { name: 'step 2', commit: '6d0b120', saves: true },
  { name: 'cleanup', commit: '4b56730', saves: true },
  { name: 'step 3', commit: 'd27b458', saves: true },
  { name: 'turning', commit: '75431e4', saves: true },
  { name: 'tool feel', commit: 'ddeceda', saves: true },
  { name: 'step 4', commit: '0c5ed01', saves: true },
  { name: 'outline', commit: '6dd97a2', saves: true },
  { name: 'step 5A', commit: 'a3c496d', saves: true }
];
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
let passed = 0;
let failed = 0;

function check(ok, name) {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
}

/** Serves one client with one pencil stroke, and returns what the stars card says about coins. */
async function serveOne(page) {
  await page.waitForTimeout(1500); // the opening zoom
  await page.click('[data-id=pencil]');
  await page.mouse.move(420, 300);
  await page.mouse.down();
  await page.mouse.move(470, 300, { steps: 6 });
  await page.mouse.up();
  await page.click('#doneBtn');
  await page.waitForSelector('#reveal:not([hidden])');
  return page.innerText('#coins').then((text) => text.replace(/\s+/g, ' ').trim());
}

/** Rebuilds an earlier version from Git in a temporary folder. */
function rebuild(commit, folder) {
  const target = path.join(folder, commit);
  fs.mkdirSync(target);
  const archive = path.join(folder, `${commit}.tar`);
  execFileSync('git', ['-C', ROOT, 'archive', '-o', archive, commit]);
  execFileSync('tar', ['-xf', archive, '-C', target]);
  return target;
}

/** One address for every version, because a browser keeps saves per address. */
function serve() {
  const site = { folder: ROOT };
  site.server = http.createServer((request, response) => {
    const name = decodeURIComponent(request.url.split('?')[0]);
    const file = path.join(site.folder, name === '/' ? 'index.html' : name);
    if (!file.startsWith(site.folder) || !fs.existsSync(file)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'text/plain', 'Cache-Control': 'no-store' });
    response.end(fs.readFileSync(file));
  });
  return new Promise((resolve) => site.server.listen(0, '127.0.0.1', () => {
    site.address = `http://127.0.0.1:${site.server.address().port}/`;
    resolve(site);
  }));
}

(async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brow-saves-'));
  const site = await serve();
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });

  const visit = async (version, startingSave) => {
    const page = await (await browser.newContext()).newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const open = async (where) => {
      site.folder = where;
      await page.goto(site.address);
      await page.waitForTimeout(300);
    };
    if (version) await open(version);
    if (startingSave !== undefined) {
      await open(ROOT);
      await page.evaluate(([key, text]) => localStorage.setItem(key, text), [KEY, startingSave]);
      await open(ROOT);
    }
    return {
      page, errors, open,
      saved: () => page.evaluate((key) => localStorage.getItem(key), KEY),
      muted: async () => await page.getAttribute('#muteBtn', 'aria-label') === 'Turn sound on',
      client: async () => (await page.getAttribute('#requestBtn', 'aria-label')).match(/Outline. (\w+) wants/)[1],
      runs: async () => !errors.length && await page.isVisible('#doneBtn')
    };
  };

  for (const { name, commit, saves } of VERSIONS) {
    const old = rebuild(commit, folder);
    if (!saves) {
      const game = await visit(old);
      check(await game.saved() === null, `${name}: made no save`);
      await game.open(ROOT);
      check(await game.runs() && !(await game.muted()), `${name}: current version opens, sound on`);
      continue;
    }
    for (const muted of [true, false]) {
      const game = await visit(old);
      await game.page.click('#muteBtn');
      if (!muted) await game.page.click('#muteBtn');
      const before = await game.saved();
      await game.open(ROOT);
      const word = muted ? 'muted' : 'sound on';
      check(await game.runs() && await game.muted() === muted, `${name}: ${word} is kept`);
      check(await game.saved() === before, `${name}: opening does not change the ${word} save`);
      check(await game.client() === 'Clover', `${name}: ${word}, the first client is Clover`);
      const news = await serveOne(game.page);
      const [, added, total] = news.match(/\+(\d+).*Total (\d+)/) || [];
      const save = JSON.parse(await game.saved());
      check(added >= 12 && added === total && save.coins === Number(total) && save.turn === 1 && save.muted === muted,
        `${name}: ${word}, coins start at 0, then "${news}"`);
      const after = await game.saved();
      await game.open(old);
      check(!game.errors.length && await game.muted() === muted && await game.saved() === after, `${name}: ${word}, going back to that version keeps the coins`);
    }
  }

  // Coins earned in step 5A can be spent in the current version, and going back loses nothing.
  const before5B = path.join(folder, 'a3c496d');
  const saver = await visit(before5B);
  await serveOne(saver.page);
  const earned = await saver.saved();
  await saver.open(ROOT);
  check(await saver.saved() === earned && await saver.client() === 'Maple' && await saver.runs(), 'step 5A: coins and the next client are kept, and opening changes nothing');
  await saver.page.evaluate(() => Brow.save.set('coins', 25)); // made-up, enough for one item
  await serveOne(saver.page);
  await saver.page.click('#shopBtn');
  await saver.page.click('.ware[data-id=roses] button');
  await saver.page.waitForTimeout(400);
  await saver.page.click('.ware[data-id=roses] button');
  const spent = JSON.parse(await saver.saved());
  check(spent.coins >= 17 && spent.coins < 25 && spent.shop.roses === true, `step 5A: those coins buy an item in the shop, ${spent.coins} left`);
  await saver.open(before5B);
  await serveOne(saver.page);
  const back = JSON.parse(await saver.saved());
  check(!saver.errors.length && back.coins > spent.coins && back.shop.roses === true, 'step 5A: going back to it keeps the coins and what was bought');

  const extra = await visit(null, '{"muted":true,"madeUpItem":120}');
  await extra.page.click('#muteBtn');
  check(await extra.saved() === '{"muted":false,"madeUpItem":120}', 'unknown items in a save are kept');
  const broken = await visit(null, '{broken');
  check(await broken.runs() && !(await broken.muted()), 'a damaged save does not stop the game');

  await browser.close();
  site.server.close();
  fs.rmSync(folder, { recursive: true }); // only the folder made above
  console.log(`${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
