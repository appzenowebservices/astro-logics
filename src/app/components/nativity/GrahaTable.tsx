"use client";

import React from "react";
import {
  PLANET_GLYPHS,
  PLANET_LABELS,
  PLANET_ORDER,
  SIGN_LABELS,
  formatDegree,
  nakshatraFor,
  signFor,
  type ChartPlanetLike,
} from "./vedic";

export interface GrahaRow extends ChartPlanetLike {
  id?: string;
  dignity?: string | null;
  strength?: number | null;
}

const strengthPct = (value?: number | null) => {
  const safe = value ?? 0;
  return Math.round(safe <= 1 ? safe * 100 : safe);
};

export default function GrahaTable({ planets }: { planets: GrahaRow[] }) {
  const ordered = [...planets].sort((a, b) => {
    const ai = PLANET_ORDER.indexOf(a.planet);
    const bi = PLANET_ORDER.indexOf(b.planet);
    return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
  });

  return (
    <div className="overflow-x-auto rounded-xl border border-[#1e325c]/15 bg-white">
      <table className="w-full min-w-[660px] border-collapse text-left">
        <thead>
          <tr className="border-b border-[#1e325c]/15 bg-[#f3ead6] font-mono text-[12.5px] font-bold tracking-[0.06em] text-[#1e325c]/65 uppercase">
            <th className="px-2 py-2">Graha</th>
            <th className="px-2 py-2">Rashi</th>
            <th className="px-2 py-2">Nakshatra</th>
            <th className="px-2 py-2 text-center">Bhava</th>
            <th className="px-2 py-2">Dignity</th>
            <th className="px-2 py-2 text-right">Strength</th>
          </tr>
        </thead>
        <tbody>
          {ordered.length === 0 ? (
            <tr>
              <td
                colSpan={6}
                className="px-3 py-6 text-center font-mono text-[11px] uppercase opacity-40"
              >
                No planetary positions stored.
              </td>
            </tr>
          ) : (
            ordered.map((planet) => {
              const nakshatra = nakshatraFor(planet.longitude ?? 0);
              const sign = planet.houseSign ?? signFor(planet.longitude ?? 0);
              return (
                <tr
                  key={planet.id ?? planet.planet}
                  className="border-b border-[#1e325c]/8 font-mono text-[14px] font-semibold text-[#1e325c] last:border-0 hover:bg-[#f8f2e4]"
                >
                  <td className="px-2 py-1.5 font-bold whitespace-nowrap">
                    <span className="mr-1 text-[12.5px] opacity-70">
                      {PLANET_GLYPHS[planet.planet] ?? "•"}
                    </span>
                    {PLANET_LABELS[planet.planet] ?? planet.planet}
                    {planet.direction === "RETROGRADE" && (
                      <span
                        title="Retrograde"
                        className="ml-1 text-[11.5px] text-[#b45309]"
                      >
                        ℞
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-1.5 whitespace-nowrap">
                    <span className="block">{SIGN_LABELS[sign] ?? sign}</span>
                    <span className="block text-[11.5px] opacity-60">
                      {formatDegree(planet.longitude ?? undefined)}
                    </span>
                  </td>
                  <td className="px-2 py-1.5 whitespace-nowrap">
                    <span className="block">{nakshatra.name}</span>
                    <span className="block text-[11.5px] opacity-60">
                      Pada {nakshatra.pada} · {nakshatra.lord}
                    </span>
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    {planet.houseCusp ?? "—"}
                  </td>
                  <td className="px-2 py-1.5 whitespace-nowrap">
                    {planet.dignity ?? "Neutral"}
                  </td>
                  <td className="px-2 py-1.5 text-right whitespace-nowrap">
                    {strengthPct(planet.strength)}%
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
