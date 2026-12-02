import axios from "axios";
import { db } from "~/server/db";
import { ingestCandles, normalizeCandles } from "./marketCandles";

const BRIDGE_BASE = process.env.MT5_BRIDGE_URL ?? "http://127.0.0.1:8000";
const CONFIG_KEY = "default";
const BARS_PER_PULL = 500;

type Timer = ReturnType<typeof setInterval>;

let timer: Timer | null = null;

/**
 * HMR reloads this module in dev; a module-level flag would start a new
 * interval each time and hammer the bridge. Keep the guard on globalThis.
 */
const collectorGlobals = globalThis as unknown as {
  __kaalvantaCollector?: { started?: boolean; inFlight?: boolean };
};
const runtime = (collectorGlobals.__kaalvantaCollector ??= {});

export interface MarketCollectorInput {
  symbols: string[];
  timeframes: string[];
  intervalSeconds: number;
  enabled: boolean;
}

export interface CollectorCoverageRow {
  symbol: string;
  timeframe: string;
  count: number;
  firstTime: number | null;
  lastTime: number | null;
}

const errorMessage = (error: unknown) =>
  axios.isAxiosError(error)
    ? String(
        (error.response?.data as { detail?: string } | undefined)?.detail ??
          error.message,
      )
    : error instanceof Error
      ? error.message
      : String(error);

export async function getCollectorConfig() {
  const existing = await db.marketCollector.findUnique({
    where: { key: CONFIG_KEY },
  });
  if (existing) return existing;

  return db.marketCollector.create({
    data: {
      key: CONFIG_KEY,
      symbols: ["GBPUSD"],
      timeframes: ["M15", "D1"],
      intervalSeconds: 300,
      enabled: false,
    },
  });
}

export async function updateCollectorConfig(input: MarketCollectorInput) {
  await getCollectorConfig();

  return db.marketCollector.update({
    where: { key: CONFIG_KEY },
    data: {
      symbols: input.symbols,
      timeframes: input.timeframes,
      intervalSeconds: input.intervalSeconds,
      enabled: input.enabled,
    },
  });
}

/**
 * Pulls every configured symbol/timeframe once, sequentially (the VPS is
 * small) and upserts the bars through the shared candle store.
 */
export async function runCollectorOnce() {
  const config = await getCollectorConfig();

  if (config.symbols.length === 0 || config.timeframes.length === 0) {
    await db.marketCollector.update({
      where: { key: CONFIG_KEY },
      data: {
        lastRunAt: new Date(),
        lastStatus: "EMPTY",
        lastStored: 0,
        lastError: "No symbols or timeframes configured.",
      },
    });
    return {
      stored: 0,
      updated: 0,
      errors: ["No symbols or timeframes configured."],
    };
  }

  let stored = 0;
  let updated = 0;
  const errors: string[] = [];

  for (const symbol of config.symbols) {
    for (const timeframe of config.timeframes) {
      try {
        const response = await axios.get(`${BRIDGE_BASE}/history/${symbol}`, {
          params: { timeframe, count: BARS_PER_PULL },
          timeout: 30_000,
        });

        const result = await ingestCandles(
          symbol,
          timeframe,
          normalizeCandles(response.data?.data),
        );

        stored += result.stored;
        updated += result.updated;
      } catch (error) {
        errors.push(`${symbol}/${timeframe}: ${errorMessage(error)}`);
      }
    }
  }

  const status =
    errors.length === 0 ? "OK" : stored + updated > 0 ? "PARTIAL" : "ERROR";

  await db.marketCollector.update({
    where: { key: CONFIG_KEY },
    data: {
      lastRunAt: new Date(),
      lastStatus: status,
      lastStored: stored,
      lastError: errors.slice(0, 4).join(" | ") || null,
    },
  });

  return { stored, updated, errors };
}

/** Summary for the control panel: config + per-pair coverage. */
export async function getCollectorOverview() {
  const config = await getCollectorConfig();

  const pairs = config.symbols.flatMap((symbol) =>
    config.timeframes.map((timeframe) => ({ symbol, timeframe })),
  );

  const coverage: CollectorCoverageRow[] = await Promise.all(
    pairs.map(async ({ symbol, timeframe }) => {
      const aggregate = await db.marketCandle.aggregate({
        where: { symbol, timeframe },
        _count: { _all: true },
        _min: { time: true },
        _max: { time: true },
      });

      return {
        symbol,
        timeframe,
        count: aggregate._count._all,
        firstTime: aggregate._min.time ?? null,
        lastTime: aggregate._max.time ?? null,
      };
    }),
  );

  return {
    config,
    coverage,
    loopRunning: timer !== null,
  };
}

/**
 * Server-side scheduler. It reads the config on every tick, so changes made
 * in the UI apply without restarting the process.
 */
export function startCollectorLoop() {
  if (runtime.started) return;
  runtime.started = true;

  const tick = async () => {
    if (runtime.inFlight) return;

    try {
      const config = await getCollectorConfig();
      if (!config.enabled) return;

      if (
        config.lastRunAt &&
        Date.now() - config.lastRunAt.getTime() < config.intervalSeconds * 1000
      ) {
        return;
      }

      runtime.inFlight = true;
      await runCollectorOnce();
    } catch (error) {
      console.error("Market collector tick failed:", error);
    } finally {
      runtime.inFlight = false;
    }
  };

  timer = setInterval(() => void tick(), 15_000);
  timer.unref?.();
  void tick();
}
