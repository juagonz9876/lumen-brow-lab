/* Starts the game, connects the parts, and runs the frame loop. */
(function (Brow) {
  'use strict';
  const { ui, audio, coins } = Brow;
  const canvas = document.getElementById('stage');
  const scene = new Brow.scene.Scene(canvas);
  const MAX_PIXELS = 5000000; // keeps large, sharp screens smooth
  const OUTLINE_HINT = 'Fill the dashed outline. Tap Outline to hide or show it.';
  const HINTS = {
    touch: 'The tips sit just above your finger. Press by a hair, then pull.',
    mouse: 'Press on a hair, then pull it away.',
    pen: 'Press on a hair, then pull it away.'
  };

  /** Everything the tools and the scene share. */
  const game = {
    audio,
    camera: new Brow.camera.Camera(),
    mood: new Brow.mood.Mood(),
    effects: new Brow.effects.Effects(),
    history: new Brow.history.History(onHistory),
    client: null,
    turn: 0, // counts clients, so it also says who comes next
    look: null,
    brows: null,
    request: null,
    outlined: true, // the target outline is on the face
    tools: null,
    say
  };
  const { camera, mood, effects, history } = game;

  let dpr = 1;
  let sharpness = 1; // lowered if the device struggles
  let slowFrames = 0;
  let dirty = true;
  let last = 0;
  let hintTimer = 0;
  let showsOutline = true; // the player's choice
  let before = []; // the hairs this client arrived with
  let paid = 0; // coins this client has given so far
  let place = null; // the view to come back to after the reveal

  function onHistory(state) {
    ui.setHistory(state);
    if (state.done.length && !hintTimer) ui.hint('');
  }

  /** Shows a kind word for a few seconds, then does `next` if nothing else was said. */
  function say(text, seconds, next) {
    clearTimeout(hintTimer);
    ui.hint(text);
    hintTimer = setTimeout(() => {
      hintTimer = 0;
      if (next) next();
      else ui.hint('');
    }, seconds * 1000);
  }

  function hush() {
    clearTimeout(hintTimer);
    hintTimer = 0;
    ui.hint('');
  }

  function seat(turn) {
    if (game.tools) game.tools.clear();
    game.turn = turn;
    game.client = Brow.clients.at(turn);
    game.look = game.client.look;
    paid = 0;
    game.brows = new Brow.hairs.Brows(game.look);
    game.request = Brow.requests.forLook(game.look);
    before = Brow.photo.remember(game.brows);
    setOutline(showsOutline);
    history.clear();
    mood.feel(game.client.feels);
    mood.set('relaxed');
    dirty = true;
  }

  /** The client says hello and asks for something. It fades by itself. */
  function greet(next) {
    say(`${game.client.name}: ${game.client.wish}, please.`, 3.5, next);
  }

  function setOutline(isShown) {
    showsOutline = game.outlined = isShown;
    ui.setRequest(game.request.text, isShown, game.client.name);
    dirty = true;
  }

  const isNear = () => camera.scale > camera.home.scale * 1.15;

  /** The edges of both brows on the face, without pencil hairs. Plucked hairs still count. */
  function browEdges() {
    return [-1, 1].map((side) => {
      const edges = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
      for (const hair of game.brows.sides[side]) {
        if (hair.drawn || hair.state === Brow.hairs.STATE.DORMANT) continue;
        const tip = { x: hair.x + Math.cos(hair.angle) * hair.full, y: hair.y + Math.sin(hair.angle) * hair.full };
        edges.left = Math.min(edges.left, hair.x, tip.x);
        edges.right = Math.max(edges.right, hair.x, tip.x);
        edges.top = Math.min(edges.top, hair.y, tip.y);
        edges.bottom = Math.max(edges.bottom, hair.y, tip.y);
      }
      return edges;
    });
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const tool = game.tools.current;
    if (tool && width !== camera.width) tool.up(); // the screen turned: finish the stroke, so its work is kept
    dpr = sharpness * Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(MAX_PIXELS / (width * height)));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    camera.resize(width, height, ui.inset(), browEdges());
    ui.setZoomed(isNear());
    reveal.resize();
    dirty = scene.draw(game, dpr); // straight away, because resizing clears the canvas
  }

  /** Lowers the resolution one notch after a long run of slow frames. */
  function watchSpeed(gap, wasBusy) {
    slowFrames = wasBusy && gap > 0.042 && gap < 0.25 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
    if (slowFrames < 24 || sharpness < 0.6) return;
    slowFrames = 0;
    sharpness *= 0.8;
    resize();
  }

  let busy = false;
  function frame(time) {
    const gap = (time - last) / 1000;
    const dt = Math.min(gap, 0.05);
    last = time;
    watchSpeed(gap, busy);
    const flying = camera.update(dt);
    const feeling = mood.update(dt);
    const sparkling = effects.update(dt);
    const working = game.tools.update(dt);
    busy = flying || feeling || sparkling || working || dirty;
    if (busy) dirty = scene.draw(game, dpr);
    const { x, y } = effects.offset;
    canvas.style.transform = x || y ? `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` : '';
    requestAnimationFrame(frame);
  }

  function lookToward(p) {
    const spot = camera.toFace(p.x, p.y);
    mood.lookAt(spot.x, spot.y);
  }

  /** Passes a pointer event to the tool in hand. */
  const toTool = (name) => (p, kind) => {
    const tool = game.tools.current;
    if (!tool) return;
    if (name === 'down') game.tools.down(p, kind);
    else tool[name](p, kind);
    if (p) lookToward(p);
    const isFirst = name === 'down' && game.tools.id === 'tweezers' && !history.done.length && !history.undone.length;
    if (isFirst) {
      hush(); // this tip takes the place of any other
      ui.hint(HINTS[kind] || HINTS.mouse);
    }
    dirty = true;
  };

  function chooseTool(id) {
    fingers.forget();
    game.tools.select(id);
    ui.setTool(id);
    audio.tap();
    dirty = true;
  }

  function travel(direction) {
    if (reveal.isOpen) return;
    game.tools[direction]();
    dirty = true;
  }

  ui.build(Brow.tools.LIST, {
    tool: chooseTool,
    undo: () => travel('undo'),
    redo: () => travel('redo'),
    mute() {
      audio.setMuted(!audio.isMuted());
      ui.setMuted(audio.isMuted());
      audio.tap();
    },
    zoom() {
      const goHome = isNear();
      camera.flyTo(goHome ? 'home' : 'near', 0.8);
      ui.setZoomed(!goHome);
      audio.tap();
    },
    request() {
      hush(); // they found it
      setOutline(!showsOutline);
      audio.tap();
    },
    done() {
      if (reveal.isOpen) return;
      game.tools.rest();
      audio.tap();
      if (game.tools.tools.wax.strip) {
        say('Peel the wax first, or undo it.', 2.5);
        return;
      }
      hush();
      place = camera.keepPlace();
      game.outlined = false;
      mood.winceLeft = 0;
      mood.set('happy');
      mood.lookAt(0, 0);
      camera.flyTo('home', 0.8);
      reveal.open(before, (stars) => {
        const visit = coins.earn({ stars, hasWorked: history.done.length > 0, paid, turn: game.turn });
        paid = visit.paid;
        return visit;
      });
      dirty = true;
    }
  });

  const reveal = new Brow.reveal.Reveal(game, {
    /** Back to the same brows, with every undo still there. */
    keep() {
      reveal.close();
      audio.tap();
      setOutline(showsOutline);
      mood.set('relaxed');
      camera.returnTo(place, 0.7);
      ui.setZoomed(place.view !== 'home');
    },
    shopped() {
      dirty = true; // new decor behind the card
    },
    next() {
      reveal.close();
      audio.tap();
      seat(game.turn + 1);
      camera.flyTo('near', 1.1);
      ui.setZoomed(true);
      greet();
    }
  });

  const fingers = Brow.input.attach(canvas, {
    hasTool: () => Boolean(game.tools.current),
    down: toTool('down'),
    move: toTool('move'),
    up: toTool('up'),
    cancel: toTool('cancel'),
    hover: toTool('hover'),
    leave: toTool('leave'),
    pan(dx, dy) {
      camera.panBy(dx, dy);
      dirty = true;
    },
    zoom(x, y, factor) {
      camera.zoomAt(x, y, factor);
      ui.setZoomed(isNear());
      dirty = true;
    }
  });

  // A lifted finger, a mouse press or a key is what browsers accept as permission for sound.
  for (const name of ['pointerdown', 'pointerup', 'keydown']) {
    window.addEventListener(name, audio.unlock, { capture: true, passive: true });
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && reveal.isOpen) reveal.back();
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    e.preventDefault();
    travel(key === 'y' || e.shiftKey ? 'redo' : 'undo');
  });
  window.addEventListener('resize', resize);

  seat(Brow.clients.savedTurn());
  game.tools = new Brow.tools.Toolbox(game);
  ui.setTool('tweezers');
  ui.setMuted(audio.isMuted());
  resize();
  camera.flyTo('near', 1.3);
  ui.setZoomed(true);
  greet(() => say(OUTLINE_HINT, 6)); // the outline is explained once per visit
  requestAnimationFrame(frame);
})(window.Brow = window.Brow || {});
