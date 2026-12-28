# Little Arch Studio

A cozy brow studio game drawn entirely in code. No frameworks, no build step, no downloads.

## Run it

Open `index.html` in any modern browser. That is all.

To try it on a phone or tablet on the same Wi-Fi, run `python3 -m http.server` in this folder
and open `http://<your computer's address>:8000` on the device.

## Deploy to GitHub Pages

1. Push to `main`, keeping `index.html` in the repository root.
2. In the repository, open **Settings > Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`.
4. Save. The game appears at `https://juagonz9876.github.io/lumen-brow-lab/` after a minute or so.

## Files

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | Page structure, buttons and tray |
| `js/main.js` | Starts everything and runs the frame loop |
| `js/input.js` | Mouse, touch and pencil through Pointer Events |
| `js/camera.js` | Zoom and pan |
| `js/ui.js` | Tray and buttons |
| `js/hairs.js`, `js/browshape.js` | Growing and drawing 600 hairs per brow |
| `js/face.js`, `js/eyes.js`, `js/mouth.js`, `js/hairstyle.js` | The client |
| `js/mood.js` | Relaxed, wincing and happy, plus blinking and gaze |
| `js/looks.js`, `js/palette.js` | Face and eye shapes, and all colors |
| `js/studio.js` | The studio background |
| `js/util.js` | Shared maths and drawing helpers |

The scripts are plain files that share one `Brow` object. They are not ES modules, because
browsers refuse to load modules when a page is opened straight from a folder.

## Progress

- [x] 1. Face and hair rendering
- [ ] 2. Tweezers with sound and undo
- [ ] 3. Wax, scissors, pencil and comb
- [ ] 4. Scoring and reveal
- [ ] 5. Clients, coins and shop
- [ ] 6. Responsive and touch polish
