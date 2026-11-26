const PLANET_COLORS: Record<string, string> = {
  SUN: "#e29626",
  MOON: "#1f3b2f",
  MERCURY: "#d9b25f",
  VENUS: "#7a2430",
  MARS: "#b23b2e",
  JUPITER: "#b9713a",
  SATURN: "#1a1d24",
  URANUS: "#4f7f96",
  NEPTUNE: "#3f6f8a",
  PLUTO: "#6b4a3f",
  MEAN_NODE: "#8a6a4a",
  TRUE_NODE: "#a07a52",
};

export function colorForPlanet(name: string) {
  return PLANET_COLORS[name.toUpperCase()] ?? "#d17a38";
}

export function normalizeStrength(value?: number | null) {
  if (typeof value !== "number" || Number.isNaN(value)) return 0.55;
  return value <= 1
    ? Math.max(0.25, Math.min(1, value))
    : Math.max(0.25, Math.min(1, value / 100));
}
