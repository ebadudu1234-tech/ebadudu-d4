/* =========================================================
   PLAY AREA: the toy aisle (play.html). Loaded after main.js and uses its helpers (ORDER, toyOf,
   projectUrl, numberOf, seeded, t, tagsHtml, esc).
   Kept as quiet as the other pages; the play is in how the packs move. It moves even with "reduce
   motion" on, like the rest of the site (only the background drift stops there).
   - The aisle goes on for ever: near the end the same twenty works hang on again.
   - Every work is a toy in a pack: a plain card in the work's own colour (data.js color) with a
     hanging hole and its small object in a clear bubble, on a thin hook. Its name and number sit
     under it, like the captions on WORK.
   - The packs swing like packs on a hook: the mouse moving through gives each card it crosses a
     push (a damped pendulum per card); when the page opens they settle with a small wobble.
   - A click takes one down: it comes to the middle and turns over to its back (number and year,
     name, discipline, the first lines about the work, its tags) with OPEN THE WORK →. PUT IT BACK,
     Esc or a click beside it turns it round and hangs it back on its hook.
   ========================================================= */
function setupAisle(root) {
  const wall = root.querySelector('#wall');
  const face = (p) => `<span class="pack-hole" aria-hidden="true"></span><span class="pack-bubble"><img src="${toyOf(p)}" alt="" draggable="false"></span>`;
  const back = (p) => `
    <p class="mono pb-no">№ ${numberOf(p)} · ${p.year}</p>
    <h2 class="pb-title">${esc(p.title)}</h2>
    ${p.subtitle ? `<p class="pb-sub">${esc(p.subtitle.split('|')[0].trim())}</p>` : ''}
    <p class="pb-text">${esc((p.text || [])[0] || '')}</p>
    ${tagsHtml(p.tags)}
    <div class="pb-actions">
      <a class="btn btn-dark" href="${projectUrl(p)}">${esc(t('play.open', 'OPEN THE WORK →'))}</a>
      <button class="btn-secondary pb-put" type="button">${esc(t('play.back', 'PUT IT BACK'))}</button>
    </div>`;

  // the aisle never ends: the twenty works hang in order, and when the end comes near the same
  // twenty hang on after them (they go on in the same rows, so nothing moves). Only the first
  // twenty are in the keyboard's and the screen reader's way; the copies are for the mouse
  const card = (p, copy) => `
    <li class="hook"${copy ? ' aria-hidden="true"' : ''} style="--c:${p.color || 'var(--block)'}">
      <button class="pack" type="button" data-slug="${p.slug}" aria-haspopup="dialog"${copy ? ' tabindex="-1"' : ''}>
        <span class="pack-face">${face(p)}</span>
        <span class="pack-cap"><span class="pack-name">${esc(p.title)}</span><span class="mono">№ ${numberOf(p)} · ${p.year}</span></span>
      </button>
    </li>`;
  const packs = [];
  const onScreen = new Set();   // the cards the mouse can reach now
  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) onScreen.add(e.target.__pk); else onScreen.delete(e.target.__pk);
  }));
  const hang = (copy) => {
    const from = wall.children.length;
    wall.insertAdjacentHTML('beforeend', ORDER.map((p) => card(p, copy)).join(''));
    [...wall.children].slice(from).forEach((li) => {
      const el = li.querySelector('.pack');
      const pk = { el, card: el.querySelector('.pack-face'), a: 0, w: 0, i: packs.length };
      el.__pk = pk;
      packs.push(pk);
      seen.observe(el);
      el.addEventListener('click', () => open(pk));
    });
  };
  hang(false);
  const end = document.createElement('div');
  end.className = 'wall-end';
  end.setAttribute('aria-hidden', 'true');
  wall.after(end);
  // keep at least two and a half screens of aisle below the bottom of the screen
  const more = () => { for (let n = 0; n < 6 && end.getBoundingClientRect().top < innerHeight * 3.5; n++) hang(true); };
  addEventListener('scroll', more, { passive: true });
  addEventListener('resize', more);
  more();

  // the swing: each card is a damped pendulum hanging from its hole; only the moving ones are worked
  const K = 0.009, DAMP = 0.045, MAX = 0.14;   // MAX: the furthest a card tips, about 8 degrees
  const live = new Set();
  let running = false;
  const tick = () => {
    live.forEach((pk) => {
      pk.w += -K * pk.a - DAMP * pk.w;
      pk.a = Math.max(-MAX, Math.min(MAX, pk.a + pk.w));
      if (Math.abs(pk.a) < 0.0005 && Math.abs(pk.w) < 0.0005) { pk.a = 0; pk.w = 0; live.delete(pk); }
      pk.card.style.setProperty('--a', `${pk.a.toFixed(4)}rad`);
    });
    if (live.size) requestAnimationFrame(tick); else running = false;
  };
  const kick = (pk, dw) => {
    pk.w += dw;
    live.add(pk);
    if (!running) { running = true; requestAnimationFrame(tick); }
  };
  // the mouse passing through pushes each card it crosses, harder the faster it moves
  let px = null;
  wall.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const vx = px == null ? 0 : e.clientX - px;
    px = e.clientX;
    if (!vx) return;
    onScreen.forEach((pk) => {
      const r = pk.card.getBoundingClientRect();
      if (e.clientX < r.left - 6 || e.clientX > r.right + 6 || e.clientY < r.top || e.clientY > r.bottom) return;
      const low = (e.clientY - r.top) / r.height;   // pushed low, it swings more
      kick(pk, Math.max(-0.014, Math.min(0.014, vx * 0.00035 * (0.4 + low))));
    });
  });
  wall.addEventListener('pointerleave', () => { px = null; });
  // the aisle settles when it opens: every card wobbles a little on its hook
  const rand = seeded('toy-aisle');
  packs.forEach((pk) => setTimeout(() => kick(pk, (rand() - 0.5) * 0.018), 150 + pk.i * 40));

  // take one down: it comes to the middle and turns over; put it back: the same way home
  let held = null;
  const veil = document.createElement('div');
  veil.className = 'held-veil';
  veil.hidden = true;
  document.body.append(veil);
  const moveTo = (pk, box) => {
    const from = pk.card.getBoundingClientRect(), to = box.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2);
    return `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${(from.width / to.width).toFixed(3)})`;
  };
  const open = (pk) => {
    if (held) return;
    const p = bySlug(pk.el.dataset.slug);
    const box = document.createElement('div');
    box.className = 'held';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', p.title);
    box.style.setProperty('--c', p.color || 'var(--block)');
    box.innerHTML = `<div class="held-inner"><div class="pack-face held-front" aria-hidden="true">${face(p)}</div><div class="pack-back">${back(p)}</div></div>`;
    veil.hidden = false;
    document.body.append(box);
    const from = `${moveTo(pk, box)} rotate(${pk.a.toFixed(3)}rad)`;
    pk.el.classList.add('is-out');
    held = { pk, box };
    requestAnimationFrame(() => veil.classList.add('is-on'));
    box.animate([{ transform: from }, { transform: 'translateY(-16px) scale(1.02)', offset: 0.55 }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    box.querySelector('.held-inner').animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(0deg)', offset: 0.3 }, { transform: 'rotateY(180deg)' }], { duration: 820, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'forwards' });
    box.querySelector('.pb-put').addEventListener('click', close);
    setTimeout(() => box.querySelector('.btn-dark')?.focus({ preventScroll: true }), 520);
  };
  function close() {
    if (!held) return;
    const { pk, box } = held;
    held = null;
    veil.classList.remove('is-on');
    box.querySelector('.held-inner').animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(0deg)' }], { duration: 480, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'forwards' });
    // aim at where the hook is now (the page may have scrolled)
    const home = box.animate([{ transform: 'none' }, { transform: moveTo(pk, box) }], { duration: 560, delay: 240, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'forwards' });
    home.onfinish = () => {
      box.remove();
      veil.hidden = true;
      pk.el.classList.remove('is-out');
      kick(pk, 0.014);   // hung back on its hook, it swings
      pk.el.focus({ preventScroll: true });
    };
  }
  veil.addEventListener('click', close);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    // the keyboard stays with the pack while it is down
    if (e.key === 'Tab' && held) {
      const f = [...held.box.querySelectorAll('a, button')];
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
}

const aisleRoot = document.getElementById('aisle');
if (aisleRoot) setupAisle(aisleRoot);
