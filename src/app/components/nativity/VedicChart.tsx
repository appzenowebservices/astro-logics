"use client";

import React from "react";
import { PLANET_GLYPHS, wholeSignHouses, type ChartPlanetLike } from "./vedic";

export type ChartStyle = "north" | "south";

const SHORT_SIGN: Record<string, string> = {
  ARIES: "Ar",
  TAURUS: "Ta",
  GEMINI: "Ge",
  CANCER: "Cn",
  LEO: "Le",
  VIRGO: "Vi",
  LIBRA: "Li",
  SCORPIO: "Sc",
  SAGITTARIUS: "Sg",
  CAPRICORN: "Cp",
  AQUARIUS: "Aq",
  PISCES: "Pi",
};

const NORTH_POSITIONS: Array<{ x: number; y: number }> = [
  { x: 200, y: 82 }, // 1
  { x: 102, y: 44 }, // 2
  { x: 48, y: 116 }, // 3
  { x: 98, y: 200 }, // 4
  { x: 48, y: 288 }, // 5
  { x: 102, y: 356 }, // 6
  { x: 200, y: 318 }, // 7
  { x: 298, y: 356 }, // 8
  { x: 352, y: 288 }, // 9
  { x: 302, y: 200 }, // 10
  { x: 352, y: 116 }, // 11
  { x: 298, y: 44 }, // 12
];

const SOUTH_GRID: Array<{ sign: string; col: number; row: number }> = [
  { sign: "PISCES", col: 0, row: 0 },
  { sign: "ARIES", col: 1, row: 0 },
  { sign: "TAURUS", col: 2, row: 0 },
  { sign: "GEMINI", col: 3, row: 0 },
  { sign: "AQUARIUS", col: 0, row: 1 },
  { sign: "CANCER", col: 3, row: 1 },
  { sign: "CAPRICORN", col: 0, row: 2 },
  { sign: "LEO", col: 3, row: 2 },
  { sign: "SAGITTARIUS", col: 0, row: 3 },
  { sign: "SCORPIO", col: 1, row: 3 },
  { sign: "LIBRA", col: 2, row: 3 },
  { sign: "VIRGO", col: 3, row: 3 },
];

function planetTokens(planet: ChartPlanetLike) {
  const glyph = PLANET_GLYPHS[planet.planet] ?? planet.planet.slice(0, 2);
  const retro = planet.direction === "RETROGRADE" ? "*" : "";
  const degree =
    planet.longitude !== undefined && Number.isFinite(planet.longitude)
      ? `${Math.floor((((planet.longitude % 360) + 360) % 360) % 30)}°`
      : "";
  return `${glyph}${retro} ${degree}`.trim();
}

export default function VedicChart({
  planets,
  style,
  title,
}: {
  planets: ChartPlanetLike[];
  style: ChartStyle;
  title?: string;
}) {
  const { houseSigns } = wholeSignHouses(planets);

  const byHouse = new Map<number, ChartPlanetLike[]>();
  for (const planet of planets) {
    const house = planet.houseCusp ?? 1;
    byHouse.set(house, [...(byHouse.get(house) ?? []), planet]);
  }

  const bySign = new Map<string, ChartPlanetLike[]>();
  for (const planet of planets) {
    const sign = (planet.houseSign ?? "ARIES").toUpperCase();
    bySign.set(sign, [...(bySign.get(sign) ?? []), planet]);
  }

  if (style === "south") {
    return (
      <figure className="flex flex-col items-center gap-2">
        <svg
          viewBox="0 0 400 400"
          className="w-full max-w-[470px]"
          role="img"
          aria-label="South Indian natal chart"
        >
          <rect
            x="1"
            y="1"
            width="398"
            height="398"
            fill="#fffdf7"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          {SOUTH_GRID.map((cell) => {
            const x = cell.col * 100;
            const y = cell.row * 100;
            const tokens = (bySign.get(cell.sign) ?? []).map(planetTokens);
            return (
              <g key={cell.sign}>
                <rect
                  x={x + 1}
                  y={y + 1}
                  width={98}
                  height={98}
                  fill="transparent"
                  stroke="currentColor"
                  strokeWidth="0.6"
                  opacity="0.45"
                />
                <text
                  x={x + 6}
                  y={y + 15}
                  fontSize="13.5"
                  fontWeight="600"
                  fill="currentColor"
                  opacity="0.55"
                  fontFamily="ui-monospace, monospace"
                >
                  {SHORT_SIGN[cell.sign]}
                </text>
                {tokens.map((token, index) => (
                  <text
                    key={`${cell.sign}-${index}`}
                    x={x + 8}
                    y={y + 34 + index * 15}
                    fontSize="17.5"
                    fontWeight="700"
                    fill="currentColor"
                    fontFamily="ui-monospace, monospace"
                  >
                    {token}
                  </text>
                ))}
              </g>
            );
          })}
        </svg>
        <figcaption className="font-mono text-[12.5px] font-semibold tracking-[0.1em] uppercase opacity-55">
          {title ?? "South Indian"} · fixed signs
        </figcaption>
      </figure>
    );
  }

  return (
    <figure className="flex flex-col items-center gap-2">
      <svg
        viewBox="0 0 400 400"
        className="w-full max-w-[470px]"
        role="img"
        aria-label="North Indian natal chart"
      >
        <rect
          x="1"
          y="1"
          width="398"
          height="398"
          fill="#fffdf7"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <line
          x1="1"
          y1="1"
          x2="399"
          y2="399"
          stroke="currentColor"
          strokeWidth="0.8"
          opacity="0.45"
        />
        <line
          x1="399"
          y1="1"
          x2="1"
          y2="399"
          stroke="currentColor"
          strokeWidth="0.8"
          opacity="0.45"
        />
        <polygon
          points="200,1 399,200 200,399 1,200"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.8"
          opacity="0.45"
        />
        {NORTH_POSITIONS.map((position, index) => {
          const house = index + 1;
          const sign = houseSigns[index];
          const tokens = (byHouse.get(house) ?? []).map(planetTokens);
          return (
            <g key={house}>
              <text
                x={position.x}
                y={position.y - 19}
                textAnchor="middle"
                fontSize="13.5"
                fontWeight="600"
                fill="currentColor"
                opacity="0.5"
                fontFamily="ui-monospace, monospace"
              >
                {house} · {SHORT_SIGN[sign] ?? sign}
              </text>
              {tokens.map((token, tokenIndex) => (
                <text
                  key={`${house}-${tokenIndex}`}
                  x={position.x}
                  y={position.y + tokenIndex * 15}
                  textAnchor="middle"
                  fontSize="18.5"
                  fontWeight="700"
                  fill="currentColor"
                  fontFamily="ui-monospace, monospace"
                >
                  {token}
                </text>
              ))}
            </g>
          );
        })}
      </svg>
      <figcaption className="font-mono text-[12.5px] font-semibold tracking-[0.1em] uppercase opacity-55">
        {title ?? "North Indian"} · whole sign · house 1 ascendant
      </figcaption>
    </figure>
  );
}
