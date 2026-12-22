# GhostRack public documentation

This repository contains the public GhostRack documentation site. It uses
[Astro](https://astro.build/) and
[Starlight](https://starlight.astro.build/), and is included at `docs/public`
in the main GhostRack repository as a pinned Git submodule.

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
preloads and caching, and the code's colors in print.

## Theme and icons

`src/styles/theme.css` copies the website's theme, Signal Pro: its tokens
are the `[light]`, `[dark]` and `[shape]` values of the main repository's
`services/web/theme/signal.toml`, and its rules follow
`services/web/assets/css/site.css`; change them together. The code blocks'
two Expressive Code themes in `astro.config.mjs` carry the same colors.
`src/fonts/` holds copies of the main repository's
`services/web/assets/fonts/` (Instrument Sans and Geist Mono with their OFL
licences); change them together too. The build serves them from `/_astro/`
under hashed names, as the website hashes its own, and
`src/components/Head.astro` preloads them. `src/icons/` holds the website's icon
set, regenerated from the main repository with
`DOCS_ICONS_DIR="$PWD/docs/public/src/icons" cargo test -p ghostrack-web --lib -- --ignored write_docs_icons`.

## Deployment

The site is served by NixOS instances on GhostRack itself. `flake.nix` builds
it (`nix build`, with nixpkgs' Node 22) and holds the two instances' systems:

- `docs`: Caddy serving the site
- `deployer`: checks `main` every 5 minutes and deploys `docs` from each new
  commit with `ghost nixos deploy` and a Deploy key

A commit to `main` is live within minutes once its build succeeds; one that
fails leaves the site as it was. A change to `deployer` itself is deployed
with `ghost nixos deploy INSTANCE --flake .#deployer`.

Documentation releases use this sequence:

1. Commit and push the documentation change to `main`; it is live within
   minutes.
2. Update the `docs/public` submodule pointer in the main GhostRack repository.

The main repository records the documentation version associated with its
source tree.
