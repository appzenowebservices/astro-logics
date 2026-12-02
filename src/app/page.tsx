"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import Navbar from "./components/Navbar";
import HeroCosmicScene from "./components/landing/scene/HeroCosmicScene";
import PrashanPanel from "./components/landing/PrashanPanel";
import { deriveSceneSignal } from "./components/landing/prashanSignal";
import { useScrollPhase } from "./components/landing/useScrollPhase";
import LandingSoundtrack from "./components/landing/LandingSoundtrack";
import { computeAspects } from "./components/landing/scene/data/aspects";
import { api } from "~/trpc/react";

const UJJAIN = {
  latitude: 23.1765,
  longitude: 75.7885,
  label: "Ujjain · fallback",
};

function offsetTimezone() {
  const minutes = -new Date().getTimezoneOffset();
  const sign = minutes >= 0 ? "+" : "-";
  const abs = Math.abs(minutes);
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(
    abs % 60,
  ).padStart(2, "0")}`;
}

/**
 * Landing shell.
 *
 * Guests get a Prashan cast: the current moment at their current location,
 * computed by the public engine and enriched by the operator layer (vectors,
 * symbolic + narrative states). Nothing is persisted.
 */
export default function HomePage() {
  const phase = useScrollPhase();
  const { status } = useSession();
  const isGuest = status === "unauthenticated";

  const [moment, setMoment] = useState(() => new Date());
  const [coords, setCoords] = useState({
    latitude: UJJAIN.latitude,
    longitude: UJJAIN.longitude,
    label: UJJAIN.label,
  });

  useEffect(() => {
    if (!isGuest || !navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          label: "Current location",
        });
      },
      () => {
        setCoords({
          latitude: UJJAIN.latitude,
          longitude: UJJAIN.longitude,
          label: UJJAIN.label,
        });
      },
      { timeout: 8000, maximumAge: 300_000 },
    );
  }, [isGuest]);

  useEffect(() => {
    const timer = window.setInterval(() => setMoment(new Date()), 10 * 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const chart = api.mundane.calculateChart.useQuery(
    {
      dateTime: moment,
      latitude: coords.latitude,
      longitude: coords.longitude,
      timezone: offsetTimezone(),
    },
    {
      enabled: isGuest,
      staleTime: 5 * 60_000,
      refetchOnWindowFocus: false,
    },
  );

  const prashanAspects = useMemo(() => {
    if (!chart.data) return [];

    return computeAspects(
      chart.data.planets.map((planet) => ({
        name: planet.planet,
        longitude: planet.longitude,
        color: "#efe6d2",
        strength: 0.5,
      })),
    ).map((aspect) => ({
      planet1: aspect.from,
      planet2: aspect.to,
      aspectType: aspect.type,
    }));
  }, [chart.data]);

  const states = api.mundane.derivePlanetaryStates.useQuery(
    {
      planets:
        chart.data?.planets.map((planet) => ({
          planet: planet.planet,
          sign: planet.sign,
          house: planet.house,
          longitude: planet.longitude,
          speed: planet.speed,
        })) ?? [],
      aspects: prashanAspects,
    },
    {
      enabled: Boolean(chart.data),
      staleTime: 5 * 60_000,
      refetchOnWindowFocus: false,
    },
  );

  const sceneSignal = useMemo(
    () => deriveSceneSignal(states.data),
    [states.data],
  );

  return (
    <div className="relative isolate min-h-screen overflow-x-clip bg-[var(--color-primary-light)] text-[var(--color-primary-dark)] antialiased">
      <HeroCosmicScene signal={sceneSignal} />
      <LandingSoundtrack phase={phase} />
      <Navbar />

      {isGuest && (
        <PrashanPanel
          chart={chart.data}
          states={states.data}
          place={coords.label}
          isLoading={chart.isLoading || states.isLoading}
          onRecast={() => setMoment(new Date())}
        />
      )}

      <main className="pointer-events-none relative z-10">
        <section
          aria-label="Kaalvanta experience stage"
          data-scene="home"
          className="pointer-events-none relative h-[360vh] min-h-[1900px]"
        >
          {/* 3D / 2.5D scene mounts here. */}
        </section>
      </main>

      <footer className="relative z-10 border-t border-[var(--color-primary-light)]/10 bg-[var(--color-primary-dark)]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <p className="max-w-xs text-sm leading-relaxed font-medium text-[var(--color-primary-light)]/60">
                A collective state engine for astrology — one resolved signal,
                read six ways.
              </p>
            </div>

            {[
              {
                title: "Engine",
                links: [
                  { label: "Cosmic Climate", href: "/climate" },
                  { label: "Parliament", href: "/parliament" },
                  { label: "State Evolution", href: "/dashboard" },
                ],
              },
              {
                title: "Workspace",
                links: [
                  { label: "Dashboard", href: "/dashboard" },
                  { label: "Market Overlay", href: "/market" },
                  { label: "Narrative", href: "/terminal/narrative" },
                ],
              },
              {
                title: "Account",
                links: [
                  { label: "Sign in", href: "/login" },
                  { label: "Register", href: "/register" },
                  { label: "Choose profile", href: "/profile-selection" },
                ],
              },
            ].map((column) => (
              <div key={column.title}>
                <h3 className="font-mono text-[12px] font-black tracking-[0.28em] text-[var(--color-ring-bronze)] uppercase">
                  {column.title}
                </h3>
                <ul className="mt-5 space-y-3">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="text-sm font-medium text-[var(--color-primary-light)]/55 transition-colors hover:text-[var(--color-accent-orange)]"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-[var(--color-primary-light)]/10 pt-7 sm:flex-row">
            <p className="font-mono text-[12px] font-bold tracking-[0.18em] text-[var(--color-primary-light)]/35 uppercase">
              © 2026 Kaalvanta · Collective State Engine
            </p>
            <p className="font-mono text-[12px] font-bold tracking-[0.18em] text-[var(--color-primary-light)]/25 uppercase">
              Sidereal · v1.1.1
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
