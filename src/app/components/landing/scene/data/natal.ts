import { colorForPlanet, normalizeStrength } from "./colors";
import type { SceneAspectData, SceneData } from "./types";

interface NatalPlanet {
  planet: string;
  longitude: number;
  strength?: number | null;
  colorCode?: string | null;
  relationships?: Array<{
    planet: string;
    relationshipType: string;
    aspectType?: string;
  }>;
}

interface NatalChart {
  planets: NatalPlanet[];
}

/** Maps `nativity.getNativityPlanets` into scene data. */
export function natalToSceneData(chart: NatalChart): SceneData {
  const planets = chart.planets.map((planet) => ({
    name: planet.planet,
    color: planet.colorCode || colorForPlanet(planet.planet),
    strength: normalizeStrength(planet.strength),
    longitude: planet.longitude,
  }));

  const seen = new Set<string>();
  const aspects: SceneAspectData[] = [];

  for (const planet of chart.planets) {
    for (const relationship of planet.relationships ?? []) {
      const key = [planet.planet, relationship.planet].sort().join("::");
      if (seen.has(key)) continue;
      seen.add(key);
      aspects.push({
        from: planet.planet,
        to: relationship.planet,
        type: relationship.aspectType || relationship.relationshipType,
      });
    }
  }

  return {
    planets,
    aspects,
    caption: "Natal chart",
  };
}
