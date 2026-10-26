/* =========================================================
   PLAY AREA: the vending machine (play.html). Loaded after main.js and uses its helpers (ORDER,
   toyOf, projectUrl, t, tagName, esc, STILL).
   - Every work's small object stands in its own slot (A1 …) on a coil, with its name, so the
     visitor chooses; nothing is left to luck.
   - The keys on the deck light up one kind of work (BRAND, EDITORIAL, MOTION, SPACE, DIGITAL);
     the other slots dim. The small window says what is under the mouse (or the keyboard focus).
   - Picking a slot turns its coil: the toy tips forward and drops into the PUSH tray, a card in
     the work's colours (data.js color / ink) opens with the way to the work, the slot fills up
     again, and the work goes onto MY SHELF (localStorage 'd4-shelf'). PUSH opens the last card again.
   ========================================================= */
function setupVending(root) {
  const slotsEl = root.querySelector('#vend-slots');
  const screen = root.querySelector('#vend-screen');
  const keysEl = root.querySelector('#vend-keys');
  const tray = root.querySelector('#vend-tray');
  const prize = root.querySelector('#prize');
  const shelfEl = document.getElementById('shelf');
  const countEl = document.getElementById('shelf-count');
  const resetBtn = document.getElementById('shelf-reset');

  // MY SHELF: the works picked so far, kept in this browser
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
  resetBtn.addEventListener('click', () => { shelf = []; saveShelf(); renderShelf(); });

  // the kinds of work: each key lights up the works carrying any of its tags
  const KINDS = [
    { key: 'all', en: 'ALL', tags: null },
    { key: 'brand', en: 'BRAND', tags: ['BRAND', 'PACKAGING', 'MERCH', 'PRODUCT', 'EVENT'] },
    { key: 'editorial', en: 'EDITORIAL', tags: ['EDITORIAL', 'ZINE', 'NEWSPAPER', 'TYPOGRAPHY', 'POSTER', 'INFORMATION'] },
    { key: 'motion', en: 'MOTION', tags: ['MOTION', '3D'] },
    { key: 'space', en: 'SPACE', tags: ['SPACE', 'EXHIBITION', 'STREETSCAPE', 'ENVIRONMENTAL', 'INTERIOR', 'WAYFINDING'] },
    { key: 'digital', en: 'DIGITAL', tags: ['UI', 'WEB', 'GAME', 'INTERACTIVE', 'DEVICE'] },
  ];
  const fits = (p, k) => !k.tags || p.tags.some((tag) => k.tags.includes(tag));
  let kind = KINDS[0];
  keysEl.innerHTML = KINDS.map((k) => `<button class="vend-key retro" type="button" data-kind="${k.key}" aria-pressed="${k === kind}">${esc(t(`play.kind.${k.key}`, k.en))}</button>`).join('');

  // the slots, row by row: A1 … (five to a row on a computer, four on a phone)
  slotsEl.innerHTML = ORDER.map((p) => `<button class="slot" type="button" data-slug="${p.slug}"><span class="slot-toy"><img src="${toyOf(p)}" alt="" draggable="false"></span><i class="slot-coil" aria-hidden="true"></i><span class="slot-tag" aria-hidden="true"><b></b><span>${esc(p.title)}</span></span></button>`).join('');
  const slots = [...slotsEl.children];
  // the codes follow the columns the grid really has (counted, so they stay right at any width)
  const label = () => {
    const cols = getComputedStyle(slotsEl).gridTemplateColumns.split(' ').filter(Boolean).length || 5;
    slots.forEach((s, i) => {
      const code = `${'ABCDEFGH'[Math.floor(i / cols)]}${(i % cols) + 1}`;
      const p = bySlug(s.dataset.slug);
      s.dataset.code = code;
      s.querySelector('.slot-tag b').textContent = code;
      s.setAttribute('aria-label', `${code}, ${p.title}`);
    });
  };
  label();
  addEventListener('resize', label);

  // the small window: what is under the mouse, or how many works the key lights up
  const idle = () => {
    const n = ORDER.filter((p) => fits(p, kind)).length;
    return kind.tags ? `${n} ${t('play.works', 'WORKS')} · ${t(`play.kind.${kind.key}`, kind.en)}` : t('play.pick', 'PICK A WORK');
  };
  let busy = false;
  const show = (text) => { screen.textContent = text; };
  show(idle());
  const point = (s) => { if (!busy) show(`${s.dataset.code} · ${bySlug(s.dataset.slug).title}`); };
  slots.forEach((s) => {
    s.addEventListener('pointerenter', () => point(s));
    s.addEventListener('focus', () => point(s));
    s.addEventListener('pointerleave', () => { if (!busy) show(idle()); });
    s.addEventListener('blur', () => { if (!busy) show(idle()); });
    s.addEventListener('click', () => pick(s));
  });
  keysEl.addEventListener('click', (e) => {
    const b = e.target instanceof Element && e.target.closest('.vend-key');
    if (!b) return;
    kind = KINDS.find((k) => k.key === b.dataset.kind) || KINDS[0];
    keysEl.querySelectorAll('.vend-key').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    slots.forEach((s) => s.classList.toggle('is-off', !fits(bySlug(s.dataset.slug), kind)));
    slotsEl.classList.toggle('is-filtered', !!kind.tags);   // the lit slots' codes turn yellow
    if (!busy) show(idle());
  });

  // the prize card, in the work's own colours
  const inkOf = (p) => {
    const hex = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : '');
    if (hex(p.ink)) return p.ink;
    const c = hex(p.color);
    if (!c) return 'var(--ink)';
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5 ? 'var(--ink)' : '#fff';
  };
  let open = false, last = null, lastSlot = null;
  const showPrize = (p) => {
    open = true;
    prize.style.setProperty('--c', p.color || 'var(--accent)');
    prize.style.color = inkOf(p);
    prize.querySelector('.prize-img').src = toyOf(p);
    prize.querySelector('.prize-title').textContent = p.title;
    prize.querySelector('.prize-meta').textContent = [p.year, ...p.tags.map(tagName)].join(' · ');
    prize.querySelector('.prize-open').href = projectUrl(p);
    prize.hidden = false;
    requestAnimationFrame(() => prize.classList.add('is-on'));
    prize.querySelector('.prize-open').focus({ preventScroll: true });
  };
  const hidePrize = () => {
    if (!open) return;
    open = false;
    prize.classList.remove('is-on');
    setTimeout(() => { if (!open) prize.hidden = true; }, 300);
    lastSlot?.focus({ preventScroll: true });
  };
  prize.querySelector('.prize-keep').addEventListener('click', hidePrize);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hidePrize(); });
  tray.addEventListener('click', () => {
    if (busy) return;
    if (last) showPrize(last);
    else show(t('play.first', 'PICK A TOY FIRST'));
  });

  // a pick: the coil turns, the toy tips forward and falls into the PUSH tray
  function pick(s) {
    if (busy || open) return;
    busy = true;
    const p = bySlug(s.dataset.slug);
    lastSlot = s;
    show(`${s.dataset.code} · ${t('play.drop', 'DROPPING…')}`);
    const img = s.querySelector('.slot-toy img');
    const R = root.getBoundingClientRect(), r = img.getBoundingClientRect(), T = tray.getBoundingClientRect();
    const fly = img.cloneNode();
    fly.className = 'vend-fly';
    Object.assign(fly.style, { left: `${r.left - R.left}px`, top: `${r.top - R.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    root.append(fly);
    img.style.visibility = 'hidden';
    s.classList.add('is-turning');
    const k = Math.min(1, (T.height * 0.7) / Math.max(1, r.height), (T.width * 0.4) / Math.max(1, r.width));
    const dx = T.left + T.width / 2 - (r.left + r.width / 2);
    const dy = T.top + T.height * 0.55 - (r.top + r.height / 2);
    const tilt = (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 18);
    const at = (x, y, sc, rot) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${sc.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
    const anim = fly.animate([
      { transform: at(0, 0, 1, 0) },
      { transform: at(0, 0, 1.12, 0), offset: 0.32 },
      { transform: at(dx * 0.08, 14, 1.1, tilt * 0.3), offset: 0.42, easing: 'cubic-bezier(.55, 0, 1, .45)' },
      { transform: at(dx, dy, k, tilt), offset: 0.86, easing: 'ease-out' },
      { transform: at(dx, dy - 12, k, tilt * 0.8), offset: 0.93, easing: 'ease-in' },
      { transform: at(dx, dy, k, tilt) },
    ], { duration: STILL ? 1 : 1400, fill: 'forwards' });
    anim.onfinish = () => {
      // the toy stays in the tray until the next one comes down
      tray.querySelector('.tray-toy')?.remove();
      const kept = img.cloneNode();
      kept.className = 'tray-toy';
      kept.style.cssText = `width:${(r.width * k).toFixed(1)}px;rotate:${tilt.toFixed(1)}deg`;
      tray.append(kept);
      fly.remove();
      s.classList.remove('is-turning');
      // the slot fills up again
      setTimeout(() => { img.style.visibility = ''; img.classList.remove('is-refill'); img.offsetWidth; img.classList.add('is-refill'); }, 500);
      last = p;
      if (!shelf.includes(p.slug)) { shelf.push(p.slug); saveShelf(); renderShelf(); }
      show(t('play.enjoy', 'ENJOY!'));
      busy = false;
      setTimeout(() => showPrize(p), STILL ? 0 : 220);
    };
  }
}

const vendRoot = document.getElementById('vend');
if (vendRoot) setupVending(vendRoot);
