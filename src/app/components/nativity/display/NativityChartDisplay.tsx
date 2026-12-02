"use client";

import React from "react";
import { api } from "~/trpc/react";
import NativityWorkbench, { type ChartMeta } from "../NativityWorkbench";

export default function NativityChartDisplay({
  chart,
  chartId,
  planets,
  aspects,
  angularDistances,
  planetaryProfiles,
  onDelete,
}: {
  chart: ChartMeta;
  chartId: string;
  planets: any[];
  aspects: any[];
  angularDistances: any[];
  planetaryProfiles: any[];
  onDelete?: () => void;
}) {
  const { data: planetsData } = api.nativity.getNativityPlanets.useQuery(
    { nativityChartId: chartId },
    { enabled: Boolean(chartId) },
  );

  return (
    <NativityWorkbench
      chart={chart}
      planets={planets}
      profiles={planetaryProfiles}
      personalities={planetsData?.planets}
      aspects={aspects}
      distances={angularDistances}
      onDelete={onDelete}
    />
  );
}
