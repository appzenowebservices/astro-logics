import type { SceneAspectData, ScenePlanetData } from "./types";

const ASPECTS = [
  { type: "conjunction", angle: 0, orb: 8 },
  { type: "opposition", angle: 180, orb: 8 },
  { type: "trine", angle: 120, orb: 6 },
  { type: "square", angle: 90, orb: 6 },
  { type: "sextile", angle: 60, orb: 4 },
];

/**
 * Computes the major aspects from a set of sidereal longitudes.
 * Used for the public mundane sky, which has no stored relationship data.
 */
export function computeAspects(planets: ScenePlanetData[]): SceneAspectData[] {
  const aspects: SceneAspectData[] = [];

  for (let a = 0; a < planets.length; a += 1) {
    for (let b = a + 1; b < planets.length; b += 1) {
      const first = planets[a]!;
      const second = planets[b]!;

      let distance = Math.abs(first.longitude - second.longitude);
      if (distance > 180) distance = 360 - distance;

      for (const aspect of ASPECTS) {
        if (Math.abs(distance - aspect.angle) <= aspect.orb) {
          aspects.push({
            from: first.name,
            to: second.name,
            type: aspect.type,
          });
          break;
        }
      }
    }
  }

  return aspects;
}
