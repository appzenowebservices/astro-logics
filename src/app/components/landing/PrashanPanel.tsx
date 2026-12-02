"use client";

import React from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import Link from "next/link";
import type { RouterOutputs } from "~/trpc/react";
import { deriveSceneSignal } from "./prashanSignal";

type Chart = RouterOutputs["mundane"]["calculateChart"];
type States = RouterOutputs["mundane"]["derivePlanetaryStates"];

interface PrashanPanelProps {
  chart?: Chart;
  states?: States;
  place: string;
  isLoading: boolean;
  onRecast: () => void;
}

export default function PrashanPanel({
  chart,
  states,
  place,
  isLoading,
  onRecast,
}: PrashanPanelProps) {
  const moon = chart?.planets.find((planet) => planet.planet === "MOON");
  const signal = deriveSceneSignal(states);
  const leaders =
    states
      ?.filter((entry) => entry.state)
      .slice(0, 3)
      .map((entry) => ({
        planet: entry.planet,
        drive: entry.state?.symbolicState.dominantDrive,
        archetype: entry.state?.symbolicState.archetypes[0],
      })) ?? [];

  return (
    <aside className="pointer-events-auto fixed top-20 right-3 z-30 hidden w-[280px] overflow-hidden rounded-2xl border border-[var(--color-ring-bronze)]/40 bg-[var(--color-primary-dark)]/95 text-[var(--color-primary-light)] shadow-lg sm:block">
      <header className="flex items-center justify-between gap-2 border-b border-[var(--color-ring-bronze)]/25 px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles size={13} className="text-[var(--color-accent-orange)]" />
          <span className="font-mono text-[9px] font-bold tracking-[0.2em] text-[var(--color-accent-orange)] uppercase">
            Prashan · live cast
          </span>
        </div>
        <button
          type="button"
          onClick={onRecast}
          disabled={isLoading}
          aria-label="Recast prashan chart"
          className="grid h-7 w-7 place-items-center rounded-full border border-[var(--color-ring-bronze)]/35 text-[var(--color-primary-light)]/60 transition-colors hover:border-[var(--color-accent-orange)] hover:text-[var(--color-accent-orange)] disabled:opacity-50"
        >
          <RefreshCw size={12} className={isLoading ? "animate-spin" : ""} />
        </button>
      </header>

      <div className="px-4 py-3">
        <p className="truncate text-[11px] font-bold text-[var(--color-primary-light)]">
          {place}
        </p>
        <p className="mt-0.5 font-mono text-[9px] tracking-[0.1em] text-[var(--color-primary-light)]/45 uppercase">
          {chart
            ? new Date(chart.dateTime).toLocaleString("en-US", {
                dateStyle: "medium",
                timeStyle: "short",
              })
            : "Casting the moment…"}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-px border-y border-[var(--color-ring-bronze)]/20 bg-[var(--color-ring-bronze)]/15">
        {[
          { label: "Ascendant", value: chart?.ascendant.sign },
          { label: "Moon", value: moon?.sign },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-[var(--color-primary-dark)] px-4 py-2.5"
          >
            <p className="font-mono text-[8px] font-bold tracking-[0.16em] text-[var(--color-primary-light)]/40 uppercase">
              {item.label}
            </p>
            <p className="mt-0.5 text-[11px] font-black tracking-[0.04em] uppercase">
              {item.value ?? "—"}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-px border-b border-[var(--color-ring-bronze)]/20 bg-[var(--color-ring-bronze)]/15">
        {[
          { label: "Manifestation", value: signal?.manifestation },
          { label: "Tension", value: signal?.tension },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-[var(--color-primary-dark)] px-4 py-2"
          >
            <p className="font-mono text-[8px] font-bold tracking-[0.16em] text-[var(--color-primary-light)]/40 uppercase">
              {item.label}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <span className="font-mono text-[10px] font-bold text-[var(--color-accent-orange)]">
                {item.value !== undefined ? item.value.toFixed(2) : "—"}
              </span>
              <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                <span
                  className="block h-full rounded-full bg-[var(--color-accent-orange)]/70"
                  style={{ width: `${(item.value ?? 0) * 100}%` }}
                />
              </span>
            </div>
          </div>
        ))}
      </div>

      <ul className="divide-y divide-[var(--color-ring-bronze)]/15">
        {leaders.length === 0 ? (
          <li className="px-4 py-3 text-[10px] font-semibold text-[var(--color-primary-light)]/45">
            Deriving the operator layer…
          </li>
        ) : (
          leaders.map((leader) => (
            <li key={leader.planet} className="px-4 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black tracking-[0.06em] uppercase">
                  {leader.planet}
                </span>
                <span className="truncate font-mono text-[8px] tracking-[0.08em] text-[var(--color-accent-orange)]/80 uppercase">
                  {leader.drive ?? "—"}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[9px] font-semibold text-[var(--color-primary-light)]/45">
                {leader.archetype ?? "—"}
              </p>
            </li>
          ))
        )}
      </ul>

      <div className="border-t border-[var(--color-ring-bronze)]/20 px-4 py-2.5">
        <Link
          href="/nativity/create"
          className="flex items-center justify-between gap-2 text-[8px] font-bold tracking-[0.08em] text-[var(--color-primary-light)]/40 uppercase transition-colors hover:text-[var(--color-accent-orange)]"
        >
          <span>Current moment · current place</span>
          <span className="text-[var(--color-accent-orange)]">
            Crystallise →
          </span>
        </Link>
      </div>
    </aside>
  );
}
