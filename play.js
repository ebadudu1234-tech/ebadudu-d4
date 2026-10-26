/* =========================================================
   PLAY AREA: the claw machine (play.html). Loaded after main.js and uses its helpers (ORDER,
   toyOf, toyOutline, projectUrl, t, tagName, esc).
   - The prizes are the works' small objects, piled in the glass (Matter.js, the same outlines as
     the toy box). The ones already on MY SHELF are not in the machine.
   - Move the claw (← → / A D, the stick, the arrow buttons), GRAB (button, space, ↓): it opens,
     goes down until it touches a toy or the floor, closes and comes up. The nearer the middle of a
     toy it closes, the likelier it holds; a loose one can slip on the way up.
   - A held toy is carried to the PRIZE chute on the left and let go. A toy that falls down the
     chute is won: a card in the work's colours (data.js color / ink) opens with the way to the
     work, and the toy goes onto MY SHELF (localStorage 'd4-shelf').
   - Five tries a coin; INSERT COIN is free.
   ========================================================= */
function setupClaw(root) {
  const M = window.Matter;
  const glass = root.querySelector('#claw-glass');
  const layer = root.querySelector('#claw-toys');
  const carriage = root.querySelector('.claw-carriage');
  const cable = root.querySelector('.claw-cable');
  const head = root.querySelector('.claw-head');
  const armL = head.querySelector('.arm-l'), armR = head.querySelector('.arm-r');
  const msg = root.querySelector('#claw-msg');
  const triesEl = root.querySelector('#claw-tries');
  const grabBtn = root.querySelector('#claw-grab');
  const stick = root.querySelector('#claw-stick');
  const prize = root.querySelector('#prize');
  const coinBtn = document.getElementById('claw-coin');
  const shelfEl = document.getElementById('shelf');
  const countEl = document.getElementById('shelf-count');
  const resetBtn = document.getElementById('shelf-reset');

  // MY SHELF: the works won so far, kept in this browser
  const KEY = 'd4-shelf';
  let shelf = [];
  try { shelf = JSON.parse(localStorage.getItem(KEY) || '[]').filter((s) => bySlug(s)); } catch (e) { shelf = []; }
  const saveShelf = () => { try { localStorage.setItem(KEY, JSON.stringify(shelf)); } catch (e) {} };
  const renderShelf = () => {
    shelfEl.innerHTML = ORDER.map((p) => (shelf.includes(p.slug)
      ? `<li class="has"><a href="${projectUrl(p)}" style="--c:${p.color || 'var(--accent)'}" aria-label="${esc(p.title)}" title="${esc(p.title)}"><img src="${toyOf(p)}" alt=""></a></li>`
      : '<li aria-hidden="true"></li>')).join('');
    countEl.textContent = `${shelf.length} / ${ORDER.length}`;
    resetBtn.hidden = !shelf.length;
  };
  renderShelf();
  resetBtn.addEventListener('click', () => {
    shelf = [];
    saveShelf();
    location.reload();
  });

  let msgTimer = 0;
  const say = (text, ms = 2200) => {
    msg.textContent = text;
    msg.classList.add('is-on');
    clearTimeout(msgTimer);
    if (ms) msgTimer = setTimeout(() => msg.classList.remove('is-on'), ms);
  };

  let tries = 5;
  const showTries = () => {
    triesEl.textContent = String(tries).padStart(2, '0');
    grabBtn.classList.toggle('is-empty', !tries);
    coinBtn.classList.toggle('is-wanted', !tries);
  };
  showTries();
  coinBtn.addEventListener('click', () => {
    tries = Math.min(9, tries + 5);
    showTries();
    root.classList.remove('is-coin');
    root.offsetWidth;
    root.classList.add('is-coin');
    say(t('play.ready', '← → MOVE · GRAB'));
  });

  if (!M) { say(t('play.offline', 'THE CLAW NEEDS THE INTERNET'), 0); return; }
  const { Engine, Bodies, Body, Composite, Constraint, Query, Sleeping, Vertices, Bounds } = M;
  const engine = Engine.create({ enableSleeping: true });
  engine.gravity.y = 1.1;
  engine.positionIterations = 10;
  engine.velocityIterations = 8;

  // sizes, from the glass: the PRIZE chute on the left, the claw about an eighth of the width
  let W = 0, H = 0, chuteW = 0, chuteH = 0, cw = 0, size = 0;
  const RAIL = 16;
  const measure = () => {
    W = glass.clientWidth;
    H = glass.clientHeight;
    chuteW = Math.max(84, W * 0.19);
    chuteH = H * 0.34;
    cw = Math.max(70, Math.min(130, W * 0.13));
    size = Math.max(54, Math.min(100, Math.min(W, H * 1.4) * 0.1));
    root.style.setProperty('--chute-w', `${chuteW}px`);
    root.style.setProperty('--chute-h', `${chuteH}px`);
    root.style.setProperty('--claw-w', `${cw}px`);
  };
  measure();

  // the floor stops at the chute; the chute has no floor, so what falls in drops out of the glass
  const T = 400;
  const walls = {
    floor: Bodies.rectangle(0, 0, 4000, T, { isStatic: true, friction: 0.8 }),
    left: Bodies.rectangle(0, 0, T, 6000, { isStatic: true }),
    right: Bodies.rectangle(0, 0, T, 6000, { isStatic: true }),
    divider: Bodies.rectangle(0, 0, 12, 4000, { isStatic: true }),
  };
  const placeWalls = () => {
    Body.setPosition(walls.floor, { x: chuteW + 2000, y: H + T / 2 });
    Body.setPosition(walls.left, { x: -T / 2, y: H / 2 });
    Body.setPosition(walls.right, { x: W + T / 2, y: H / 2 });
    Body.setPosition(walls.divider, { x: chuteW - 6, y: H - chuteH + 2000 });
  };
  placeWalls();
  Composite.add(engine.world, Object.values(walls));

  // the prizes: every work not yet on the shelf
  const toys = ORDER.filter((p) => !shelf.includes(p.slug)).map((p) => {
    const img = new Image();
    img.className = 'claw-toy';
    img.alt = '';
    img.draggable = false;
    img.style.visibility = 'hidden';
    img.src = toyOf(p);
    layer.append(img);
    return { p, img, body: null, off: { x: 0, y: 0 }, w: 0, h: 0 };
  });
  const bodies = () => toys.map((x) => x.body).filter(Boolean);
  const loaded = Promise.all(toys.map((x) => (x.img.complete ? Promise.resolve() : new Promise((r) => { x.img.onload = r; x.img.onerror = r; }))));
  loaded.then(() => {
    toys.forEach((x, i) => {
      const k = (size * (0.85 + Math.random() * 0.3)) / Math.max(x.img.naturalWidth || 1, x.img.naturalHeight || 1);
      x.w = (x.img.naturalWidth || 100) * k;
      x.h = (x.img.naturalHeight || 100) * k;
      x.img.style.width = `${x.w}px`;
      const verts = toyOutline(x.img, x.w, x.h);
      x.off = Vertices.centre(verts);
      x.body = Bodies.fromVertices(0, 0, [verts], { friction: 0.7, frictionStatic: 0.9, frictionAir: 0.012, restitution: 0.2, density: 0.0016, sleepThreshold: 40 }, true);
      x.body.plugin.toy = x;
      Body.setPosition(x.body, { x: chuteW + 20 + Math.random() * (W - chuteW - 40), y: -60 - i * 60 });
      Body.setAngle(x.body, (Math.random() - 0.5) * 1.2);
      Composite.add(engine.world, x.body);
      x.img.style.visibility = '';
    });
  });
  if (!toys.length) say(t('play.full', 'SHELF COMPLETE! 20 / 20'), 0);
  else say(t('play.ready', '← → MOVE · GRAB'));

  addEventListener('resize', () => {
    measure();
    placeWalls();
    claw.x = clampX(claw.x);
    bodies().forEach((b) => Sleeping.set(b, false));
  });

  // the claw: x is its middle, y the top of its head; `open` 0 (shut) … 1 (wide)
  const home = () => chuteW / 2;
  const restY = () => RAIL + 14;
  const tipY = () => claw.y + cw * 0.92;
  const clampX = (x) => Math.max(cw / 2 + 6, Math.min(W - cw / 2 - 6, x));
  const claw = { x: clampX(home()), y: restY(), open: 0.15, state: 'idle', dir: 0, link: null, held: null, slipAt: null, t: 0 };
  const toward = (v, goal, step) => (Math.abs(goal - v) <= step ? goal : v + Math.sign(goal - v) * step);

  const letGo = () => {
    if (!claw.link) return;
    Composite.remove(engine.world, claw.link);
    if (claw.held) { claw.held.frictionAir = 0.012; Sleeping.set(claw.held, false); }
    claw.link = null;
    claw.held = null;
  };
  // the claw has shut: is there a toy between its arms, and does it hold?
  const shut = () => {
    const tip = tipY();
    const zone = { min: { x: claw.x - cw * 0.42, y: tip - cw * 0.55 }, max: { x: claw.x + cw * 0.42, y: tip + cw * 0.25 } };
    const b = bodies().filter((x) => Bounds.overlaps(x.bounds, zone))
      .sort((a, c) => Math.abs(a.position.x - claw.x) - Math.abs(c.position.x - claw.x))[0];
    if (!b) return;
    const q = 1 - Math.min(1, Math.abs(b.position.x - claw.x) / (cw * 0.5));   // 1 = right in the middle
    Sleeping.set(b, false);
    if (Math.random() > 0.2 + 0.72 * q) {
      Body.setVelocity(b, { x: (b.position.x - claw.x) * 0.06, y: -3 });   // it squeezes out
      return;
    }
    const toy = b.plugin.toy;
    claw.link = Constraint.create({ pointA: { x: claw.x, y: tip - cw * 0.08 }, bodyB: b, pointB: { x: 0, y: -Math.min(toy.w, toy.h) * 0.32 }, length: 0, stiffness: 0.22, damping: 0.12 });
    Composite.add(engine.world, claw.link);
    b.frictionAir = 0.06;
    claw.held = b;
    // a loose grip may slip somewhere on the way up
    claw.slipAt = Math.random() < 0.06 + 0.32 * (1 - q) ? restY() + Math.random() * (claw.y - restY()) * 0.8 : null;
  };
  const touching = () => {
    const tip = tipY();
    return [[0, 0], [-0.28, -0.12], [0.28, -0.12]].some(([dx, dy]) => Query.point(bodies(), { x: claw.x + dx * cw, y: tip + dy * cw + 2 }).length);
  };
  const missWords = () => [t('play.miss1', 'SO CLOSE!'), t('play.miss2', 'ALMOST!'), t('play.miss3', 'TRY AGAIN')][Math.floor(Math.random() * 3)];

  const step = () => {
    const sp = Math.max(2.2, W / 230);
    switch (claw.state) {
      case 'idle':
        claw.x = clampX(claw.x + claw.dir * sp);
        claw.open = toward(claw.open, 0.15, 0.05);
        break;
      case 'drop':
        claw.open = toward(claw.open, 1, 0.08);
        claw.y += Math.max(3, H / 110);
        if (touching() || tipY() >= H - 8) { claw.state = 'grip'; claw.t = 0; }
        break;
      case 'grip':
        claw.open = toward(claw.open, 0, 0.05);
        if (++claw.t > 24) { shut(); claw.state = 'lift'; }
        break;
      case 'lift':
        claw.y -= Math.max(2.4, H / 160);
        if (claw.held && claw.slipAt != null && claw.y < claw.slipAt) {
          letGo();
          claw.open = 0.5;
          say(t('play.slip', 'OOPS, IT SLIPPED'));
        }
        if (claw.y <= restY()) {
          claw.y = restY();
          if (claw.held) claw.state = 'carry';
          else { claw.state = 'idle'; if (!msg.classList.contains('is-on')) say(missWords()); }
        }
        break;
      case 'carry':
        claw.x = toward(claw.x, clampX(home()), sp * 1.1);
        if (claw.x === clampX(home())) { claw.state = 'release'; claw.t = 0; }
        break;
      case 'release':
        claw.open = toward(claw.open, 1, 0.08);
        if (++claw.t === 8) letGo();
        if (claw.t > 40) claw.state = 'idle';
        break;
      default:
    }
    if (claw.link) claw.link.pointA = { x: claw.x, y: tipY() - cw * 0.08 };
  };

  // won: a toy that has dropped out of the glass through the chute
  const win = (x) => {
    if (claw.held === x.body) letGo();
    Composite.remove(engine.world, x.body);
    x.body = null;
    x.img.remove();
    if (!shelf.includes(x.p.slug)) shelf.push(x.p.slug);
    saveShelf();
    renderShelf();
    say(t('play.win', 'YOU GOT IT!'));
    showPrize(x.p);
  };

  // the prize card, in the work's own colours
  const inkOf = (p) => {
    const hex = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : '');
    if (hex(p.ink)) return p.ink;
    const c = hex(p.color);
    if (!c) return 'var(--ink)';
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5 ? 'var(--ink)' : '#fff';
  };
  let prizeOpen = false;
  function showPrize(p) {
    prizeOpen = true;
    claw.dir = 0;
    prize.style.setProperty('--c', p.color || 'var(--accent)');
    prize.style.color = inkOf(p);
    prize.querySelector('.prize-img').src = toyOf(p);
    prize.querySelector('.prize-title').textContent = p.title;
    prize.querySelector('.prize-meta').textContent = [p.year, ...p.tags.map(tagName)].join(' · ');
    prize.querySelector('.prize-open').href = projectUrl(p);
    prize.hidden = false;
    requestAnimationFrame(() => prize.classList.add('is-on'));
    prize.querySelector('.prize-open').focus({ preventScroll: true });
  }
  const hidePrize = () => {
    if (!prizeOpen) return;
    prizeOpen = false;
    prize.classList.remove('is-on');
    setTimeout(() => { if (!prizeOpen) prize.hidden = true; }, 300);
    grabBtn.focus({ preventScroll: true });
    if (!bodies().length && toys.every((x) => !x.body)) say(t('play.full', 'SHELF COMPLETE! 20 / 20'), 0);
  };
  prize.querySelector('.prize-keep').addEventListener('click', hidePrize);

  const grab = () => {
    if (prizeOpen || claw.state !== 'idle') return;
    if (!bodies().length) { say(t('play.full', 'SHELF COMPLETE! 20 / 20'), 0); return; }
    if (!tries) { say(t('play.noCoin', 'NO TRIES LEFT · INSERT COIN')); return; }
    tries -= 1;
    showTries();
    claw.dir = 0;
    claw.state = 'drop';
    msg.classList.remove('is-on');
  };
  grabBtn.addEventListener('click', grab);

  // moving: the arrow keys (or A / D), the two arrow buttons, or dragging the stick
  const setDir = (d) => {
    claw.dir = prizeOpen ? 0 : d;
    root.style.setProperty('--tilt', claw.dir);
  };
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && prizeOpen) { hidePrize(); return; }
    if (prizeOpen) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') { setDir(-1); e.preventDefault(); }
    else if (k === 'arrowright' || k === 'd') { setDir(1); e.preventDefault(); }
    else if (k === 'arrowdown' || ((k === ' ' || k === 'enter') && !(e.target instanceof Element && e.target.closest('a, button:not(#claw-grab)')))) {
      e.preventDefault();
      if (!e.repeat) grab();
    }
  });
  addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if ((k === 'arrowleft' || k === 'a') && claw.dir < 0) setDir(0);
    if ((k === 'arrowright' || k === 'd') && claw.dir > 0) setDir(0);
  });
  addEventListener('blur', () => setDir(0));
  root.querySelectorAll('.claw-arrow').forEach((b) => {
    const d = Number(b.dataset.dir);
    b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); setDir(d); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => b.addEventListener(n, () => setDir(0)));
  });
  let sx = null;
  stick.addEventListener('pointerdown', (e) => { sx = e.clientX; stick.setPointerCapture(e.pointerId); });
  stick.addEventListener('pointermove', (e) => {
    if (sx == null) return;
    const dx = e.clientX - sx;
    setDir(dx < -8 ? -1 : dx > 8 ? 1 : 0);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => stick.addEventListener(n, () => { sx = null; setDir(0); }));

  // a fixed step keeps the physics and the claw steady whatever the screen's frame rate
  const STEP = 1000 / 60;
  let acc = 0, prev = 0;
  const draw = () => {
    toys.forEach((x) => {
      const b = x.body;
      if (!b) return;
      const c = Math.cos(b.angle), s = Math.sin(b.angle);
      const px = b.position.x - (x.off.x * c - x.off.y * s);
      const py = b.position.y - (x.off.x * s + x.off.y * c);
      x.img.style.transform = `translate(${(px - x.w / 2).toFixed(1)}px, ${(py - x.h / 2).toFixed(1)}px) rotate(${b.angle.toFixed(4)}rad)`;
    });
    carriage.style.transform = `translate(${(claw.x).toFixed(1)}px, ${RAIL - 4}px) translateX(-50%)`;
    cable.style.transform = `translate(${(claw.x - 1).toFixed(1)}px, ${RAIL + 8}px)`;
    cable.style.height = `${Math.max(0, claw.y - RAIL - 8 + cw * 0.1).toFixed(1)}px`;
    head.style.transform = `translate(${(claw.x - cw / 2).toFixed(1)}px, ${claw.y.toFixed(1)}px)`;
    const a = -6 + claw.open * 34;
    armL.setAttribute('transform', `rotate(${a.toFixed(1)} 44 30)`);
    armR.setAttribute('transform', `rotate(${(-a).toFixed(1)} 56 30)`);
  };
  const tick = (now) => {
    requestAnimationFrame(tick);
    if (document.hidden) { prev = now; return; }
    acc += Math.min(100, prev ? now - prev : STEP);
    prev = now;
    while (acc >= STEP) {
      step();
      Engine.update(engine, STEP);
      toys.forEach((x) => { if (x.body && x.body.position.y > H + 60) win(x); });
      acc -= STEP;
    }
    draw();
  };
  requestAnimationFrame(tick);
}

const clawRoot = document.getElementById('claw');
if (clawRoot) setupClaw(clawRoot);
