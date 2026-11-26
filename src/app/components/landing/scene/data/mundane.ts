import { colorForPlanet, normalizeStrength } from "./colors";
import { computeAspects } from "./aspects";
import type { SceneData } from "./types";

interface MundanePlanet {
  planet: string;
  longitude: number;
  speed?: number;
  isRetrograde?: boolean;
}

interface MundaneChart {
  planets: MundanePlanet[];
}

/** Maps the public `mundane.calculateChart` response into scene data. */
export function mundaneToSceneData(chart: MundaneChart): SceneData {
  const planets = chart.planets.map((planet) => ({
    name: planet.planet,
    color: colorForPlanet(planet.planet),
    strength: normalizeStrength(
      0.5 + Math.min(0.45, Math.abs(planet.speed ?? 0) / 2),
    ),
    longitude: planet.longitude,
  }));

  return {
    planets,
    aspects: computeAspects(planets),
    caption: "Mundane sky",
  };
}
