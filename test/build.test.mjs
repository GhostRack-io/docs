// Checks of the built site, for what a reader would only notice on a slow
// link or on paper. Run `npm run build` first, then `npm test`; DOCS_DIST
// names another build to check.
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join, relative} from 'node:path';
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
  // (nixos/docs.nix); a font anywhere else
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

// The pages a reader opens: not the 404 page, nor the redirects.
function content() {
  return pages(dist)
    .map((path) => [relative(dist, path), readFileSync(path, 'utf8')])
    .filter(([path, html]) => path !== '404.html' && !/<meta http-equiv="refresh"/.test(html))
    .map(([path, html]) => ({html, markdown: path === 'index.html' ? 'index.md' : path.replace(/\/index\.html$/, '.md')}));
}

test('each page has a Markdown copy without the site\'s own syntax, and names it', () => {
  const all = content();
  assert.ok(all.length > 10, `only ${all.length} pages`);
  for (const {html, markdown} of all) {
    assert.match(html, new RegExp(`<link rel="alternate" type="text/markdown" href="/${markdown}"`), `${markdown} is not linked`);
    const text = readFileSync(join(dist, markdown), 'utf8');
    assert.match(text, /^# .+\n\n> .+\n/, `${markdown} has no title and description`);
    const prose = text.replace(/^([ >]*)(`{3,})[^`\n]*\n[\s\S]*?^[ >]*\2$/gm, '');
    assert.doesNotMatch(prose, /^\s*(?:import\s.*from|:::|<\/?(?:[A-Z][a-z]|div|span))|\]\(\//m, `${markdown} shows the site's syntax`);
  }
});

test('the Markdown copies link to pages and headings that exist', () => {
  const all = content();
  const ids = new Map(all.map(({html, markdown}) =>
    [markdown, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));
  let links = 0;
  for (const {markdown} of all) {
    const text = readFileSync(join(dist, markdown), 'utf8');
    for (const [, target, hash] of text.matchAll(/\]\((?:https:\/\/docs\.ghostrack\.io\/([^)#\s]*))?(?:#([^)\s]*))?\)/g)) {
      const page = target ?? markdown;
      assert.ok(ids.has(page), `${markdown} links to ${page}`);
      if (hash) assert.ok(ids.get(page).has(hash), `${markdown} links to ${page}#${hash}`);
      links++;
    }
  }
  assert.ok(links > 100, `only ${links} links`);
});

test('llms.txt lists every page but the home page', () => {
  const listed = [...readFileSync(join(dist, 'llms.txt'), 'utf8').matchAll(/^- \[.+\]\(https:\/\/docs\.ghostrack\.io\/(\S+\.md)\): .+$/gm)]
    .map((m) => m[1]);
  assert.deepEqual(listed.sort(), content().map(({markdown}) => markdown).filter((page) => page !== 'index.md').sort());
});
