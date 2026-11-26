export interface ScenePlanetData {
  name: string;
  color: string;
  /** 0–1, drives node size. */
  strength: number;
  /** Sidereal longitude, 0–360. */
  longitude: number;
}

export interface SceneAspectData {
  from: string;
  to: string;
  /** conjunction | opposition | trine | square | sextile | … */
  type: string;
}

export interface SceneData {
  planets: ScenePlanetData[];
  aspects: SceneAspectData[];
  /** Human label for the sky being shown (chart name / "Mundane sky"). */
  caption?: string;
}
