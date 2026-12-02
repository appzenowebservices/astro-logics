"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Compass,
  Gauge,
  Layers,
  LayoutGrid,
  ListTree,
  Orbit,
  Plus,
  Sun,
  Trash2,
  Wrench,
} from "lucide-react";
import VedicChart, { type ChartStyle } from "./VedicChart";
import GrahaTable, { type GrahaRow } from "./GrahaTable";
import VimshottariDasha from "./VimshottariDasha";
import PanchangPanel from "./PanchangPanel";
import DivisionalPanel from "./DivisionalPanel";
import {
  PLANET_GLYPHS,
  PLANET_LABELS,
  SIGN_LABELS,
  formatChartDate,
  formatChartTime,
  wholeSignHouses,
} from "./vedic";

export interface ChartMeta {
  id: string;
  name: string;
  birthDateTime: string | Date;
  timezone?: string | null;
  locationName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  coordinateSystem?: string | null;
  createdAt?: string | Date | null;
}

interface ProfileRow extends GrahaRow {
  planet: string;
  primaryDomain?: string | null;
  secondaryDomain?: string | null;
}

interface PersonalityRow {
  planet: string;
  archetype?: string;
  colorCode?: string;
}

interface AspectRow {
  id: string;
  planet1: string;
  planet2: string;
  aspectType: string;
  orbDistance?: number;
  exactnessScore?: number;
}

interface DistanceRow {
  id: string;
  planet1: string;
  planet2: string;
  distance: number;
}

type ViewId =
  | "chart"
  | "divisionals"
  | "details"
  | "panchang"
  | "dasha"
  | "strength"
  | "tools";

const VIEWS: Array<{
  id: ViewId;
  label: string;
  hint: string;
  icon: React.ReactNode;
}> = [
  {
    id: "chart",
    label: "Rashi · D-1",
    hint: "Chart & grahas",
    icon: <LayoutGrid size={14} />,
  },
  {
    id: "details",
    label: "Birth details",
    hint: "Time, place, layers",
    icon: <Orbit size={14} />,
  },
  {
    id: "divisionals",
    label: "Divisionals",
    hint: "D-9 · D-10",
    icon: <Layers size={14} />,
  },
  {
    id: "panchang",
    label: "Panchang",
    hint: "Tithi · vara · yoga",
    icon: <Sun size={14} />,
  },
  {
    id: "dasha",
    label: "Vimshottari",
    hint: "Mahadasha · antardasha",
    icon: <ListTree size={14} />,
  },
  {
    id: "strength",
    label: "Strength & aspects",
    hint: "Dignity, links, angles",
    icon: <Gauge size={14} />,
  },
  {
    id: "tools",
    label: "Tools",
    hint: "Timeline, tension, state",
    icon: <Wrench size={14} />,
  },
];

const pct = (value?: number | null) => {
  const safe = value ?? 0;
  return Math.round(safe <= 1 ? safe * 100 : safe);
};

function SectionCard({
  title,
  aside,
  children,
  className = "",
}: {
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`flex min-h-0 flex-col overflow-hidden rounded-xl border border-[#1e325c]/15 bg-[#fffdf7] ${className}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1e325c]/12 bg-[#f3ead6] px-3 py-2">
        <h3 className="font-mono text-[14px] font-black tracking-[0.12em] text-[#1e325c]/75 uppercase">
          {title}
        </h3>
        {aside}
      </header>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

export default function NativityWorkbench({
  chart,
  planets,
  profiles,
  personalities,
  aspects,
  distances,
  onDelete,
}: {
  chart: ChartMeta;
  planets: ProfileRow[];
  profiles: ProfileRow[];
  personalities?: PersonalityRow[];
  aspects: AspectRow[];
  distances: DistanceRow[];
  onDelete?: () => void;
}) {
  const [view, setView] = useState<ViewId>("chart");
  const [chartStyle, setChartStyle] = useState<ChartStyle>("north");

  const houses = useMemo(() => wholeSignHouses(planets), [planets]);
  const ascendant = houses.houseSigns[0] ?? "ARIES";
  const moon = planets.find((planet) => planet.planet === "MOON");

  const personalityFor = (planet: string) =>
    personalities?.find(
      (entry) => entry.planet.toUpperCase() === planet.toUpperCase(),
    );

  const chartHref = (path: string) =>
    `${path}${path.includes("?") ? "&" : "?"}chart=${encodeURIComponent(chart.id)}`;

  const profileList = [...profiles].sort(
    (a, b) => (b.strength ?? 0) - (a.strength ?? 0),
  );
  const aspectList = [...aspects].sort(
    (a, b) => (b.exactnessScore ?? 0) - (a.exactnessScore ?? 0),
  );
  const distanceList = [...distances].sort((a, b) => a.distance - b.distance);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#eee4cd] text-[#1e325c]">
      {/* Traditional software command bar */}
      <header className="shrink-0 border-b border-[#1e325c]/20 bg-[#1e325c] px-3 py-2.5 text-white sm:px-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-black tracking-[0.24em] text-[#d9b25f] uppercase">
              Rashi chart · D-1
            </p>
            <h1 className="truncate text-xl font-black tracking-[0.06em] uppercase">
              {chart.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[12.5px] font-semibold tracking-[0.03em] text-white/85">
            <span className="rounded border border-white/15 bg-white/5 px-2 py-1">
              {formatChartDate(chart.birthDateTime, chart.timezone)}
            </span>
            <span className="rounded border border-white/15 bg-white/5 px-2 py-1">
              {formatChartTime(chart.birthDateTime, chart.timezone)}
            </span>
            <span className="rounded border border-white/15 bg-white/5 px-2 py-1">
              {chart.locationName || "—"}
            </span>
            <span className="rounded border border-white/15 bg-white/5 px-2 py-1">
              Lahiri · {chart.coordinateSystem ?? "SIDEREAL"}
            </span>
            <span className="rounded border border-white/15 bg-white/5 px-2 py-1">
              Whole sign
            </span>
            <span className="rounded border border-[#d9b25f]/40 bg-[#d9b25f]/10 px-2 py-1 text-[#f0d99a]">
              Lagna {SIGN_LABELS[ascendant] ?? ascendant}
            </span>
          </div>

          <div className="ml-auto flex items-center gap-1.5">
            <div className="flex items-center gap-0.5 rounded border border-white/15 bg-black/20 p-0.5">
              {(["north", "south"] as ChartStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setChartStyle(style)}
                  aria-pressed={chartStyle === style}
                  className={`rounded px-3 py-1 font-mono text-[12.5px] font-black tracking-[0.08em] uppercase ${
                    chartStyle === style
                      ? "bg-white/20 text-white"
                      : "text-white/45 hover:text-white"
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>

            <Link
              href="/nativity/create?return=/nativity"
              className="inline-flex items-center gap-1 rounded border border-white/20 px-3 py-1 font-mono text-[12.5px] font-black tracking-[0.08em] uppercase transition-colors hover:border-[#d9b25f] hover:text-[#f0d99a]"
            >
              <Plus size={11} /> New
            </Link>
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="grid h-7 w-7 place-items-center rounded border border-white/15 text-white/50 transition-colors hover:border-red-400/60 hover:text-red-300"
                aria-label="Delete chart"
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Module rail */}
        <aside className="custom-scrollbar hidden w-[245px] shrink-0 overflow-y-auto border-r border-[#1e325c]/15 bg-[#f7f0de] p-2 lg:block">
          <p className="px-2 py-1 font-mono text-[12.5px] font-black tracking-[0.18em] text-[#1e325c]/50 uppercase">
            Chart systems
          </p>
          <nav className="space-y-0.5">
            {VIEWS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`flex w-full items-start gap-2 rounded px-2 py-2 text-left transition-colors ${
                  view === item.id
                    ? "bg-[#1e325c] text-white"
                    : "text-[#1e325c]/70 hover:bg-[#1e325c]/8"
                }`}
              >
                <span className="mt-0.5 shrink-0 opacity-70">{item.icon}</span>
                <span className="min-w-0">
                  <span className="block text-[15px] leading-tight font-black tracking-[0.02em] uppercase">
                    {item.label}
                  </span>
                  <span
                    className={`block truncate font-mono text-[11.5px] font-semibold ${
                      view === item.id ? "text-white/60" : "text-[#1e325c]/45"
                    }`}
                  >
                    {item.hint}
                  </span>
                </span>
              </button>
            ))}
          </nav>

          <p className="mt-3 px-2 py-1 font-mono text-[12.5px] font-black tracking-[0.18em] text-[#1e325c]/50 uppercase">
            Chart facts
          </p>
          <dl className="space-y-1 px-2 py-1 font-mono text-[13px]">
            {[
              ["Bodies", `${planets.length}`],
              ["Aspects", `${aspects.length}`],
              ["Angles", `${distances.length}`],
              ["Lagna", SIGN_LABELS[ascendant] ?? ascendant],
              [
                "Moon",
                moon?.houseSign
                  ? (SIGN_LABELS[moon.houseSign] ?? moon.houseSign)
                  : "—",
              ],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-2">
                <dt className="font-semibold text-[#1e325c]/45 uppercase">
                  {label}
                </dt>
                <dd className="font-black text-[#1e325c]/80">{value}</dd>
              </div>
            ))}
          </dl>
        </aside>

        {/* Workspace */}
        <main className="custom-scrollbar min-w-0 flex-1 overflow-y-auto p-2.5 sm:p-4">
          {view === "chart" && (
            <div className="space-y-3">
              <div className="grid gap-3 xl:grid-cols-2">
                <SectionCard
                  title="Rashi chart"
                  aside={
                    <span className="font-mono text-[12.5px] font-semibold text-[#1e325c]/55 uppercase">
                      {chartStyle} indian · whole sign
                    </span>
                  }
                >
                  <div className="p-3">
                    <VedicChart
                      planets={planets}
                      style={chartStyle}
                      title={
                        chartStyle === "north" ? "North Indian" : "South Indian"
                      }
                    />
                  </div>
                </SectionCard>

                <SectionCard
                  title="Bhava chart"
                  aside={
                    <span className="font-mono text-[12.5px] font-semibold text-[#1e325c]/55 uppercase">
                      Whole sign
                    </span>
                  }
                >
                  <div className="p-2">
                    <div className="grid grid-cols-4 gap-1 sm:grid-cols-6">
                      {houses.houseSigns.map((sign, index) => {
                        const house = index + 1;
                        const bodies = planets.filter(
                          (planet) => (planet.houseCusp ?? 1) === house,
                        );
                        return (
                          <div
                            key={`${house}-${sign}`}
                            className="rounded border border-[#1e325c]/12 bg-white px-1.5 py-2 text-center"
                          >
                            <p className="font-mono text-[11.5px] font-bold text-[#1e325c]/50 uppercase">
                              H{house}
                            </p>
                            <p className="font-mono text-[13px] font-black">
                              {SIGN_LABELS[sign] ?? sign}
                            </p>
                            <div className="mt-1 min-h-[28px] space-y-0.5">
                              {bodies.length === 0 ? (
                                <p className="font-mono text-[11.5px] opacity-25">
                                  ·
                                </p>
                              ) : (
                                bodies.map((planet) => (
                                  <p
                                    key={planet.planet}
                                    className="font-mono text-[13px] font-bold"
                                    style={{
                                      color:
                                        personalityFor(planet.planet)
                                          ?.colorCode || undefined,
                                    }}
                                  >
                                    {PLANET_GLYPHS[planet.planet] ?? ""}{" "}
                                    {PLANET_LABELS[planet.planet] ??
                                      planet.planet}
                                  </p>
                                ))
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </SectionCard>
              </div>

              <SectionCard
                title="Graha sphutas"
                aside={
                  <span className="font-mono text-[12.5px] font-semibold text-[#1e325c]/55 uppercase">
                    {planets.length} bodies
                  </span>
                }
              >
                <div className="p-2">
                  <GrahaTable planets={planets} />
                </div>
              </SectionCard>
            </div>
          )}

          {view === "divisionals" && <DivisionalPanel chartId={chart.id} />}

          {view === "details" && (
            <div className="grid gap-3 xl:grid-cols-[1fr_1.2fr]">
              <SectionCard title="Birth data">
                <dl className="grid grid-cols-1 gap-px bg-[#1e325c]/10 sm:grid-cols-2">
                  {[
                    ["Name", chart.name],
                    [
                      "Date",
                      formatChartDate(chart.birthDateTime, chart.timezone),
                    ],
                    [
                      "Time",
                      formatChartTime(chart.birthDateTime, chart.timezone),
                    ],
                    ["Timezone", chart.timezone ?? "—"],
                    ["Place", chart.locationName || "—"],
                    [
                      "Coordinates",
                      chart.latitude !== undefined && chart.latitude !== null
                        ? `${Number(chart.latitude).toFixed(4)}, ${Number(
                            chart.longitude ?? 0,
                          ).toFixed(4)}`
                        : "—",
                    ],
                    ["Ayanamsa", "Lahiri"],
                    ["Coordinate system", chart.coordinateSystem ?? "SIDEREAL"],
                    ["House system", "Whole sign"],
                    [
                      "Created",
                      chart.createdAt
                        ? new Date(chart.createdAt).toLocaleString("en-GB")
                        : "—",
                    ],
                  ].map(([label, value]) => (
                    <div key={label} className="bg-[#fffdf7] px-3 py-2">
                      <dt className="font-mono text-[12.5px] font-semibold tracking-[0.1em] text-[#1e325c]/50 uppercase">
                        {label}
                      </dt>
                      <dd className="mt-0.5 font-mono text-[16px] font-black">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </SectionCard>

              <SectionCard
                title="Planetary layers"
                aside={
                  <span className="font-mono text-[12.5px] font-semibold text-[#1e325c]/55 uppercase">
                    {profiles.length} profiles
                  </span>
                }
              >
                <div className="divide-y divide-[#1e325c]/8">
                  {profileList.map((profile) => (
                    <div
                      key={profile.planet}
                      className="flex items-center gap-3 px-3 py-2"
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            personalityFor(profile.planet)?.colorCode ||
                            "#b45309",
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-mono text-[15px] font-black">
                          {PLANET_LABELS[profile.planet] ?? profile.planet}
                          {personalityFor(profile.planet)?.archetype
                            ? ` · ${personalityFor(profile.planet)!.archetype}`
                            : ""}
                        </p>
                        <p className="font-mono text-[12.5px] font-semibold text-[#1e325c]/55">
                          {profile.primaryDomain ?? "—"} ·{" "}
                          {profile.dignity ?? "Neutral"}
                        </p>
                      </div>
                      <div className="hidden w-24 sm:block">
                        <div className="h-1.5 overflow-hidden rounded-full bg-[#1e325c]/10">
                          <div
                            className="h-full rounded-full bg-[#b45309]"
                            style={{ width: `${pct(profile.strength)}%` }}
                          />
                        </div>
                      </div>
                      <span className="w-10 text-right font-mono text-[14px] font-black">
                        {pct(profile.strength)}%
                      </span>
                    </div>
                  ))}
                </div>
              </SectionCard>
            </div>
          )}

          {view === "panchang" && <PanchangPanel chartId={chart.id} />}

          {view === "dasha" && moon && (
            <VimshottariDasha
              moonLongitude={moon.longitude ?? 0}
              birthDateTime={chart.birthDateTime}
            />
          )}

          {view === "dasha" && !moon && (
            <SectionCard title="Vimshottari dasha">
              <p className="p-6 text-center font-mono text-[11px] uppercase opacity-40">
                Moon longitude is missing for this chart.
              </p>
            </SectionCard>
          )}

          {view === "strength" && (
            <div className="grid gap-3 xl:grid-cols-2">
              <SectionCard title="Dignity & strength">
                <div className="divide-y divide-[#1e325c]/8">
                  {profileList.map((profile) => (
                    <div
                      key={profile.planet}
                      className="flex items-center gap-3 px-3 py-2"
                    >
                      <span className="w-24 shrink-0 font-mono text-[15px] font-black">
                        {PLANET_LABELS[profile.planet] ?? profile.planet}
                      </span>
                      <span className="w-20 shrink-0 font-mono text-[12.5px] font-semibold text-[#1e325c]/60">
                        {profile.dignity ?? "Neutral"}
                      </span>
                      <div className="flex-1">
                        <div className="h-1.5 overflow-hidden rounded-full bg-[#1e325c]/10">
                          <div
                            className="h-full rounded-full bg-[#b45309]"
                            style={{ width: `${pct(profile.strength)}%` }}
                          />
                        </div>
                      </div>
                      <span className="w-10 text-right font-mono text-[14px] font-black">
                        {pct(profile.strength)}%
                      </span>
                    </div>
                  ))}
                </div>
              </SectionCard>

              <SectionCard
                title="Aspects"
                aside={
                  <span className="font-mono text-[12.5px] font-semibold text-[#1e325c]/55 uppercase">
                    {aspects.length} links
                  </span>
                }
              >
                <div className="custom-scrollbar max-h-[340px] divide-y divide-[#1e325c]/8 overflow-y-auto">
                  {aspectList.map((aspect) => (
                    <div
                      key={aspect.id}
                      className="flex items-center gap-2 px-3 py-2 font-mono text-[14px]"
                    >
                      <span className="w-24 shrink-0 truncate font-bold">
                        {PLANET_LABELS[aspect.planet1] ?? aspect.planet1}
                      </span>
                      <span className="shrink-0 rounded bg-[#1e325c] px-1.5 py-0.5 text-[11px] font-black tracking-[0.06em] text-white uppercase">
                        {aspect.aspectType}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-bold">
                        {PLANET_LABELS[aspect.planet2] ?? aspect.planet2}
                      </span>
                      <span className="w-10 shrink-0 text-right text-[#1e325c]/60">
                        {Math.abs(aspect.orbDistance ?? 0).toFixed(1)}°
                      </span>
                    </div>
                  ))}
                  {aspectList.length === 0 && (
                    <p className="p-4 text-center font-mono text-[11px] uppercase opacity-40">
                      No aspects stored.
                    </p>
                  )}
                </div>
              </SectionCard>

              <SectionCard
                title="Angular geometry"
                aside={
                  <span className="font-mono text-[12.5px] font-semibold text-[#1e325c]/55 uppercase">
                    {distances.length} angles
                  </span>
                }
                className="xl:col-span-2"
              >
                <div className="grid grid-cols-1 gap-px bg-[#1e325c]/10 sm:grid-cols-2 lg:grid-cols-3">
                  {distanceList.map((distance) => (
                    <div
                      key={distance.id}
                      className="flex items-center justify-between bg-[#fffdf7] px-3 py-2 font-mono text-[14px] font-semibold"
                    >
                      <span className="truncate">
                        {PLANET_LABELS[distance.planet1] ?? distance.planet1} /{" "}
                        {PLANET_LABELS[distance.planet2] ?? distance.planet2}
                      </span>
                      <span className="ml-2 shrink-0 font-bold text-[#1e325c]/70">
                        {distance.distance.toFixed(1)}°
                      </span>
                    </div>
                  ))}
                </div>
              </SectionCard>
            </div>
          )}

          {view === "tools" && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {[
                {
                  href: chartHref("/dashboard/timeline"),
                  title: "Timeline matrix",
                  body: "Vedha intensity, retro volatility and Sarvatobhadra across a rolling window.",
                  icon: <CalendarClock size={16} />,
                },
                {
                  href: chartHref("/tension"),
                  title: "Tension network",
                  body: "Aspect pressure network and exactness ranking for this chart.",
                  icon: <Gauge size={16} />,
                },
                {
                  href: chartHref("/evolution"),
                  title: "State evolution",
                  body: "Daily latent-state vectors across the transit window.",
                  icon: <ListTree size={16} />,
                },
                {
                  href: chartHref("/terminal/vector"),
                  title: "Vector explorer",
                  body: "54-axis latent vectors and chart-level aggregates.",
                  icon: <Compass size={16} />,
                },
                {
                  href: chartHref("/dashboard"),
                  title: "Current story",
                  body: "The active transit narrative compiled from this nativity.",
                  icon: <Orbit size={16} />,
                },
                {
                  href: chartHref("/climate"),
                  title: "Cosmic climate",
                  body: "Aggregate chart climate, vitals and story pulse.",
                  icon: <LayoutGrid size={16} />,
                },
              ].map((tool) => (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className="group rounded-xl border border-[#1e325c]/15 bg-[#fffdf7] p-3 transition-colors hover:border-[#b45309]/50"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#1e325c] text-[#f0d99a]">
                    {tool.icon}
                  </span>
                  <p className="mt-2 font-mono text-[16px] font-black tracking-[0.05em] uppercase">
                    {tool.title}
                  </p>
                  <p className="mt-1 text-[14.5px] leading-snug font-semibold text-[#1e325c]/65">
                    {tool.body}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
