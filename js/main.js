/* Starts the game and runs the frame loop. Draws only when something has changed. */
(function (Brow) {
  'use strict';
  const { palette, looks, browShape } = Brow;

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d', { alpha: false });
  const camera = new Brow.camera.Camera();
  const mood = new Brow.mood.Mood();
  const MAX_PIXELS = 5000000; // keeps large, sharp screens smooth

  let look = looks.randomLook(7);
  let brows = new Brow.hairs.Brows(look);
  let dpr = 1;
  let dirty = true;
  let last = 0;

  const CHOICES = {
    skin: { label: 'Skin', list: palette.skins },
    eye: { label: 'Eyes', list: looks.eyes },
    face: { label: 'Face', list: looks.faces },
    brow: { label: 'Brows', list: browShape.presets }
  };

  function refresh() {
    brows = new Brow.hairs.Brows(look);
    Object.keys(CHOICES).forEach((id) => Brow.ui.setValue(id, CHOICES[id].list[look[id]].name));
    const name = mood.name;
    Brow.ui.setValue('mood', name[0].toUpperCase() + name.slice(1));
    dirty = true;
  }

  function change(id) {
    if (id === 'mood') {
      const names = Brow.mood.names;
      mood.set(names[(names.indexOf(mood.name) + 1) % names.length]);
    } else {
      look[id] = (look[id] + 1) % CHOICES[id].list.length;
    }
    refresh();
  }

  function newFace() {
    look = looks.randomLook(Math.floor(Math.random() * 1e9));
    mood.set('relaxed');
    refresh();
  }

  function toggleZoom() {
    const isNear = camera.scale > camera.home.scale * 1.15;
    camera.flyTo(isNear ? 'home' : 'near', 0.8);
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(MAX_PIXELS / (width * height)));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    camera.resize(width, height, Brow.ui.inset());
    draw(); // straight away, because resizing clears the canvas
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    Brow.studio.draw(ctx, camera);
    camera.apply(ctx, dpr);
    Brow.face.draw(ctx, look, mood.face, mood.gaze, camera.scale);
    brows.draw(ctx, mood.face.lift);
    dirty = false;
  }

  function frame(time) {
    const dt = Math.min((time - last) / 1000, 0.05);
    last = time;
    const moved = camera.update(dt);
    const alive = mood.update(dt);
    if (moved) Brow.ui.setZoomed((camera.flight ? camera.view === 'near' : camera.scale > camera.home.scale * 1.15));
    if (dirty || moved || alive) draw();
    requestAnimationFrame(frame);
  }

  const items = Object.keys(CHOICES).map((id) => ({ id, label: CHOICES[id].label }));
  Brow.ui.build(items.concat({ id: 'mood', label: 'Mood' }), { item: change, newFace, zoom: toggleZoom });

  Brow.input.attach(canvas, {
    pan(dx, dy) {
      camera.panBy(dx, dy);
      dirty = true;
    },
    zoom(x, y, factor) {
      camera.zoomAt(x, y, factor);
      Brow.ui.setZoomed(camera.scale > camera.home.scale * 1.15);
      dirty = true;
    },
    hover(x, y) {
      const p = camera.toFace(x, y);
      mood.lookAt(p.x, p.y);
    }
  });

  window.addEventListener('resize', resize);
  refresh();
  resize();
  requestAnimationFrame(frame);
})(window.Brow = window.Brow || {});
