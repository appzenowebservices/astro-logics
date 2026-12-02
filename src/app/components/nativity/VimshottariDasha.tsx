"use client";

import React, { useMemo, useState } from "react";
import {
  antardashas,
  formatDashaDate,
  nakshatraFor,
  vimshottariDasha,
} from "./vedic";

const LORD_GLYPHS: Record<string, string> = {
  Ketu: "☋",
  Venus: "♀",
  Sun: "☉",
  Moon: "☽",
  Mars: "♂",
  Rahu: "☊",
  Jupiter: "♃",
  Saturn: "♄",
  Mercury: "☿",
};

export default function VimshottariDasha({
  moonLongitude,
  birthDateTime,
}: {
  moonLongitude: number;
  birthDateTime: string | Date;
}) {
  const birth = useMemo(
    () =>
      typeof birthDateTime === "string"
        ? new Date(birthDateTime)
        : birthDateTime,
    [birthDateTime],
  );

  const periods = useMemo(
    () => vimshottariDasha(moonLongitude, birth, 9),
    [moonLongitude, birth],
  );

  const now = new Date();
  const currentPeriod = periods.find(
    (period) => now >= period.start && now < period.end,
  );

  const [selected, setSelected] = useState<string | null>(null);
  const activePeriod =
    periods.find((period) => period.lord === selected) ??
    currentPeriod ??
    periods[0];

  const subs = useMemo(
    () => (activePeriod ? antardashas(activePeriod, now) : []),
    [activePeriod, now],
  );

  const moonNakshatra = nakshatraFor(moonLongitude);

  return (
    <div className="grid gap-3 xl:grid-cols-[1.1fr_1fr]">
      <section className="overflow-hidden rounded-xl border border-[#1e325c]/15 bg-white">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1e325c]/15 bg-[#f3ead6] px-3 py-2">
          <h3 className="font-mono text-[14.5px] font-black tracking-[0.12em] text-[#1e325c]/75 uppercase">
            Vimshottari dasha
          </h3>
          <span className="font-mono text-[12.5px] font-semibold text-[#1e325c]/55">
            Moon: {moonNakshatra.name} · pada {moonNakshatra.pada} ·{" "}
            {moonNakshatra.lord}
          </span>
        </header>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[#1e325c]/12 font-mono text-[12.5px] font-semibold tracking-[0.08em] text-[#1e325c]/55 uppercase">
              <th className="px-3 py-1.5">Lord</th>
              <th className="px-3 py-1.5">From</th>
              <th className="px-3 py-1.5">To</th>
              <th className="px-3 py-1.5 text-right">Years</th>
            </tr>
          </thead>
          <tbody>
            {periods.map((period) => {
              const isCurrent = period === currentPeriod;
              const isActive = period.lord === activePeriod?.lord;
              return (
                <tr
                  key={period.lord}
                  onClick={() => setSelected(period.lord)}
                  className={`cursor-pointer border-b border-[#1e325c]/8 font-mono text-[15px] font-semibold last:border-0 ${
                    isActive ? "bg-[#e9dfc6]" : "hover:bg-[#f8f2e4]"
                  }`}
                >
                  <td className="px-3 py-1.5 font-bold whitespace-nowrap">
                    <span className="mr-1.5 text-[13px] opacity-70">
                      {LORD_GLYPHS[period.lord] ?? "•"}
                    </span>
                    {period.lord}
                    {isCurrent && (
                      <span className="ml-1.5 rounded bg-[#1e325c] px-1.5 py-0.5 text-[11px] font-black tracking-[0.06em] text-white uppercase">
                        Now
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-1.5 whitespace-nowrap opacity-75">
                    {formatDashaDate(period.start)}
                  </td>
                  <td className="px-3 py-1.5 whitespace-nowrap opacity-75">
                    {formatDashaDate(period.end)}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    {period.years.toFixed(1)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="overflow-hidden rounded-xl border border-[#1e325c]/15 bg-white">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1e325c]/15 bg-[#f3ead6] px-3 py-2">
          <h3 className="font-mono text-[14.5px] font-black tracking-[0.12em] text-[#1e325c]/75 uppercase">
            Antardasha
          </h3>
          <span className="font-mono text-[12.5px] font-semibold text-[#1e325c]/55">
            {activePeriod
              ? `${activePeriod.lord} mahadasha · ${formatDashaDate(
                  activePeriod.start,
                )} → ${formatDashaDate(activePeriod.end)}`
              : "—"}
          </span>
        </header>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[#1e325c]/12 font-mono text-[12.5px] font-semibold tracking-[0.08em] text-[#1e325c]/55 uppercase">
              <th className="px-3 py-1.5">Lord</th>
              <th className="px-3 py-1.5">From</th>
              <th className="px-3 py-1.5">To</th>
            </tr>
          </thead>
          <tbody>
            {subs.map((period) => (
              <tr
                key={period.lord}
                className={`border-b border-[#1e325c]/8 font-mono text-[15px] font-semibold last:border-0 ${
                  period.current ? "bg-[#e9dfc6] font-bold" : ""
                }`}
              >
                <td className="px-3 py-1.5 whitespace-nowrap">
                  <span className="mr-1.5 text-[12.5px] opacity-70">
                    {LORD_GLYPHS[period.lord] ?? "•"}
                  </span>
                  {period.lord}
                </td>
                <td className="px-3 py-1.5 whitespace-nowrap opacity-75">
                  {formatDashaDate(period.start)}
                </td>
                <td className="px-3 py-1.5 whitespace-nowrap opacity-75">
                  {formatDashaDate(period.end)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
