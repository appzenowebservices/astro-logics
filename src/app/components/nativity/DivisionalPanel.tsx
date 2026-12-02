"use client";

import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "~/trpc/react";
import VedicChart from "./VedicChart";
import {
  PLANET_GLYPHS,
  PLANET_LABELS,
  PLANET_ORDER,
  SIGN_LABELS,
} from "./vedic";

type Division = "D9" | "D10";

const DIVISIONS: Array<{ id: Division; label: string; note: string }> = [
  {
    id: "D9",
    label: "D-9 Navamsa",
    note: "marriage · dharma · inner strength",
  },
  { id: "D10", label: "D-10 Dashamsa", note: "career · action · public work" },
];

export default function DivisionalPanel({ chartId }: { chartId: string }) {
  const [division, setDivision] = useState<Division>("D9");
  const query = api.nativity.getDivisionalChart.useQuery(
    { nativityChartId: chartId, division },
    { enabled: Boolean(chartId), refetchOnWindowFocus: false },
  );

  if (query.isLoading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-xl border border-[#1e325c]/15 bg-[#fffdf7]">
        <Loader2 size={22} className="animate-spin text-[#b45309]" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="rounded-xl border border-[#1e325c]/15 bg-[#fffdf7] p-6 text-center font-mono text-[12px] font-semibold text-[#1e325c]/50 uppercase">
        Divisional chart could not be computed for this chart.
      </div>
    );
  }

  const data = query.data;
  const active = DIVISIONS.find((item) => item.id === division)!;
  const planets = [...data.planets].sort(
    (a, b) => PLANET_ORDER.indexOf(a.planet) - PLANET_ORDER.indexOf(b.planet),
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2 rounded-xl border border-[#c59b7d]/40 bg-[#f7f0de] px-3 py-2.5">
        <div>
          <p className="font-mono text-[10.5px] font-black tracking-[0.2em] text-[#1e325c]/45 uppercase">
            Divisional charts
          </p>
          <p className="font-mono text-[13px] font-semibold text-[#1e325c]/70">
            {active.label} · {active.note}
          </p>
        </div>
        <div className="flex items-center gap-1 rounded border border-[#c59b7d]/40 bg-[#fffdf7] p-0.5">
          {DIVISIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setDivision(item.id)}
              aria-pressed={division === item.id}
              className={`rounded px-3 py-1 font-mono text-[10.5px] font-black tracking-[0.06em] uppercase transition-colors ${
                division === item.id
                  ? "bg-[#2a4170] text-[#eaddbd]"
                  : "text-[#1e325c]/55 hover:text-[#1e325c]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-[#c59b7d]/40 bg-[#fffdf7]">
          <header className="flex items-center justify-between gap-2 border-b border-[#2a4170]/10 bg-[#f3ead6] px-3 py-2">
            <h3 className="font-mono text-[12.5px] font-black tracking-[0.12em] text-[#1e325c]/70 uppercase">
              {data.label} chart
            </h3>
            <span className="font-mono text-[10.5px] font-semibold text-[#1e325c]/50 uppercase">
              Lagna {SIGN_LABELS[data.ascendant.sign] ?? data.ascendant.sign}
            </span>
          </header>
          <div className="p-3">
            <VedicChart
              style="north"
              title={data.label}
              planets={planets.map((planet) => ({
                planet: planet.planet,
                longitude: planet.vargaLongitude,
                houseSign: planet.vargaSign,
                houseCusp: planet.house,
                direction: planet.retrograde ? "RETROGRADE" : "DIRECT",
              }))}
            />
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-[#c59b7d]/40 bg-[#fffdf7]">
          <header className="border-b border-[#2a4170]/10 bg-[#f3ead6] px-3 py-2">
            <h3 className="font-mono text-[12.5px] font-black tracking-[0.12em] text-[#1e325c]/70 uppercase">
              {data.label} positions
            </h3>
          </header>
          <div className="overflow-x-auto p-2">
            <table className="w-full min-w-[430px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#2a4170]/10 font-mono text-[10.5px] font-bold tracking-[0.06em] text-[#1e325c]/55 uppercase">
                  <th className="px-2 py-2">Graha</th>
                  <th className="px-2 py-2">Natal rashi</th>
                  <th className="px-2 py-2">{data.label}</th>
                  <th className="px-2 py-2 text-center">Bhava</th>
                  <th className="px-2 py-2">Motion</th>
                </tr>
              </thead>
              <tbody>
                {planets.map((planet) => (
                  <tr
                    key={planet.planet}
                    className="border-b border-[#2a4170]/8 font-mono text-[12.5px] font-semibold text-[#1e325c] last:border-0 hover:bg-[#f8f2e4]"
                  >
                    <td className="px-2 py-1.5 font-bold whitespace-nowrap">
                      <span className="mr-1 text-[13px] opacity-70">
                        {PLANET_GLYPHS[planet.planet] ?? "•"}
                      </span>
                      {PLANET_LABELS[planet.planet] ?? planet.planet}
                    </td>
                    <td className="px-2 py-1.5 whitespace-nowrap text-[#1e325c]/65">
                      {SIGN_LABELS[planet.natalSign] ?? planet.natalSign}
                    </td>
                    <td className="px-2 py-1.5 whitespace-nowrap">
                      {SIGN_LABELS[planet.vargaSign] ?? planet.vargaSign}
                    </td>
                    <td className="px-2 py-1.5 text-center">{planet.house}</td>
                    <td className="px-2 py-1.5 whitespace-nowrap">
                      {planet.retrograde ? (
                        <span className="rounded bg-[#b45309]/15 px-1 py-0.5 text-[10px] font-bold text-[#b45309]">
                          Retro
                        </span>
                      ) : (
                        <span className="text-[#1e325c]/45">Direct</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <p className="rounded-xl border border-[#c59b7d]/40 bg-[#f7f0de] px-3 py-2 font-mono text-[11px] leading-relaxed font-semibold text-[#1e325c]/45">
        D-9 divides each sign into nine 3°20′ parts; D-10 divides it into ten 3°
        parts (odd signs start from themselves, even signs from the 9th). Houses
        are whole signs counted from the divisional lagna.
      </p>
    </div>
  );
}
