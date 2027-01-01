# Rules for this repository

"The owner" is the person who owns this repository and asks for the work.

## 1. Standing rules

### Approval

For each version, in this order:

1. **Plan.** Show the owner a short plan first.
2. **Build and test.** Only in the working copy on the PC. Do not commit to `main`.
3. **Report.** Send the full report (section 2) before any upload.
4. **Wait.** The owner tests, then approves that exact version.
5. **Upload and check.** Follow "After approval" in section 2, then stop.

- Never upload, publish or commit to the live site without the owner's explicit approval for that exact version.
- If anything changes after approval, it is a new version and needs a new approval.
- "Next", or a request to build something, is not approval to commit.
- Do not start another version until the owner approves it.
- Never change what the owner has not asked for. If something should change, tell the owner and wait.
- Fixes, README edits and changes to this file follow the same rules.
- Every push to `main` goes live on GitHub Pages.
- A private test link may be updated before approval, so the owner can test. It is not the live site.

### Data and privacy

- Made-up data only. Never use real names, places, amounts or personal details in code, tests, screenshots, documents or Git history.
- The repository is public. Never add emails, keys or other personal data.
- Free, no accounts, no servers, no analytics, no outside scripts.
- Works offline from a downloaded folder. Offline play from the live site is not built. Do not build it until the owner approves it.

### Safety

- Every optional feature is off by default.
- Keep all tests, `CLAUDE.md`, `STATUS.md` and saved data. Never delete them.
- Delete only temporary files you created yourself.

### Writing and commits

- Use plain language in everything written to the owner. Short sentences. Say what you do not know.
- Other languages only if the owner asks.
- Keep `STATUS.md` up to date after every change, and say "STATUS.md updated" in every report. It is private, so it stays outside this repository. Mark anything unsure. Its sections: live version, waiting for approval, done by step, tester's ideas, known problems, not built yet, decisions with dates, and parked and planned ideas.
- Keep this file updated after every version, so it carries the project's memory (section 12).
- One commit per approved version, with a short message.
- Never put a Claude session link in a commit message.
- Keep `index.html` in the repository root.

## 2. Full report

Include every item, every time:

1. **Tests:** what was run, the results, and what was not tested.
2. **Files changed:** every file added, changed or removed.
3. **Updates from every saved version:** each one opens correctly in the new version, with its coins, settings and old saves.
4. **Comparison with the previous version:** show only the intended differences.
5. **Tap counts:** for the main actions, and whether any changed.
6. **Upload list:** the exact files, with the file count and commit count.
7. **Personal-data search:** all files and the full history, including commit messages, for personal data and place names. List every match.
8. **Real iPhone test list:** what the owner must check by hand.

### After approval

1. Upload exactly the approved version.
2. Compare the live files and history with the PC (the approved working copy).
3. Check the live app in a hidden browser with made-up data.
4. Delete only your own temporary files.
5. Stop. Do not start another version until the owner approves it.

### When something fails

- Say exactly which check failed, what differed, and whether a repeat passes.
- Do not hide failures. Never call a failure flaky without evidence.

## 3. Build order

Build in this order. Each step is one version. Pause after each one so the owner can test.

1. Face and hair rendering
2. Tweezers with sound and undo
3. Other tools: wax, scissors, brow pencil and comb
4. Scoring and reveal
5. Clients, coins and shop, as two versions:
   - 5A: clients, pain levels, coins and tips
   - 5B: the shop
6. Responsive and touch polish

After 5A comes a small step of its own: the legal and accessibility plan (section 12). Start it, and 5B, only when the owner asks.

## 4. Limits

- Plain HTML, CSS and JavaScript. No frameworks, paid services or external assets.
- The game runs by opening `index.html`, and is ready for GitHub Pages.
- Everything is original. Never copy an existing game's name, art, characters or sounds.
- No timers, harsh fail screens or educational content.

## 5. Goal and look

- A brow-and-lash salon game. So far it has brows only. Lash mode stays parked (section 11).
- A relaxing, satisfying game where the player is a brow technician.
- Game feel is the top priority.
- Soft blush, cream and gold palette, one clean rounded font, and a cozy boutique-studio background.
- It looks like a polished app, not a prototype.

## 6. Platforms and input

- It must work on iPhone Safari first, then iPad Safari (touch and Apple Pencil), Android Chrome and desktop (mouse).
- Pointer Events only.
- A responsive canvas fills the screen, with `touch-action: none`.
- Buttons are at least 44px.
- Tool tray at the bottom in portrait, and at the side in landscape.
- Pinch-zoom and two-finger pan on touch. Scroll-wheel zoom on desktop.
- No text selection or long-press menus on the game area.
- Audio starts only after the first user tap.

## 7. Gameplay

- **Face:** a 2D vector face drawn in code, with variations in skin tone, eye shape and face shape.
- **Hairs:** about 600 individual hair objects per brow, each with position, angle, length, thickness, color and state. Draw them in batches so older phones stay smooth.
- **Tools:** a visible tool cursor, and a highlight on the hair under it.
  - Tweezers: pull one hair with a slight stretch and snap.
  - Wax: spread, set, then peel a region.
  - Scissors: trim length.
  - Brow pencil: fill gaps.
  - Comb: brush hairs in the direction of the drag.
- **Undo and redo:** buttons that always work.
- **Request card:** each client shows one, such as "soft natural arch" or "fix my over-plucked brows", with a target shape outline.
- **Score:** based on shape match, symmetry and cleanliness. Shown as 1 to 5 stars with a friendly message.

### Tweezers

- Press on a hair to grab it. It stretches with slight elastic tension, then snaps free past a threshold and flies off with a small spin.
- Released early, the hair springs back.
- On touch, the tool sits slightly above the fingertip, so the finger does not cover the hair.
- Forgiving: a larger grab radius on touch, and never two hairs at once.
- A soft pluck on the snap, and a faint tension sound while stretching.
- Small particles and a tiny bounce of the skin on each pluck.
- The client winces on a pluck, then relaxes after a moment.
- The undo history handles many plucks.

## 8. Game feel

- Instant response to every input.
- Sounds made with the Web Audio API: pluck, wax rip, snip, sparkle and coin. Include a mute button.
- Particles (sparkles and tiny hearts), smooth easing, small bounces, and gentle screen shake on big pulls.
- The client's face reacts: relaxed, wincing and happy.
- The reveal: zoom out, mirror shine, a before/after slider, and a button to download a before/after image.

## 9. Game loop

- Client arrives, shows a request, the player works, reveal and stars, coins and tips, shop, next client.
- 5 distinct clients with different faces and brow problems.
- A coin shop for tool upgrades and basic studio decor.
- Progress is saved with localStorage.

## 10. Code quality

- Small, readable files: `index.html`, `style.css`, and separate JavaScript files for input, hairs, tools, scoring, audio, ui and save.
- Use plain script files, not ES modules. Browsers block modules when `index.html` is opened from a folder.
- Keep a short README that covers how to run the game and how to deploy it to GitHub Pages.
- Keep the structure ready to commit.

## 11. Parked ideas (do not build)

- Lash mode: lash lifts, tints and extensions.
- Story mode with real lessons, a mentor and quizzes, like a free beauty class.
- Free-roam studio mode, GTA style.
- Client stories and personalities.
- Studio decor beyond the basics.
- Leaderboards or online features.
- Other devices or app-store versions.

## 12. Project memory

Update this section with every version.

| Version | Commit | Status |
| --- | --- | --- |
| Step 1: face and hair | `57e8de2` | Live. The owner replied "next". |
| Step 2: tweezers, sound, undo | `6d0b120` | Approved by the owner after an iPhone test. |
| Project rules (this file) | `a557eaf` | Approved by the owner. |
| Cleanup: tests and README | `4b56730` | Approved by the owner. The game did not change. |
| Step 3: wax, scissors, pencil, comb | `d27b458` | Approved by the owner after a phone test. |
| Turning: brows keep their size | `75431e4` | Approved by the owner. |
| Feedback notes (this file) | `dae432a` | Approved by the owner. The game did not change. |
| Tool feel: wax, scissors, comb | `ddeceda` | Approved by the owner. It came from a tester's feedback. |
| Step 4: scoring and reveal | `0c5ed01` | Approved by the owner after an iPhone test. |
| Clearer Outline button | `6dd97a2` | Approved by the owner. Confirmed clear on an iPhone. |
| Step 5A: clients and coins | `a3c496d` | Approved by the owner, with the new standing rules. |
| Step 5B: the shop | This commit | The owner approved the plan first. |

- Step 5 was two versions: 5A for clients, pain levels, coins and tips, and 5B for the shop. Step 6 has not started.
- The five clients are in `js/clients.js`: Clover, Maple, Wren, Pippin and Juniper. They take turns in that order, one for each kind of brow. Faces stay the same. Hairs grow differently on each turn.
- Clients have a name and a wish, nothing more. Stories and personalities stay parked.
- Pain levels are in `js/mood.js`: Clover and Maple calm, Wren and Pippin tender, Juniper extra tender. Only tweezers and wax cause a wince. Tools never wait for it. Extra tender looks sensitive, never really hurt: a longer wince with a closed mouth. No label, score penalty, timer or meter.
- Coins are in `js/coins.js`: 10 for a client and 2 for each star, added at "Done". Keep working adds only the difference. Only the shop spends coins. Untouched brows earn nothing.
- The shop is in `js/shop.js` and `js/shopview.js`, and opens from the stars card only. Fresh roses 20, gold tweezers 30, string lights 35, wide comb 40, blush curtains 45, quick wax 50. Two taps to buy, and a quick double tap never buys. One tap turns an item on or off. There are no refunds.
- Tool upgrades: gold tweezers reach 1.25 times as far, the wide comb is 1.4 times as wide, and quick wax sets in 0.5 seconds. They never change the stars.
- Decor is in `js/decor.js`. It is placed by the edges of the full view, so it fits every screen. It does not show in close-ups or in saved pictures.
- All tools share one undo history, newest first. One stroke or one peel is one undo.
- The brow pencil stops at 200 hairs per brow, with a kind message. Tweezers, scissors, wax and comb work on pencil hairs like on real ones. Removing some makes room for new ones.
- One wax strip at a time, with no length limit. Pressing it before it sets pulls nothing.
- The scissors face the cut. While cutting, they are see-through behind the tips, so hairs stay in view.
- The comb brushes any way. The score uses where hairs grow and how long they are, never which way they point (`hair.grows`, not `hair.angle`).
- Stars: half shape, a quarter symmetry, a quarter cleanliness. The limits are at the top of `js/scoring.js`. Untouched brows get 2 or 3 stars. Always at least 1.
- Each kind of brow has one wish and one outline, in `js/requests.js`. The outline starts visible, and a tap on the card hides it. The card shows the wish, then "Outline: on" or "Outline: off". A hint explains it once per visit. This choice is not saved.
- "Done" took the place of "New client". A new client is now 2 taps: "Done", then "Next client". If wax is on, "Done" asks to peel it first.
- "Keep working" brings back the same view and every undo.
- "Save picture" opens the share sheet on phones and downloads on computers. Where a page may not save files, such as the private test link, it shows the picture to press and hold.
- Phones sometimes never report a lifted finger. `js/input.js` drops such lost fingers, so tools never get stuck. Test: `tests/touch-and-pencil.js`.
- A pinch on the tray or a card never zooms the page. Only the face zooms.
- After a pinch or move, the brows keep their size when the screen turns. The close-up and "Full view" still refit. The owner does not want a closer start sideways.
- Turning in the middle of a stroke finishes that stroke.
- Tests are in `tests/`. `tests/README.md` says how to run them. Add each new version to the list in `tests/saves.js`.
- Offline play from the live site is not built. If the owner approves it, it is its own version.
- The owner once saw a pinch-zoom problem on an iPhone. It went away. If it returns, ask what happened just before.
- "Little Arch Studio" is a working title. The owner has not confirmed it.
- Saved data is one localStorage entry, `little-arch-studio`. It holds `muted`, `coins`, `turn` and `shop`. In `shop`, true means owned and on, and false means owned and off. Always change it through `js/save.js`, which reads the newest save first, so two open tabs lose nothing. A bad number counts as 0. Never rename it without moving old saves across.
- Raise the `?v=` number in `index.html` with every version, so browsers do not mix old and new files.

### Legal and accessibility plan, not started

A plan only, no code. Its own small step after 5A, when the owner asks. It covers:

- A privacy statement, and as-is and no-warranty wording.
- A license choice, with reasons.
- Keyboard use, color contrast, labels for icons, and zoom to 200%.
- A list of questions for a lawyer, kept outside this repository.

### Owner feedback, not built

This came from someone who tested the game. The owner has settled the plan, but do not build it until the owner starts that version.

1. **Brow tint:** a soft color on the brow hairs only, off until the player chooses it. One coat is one undo. It shares the Pencil button. Its own version, after step 5. It is not the parked "Lash mode".
