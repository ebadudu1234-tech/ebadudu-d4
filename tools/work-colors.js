/* Paste into the browser console on any D4 page (or run it as a snippet).
   Lists, for every work (or only the slugs you pass: workColors('550-cafe')), up to 14 colours
   taken from its own pictures (the cover thumbnail and the first 16 pictures), most striking first,
   each far enough from the others to be a real choice (near-black and near-white included: they
   often make the name's colour). Pick two that the work itself pairs (Daily
   Sprout: its green and its yellow) and write them in data.js as `color: '#rrggbb'` (the lid on the
   way to that work) and `ink: '#rrggbb'` (the work's name on it). Keep them far apart in lightness
   so the name reads (contrast 3:1 or more; contrast(a, b) below gives the number).
   Prints a table and shows the colours beside each cover; click the panel to close it. */
// how far apart two colours are in lightness (WCAG contrast ratio, 1–21); 3 or more reads as a big title
function contrast(a, b) {
  const lum = (h) => {
    const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
}
async function workColors(...slugs) {
  const works = PROJECTS.filter((p) => !slugs.length || slugs.includes(p.slug));
  const load = (src) => new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
    setTimeout(() => res(null), 15000);
  });
  const hsl = (r, g, b) => {
    [r, g, b] = [r / 255, g / 255, b / 255];
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2;
    return [hi === lo ? 0 : (hi - lo) / (1 - Math.abs(2 * l - 1)), l];
  };
  const hex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 60;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const out = {};
  for (const p of works) {
    const srcs = [`assets/thumbs/${p.slug}.jpg`, ...(MEDIA[p.slug] || []).map((m) => m.poster || m.src)
      .filter((s) => /\.(jpe?g|png|webp)$/i.test(s)).slice(0, 16)];
    const imgs = (await Promise.all(srcs.map(load))).filter(Boolean);
    // colours in 16 × 16 × 16 boxes; each box scored by how much of it there is and how vivid
    const boxes = new Map();
    imgs.forEach((img) => {
      ctx.clearRect(0, 0, 60, 60);
      ctx.drawImage(img, 0, 0, 60, 60);
      const d = ctx.getImageData(0, 0, 60, 60).data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        const k = (d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4);
        const b = boxes.get(k) || { n: 0, r: 0, g: 0, b: 0 };
        b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2];
        boxes.set(k, b);
      }
    });
    const ranked = [...boxes.values()].filter((b) => b.n >= 3).map((b) => {
      const rgb = [b.r / b.n, b.g / b.n, b.b / b.n];
      return { rgb, score: b.n * (0.05 + hsl(...rgb)[0]) };
    }).sort((a, b) => b.score - a.score);
    const picked = [];
    for (const c of ranked) {
      if (picked.every((q) => Math.hypot(...q.rgb.map((v, i) => v - c.rgb[i])) > 45)) picked.push(c);
      if (picked.length === 14) break;
    }
    out[p.slug] = picked.map((c) => hex(c.rgb));
  }
  console.table(Object.fromEntries(Object.entries(out).map(([slug, list]) => [slug, { color: bySlug(slug).color || '', ink: bySlug(slug).ink || '', ...list }])));
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;inset:0;z-index:999;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px;padding:16px;background:#fff;font:11px monospace;cursor:pointer';
  panel.innerHTML = Object.entries(out).map(([slug, list]) => `<div><div style="display:flex;height:110px">
    <img src="assets/thumbs/${slug}.jpg" style="width:40%;object-fit:cover">
    ${list.map((h) => `<div style="flex:1;background:${h}"></div>`).join('')}</div>${slug}: ${list.join(' ')}</div>`).join('');
  panel.addEventListener('click', () => panel.remove());
  document.body.append(panel);
  return out;
}
workColors();
