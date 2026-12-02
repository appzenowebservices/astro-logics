"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ChevronRight, HelpCircle, Sparkles } from "lucide-react";
import Layout from "../components/Layout";
import ChartPicker, {
  useNativitySelection,
} from "../components/nativity/ChartPicker";
import { api } from "~/trpc/react";

const PLANET_SYMBOLS: Record<string, string> = {
  SUN: "☉",
  MOON: "☽",
  MERCURY: "☿",
  VENUS: "♀",
  MARS: "♂",
  JUPITER: "♃",
  SATURN: "♄",
  URANUS: "♅",
  NEPTUNE: "♆",
  PLUTO: "♇",
  MEAN_NODE: "☊",
};

interface StoryStateShape {
  summary?: string;
  dominantPressure?: string;
  emotionalClimate?: string;
  activeLifeArena?: string;
  stabilityIndex?: number;
  behavioralMomentum?: string;
  narrativePhase?: string;
  breakthroughPotential?: string;
  pressureClusters?: string[];
}

function parseStoryState(value: unknown): StoryStateShape {
  if (!value) return {};
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as StoryStateShape;
    } catch {
      return { summary: value };
    }
  }
  if (typeof value === "object") return value as StoryStateShape;
  return {};
}

function clampPercent(value: number) {
  return Math.max(0, Math.min(100, value));
}

export default function PlanetaryParliamentPage() {
  const {
    chartId,
    setChartId,
    charts,
    isLoading: chartsLoading,
  } = useNativitySelection();

  const storyQuery = api.nativity.getLatestStory.useQuery(
    { nativityChartId: chartId || undefined },
    { enabled: Boolean(chartId), refetchOnWindowFocus: false },
  );

  const story = storyQuery.data;
  const scenes = useMemo(
    () => [...(story?.scenes ?? [])].sort((a, b) => b.intensity - a.intensity),
    [story],
  );
  const state = useMemo(() => parseStoryState(story?.storyState), [story]);

  const drivers = scenes.slice(0, 4);
  const verdict = scenes.slice(0, 5);

  const narrative = (story?.mainNarrative ?? "").replace(/\*\*[^*]+\*\*/g, "");

  const vitals = [
    {
      id: "stability",
      label: "Stability",
      value: state.stabilityIndex,
      suffix: "%",
      detail: state.narrativePhase ?? "story state",
    },
    {
      id: "intensity",
      label: "Intensity",
      value: story?.overallIntensity,
      suffix: "",
      detail: "overall story",
    },
    {
      id: "clusters",
      label: "Pressure clusters",
      value: state.pressureClusters?.length,
      suffix: "",
      detail: state.dominantPressure ?? "dominant pressure",
    },
    {
      id: "bodies",
      label: "Active bodies",
      value: scenes.length,
      suffix: "",
      detail: state.behavioralMomentum ?? "behavioral momentum",
    },
  ];

  const isLoading = chartsLoading || storyQuery.isLoading;

  return (
    <Layout>
      <div className="space-y-6 text-[var(--color-primary-dark)]">
        {/* Header */}
        <div className="flex flex-col items-start justify-between gap-3 border-b border-black/[0.05] pb-4 md:flex-row md:items-center">
          <div>
            <h2 className="font-roboto text-2xl font-bold tracking-tight text-slate-900 uppercase">
              Planetary Parliament
            </h2>
            <p className="font-mono text-xs font-medium tracking-wider text-slate-500 uppercase">
              Collective state overview
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {charts.length > 0 && (
              <ChartPicker
                chartId={chartId}
                onChange={setChartId}
                disabled={storyQuery.isLoading}
              />
            )}
            <span className="flex items-center gap-2 rounded-lg border border-black/[0.03] bg-white/40 px-3 py-1.5 font-mono text-xs text-slate-500">
              <span
                className={`flex h-2 w-2 rounded-full ${
                  story ? "bg-emerald-500" : "bg-slate-400"
                }`}
              />
              {story
                ? `STORY · ${new Date(story.transitDate).toLocaleDateString()}`
                : "REGIME ENGINE: WAITING"}
            </span>
          </div>
        </div>

        {isLoading ? (
          <div className="flex min-h-[320px] items-center justify-center rounded-2xl border border-white/60 bg-white/60">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--color-accent-orange)] border-t-transparent" />
          </div>
        ) : !chartId || charts.length === 0 ? (
          <EmptyState
            title="No nativity chart"
            body="The parliament reads the persisted story state of a nativity chart. Cast the birth moment once and every module follows it."
          />
        ) : !story ? (
          <EmptyState
            title="No active story"
            body="This chart has no transit story yet. Generate the first reading from the dashboard, then return here."
          />
        ) : (
          <>
            {/* Hero regime vs weather drivers */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="group relative flex min-h-[260px] flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-b from-[#1e325c] to-[#12203f] p-6 text-[var(--color-primary-light)] shadow-xl lg:col-span-2">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-transparent to-transparent" />

                <div className="relative z-10 mx-auto space-y-1 text-center">
                  <span className="font-mono text-[12px] font-bold tracking-[0.3em] text-[var(--color-ring-bronze)] uppercase">
                    Current regime
                  </span>
                  <h3 className="font-roboto-mono py-2 text-3xl font-black tracking-[0.12em] text-white uppercase drop-shadow-sm filter md:text-4xl">
                    {state.narrativePhase ??
                      story.themes[0] ??
                      state.dominantPressure ??
                      "Unclassified"}
                  </h3>
                </div>

                <div className="relative z-10 flex flex-col items-center justify-center py-2">
                  <div className="absolute -bottom-1 h-22 w-44 rounded-t-full border-t-2 border-dashed border-[var(--color-ring-bronze)]/30" />
                  <span className="font-mono text-[12px] font-bold tracking-widest text-slate-400 uppercase">
                    Confidence
                  </span>
                  <span className="mt-1 text-4xl font-extrabold tracking-tight text-white">
                    {Math.round(clampPercent(story.overallIntensity))}%
                  </span>
                </div>

                <div className="z-10 border-t border-white/[0.06] pt-3 text-center">
                  <p className="font-mono text-[12px] tracking-widest text-slate-400 uppercase">
                    {story.nativityChart?.name ?? "Nativity chart"} ·{" "}
                    {state.emotionalClimate ?? "emotional climate unset"}
                  </p>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-white/60 bg-white/70 p-5 shadow-sm backdrop-blur-md">
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="font-mono text-xs font-bold tracking-wider text-slate-500 uppercase">
                      Weather drivers
                    </h3>
                    <HelpCircle size={14} className="text-slate-400" />
                  </div>

                  <div className="space-y-2.5">
                    {drivers.map((driver) => {
                      const positive = (driver.collapseRisk ?? 0) < 0.5;
                      return (
                        <div
                          key={driver.id}
                          className="flex items-center justify-between rounded-xl border border-black/[0.02] bg-black/[0.02] p-2.5"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--color-primary-dark)] font-mono text-sm font-bold text-white shadow-inner">
                              {PLANET_SYMBOLS[driver.planet] ??
                                driver.planet[0]}
                            </div>
                            <div>
                              <h4 className="text-xs font-bold text-slate-800">
                                {driver.planet}
                              </h4>
                              <p
                                className={`flex items-center gap-0.5 font-mono text-[12px] font-bold ${
                                  positive
                                    ? "text-emerald-600"
                                    : "text-[var(--color-accent-orange)]"
                                }`}
                              >
                                {positive ? "↑" : "↓"}{" "}
                                {driver.momentumDirection ??
                                  driver.pressureDirection ??
                                  "steady"}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`font-mono text-sm font-bold ${
                              positive
                                ? "text-emerald-600"
                                : "text-[var(--color-accent-orange)]"
                            }`}
                          >
                            {driver.intensity.toFixed(0)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <Link
                  href="/terminal/narrative"
                  className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-black/[0.05] bg-black/[0.03] py-2 text-[12px] font-bold tracking-wider uppercase transition-all hover:bg-black/[0.05]"
                >
                  View all forces <ChevronRight size={12} />
                </Link>
              </div>
            </div>

            {/* State vitals vs regime narrative */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-2">
                {vitals.map((vital) => {
                  const numeric = typeof vital.value === "number";
                  return (
                    <div
                      key={vital.id}
                      className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-white/60 bg-white/80 p-4 shadow-sm backdrop-blur-sm"
                    >
                      <div>
                        <span className="mb-1 block font-mono text-[12px] font-bold tracking-wider text-slate-400 uppercase">
                          {vital.label}
                        </span>
                        <div className="flex items-baseline gap-2">
                          <span className="text-3xl font-extrabold tracking-tight text-slate-900">
                            {numeric ? Math.round(vital.value as number) : "—"}
                          </span>
                          {numeric && (
                            <span className="font-mono text-xs font-bold text-slate-400">
                              {vital.suffix}
                            </span>
                          )}
                        </div>
                        <span className="line-clamp-1 font-mono text-[11px] text-slate-400">
                          {vital.detail}
                        </span>
                      </div>

                      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-black/[0.05]">
                        <div
                          className="h-full rounded-full bg-emerald-500/60"
                          style={{
                            width: `${
                              numeric ? clampPercent(vital.value as number) : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="relative rounded-2xl border border-white/70 bg-white/50 p-5 shadow-sm">
                <div className="absolute top-4 right-4 text-[var(--color-ring-bronze)]">
                  <Sparkles size={14} className="animate-pulse" />
                </div>
                <h3 className="mb-2 font-mono text-xs font-bold tracking-wider text-slate-400 uppercase">
                  Regime narrative
                </h3>
                <p className="space-y-2 font-sans text-xs leading-relaxed font-medium text-slate-700">
                  {narrative ||
                    state.summary ||
                    "No narrative has been compiled for this story yet."}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-black/[0.04] pt-3 font-mono text-[11px] text-slate-400">
                  <span>SOURCE: CURRENT STORY</span>
                  <span>
                    {state.narrativePhase ?? state.activeLifeArena ?? "—"}
                  </span>
                </div>
              </div>
            </div>

            {/* Per-planet intensity strip */}
            <div className="rounded-xl border border-white/60 bg-white/60 p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-mono text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Scene intensity{" "}
                  <span className="ml-1 font-normal text-slate-400">
                    • current story
                  </span>
                </h3>
                <span className="font-mono text-[12px] text-slate-400">
                  {scenes.length} planetary scenes
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4 py-2 md:grid-cols-4">
                {scenes.slice(0, 8).map((scene) => (
                  <div
                    key={scene.id}
                    className="flex items-center justify-between border-r border-black/[0.04] pr-4 last:border-0"
                  >
                    <span className="font-mono text-xs font-medium text-slate-600">
                      {scene.planet}
                    </span>
                    <div className="flex items-center gap-2">
                      <div className="flex h-5 w-16 items-end gap-0.5">
                        <div
                          className="w-full rounded-sm bg-[var(--color-primary-dark)]/50"
                          style={{
                            height: `${Math.max(
                              8,
                              clampPercent(scene.intensity),
                            )}%`,
                          }}
                        />
                      </div>
                      <span className="text-xs font-bold text-slate-500">
                        {scene.intensity.toFixed(0)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Planet deck */}
            <div className="rounded-2xl border border-white/60 bg-white/80 p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-mono text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Planetary parliament
                </h3>
                <span className="font-mono text-[12px] text-slate-400">
                  Operator metrics matrix
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {verdict.map((scene) => (
                  <div
                    key={scene.id}
                    className="group relative flex h-28 flex-col justify-between rounded-xl border border-white/[0.04] bg-[var(--color-primary-dark)] p-3 text-white shadow-md transition-all duration-300 hover:border-[var(--color-ring-bronze)]/40"
                  >
                    <div>
                      <div className="flex items-start justify-between">
                        <span className="text-xl">
                          {PLANET_SYMBOLS[scene.planet] ?? "•"}
                        </span>
                        <span className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[12px] font-bold text-[var(--color-ring-bronze)]">
                          {scene.intensity.toFixed(0)}
                        </span>
                      </div>
                      <h4 className="mt-2 text-xs font-bold tracking-wide text-[var(--color-primary-light)]">
                        {scene.planet}
                      </h4>
                      <p className="mt-0.5 truncate text-[11px] leading-tight font-medium text-slate-400">
                        {scene.storyFunction ??
                          scene.dominantPressure ??
                          "unclassified"}
                      </p>
                    </div>
                    <div className="mt-2 font-mono text-[10px] font-bold tracking-widest text-[var(--color-accent-glow)]/40 uppercase transition-colors group-hover:text-[var(--color-accent-orange)]">
                      {scene.house} · {scene.sign}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 border-t border-black/[0.04] pt-3 text-center">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-bold tracking-wider text-[var(--color-primary-dark)] uppercase transition-colors hover:text-[var(--color-accent-orange)]"
                >
                  Open the current story <ChevronRight size={14} />
                </Link>
              </div>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-ring-bronze)]/60 bg-white/60 px-6 text-center">
      <h3 className="font-poster text-3xl uppercase">{title}</h3>
      <p className="mt-3 max-w-sm text-sm font-semibold text-[var(--color-primary-dark)]/60">
        {body}
      </p>
      <Link
        href="/nativity/create"
        className="mt-6 rounded-full bg-[var(--color-primary-dark)] px-5 py-2.5 font-mono text-[10px] font-black tracking-[0.18em] text-[var(--color-primary-light)] uppercase"
      >
        Create a natal chart
      </Link>
    </div>
  );
}
