/* =========================================================
   D4 — ZIHE WANG. D1 and D3 together, on one 4-column grid (Figma "GRID SYSTEM").
   Home is D3: the capsule-toy intro and the toy box (Matter.js). WORK is D1's layout:
   GALLERY (big pictures, six works) or INDEX (a table of every work). Shared from D3: the
   lid between pages, the D3 buttons and pill nav.
   ========================================================= */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ---------- the works ---------- */
const bySlug = (slug) => PROJECTS.find((p) => p.slug === slug);
const mediaOf = (p) => MEDIA[p.slug] || [];
const coverItem = (p) => mediaOf(p)[p.cover || 0];
const coverOf = (p) => { const m = coverItem(p); return m && (m.poster || m.src); };
// the clip that plays on hover: `hoverVideo` if set, else the project's first video
const hoverVideoOf = (p) => {
  const media = mediaOf(p);
  return p.hoverVideo != null ? media[p.hoverVideo] : media.find((m) => m.type === 'video');
};
// `from`: the WORK view the link was opened from ('gallery' or 'index'); the project page's
// "Next project" then follows that view's order
const projectUrl = (p, from) => `project.html?p=${encodeURIComponent(p.slug)}${from ? `&from=${from}` : ''}`;
const thumbOf = (p) => `assets/thumbs/${p.slug}.jpg`;   // 960px cover
const toyOf = (p) => `assets/trinkets/${p.slug}.webp`;   // the work's small object
const coverSrcset = (p) => { const m = coverItem(p); return m ? `${thumbOf(p)} 960w, ${coverOf(p)} ${m.w}w` : ''; };
// newest first; the number a work carries on the shelf (№ 01, 02 …)
const ORDER = [...PROJECTS].sort((a, b) => b.year - a.year);
const numberOf = (p) => String(ORDER.indexOf(p) + 1).padStart(2, '0');
// GALLERY's six works, in the order data.js lists them (the cards are no longer small and large, so a
// work with a film no longer moves into the large cell)
const galleryWorks = () => GALLERY.map((f) => bySlug(typeof f === 'string' ? f : f.slug)).filter(Boolean).slice(0, 6);
// tags come from each description's category line; every work with a film gets VIDEO
PROJECTS.forEach((p) => {
  if (!p.field && mediaOf(p).some((m) => m.type === 'video') && !p.tags.includes('VIDEO')) p.tags.push('VIDEO');
});
// `field`: the client's field, plain text before the pills (what was designed)
const tagsHtml = (tags, field) => `<ul class="tags">${field ? `<li class="field">${esc(tagName(field))}</li>` : ''}${tags.map((tag) => `<li>${esc(tagName(tag))}</li>`).join('')}</ul>`;

/* A steady random number source for a string: the same work always gets the same numbers */
function seeded(str) {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Phones and tablets have no hover: there every video plays by itself, muted, while it is on
   screen. "Reduce motion" only stops the background drift (parallax); everything else plays. */
const TOUCH = !matchMedia('(hover: hover) and (pointer: fine)').matches;
const MOUSE = !TOUCH;
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
const inView = new IntersectionObserver((entries) => entries.forEach((e) => {
  const v = e.target.tagName === 'VIDEO' ? e.target : e.target.__video?.(e.isIntersecting);
  if (!v) return;
  if (e.isIntersecting) v.play().catch(() => {}); else v.pause();
}), { threshold: 0.35 });
function playWhileVisible(el) {
  if (el.tagName === 'VIDEO') { el.muted = true; el.playsInline = true; }
  inView.observe(el);
}

/* Loop a video from `start` seconds (skips the title card at the head of some films) */
function loopFrom(v, start = 0) {
  if (!start) { v.loop = true; return v; }
  v.loop = false;
  const toStart = () => { v.currentTime = start; };
  if (v.readyState >= 1) toStart(); else v.addEventListener('loadedmetadata', toStart, { once: true });
  v.addEventListener('ended', () => { toStart(); v.play().catch(() => {}); });
  return v;
}
function makeHoverVideo(m, start) {
  const v = document.createElement('video');
  v.className = 'hover-video';
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  v.src = m.src;
  v.addEventListener('playing', () => v.parentElement?.classList.add('is-playing'));
  return loopFrom(v, start);
}
/* Cards: the cover is a still; hovering (or, on a phone, being on screen) plays the work's film over it */
function setupHoverVideos(root) {
  root.querySelectorAll('[data-slug]').forEach((el) => {
    const p = bySlug(el.dataset.slug);
    const m = p && hoverVideoOf(p);
    if (!m) return;
    const box = el.querySelector('.card-media');
    let v = null;
    if (TOUCH) {
      el.__video = (make) => {
        if (!v && make) { v = makeHoverVideo(m, p.start); v.preload = 'metadata'; box.append(v); }
        return v;
      };
      playWhileVisible(el);
      return;
    }
    el.addEventListener('mouseenter', () => {
      if (!v) { v = makeHoverVideo(m, p.start); box.append(v); }
      v.play().catch(() => {});
    });
    el.addEventListener('mouseleave', () => {
      if (!v) return;
      v.pause();
      box.classList.remove('is-playing');
    });
  });
}
function mediaHtml(m, { hero = false, alt = '' } = {}) {
  if (m.type === 'video') {
    const label = alt ? ` aria-label="${esc(alt)}"` : '';
    // every film plays by itself, muted and looping, while it is on screen; no control bar.
    // `frame` (data.js) shows only part of the film: [x, y, w, h] as parts of its width and height
    const f = m.frame;
    const framed = f ? ` class="framed" style="--fx:${f[0]};--fy:${f[1]};--fw:${f[2]};--fh:${f[3]}"` : '';
    return `<video src="${m.src}" poster="${m.poster}" muted loop playsinline preload="metadata"${hero ? ' autoplay' : ''}${framed}${label}></video>`;
  }
  return `<img src="${m.src}" width="${m.w}" height="${m.h}" alt="${esc(alt)}"${hero ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
}

/* ---------- appear on scroll: a block starts a little before its top edge reaches the screen ---------- */
function startReveals() {
  const targets = new Map();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        targets.get(e.target).classList.add('is-in');
        io.unobserve(e.target);
      }
    });
  }, { root: document, threshold: 0, rootMargin: '0px 0px 18% 0px' });   // begins a little before the block reaches the screen, so it is arriving as you get there (root: document makes the margin count inside a frame too)
  document.querySelectorAll('.reveal, .work-in').forEach((el) => {
    const watch = el.closest('.line') || el;   // headline words start clipped by their line
    targets.set(watch, el);
    io.observe(watch);
  });
  loadAhead();
}
/* (smooth pass, 2026-11-14) The covers' scroll drift is gone: it measured every cover and wrote a style
   on every scroll frame, yet its CSS never reached the cards' pictures, and on a work's cover it bared a
   grey strip. Scrolling itself now runs none of our script (only the wheel glide below). (.parallax stays as the cards' 1.1 zoom) */

/* Pictures further down are fetched and decoded while you look at the top of the page, two at a time
   and in page order, so they are there when you scroll to them instead of popping in late. Not on a
   data-saving connection, and not the Play Area's endless sheet */
function loadAhead() {
  if (navigator.connection?.saveData) return;
  const go = () => {
    const waiting = [...document.querySelectorAll('img[loading="lazy"]')].filter((im) => !im.closest('.sheet-item'));
    const next = () => {
      const im = waiting.shift();
      if (!im) return;
      const done = () => { (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(next); };
      im.loading = 'eager';
      if (im.complete) done();
      else { im.addEventListener('load', done, { once: true }); im.addEventListener('error', next, { once: true }); }
    };
    next();
    next();
  };
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}

/* ============ Home intro (D3): a capsule-toy machine ============
   The counter is the real load: the toys' pictures (90) and the fonts (10). It never runs ahead of
   them, nor faster than its old 1.2 s curve, so on a fast line it looks as it always did and on a slow
   one it waits. Halfway the capsule wobbles; at 100 it pops and the toys, all there, drop into the box.
   Once per visit; SKIP INTRO, a click or any key skips it. */
function playIntro(intro, onOpen, toys) {
  const capsule = intro.querySelector('#capsule');
  const count = intro.querySelector('#count');
  let done = false, fonts = false;
  document.fonts?.ready.then(() => { fonts = true; });
  if (!document.fonts) fonts = true;
  const finish = () => {
    if (done) return;
    done = true;
    capsule.classList.add('is-open');
    onOpen();
    setTimeout(() => intro.classList.add('is-gone'), 260);
    setTimeout(() => intro.remove(), 700);
  };
  intro.addEventListener('click', finish);
  addEventListener('keydown', finish, { once: true });
  const real = () => {
    const imgs = [...toys.querySelectorAll('img')];
    const got = imgs.length ? imgs.filter((im) => im.complete).length / imgs.length : 1;
    return got * 90 + (fonts ? 10 : 0);
  };
  const t0 = performance.now(), RUN = 1200;
  let shown = 0, full = 0;
  const run = (now) => {
    if (done) return;
    const t = Math.min(1, (now - t0) / RUN);
    shown = Math.max(shown, Math.min(real(), (1 - (1 - t) ** 3) * 100));
    count.textContent = Math.floor(shown);
    if (shown >= 55) capsule.classList.add('is-shaking');
    if (shown >= 100) {
      if (!full) full = now;
      if (now - full >= 450) return finish();
    }
    requestAnimationFrame(run);
  };
  requestAnimationFrame(run);
}

/* The wordmark spans the four columns exactly: its size is set so the word is as wide as the grid */
function fitWordmark(mark) {
  mark.innerHTML = [...mark.textContent].map((ch, i) => `<span class="ch" style="--i:${i}">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('');
  const fit = () => {
    const box = mark.parentElement;
    const cs = getComputedStyle(box);
    const room = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    mark.style.fontSize = '100px';
    const w = mark.scrollWidth;
    mark.style.fontSize = `${Math.min(100 * room / w, innerHeight * 0.34).toFixed(1)}px`;
  };
  document.fonts.ready.then(fit);
  fit();
  addEventListener('resize', fit);
}

/* The ball after the name (2026-11-09): the Play Area's yellow ball in sunglasses (claw_machine.py,
   the "cool" face), flat in 2D, and like the eye on x.ai/bot its face turns toward the mouse. The lenses,
   the bridge and the smile are points on the ball's surface; the ball turns (up to about 34° each way)
   and each point is drawn where it then shows, so the face slides toward the mouse and narrows near
   the rim.
   Motion (2026-11-30, smoother): every moving thing is a spring run by the clock, not by frames, so it
   glides the same on a 60 or a 144 Hz screen and one motion can pass into the next without a jump:
   where it looks (yaw, pitch), the glasses pushed up or slid down the nose (lift), each eye closing
   (winkL, winkR), the tilt of the head (roll), a squash and stretch, and how wide it smiles (grin).
   Small acts, one at a time: it pushes its sunglasses up and winks; lets them slide down and looks over
   them; blinks both eyes; spins once around; nods; tilts its head; giggles; looks left and right. One
   act every few seconds while the ball is on screen, a wink whenever the mouse comes onto the ball, a
   spin on a click or tap. All of it also plays with reduced motion (short, small, in place, like the
   hops elsewhere on the site), and so does the easing toward the mouse; only glancing around on its own
   stays off there */
function setupEyes(mark) {
  const svg = mark.querySelector('svg'), fill = mark.querySelector('.cool-fill'), line = mark.querySelector('.cool-line');
  // under the glasses: two eyes, and the arch each closes into. Drawn before the lenses, so the
  // lenses cover them until the glasses move
  const under = (cls) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('class', cls); fill.before(p); return p; };
  const eyes = under('cool-eyes'), shut = under('cool-wink');
  const R = 47, MAX = 0.6, LIFT = 0.36;
  // the face in the model's own measures: u across, v up, both in radii (claw_machine.py, face 'cool')
  const lens = (cu, cv) => {   // a rounded box 0.44 wide, 0.30 high, corners 0.1
    const w = 0.22, h = 0.15, k = 0.1, pts = [];
    [[w - k, h - k, 0], [-w + k, h - k, 90], [-w + k, -h + k, 180], [w - k, -h + k, 270]].forEach(([x, y, a0]) => {
      for (let i = 0; i <= 6; i++) { const a = ((a0 + i * 15) * Math.PI) / 180; pts.push([cu + x + k * Math.cos(a), cv + y + k * Math.sin(a)]); }
    });
    return pts;
  };
  const arc = (cu, cv, r, a0, a1, n = 18) => Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [cu + r * Math.cos(a), cv + r * Math.sin(a)];
  });
  const LENS = [lens(-0.3, 0.2), lens(0.3, 0.2)], BRIDGE = [[-0.12, 0.27], [0.12, 0.27]];
  // the eyes sit where the lenses are; `closed` (0 to 1) flattens one toward a line
  const eye = (cu, closed) => Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * 2 * Math.PI;
    return [cu + 0.125 * Math.cos(a), 0.2 + 0.125 * (1 - closed) * Math.sin(a)];
  });
  const shutEye = (cu) => arc(cu, 0.12, 0.15, 30, 150, 8);   // an eye closed: a little arch
  // the springs: [stiffness, damping ratio]. Below 1 a spring runs a little past its goal and settles
  const S = {};
  const springs = { yaw: [110, 1], pitch: [110, 1], lift: [170, 0.6], winkL: [520, 1], winkR: [520, 1], roll: [150, 0.42], squash: [300, 0.34], grin: [150, 0.75] };
  for (const k in springs) S[k] = { x: 0, v: 0, to: 0, k: springs[k][0], c: 2 * springs[k][1] * Math.sqrt(springs[k][0]) };
  let spin = 0;   // a whole turn added to yaw while it spins (a timed move, not a spring)
  let raf = 0, last = 0, lastMove = 0, busy = false;
  const draw = () => {
    const yaw = S.yaw.x + spin, pitch = S.pitch.x;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    // a point of the face (u across, v up, in radii), `up` higher on the ball, where it shows now
    const at = (up) => ([u, v0]) => {
      const v = v0 + up, x = u * R, y = -v * R, z = R * Math.sqrt(Math.max(0, 1 - u * u - v * v));   // y down, z toward us
      const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;   // turn left / right
      return `${x1.toFixed(2)} ${(y * cp + z1 * sp).toFixed(2)}`;   // turn up / down
    };
    // is this part of the face on the near side of the ball? (while it spins the face goes round the back)
    const near = (u, v) => -u * sy + Math.sqrt(Math.max(0, 1 - u * u - v * v)) * cy > 0.04;
    const path = (pts, up, close, u, v) => (near(u, v + up) ? `M${pts.map(at(up)).join('L')}${close ? 'Z' : ''}` : '');
    const up = LIFT * S.lift.x, g = Math.max(-0.3, Math.min(1.4, S.grin.x));
    fill.setAttribute('d', path(LENS[0], up, true, -0.3, 0.2) + path(LENS[1], up, true, 0.3, 0.2));
    // the bridge moves with the lenses; the smile stays, and opens wider with `grin`
    line.setAttribute('d', path(BRIDGE, up, false, 0, 0.27) + path(arc(0, 0.04 + 0.02 * g, 0.4 + 0.03 * g, 202 - 12 * g, 338 + 12 * g), 0, false, 0, -0.34));
    const one = (cu, w) => (w > 0.6 ? ['', path(shutEye(cu), 0, false, cu, 0.2)] : [path(eye(cu, Math.max(0, w) / 0.6 * 0.8), 0, true, cu, 0.2), '']);
    const [openL, shutL] = one(-0.3, S.winkL.x), [openR, shutR] = one(0.3, S.winkR.x);
    eyes.setAttribute('d', openL + openR);
    shut.setAttribute('d', shutL + shutR);
    // the whole ball: a tilt of the head, and a squash that keeps its foot where it is
    const q = S.squash.x;
    svg.style.transform = Math.abs(S.roll.x) > 0.02 || Math.abs(q) > 0.002 ? `translateY(${(q * 5).toFixed(2)}%) rotate(${S.roll.x.toFixed(2)}deg) scale(${(1 + q * 0.06).toFixed(4)}, ${(1 - q * 0.1).toFixed(4)})` : '';
  };
  let tweens = [];   // timed moves running now: { t0, ms, fn(progress 0..1), done }
  const frame = (now) => {
    raf = 0;
    const dt = Math.min(0.034, (now - (last || now)) / 1000 || 0.016);
    last = now;
    let moving = false;
    for (const k in S) {
      const s = S[k];
      // two half steps keep the stiff springs steady when a frame comes late
      for (let i = 0; i < 2; i++) { s.v += (s.k * (s.to - s.x) - s.c * s.v) * (dt / 2); s.x += s.v * (dt / 2); }
      if (Math.abs(s.to - s.x) > 0.0015 || Math.abs(s.v) > 0.004) moving = true; else { s.x = s.to; s.v = 0; }
    }
    tweens = tweens.filter((tw) => {
      const p = Math.min(1, (now - tw.t0) / tw.ms);
      tw.fn(p);
      if (p >= 1) { tw.done(); return false; }
      return true;
    });
    draw();
    if (moving || tweens.length) raf = requestAnimationFrame(frame); else last = 0;
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const set = (to) => { for (const k in to) S[k].to = to[k]; wake(); };
  const tween = (ms, fn) => new Promise((done) => { tweens.push({ t0: performance.now(), ms, fn, done }); wake(); });
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const lookAt = (px, py) => {
    const r = svg.getBoundingClientRect();
    const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height / 2);
    set({ yaw: MAX * Math.tanh(dx / 320), pitch: MAX * Math.tanh(dy / 260) });
  };
  draw();
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    lastMove = performance.now();
    if (!busy || !busy.look) lookAt(e.clientX, e.clientY);   // an act that turns the head keeps it for its moment
  }, { passive: true });
  // the mouse leaves the window: look ahead again
  document.addEventListener('mouseleave', () => set({ yaw: 0, pitch: 0 }));
  // no mouse for a while (or none at all): glance somewhere, then back (not with reduced motion)
  const glance = () => setTimeout(() => {
    if (!busy && performance.now() - lastMove > 4000 && !document.hidden) {
      const [y, p] = Math.random() < 0.35 ? [0, 0] : [(Math.random() * 2 - 1) * MAX * 0.8, (Math.random() * 2 - 1) * MAX * 0.5];
      set({ yaw: y, pitch: p });
    }
    glance();
  }, 1800 + Math.random() * 2600);
  if (!STILL) glance();
  // the small acts, one at a time. `look`: the act turns the head itself, so the mouse waits
  const act = (play, look = false) => async () => {
    if (busy) return;
    busy = { look };
    const back = { yaw: S.yaw.to, pitch: S.pitch.to };
    await play();
    if (look) set(back);
    busy = false;
  };
  const acts = {
    // glasses up, a wink and a grin, glasses down
    peek: act(async () => {
      set({ lift: 1 }); await wait(430);
      set({ winkR: 1, grin: 1 }); await wait(480);
      set({ winkR: 0 }); await wait(280);
      set({ lift: 0, grin: 0 }); await wait(420);
    }),
    // the glasses slide down the nose and it looks over them, left then right
    over: act(async () => {
      set({ lift: -0.55, pitch: 0.16, yaw: 0 }); await wait(520);
      set({ yaw: -0.3 }); await wait(420);
      set({ yaw: 0.3 }); await wait(480);
      set({ yaw: 0 }); await wait(260);
      set({ lift: 0, pitch: 0 }); await wait(420);
    }, true),
    // glasses up, two blinks, glasses down
    blink: act(async () => {
      set({ lift: 1 }); await wait(420);
      for (let i = 0; i < 2; i++) { set({ winkL: 1, winkR: 1 }); await wait(150); set({ winkL: 0, winkR: 0 }); await wait(230); }
      set({ lift: 0 }); await wait(400);
    }),
    // once around: the face slides off one side and comes back from the other
    spin: act(async () => {
      set({ squash: 0.5 }); await wait(140);
      set({ squash: -0.3 });
      await tween(880, (p) => { spin = 2 * Math.PI * (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2); });
      spin = 0;
      set({ squash: 0, grin: 1 }); await wait(520);
      set({ grin: 0 }); await wait(260);
    }),
    // two nods
    nod: act(async () => {
      for (let i = 0; i < 2; i++) { set({ pitch: MAX * 0.7 }); await wait(210); set({ pitch: -MAX * 0.2 }); await wait(210); }
      await wait(120);
    }, true),
    // a tilt of the head, one way and the other
    tilt: act(async () => {
      set({ roll: -17 }); await wait(360);
      set({ roll: 13 }); await wait(380);
      set({ roll: 0 }); await wait(420);
    }),
    // a giggle: three little squashes and a wide smile
    giggle: act(async () => {
      set({ grin: 1.2 });
      for (let i = 0; i < 3; i++) { set({ squash: 0.75 }); await wait(120); set({ squash: 0 }); await wait(150); }
      await wait(260);
      set({ grin: 0 }); await wait(300);
    }),
    // a look to one side, then the other
    look: act(async () => {
      set({ yaw: -MAX * 0.85, pitch: 0 }); await wait(520);
      set({ yaw: MAX * 0.85 }); await wait(620);
      await wait(120);
    }, true),
  };
  mark.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') acts.peek(); });
  mark.addEventListener('click', () => acts.spin());
  const onScreen = () => { const r = svg.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; };
  // one act now and then, never the same twice in a row; the first is the wink
  const names = Object.keys(acts);
  let lastAct = '';
  const sometimes = (first) => setTimeout(() => {
    if (!document.hidden && onScreen() && !busy) {
      let name = 'peek';
      if (!first) do { name = names[Math.floor(Math.random() * names.length)]; } while (name === lastAct);
      lastAct = name;
      acts[name]();
    }
    sometimes(false);
  }, first ? 2400 : 4200 + Math.random() * 3600);
  sometimes(true);
  mark.__acts = acts;   // for checking by hand: document.getElementById('eyes-mark').__acts.spin()
}
/* ============ Work: GALLERY (D1 big pictures, six works) and INDEX (a table of every work) ============ */
function setupWork() {
  const gallery = document.getElementById('gallery-view');
  const index = document.getElementById('index-view');
  const views = document.getElementById('views');

  // GALLERY: six works, rows of two cards (2 columns each, 3:2), then one wide card across the four columns
  // (21:9), and again: a big and a small card never share a row, so none reads as
  // the other's sidekick, the first row's names show on the first screen, and the pace changes
  // (it was 1 + 3 columns, then 3 + 1; then all 2 + 2, which read as flat)
  const ar = { 2: 3 / 2, 4: 21 / 9 };   // the picture's proportions for a 2-column and a 4-column card
  // `coverWhole` (data.js): no zoom on the picture, so its full height shows (only its sides are cut)
  const card = (p, span, start, d) => `
    <a class="card work-in" style="--start:${start};--span:${span};--ar:${ar[span].toFixed(4)};--d:${d}s" href="${projectUrl(p, 'gallery')}" data-slug="${p.slug}">
      <div class="card-media${p.coverWhole ? ' whole' : ' parallax'}"><img src="${coverOf(p)}" srcset="${coverSrcset(p)}" sizes="(max-width: 720px) 100vw, ${span * 24}vw" width="${coverItem(p)?.w || 1600}" height="${coverItem(p)?.h || 1000}" alt="" decoding="async"></div>
      <p class="card-title">${esc(p.title)}</p>
      ${tagsHtml(p.tags, p.field)}
    </a>`;
  const list = galleryWorks();
  let html = '';
  list.forEach((p, i) => {
    const k = i % 3;   // 0, 1: the pair; 2: the wide one
    html += k === 2 ? card(p, 4, 1, 0) : card(p, 2, k ? 3 : 1, k * 0.12);
  });
  gallery.innerHTML = html;
  setupHoverVideos(gallery);

  // INDEX: every work in a table on the grid: № and name over columns 1–2, disciplines in
  // column 3, the year at the end of column 4. The name is the link; the whole row opens it
  index.innerHTML = `
    <div class="index-row index-head" role="row">
      <span class="mono" role="columnheader">${t('index.work', '№ · WORK')}</span><span class="mono" role="columnheader">${t('index.disc', 'DISCIPLINES')}</span><span class="mono yr" role="columnheader">${t('index.year', 'YEAR')}</span>
    </div>
    ${ORDER.map((p) => `<div class="index-row" role="row" data-href="${projectUrl(p, 'index')}">
      <span class="i-name" role="cell"><span class="no">${numberOf(p)}</span><a href="${projectUrl(p, 'index')}">${esc(p.title)}</a></span>
      <span class="i-tags" role="cell">${tagsHtml(p.tags, p.field)}</span>
      <span class="yr" role="cell">${p.year}</span>
    </div>`).join('')}`;
  index.querySelectorAll('.index-row[data-href]').forEach((row) => row.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('a')) return;
    row.querySelector('a').click();
  }));

  // GALLERY / INDEX, remembered for the visit
  const show = (v) => {
    views.querySelectorAll('.btn-secondary').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.view === v)));
    gallery.hidden = v !== 'gallery';
    index.hidden = v !== 'index';
    try { sessionStorage.setItem('d4-view', v); } catch (e) {}
  };
  views.addEventListener('click', (e) => {
    const b = e.target.closest('.btn-secondary');
    if (b) show(b.dataset.view);
  });
  // INDEX is hidden for now (the switch in work.html has `hidden`): GALLERY always shows. To bring it
  // back, take `hidden` off #views and show the saved view here
  show('gallery');
}

/* A toy picture's outline: the convex hull of its opaque pixels, in px around its centre, for its
   collision shape (the toy box and the claw machine) */
function toyOutline(img, w, h) {
  const S = 72, k = S / Math.max(img.naturalWidth, img.naturalHeight);
  const cw = Math.max(2, Math.round(img.naturalWidth * k)), ch = Math.max(2, Math.round(img.naturalHeight * k));
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, cw, ch);
  let data = null;
  try { data = g.getImageData(0, 0, cw, ch).data; } catch (e) { data = null; }
  const pts = [];
  if (data) {
    for (let y = 0; y < ch; y++) {
      let a = -1, b = -1;
      for (let x = 0; x < cw; x++) if (data[(y * cw + x) * 4 + 3] > 80) { if (a < 0) a = x; b = x; }
      if (a >= 0) pts.push([a, y], [b + 1, y], [a, y + 1], [b + 1, y + 1]);
    }
  }
  if (pts.length < 3) return [{ x: -w / 2, y: -h / 2 }, { x: w / 2, y: -h / 2 }, { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 }];
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  pts.forEach((p) => { while (lower.length > 1 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); });
  [...pts].reverse().forEach((p) => { while (upper.length > 1 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); });
  return lower.slice(0, -1).concat(upper.slice(0, -1)).map(([x, y]) => ({ x: (x / cw - 0.5) * w, y: (y / ch - 0.5) * h }));
}

/* ============ Home: the toy box (D3) ============
   One screen, no scrolling. Physics by Matter.js: each toy's collision shape is the convex
   outline of its own picture, so toys touch where they look like they touch, stack and stop.
   They fall in when the capsule opens. Toys are only for play: grab, throw, shake. */
function setupToyBox(box) {
  const layer = box.querySelector('#toys');
  const rand = seeded('toy-box');
  const M = window.Matter;
  let W = box.clientWidth, H = box.clientHeight;
  const unit = () => Math.max(0.55, Math.min(1, W / 1440, H / 900));

  const outline = toyOutline;

  const toys = ORDER.map((p) => {
    const img = new Image();
    img.className = 'toy';
    img.alt = '';
    img.draggable = false;
    img.style.visibility = 'hidden';
    img.src = toyOf(p);
    layer.append(img);
    return { p, img, base: 100 + rand() * 50, body: null, off: { x: 0, y: 0 }, w: 0, h: 0 };
  });
  const loaded = Promise.all(toys.map((t) => (t.img.complete ? Promise.resolve() : new Promise((r) => { t.img.onload = r; t.img.onerror = r; }))));
  const sizeOf = (t) => {
    const k = (t.base * unit()) / Math.max(t.img.naturalWidth || 1, t.img.naturalHeight || 1);
    t.w = (t.img.naturalWidth || 100) * k;
    t.h = (t.img.naturalHeight || 100) * k;
    t.img.style.width = `${t.w}px`;
  };
  // no physics library (offline): the toys simply sit along the floor
  if (!M) {
    return async () => {
      await loaded;
      toys.forEach((t, i) => {
        sizeOf(t);
        t.img.style.transform = `translate(${(i / toys.length) * (W - t.w)}px, ${H - t.h - 10}px)`;
        t.img.style.visibility = '';
      });
    };
  }

  const { Engine, Bodies, Body, Composite, Mouse, MouseConstraint, Query, Sleeping, Vertices, Events } = M;
  const engine = Engine.create({ enableSleeping: true });
  engine.gravity.y = 1.15;
  engine.positionIterations = 10;
  engine.velocityIterations = 8;
  const T = 400;
  const walls = {
    floor: Bodies.rectangle(W / 2, H + T / 2, W * 4, T, { isStatic: true }),
    left: Bodies.rectangle(-T / 2, H / 2 - 2000, T, H + 6000, { isStatic: true }),
    right: Bodies.rectangle(W + T / 2, H / 2 - 2000, T, H + 6000, { isStatic: true }),
    lid: Bodies.rectangle(W / 2, -3000, W * 4, T, { isStatic: true }),
  };
  Composite.add(engine.world, Object.values(walls));
  addEventListener('resize', () => {
    W = box.clientWidth;
    H = box.clientHeight;
    Body.setPosition(walls.floor, { x: W / 2, y: H + T / 2 });
    Body.setPosition(walls.left, { x: -T / 2, y: H / 2 - 2000 });
    Body.setPosition(walls.right, { x: W + T / 2, y: H / 2 - 2000 });
    toys.forEach((t) => t.body && Sleeping.set(t.body, false));
  });

  // grab, carry, throw; the wheel is left to the page
  const mouse = Mouse.create(box);
  mouse.pixelRatio = 1;
  ['wheel', 'mousewheel', 'DOMMouseScroll'].forEach((n) => box.removeEventListener(n, mouse.mousewheel));
  const grab = MouseConstraint.create(engine, { mouse, constraint: { stiffness: 0.18, damping: 0.08, render: { visible: false } } });
  Composite.add(engine.world, grab);
  const bodies = () => toys.map((t) => t.body).filter(Boolean);
  if (TOUCH) {
    box.removeEventListener('touchstart', mouse.mousedown);
    box.removeEventListener('touchmove', mouse.mousemove);
    box.removeEventListener('touchend', mouse.mouseup);
    let held = false;
    box.addEventListener('touchstart', (e) => {
      const r = box.getBoundingClientRect(), t = e.touches[0];
      if (!Query.point(bodies(), { x: t.clientX - r.left, y: t.clientY - r.top }).length) return;
      held = true;
      mouse.mousedown(e);
    }, { passive: false });
    box.addEventListener('touchmove', (e) => { if (held) mouse.mousemove(e); }, { passive: false });
    box.addEventListener('touchend', (e) => { if (held) { held = false; mouse.mouseup(e); } }, { passive: false });
  }

  const build = (t) => {
    sizeOf(t);
    const verts = outline(t.img, t.w, t.h);
    t.off = Vertices.centre(verts);
    t.body = Bodies.fromVertices(0, 0, [verts], {
      friction: 0.6, frictionStatic: 0.9, frictionAir: 0.012, restitution: 0.25, density: 0.0016, sleepThreshold: 40,
    }, true);
    t.body.plugin.toy = t;
  };
  const drop = async () => {
    await loaded;
    toys.forEach((t, i) => {
      build(t);
      Body.setPosition(t.body, { x: W * (0.08 + rand() * 0.84), y: -100 - i * 80 });
      Body.setAngle(t.body, (rand() - 0.5) * 1.2);
      Body.setVelocity(t.body, { x: (rand() - 0.5) * 4, y: 0 });
      Composite.add(engine.world, t.body);
      t.img.style.visibility = '';
    });
  };

  // a fixed step keeps the stacking steady whatever the screen's frame rate
  const STEP = 1000 / 60;
  let acc = 0, prev = 0;
  const tick = (now) => {
    requestAnimationFrame(tick);
    if (document.hidden) { prev = now; return; }
    acc += Math.min(100, prev ? now - prev : STEP);
    prev = now;
    while (acc >= STEP) { Engine.update(engine, STEP); acc -= STEP; }
    toys.forEach((t) => {
      const b = t.body;
      if (!b) return;
      const c = Math.cos(b.angle), s = Math.sin(b.angle);
      const x = b.position.x - (t.off.x * c - t.off.y * s);
      const y = b.position.y - (t.off.x * s + t.off.y * c);
      t.img.style.transform = `translate(${(x - t.w / 2).toFixed(1)}px, ${(y - t.h / 2).toFixed(1)}px) rotate(${b.angle.toFixed(4)}rad)`;
    });
  };
  requestAnimationFrame(tick);

  // a toy being carried lifts above the others
  Events.on(grab, 'startdrag', (e) => {
    const t = e.body.plugin.toy;
    if (t) { t.img.classList.add('is-held'); layer.append(t.img); }
  });
  Events.on(grab, 'enddrag', (e) => {
    e.body.plugin.toy?.img.classList.remove('is-held');
  });
  // the way out (VIEW ALL MY WORK) and SHAKE keep their presses to themselves (Matter's mouse
  // would otherwise cancel a tap on a phone)
  box.querySelectorAll('#go-work, #shake').forEach((el) => {
    ['mousedown', 'touchstart'].forEach((n) => el.addEventListener(n, (e) => e.stopPropagation(), { passive: true }));
  });

  // shake the box: everything jumps
  document.getElementById('shake')?.addEventListener('click', () => {
    toys.forEach((t) => {
      if (!t.body) return;
      Sleeping.set(t.body, false);
      Body.setVelocity(t.body, { x: (rand() - 0.5) * 22, y: -(12 + rand() * 14) });
      Body.setAngularVelocity(t.body, (rand() - 0.5) * 0.4);
    });
  });
  return drop;
}

/* ============ Project (Figma "GRID SYSTEM") ============
   The cover across the four columns, the name, the tags, then rows on the grid. Every cell
   starts on a column and spans whole columns:
   - a picture's width follows its shape: tall ones take 1 column, square-ish 2, wide 3,
     very wide 4 (`big` always 4);
   - the first paragraph sits in columns 3–4 beside the first picture (Figma row 1); later
     paragraphs take one half and the next picture the other half, alternating sides; a
     single one-column picture keeps to the outer column, away from the words (Figma row 3);
   - pictures fill rows of four; the widest sets the row's height, the others fill it.
     Pictures whose heights are far apart start a new row, and the columns left over stay
     empty, where the work's own seed puts them (Figma rows 4 and 5);
   - `pairs` always share a row, `sequence` takes turns in one frame across the four columns. */
function renderProject(root) {
  const p = bySlug(new URLSearchParams(location.search).get('p'));
  if (!p) {
    root.innerHTML = `<div class="g"><p class="p-missing">${t('project.missing', 'There is no project at this address.')} <a href="work.html">${t('project.seeAll', 'See all work →')}</a></p></div>`;
    return;
  }
  document.title = LANG === 'zh' ? `${p.title} — Zihe Wang，UI 设计师` : `${p.title} — Zihe Wang, UI Designer`;
  const kind = (p.subtitle || p.tags.join(', ')).split('|')[0].trim();
  document.querySelector('meta[name="description"]')?.setAttribute('content', LANG === 'zh'
    ? `${p.title}：${kind}，${p.year}。UI 设计师 Zihe Wang 的作品。`
    : `${p.title}: ${kind}, ${p.year}. A project by Zihe Wang, UI Designer.`);
  // the bar at the top: the work's name (cut short with … when there is no room), its № and year
  const navName = document.getElementById('p-nav-name');
  if (navName) {
    navName.innerHTML = `<span class="p-nav-title">${esc(p.title)}</span><span class="p-nav-meta">№ ${numberOf(p)} · ${p.year}</span>`;
    navName.hidden = false;
  }
  const media = mediaOf(p);
  const altOf = (m) => {
    const n = (m.idx ?? media.indexOf(m)) + 1;
    return LANG === 'zh'
      ? `${p.title}，${m.type === 'video' ? '视频' : '图片'} ${n} / ${media.length}`
      : `${p.title}, ${m.type === 'video' ? 'film' : 'image'} ${n} of ${media.length}`;
  };
  const heroIdx = p.hero || 0;
  const hero = media[heroIdx];
  const seq = (p.sequence || []).map((i) => media[i]).filter(Boolean);
  const bigSet = new Set(p.big || []);
  const paired = new Map((p.pairs || []).flatMap(([a, b]) => [[a, b], [b, a]]));
  const swaps = p.swaps || [];
  const skip = new Set([heroIdx, ...(p.sequence || []), ...(p.hide || []), ...swaps.flatMap((g) => g.slice(1))]);
  const rest = [];
  media.forEach((m, i) => {
    if (skip.has(i)) return;
    const g = swaps.find((s) => s[0] === i);
    // `frame`: the cell takes the shape of the part of the film that is shown
    const f = p.frame?.[i];
    const sized = f ? { w: Math.round(m.w * f[2]), h: Math.round(m.h * f[3]), frame: f } : {};
    rest.push({ ...m, ...sized, idx: i, swap: g ? g.map((k) => media[k]).filter(Boolean) : null });
  });
  // `same`: groups shown at exactly one size; every member takes the first one's proportions
  // (its own picture is cropped to match), so e.g. two phone mockups come out identical
  (p.same || []).forEach(([first, ...others]) => {
    const a = rest.find((x) => x.idx === first);
    if (a) others.forEach((k) => { const b = rest.find((x) => x.idx === k); if (b) b.w = Math.round(b.h * a.w / a.h); });
  });
  const rand = seeded(p.slug);

  // a cell n columns wide is n × 345 + (n − 1) × 12 Figma px
  const widthOf = (n) => n * 345 + (n - 1) * 12;
  const ratio = (m) => m.w / m.h;
  const spanOf = (m) => {
    if (bigSet.has(m.idx)) return 4;
    const r = ratio(m);
    return r < 0.8 ? 1 : r < 1.45 ? 2 : r < 2.2 ? 3 : 4;
  };
  const heightOf = (m, n) => widthOf(n) / ratio(m);
  // `together`: pictures that share one row of their own at one size
  const groupOf = new Map((p.together || []).flatMap((g) => g.map((i) => [i, g])));
  // `withWords`: pictures that share the row of the words beside the first of them
  const wordsGroup = new Map((p.withWords || []).flatMap((g) => g.map((i) => [i, g])));
  const bound = (m) => bigSet.has(m.idx) || paired.has(m.idx) || groupOf.has(m.idx)
    || (wordsGroup.has(m.idx) && wordsGroup.get(m.idx)[0] !== m.idx);
  const rows = [];

  // free columns in a row of pictures go where the seed puts them
  const place = (cells) => {
    if (cells.every((c) => c.start)) return;   // already placed on purpose
    const free = 4 - cells.reduce((s, c) => s + c.span, 0);
    const gaps = new Array(cells.length + 1).fill(0);
    for (let k = 0; k < free; k++) gaps[Math.floor(rand() * gaps.length)] += 1;
    let col = 1;
    cells.forEach((c, k) => { col += gaps[k]; c.start = col; col += c.span; });
  };
  // Words never stand alone on a row: every block of text shares its row with a picture.
  // The pictures that carry words ("anchors") are any that are neither `big` nor in a fixed pair;
  // the paragraphs are spread evenly over them, the first one beside the first picture (Figma
  // row 1). With fewer such pictures than paragraphs, neighbouring paragraphs share one picture;
  // a work with no picture besides its cover puts the cover itself beside the words.
  // a work with `sections` is laid out by hand further down: its pictures leave this builder
  const pool = new Map(rest.map((m) => [m.idx, m]));
  if (p.sections) rest.length = 0;
  const paras = p.sections ? [] : [...(p.text || [p.intro, p.detail].filter(Boolean))];
  let heroInRow = false;
  let cands = rest.filter((m) => !bound(m));
  if (paras.length && !cands.length && hero) {
    heroInRow = true;
    const h = { ...hero, idx: heroIdx, swap: null };
    rest.unshift(h);
    cands = [h];
  }
  const nG = Math.min(paras.length, cands.length);
  const anchors = new Map();   // picture -> the paragraphs beside it
  // `words` names the picture each paragraph sits beside; without it they are spread evenly
  const chosen = (p.words || []).map((i) => cands.find((x) => x.idx === i));
  if (p.words && paras.every((_, g) => chosen[g])) paras.forEach((t, g) => anchors.set(chosen[g], [...(anchors.get(chosen[g]) || []), t]));
  else for (let g = 0; g < nG; g++) {
    const words = paras.slice(Math.round((g * paras.length) / nG), Math.round(((g + 1) * paras.length) / nG));
    anchors.set(cands[nG === 1 ? 0 : Math.round((g * (cands.length - 1)) / (nG - 1))], words);
  }
  let side = 'right';   // the half the next words take
  const textRow = (m, first) => {
    // the words take one column (column 4, or column 1 on the next text row); the pictures take up
    // to the other three: the picture that carries the words at its widest width up to three
    // columns, then, while columns are left, the pictures after it that fit
    const words = anchors.get(m);
    const at = rest.indexOf(m);
    rest.splice(at, 1);
    const widest = (x, room) => Math.max(0, ...choicesOf(x).filter((s) => s <= room));
    if (wordsGroup.has(m.idx)) {
      // a `withWords` group: all its pictures beside the words, one size each, at the outer edge
      const members = [m, ...wordsGroup.get(m.idx).slice(1).map((i) => rest.find((x) => x.idx === i)).filter(Boolean)];
      members.slice(1).forEach((x) => rest.splice(rest.indexOf(x), 1));
      const span = Math.max(1, Math.floor(3 / members.length));
      const pics = members.map((x) => ({ kind: 'pic', m: x, span, dom: true, r: ratio(members[0]) }));
      const used = span * pics.length;
      let col = side === 'right' ? 1 : 5 - used;
      pics.forEach((c) => { c.start = col; col += c.span; });
      rows.push({ pics: false, cells: [...pics, { kind: 'text', words, first, start: side === 'right' ? 4 : 1, span: 1 }] });
      side = side === 'right' ? 'left' : 'right';
      return;
    }
    const pics = [{ kind: 'pic', m, span: widest(m, 3) || 1, dom: true }];
    let used = pics[0].span;
    while (used < 3) {
      const nb = rest[at];
      if (!nb || bound(nb) || anchors.has(nb)) break;
      const s = widest(nb, 3 - used);
      if (!s) break;
      const h0 = heightOf(m, pics[0].span), h = heightOf(nb, s);
      if (h / h0 > 1.5 || h0 / h > 1.5) break;   // too different a height to stand side by side
      rest.splice(at, 1);
      pics.push({ kind: 'pic', m: nb, span: s, dom: true });
      used += s;
    }
    // the pictures keep to the outer edge, away from the words (Figma row 3)
    let col = side === 'right' ? 1 : 5 - used;
    pics.forEach((c) => { c.start = col; col += c.span; });
    const cells = [...pics, { kind: 'text', words, first, start: side === 'right' ? 4 : 1, span: 1 }];
    side = side === 'right' ? 'left' : 'right';
    rows.push({ pics: false, cells });
  };
  // the widths a picture may take: tall 1; square-ish 2; wide 2 or 3; very wide 4 or 3
  const choicesOf = (m) => {
    if (bigSet.has(m.idx)) return [4];
    const r = ratio(m);
    return r < 0.8 ? [1] : r < 1.45 ? [2] : r < 2.2 ? [2, 3] : [4, 3];
  };
  // pictures share a row only if their heights at those widths are close (little cropping)
  const fits = (cells) => {
    const hs = cells.map((c) => heightOf(c.m, c.span));
    return Math.max(...hs) / Math.min(...hs) <= 1.5;
  };
  const picRow = () => {
    let cells = null;
    const m0 = rest[0];
    const partner = paired.get(m0.idx) === rest[1]?.idx ? rest[1] : null;
    if (bigSet.has(m0.idx)) cells = [{ m: m0, span: 4 }];
    else if (groupOf.has(m0.idx)) {
      // a `together` group: one column each at one size; three sit in columns 1, 2 and 4, leaving
      // one column empty between them; two take two columns each; four fill the row
      const members = groupOf.get(m0.idx).map((i) => rest.find((x) => x.idx === i)).filter(Boolean);
      const starts = { 1: [1], 2: [1, 3], 3: [1, 2, 4], 4: [1, 2, 3, 4] }[members.length] || members.map((_, k) => k + 1);
      const span = members.length === 2 ? 2 : 1;
      // every cell takes the first one's shape, so all come out exactly one size
      cells = members.map((m, k) => ({ m, span, start: starts[k], dom: true, r: ratio(members[0]) }));
    }
    else if (partner) {
      // a fixed pair fills the row: 2 + 2, or 1 + 3 / 3 + 1 if their shapes ask for it; two tall
      // ones (phones) take one column each, in columns 1 and 3 (Figma "code for fun" frame)
      const a = choicesOf(m0), b = choicesOf(partner);
      if (a.length === 1 && a[0] === 1 && b.length === 1 && b[0] === 1) {
        cells = [{ m: m0, span: 1, start: 1 }, { m: partner, span: 1, start: 3 }];
      } else {
        const s = a.find((x) => b.includes(4 - x)) ?? 2;
        cells = [{ m: m0, span: s }, { m: partner, span: 4 - s }];
      }
    } else {
      // fill the four columns exactly with the next one to four pictures, if their shapes allow
      // (two pictures preferred, then three, one, four); now and then a wide picture stands
      // alone in three columns and leaves one column empty, where the seed puts it
      const look = [];
      for (let k = 0; k < 4 && k < rest.length; k++) {
        if (bigSet.has(rest[k].idx) || paired.has(rest[k].idx) || anchors.has(rest[k])) break;   // a picture that carries words waits for its own row
        look.push(rest[k]);
      }
      const found = [];
      const walk = (k, picked, sum) => {
        if (sum === 4 && picked.length) { if (fits(picked)) found.push(picked); return; }
        if (k >= look.length || sum > 4) return;
        choicesOf(look[k]).forEach((s) => walk(k + 1, [...picked, { m: look[k], span: s }], sum + s));
      };
      walk(0, [], 0);
      const rank = { 2: 0, 3: 1, 1: 2, 4: 3 };
      found.sort((x, y) => rank[x.length] - rank[y.length]);
      const best = found.filter((f) => f.length === found[0]?.length);
      const alone = choicesOf(m0).includes(3) && rand() < 0.18;
      if (best.length && !alone) cells = best[Math.floor(rand() * best.length)];
      else cells = [{ m: m0, span: Math.max(...choicesOf(m0).filter((s) => s < 4), Math.min(...choicesOf(m0))) }];
    }
    cells.forEach((c) => { c.kind = 'pic'; rest.splice(rest.indexOf(c.m), 1); });
    let dom = cells[0];
    cells.forEach((c) => { if (c.span > dom.span) dom = c; });
    dom.dom = true;
    place(cells);
    rows.push({ pics: true, cells });
  };

  // Runs of free pictures (between words, big pictures and fixed pairs) are laid out by Flickr's
  // justified-layout (github.com/flickr/justified-layout, loaded in project.html): it decides how
  // many pictures share a row and how tall the row is so that each row fills the width at an even
  // height. Its rows are then snapped to the four columns: each picture gets whole columns in
  // proportion to its width in the row, the widest one sets the row's height, and every picture
  // fills its cell, cropped a little at the edges where its shape and the cell differ.
  const JL = (() => { try { return typeof window.require === 'function' ? window.require('justified-layout') : null; } catch (e) { return null; } })();
  // every way to give n pictures whole columns that add up to `total`
  const splits = (n, total) => {
    if (n === 1) return total >= 1 ? [[total]] : [];
    const out = [];
    for (let s = 1; s <= total - (n - 1); s++) splits(n - 1, total - s).forEach((t) => out.push([s, ...t]));
    return out;
  };
  // how much a picture is cropped in a cell of the given width and height (0 = not at all)
  const cropOf = (m, w, h) => { const a = w / h, r = ratio(m); return 1 - Math.min(a / r, r / a); };
  const snapRow = (its) => {
    const n = its.length;
    // try every split of the columns (all four first, then fewer, leaving some empty) and the row
    // height between the pictures' own heights; keep the one that crops least, with a small
    // preference for filling the row and for staying close to the layout's proportions
    let best = null;
    for (let want = 4; want >= n; want--) {
      splits(n, want).forEach((spans) => {
        const hs = spans.map((s, i) => widthOf(s) / ratio(its[i].m));
        const h = Math.sqrt(Math.min(...hs) * Math.max(...hs));
        const crop = Math.max(...spans.map((s, i) => cropOf(its[i].m, widthOf(s), h)));
        const total = its.reduce((a, x) => a + x.b.width, 0);
        const drift = spans.reduce((a, s, i) => a + Math.abs(s / want - its[i].b.width / total), 0);
        // rows taller than about 700 Figma px (a lone wide picture across all four columns) get
        // heavy; they pay for it, so such a picture takes three columns instead
        const tall = Math.max(0, h - 700) / 700;
        const score = crop + 0.06 * (4 - want) + 0.02 * drift + tall;
        if (!best || score < best.score) best = { spans, h, crop, score };
      });
    }
    // still cropping more than 30%: split the row in two and try again
    if (best.crop > 0.3 && n > 1) {
      const half = Math.ceil(n / 2);
      snapRow(its.slice(0, half));
      snapRow(its.slice(half));
      return;
    }
    const cells = its.map((x, i) => ({ kind: 'pic', m: x.m, span: best.spans[i] }));
    let dom = cells[0];
    cells.forEach((c) => { if (c.span > dom.span) dom = c; });
    dom.dom = true;
    dom.r = widthOf(dom.span) / best.h;   // the row's height; the others fill it
    place(cells);
    rows.push({ pics: true, cells });
  };
  const justifyRun = (run) => {
    const res = JL(run.map((m) => ratio(m)), { containerWidth: 1416, containerPadding: 0, boxSpacing: 12, targetRowHeight: 430, targetRowHeightTolerance: 0.25, showWidows: true });
    const byTop = new Map();
    res.boxes.forEach((b, i) => {
      const k = Math.round(b.top);
      if (!byTop.has(k)) byTop.set(k, []);
      byTop.get(k).push({ b, m: run[i] });
    });
    // more than four in a row (very tall pictures) are split into rows of four
    [...byTop.values()].forEach((its) => { for (let s = 0; s < its.length; s += 4) snapRow(its.slice(s, s + 4)); });
  };

  // the first words beside the first picture that can carry them, then the gallery in order;
  // each picture that carries words opens its own row of words
  if (anchors.size) textRow([...anchors.keys()][0], true);
  if (seq.length && !p.sections) rows.push({ pics: true, cells: [{ kind: 'seq', m: seq[0], start: 1, span: 4, dom: true }] });
  while (rest.length) {
    if (anchors.has(rest[0])) { textRow(rest[0], false); continue; }
    // big pictures and fixed pairs keep their own rows; without the layout library (offline) the
    // older row builder takes over
    if (!JL || bound(rest[0])) { picRow(); continue; }
    const run = [];
    while (rest.length && !anchors.has(rest[0]) && !bound(rest[0])) run.push(rest.shift());
    justifyRun(run);
  }

  // Pictures that share a row are always exactly one height, whatever built the row: the row's
  // height comes from its main picture (or, beside words, sits between the pictures' own heights)
  // and every picture fills it, cropped a little at the edges. CSS sets that height from the row's
  // own width (.p-row.same, --hr), so it stays exact at every window size
  rows.forEach((row) => {
    const pics = row.cells.filter((c) => c.kind === 'pic');
    if (pics.length < 2) return;
    const hOf = (c) => widthOf(c.span) / (c.r || ratio(c.m));
    const doms = pics.filter((c) => c.dom);
    const hs = pics.map(hOf);
    const h = doms.length === 1 ? hOf(doms[0]) : Math.sqrt(Math.min(...hs) * Math.max(...hs));
    pics.forEach((c) => { c.r = widthOf(c.span) / h; });
    row.hr = widthOf(1) / h;   // one column's shape at the row's height
  });

  const r4 = (m) => (m.w / m.h).toFixed(4);
  const cellHtml = (c, i) => {
    const mspan = c.kind === 'text' || c.span > 1 ? 2 : 1;   // on a phone: 1 or 2 of 2 columns
    // --r: the cell's shape on a computer (a justified row may crop); --rn: the picture's own shape (phones)
    const style = `--start:${c.start};--span:${c.span};--mspan:${mspan}${c.m ? `;--r:${c.r ? c.r.toFixed(4) : r4(c.m)};--rn:${r4(c.m)}` : ''};--d:${(i * 0.08).toFixed(2)}s`;
    if (c.kind === 'text') return `<div class="p-words reveal" style="${style}">${c.words.map((t, k) => `<p class="p-text${c.first && !k ? ' first' : ''}">${esc(t)}</p>`).join('')}</div>`;
    const cls = ['cell', 'work-in', c.dom && 'dom', c.fill && 'fill', c.span === 4 && 'span4', mspan === 1 && 'm1', c.kind === 'seq' && 'seq', c.m.swap && 'swap'].filter(Boolean).join(' ');
    const frames = c.kind === 'seq' ? seq : c.m.swap;
    const inner = frames
      ? frames.map((m, k) => `<img src="${m.src}" alt="${esc(altOf(m))}" loading="lazy" decoding="async">`).join('')
      : mediaHtml(c.m, { alt: altOf(c.m) });
    return `<figure class="${cls}" style="${style}"><div class="wipe">${inner}</div></figure>`;
  };
  // `sections` (the GALLERY works), laid out after Figma "GRID SYSTEM" (2026-11-09): rows of pictures
  // across the four columns, never more than two in a row, and the words in a row of their own: a pull
  // quote over columns 1–2, the detail over columns 3–4. Each section shows its first row of pictures, then its words, then the rest of its
  // pictures, in ones and twos (rowsOf below: only a landscape picture may stand alone).
  //   alone (landscape only): all four columns, in its own shape
  //   two of a like shape: two columns each, at one height (each cut a little to it)
  //   two of very different shapes: side by side at one height in their own shapes, nothing cut
  // `captions` (data.js, by picture): a line under its row, under the picture it belongs to
  const sectionsHtml = () => {
    let n = 0;
    // the caption of a row: its first captioned picture's, under that picture. `each` (a pair of two like
    // shapes): every captioned picture gets its own, under itself, side by side (2026-11-29, Mercer Labs:
    // the side wall and the subway each say how they were made)
    const capOf = (ms, at, each) => {
      const ks = ms.map((m, k) => (m !== 'seq' && p.captions?.[m.idx] !== undefined ? k : -1)).filter((k) => k >= 0);
      return (each ? ks : ks.slice(0, 1)).map((k) => `<p class="p-cap reveal" style="--cc:${at(k)}">${esc(p.captions[ms[k].idx])}</p>`).join('');
    };
    const rowOf = (ms) => {
      if (ms.length === 1) {
        const m = ms[0] === 'seq' ? seq[0] : ms[0];
        const wide = ratio(m) >= 1.2;
        const col = wide ? '1 / -1' : '2 / span 2';
        const cell = cellHtml({ kind: ms[0] === 'seq' ? 'seq' : 'pic', m, span: 4, dom: true }, 0);
        return `<div class="pf-row" style="--pc:${col}">${cell}${capOf(ms, () => col)}</div>`;
      }
      const rs = ms.map(ratio);
      if (ms.length === 2 && Math.max(...rs) / Math.min(...rs) <= 1.35) {
        const r = Math.sqrt(rs[0] * rs[1]);   // one height for both, between their own
        return `<div class="pf-row pf-pair">${ms.map((m, k) => cellHtml({ kind: 'pic', m, span: 2, r, dom: true }, k)).join('')}${capOf(ms, (k) => (k ? '3 / span 2' : '1 / span 2'), true)}</div>`;
      }
      // two of very different shapes, or a row of three written out in data.js ({ row: [a, b, c] }): side by
      // side at one height, each in its own shape, nothing cut; the widths share the row by shape
      const sum = rs.reduce((t, r) => t + r, 0);
      const w = (r) => `calc((100% - ${ms.length - 1} * var(--pg)) * ${(r / sum).toFixed(4)})`;
      // `capEach` (data.js, by work): when more than one picture of the row has a caption, each caption
      // sits under its own picture, inside its share of the row (2026-11-29, Mercer Labs: wall, bus, subway)
      const caps = ms.map((m) => p.captions?.[m.idx]);
      const own = !!p.capEach && caps.filter((c) => c !== undefined).length > 1;
      return `<div class="pf-row pf-just${own ? ' has-caps' : ''}">${ms.map((m, k) => `<div class="jr-item" style="width:${w(ratio(m))}">${cellHtml({ kind: 'pic', m, span: 1, r: ratio(m), dom: true }, k)}${own && caps[k] !== undefined ? `<p class="p-cap reveal">${esc(caps[k])}</p>` : ''}</div>`).join('')}</div>${own ? '' : capOf(ms, () => '1 / -1').replace('p-cap', 'p-cap pf-cap')}`;
    };
    // how a section's pictures fall into rows (2026-11-09): only a landscape picture may stand alone;
    // a portrait or square one always shares its row. Over each run of pictures (a 'seq' breaks it),
    // the split into ones and twos that costs least: a pair costs the difference of its shapes, more
    // if its two came from different groups in data.js or one was meant to stand alone; a landscape
    // picture alone costs nothing if it was alone in data.js, a little if it leaves its group. A
    // portrait picture that can find no partner at all is left out (and named in the console)
    const wide = (m) => ratio(m) >= 1.2;
    const minor = new Set(p.minor || []);   // data.js: small things on a plain ground, never alone either
    const arrange = (run) => {
      const n = run.length, best = Array(n + 1).fill(Infinity), from = Array(n + 1).fill(0);
      best[0] = 0;
      for (let i = 1; i <= n; i++) {
        const a = run[i - 1];
        if (wide(a.m) && !minor.has(a.m.idx) && best[i - 1] + (a.alone ? 0 : 0.3) < best[i]) { best[i] = best[i - 1] + (a.alone ? 0 : 0.3); from[i] = 1; }
        if (i < 2) continue;
        const b = run[i - 2];
        const c = best[i - 2] + 0.5 * Math.abs(Math.log(ratio(a.m) / ratio(b.m))) + (a.row === b.row ? 0 : 0.4) + (a.alone || b.alone ? 0.3 : 0);
        if (c < best[i]) { best[i] = c; from[i] = 2; }
      }
      if (best[n] === Infinity) {
        // no way to pair them all: leave out the portrait picture whose absence costs least
        const tries = run.map((x, k) => (wide(x.m) && !minor.has(x.m.idx) ? null : { k, rows: arrange(run.filter((_, j) => j !== k)) })).filter((t) => t && t.rows);
        const pick = tries.sort((s, t) => s.rows.cost - t.rows.cost || t.k - s.k)[0];   // a tie: the later one goes
        if (!pick) return null;
        console.warn(`${p.slug}: picture ${run[pick.k].m.idx} has no partner for a row, left out`);
        return pick.rows;
      }
      const rows = [];
      for (let i = n; i > 0; i -= from[i]) rows.unshift(run.slice(i - from[i], i).map((x) => x.m));
      rows.cost = best[n];
      return rows;
    };
    const rowsOf = (sec) => {
      const out = [];
      let run = [];
      const flush = () => { if (run.length) out.push(...(arrange(run) || [])); run = []; };
      sec.forEach((row, r) => {
        if (row === 'seq') { flush(); out.push(['seq']); return; }
        // { row: [a, b, c] }: a row written out by hand, kept exactly as it is (may hold three)
        if (row && !Array.isArray(row) && row.row) { flush(); out.push(row.row.map((i) => pool.get(i)).filter(Boolean)); return; }
        const ms = row.flat().map((i) => pool.get(i)).filter(Boolean);
        ms.forEach((m) => run.push({ m, row: r, alone: ms.length === 1 }));
      });
      flush();
      return out;
    };
    // the words of a section (2026-11-18, after the project pages on mira-ko.com): a pull quote on the
    // left (columns 1–2) and the detail on the right (columns 3–4). The pull quote is the paragraph's own
    // first sentence, so nothing is written twice and nothing new is invented; `pulls` (data.js / i18n.js,
    // by section) can name another line, and the whole paragraph then stays on the right
    const splitFirst = (text) => {
      const m = text.match(LANG === 'zh' ? /^.*?[。？！][”’）]?/ : /^.*?[.?!]["”’)]?(?=\s|$)/);
      return m ? [m[0].trim(), text.slice(m[0].length).trim()] : [text, ''];
    };
    const words = (s, open) => {
      const text = p.blocks?.[s];
      if (!text) return '';
      const [pull, rest] = p.pulls?.[s] ? [p.pulls[s], text] : splitFirst(text);
      return `<div class="pf-words reveal${open ? ' is-open' : ''}"><p class="pf-pull">${esc(pull)}</p>${rest ? `<p class="p-text">${esc(rest)}</p>` : ''}</div>`;
    };
    return `<div class="p-flow">${p.sections.map((sec, s) => {
      const rows = rowsOf(sec).map(rowOf);
      // `wordsFirst` (data.js, by section): a section that opens with its words, like a titled chapter
      // (Code For Fun's Process); every other section shows its first row of pictures before its words
      if (p.wordsFirst?.includes(s)) return words(s, true) + rows.join('');
      return rows.slice(0, 1).join('') + words(s) + rows.slice(1).join('');
    }).join('')}</div>`;
  };
  // the next work: GALLERY's six in gallery order; any other work (opened from the home page's
  // toys) in the order of all the works
  const gal = galleryWorks();
  const seqOf = gal.includes(p) ? gal : ORDER;
  const next = seqOf[(seqOf.indexOf(p) + 1) % seqOf.length];
  root.innerHTML = `
    ${heroInRow ? '' : `<div class="g p-hero-row">
      <figure class="p-hero${hero?.type === 'video' ? ' vid' : p.fit === 'contain' ? ' contain' : ''}"${hero?.type === 'video' ? ` style="--har:${(hero.w / hero.h).toFixed(4)}"` : ''}><div class="wipe">${hero ? mediaHtml(hero, { hero: true, alt: p.title }) : ''}</div></figure>
    </div>`}
    <div class="g p-head">
      <h1 class="p-title reveal">${esc(p.title)}</h1>
      <div class="p-meta reveal" style="--d:.05s">${p.lead || p.subtitle ? `<p class="p-sub">${esc(p.lead || p.subtitle)}</p>` : ''}${tagsHtml(p.tags)}</div>
    </div>
    <div class="p-body">${p.sections ? sectionsHtml() : rows.map((r) => `<div class="p-row${r.pics ? ' pics' : ''}${r.hr ? ' same' : ''}"${r.hr ? ` style="--hr:${r.hr.toFixed(4)}"` : ''}>${r.cells.map(cellHtml).join('')}</div>`).join('')}</div>
    <nav class="p-next" aria-label="${t('project.next', 'Next project')}"><span class="mono">${t('project.next', 'Next project')}</span><a href="${projectUrl(next, seqOf === gal ? 'gallery' : 'index')}"><span>${esc(next.title)} →</span><img src="${toyOf(next)}" alt=""></a></nav>`;
  // (a work with only its cover shows the cover in the first row, beside the words)
  const heroVideo = root.querySelector(heroInRow ? '.p-row video' : '.p-hero video');
  if (heroVideo) loopFrom(heroVideo, p.start);
  // every film plays by itself while on screen (and pauses when it scrolls away)
  root.querySelectorAll('video').forEach(playWhileVisible);
  root.querySelectorAll('.cell.seq, .cell.swap').forEach((el) => playSequence(el));
  const heroFig = root.querySelector('.p-hero');
  if (heroFig) { fitHero(heroFig); peekBelow(root.querySelector('.p-head')); }
}
/* The work's cover (Figma "GRID SYSTEM", 2026-11-09): it fills the first screen edge to edge, at once,
   with no opening and no wipe; the name follows under it. A picture is cut to fill the screen
   (CSS .p-hero:not(.vid)); a film is shown whole, at the full width in its own shape */
function fitHero(fig) {
  const page = fig.closest('.project');
  if (page) page.style.paddingTop = '0px';   // the cover starts at the very top; the nav pills float on it
}
/* The peek (2026-11-16): the cover fills the first screen, so nothing says there is more below. One
   second after the page opens (it was two until 2026-11-16), if the visitor has not touched anything, the page floats up just far
   enough to show the work's name under the cover, then rests there. One slow, soft move (1.1 s); any
   wheel, touch, key or click before or during it cancels it for good. Not when the page opens part
   way down (coming back to it) or in a hidden tab */
function peekBelow(head) {
  const name = head.querySelector('.p-title') || head;
  const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
  let timer = 0, raf = 0;
  const stop = () => {
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    events.forEach((e) => removeEventListener(e, stop, true));
  };
  events.forEach((e) => addEventListener(e, stop, { capture: true, passive: true }));
  timer = setTimeout(() => {
    if (document.hidden || scrollY > 10) return stop();
    // as far as shows the whole name with a little air under it; never more than a third of the screen
    // (the contact bar sits fixed at the foot, so the name has to clear it, not just the screen's edge)
    const bar = document.querySelector('.foot-nav');   // the bar's own box, not the pill, which may still be rising in
    const floor = bar ? bar.offsetTop : innerHeight;   // where the line rests (it is not showing yet)
    const by = Math.min(innerHeight * 0.33, name.getBoundingClientRect().bottom + 20 - floor);
    if (by < 24) return stop();   // the name already shows
    const from = scrollY, t0 = performance.now(), run = 1100;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / run);
      const k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;   // slow start, slow landing
      scrollTo({ top: from + by * k, behavior: 'instant' });
      if (t < 1) raf = requestAnimationFrame(step); else stop();
    };
    raf = requestAnimationFrame(step);
  }, 1000);
}
/* The sketch sequences: from the first (the sketch), each picture fades in over the last one (which
   stays underneath meanwhile), while on screen. The first one fades in on a blank cell */
function playSequence(el, hold = 1600) {
  const imgs = [...el.querySelectorAll('img')];
  let n = 0, timer = 0;
  const go = () => {
    const under = (n + imgs.length - 1) % imgs.length;
    imgs.forEach((im, i) => {
      im.classList.toggle('is-on', i === n);
      im.classList.toggle('is-under', i === under && i !== n && timer !== 0);
    });
    timer = setTimeout(() => { n = (n + 1) % imgs.length; go(); }, hold);
  };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !timer) go();
    if (!e.isIntersecting && timer) { clearTimeout(timer); timer = 0; }
  }, { threshold: 0.15 }).observe(el);
}

/* ============ About (D1 toys that dodge the mouse + the info table) ============ */
function setupAbout(root) {
  const toys = root.querySelector('#ab-toys');
  if (toys) {
    const hero = toys.parentElement;
    const rand = seeded('toy-energy');
    const kept = ['550-cafe', 'switchback', 'planting-pen', 'sonar', 'leviairab', 'after-dada', 'game-zine', 'code-for-fun', 'allodox', 'ungreen-shop', 'yiwugo', 'nuclear-tide'];
    // the toys sit around the photo in the middle of the panel, each in its own direction (evenly
    // spread, with a little jitter). How far each one cuts into the photo differs: `depth` places
    // its centre along the line from the photo's centre to the photo's edge in that direction
    // (1 = right on the edge). Below 1 it cuts in, the lower the deeper; from about 1.3 it stays
    // clear. The seed shuffles them, so the cut-ins land in different places at different depths
    const photo = hero.querySelector('.ab-portrait');
    const depths = [0.72, 0.86, 0.97, 1.08, 1.18, 1.3, 1.42, 1.55, 1.7, 1.36, 1.85, 1.24];
    for (let i = depths.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [depths[i], depths[j]] = [depths[j], depths[i]]; }
    const items = kept.filter(bySlug).map((slug, i) => {
      const el = document.createElement('img');
      el.className = 'ab-toy';
      el.src = `assets/trinkets/${slug}.webp`;
      el.alt = '';
      el.draggable = false;
      toys.append(el);
      const angle = (i / kept.length) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      return {
        el, slug, angle, depth: depths[i % depths.length], clear: false,
        size: 0.94 + rand() * 0.12,          // all about one size: within 6% of each other
        rot: (rand() - 0.5) * 30, phase: rand() * Math.PI * 2, speed: 0.8 + rand() * 0.7,
        hx: 0, hy: 0, hw: 0, hh: 0, ox: 0, oy: 0, vx: 0, vy: 0,
      };
    });
    // placed by hand: the Nokia (Low Battery, No Childhood) and Ungreen Shop swap places; the Nokia
    // cuts into the sky at the top of the photo, Ungreen Shop stays off the photo
    const nokia = items.find((it) => it.slug === 'game-zine'), ugs = items.find((it) => it.slug === 'ungreen-shop');
    if (nokia && ugs) {
      [nokia.angle, ugs.angle] = [ugs.angle, nokia.angle];
      nokia.depth = 0.86;
      ugs.clear = true;
    }
    // the face in the photo (parts of the photo, 0-1): no toy may ever cover it
    const FACE = { l: 0, r: 0.47, t: 0.22, b: 0.66 };
    let face = { l: 0, r: 0, t: 0, b: 0 }, photoBox = { l: 0, r: 0, t: 0, b: 0 };
    const GAP = 10;   // the least space between two toys
    let W = 0, H = 0, unit = 1;
    // slide a box out of a rectangle the shortest way
    const slideOut = (p, x0, x1, y0, y1) => {
      if (!(p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1)) return;
      const m = Math.min(p.x - x0, x1 - p.x, p.y - y0, y1 - p.y);
      if (m === p.x - x0) p.x = x0; else if (m === x1 - p.x) p.x = x1; else if (m === p.y - y0) p.y = y0; else p.y = y1;
    };
    // keep a toy's centre p inside the panel, its box off the face, and (Ungreen Shop) off the photo
    const keepOut = (it, p) => {
      p.x = Math.min(W - it.hw - 6, Math.max(it.hw + 6, p.x));
      p.y = Math.min(H - it.hh - 6, Math.max(it.hh + 6, p.y));
      slideOut(p, face.l - it.hw, face.r + it.hw, face.t - it.hh, face.b + it.hh);
      if (it.clear) slideOut(p, photoBox.l - it.hw - 8, photoBox.r + it.hw + 8, photoBox.t - it.hh - 8, photoBox.b + it.hh + 8);
    };
    // push apart any two toys closer than GAP, each moving half the way, along the axis where they
    // overlap least; a `pin`ned toy (the hand-placed ones) does not move
    const separate = (pts, pin = () => false) => {
      let moved = false;
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i], b = items[j], p = pts[i], q = pts[j];
          const ox = a.hw + b.hw + GAP - Math.abs(q.x - p.x), oy = a.hh + b.hh + GAP - Math.abs(q.y - p.y);
          if (ox <= 0 || oy <= 0) continue;
          moved = true;
          const pa = pin(a) ? 0 : pin(b) ? 1 : 0.5, pb = 1 - pa;
          if (ox < oy) { const s = Math.sign(q.x - p.x) || 1; p.x -= s * ox * pa; q.x += s * ox * pb; }
          else { const s = Math.sign(q.y - p.y) || 1; p.y -= s * oy * pa; q.y += s * oy * pb; }
        }
      }
      return moved;
    };
    const measure = () => {
      W = hero.clientWidth;
      H = hero.clientHeight;
      unit = Math.max(0.5, Math.min(1, W / 700, H / 900));   // sized to the panel
      // one visual size for every toy: set by the picture's area (the square root of width x
      // height), not its width, so tall toys (the water machine, the bottle) are no bigger than flat ones
      const T = 82 * unit;
      items.forEach((it) => {
        const nw = it.el.naturalWidth || 1, nh = it.el.naturalHeight || 1;
        const k = (T * it.size) / Math.sqrt(nw * nh);
        it.hw = (nw * k) / 2;
        it.hh = (nh * k) / 2;
        it.el.style.width = `${(nw * k).toFixed(1)}px`;
      });
      // each toy's home, from the photo's box (in the panel's own coordinates)
      const hr = hero.getBoundingClientRect(), pr = photo ? photo.getBoundingClientRect() : { left: hr.left + W / 2, top: hr.top + H / 2, width: 0, height: 0 };
      const px = pr.left - hr.left, py = pr.top - hr.top;
      photoBox = { l: px, r: px + pr.width, t: py, b: py + pr.height };
      face = { l: px + FACE.l * pr.width - 6, r: px + FACE.r * pr.width + 6, t: py + FACE.t * pr.height - 6, b: py + FACE.b * pr.height + 6 };
      const cx = px + pr.width / 2, cy = py + pr.height / 2;
      const pts = items.map((it) => {
        const c = Math.cos(it.angle), s = Math.sin(it.angle);
        const edge = Math.min(Math.abs(c) > 1e-3 ? pr.width / 2 / Math.abs(c) : 1e9, Math.abs(s) > 1e-3 ? pr.height / 2 / Math.abs(s) : 1e9);
        // `clear`: far enough out that the toy's whole box stays off the photo
        const dist = it.clear ? edge + Math.abs(c) * it.hw + Math.abs(s) * it.hh + 12 : edge * it.depth;
        const p = { x: cx + c * dist, y: cy + s * dist };
        keepOut(it, p);
        return p;
      });
      // spread the homes until no two toys touch (the Nokia and Ungreen Shop keep their places)
      for (let n = 0; n < 80; n++) {
        const moved = separate(pts, (it) => it === nokia || it === ugs);
        items.forEach((it, i) => keepOut(it, pts[i]));
        if (!moved) break;
      }
      items.forEach((it, i) => { it.hx = pts[i].x; it.hy = pts[i].y; });
    };
    measure();
    addEventListener('resize', measure);
    photo?.addEventListener('load', measure);
    items.forEach((it) => it.el.addEventListener('load', measure));   // true sizes once each toy has loaded
    let mx = -1e5, my = -1e5;
    const aim = (e) => { const r = hero.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; };
    const away = () => { mx = -1e5; my = -1e5; };
    hero.addEventListener('pointermove', aim);
    hero.addEventListener('pointerdown', aim);
    hero.addEventListener('pointerleave', away);
    hero.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') away(); });
    let shown = true, lastT = 0;
    new IntersectionObserver(([e]) => { shown = e.isIntersecting; }).observe(hero);
    const tick = (now) => {
      requestAnimationFrame(tick);
      const k = Math.min(3, lastT ? (now - lastT) / (1000 / 60) : 1);   // 60Hz frames since the last one
      lastT = now;
      if (!shown) return;
      const reach = 160 + 120 * unit;
      const bobs = items.map((it) => (STILL ? 0 : Math.sin((now / 1000) * it.speed + it.phase) * 10 * unit));
      const pts = items.map((it, i) => {
        const dx = it.hx + it.ox - mx, dy = it.hy + it.oy + bobs[i] - my;
        const d = Math.hypot(dx, dy) || 1;
        let fx = -it.ox * 0.026, fy = -it.oy * 0.026;
        if (d < reach) { const f = (1 - d / reach) * 9; fx += (dx / d) * f; fy += (dy / d) * f; }
        const drag = Math.pow(0.84, k);
        it.vx = (it.vx + fx * k) * drag;
        it.vy = (it.vy + fy * k) * drag;
        it.ox += it.vx * k;
        it.oy += it.vy * k;
        return { x: it.hx + it.ox, y: it.hy + it.oy + bobs[i] };
      });
      // while they float or get pushed, toys still never overlap and never cover the face
      for (let n = 0; n < 3; n++) { if (!separate(pts)) break; }
      items.forEach((it, i) => {
        const p = pts[i];
        keepOut(it, p);
        it.ox = p.x - it.hx;
        it.oy = p.y - it.hy - bobs[i];
        const tilt = it.rot + Math.max(-20, Math.min(20, it.vx * 2));
        it.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%) rotate(${tilt.toFixed(1)}deg)`;
      });
    };
    requestAnimationFrame(tick);
  }
  const years = PROJECTS.map((p) => p.year);
  const count = root.querySelector('#ab-count');
  if (count) count.textContent = `${PROJECTS.length} works, ${Math.min(...years)}–${Math.max(...years)}`;
  const tagsEl = root.querySelector('#ab-tags');
  if (tagsEl) {
    const n = {};
    PROJECTS.forEach((p) => p.tags.forEach((t) => { if (t !== 'VIDEO') n[t] = (n[t] || 0) + 1; }));
    tagsEl.innerHTML = tagsHtml(Object.keys(n).sort((a, b) => n[b] - n[a]));
  }
}

/* ============ Hover icon (D1): the touched work's small object trails the mouse ============
   Only on the WORK page's GALLERY cards. While a card is touched, that work's small object
   (assets/trinkets/<slug>.webp) follows the mouse, eased and tilting with its speed, but its
   centre never leaves the card's picture. Smaller than D1's (64px instead of 120px). */
function setupTrinkets(selector, frameOf) {
  if (!MOUSE) return;
  const holder = document.createElement('div');
  holder.className = 'trinket';
  holder.setAttribute('aria-hidden', 'true');
  const img = document.createElement('img');
  img.alt = '';
  holder.append(img);
  document.body.append(holder);
  let frame = null, mx = 0, my = 0, x = 0, y = 0, tilt = 0, running = false, lastT = 0;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const target = () => { const r = frame.getBoundingClientRect(); return [clamp(mx, r.left, r.right), clamp(my, r.top, r.bottom)]; };
  const tick = (now) => {
    if (!frame) { running = false; lastT = 0; return; }
    const k = Math.min(3, lastT ? (now - lastT) / (1000 / 60) : 1);   // 60Hz frames since the last one
    lastT = now;
    const [tx, ty] = target();
    const a = 1 - Math.pow(0.8, k);
    const dx = (tx - x) * a, dy = (ty - y) * a;
    x += dx; y += dy;
    tilt += (clamp((dx / k) * 1.6, -18, 18) - tilt) * (1 - Math.pow(0.85, k));
    holder.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${tilt.toFixed(2)}deg)`;
    requestAnimationFrame(tick);
  };
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  document.querySelectorAll(selector).forEach((el) => {
    el.addEventListener('pointerenter', (e) => {
      mx = e.clientX; my = e.clientY;
      frame = frameOf(el);
      img.src = toyOf({ slug: el.dataset.slug });
      if (!holder.classList.contains('is-on')) { [x, y] = target(); tilt = 0; }
      holder.classList.add('is-on');
      if (!running) { running = true; requestAnimationFrame(tick); }
    });
    el.addEventListener('pointerleave', () => { frame = null; holder.classList.remove('is-on'); });
  });
  // warm the cache so the first touch shows the object at once
  setTimeout(() => document.querySelectorAll(selector).forEach((el) => { new Image().src = toyOf({ slug: el.dataset.slug }); }), 1200);
}

/* ============ Nav (D3's form): numbered pills, the word written twice so it can roll over;
   it always stays on top of the page. Last in the pill: the language switch (i18n.js).
   On a project page the bar holds "← WORK" and the work's name instead (renderProject fills the name) ============ */
// a word that rolls over on hover: `over` is the word that slides up in its place (the same word by default)
const rollHtml = (word, over = word) => `<span class="roll"><span>${esc(word)}</span><span aria-hidden="true">${esc(over)}</span></span>`;
function setupNav(nav) {
  // the logo rolls over like the page links: under the mouse ZIHE WANG slides up and the mark
  // (assets/logo-mark.webp, from LOGO/personal logo.ai) comes up in its place
  const logoImg = nav.querySelector('.logo img');
  if (logoImg) {
    const roll = document.createElement('span');
    roll.className = 'roll';
    roll.innerHTML = '<span></span><span aria-hidden="true"></span>';
    logoImg.replaceWith(roll);
    roll.firstChild.append(logoImg);
    const mark = new Image();
    mark.className = 'logo-mark';
    mark.src = 'assets/logo-mark.webp';
    mark.alt = '';
    roll.lastChild.append(mark);
  }
  nav.querySelectorAll('ul a:not(.p-back)').forEach((a, i) => {
    a.innerHTML = `<span class="no" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>${rollHtml(a.textContent.trim())}`;
  });
  // the project page: "← WORK" turns over to BACK TO WORK under the mouse, and going back (the link
  // or Esc) tells WORK to open where it was left
  const back = nav.querySelector('.p-back');
  if (back) {
    const word = back.textContent.trim();
    back.innerHTML = MOUSE ? rollHtml(word, t('project.backTo', 'BACK TO WORK')) : esc(word);
    back.addEventListener('click', () => { try { sessionStorage.setItem('d4-back', '1'); } catch (e) {} });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') back.click(); });
  }
  // the language switch, last in the pill: only the language it switches to, named in that language
  const [code, word, label] = LANG === 'zh' ? ['en', 'EN', 'Switch to English'] : ['zh', '中', '切换到中文'];
  const li = document.createElement('li');
  li.className = 'lang';
  li.innerHTML = `<button type="button" lang="${code === 'zh' ? 'zh-CN' : 'en'}" aria-label="${label}">${word}</button>`;
  li.querySelector('button').addEventListener('click', () => switchLang(code));
  nav.querySelector('ul').append(li);
}

/* ============ The lid (D3): it closes over the page when you leave, opens when you arrive ============ */
// the lid for the page at `url`: on the way to (and arriving on) a work's page it shows the work's
// name in the work's own colours (data.js `color` behind, `ink` for the name; without `ink`, black or
// white, whichever reads); everywhere else ZIHE WANG on black
function labelLid(lid, url) {
  const word = lid.querySelector('.lid-word');
  if (!word) return;
  word.dataset.home ??= word.textContent;
  const p = /project(\.html)?$/.test(url.pathname) && bySlug(url.searchParams.get('p'));
  word.textContent = p ? p.title : word.dataset.home;
  word.classList.toggle('is-work', !!p);
  const hex = (v) => (p && /^#[0-9a-f]{6}$/i.test(v || '') ? v : '');
  const c = hex(p?.color), ink = hex(p?.ink);
  const [r, g, b] = c ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) : [0, 0, 0];
  lid.style.background = c;
  try { sessionStorage.setItem('d4-lid-bg', c); } catch (e) {}   // for the next page's first paint (see <head>)
  lid.style.color = ink || (c && 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5 ? 'var(--ink)' : '');
}
function setupLid(lid) {
  let shut = false;
  try { shut = sessionStorage.getItem('d4-lid') === '1'; sessionStorage.removeItem('d4-lid'); } catch (e) {}
  if (shut) {
    labelLid(lid, new URL(location.href));
    lid.style.transition = 'none';
    lid.classList.add('is-shut');
    document.documentElement.classList.remove('lid-on');   // the lid itself takes over from the colour set in <head>
    lid.offsetWidth;
    lid.style.transition = '';
    requestAnimationFrame(() => requestAnimationFrame(() => lid.classList.remove('is-shut')));
  }
  addEventListener('pageshow', (e) => { if (e.persisted) lid.classList.remove('is-shut'); });
  document.addEventListener('click', (e) => {
    const a = e.target instanceof Element && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !/\.html$/.test(url.pathname) || a.getAttribute('href').startsWith('#')) return;
    e.preventDefault();
    try { sessionStorage.setItem('d4-lid', '1'); } catch (err) {}
    labelLid(lid, url);
    lid.classList.add('is-shut');
    setTimeout(() => { location.href = url.href; }, 360);
  });
}

/* The language changes for every page: the lid closes, the page opens again in the other language */
function switchLang(code) {
  try { localStorage.setItem('d4-lang', code); sessionStorage.setItem('d4-lid', '1'); } catch (e) {}
  const lid = document.getElementById('lid');
  if (lid) labelLid(lid, new URL(location.href));
  lid?.classList.add('is-shut');
  setTimeout(() => location.reload(), lid ? 360 : 0);
}

/* ============ Grid guides: press G (or add ?grid to the address) to see the four columns ============ */
function setupGuides() {
  if (new URLSearchParams(location.search).has('grid')) document.body.classList.add('show-grid');
  addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'g' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target instanceof Element && e.target.closest('input, textarea, [contenteditable]')) return;
    document.body.classList.toggle('show-grid');
  });
}

/* ============ Boot ============ */
setupNav(document.querySelector('.nav'));
setupGuides();
const lid = document.getElementById('lid');
if (lid) setupLid(lid);
if (document.getElementById('gallery-view')) {
  setupWork();
  setupTrinkets('#gallery-view .card', (el) => el.querySelector('.card-media'));
  // WORK remembers where it was left; coming back from a project ("← WORK" or Esc) opens it in the
  // same view (setupWork) at the same place. Without that note it opens at the top as usual
  addEventListener('pagehide', () => { try { sessionStorage.setItem('d4-work-y', String(Math.round(scrollY))); } catch (e) {} });
  try {
    if (sessionStorage.getItem('d4-back') === '1') {
      sessionStorage.removeItem('d4-back');
      scrollTo(0, Number(sessionStorage.getItem('d4-work-y')) || 0);
    }
  } catch (e) {}
}
const project = document.getElementById('project');
if (project) renderProject(project);
const about = document.getElementById('about');
if (about) setupAbout(about);
/* The contact line (2026-11-21, after review; restyled 2026-11-22): fixed at the foot of the WORK page
   and of every work's page, so the way to reach me is always one click away. No pill and no ground:
   plain 12pt words on the page's margins, my name and the email (a mailto link) on the left, the city
   on the right. Not on About (its last line is the same contact), nor on the home page and the Play
   Area (one-screen scenes that fill the window).
   When it shows (2026-11-29): not when the page opens, where on WORK it sat on the first works' names.
   It comes in once the visitor has scrolled down 40% of a screen, and leaves again near the top. That
   is further than a work page's own peek (peekBelow, a third of a screen at most), so the peek alone
   does not bring it in */
function setupContactBar() {
  if (!['work', 'project'].includes(document.body.dataset.page)) return;
  const mail = 'ebadudu1234@gmail.com';
  const bar = document.createElement('nav');
  bar.className = 'foot-nav';
  bar.setAttribute('aria-label', t('foot.label', 'Contact'));
  bar.innerHTML = `<p class="foot-left"><span class="foot-name">Zihe Wang</span><a class="foot-mail" href="mailto:${mail}">${mail}</a></p><p class="foot-place">${t('about.place', 'Pasadena, CA')}</p>`;
  document.body.append(bar);
  // Back to top (2026-11-29): one more plain word in the same line, in its middle; it comes and goes
  // with the line, so it is only there once there is a way back up. A click rides the page up in one
  // soft move, longer for a longer way (0.45 to 1.1 s); any wheel, touch, key or click takes over at
  // once. With reduced motion the page is at the top at once
  const up = document.createElement('button');
  up.type = 'button';
  up.className = 'foot-top';
  up.textContent = t('foot.top', 'Back to top');
  bar.firstElementChild.after(up);
  up.addEventListener('click', () => {
    up.blur();
    const from = scrollY;
    if (from < 1) return;
    if (STILL) { scrollTo({ top: 0, behavior: 'instant' }); return; }
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    const run = Math.min(1100, 450 + from * 0.12), t0 = performance.now();
    let raf = 0;
    const stop = () => { cancelAnimationFrame(raf); events.forEach((e) => removeEventListener(e, stop, true)); };
    events.forEach((e) => addEventListener(e, stop, { capture: true, passive: true }));
    const step = (now) => {
      const p = Math.min(1, (now - t0) / run);
      const k = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;   // slow start, slow landing
      scrollTo({ top: from * (1 - k), behavior: 'instant' });
      if (p < 1) raf = requestAnimationFrame(step); else stop();
    };
    raf = requestAnimationFrame(step);
  });
  const show = () => bar.classList.toggle('is-shown', scrollY > innerHeight * 0.4);
  addEventListener('scroll', show, { passive: true });
  addEventListener('resize', show);
  show();
  // over a work's cover the words turn white. The cover's foot is measured once (and on resize); while
  // scrolling it is only compared with the scroll position, so nothing is measured per frame
  const cover = document.querySelector('.p-hero');
  if (!cover) return;
  let coverFoot = 0, lineAt = 0;
  const measure = () => {
    coverFoot = cover.getBoundingClientRect().bottom + scrollY;
    lineAt = bar.offsetTop + bar.offsetHeight / 2;   // the middle of the words, from the window's top (where the line rests, whether or not it is showing)
    check();
  };
  const check = () => bar.classList.toggle('on-cover', scrollY + lineAt < coverFoot);
  addEventListener('scroll', check, { passive: true });
  addEventListener('resize', measure);
  addEventListener('load', measure);
  measure();
}
setupContactBar();
const eyesMark = document.getElementById('eyes-mark');
if (eyesMark) setupEyes(eyesMark);
/* A mouse wheel goes further on every page (2026-11-09): each notch scrolls WHEEL times as far,
   eased over a few frames so it stays smooth. A trackpad (many small steps) keeps its own feel, and
   so does anything that scrolls by itself under the pointer (the Play Area's sheet, a list) */
const WHEEL = 1.6;
(() => {
  // (smooth pass, 2026-11-14) the glide is timed by the clock, not by frames: it covers the same share of
  // the way in the same time on a 60 or a 144 Hz screen, and a late frame catches up instead of lagging.
  // Its place is kept as a fraction (scrollY only reports whole pixels, which made the last stretch creep)
  let target = null, pos = 0, last = 0, raf = 0;
  const stop = () => { target = null; cancelAnimationFrame(raf); raf = 0; };
  const step = (now) => {
    const dt = Math.min(64, now - last);
    last = now;
    pos += (target - pos) * (1 - Math.exp(-dt / 85));
    if (Math.abs(target - pos) < 0.5) { scrollTo({ top: target, behavior: 'instant' }); stop(); return; }
    scrollTo({ top: pos, behavior: 'instant' });
    raf = requestAnimationFrame(step);
  };
  // does something under the pointer scroll by itself? asked once per element, not on every notch
  let askedOf = null, ownScroll = false;
  const scrollsItself = (t) => {
    if (t === askedOf) return ownScroll;
    askedOf = t;
    ownScroll = false;
    for (let el = t instanceof Element ? t : null; el && el !== document.body; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) { ownScroll = true; break; }
    }
    return ownScroll;
  };
  addEventListener('wheel', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const px = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1);
    if (Math.abs(px) < 40) return;   // a trackpad's small steps
    if (scrollsItself(e.target)) return;
    const max = document.documentElement.scrollHeight - innerHeight;
    if (max <= 0) return;
    e.preventDefault();
    if (target === null) { target = pos = scrollY; last = performance.now(); }
    target = Math.max(0, Math.min(max, target + px * WHEEL));
    if (STILL) { scrollTo({ top: target, behavior: 'instant' }); stop(); return; }
    if (!raf) raf = requestAnimationFrame(step);
  }, { passive: false });
  // any other way of scrolling (keys, the scrollbar, a touch) takes over at once
  ['keydown', 'pointerdown', 'touchstart'].forEach((n) => addEventListener(n, stop, { passive: true }));
})();
startReveals();

// home: the capsule opens once per visit, then the toys fall in
const box = document.getElementById('box');
if (box) {
  fitWordmark(document.getElementById('wordmark'));
  const drop = setupToyBox(box);
  const intro = document.getElementById('intro');
  let seen = false;
  try { seen = sessionStorage.getItem('d4-intro') === '1'; } catch (e) {}
  if (intro && !seen) {
    try { sessionStorage.setItem('d4-intro', '1'); } catch (e) {}
    playIntro(intro, drop, document.getElementById('toys'));
  } else {
    intro?.remove();
    drop();
  }
}
