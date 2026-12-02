import { db } from "~/server/db";

export interface MarketCandleInput {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

type RawCandle = Partial<Record<keyof MarketCandleInput, unknown>>;

const finite = (value: unknown) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
};

/**
 * Normalizes the MT5 bridge payload (unix seconds + OHLC) into rows that can
 * be stored. Anything without a finite time or price is dropped.
 */
export function normalizeCandles(data: unknown): MarketCandleInput[] {
  if (!Array.isArray(data)) return [];

  return data.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const candle = row as RawCandle;

    const time = finite(candle.time);
    const open = finite(candle.open);
    const high = finite(candle.high);
    const low = finite(candle.low);
    const close = finite(candle.close);

    if (
      time === null ||
      open === null ||
      high === null ||
      low === null ||
      close === null
    ) {
      return [];
    }

    return [
      {
        time: Math.trunc(time),
        open,
        high: Math.max(high, open, close),
        low: Math.min(low, open, close),
        close,
      },
    ];
  });
}

/**
 * Upserts pulled bars into the local candle store. Only the most recent bars
 * can legitimately change (the still-forming candle), so updates are capped.
 */
export async function ingestCandles(
  symbol: string,
  timeframe: string,
  candles: MarketCandleInput[],
  source = "bridge",
): Promise<{ stored: number; updated: number }> {
  if (candles.length === 0) return { stored: 0, updated: 0 };

  const times = [...new Set(candles.map((candle) => candle.time))];

  const existing = await db.marketCandle.findMany({
    where: { symbol, timeframe, time: { in: times } },
    select: {
      time: true,
      open: true,
      high: true,
      low: true,
      close: true,
    },
  });

  const existingByTime = new Map(existing.map((row) => [row.time, row]));
  const toCreate: Array<MarketCandleInput & { symbol: string; timeframe: string; source: string }> = [];
  const toUpdate: MarketCandleInput[] = [];

  for (const candle of candles) {
    const current = existingByTime.get(candle.time);

    if (!current) {
      toCreate.push({ ...candle, symbol, timeframe, source });
      continue;
    }

    if (
      current.open !== candle.open ||
      current.high !== candle.high ||
      current.low !== candle.low ||
      current.close !== candle.close
    ) {
      toUpdate.push(candle);
    }
  }

  if (toCreate.length > 0) {
    await db.marketCandle.createMany({ data: toCreate });
  }

  const updates = toUpdate.slice(-8);
  for (const candle of updates) {
    await db.marketCandle.update({
      where: {
        symbol_timeframe_time: {
          symbol,
          timeframe,
          time: candle.time,
        },
      },
      data: {
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
      },
    });
  }

  return { stored: toCreate.length, updated: updates.length };
}

/** Reads the most recent stored bars, returned oldest-first for charting. */
export async function getStoredCandles(
  symbol: string,
  timeframe: string,
  limit: number,
): Promise<MarketCandleInput[]> {
  const rows = await db.marketCandle.findMany({
    where: { symbol, timeframe },
    orderBy: { time: "desc" },
    take: Math.max(1, Math.min(limit, 100_000)),
    select: {
      time: true,
      open: true,
      high: true,
      low: true,
      close: true,
    },
  });

  return rows.reverse();
}
