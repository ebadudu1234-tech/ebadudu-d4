// Version stamps for the Cloudflare build (the same job tools/make-deploy.ps1 does for a Netlify package).
// A browser keeps style.css and the scripts for an hour and the pictures for a day (_headers), so right
// after an upload a returning visitor would see new pages with old styles. Here every page asks for them
// as name?v=<first 8 of the file's hash>: a changed file has a new address and is fetched at once.
//
// It rewrites media.js and the five pages IN PLACE, so it only runs in a build (Cloudflare sets
// WORKERS_CI / CI) or with --force. Never run it in the source folder. Running it twice is harmless.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
if (!process.env.WORKERS_CI && !process.env.CI && !process.argv.includes('--force')) {
  console.log('stamp: not a build (no WORKERS_CI / CI), nothing changed. Use --force on a copy.');
  process.exit(0);
}
try {
  const hash = (algo, data) => createHash(algo).update(data).digest('hex').slice(0, 8);
  const at = (f) => join(site, f);

  // 1. the works' pictures and films: every address in media.js
  let media = readFileSync(at('media.js'), 'utf8');
  let files = 0;
  media = media.replace(/'(assets\/[^'?]+\.(?:jpg|jpeg|png|webp|gif|mp4|webm))(?:\?v=[0-9a-f]{8})?'/g, (hit, path) => {
    const file = at(path);
    if (!existsSync(file)) return `'${path}'`;
    files++;
    return `'${path}?v=${hash('md5', readFileSync(file))}'`;
  });
  writeFileSync(at('media.js'), media);

  // 2. the style sheet and the scripts, in the five pages
  const names = ['style.css', 'main.js', 'play.js', 'data.js', 'i18n.js', 'media.js'];
  const stamp = Object.fromEntries(names.map((f) => [f, hash('sha256', readFileSync(at(f)))]));
  let pages = 0;
  for (const page of readdirSync(site).filter((f) => f.endsWith('.html'))) {
    let html = readFileSync(at(page), 'utf8');
    for (const f of names) {
      const name = f.replace('.', '\\.');
      html = html.replace(new RegExp(`="${name}(?:\\?v=[0-9a-f]{8})?"`, 'g'), `="${f}?v=${stamp[f]}"`);
    }
    writeFileSync(at(page), html);
    pages++;
  }
  console.log(`stamp: ${files} addresses in media.js, ${names.length} files in ${pages} pages`);
} catch (err) {
  // a missing stamp only costs caching freshness; it must not stop a deploy
  console.log('stamp: skipped, ' + err.message);
}
