import type { RouterOutputs } from "~/trpc/react";

type States = RouterOutputs["mundane"]["derivePlanetaryStates"];

export interface SceneSignal {
  /** Mean manifestation strength across the operator-layer bodies (0–1). */
  manifestation: number;
  /** Mean tension level across the operator-layer bodies (0–1). */
  tension: number;
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

/**
 * Compress the per-planet operator states into the two scalar signals the
 * cosmic scene already understands: how present the figure is and how much
 * tension the field carries. No new axes are invented — both values come from
 * `vectorState` on `astroOntology.computePlanetaryState`.
 */
export function deriveSceneSignal(states?: States): SceneSignal | undefined {
  const entries = (states ?? []).flatMap((entry) =>
    entry.state ? [entry.state] : [],
  );
  if (entries.length === 0) return undefined;

  const mean = (pick: (state: (typeof entries)[number]) => number) =>
    entries.reduce((sum, entry) => sum + pick(entry), 0) / entries.length;

  return {
    manifestation: clamp01(
      mean((state) => Number(state.vectorState.manifestationStrength ?? 0)),
    ),
    tension: clamp01(
      mean((state) => Number(state.vectorState.tensionLevel ?? 0)),
    ),
  };
}
