import { db } from "~/server/db";
import { computePlanetaryState } from "~/server/services/astroOntology";
import { TransitCalculator } from "~/server/services/transitCalculator";
import { LATENT_AXES } from "~/lib/latentAxes";

const ASPECT_ORBS: Record<string, number> = {
  conjunction: 8,
  sextile: 6,
  square: 8,
  trine: 8,
  opposition: 8,
  quincunx: 6,
};

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const normalizeSigned = (value: number) => clamp01((value + 1) / 2);

const mean = (values: number[]) =>
  values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : 0;

const angularDifference = (from: number, to: number) => {
  let diff = to - from;
  while (diff > 180) diff -= 360;
  while (diff < -180) diff += 360;
  return diff;
};

function detectAspects(natalLongitude: number, transitLongitude: number) {
  const diff = angularDifference(natalLongitude, transitLongitude);
  const aspects: Array<{ aspectType: string; orb: number }> = [];

  for (const [name, allowedOrb] of Object.entries(ASPECT_ORBS)) {
    const angle =
      name === "conjunction"
        ? 0
        : name === "sextile"
          ? 60
          : name === "square"
            ? 90
            : name === "trine"
              ? 120
              : name === "opposition"
                ? 180
                : 150;

    const orb = Math.min(
      Math.abs(Math.abs(diff) - angle),
      360 - Math.abs(Math.abs(diff) - angle),
    );
    if (orb <= allowedOrb) {
      aspects.push({
        aspectType: name.toUpperCase(),
        orb: Number(orb.toFixed(2)),
      });
    }
  }

  return aspects;
}

const dayKey = (date: Date) =>
  new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12),
  );

function parseJson<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value as T;
}

function topAxes(vector: Record<string, number>, limit = 8) {
  return Object.entries(vector)
    .filter(([, value]) => Number.isFinite(value))
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, limit)
    .map(([axis, value]) => ({ axis, value: Number(value.toFixed(4)) }));
}

interface ChartForTemporal {
  id: string;
  latitude: number | null;
  longitude: number | null;
  planetaryProfiles: Array<{
    planet: string;
    longitude: number;
    houseCusp: number | null;
    houseSign: string | null;
  }>;
}

/**
 * Builds the three temporal layers for one day and persists them.
 *
 * StateVector  — the transit snapshot + per-planet 54-axis state.
 * PurposeState — intent/priorities/constraints distilled from that state.
 * ConsciousnessState — the aggregate field, scores and trajectory.
 */
export async function buildTemporalDay(chart: ChartForTemporal, date: Date) {
  const timestamp = dayKey(date);
  const transit = new TransitCalculator();
  const snapshot = await transit.getTransitSnapshot(
    timestamp,
    chart.latitude ?? 0,
    chart.longitude ?? 0,
  );

  const transitByPlanet = new Map(
    snapshot.planets.map((planet) => [planet.planet, planet]),
  );

  const planetaryStates = [];
  const couplingStates: Array<{
    planet: string;
    withPlanet: string;
    aspectType: string;
    orb: number;
  }> = [];

  for (const profile of chart.planetaryProfiles) {
    const transitPlanet = transitByPlanet.get(profile.planet);
    if (!transitPlanet) continue;

    // Aspects are transit body → natal point, across the whole chart.
    const aspects = snapshot.planets.flatMap((other) =>
      detectAspects(profile.longitude, other.longitude).map((aspect) => ({
        ...aspect,
        transitPlanet: other.planet,
      })),
    );

    const intensity = Math.min(
      100,
      aspects.reduce(
        (sum, aspect) => sum + Math.max(0, 8 - aspect.orb) * 10,
        0,
      ),
    );

    const state = await computePlanetaryState({
      planet: profile.planet,
      sign: transitPlanet.zodiacSign,
      house: profile.houseCusp ?? 1,
      natalLongitude: profile.longitude,
      currentLongitude: transitPlanet.longitude,
      movementDegrees: angularDifference(
        profile.longitude,
        transitPlanet.longitude,
      ),
      intensity,
      activeAspects: aspects.map((aspect) => ({
        aspectType: aspect.aspectType,
      })),
    });

    const latent = Array.isArray(state.vectorState.latentVector)
      ? Object.fromEntries(
          LATENT_AXES.map((axis, index) => [
            axis,
            Number(state.vectorState.latentVector[index] ?? 0),
          ]),
        )
      : {};

    for (const aspect of aspects) {
      couplingStates.push({
        planet: profile.planet,
        withPlanet: aspect.transitPlanet,
        aspectType: aspect.aspectType,
        orb: aspect.orb,
      });
    }

    planetaryStates.push({
      planet: profile.planet,
      natalLongitude: profile.longitude,
      natalHouse: profile.houseCusp ?? 1,
      natalSign: profile.houseSign ?? "ARIES",
      transitLongitude: Number(transitPlanet.longitude.toFixed(4)),
      transitSign: transitPlanet.zodiacSign,
      movementDegrees: Number(
        angularDifference(profile.longitude, transitPlanet.longitude).toFixed(
          4,
        ),
      ),
      intensity: Number(intensity.toFixed(2)),
      speed: Number(transitPlanet.speed.toFixed(4)),
      retrograde: transitPlanet.isRetrograde,
      aspects,
      latent,
      cognitionState: state.cognitionState,
      symbolicState: state.symbolicState,
      vectorState: {
        symbolicPressure: state.vectorState.symbolicPressure,
        tensionLevel: state.vectorState.tensionLevel,
        integrationDifficulty: state.vectorState.integrationDifficulty,
        manifestationStrength: state.vectorState.manifestationStrength,
      },
    });
  }

  const aggregate: Record<string, number> = {};
  for (const axis of LATENT_AXES) {
    aggregate[axis] = Number(
      mean(planetaryStates.map((planet) => planet.latent[axis] ?? 0)).toFixed(
        4,
      ),
    );
  }

  const dispersion = mean(
    Object.values(aggregate).map((value) =>
      Math.abs(value - mean(Object.values(aggregate))),
    ),
  );
  const entropyScore = clamp01(dispersion * 2);
  const coherenceScore = normalizeSigned(aggregate.coherence ?? 0);
  const tensionScore = clamp01(
    mean(planetaryStates.map((planet) => planet.vectorState.tensionLevel ?? 0)),
  );
  const noveltyScore = normalizeSigned(aggregate.novelty ?? 0);

  const archetypeCounts = new Map<string, number>();
  for (const planet of planetaryStates) {
    for (const archetype of planet.symbolicState.archetypes ?? []) {
      archetypeCounts.set(archetype, (archetypeCounts.get(archetype) ?? 0) + 1);
    }
  }
  const dominantArchetypes = [...archetypeCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([archetype]) => archetype);

  const houseCounts = new Map<number, number>();
  for (const planet of planetaryStates) {
    const house = planet.natalHouse;
    houseCounts.set(house, (houseCounts.get(house) ?? 0) + 1);
  }
  const lifeArena =
    [...houseCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 1;

  const purposeWeights = Object.fromEntries(
    topAxes(aggregate, 12).map(({ axis, value }) => [
      axis,
      Number(
        (
          Math.abs(value) /
          Math.max(
            0.0001,
            topAxes(aggregate, 12).reduce(
              (sum, item) => sum + Math.abs(item.value),
              0,
            ),
          )
        ).toFixed(4),
      ),
    ]),
  );

  const constraintFlags = [
    tensionScore > 0.55 ? "high_tension" : null,
    coherenceScore < 0.4 ? "low_coherence" : null,
    entropyScore > 0.6 ? "high_entropy" : null,
    planetaryStates.filter((planet) => planet.retrograde).length >= 2
      ? "retrograde_cluster"
      : null,
  ].filter(Boolean) as string[];

  const previous = await db.consciousnessState.findFirst({
    where: {
      nativityChartId: chart.id,
      timestamp: { lt: timestamp },
    },
    orderBy: { timestamp: "desc" },
  });
  const previousState = await db.stateVector.findFirst({
    where: {
      nativityChartId: chart.id,
      timestamp: { lt: timestamp },
    },
    orderBy: { timestamp: "desc" },
  });

  const previousPlanets = parseJson<
    Array<{
      planet: string;
      transitSign: string;
      aspects?: Array<{
        aspectType: string;
        orb: number;
        transitPlanet?: string;
      }>;
    }>
  >(previousState?.planetaryStates, []);

  const events: Array<{
    kind: "ingress" | "aspect";
    title: string;
    body: string;
    key: string;
  }> = [];

  const dateKey = timestamp.toISOString().slice(0, 10);
  for (const planet of planetaryStates) {
    const before = previousPlanets.find(
      (entry) => entry.planet === planet.planet,
    );

    if (before && before.transitSign !== planet.transitSign) {
      events.push({
        kind: "ingress",
        title: `${planet.planet} entered ${planet.transitSign}`,
        body: `${planet.planet} ingressed from ${before.transitSign} to ${planet.transitSign}.`,
        key: `${dateKey}:ingress:${planet.planet}:${planet.transitSign}`,
      });
    }

    const beforeAspects = new Set(
      (before?.aspects ?? []).map(
        (aspect) => `${aspect.transitPlanet ?? ""}:${aspect.aspectType}`,
      ),
    );
    let aspectEvents = events.filter((event) => event.kind === "aspect").length;
    const importantAspects = new Set([
      "CONJUNCTION",
      "OPPOSITION",
      "SQUARE",
      "TRINE",
    ]);
    for (const aspect of planet.aspects ?? []) {
      const key = `${aspect.transitPlanet}:${aspect.aspectType}`;
      if (beforeAspects.has(key)) continue;
      if (!importantAspects.has(aspect.aspectType) || aspect.orb > 1.5)
        continue;
      if (aspectEvents >= 6) break;

      events.push({
        kind: "aspect",
        title: `${aspect.transitPlanet} ${aspect.aspectType} natal ${planet.planet}`,
        body: `Transit ${aspect.transitPlanet} forms a ${aspect.aspectType} to natal ${planet.planet} at ${aspect.orb}° orb.`,
        key: `${dateKey}:aspect:${aspect.transitPlanet}:${planet.planet}:${aspect.aspectType}`,
      });
      aspectEvents += 1;
    }
  }
  const previousVector = parseJson<Record<string, number>>(
    previous?.latentVector,
    {},
  );
  const trajectoryVector = Object.fromEntries(
    LATENT_AXES.map((axis) => [
      axis,
      Number(((aggregate[axis] ?? 0) - (previousVector[axis] ?? 0)).toFixed(4)),
    ]),
  );

  const planetaryStatesJson = JSON.stringify(planetaryStates);
  const aspectStatesJson = JSON.stringify(couplingStates);
  const aggregateJson = JSON.stringify(aggregate);

  const stateVector = await upsertStateVector(chart.id, timestamp, {
    planetaryStates: planetaryStatesJson,
    aspectStates: aspectStatesJson,
    narratives: JSON.stringify({
      dominantArchetypes,
      lifeArena,
      topAxes: topAxes(aggregate, 8),
    }),
    confidenceLevel: Number((1 - entropyScore).toFixed(4)),
    entropyScore,
  });

  const purposeState = await upsertPurposeState(chart.id, timestamp, {
    planetaryStates: planetaryStatesJson,
    aspectStates: aspectStatesJson,
    narratives: JSON.stringify({ dominantArchetypes, lifeArena }),
    intentSignals: JSON.stringify(topAxes(aggregate, 5)),
    priorityWeights: JSON.stringify(purposeWeights),
    constraintFlags: JSON.stringify(constraintFlags),
    purposeVector: aggregateJson,
    computedAt: new Date(),
    confidenceLevel: Number((1 - entropyScore).toFixed(4)),
    entropyScore,
  });

  const consciousnessState = await upsertConsciousnessState(
    chart.id,
    timestamp,
    {
      existentialField: {
        dominantArchetypes,
        lifeArena,
        emotionalClimate:
          planetaryStates
            .map((planet) => planet.symbolicState.shadowExpression)
            .filter(Boolean)[0] ?? "neutral",
      },
      cognitiveField: {
        agency: Number(
          mean(
            planetaryStates.map((planet) => planet.cognitionState.agency ?? 0),
          ).toFixed(4),
        ),
        stability: Number(
          mean(
            planetaryStates.map(
              (planet) => planet.cognitionState.stability ?? 0,
            ),
          ).toFixed(4),
        ),
        abstraction: Number(
          mean(
            planetaryStates.map(
              (planet) => planet.cognitionState.abstraction ?? 0,
            ),
          ).toFixed(4),
        ),
        novelty: Number(
          mean(
            planetaryStates.map((planet) => planet.cognitionState.novelty ?? 0),
          ).toFixed(4),
        ),
        coherence: Number(
          mean(
            planetaryStates.map(
              (planet) => planet.cognitionState.coherence ?? 0,
            ),
          ).toFixed(4),
        ),
        sociality: Number(
          mean(
            planetaryStates.map(
              (planet) => planet.cognitionState.sociality ?? 0,
            ),
          ).toFixed(4),
        ),
        futureOrientation: Number(
          mean(
            planetaryStates.map(
              (planet) => planet.cognitionState.futureOrientation ?? 0,
            ),
          ).toFixed(4),
        ),
      },
      planetaryStates,
      couplingStates,
      entropyScore,
      coherenceScore,
      tensionScore,
      noveltyScore,
      trajectoryVector,
      latentVector: aggregate,
      simulationSource: "transit",
      confidenceScore: Number((1 - entropyScore).toFixed(4)),
    },
  );

  return {
    date: timestamp.toISOString(),
    stateVectorId: stateVector.id,
    purposeStateId: purposeState.id,
    consciousnessStateId: consciousnessState.id,
    state: { entropyScore, confidence: Number((1 - entropyScore).toFixed(3)) },
    purpose: {
      intentSignals: topAxes(aggregate, 5),
      priorityWeights: purposeWeights,
      constraintFlags,
    },
    consciousness: {
      coherenceScore,
      tensionScore,
      noveltyScore,
      entropyScore,
      dominantArchetypes,
      lifeArena,
      latentVector: aggregate,
      trajectoryVector,
    },
    events,
  };
}

async function upsertStateVector(
  chartId: string,
  timestamp: Date,
  data: {
    planetaryStates: string;
    aspectStates: string;
    narratives: string;
    confidenceLevel: number;
    entropyScore: number;
  },
) {
  const existing = await db.stateVector.findFirst({
    where: { nativityChartId: chartId, timestamp },
  });

  if (existing) {
    return db.stateVector.update({ where: { id: existing.id }, data });
  }

  return db.stateVector.create({
    data: {
      nativityChartId: chartId,
      timestamp,
      timestampMicro: BigInt(timestamp.getTime()) * 1000n,
      eventLayer: true,
      patternLayer: true,
      archetypeLayer: true,
      ...data,
    },
  });
}

async function upsertPurposeState(
  chartId: string,
  timestamp: Date,
  data: {
    planetaryStates: string;
    aspectStates: string;
    narratives: string;
    intentSignals: string;
    priorityWeights: string;
    constraintFlags: string;
    purposeVector: string;
    computedAt: Date;
    confidenceLevel: number;
    entropyScore: number;
  },
) {
  const existing = await db.purposeState.findFirst({
    where: { nativityChartId: chartId, timestamp },
  });

  if (existing) {
    return db.purposeState.update({ where: { id: existing.id }, data });
  }

  return db.purposeState.create({
    data: {
      nativityChartId: chartId,
      timestamp,
      timestampMicro: BigInt(timestamp.getTime()) * 1000n,
      ...data,
    },
  });
}

async function upsertConsciousnessState(
  chartId: string,
  timestamp: Date,
  data: {
    existentialField: unknown;
    cognitiveField: unknown;
    planetaryStates: unknown;
    couplingStates: unknown;
    entropyScore: number;
    coherenceScore: number;
    tensionScore: number;
    noveltyScore: number;
    trajectoryVector: unknown;
    latentVector: unknown;
    simulationSource: string;
    confidenceScore: number;
  },
) {
  const existing = await db.consciousnessState.findFirst({
    where: { nativityChartId: chartId, timestamp },
  });

  if (existing) {
    return db.consciousnessState.update({ where: { id: existing.id }, data });
  }

  return db.consciousnessState.create({
    data: {
      nativityChartId: chartId,
      timestamp,
      timestampMicro: BigInt(timestamp.getTime()) * 1000n,
      vectorVersion: "v1",
      ...data,
    },
  });
}

export async function buildTemporalRange(
  chart: ChartForTemporal,
  start: Date,
  end: Date,
  maxDays = 90,
) {
  const days: Date[] = [];
  for (
    let cursor = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()),
    );
    cursor <= end && days.length < maxDays;
    cursor = new Date(cursor.getTime() + 86_400_000)
  ) {
    days.push(cursor);
  }

  const results = [];
  for (const day of days) {
    results.push(await buildTemporalDay(chart, day));
  }
  return results;
}

export async function getTemporalRange(
  chartId: string,
  start: Date,
  end: Date,
) {
  // The stored timestamp is local-noon UTC for each day; a date-only end
  // would exclude the final day, so query up to the next midnight.
  const endExclusive = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate() + 1),
  );

  const [states, purposes, consciousness] = await Promise.all([
    db.stateVector.findMany({
      where: {
        nativityChartId: chartId,
        timestamp: { gte: start, lt: endExclusive },
      },
      orderBy: { timestamp: "asc" },
    }),
    db.purposeState.findMany({
      where: {
        nativityChartId: chartId,
        timestamp: { gte: start, lt: endExclusive },
      },
      orderBy: { timestamp: "asc" },
    }),
    db.consciousnessState.findMany({
      where: {
        nativityChartId: chartId,
        timestamp: { gte: start, lt: endExclusive },
      },
      orderBy: { timestamp: "asc" },
    }),
  ]);

  const purposeByDate = new Map(
    purposes.map((purpose) => [purpose.timestamp.toISOString(), purpose]),
  );
  const consciousnessByDate = new Map(
    consciousness.map((entry) => [entry.timestamp.toISOString(), entry]),
  );

  return states.map((state) => {
    const date = state.timestamp.toISOString();
    const purpose = purposeByDate.get(date);
    const field = consciousnessByDate.get(date);

    return {
      date,
      state: {
        entropyScore: state.entropyScore,
        confidenceLevel: state.confidenceLevel,
        planetCount: parseJson<unknown[]>(state.planetaryStates, []).length,
        aspectCount: parseJson<unknown[]>(state.aspectStates, []).length,
      },
      purpose: purpose
        ? {
            intentSignals: parseJson(purpose.intentSignals, []),
            priorityWeights: parseJson(purpose.priorityWeights, {}),
            constraintFlags: parseJson(purpose.constraintFlags, []),
            entropyScore: purpose.entropyScore,
            confidenceLevel: purpose.confidenceLevel,
          }
        : null,
      consciousness: field
        ? {
            existentialField: field.existentialField,
            cognitiveField: field.cognitiveField,
            entropyScore: field.entropyScore,
            coherenceScore: field.coherenceScore,
            tensionScore: field.tensionScore,
            noveltyScore: field.noveltyScore,
            latentVector: field.latentVector,
            trajectoryVector: field.trajectoryVector,
          }
        : null,
    };
  });
}
