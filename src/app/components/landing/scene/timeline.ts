import { BAND_HEIGHT, PHASES, type BandId } from "./config";

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export const smoothstep = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Scroll → vertical band travel, in band heights (0 → 2).
 * Each band gets a dwell plateau so the camera does not drift constantly.
 */
export function bandShift(progress: number) {
  const p = clamp01(progress);

  if (p <= 0.2) return 0;
  if (p <= 0.4) return smoothstep((p - 0.2) / 0.2);
  if (p <= 0.62) return 1;
  if (p <= 0.8) return 1 + smoothstep((p - 0.62) / 0.18);
  return 2;
}

/** Horizontal pan inside the planetary band, in viewport-width fractions. */
export function planetaryPan(progress: number) {
  return lerp(0.16, -0.16, smoothstep((progress - PHASES.planetary[0]) / 0.32));
}

/** How far through the sky panorama the abstract band has travelled. */
export function skyLocal(progress: number) {
  return smoothstep(progress / 0.42);
}

/** A band's own 0–1 progress, for in-band choreography. */
export function bandLocal(progress: number, band: BandId) {
  const [start, end] = PHASES[band];
  return clamp01((progress - start) / Math.max(0.001, end - start));
}

export function bandForProgress(progress: number): BandId {
  if (progress < PHASES.planetary[0]) return "abstract";
  if (progress < PHASES.mundane[0]) return "planetary";
  return "mundane";
}

/** World-space Y offset applied to each band group. */
export function bandOffsetY(progress: number, index: number) {
  return bandShift(progress) * BAND_HEIGHT - index * BAND_HEIGHT;
}
