# Tests

These tests open the game in a hidden browser and play it. They use made-up data only.
The game itself never loads anything from this folder.

## Set up once

You need [Node.js](https://nodejs.org) and Playwright. Both are free. In the project folder, run:

```
npm install --no-save playwright
npx playwright install chromium
```

To use a Chrome you already have, skip the second line and set `CHROME_PATH` to its location.

## Run

```
node tests/step-2-tweezers.js
node tests/step-3-tools.js
node tests/turning.js
node tests/tool-feel.js
node tests/step-4-scoring.js
node tests/touch-and-pencil.js
node tests/clients-and-coins.js
node tests/shop.js
node tests/saves.js
```

Each check prints `ok` or `FAIL`. The last line shows the total.

| File | What it checks |
| --- | --- |
| `step-2-tweezers.js` | Plucking with mouse, touch and pencil, undo and redo, mute, button sizes, drawing speed |
| `step-3-tools.js` | Wax, scissors, pencil and comb with mouse, touch and Apple Pencil, the shared history, the 200-hair limit, button sizes and drawing speed |
| `turning.js` | Turning the screen both ways: brow size, brows in view, the button word, and strokes in progress. Set `SHOTS` to a folder to save pictures |
| `tool-feel.js` | Long wax strips, scissors that face the cut, and combing in 8 directions |
| `step-4-scoring.js` | Wishes, stars for made-up results, the reveal, the slider, Keep working, the saved picture, and sizes. Add `visits` or `scores` to run one half. Set `SHOTS` to a folder to save pictures |
| `touch-and-pencil.js` | A finger the phone forgets to report, no page zoom, and tweezers, scissors and wax on pencil hairs with undo. It also shows that the version before had the first two problems |
| `clients-and-coins.js` | The five clients and their turns, how long each one winces, pay and tips, two open tabs, damaged saves and blocked storage |
| `shop.js` | Buying, turning items on and off, what each item does, two open tabs, damaged saves and sizes |
| `helpers.js` | Shared by the newer tests |
| `saves.js` | Saves made by every earlier version still open in the current one, start with 0 coins, and keep their coins if you go back |

`saves.js` rebuilds the earlier versions from Git, so run it in a full copy of the repository.
Add each new version to the list at the top of that file.

These tests cannot judge how the game sounds or feels. Check those on a real device.
