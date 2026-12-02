"use client";

import React, { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Loader2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { api } from "~/trpc/react";

const relative = (value: string | Date) => {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
};

export default function NotificationBell() {
  const { status } = useSession();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const query = api.notification.list.useQuery(
    { limit: 20 },
    {
      enabled: status === "authenticated",
      refetchInterval: 60_000,
      refetchOnWindowFocus: false,
    },
  );

  const markRead = api.notification.markRead.useMutation({
    onSuccess: () => query.refetch(),
  });

  useEffect(() => {
    const handle = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  if (status !== "authenticated") return null;

  const notifications = query.data?.notifications ?? [];
  const unread = query.data?.unreadCount ?? 0;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative grid h-9 w-9 place-items-center rounded-full border border-[var(--color-ring-bronze)]/50 text-[var(--color-primary-light)]/70 transition-colors hover:border-[var(--color-accent-orange)] hover:text-[var(--color-accent-orange)]"
      >
        <Bell size={15} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-[var(--color-accent-orange)] px-1 font-mono text-[9px] font-black text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute top-full right-0 z-[180] mt-2 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-[var(--color-ring-bronze)]/40 bg-[var(--color-primary-dark)] text-[var(--color-primary-light)] shadow-2xl">
          <header className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
            <div>
              <p className="font-mono text-[10px] font-black tracking-[0.2em] text-[var(--color-ring-bronze)] uppercase">
                Notifications
              </p>
              <p className="font-mono text-[10px] text-white/40">
                {unread} unread · daily capture
              </p>
            </div>
            <button
              type="button"
              onClick={() => markRead.mutate({ all: true })}
              disabled={markRead.isPending || unread === 0}
              className="inline-flex items-center gap-1 rounded-full border border-white/15 px-2.5 py-1 font-mono text-[9px] font-black tracking-[0.08em] uppercase transition-colors hover:border-[var(--color-accent-orange)] hover:text-[var(--color-accent-orange)] disabled:opacity-30"
            >
              <CheckCheck size={11} /> Read all
            </button>
          </header>

          <div className="custom-scrollbar max-h-[360px] overflow-y-auto">
            {query.isLoading ? (
              <div className="flex items-center justify-center gap-2 p-6">
                <Loader2
                  size={16}
                  className="animate-spin text-[var(--color-accent-orange)]"
                />
                <span className="font-mono text-[10px] uppercase opacity-50">
                  Loading
                </span>
              </div>
            ) : notifications.length === 0 ? (
              <p className="p-6 text-center font-mono text-[11px] leading-relaxed uppercase opacity-40">
                No notifications yet.
                <br />
                Daily capture must be enabled by the administrator.
              </p>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => markRead.mutate({ id: item.id })}
                  className={`flex w-full items-start gap-3 border-b border-white/5 px-4 py-3 text-left transition-colors last:border-0 hover:bg-white/5 ${
                    item.read ? "opacity-50" : ""
                  }`}
                >
                  <span
                    className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                      item.read
                        ? "bg-white/20"
                        : "bg-[var(--color-accent-orange)]"
                    }`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-mono text-[11px] font-black tracking-[0.04em] uppercase">
                        {item.title}
                      </span>
                      <span className="shrink-0 font-mono text-[9px] opacity-40">
                        {relative(item.createdAt)}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug font-medium text-white/55">
                      {item.body}
                    </span>
                    <span className="mt-1 block font-mono text-[8px] font-bold tracking-[0.14em] text-[var(--color-ring-bronze)]/60 uppercase">
                      {item.kind}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
