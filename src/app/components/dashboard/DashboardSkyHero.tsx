"use client";

import { useMemo } from "react";
import HeroScene from "../landing/scene/HeroScene";
import { natalToSceneData } from "../landing/scene/data/natal";
import { useActiveProfile } from "../profile/ActiveProfileProvider";
import { api } from "~/trpc/react";

/**
 * Same three-band scene as the landing page, held on the planetary band and
 * driven by the active profile's natal chart. Story panels follow below.
 */
export default function DashboardSkyHero() {
  const { activeChartId, activeChart, isAuthenticated } = useActiveProfile();

  const planetsQuery = api.nativity.getNativityPlanets.useQuery(
    { nativityChartId: activeChartId },
    {
      enabled: Boolean(activeChartId),
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  );

  const sceneData = useMemo(
    () => (planetsQuery.data ? natalToSceneData(planetsQuery.data) : undefined),
    [planetsQuery.data],
  );

  return (
    <section className="relative mb-5 h-[58vh] min-h-[380px] overflow-hidden rounded-[24px] border border-[var(--color-ring-bronze)]/35 bg-[var(--color-primary-dark)]">
      <HeroScene embedded progressOverride={0.5} data={sceneData} />

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-end justify-between gap-3 bg-gradient-to-t from-[var(--color-primary-dark)] via-[var(--color-primary-dark)]/70 to-transparent px-5 pt-20 pb-5">
        <div>
          <p className="font-mono text-[9px] font-bold tracking-[0.24em] text-[var(--color-accent-orange)] uppercase">
            Natal sky // live configuration
          </p>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-[var(--color-primary-light)] uppercase">
            {activeChart?.name ??
              (isAuthenticated ? "Choose a chart" : "Sample sky")}
          </h2>
        </div>
        <p className="font-mono text-[10px] font-bold tracking-[0.16em] text-[var(--color-primary-light)]/55 uppercase">
          {!isAuthenticated
            ? "Preview · sign in to load yours"
            : planetsQuery.isLoading
              ? "Syncing bodies"
              : `${sceneData?.planets.length ?? 0} bodies · ${sceneData?.aspects.length ?? 0} aspects`}
        </p>
      </div>
    </section>
  );
}
