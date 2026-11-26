import { PLANETS, ASPECTS } from "../config";
import { colorForPlanet, normalizeStrength } from "./colors";
import type { SceneData } from "./types";

/**
 * Placeholder sky for first paint / failed fetches. Uses the curated cast
 * from config so the scene never renders empty.
 */
export function fallbackSceneData(): SceneData {
  const planets = PLANETS.map((planet) => ({
    name: planet.name.toUpperCase(),
    color: planet.color || colorForPlanet(planet.name),
    strength: normalizeStrength(planet.radius * 12),
    longitude: (planet.x + 0.85) * 210,
  }));

  return {
    planets,
    aspects: ASPECTS.map(([from, to]) => ({
      from: planets[from]!.name,
      to: planets[to]!.name,
      type: "aspect",
    })),
    caption: "Sample sky",
  };
}
