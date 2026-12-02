"use client";
import React from "react";
import { Loader, AlertCircle, Trash2 } from "lucide-react";
import { api } from "~/trpc/react";
import NativityChartDisplay from "./display/NativityChartDisplay";

interface NativityChartViewerProps {
  chartId: string;
  onDelete: () => void;
}

export default function NativityChartViewer({
  chartId,
  onDelete,
}: NativityChartViewerProps) {
  const chartQuery = api.nativity.getChartById.useQuery({ id: chartId });

  if (chartQuery.isLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="flex flex-col items-center gap-2 text-stone-500">
          <Loader size={24} className="animate-spin text-[#E29626]" />
          <span className="text-xs">Loading chart...</span>
        </div>
      </div>
    );
  }

  if (chartQuery.isError) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="flex flex-col items-center gap-2 text-red-500/70">
          <AlertCircle size={24} />
          <span className="text-xs">Failed to load chart</span>
        </div>
      </div>
    );
  }

  if (!chartQuery.data) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="text-sm text-stone-500">Chart not found</div>
      </div>
    );
  }

  const chart = chartQuery.data;
  const profiles = chart.planetaryProfiles ?? [];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#eee4cd]">
      <div className="flex-1 overflow-hidden">
        <NativityChartDisplay
          chart={{
            id: chart.id,
            name: chart.name,
            birthDateTime: chart.birthDateTime,
            timezone: chart.timezone,
            locationName: chart.locationName,
            latitude: chart.latitude,
            longitude: chart.longitude,
            coordinateSystem: chart.coordinateSystem,
            createdAt: chart.createdAt,
          }}
          chartId={chartId}
          onDelete={onDelete}
          planets={profiles.map((p) => ({
            id: p.id,
            planet: p.planet,
            longitude: p.longitude,
            latitude: p.latitude ?? 0,
            speed: p.speed ?? 0,
            acceleration: p.acceleration ?? 0,
            direction: p.direction,
            houseCusp: p.houseCusp || 1,
            houseDegree: p.houseDegree || 0,
            houseSign: p.houseSign || "ARIES",
            dignity: p.dignity,
            strength: p.strength,
          }))}
          aspects={chart.aspects || []}
          angularDistances={chart.geometryIndex?.angularDistances || []}
          planetaryProfiles={profiles.map((p) => ({
            id: p.id,
            planet: p.planet,
            longitude: p.longitude,
            houseCusp: p.houseCusp || 1,
            houseSign: p.houseSign || "ARIES",
            direction: p.direction,
            dignityType: p.dignity || "Neutral",
            dignity: p.dignity || "Neutral",
            strength: p.strength ?? 0,
            primaryDomain: p.primaryDomain || "Unknown",
            secondaryDomain: p.secondaryDomain,
          }))}
        />
      </div>
    </div>
  );
}
