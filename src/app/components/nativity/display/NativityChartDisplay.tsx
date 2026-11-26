"use client";

import React from "react";
import { Orbit } from "lucide-react";
import { api } from "~/trpc/react";
import NativityChartOverview from "./NativityChartOverview";

export default function NativityChartDisplay({
  chartId,
  planets,
  aspects,
  angularDistances,
  planetaryProfiles,
}: any) {
  const { data: planetsData } = api.nativity.getNativityPlanets.useQuery(
    { nativityChartId: chartId },
    { enabled: Boolean(chartId) },
  );

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--color-primary-dark)]">
      {/* Command bar — no tabs, one continuous anatomy */}
      <header className="relative z-20 shrink-0 border-b border-[var(--color-ring-bronze)]/25 bg-[var(--color-primary-dark)]">
        <div className="flex items-center justify-between gap-4 px-4 py-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="rounded-lg border border-[var(--color-accent-orange)]/20 bg-[var(--color-accent-orange)]/10 p-2">
              <Orbit size={18} className="text-[var(--color-accent-orange)]" />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] font-black tracking-[0.3em] text-[var(--color-ring-bronze)]/60 uppercase">
                Chart systems
              </p>
              <h1 className="truncate text-sm font-black tracking-[0.16em] text-[var(--color-primary-light)] uppercase">
                Natal anatomy
              </h1>
            </div>
          </div>

          <div className="hidden shrink-0 items-center gap-2 rounded-full border border-[var(--color-ring-bronze)]/25 bg-[#22365d] px-3 py-1.5 sm:flex">
            <span className="text-[8px] font-black tracking-[0.2em] text-[var(--color-ring-bronze)]/60 uppercase">
              Manifest
            </span>
            <span className="font-mono text-[10px] text-[var(--color-primary-light)]/60">
              {String(chartId).slice(0, 8)}
            </span>
          </div>
        </div>
      </header>

      <main className="relative flex-1 overflow-hidden bg-[var(--color-primary-dark)] p-2 md:p-4">
        <div className="relative h-full w-full overflow-hidden rounded-[24px] border border-[var(--color-ring-bronze)]/40 bg-[var(--color-primary-light)] shadow-sm">
          <div className="custom-scrollbar h-full w-full overflow-y-auto p-3 sm:p-4 lg:overflow-hidden">
            <NativityChartOverview
              planets={planets}
              profiles={planetaryProfiles}
              personalities={planetsData?.planets}
              aspects={aspects}
              distances={angularDistances}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
