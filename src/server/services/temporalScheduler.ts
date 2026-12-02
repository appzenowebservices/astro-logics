import { db } from "~/server/db";
import { buildTemporalDay } from "./temporalState";
import { computePanchang } from "./panchang";
import { createNotification } from "./notifications";

const schedulerGlobals = globalThis as unknown as {
  __kaalvantaTemporalLoop?: { started?: boolean; running?: boolean };
};
const runtime = (schedulerGlobals.__kaalvantaTemporalLoop ??= {});

const localDateParts = (date: Date, timezone: string) => {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const get = (type: string) =>
      Number(parts.find((part) => part.type === type)?.value ?? 0);
    return { year: get("year"), month: get("month"), day: get("day") };
  } catch {
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
    };
  }
};

const dayStamp = (date: Date, timezone: string) => {
  const { year, month, day } = localDateParts(date, timezone);
  return new Date(Date.UTC(year, month - 1, day, 12));
};

const previousStamp = (date: Date) => new Date(date.getTime() - 86_400_000);

async function captureChart(
  userId: string,
  chart: {
    id: string;
    timezone: string;
    latitude: number;
    longitude: number;
    planetaryProfiles: Array<{
      planet: string;
      longitude: number;
      houseCusp: number | null;
      houseSign: string | null;
    }>;
  },
) {
  const timestamp = dayStamp(new Date(), chart.timezone);

  const existing = await db.stateVector.findFirst({
    where: { nativityChartId: chart.id, timestamp },
    select: { id: true },
  });
  if (existing) return;

  const result = await buildTemporalDay(chart, timestamp);

  for (const event of result.events) {
    await createNotification({
      userId,
      kind: event.kind,
      title: event.title,
      body: event.body,
      dedupeKey: `${chart.id}:${event.key}`,
      metadata: { chartId: chart.id, chartName: undefined },
    });
  }

  // Panchang changes at the chart location, compared with the previous day.
  try {
    const [today, yesterday] = await Promise.all([
      computePanchang(
        timestamp,
        chart.timezone,
        chart.latitude,
        chart.longitude,
      ),
      computePanchang(
        previousStamp(timestamp),
        chart.timezone,
        chart.latitude,
        chart.longitude,
      ),
    ]);

    const dateKey = timestamp.toISOString().slice(0, 10);
    const changes = [
      {
        key: "tithi",
        previous: yesterday.tithi.name,
        current: today.tithi.name,
        label: "Tithi",
      },
      {
        key: "nakshatra",
        previous: yesterday.nakshatra.name,
        current: today.nakshatra.name,
        label: "Nakshatra",
      },
      {
        key: "yoga",
        previous: yesterday.yoga.name,
        current: today.yoga.name,
        label: "Yoga",
      },
      {
        key: "karana",
        previous: yesterday.karana.name,
        current: today.karana.name,
        label: "Karana",
      },
    ];

    for (const change of changes) {
      if (change.previous === change.current) continue;
      await createNotification({
        userId,
        kind: "panchang",
        title: `${change.label}: ${change.current}`,
        body: `${change.label} moved from ${change.previous} to ${change.current} at the chart location.`,
        dedupeKey: `${chart.id}:${dateKey}:panchang:${change.key}:${change.current}`,
        metadata: { chartId: chart.id },
      });
    }
  } catch (error) {
    console.error("Panchang notification failed:", error);
  }
}

export async function runTemporalCapture() {
  if (runtime.running) return;
  runtime.running = true;

  try {
    const users = await db.user.findMany({
      where: {
        temporalOptIn: true,
        isDeleted: false,
        status: "ACTIVE",
      },
      select: {
        id: true,
        nativityCharts: {
          select: {
            id: true,
            timezone: true,
            latitude: true,
            longitude: true,
            planetaryProfiles: {
              select: {
                planet: true,
                longitude: true,
                houseCusp: true,
                houseSign: true,
              },
            },
          },
        },
      },
    });

    for (const user of users) {
      for (const chart of user.nativityCharts) {
        try {
          await captureChart(user.id, {
            ...chart,
            timezone: chart.timezone || "UTC",
            latitude: chart.latitude ?? 0,
            longitude: chart.longitude ?? 0,
          });
        } catch (error) {
          console.error(
            `Temporal capture failed for user ${user.id} chart ${chart.id}:`,
            error,
          );
        }
      }
    }
  } catch (error) {
    console.error("Temporal capture loop failed:", error);
  } finally {
    runtime.running = false;
  }
}

/**
 * Daily capture loop. It checks twice an hour and only builds days that are
 * missing, so restarts are safe and opt-in users get one state per chart/day.
 */
export function startTemporalLoop() {
  if (runtime.started) return;
  runtime.started = true;

  const tick = () => void runTemporalCapture();
  const timer = setInterval(tick, 30 * 60 * 1000);
  timer.unref?.();
  void tick();
}
