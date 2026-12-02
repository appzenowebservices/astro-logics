"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Database, Loader2, Play, RefreshCw, X } from "lucide-react";
import { api, type RouterOutputs } from "~/trpc/react";

export const COLLECT_SYMBOLS = ["GBPUSD", "EURUSD", "BTCUSD"] as const;

const TIMEFRAMES = ["M1", "M5", "M15", "M30", "H1", "H4", "D1"] as const;

const INTERVALS = [
  { value: 60, label: "1 minute" },
  { value: 300, label: "5 minutes" },
  { value: 900, label: "15 minutes" },
  { value: 1800, label: "30 minutes" },
  { value: 3600, label: "1 hour" },
  { value: 14400, label: "4 hours" },
  { value: 86400, label: "1 day" },
] as const;

type CollectorData = RouterOutputs["trading"]["getMarketCollector"];

function formatBarTime(value: number | null) {
  if (!value) return "—";
  return new Date(value * 1000).toLocaleString("en-GB", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export default function MarketCollectorPanel({
  onClose,
}: {
  onClose: () => void;
}) {
  const utils = api.useUtils();
  const query = api.trading.getMarketCollector.useQuery(undefined, {
    refetchInterval: 15_000,
  });

  const [symbols, setSymbols] = useState<string[]>([]);
  const [timeframes, setTimeframes] = useState<string[]>([]);
  const [intervalSeconds, setIntervalSeconds] = useState(300);
  const [enabled, setEnabled] = useState(false);
  const [customSymbol, setCustomSymbol] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [notice, setNotice] = useState("");

  const config = query.data?.config;

  useEffect(() => {
    if (!config || initialized) return;
    setSymbols(config.symbols);
    setTimeframes(config.timeframes);
    setIntervalSeconds(config.intervalSeconds);
    setEnabled(config.enabled);
    setInitialized(true);
  }, [config, initialized]);

  const saveMutation = api.trading.updateMarketCollector.useMutation({
    onSuccess: async () => {
      setNotice("Collector saved.");
      await utils.trading.getMarketCollector.invalidate();
    },
    onError: (error) => setNotice(error.message),
  });

  const runMutation = api.trading.runMarketCollectorNow.useMutation({
    onSuccess: async (result) => {
      setNotice(
        `Run complete · ${result.stored} new · ${result.updated} updated${
          result.errors.length ? ` · ${result.errors.length} error(s)` : ""
        }`,
      );
      await utils.trading.getMarketCollector.invalidate();
    },
    onError: (error) => setNotice(error.message),
  });

  const coverage = useMemo<CollectorData["coverage"]>(
    () => query.data?.coverage ?? [],
    [query.data?.coverage],
  );
  const totalStored = coverage.reduce((sum, row) => sum + row.count, 0);

  const toggle = (
    value: string,
    list: string[],
    setList: (next: string[]) => void,
  ) => {
    setList(
      list.includes(value)
        ? list.filter((item) => item !== value)
        : [...list, value],
    );
  };

  const addCustomSymbol = () => {
    const symbol = customSymbol.trim().toUpperCase();
    if (!/^[A-Z0-9._#-]{2,20}$/.test(symbol)) {
      setNotice("Symbol must be 2–20 characters (A–Z, 0–9, . _ # -).");
      return;
    }
    if (!symbols.includes(symbol)) setSymbols([...symbols, symbol]);
    setCustomSymbol("");
  };

  const save = () =>
    saveMutation.mutate({ symbols, timeframes, intervalSeconds, enabled });

  const statusTone =
    config?.lastStatus === "OK"
      ? "text-emerald-300"
      : config?.lastStatus === "PARTIAL"
        ? "text-amber-300"
        : config?.lastStatus === "ERROR"
          ? "text-red-300"
          : "text-white/40";

  return (
    <div className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0b0c0f] text-white shadow-2xl">
      <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <Database size={15} className="text-[var(--color-accent-orange)]" />
          <div>
            <p className="font-mono text-[11px] font-black tracking-[0.24em] uppercase">
              Data collector
            </p>
            <p className="font-mono text-[10px] text-white/40">
              {totalStored.toLocaleString()} stored bars ·{" "}
              {query.data?.loopRunning ? "scheduler active" : "scheduler idle"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close collector"
          className="grid h-8 w-8 place-items-center rounded-full border border-white/15 text-white/60 transition-colors hover:border-white/40 hover:text-white"
        >
          <X size={14} />
        </button>
      </header>

      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-4">
        <div className="grid gap-4 md:grid-cols-2">
          <section>
            <p className="mb-2 font-mono text-[10px] font-black tracking-[0.16em] text-white/40 uppercase">
              Symbols
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[...new Set([...COLLECT_SYMBOLS, ...symbols])].map((symbol) => (
                <button
                  key={symbol}
                  type="button"
                  onClick={() => toggle(symbol, symbols, setSymbols)}
                  aria-pressed={symbols.includes(symbol)}
                  className={`rounded border px-2 py-1 font-mono text-[10px] font-black tracking-[0.08em] uppercase transition-colors ${
                    symbols.includes(symbol)
                      ? "border-[var(--color-accent-orange)] bg-[var(--color-accent-orange)]/15 text-[var(--color-accent-orange)]"
                      : "border-white/15 text-white/50 hover:text-white"
                  }`}
                >
                  {symbol}
                </button>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                value={customSymbol}
                onChange={(event) => setCustomSymbol(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") addCustomSymbol();
                }}
                placeholder="Add symbol…"
                className="min-w-0 flex-1 rounded border border-white/15 bg-black/40 px-2 py-1.5 font-mono text-[11px] uppercase outline-none focus:border-[var(--color-accent-orange)]"
              />
              <button
                type="button"
                onClick={addCustomSymbol}
                className="rounded border border-white/15 px-3 py-1.5 font-mono text-[10px] font-black uppercase transition-colors hover:border-white/40"
              >
                Add
              </button>
            </div>
          </section>

          <section>
            <p className="mb-2 font-mono text-[10px] font-black tracking-[0.16em] text-white/40 uppercase">
              Timeframes
            </p>
            <div className="flex flex-wrap gap-1.5">
              {TIMEFRAMES.map((timeframe) => (
                <button
                  key={timeframe}
                  type="button"
                  onClick={() => toggle(timeframe, timeframes, setTimeframes)}
                  aria-pressed={timeframes.includes(timeframe)}
                  className={`rounded border px-2 py-1 font-mono text-[10px] font-black tracking-[0.08em] uppercase transition-colors ${
                    timeframes.includes(timeframe)
                      ? "border-[var(--color-accent-orange)] bg-[var(--color-accent-orange)]/15 text-[var(--color-accent-orange)]"
                      : "border-white/15 text-white/50 hover:text-white"
                  }`}
                >
                  {timeframe}
                </button>
              ))}
            </div>

            <p className="mt-3 mb-2 font-mono text-[10px] font-black tracking-[0.16em] text-white/40 uppercase">
              Collect every
            </p>
            <select
              value={intervalSeconds}
              onChange={(event) =>
                setIntervalSeconds(Number(event.target.value))
              }
              className="w-full rounded border border-white/15 bg-black/40 px-2 py-1.5 font-mono text-[11px] uppercase outline-none focus:border-[var(--color-accent-orange)]"
            >
              {INTERVALS.map((interval) => (
                <option key={interval.value} value={interval.value}>
                  {interval.label}
                </option>
              ))}
            </select>
          </section>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5">
          <button
            type="button"
            onClick={() => setEnabled((value) => !value)}
            aria-pressed={enabled}
            className={`relative h-6 w-11 rounded-full transition-colors ${
              enabled ? "bg-emerald-500" : "bg-white/15"
            }`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
                enabled ? "left-[22px]" : "left-0.5"
              }`}
            />
          </button>
          <span className="font-mono text-[10px] font-black tracking-[0.12em] uppercase">
            {enabled ? "Collector enabled" : "Collector paused"}
          </span>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={save}
              disabled={
                saveMutation.isPending ||
                symbols.length === 0 ||
                timeframes.length === 0
              }
              className="inline-flex items-center gap-1.5 rounded bg-[var(--color-primary-light)] px-3 py-1.5 font-mono text-[10px] font-black tracking-[0.1em] text-[var(--color-primary-dark)] uppercase transition-colors hover:bg-white disabled:opacity-40"
            >
              {saveMutation.isPending ? (
                <Loader2 size={11} className="animate-spin" />
              ) : (
                <RefreshCw size={11} />
              )}
              Save
            </button>
            <button
              type="button"
              onClick={() => runMutation.mutate()}
              disabled={runMutation.isPending || saveMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded border border-white/20 px-3 py-1.5 font-mono text-[10px] font-black tracking-[0.1em] uppercase transition-colors hover:border-[var(--color-accent-orange)] hover:text-[var(--color-accent-orange)] disabled:opacity-40"
            >
              {runMutation.isPending ? (
                <Loader2 size={11} className="animate-spin" />
              ) : (
                <Play size={11} />
              )}
              Run now
            </button>
          </div>
        </div>

        {notice && (
          <p className="mt-2 font-mono text-[10px] text-[var(--color-accent-orange)]">
            {notice}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase">
          <span className="text-white/35">
            Last run:{" "}
            <b className={statusTone}>
              {config?.lastRunAt
                ? new Date(config.lastRunAt).toLocaleString("en-GB", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })
                : "never"}
            </b>
            {config?.lastStatus ? ` · ${config.lastStatus}` : ""}
          </span>
          <span className="text-white/35">
            +{config?.lastStored ?? 0} bars last run
          </span>
        </div>

        {config?.lastError && (
          <p className="mt-1 line-clamp-2 font-mono text-[10px] text-red-300/80">
            {config.lastError}
          </p>
        )}

        <div className="mt-3 overflow-hidden rounded-xl border border-white/10">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.03] font-mono text-[9px] tracking-[0.12em] text-white/40 uppercase">
                <th className="px-3 py-2">Pair</th>
                <th className="px-3 py-2">TF</th>
                <th className="px-3 py-2 text-right">Bars</th>
                <th className="px-3 py-2">First</th>
                <th className="px-3 py-2">Last</th>
              </tr>
            </thead>
            <tbody>
              {coverage.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-3 py-4 text-center font-mono text-[10px] text-white/35"
                  >
                    No configuration yet.
                  </td>
                </tr>
              ) : (
                coverage.map((row) => (
                  <tr
                    key={`${row.symbol}-${row.timeframe}`}
                    className="border-b border-white/5 font-mono text-[10px] text-white/70 last:border-0"
                  >
                    <td className="px-3 py-1.5 font-black">{row.symbol}</td>
                    <td className="px-3 py-1.5">{row.timeframe}</td>
                    <td className="px-3 py-1.5 text-right">
                      {row.count.toLocaleString()}
                    </td>
                    <td className="px-3 py-1.5 text-white/40">
                      {formatBarTime(row.firstTime)}
                    </td>
                    <td className="px-3 py-1.5 text-white/40">
                      {formatBarTime(row.lastTime)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <p className="mt-3 font-mono text-[9px] leading-relaxed text-white/25 uppercase">
          Bars are fetched from the MT5 bridge and upserted by symbol, timeframe
          and bar time. The scheduler reads this configuration every 15 seconds;
          it only collects while this Next.js process is running.
        </p>
      </div>
    </div>
  );
}
