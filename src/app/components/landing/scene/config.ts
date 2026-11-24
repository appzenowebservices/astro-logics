export type BandId = "abstract" | "planetary" | "mundane";

export const PALETTE = {
  cosmic: "#173247",
  sky: "#67b7d9",
  maroon: "#8b4a45",
  olive: "#4f6b3a",
  cream: "#efe7d2",
  orange: "#d17a38",
  navy: "#2a4170",
} as const;

export const CAMERA = {
  fov: 50,
  near: 0.1,
  far: 400,
  /** Depth of band content. */
  bandZ: -30,
  /** Depth of the abstract sky panorama. */
  skyZ: -50,
} as const;

/** Visible world height of one band at CAMERA.bandZ. */
export const BAND_HEIGHT =
  2 * Math.tan((CAMERA.fov * Math.PI) / 360) * Math.abs(CAMERA.bandZ);

/** Page-scroll ranges (0–1) for each band's moment in the spotlight. */
export const PHASES: Record<BandId, [number, number]> = {
  abstract: [0, 0.3],
  planetary: [0.3, 0.68],
  mundane: [0.68, 1],
};

/**
 * Section offsets inside the 66.7s score (bars at 66 BPM).
 * Above = 0s · Threshold = bar 9 ≈ 29.1s · Below = bar 10 ≈ 32.7s.
 */
export const SCORE_SECTIONS: Record<BandId, number> = {
  abstract: 0,
  planetary: 29.1,
  mundane: 32.7,
};

export interface PlanetSpec {
  name: string;
  color: string;
  /** Position across the planetary band, in viewport-width fractions. */
  x: number;
  /** Vertical offset in viewport-height fractions. */
  y: number;
  radius: number;
}

/** Placeholder planetary cast — replace with real chart data later. */
export const PLANETS: PlanetSpec[] = [
  { name: "Moon", color: "#1f3b2f", x: -0.55, y: 0.12, radius: 0.055 },
  { name: "Venus", color: "#7a2430", x: -0.3, y: 0.28, radius: 0.05 },
  { name: "Mars", color: "#b23b2e", x: -0.12, y: -0.18, radius: 0.06 },
  { name: "Sun", color: "#e29626", x: 0.1, y: 0.22, radius: 0.08 },
  { name: "Mercury", color: "#d9b25f", x: 0.28, y: -0.1, radius: 0.042 },
  { name: "Jupiter", color: "#b9713a", x: 0.46, y: 0.18, radius: 0.07 },
  { name: "Saturn", color: "#1a1d24", x: 0.62, y: -0.12, radius: 0.062 },
  { name: "Neptune", color: "#4f7f96", x: 0.82, y: 0.1, radius: 0.05 },
];

/** Planet-index pairs whose relationship lines should be visible. */
export const ASPECTS: Array<[number, number]> = [
  [0, 3],
  [1, 4],
  [2, 5],
  [3, 6],
  [0, 6],
  [4, 7],
  [2, 7],
];

export const SCENE_STAGE_HEIGHT_VH = 300;
