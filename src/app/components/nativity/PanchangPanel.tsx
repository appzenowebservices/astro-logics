"use client";

import React, { useMemo, useState } from "react";
import { CalendarDays, Loader2, Moon, Sunrise, Sunset } from "lucide-react";
import { api } from "~/trpc/react";
import { formatChartDate, formatChartTime } from "./vedic";

type Segment = { name: string; endsAt: string };

type Moment = {
  instant: string;
  tithi: {
    number: number;
    name: string;
    paksha: "Shukla" | "Krishna";
    progress: number;
    startsAt: string;
    endsAt: string;
    upcoming: Segment[];
  };
  vara: { index: number; name: string; lord: string };
  nakshatra: {
    index: number;
    name: string;
    pada: number;
    lord: string;
    progress: number;
    startsAt: string;
    endsAt: string;
    upcoming: Segment[];
  };
  yoga: {
    number: number;
    name: string;
    progress: number;
    startsAt: string;
    endsAt: string;
    upcoming: Segment[];
  };
  karana: {
    number: number;
    name: string;
    progress: number;
    startsAt: string;
    endsAt: string;
    upcoming: Segment[];
  };
  sunrise: string | null;
  sunset: string | null;
  moonrise: string | null;
  moonset: string | null;
  dayLengthMinutes: number | null;
  moonPhaseAngle: number;
};

const clock = (iso: string | null, timezone: string) => {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: timezone,
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
};

const dateParts = (iso: string, timezone: string) => {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      day: "2-digit",
      month: "long",
      year: "numeric",
      weekday: "long",
    }).formatToParts(new Date(iso));
    const get = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? "";
    return {
      day: get("day"),
      month: get("month"),
      year: get("year"),
      weekday: get("weekday"),
    };
  } catch {
    const value = new Date(iso);
    return {
      day: String(value.getUTCDate()).padStart(2, "0"),
      month: value.toLocaleString("en-GB", { month: "long", timeZone: "UTC" }),
      year: String(value.getUTCFullYear()),
      weekday: value.toLocaleString("en-GB", {
        weekday: "long",
        timeZone: "UTC",
      }),
    };
  }
};

const dayLength = (minutes: number | null) => {
  if (minutes === null) return "—";
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

function LimbRow({
  icon,
  label,
  current,
  currentEnds,
  upcoming,
  timezone,
}: {
  icon: React.ReactNode;
  label: string;
  current: string;
  currentEnds: string;
  upcoming: Segment[];
  timezone: string;
}) {
  return (
    <div className="flex items-start gap-3 border-b border-[#2a4170]/10 px-3 py-2.5 last:border-0">
      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#2a4170] text-[#eaddbd]">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-mono text-[11px] font-black tracking-[0.14em] text-[#1e325c]/45 uppercase">
            {label}
          </span>
        </div>
        <p className="mt-0.5 font-mono text-[14.5px] font-black text-[#1e325c]">
          {current}{" "}
          <span className="text-[12px] font-bold text-[#d17a38]">
            upto {clock(currentEnds, timezone)}
          </span>
        </p>
        {upcoming.map((segment) => (
          <p
            key={`${label}-${segment.name}-${segment.endsAt}`}
            className="font-mono text-[12.5px] font-semibold text-[#1e325c]/60"
          >
            {segment.name}{" "}
            <span className="text-[11.5px] font-bold text-[#d17a38]/80">
              upto {clock(segment.endsAt, timezone)}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

function Timeline({ moment, timezone }: { moment: Moment; timezone: string }) {
  const start = moment.sunrise
    ? new Date(moment.sunrise).getTime()
    : new Date(moment.instant).getTime();
  const end = start + 24 * 60 * 60 * 1000;
  const now = new Date(moment.instant).getTime();

  const rows = [
    {
      label: "Tithi",
      band: "bg-[#d17a38]",
      text: "text-[#f7f0de]",
      segments: [
        {
          name: moment.tithi.name,
          from: moment.tithi.startsAt,
          to: moment.tithi.endsAt,
        },
        ...moment.tithi.upcoming.map((segment, index) => ({
          name: segment.name,
          from:
            index === 0
              ? moment.tithi.endsAt
              : moment.tithi.upcoming[index - 1]!.endsAt,
          to: segment.endsAt,
        })),
      ],
    },
    {
      label: "Nakshatra",
      band: "bg-[#a4c4d9]",
      text: "text-[#1e325c]",
      segments: [
        {
          name: moment.nakshatra.name,
          from: moment.nakshatra.startsAt,
          to: moment.nakshatra.endsAt,
        },
        ...moment.nakshatra.upcoming.map((segment, index) => ({
          name: segment.name,
          from:
            index === 0
              ? moment.nakshatra.endsAt
              : moment.nakshatra.upcoming[index - 1]!.endsAt,
          to: segment.endsAt,
        })),
      ],
    },
  ];

  const clamp = (value: number) => Math.max(start, Math.min(end, value));
  const pct = (value: number) => ((clamp(value) - start) / (end - start)) * 100;
  const nowPct = pct(now);

  return (
    <div className="rounded-xl border border-[#c59b7d]/50 bg-[#f7f0de] p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="font-mono text-[11.5px] font-black tracking-[0.16em] text-[#1e325c]/60 uppercase">
          Day timeline
        </p>
        <p className="font-mono text-[10.5px] font-semibold text-[#1e325c]/45">
          sunrise → next sunrise · boundaries marked
        </p>
      </div>

      {/* hour axis */}
      <div className="mb-1 flex justify-between pl-[70px] font-mono text-[9px] font-semibold text-[#1e325c]/45">
        {[0, 6, 12, 18, 24].map((hour) => (
          <span key={hour}>
            {clock(new Date(start + hour * 3_600_000).toISOString(), timezone)}
          </span>
        ))}
      </div>

      <div className="space-y-3">
        {rows.map((row) => {
          const boundaries = row.segments.slice(1).map((segment) => ({
            at: pct(new Date(segment.from).getTime()),
            time: clock(segment.from, timezone),
            name: segment.name,
          }));

          return (
            <div key={row.label}>
              <div className="flex items-center gap-2">
                <span className="w-16 shrink-0 font-mono text-[10.5px] font-black tracking-[0.08em] text-[#1e325c]/55 uppercase">
                  {row.label}
                </span>
                <div className="relative h-8 flex-1 overflow-hidden rounded bg-[#eaddbd]">
                  {row.segments.map((segment, index) => {
                    const from = clamp(new Date(segment.from).getTime());
                    const to = clamp(new Date(segment.to).getTime());
                    if (to <= from) return null;
                    const left = pct(from);
                    const width = pct(to) - left;
                    return (
                      <div
                        key={`${row.label}-${index}-${segment.name}`}
                        className={`absolute inset-y-0 flex items-center overflow-hidden px-1.5 ${row.band} ${row.text}`}
                        style={{ left: `${left}%`, width: `${width}%` }}
                        title={`${segment.name} · ${clock(segment.from, timezone)}–${clock(segment.to, timezone)}`}
                      >
                        {width > 7 && (
                          <span className="truncate font-mono text-[10px] font-bold">
                            {segment.name}
                          </span>
                        )}
                      </div>
                    );
                  })}

                  {/* boundary between current and next segment */}
                  {boundaries.map((boundary) => (
                    <div
                      key={`${row.label}-${boundary.name}-${boundary.time}`}
                      className="absolute inset-y-0 z-10 w-[2px] bg-[#f7f0de]"
                      style={{ left: `${boundary.at}%` }}
                      title={`${boundary.name} begins ${boundary.time}`}
                    />
                  ))}

                  {/* current moment */}
                  {nowPct >= 0 && nowPct <= 100 && (
                    <div
                      className="absolute inset-y-0 z-20 w-[2px] bg-[#2a4170]"
                      style={{ left: `${nowPct}%` }}
                      title={`now ${clock(moment.instant, timezone)}`}
                    />
                  )}
                </div>
              </div>

              <div className="relative mt-0.5 ml-[72px] h-4">
                {boundaries.map((boundary) => (
                  <span
                    key={`${row.label}-label-${boundary.name}`}
                    className="absolute -translate-x-1/2 font-mono text-[9px] font-bold text-[#1e325c]/55"
                    style={{ left: `${boundary.at}%` }}
                  >
                    {boundary.time}
                  </span>
                ))}
                {nowPct >= 0 && nowPct <= 100 && (
                  <span
                    className="absolute -translate-x-1/2 font-mono text-[9px] font-black text-[#2a4170]"
                    style={{ left: `${nowPct}%` }}
                  >
                    now
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function PanchangPanel({ chartId }: { chartId: string }) {
  const [mode, setMode] = useState<"birth" | "today">("today");
  const query = api.nativity.getPanchang.useQuery(
    { nativityChartId: chartId },
    { enabled: Boolean(chartId), refetchOnWindowFocus: false },
  );

  const data = query.data;
  const moment = data
    ? ((mode === "birth" ? data.birth : data.today) as Moment)
    : null;
  const parts = useMemo(
    () => (moment ? dateParts(moment.instant, data?.timezone ?? "UTC") : null),
    [moment, data?.timezone],
  );

  if (query.isLoading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-xl border border-[#1e325c]/15 bg-[#fffdf7]">
        <Loader2 size={22} className="animate-spin text-[#b45309]" />
      </div>
    );
  }

  if (query.isError || !data || !moment || !parts) {
    return (
      <div className="rounded-xl border border-[#1e325c]/15 bg-[#fffdf7] p-6 text-center font-mono text-[12px] font-semibold text-[#1e325c]/50 uppercase">
        Panchang could not be computed for this chart.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      {/* Day header */}
      <div className="overflow-hidden rounded-xl border border-[#c59b7d]/60 bg-gradient-to-r from-[#22355c] via-[#2a4170] to-[#22355c] text-[#eaddbd] shadow-sm">
        <div className="h-1 w-full bg-gradient-to-r from-[#c59b7d] via-[#d17a38] to-[#c59b7d]" />
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-black tracking-[0.18em] text-[#c59b7d] uppercase">
              {data.place || "Chart location"}
            </p>
            <p className="mt-0.5 font-mono text-[13px] font-semibold text-[#eaddbd]/75">
              {parts.weekday}, {parts.day} {parts.month} {parts.year}
            </p>
            <p className="mt-1 font-mono text-[12px] font-bold text-[#eaddbd]">
              {moment.tithi.paksha} {moment.tithi.name} ·{" "}
              {moment.nakshatra.name} pada {moment.nakshatra.pada}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-mono text-[34px] leading-none font-black text-[#eaddbd]">
              {parts.day}
            </p>
            <p className="font-mono text-[11px] font-black tracking-[0.08em] text-[#c59b7d] uppercase">
              {parts.month} {parts.year}
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-[#c59b7d]/30 px-4 py-2">
          <div className="flex gap-1">
            {(["birth", "today"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setMode(value)}
                className={`rounded px-3 py-1 font-mono text-[10.5px] font-black tracking-[0.08em] uppercase transition-colors ${
                  mode === value
                    ? "bg-[#d17a38] text-[#f7f0de]"
                    : "bg-white/10 text-[#eaddbd]/70 hover:bg-white/20"
                }`}
              >
                {value === "birth" ? "At birth" : "Today"}
              </button>
            ))}
          </div>
          <span className="font-mono text-[10px] font-semibold text-[#c59b7d]/80">
            {data.timezone} · Lahiri
          </span>
        </div>
      </div>

      {/* Rise / set grid */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#c59b7d]/50 bg-[#c59b7d]/30 sm:grid-cols-4">
        {[
          {
            label: "Sunrise",
            value: moment.sunrise,
            icon: <Sunrise size={13} />,
          },
          { label: "Sunset", value: moment.sunset, icon: <Sunset size={13} /> },
          {
            label: "Moonrise",
            value: moment.moonrise,
            icon: <Moon size={13} />,
          },
          { label: "Moonset", value: moment.moonset, icon: <Moon size={13} /> },
        ].map((item) => (
          <div key={item.label} className="bg-[#f7f0de] px-3 py-2.5">
            <p className="flex items-center gap-1 font-mono text-[9.5px] font-black tracking-[0.12em] text-[#1e325c]/50 uppercase">
              <span className="text-[#d17a38]">{item.icon}</span>
              {item.label}
            </p>
            <p className="mt-0.5 font-mono text-[15px] font-black text-[#1e325c]">
              {clock(item.value, data.timezone)}
            </p>
          </div>
        ))}
      </div>

      {/* Timeline first — the day's shape */}
      <Timeline moment={moment} timezone={data.timezone} />

      {/* Five limbs in two columns */}
      <div className="grid gap-3 lg:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-[#c59b7d]/40 bg-[#fffdf7]">
          <header className="border-b border-[#2a4170]/10 bg-[#f3ead6] px-3 py-2">
            <h3 className="font-mono text-[12px] font-black tracking-[0.14em] text-[#1e325c]/65 uppercase">
              Tithi · Nakshatra
            </h3>
          </header>
          <LimbRow
            icon={<Sunrise size={13} />}
            label="Tithi"
            current={`${moment.tithi.paksha} ${moment.tithi.name}`}
            currentEnds={moment.tithi.endsAt}
            upcoming={moment.tithi.upcoming}
            timezone={data.timezone}
          />
          <LimbRow
            icon={<CalendarDays size={13} />}
            label="Nakshatra"
            current={`${moment.nakshatra.name} (Pada ${moment.nakshatra.pada})`}
            currentEnds={moment.nakshatra.endsAt}
            upcoming={moment.nakshatra.upcoming}
            timezone={data.timezone}
          />
        </section>

        <section className="overflow-hidden rounded-xl border border-[#c59b7d]/40 bg-[#fffdf7]">
          <header className="border-b border-[#2a4170]/10 bg-[#f3ead6] px-3 py-2">
            <h3 className="font-mono text-[12px] font-black tracking-[0.14em] text-[#1e325c]/65 uppercase">
              Yoga · Karana · Vara
            </h3>
          </header>
          <LimbRow
            icon={<Sunrise size={13} />}
            label="Yoga"
            current={moment.yoga.name}
            currentEnds={moment.yoga.endsAt}
            upcoming={moment.yoga.upcoming}
            timezone={data.timezone}
          />
          <LimbRow
            icon={<Moon size={13} />}
            label="Karana"
            current={moment.karana.name}
            currentEnds={moment.karana.endsAt}
            upcoming={moment.karana.upcoming}
            timezone={data.timezone}
          />
          <div className="flex items-center justify-between gap-3 border-t border-[#2a4170]/10 px-3 py-2.5">
            <span className="flex items-center gap-3">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-[#2a4170] text-[#eaddbd]">
                <CalendarDays size={13} />
              </span>
              <span className="font-mono text-[11px] font-black tracking-[0.14em] text-[#1e325c]/45 uppercase">
                Weekday
              </span>
            </span>
            <span className="font-mono text-[14.5px] font-black text-[#1e325c]">
              {moment.vara.name}{" "}
              <span className="text-[12px] font-bold text-[#d17a38]">
                ({moment.vara.lord})
              </span>
            </span>
          </div>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c59b7d]/40 bg-[#f7f0de] px-3 py-2 font-mono text-[10.5px] font-semibold text-[#1e325c]/60">
        <span>
          Day length {dayLength(moment.dayLengthMinutes)} · moment{" "}
          {formatChartTime(moment.instant, data.timezone)}
        </span>
        <span>{formatChartDate(moment.instant, data.timezone)}</span>
      </div>
    </div>
  );
}
