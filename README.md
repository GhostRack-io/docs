# GhostRack public documentation

This repository contains the public GhostRack documentation site. It uses
[Astro](https://astro.build/) and
[Starlight](https://starlight.astro.build/).

## Local development

```sh
npm ci
npm run dev
```

Create a production build with:

```sh
npm run build
```

The static output is written to `dist/`. `npm test` then checks the build
for what a reader would only notice on a slow link or on paper: the fonts'
preloads and caching, and the code's colors in print. It also checks the
Markdown copies and `llms.txt`.

## For AI agents

The build writes each page as Markdown at its address with `.md`
(`/using/rent.md`), and `llms.txt` as an index of them. `src/markdown.ts`
turns the site's components into plain Markdown, and the build fails on one it
does not know. `llms.txt` takes its order from `src/sidebar.mjs` and its texts
from the pages' descriptions. Caddy also answers a request that accepts
`text/markdown` with the copy at the page's own address.

## Theme and icons

`src/styles/theme.css` and the two Expressive Code themes in
`astro.config.mjs` carry the GhostRack website's theme, Signal Pro.
`src/fonts/` holds Instrument Sans and Geist Mono with their OFL licences.
The build serves them from `/_astro/` under hashed names, and
`src/components/Head.astro` preloads them. `src/icons/` holds the website's
icon set.

## Deployment

The site is served by a NixOS instance on GhostRack itself. `flake.nix`
builds it (`nix build`, with nixpkgs' Node 22) and holds the `docs` NixOS
system that serves it with Caddy (`nixos/docs.nix`).
