# Icons

The website's icon set, one `<name>.svg` per icon, exported from the main
repository's `services/web/src/components/icon.rs` (the markup `icon()`
renders). Do not edit these files; regenerate them from the main repository:

```sh
DOCS_ICONS_DIR="$PWD/docs/public/src/icons" \
  cargo test -p ghostrack-web --lib -- --ignored write_docs_icons
```
