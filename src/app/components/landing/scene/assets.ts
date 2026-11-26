/**
 * Asset contract for the landing scene.
 *
 * Components import these keys instead of hardcoding public paths. The
 * canonical registry lives at public/assets/manifest.json (build + validate
 * with `npm run assets:build` / `npm run assets:validate`).
 */
export const COSMIC_BASE = "/layers/cosmic";
export const COSMIC_MANIFEST_URL = "/layers/cosmic/manifest.json";
export const COSMIC_OVERLAY_URL = `${COSMIC_BASE}/overlay.webp`;
export const KAALPURUSHA_MODEL_URL = "/models/kaalpurusha-player.glb";
export const SCORE_URL = "/audio/music/as-above-so-below_sf2_v01.mp3";
