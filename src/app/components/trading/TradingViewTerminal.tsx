"use client";

import React, { useEffect, useRef, useState } from "react";
import { api } from "~/trpc/react";
import type { UTCTimestamp } from "lightweight-charts";
import TradingChart from "./TradingChart";
import MarketCollectorPanel from "./MarketCollectorPanel";
import "./tv.css";

export interface CandlestickData {
  time: UTCTimestamp;
  open: number;
  high: number;
  low: number;
  close: number;
}

type Timeframe = {
  label: string;
  value: number;
  tfParam: string;
  sourceTfParam: string;
};

export type ChartSource = "live" | "local";

const TIMEFRAMES = [
  { label: "1m", value: 60, tfParam: "M1", sourceTfParam: "M1" },
  { label: "5m", value: 300, tfParam: "M5", sourceTfParam: "M5" },
  { label: "15m", value: 900, tfParam: "M15", sourceTfParam: "M15" },
  { label: "30m", value: 1800, tfParam: "M30", sourceTfParam: "M30" },
  { label: "1h", value: 3600, tfParam: "H1", sourceTfParam: "H1" },
  { label: "4h", value: 14400, tfParam: "H4", sourceTfParam: "H4" },
  { label: "1d", value: 86400, tfParam: "D1", sourceTfParam: "D1" },
] as const satisfies Timeframe[];

const AVAILABLE_ASSETS = [
  { symbol: "GBPUSD", label: "GBP / USD", category: "Forex", exchange: "ICE" },
  { symbol: "EURUSD", label: "EUR / USD", category: "Forex", exchange: "ICE" },
  {
    symbol: "BTCUSD",
    label: "BTC / USD",
    category: "Crypto",
    exchange: "COINBASE",
  },
] as const;

const HISTORY_COUNT = 250;

function toUtcTimestamp(seconds: number): UTCTimestamp {
  return seconds as UTCTimestamp;
}

function interpolatePrice(
  open: number,
  close: number,
  progress: number,
): number {
  return open + (close - open) * progress;
}

function normalizeHistory(data: unknown): CandlestickData[] {
  if (!Array.isArray(data)) return [];

  return data.flatMap((candle) => {
    if (!candle || typeof candle !== "object") return [];

    const item = candle as Partial<CandlestickData>;
    const time = typeof item.time === "number" ? item.time : Number(item.time);
    const open = Number(item.open);
    const high = Number(item.high);
    const low = Number(item.low);
    const close = Number(item.close);
    const values = [time, open, high, low, close];

    if (values.some((value) => !Number.isFinite(value))) return [];

    return [
      {
        time: toUtcTimestamp(time),
        open,
        high: Math.max(high, open, close),
        low: Math.min(low, open, close),
        close,
      },
    ];
  });
}

function expandM1Bars(
  history: CandlestickData[],
  timeframeSeconds: 5 | 15,
): CandlestickData[] {
  const subBarsPerMinute = 60 / timeframeSeconds;
  const highIndex = Math.floor(subBarsPerMinute / 2);
  const lowIndex = Math.min(subBarsPerMinute - 1, highIndex + 1);

  return history.flatMap((bar) => {
    const minuteStart = Math.floor(Number(bar.time) / 60) * 60;
    const candles: CandlestickData[] = [];

    for (let index = 0; index < subBarsPerMinute; index += 1) {
      const startProgress = index / subBarsPerMinute;
      const endProgress = (index + 1) / subBarsPerMinute;
      const open = interpolatePrice(bar.open, bar.close, startProgress);
      const close = interpolatePrice(bar.open, bar.close, endProgress);
      const high =
        index === highIndex
          ? Math.max(bar.high, open, close)
          : Math.max(open, close);
      const low =
        index === lowIndex
          ? Math.min(bar.low, open, close)
          : Math.min(open, close);

      candles.push({
        time: toUtcTimestamp(minuteStart + index * timeframeSeconds),
        open,
        high,
        low,
        close,
      });
    }

    return candles;
  });
}

function isSubMinuteTimeframe(timeframe: Timeframe): boolean {
  return timeframe.value < 60;
}

function formatBrokerTime(brokerTime: string | undefined): string {
  const timestamp = Number(brokerTime);
  if (!Number.isFinite(timestamp)) return "";

  return new Date(timestamp * 1000).toLocaleTimeString("en-GB", {
    hour12: false,
  });
}

export default function TradingViewTerminal() {
  const [selectedAsset, setSelectedAsset] = useState<
    (typeof AVAILABLE_ASSETS)[number]
  >(AVAILABLE_ASSETS[0]);
  const [timeframe, setTimeframe] = useState<Timeframe>(TIMEFRAMES[6]);
  const [source, setSource] = useState<ChartSource>("live");
  const [collectorOpen, setCollectorOpen] = useState(false);
  const [history, setHistory] = useState<CandlestickData[]>([]);

  const lastProcessedTimeRef = useRef<number | null>(null);

  const historyQuery = api.trading.getHistory.useQuery(
    {
      symbol: selectedAsset?.symbol,
      timeframe: timeframe?.tfParam,
      count: HISTORY_COUNT,
    },
    { refetchOnWindowFocus: false, enabled: source === "live" },
  );

  const storedHistoryQuery = api.trading.getStoredHistory.useQuery(
    {
      symbol: selectedAsset?.symbol,
      timeframe: timeframe?.tfParam,
      count: HISTORY_COUNT,
    },
    { refetchOnWindowFocus: false, enabled: source === "local" },
  );

  const liveTickQuery = api.trading.getPrice.useQuery(
    { symbol: selectedAsset?.symbol },
    {
      refetchInterval: 1000,
      enabled: source === "live" && !historyQuery.isFetching,
    },
  );

  const [astroMoment, setAstroMoment] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setAstroMoment(new Date()), 300_000);
    return () => window.clearInterval(timer);
  }, []);

  const astroChartQuery = api.mundane.calculateChart.useQuery(
    {
      dateTime: astroMoment,
      latitude: 51.5,
      longitude: -0.12,
      timezone: "UTC",
    },
    { refetchOnWindowFocus: false },
  );

  const assetAstroQuery = api.trading.getAssetAstroState.useQuery(
    { symbol: selectedAsset?.symbol },
    { refetchInterval: 300000, enabled: !!selectedAsset?.symbol },
  );

  const activeHistoryData =
    source === "live" ? historyQuery.data?.data : storedHistoryQuery.data?.data;

  useEffect(() => {
    if (activeHistoryData === undefined) {
      if (source === "local" && storedHistoryQuery.isSuccess) setHistory([]);
      return;
    }

    const rawHistory = normalizeHistory(activeHistoryData);
    const nextHistory = isSubMinuteTimeframe(timeframe)
      ? expandM1Bars(rawHistory, timeframe.value as 5 | 15)
      : rawHistory;

    setHistory(nextHistory);
    lastProcessedTimeRef.current = null;
  }, [
    activeHistoryData,
    source,
    storedHistoryQuery.isSuccess,
    selectedAsset?.symbol,
    timeframe.tfParam,
    timeframe.value,
  ]);

  useEffect(() => {
    if (source !== "live") return;

    const liveData = liveTickQuery.data?.data;
    const currentPrice =
      typeof liveData?.bid === "number" ? liveData.bid : liveData?.ask;

    if (currentPrice === undefined || !Number.isFinite(currentPrice)) return;

    const tickTimeRaw = liveData?.brokerTime
      ? Number(liveData.brokerTime) * 1000
      : Date.now();
    const tickTimeMs = Number.isFinite(tickTimeRaw) ? tickTimeRaw : Date.now();

    if (lastProcessedTimeRef.current === tickTimeMs) return;
    lastProcessedTimeRef.current = tickTimeMs;

    const tickTimeSeconds = Math.floor(tickTimeMs / 1000);
    const candleTime = (Math.floor(tickTimeSeconds / timeframe.value) *
      timeframe.value) as UTCTimestamp;

    setHistory((prevHistory) => {
      if (prevHistory.length === 0) return prevHistory;

      const updatedHistory = [...prevHistory];
      const lastCandle = updatedHistory[updatedHistory.length - 1];

      if (lastCandle.time === candleTime) {
        updatedHistory[updatedHistory.length - 1] = {
          ...lastCandle,
          high: Math.max(lastCandle.high, currentPrice),
          low: Math.min(lastCandle.low, currentPrice),
          close: currentPrice,
        };

        return updatedHistory;
      }

      if (candleTime > lastCandle.time) {
        updatedHistory.push({
          time: candleTime,
          open: currentPrice,
          high: currentPrice,
          low: currentPrice,
          close: currentPrice,
        });
      }

      return updatedHistory;
    });
  }, [liveTickQuery.data, timeframe.value]);

  const latestCandle = history[history.length - 1];
  const livePrice =
    source === "live"
      ? typeof liveTickQuery.data?.data?.bid === "number"
        ? liveTickQuery.data.data.bid
        : liveTickQuery.data?.data?.ask
      : undefined;
  const displayedPrice = livePrice ?? latestCandle?.close;
  const brokerTime =
    source === "live"
      ? formatBrokerTime(liveTickQuery.data?.data?.brokerTime)
      : "";
  const chartStatus =
    source === "local"
      ? storedHistoryQuery.isFetching
        ? "SYNC"
        : storedHistoryQuery.isError
          ? "ERR"
          : history.length > 0
            ? "DB"
            : "EMPTY"
      : historyQuery.isFetching
        ? "SYNC"
        : liveTickQuery.isError
          ? "ERR"
          : liveTickQuery.isLoading
            ? "WAIT"
            : "LIVE";
  const chartLoading =
    source === "live" ? historyQuery.isFetching : storedHistoryQuery.isFetching;

  return (
    <div className="tv-terminal relative h-[calc(100vh-140px)] w-full">
      <TradingChart
        history={history}
        symbol={selectedAsset.symbol}
        timeframe={timeframe.tfParam}
        astroChart={astroChartQuery.data ?? null}
        assetAstroState={assetAstroQuery.data?.data ?? null}
        onTimeframeChange={(tf) => {
          const nextTf = TIMEFRAMES.find((t) => t.tfParam === tf);
          if (nextTf) setTimeframe(nextTf);
        }}
        price={displayedPrice}
        status={chartStatus}
        brokerTime={brokerTime}
        assets={AVAILABLE_ASSETS}
        timeframes={TIMEFRAMES}
        source={source}
        onSourceChange={setSource}
        onOpenCollector={() => setCollectorOpen(true)}
        onSymbolChange={(symbol) => {
          const nextAsset = AVAILABLE_ASSETS.find(
            (asset) => asset.symbol === symbol,
          );
          if (nextAsset) setSelectedAsset(nextAsset);
        }}
        loading={chartLoading}
      />

      {collectorOpen && (
        <div className="absolute inset-0 z-[150] flex items-center justify-center bg-black/70 p-4">
          <MarketCollectorPanel onClose={() => setCollectorOpen(false)} />
        </div>
      )}
    </div>
  );
}
