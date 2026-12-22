// Checks of the built site, for what a reader would only notice on a slow
// link or on paper. Run `npm run build` first, then `npm test`; DOCS_DIST
// names another build to check.
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const dist = process.env.DOCS_DIST || fileURLToPath(new URL('../dist/', import.meta.url));
const astro = join(dist, '_astro');
const stylesheets = readdirSync(astro)
  .filter((name) => name.endsWith('.css'))
  .map((name) => readFileSync(join(astro, name), 'utf8'));

function pages(directory) {
  return readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === '_astro' || entry.name === 'pagefind' ? [] : pages(path);
    return entry.name.endsWith('.html') ? [path] : [];
  });
}

// The rules inside each `@media print { … }` of the stylesheets.
function printRules() {
  const blocks = [];
  for (const css of stylesheets) {
    for (let start = css.indexOf('@media print{'); start !== -1; start = css.indexOf('@media print{', start + 1)) {
      let depth = 0;
      let end = start + '@media print'.length;
      do {
        if (css[end] === '{') depth++;
        else if (css[end] === '}') depth--;
        end++;
      } while (depth > 0 && end < css.length);
      blocks.push(css.slice(start, end));
    }
  }
  return blocks.join('\n');
}

test('each page preloads the fonts its faces name, under hashed /_astro/ names', () => {
  // /_astro/ is what the origin caches for a year as immutable
  // (deploy/docs/Caddyfile in the main repository); a font anywhere else
  // is fetched again after each deployment and misses the first paint,
  // which font-display: optional then draws in the fallback.
  const faces = new Set(
    stylesheets.flatMap((css) => [...css.matchAll(/@font-face\{[^}]*?src:url\(["']?([^"')]+)["']?\)/g)].map((m) => m[1])),
  );
  assert.equal(faces.size, 2, `the faces' files: ${[...faces].join(', ')}`);
  for (const url of faces) {
    assert.match(url, /^\/_astro\/[\w-]+\.[\w-]{8}\.woff2$/, `${url} is not a hashed /_astro/ file`);
    assert.ok(existsSync(join(dist, url)), `${url} is not in the build`);
  }
  // Every page but the redirects, which only send the reader on.
  const all = pages(dist)
    .map((path) => [path, readFileSync(path, 'utf8')])
    .filter(([, html]) => !/<meta http-equiv="refresh"/.test(html));
  assert.ok(all.length > 10, `only ${all.length} pages`);
  for (const [page, html] of all) {
    const preloads = [...html.matchAll(/<link\b[^>]*\brel="preload"[^>]*>/g)]
      .map((m) => m[0])
      .filter((link) => /\bas="font"/.test(link));
    for (const link of preloads) assert.match(link, /\scrossorigin[\s=>]/, `${page}: ${link} has no crossorigin`);
    const hrefs = new Set(preloads.map((link) => /\bhref="([^"]+)"/.exec(link)[1]));
    assert.deepEqual(hrefs, faces, `${page} preloads other files than its faces`);
  }
});

test('printed, the code takes the light theme in either mode, as its well does', () => {
  // Expressive Code colors a span by var(--N), its theme's number; the
  // theme Starlight shows in light mode is --1.
  const light = /:root\[data-theme=["']?light["']?\] \.expressive-code:not\(\[data-theme=["']?dark["']?\]\) \.ec-line[^{]*\{color:var\(--(\d+)/;
  const shown = stylesheets.map((css) => light.exec(css)).find(Boolean);
  assert.ok(shown, "no Expressive Code rule for Starlight's light mode");
  const print = printRules();
  const rule = /(?:^|[{},])(:root )?\.expressive-code \.ec-line :where\(span\[style\^=["']?--["']?\]:not\(\[class\]\)\)\{color:var\(--(\d+)/m.exec(print);
  assert.ok(rule, 'no print rule colors the code');
  assert.equal(rule[2], shown[1], 'the print rule takes another theme than light mode');
});
