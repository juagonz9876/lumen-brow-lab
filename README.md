# Little Arch Studio

**Play:** https://juagonz9876.github.io/lumen-brow-lab/

A cozy brow studio game drawn entirely in code. No frameworks, no build step, no downloads.

## Run it

Open `index.html` in any modern browser. That is all.

To try it on a phone or tablet on the same Wi-Fi, run `python3 -m http.server` in this folder
and open `http://<your computer's address>:8000` on the device.

## Deploy to GitHub Pages

1. Push to `main`, keeping `index.html` in the repository root.
2. In the repository, open **Settings > Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`.
4. Save. The game appears at the **Play** address above after a minute or so.

## Play

- **Tweezers:** press on a hair and pull it away. Let go early and it springs back.
- **Wax:** drag to spread a strip, as long as you like. Lift, let it set for a second, then press it and pull.
- **Scissors:** drag across the tips to trim them.
- **Pencil:** draw short strokes to fill gaps, up to 200 hairs in each brow. The other tools work on these hairs too.
- **Comb:** drag through a brow. The hairs follow the way you brush, in any direction.
- **Look closer:** pinch, or use the scroll wheel. Move with two fingers, a right-click drag, or the Move tool.
- **Undo and redo:** use the arrow buttons, or Ctrl/Cmd+Z and Shift+Ctrl/Cmd+Z. All tools share one history, newest first.

- **The clients:** five made-up clients take turns. Some are more sensitive to tweezers and wax than others. It never changes the stars.
- **The wish:** each client asks for something, such as a soft natural arch. The dashed outline shows it. Tap the card to turn the outline on or off.
- **Done:** see your stars and drag the slider to compare before and after. Then save the picture, keep working, or meet the next client.

- **Coins:** each client you work on pays 10 coins, plus a tip of 2 for each star. Coins are added when you tap Done, and only the shop spends them. There is no real money in the game.
- **Shop:** tap Shop on the stars card. Tap an item, then tap again to buy it. After that, one tap turns it on or off. Tool upgrades make work easier, and decor shows in Full view. Nothing in the shop is needed for 5 stars.

### Where your coins are kept

Coins stay in this browser, on this device. Clearing the browser's data for this site clears them too.

### How the stars work

- Half is the shape: how well hairs fill the outline.
- A quarter is symmetry: how well the two brows match.
- A quarter is cleanliness: how few hairs sit outside the outline.

Combing, time and undo never change the stars. Every client gives at least one star.

## Files

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | Page structure, buttons and tray |
| `js/main.js` | Starts everything and runs the frame loop |
| `js/scene.js` | Draws each frame, reusing pictures of the parts that stay still |
| `js/input.js` | Mouse, touch and pencil through Pointer Events |
| `js/camera.js` | Zoom and pan |
| `js/ui.js`, `js/icons.js` | Tray, buttons and hint |
| `js/tools.js` | The tool in hand, with undo and redo |
| `js/tweezers.js`, `js/strand.js`, `js/toolart.js` | Tweezers behavior, the held hair, and how the tools look |
| `js/stroke.js` | What the drag tools share: position, one stroke, and the working area |
| `js/wax.js`, `js/waxart.js` | Wax: spreading, setting and peeling, and how it looks |
| `js/scissors.js`, `js/browpencil.js`, `js/comb.js` | The other three tools |
| `js/history.js` | One undo and redo history for all tools |
| `js/effects.js` | Sparkles, flying hairs and wax, a gentle shake, and springy skin |
| `js/audio.js`, `js/toolsounds.js` | Sounds made with the Web Audio API |
| `js/save.js` | Remembers choices, coins and turns in localStorage |
| `js/hairs.js`, `js/browshape.js` | Growing and drawing 600 hairs per brow |
| `js/face.js`, `js/eyes.js`, `js/mouth.js`, `js/hairstyle.js` | The client |
| `js/mood.js` | Relaxed, wincing and happy, plus blinking and gaze |
| `js/requests.js` | The wish of each client and its outline |
| `js/scoring.js` | Turns the finished brows into stars |
| `js/clients.js`, `js/coins.js` | The five clients and their turns, and pay and tips |
| `js/shop.js`, `js/shopview.js`, `js/decor.js` | What the shop sells, its panel, and the studio decor |
| `js/reveal.js`, `js/photo.js` | Stars, before and after slider, and the picture to save |
| `js/looks.js`, `js/palette.js` | Face and eye shapes, and all colors |
| `js/studio.js` | The studio background |
| `js/util.js` | Shared maths and drawing helpers |

The scripts are plain files that share one `Brow` object. They are not ES modules, because
browsers refuse to load modules when a page is opened straight from a folder.

## Progress

- [x] 1. Face and hair rendering
- [x] 2. Tweezers with sound and undo
- [x] 3. Wax, scissors, pencil and comb
- [x] 4. Scoring and reveal
- [ ] 5. Clients, coins and shop
- [ ] 6. Responsive and touch polish
