# Asset pipeline

The scene never hardcodes asset paths. Everything resolves through:

- `public/assets/manifest.json` — generated registry (type, path, size, alpha, meta)
- `src/app/components/landing/scene/assets.ts` — typed keys the components import

## Commands

```bash
npm run assets:build      # rescan public folders, regenerate the registry
npm run assets:validate   # fail on missing files, wrong sizes, missing alpha
npm run assets:report     # write reports/assets.html — visual asset board
```

Open `reports/assets.html` in the browser after any art swap. It shows the
draw order (back to front), thumbnails, dimensions, alpha, house/sign metadata
and pass/fail per asset. The folder is gitignored.

Run `assets:build` after adding/replacing art, then `assets:validate` before committing.

## Contract

- Canvas size is fixed per asset family; rebuilds must keep the same dimensions.
- Sprites (`house-*`, `planet-*`) must keep an alpha channel.
- House entries carry `meta.sign` and `meta.house`; the scene uses them for navigation.
- Models/audio are verified by byte size; a changed file requires `assets:build`.
- Paths are lowercase, no spaces, under `/public`.

## Swapping final art

1. Export at the same canvas and alpha as the blockout.
2. Drop into `public/layers/cosmic/` with the same filename.
3. `npm run assets:build && npm run assets:validate`.
4. Check the scene; no React changes required.

## 3D models

Place glTF under `public/models/`. Origin at feet, +Z facing camera, metres, rig bones named. Add LODs when the final model lands.
