"use client";

import {
  Activity,
  CheckCircle2,
  Loader2,
  Power,
  RefreshCw,
  Server,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";
import { api } from "~/trpc/react";

const PANEL =
  "rounded-2xl border border-[var(--color-ring-bronze)]/40 bg-white shadow-sm";

function Dot({ tone }: { tone: "on" | "off" | "warn" }) {
  const color =
    tone === "on"
      ? "bg-emerald-500"
      : tone === "warn"
        ? "bg-amber-500"
        : "bg-red-500";
  return (
    <span className={`inline-block h-1.5 w-1.5 rounded-full ${color}`} />
  );
}

function Meta({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "on" | "off" | "warn";
}) {
  const text =
    tone === "on"
      ? "text-emerald-700"
      : tone === "warn"
        ? "text-amber-700"
        : "text-red-700";
  return (
    <div className="rounded-xl border border-[var(--color-ring-bronze)]/20 px-3 py-2">
      <p className="font-sans text-[9px] font-black tracking-[0.16em] uppercase opacity-45">
        {label}
      </p>
      <p
        className={`mt-1 inline-flex items-center gap-1.5 font-sans text-[10px] font-black tracking-[0.06em] uppercase ${text}`}
      >
        <Dot tone={tone} /> {value}
      </p>
    </div>
  );
}

function fmtWhen(value?: Date | string | null) {
  if (!value) return "never";
  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Super-admin power switch for the Windows MT5 bridge. The switch is the
 * desired state in Mongo; the host supervisor polls and obeys it.
 */
export default function MarketBridgePanel() {
  const utils = api.useUtils();
  const status = api.admin.getMarketBridgeStatus.useQuery(undefined, {
    refetchInterval: 15_000,
  });
  const setEnabled = api.admin.setMarketBridgeEnabled.useMutation({
    onSuccess: () => {
      void utils.admin.getMarketBridgeStatus.invalidate();
      void utils.admin.platformOverview.invalidate();
    },
  });

  const data = status.data;
  const desired = data?.enabled ?? false;
  const health = data?.health;
  const collector = data?.collector;

  const bridgeTone = health?.reachable
    ? health.connected
      ? "on"
      : "warn"
    : "off";
  const bridgeLabel = health?.reachable
    ? health.connected
      ? "Bridge online"
      : "Bridge up · no MT5 session"
    : "Bridge unreachable";

  return (
    <section className={PANEL}>
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-ring-bronze)]/25 px-4 py-3">
        <h2 className="font-poster text-lg uppercase">Market bridge</h2>
        <span className="rounded-full bg-[var(--color-primary-light)] px-2 py-0.5 font-sans text-[10px] font-black">
          Windows MT5 host
        </span>
        <div className="ml-auto flex items-center gap-2">
          {status.isFetching && (
            <Loader2 className="h-3.5 w-3.5 animate-spin opacity-40" />
          )}
          <button
            type="button"
            onClick={() => void status.refetch()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-ring-bronze)]/50 bg-white px-3 py-1.5 font-sans text-[9px] font-black tracking-[0.14em] uppercase transition hover:border-[var(--color-accent-orange)]"
          >
            <RefreshCw size={11} /> Refresh
          </button>
        </div>
      </div>

      <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={desired}
              aria-label="Run MT5 bridge"
              disabled={setEnabled.isPending || status.isLoading}
              onClick={() => setEnabled.mutate({ enabled: !desired })}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 font-sans text-[10px] font-black tracking-[0.16em] uppercase transition disabled:opacity-50 ${
                desired
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : "bg-[var(--color-primary-dark)] text-white hover:bg-[var(--color-accent-orange)]"
              }`}
            >
              {setEnabled.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Power className="h-3.5 w-3.5" />
              )}
              {desired ? "Bridge switch is ON" : "Bridge switch is OFF"}
            </button>

            <span className="inline-flex items-center gap-1.5 font-sans text-[10px] font-black tracking-[0.1em] uppercase opacity-55">
              <Dot tone={desired ? "on" : "off"} />
              {desired ? "supervisor should be running" : "supervisor idle"}
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <Meta
              label="Tunnel / health"
              value={
                health?.reachable
                  ? "reachable"
                  : desired
                    ? "connecting…"
                    : "offline"
              }
              tone={
                health?.reachable ? "on" : desired ? "warn" : "off"
              }
            />
            <Meta
              label="MT5 session"
              value={
                health?.connected
                  ? health.server || "connected"
                  : health?.reachable
                    ? "not logged in"
                    : "—"
              }
              tone={bridgeTone}
            />
            <Meta
              label="Collector"
              value={
                collector
                  ? collector.enabled
                    ? `on · ${collector.lastStatus ?? "waiting"}`
                    : "off"
                  : "not configured"
              }
              tone={
                collector?.enabled
                  ? collector.lastStatus === "ERROR"
                    ? "off"
                    : "on"
                  : "off"
              }
            />
          </div>

          <p className="font-sans text-[10px] leading-relaxed font-semibold tracking-[0.03em] opacity-55">
            Turning this off stops the bridge and its SSH tunnel on the Windows
            host within ~20 seconds and pauses candle collection. Stored candles
            stay available, so the terminal keeps working from the local store.
            The host supervisor itself keeps running so this switch can turn the
            bridge back on.
          </p>
        </div>

        <div className="space-y-2 rounded-xl border border-[var(--color-ring-bronze)]/25 bg-[var(--color-primary-light)]/40 p-3">
          <p className="font-sans text-[9px] font-black tracking-[0.18em] uppercase opacity-45">
            Live feed
          </p>
          <p className="inline-flex items-center gap-1.5 font-sans text-[11px] font-black uppercase">
            {health?.reachable ? (
              <Wifi size={13} className="text-emerald-700" />
            ) : (
              <WifiOff size={13} className="text-red-600" />
            )}
            {bridgeLabel}
          </p>
          <div className="space-y-1.5 border-t border-[var(--color-ring-bronze)]/20 pt-2 font-sans text-[10px] font-semibold opacity-60">
            <p className="flex items-center gap-1.5">
              <Server size={11} /> {health?.server || "no server reported"}
            </p>
            <p className="flex items-center gap-1.5">
              <Activity size={11} /> last candle sync{" "}
              {fmtWhen(collector?.lastRunAt)}
            </p>
            <p className="flex items-center gap-1.5">
              {collector?.lastStored ? (
                <CheckCircle2 size={11} className="text-emerald-700" />
              ) : (
                <XCircle size={11} className="opacity-40" />
              )}
              {collector?.lastStored ?? 0} bars stored last run
            </p>
            {collector?.lastError && (
              <p className="max-h-16 overflow-y-auto break-words text-red-700/80">
                {collector.lastError}
              </p>
            )}
            <p className="pt-1 text-[9px] tracking-[0.08em] uppercase opacity-45">
              desired by {data?.updatedBy ?? "—"} · {fmtWhen(data?.updatedAt)}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
