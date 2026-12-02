"use client";

import React, { useMemo, useState } from "react";
import { Layers, Loader2, Sparkles } from "lucide-react";
import { api, type RouterOutputs } from "~/trpc/react";

type TemporalDay =
  RouterOutputs["nativity"]["getTemporalTimeline"]["timeline"][number];

const isoDay = (date: Date) => date.toISOString().slice(0, 10);
const daysAgo = (days: number) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return isoDay(date);
};

const SERIES = [
  { key: "coherence", label: "Coherence", color: "#2a4170" },
  { key: "tension", label: "Tension", color: "#d17a38" },
  { key: "novelty", label: "Novelty", color: "#4f8a6d" },
  { key: "entropy", label: "Entropy", color: "#c59b7d" },
] as const;

function scoreFor(day: TemporalDay, key: (typeof SERIES)[number]["key"]) {
  const field = day.consciousness;
  if (!field) return 0;
  if (key === "coherence") return field.coherenceScore;
  if (key === "tension") return field.tensionScore;
  if (key === "novelty") return field.noveltyScore;
  return field.entropyScore;
}

function TemporalChart({
  days,
  sarvatobhadra,
}: {
  days: TemporalDay[];
  sarvatobhadra: Array<{ date: string; overallAuspiciousness: number }>;
}) {
  const width = 880;
  const height = 240;
  const padding = 34;
  const innerWidth = width - padding * 2;
  const innerHeight = height - padding * 2;
  const step = days.length > 1 ? innerWidth / (days.length - 1) : 0;

  const scoreByDate = useMemo(
    () =>
      new Map(
        sarvatobhadra.map((entry) => [
          entry.date.slice(0, 10),
          entry.overallAuspiciousness,
        ]),
      ),
    [sarvatobhadra],
  );

  const xFor = (index: number) => padding + index * step;
  const yFor = (value: number) =>
    padding + innerHeight - Math.max(0, Math.min(1, value)) * innerHeight;

  return (
    <div className="overflow-x-auto rounded-xl border border-[#c59b7d]/40 bg-[#fffdf7] p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[11px] font-black tracking-[0.16em] text-[#1e325c]/60 uppercase">
          Sarvatobhadra base · temporal overlay
        </p>
        <div className="flex flex-wrap gap-3">
          {SERIES.map((series) => (
            <span
              key={series.key}
              className="flex items-center gap-1 font-mono text-[10px] font-semibold text-[#1e325c]/55"
            >
              <span
                className="h-1.5 w-4 rounded-full"
                style={{ backgroundColor: series.color }}
              />
              {series.label}
            </span>
          ))}
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[720px]">
        <line
          x1={padding}
          x2={width - padding}
          y1={height - padding}
          y2={height - padding}
          stroke="#1e325c"
          strokeOpacity="0.15"
        />
        <line
          x1={padding}
          x2={width - padding}
          y1={padding}
          y2={padding}
          stroke="#1e325c"
          strokeOpacity="0.08"
          strokeDasharray="3 5"
        />

        {days.map((day, index) => {
          const sb = scoreByDate.get(day.date.slice(0, 10)) ?? 0;
          const barHeight =
            (Math.max(0, Math.min(100, sb)) / 100) * innerHeight;
          const barWidth = Math.max(6, step * 0.55);
          return (
            <g key={day.date}>
              <rect
                x={xFor(index) - barWidth / 2}
                y={padding + innerHeight - barHeight}
                width={barWidth}
                height={barHeight}
                fill="#c59b7d"
                opacity="0.22"
                rx="2"
              />
              {index % Math.max(1, Math.ceil(days.length / 8)) === 0 && (
                <text
                  x={xFor(index)}
                  y={height - 12}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#1e325c"
                  opacity="0.5"
                  fontFamily="ui-monospace, monospace"
                >
                  {day.date.slice(5, 10)}
                </text>
              )}
            </g>
          );
        })}

        {SERIES.map((series) => (
          <polyline
            key={series.key}
            fill="none"
            stroke={series.color}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            points={days
              .map(
                (day, index) =>
                  `${xFor(index)},${yFor(scoreFor(day, series.key))}`,
              )
              .join(" ")}
          />
        ))}

        {days.map((day, index) => (
          <circle
            key={`${day.date}-dot`}
            cx={xFor(index)}
            cy={yFor(scoreFor(day, "coherence"))}
            r="2.5"
            fill="#2a4170"
          />
        ))}
      </svg>
    </div>
  );
}

export default function TemporalLayerPanel({ chartId }: { chartId: string }) {
  const [startDate, setStartDate] = useState(daysAgo(13));
  const [endDate, setEndDate] = useState(isoDay(new Date()));

  const timelineQuery = api.nativity.getTemporalTimeline.useQuery(
    { nativityChartId: chartId, startDate, endDate },
    { enabled: Boolean(chartId), refetchOnWindowFocus: false },
  );

  const sarvatobhadraQuery = api.nativity.getSarvatobhadraTimeline.useQuery(
    { nativityChartId: chartId, startDate, endDate },
    { enabled: Boolean(chartId), refetchOnWindowFocus: false },
  );

  const buildMutation = api.nativity.buildTemporalTimeline.useMutation({
    onSuccess: () => timelineQuery.refetch(),
  });

  const timeline = timelineQuery.data?.timeline ?? [];
  const sarvatobhadra = sarvatobhadraQuery.data ?? [];
  const latest = timeline[timeline.length - 1];
  const latestField = latest?.consciousness?.existentialField as
    | { dominantArchetypes?: string[]; lifeArena?: number }
    | undefined;

  return (
    <section className="mt-4 rounded-2xl border border-[#c59b7d]/40 bg-[#f7f0de] p-4 text-[#1e325c]">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-mono text-[10px] font-black tracking-[0.2em] text-[#d17a38] uppercase">
            <Layers size={13} />
            Temporal layers
          </p>
          <h2 className="font-poster mt-1 text-2xl uppercase">
            State · Purpose · Consciousness
          </h2>
          <p className="mt-1 max-w-2xl text-xs font-semibold text-[#1e325c]/55">
            Daily StateVectors distilled into PurposeState and
            ConsciousnessState, overlaid on the Sarvatobhadra auspiciousness
            base.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 font-mono text-[9px] font-black tracking-[0.14em] uppercase opacity-50">
            From
            <input
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className="rounded border border-[#c59b7d]/50 bg-white px-2 py-1.5 font-mono text-[11px] font-bold text-[#1e325c]"
            />
          </label>
          <label className="flex flex-col gap-1 font-mono text-[9px] font-black tracking-[0.14em] uppercase opacity-50">
            To
            <input
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className="rounded border border-[#c59b7d]/50 bg-white px-2 py-1.5 font-mono text-[11px] font-bold text-[#1e325c]"
            />
          </label>
          <button
            type="button"
            onClick={() =>
              buildMutation.mutate({
                nativityChartId: chartId,
                startDate,
                endDate,
              })
            }
            disabled={buildMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#2a4170] px-4 py-2 font-mono text-[10px] font-black tracking-[0.14em] text-[#eaddbd] uppercase transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {buildMutation.isPending ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Sparkles size={12} />
            )}
            {buildMutation.isPending ? "Building layers" : "Build layers"}
          </button>
        </div>
      </header>

      {buildMutation.isError && (
        <p className="mt-2 font-mono text-[10px] font-semibold text-red-600">
          {buildMutation.error.message}
        </p>
      )}

      {timelineQuery.isLoading ? (
        <div className="flex min-h-[240px] items-center justify-center">
          <Loader2 size={22} className="animate-spin text-[#d17a38]" />
        </div>
      ) : timeline.length === 0 ? (
        <div className="mt-4 flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-[#c59b7d]/60 bg-[#fffdf7] px-4 text-center">
          <Layers size={22} className="text-[#d17a38]" />
          <p className="mt-2 font-mono text-[12px] font-black tracking-[0.1em] uppercase">
            No temporal layers for this window
          </p>
          <p className="mt-1 max-w-md text-xs font-semibold text-[#1e325c]/50">
            Build the layers to compute StateVector, PurposeState and
            ConsciousnessState for each day, then they will sit on the
            Sarvatobhadra timeline.
          </p>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <TemporalChart days={timeline} sarvatobhadra={sarvatobhadra} />

          {latest && (
            <div className="grid gap-3 lg:grid-cols-3">
              <div className="rounded-xl border border-[#c59b7d]/40 bg-[#fffdf7] p-3">
                <p className="font-mono text-[10px] font-black tracking-[0.14em] text-[#1e325c]/45 uppercase">
                  Purpose · latest
                </p>
                <p className="mt-1 font-mono text-[13px] font-black">
                  {(
                    latest.purpose?.intentSignals as Array<{ axis: string }>
                  )?.[0]?.axis ?? "—"}
                </p>
                <p className="mt-1 font-mono text-[10px] font-semibold text-[#1e325c]/50">
                  {((latest.purpose?.constraintFlags as string[]) ?? []).join(
                    " · ",
                  ) || "no active constraints"}
                </p>
              </div>
              <div className="rounded-xl border border-[#c59b7d]/40 bg-[#fffdf7] p-3">
                <p className="font-mono text-[10px] font-black tracking-[0.14em] text-[#1e325c]/45 uppercase">
                  Consciousness · latest
                </p>
                <p className="mt-1 font-mono text-[13px] font-black">
                  {latestField?.dominantArchetypes?.[0] ?? "—"}
                </p>
                <p className="mt-1 font-mono text-[10px] font-semibold text-[#1e325c]/50">
                  House {latestField?.lifeArena ?? "—"} · entropy{" "}
                  {latest.consciousness?.entropyScore?.toFixed(2) ?? "—"}
                </p>
              </div>
              <div className="rounded-xl border border-[#c59b7d]/40 bg-[#fffdf7] p-3">
                <p className="font-mono text-[10px] font-black tracking-[0.14em] text-[#1e325c]/45 uppercase">
                  State · latest
                </p>
                <p className="mt-1 font-mono text-[13px] font-black">
                  {latest.state.planetCount} bodies · {latest.state.aspectCount}{" "}
                  couplings
                </p>
                <p className="mt-1 font-mono text-[10px] font-semibold text-[#1e325c]/50">
                  confidence {latest.state.confidenceLevel.toFixed(2)} · entropy{" "}
                  {latest.state.entropyScore.toFixed(2)}
                </p>
              </div>
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-[#c59b7d]/40 bg-[#fffdf7]">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#2a4170]/10 bg-[#f3ead6] font-mono text-[10px] font-bold tracking-[0.08em] text-[#1e325c]/55 uppercase">
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">SB base</th>
                  <th className="px-3 py-2 text-right">Coherence</th>
                  <th className="px-3 py-2 text-right">Tension</th>
                  <th className="px-3 py-2 text-right">Novelty</th>
                  <th className="px-3 py-2 text-right">Entropy</th>
                  <th className="px-3 py-2">Purpose signal</th>
                </tr>
              </thead>
              <tbody>
                {timeline.map((day) => {
                  const sb = sarvatobhadra.find(
                    (entry) =>
                      entry.date.slice(0, 10) === day.date.slice(0, 10),
                  );
                  const signal = (
                    day.purpose?.intentSignals as
                      | Array<{ axis: string; value: number }>
                      | undefined
                  )?.[0];
                  return (
                    <tr
                      key={day.date}
                      className="border-b border-[#2a4170]/8 font-mono text-[11.5px] font-semibold last:border-0 hover:bg-[#f8f2e4]"
                    >
                      <td className="px-3 py-1.5 whitespace-nowrap">
                        {day.date.slice(0, 10)}
                      </td>
                      <td className="px-3 py-1.5 text-[#1e325c]/60">
                        {sb?.overallAuspiciousness ?? "—"}
                      </td>
                      <td className="px-3 py-1.5 text-right">
                        {(day.consciousness?.coherenceScore ?? 0).toFixed(2)}
                      </td>
                      <td className="px-3 py-1.5 text-right text-[#d17a38]">
                        {(day.consciousness?.tensionScore ?? 0).toFixed(2)}
                      </td>
                      <td className="px-3 py-1.5 text-right">
                        {(day.consciousness?.noveltyScore ?? 0).toFixed(2)}
                      </td>
                      <td className="px-3 py-1.5 text-right">
                        {(day.consciousness?.entropyScore ?? 0).toFixed(2)}
                      </td>
                      <td className="truncate px-3 py-1.5 text-[#1e325c]/65">
                        {signal
                          ? `${signal.axis} ${signal.value.toFixed(2)}`
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
