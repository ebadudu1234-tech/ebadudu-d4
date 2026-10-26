/* Paste into the browser console on any D4 page (or run it as a snippet).
   Rule: nothing may sit on top of a work's pictures or films. This finds every element whose
   position is fixed, absolute or sticky (the decorations), outside the work's own frames and
   outside the nav (the nav only floats in the empty band at the top of the page), and checks
   that its box does not touch any work picture or film. Fixed elements are checked at every
   half-screen of scrolling, since they move with the screen. Invisible elements (display:none,
   visibility:hidden, opacity 0, zero size) are skipped. Prints a table and returns the result. */
(async function checkOverlap() {
  const FRAMES = '.card-media, .cell, .p-hero';                       // where the work's pictures live
  const hiddenUp = (el) => {
    for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
      const c = getComputedStyle(p);
      if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity === 0) return true;
    }
    return false;
  };
  // boxes in screen coordinates; a fixed element can only cover what is on screen, so it is cut
  // to the screen first (the lid waiting above the screen, the skip link tucked away, are not over
  // anything)
  const box = (el, clip) => {
    const r = el.getBoundingClientRect();
    const b = { l: r.left, t: r.top, r: r.right, b: r.bottom };
    if (clip) { b.l = Math.max(b.l, 0); b.t = Math.max(b.t, 0); b.r = Math.min(b.r, innerWidth); b.b = Math.min(b.b, innerHeight); }
    b.w = Math.max(0, b.r - b.l); b.h = Math.max(0, b.b - b.t);
    return b;
  };
  const hit = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0.5 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0.5;
  const name = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (el.classList.length ? `.${[...el.classList].join('.')}` : '');

  const media = [...document.querySelectorAll('img, video')].filter((m) => m.closest(FRAMES) && !hiddenUp(m));
  const deco = [...document.querySelectorAll('body *')].filter((el) => {
    const pos = getComputedStyle(el).position;
    return ['fixed', 'absolute', 'sticky'].includes(pos)
      && !el.closest('.nav') && !el.closest(FRAMES) && !el.querySelector(FRAMES) && !el.matches('.sr-only');
  });

  const overlaps = [];
  const start = scrollY;
  const max = document.documentElement.scrollHeight - innerHeight;
  const stops = [];
  for (let y = 0; y <= max + 1; y += Math.max(200, innerHeight / 2)) stops.push(Math.min(y, max));
  for (const y of stops.length ? stops : [0]) {
    scrollTo(0, y);
    await new Promise((r) => setTimeout(r, 30));
    const pics = media.map((m) => [m, box(m, true)]).filter(([, r]) => r.w && r.h);   // the pictures on screen
    deco.forEach((d) => {
      if (hiddenUp(d)) return;
      const dr = box(d, getComputedStyle(d).position === 'fixed');
      if (!dr.w || !dr.h) return;
      pics.forEach(([m, mr]) => {
        if (hit(dr, mr)) overlaps.push({ decoration: name(d), position: getComputedStyle(d).position, picture: m.currentSrc?.split('/').slice(-2).join('/') || m.src, scrollY: Math.round(y) });
      });
    });
  }
  scrollTo(0, start);
  const unique = [...new Map(overlaps.map((o) => [`${o.decoration}|${o.picture}`, o])).values()];
  const result = {
    page: location.pathname + location.search,
    viewport: `${innerWidth}×${innerHeight}`,
    decorations: deco.length,
    pictures: media.length,
    overlaps: unique.length,
    pass: unique.length === 0,
  };
  console.table([result]);
  if (unique.length) console.table(unique);
  else console.log('✓ no fixed / absolute / sticky decoration touches a work picture or film');
  return { ...result, details: unique, checked: [...new Set(deco.map(name))] };
})();
