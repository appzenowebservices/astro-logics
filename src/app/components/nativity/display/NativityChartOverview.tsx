"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Compass, Globe2, Sparkles, X, Zap } from "lucide-react";

interface PlanetRow {
  id: string;
  planet: string;
  longitude?: number;
  houseSign?: string;
  houseCusp?: number;
  direction?: string;
}

interface ProfileRow {
  planet: string;
  dignityType?: string;
  primaryDomain?: string;
  strength?: number;
}

interface PersonalityRow {
  planet: string;
  archetype?: string;
  primaryTheme?: string;
  dignity?: string;
  strength?: number;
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

interface NativityChartOverviewProps {
  planets: PlanetRow[];
  profiles: ProfileRow[];
  personalities?: PersonalityRow[];
  aspects: AspectRow[];
  distances: DistanceRow[];
}

type SectionId = "profiles" | "planets" | "aspects" | "geometry";

function pct(value?: number) {
  const safe = value ?? 0;
  return Math.round(safe <= 1 ? safe * 100 : safe);
}

/* ── Shared row primitives ─────────────────────────────────────────────── */

const ROW =
  "flex min-h-[52px] items-center gap-3 border-b border-[var(--color-primary-dark)]/8 px-4 py-2.5 last:border-0";

function ProfileLine({
  profile,
  personality,
}: {
  profile: ProfileRow;
  personality?: PersonalityRow;
}) {
  const value = pct(profile.strength);
  return (
    <div className={ROW}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--color-primary-dark)] text-[10px] font-black text-white">
        {profile.planet.slice(0, 2)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-black tracking-[0.04em] text-[var(--color-primary-dark)] uppercase">
          {personality?.archetype ?? profile.primaryDomain ?? profile.planet}
        </p>
        <p className="mt-0.5 truncate text-[11px] font-semibold text-[var(--color-primary-dark)]/50">
          {profile.planet}
          {profile.dignityType ? ` · ${profile.dignityType}` : ""}
        </p>
      </div>
      <div className="hidden w-28 sm:block">
        <div className="h-2 overflow-hidden rounded-full bg-[var(--color-primary-dark)]/10">
          <div
            className="h-full rounded-full bg-[var(--color-accent-orange)]"
            style={{ width: `${value}%` }}
          />
        </div>
      </div>
      <span className="w-10 shrink-0 text-right font-mono text-[12px] font-black text-[var(--color-primary-dark)]">
        {value}%
      </span>
    </div>
  );
}

function PlanetLine({
  planet,
  personality,
  strength,
}: {
  planet: PlanetRow;
  personality?: PersonalityRow;
  strength: number;
}) {
  return (
    <div className={ROW}>
      <span
        className="h-2.5 w-2.5 shrink-0 rounded-full"
        style={{
          backgroundColor:
            personality?.colorCode || "var(--color-accent-orange)",
        }}
      />
      <span className="w-24 shrink-0 truncate text-[13px] font-black tracking-[0.04em] text-[var(--color-primary-dark)] uppercase">
        {planet.planet}
      </span>
      <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-[var(--color-primary-dark)]/60">
        {planet.houseSign ?? "—"}
        {planet.houseCusp ? ` · House ${planet.houseCusp}` : ""}
        {planet.direction === "RETROGRADE" ? " · Retro" : ""}
      </span>
      <span className="w-10 shrink-0 text-right font-mono text-[12px] font-black text-[var(--color-primary-dark)]">
        {strength}%
      </span>
    </div>
  );
}

function AspectLine({ aspect }: { aspect: AspectRow }) {
  return (
    <div className={ROW}>
      <span className="w-24 shrink-0 truncate text-[13px] font-black tracking-[0.04em] text-[var(--color-primary-dark)] uppercase">
        {aspect.planet1}
      </span>
      <span className="shrink-0 rounded-full bg-[var(--color-primary-dark)] px-2.5 py-1 text-[9px] font-black tracking-[0.08em] text-[var(--color-primary-light)] uppercase">
        {aspect.aspectType}
      </span>
      <span className="min-w-0 flex-1 truncate text-[13px] font-black tracking-[0.04em] text-[var(--color-primary-dark)] uppercase">
        {aspect.planet2}
      </span>
      <span className="w-12 shrink-0 text-right font-mono text-[12px] font-black text-[var(--color-primary-dark)]/70">
        {Math.abs(aspect.orbDistance ?? 0).toFixed(1)}°
      </span>
    </div>
  );
}

function DistanceLine({ distance }: { distance: DistanceRow }) {
  return (
    <div className={ROW}>
      <span className="w-24 shrink-0 truncate text-[13px] font-black tracking-[0.04em] text-[var(--color-primary-dark)] uppercase">
        {distance.planet1}
      </span>
      <span className="text-[11px] font-bold text-[var(--color-primary-dark)]/30">
        /
      </span>
      <span className="min-w-0 flex-1 truncate text-[13px] font-black tracking-[0.04em] text-[var(--color-primary-dark)] uppercase">
        {distance.planet2}
      </span>
      <span className="w-14 shrink-0 text-right font-mono text-[12px] font-black text-[var(--color-primary-dark)]/70">
        {distance.distance.toFixed(1)}°
      </span>
    </div>
  );
}

/* ── Summary card ──────────────────────────────────────────────────────── */

function Card({
  title,
  count,
  icon,
  onOpen,
  children,
}: {
  title: string;
  count: string;
  icon: React.ReactNode;
  onOpen: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="flex h-[260px] min-h-0 flex-col overflow-hidden rounded-2xl border border-[var(--color-primary-dark)]/15 bg-white lg:h-auto">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--color-primary-dark)]/10 bg-[#f6efe0] px-4 py-3">
        <span className="flex items-center gap-2">
          <span className="text-[var(--color-accent-orange)]">{icon}</span>
          <h2 className="text-[13px] font-black tracking-[0.14em] text-[var(--color-primary-dark)] uppercase">
            {title}
          </h2>
        </span>
        <span className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-bold tracking-[0.1em] text-[var(--color-primary-dark)]/45 uppercase">
            {count}
          </span>
          <button
            type="button"
            onClick={onOpen}
            className="rounded-full border border-[var(--color-primary-dark)]/20 px-2.5 py-1 text-[9px] font-black tracking-[0.12em] text-[var(--color-primary-dark)] uppercase transition-colors hover:border-[var(--color-accent-orange)] hover:text-[var(--color-accent-orange)]"
          >
            All
          </button>
        </span>
      </header>
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
        {children}
      </div>
    </section>
  );
}

/* ── Overview ──────────────────────────────────────────────────────────── */

/**
 * One screen, four summaries. Each card previews its top rows; the full list
 * lives behind an explicit "All" sheet, so the default view never requires a
 * long scroll and the eye stays in a single column per card.
 */
export default function NativityChartOverview({
  planets,
  profiles,
  personalities,
  aspects,
  distances,
}: NativityChartOverviewProps) {
  const [openSection, setOpenSection] = useState<SectionId | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!openSection) return;
    const handle = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenSection(null);
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [openSection]);

  const strengthFor = (name: string) => {
    const personality = personalities?.find(
      (entry) => entry.planet.toUpperCase() === name.toUpperCase(),
    );
    if (personality?.strength !== undefined) return pct(personality.strength);
    return pct(
      profiles.find(
        (entry) => entry.planet.toUpperCase() === name.toUpperCase(),
      )?.strength,
    );
  };

  const profileList = [...profiles].sort(
    (a, b) => (b.strength ?? 0) - (a.strength ?? 0),
  );
  const aspectList = [...aspects].sort(
    (a, b) => (b.exactnessScore ?? 0) - (a.exactnessScore ?? 0),
  );
  const distanceList = [...distances].sort((a, b) => a.distance - b.distance);

  const renderProfiles = (limit?: number) =>
    (limit ? profileList.slice(0, limit) : profileList).map((profile) => (
      <ProfileLine
        key={profile.planet}
        profile={profile}
        personality={personalities?.find(
          (entry) =>
            entry.planet.toUpperCase() === profile.planet.toUpperCase(),
        )}
      />
    ));

  const renderPlanets = (limit?: number) =>
    (limit ? planets.slice(0, limit) : planets).map((planet) => (
      <PlanetLine
        key={planet.id}
        planet={planet}
        strength={strengthFor(planet.planet)}
        personality={personalities?.find(
          (entry) => entry.planet.toUpperCase() === planet.planet.toUpperCase(),
        )}
      />
    ));

  const renderAspects = (limit?: number) =>
    (limit ? aspectList.slice(0, limit) : aspectList).map((aspect) => (
      <AspectLine key={aspect.id} aspect={aspect} />
    ));

  const renderDistances = (limit?: number) =>
    (limit ? distanceList.slice(0, limit) : distanceList).map((distance) => (
      <DistanceLine key={distance.id} distance={distance} />
    ));

  const sheets: Record<
    SectionId,
    { title: string; count: string; body: React.ReactNode }
  > = {
    profiles: {
      title: "Profiles",
      count: `${profiles.length} layers`,
      body: renderProfiles(),
    },
    planets: {
      title: "Planets",
      count: `${planets.length} bodies`,
      body: renderPlanets(),
    },
    aspects: {
      title: "Aspects",
      count: `${aspects.length} links`,
      body: renderAspects(),
    },
    geometry: {
      title: "Geometry",
      count: `${distances.length} angles`,
      body: renderDistances(),
    },
  };

  const activeSheet = openSection ? sheets[openSection] : null;

  return (
    <>
      <div className="grid h-full min-h-0 grid-cols-1 gap-3 lg:grid-cols-2 lg:grid-rows-2">
        <Card
          title="Profiles"
          count={`${profiles.length}`}
          icon={<Sparkles size={15} />}
          onOpen={() => setOpenSection("profiles")}
        >
          {profiles.length ? renderProfiles() : <Empty label="No profiles" />}
        </Card>

        <Card
          title="Planets"
          count={`${planets.length}`}
          icon={<Globe2 size={15} />}
          onOpen={() => setOpenSection("planets")}
        >
          {planets.length ? renderPlanets() : <Empty label="No bodies" />}
        </Card>

        <Card
          title="Aspects"
          count={`${aspects.length}`}
          icon={<Zap size={15} />}
          onOpen={() => setOpenSection("aspects")}
        >
          {aspects.length ? renderAspects() : <Empty label="No aspects" />}
        </Card>

        <Card
          title="Geometry"
          count={`${distances.length}`}
          icon={<Compass size={15} />}
          onOpen={() => setOpenSection("geometry")}
        >
          {distances.length ? renderDistances() : <Empty label="No angles" />}
        </Card>
      </div>

      {mounted &&
        activeSheet &&
        openSection &&
        createPortal(
          <div
            className="fixed inset-0 z-[200] flex items-center justify-center bg-[var(--color-primary-dark)]/60 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={`${activeSheet.title} — full list`}
          >
            <button
              type="button"
              aria-label="Close"
              className="absolute inset-0 cursor-default"
              onClick={() => setOpenSection(null)}
            />
            <div className="relative flex h-[min(82vh,760px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--color-ring-bronze)]/40 bg-white shadow-xl">
              <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--color-primary-dark)]/10 bg-[#f6efe0] px-5 py-3.5">
                <div>
                  <h2 className="text-[14px] font-black tracking-[0.16em] text-[var(--color-primary-dark)] uppercase">
                    {activeSheet.title}
                  </h2>
                  <p className="font-mono text-[10px] font-bold tracking-[0.12em] text-[var(--color-primary-dark)]/45 uppercase">
                    {activeSheet.count}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenSection(null)}
                  className="grid h-8 w-8 place-items-center rounded-full border border-[var(--color-primary-dark)]/15 text-[var(--color-primary-dark)]/60 transition-colors hover:border-[var(--color-accent-orange)] hover:text-[var(--color-accent-orange)]"
                >
                  <X size={16} />
                </button>
              </header>
              <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {activeSheet.body}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function Empty({ label }: { label: string }) {
  return (
    <p className="px-5 py-6 text-center text-[11px] font-bold tracking-[0.12em] text-[var(--color-primary-dark)]/40 uppercase">
      {label}
    </p>
  );
}
