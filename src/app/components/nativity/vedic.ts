/**
 * Shared traditional-astrology presentation helpers.
 *
 * All values derive from what is already stored on the chart: sidereal
 * longitudes, whole-sign houses and the birth instant. Nothing here writes or
 * changes the schema.
 */

export const SIGNS = [
  "ARIES",
  "TAURUS",
  "GEMINI",
  "CANCER",
  "LEO",
  "VIRGO",
  "LIBRA",
  "SCORPIO",
  "SAGITTARIUS",
  "CAPRICORN",
  "AQUARIUS",
  "PISCES",
] as const;

export const SIGN_LABELS: Record<string, string> = {
  ARIES: "Aries",
  TAURUS: "Taurus",
  GEMINI: "Gemini",
  CANCER: "Cancer",
  LEO: "Leo",
  VIRGO: "Virgo",
  LIBRA: "Libra",
  SCORPIO: "Scorpio",
  SAGITTARIUS: "Sagittarius",
  CAPRICORN: "Capricorn",
  AQUARIUS: "Aquarius",
  PISCES: "Pisces",
};

export const PLANET_LABELS: Record<string, string> = {
  SUN: "Sun",
  MOON: "Moon",
  MARS: "Mars",
  MERCURY: "Mercury",
  JUPITER: "Jupiter",
  VENUS: "Venus",
  SATURN: "Saturn",
  MEAN_NODE: "Rahu",
  URANUS: "Uranus",
  NEPTUNE: "Neptune",
  PLUTO: "Pluto",
};

export const PLANET_GLYPHS: Record<string, string> = {
  SUN: "☉",
  MOON: "☽",
  MARS: "♂",
  MERCURY: "☿",
  JUPITER: "♃",
  VENUS: "♀",
  SATURN: "♄",
  MEAN_NODE: "☊",
  URANUS: "♅",
  NEPTUNE: "♆",
  PLUTO: "♇",
};

export const PLANET_ORDER = [
  "SUN",
  "MOON",
  "MARS",
  "MERCURY",
  "JUPITER",
  "VENUS",
  "SATURN",
  "MEAN_NODE",
  "URANUS",
  "NEPTUNE",
  "PLUTO",
];

export const NAKSHATRAS = [
  "Ashwini",
  "Bharani",
  "Krittika",
  "Rohini",
  "Mrigashira",
  "Ardra",
  "Punarvasu",
  "Pushya",
  "Ashlesha",
  "Magha",
  "Purva Phalguni",
  "Uttara Phalguni",
  "Hasta",
  "Chitra",
  "Swati",
  "Vishakha",
  "Anuradha",
  "Jyeshtha",
  "Mula",
  "Purva Ashadha",
  "Uttara Ashadha",
  "Shravana",
  "Dhanishta",
  "Shatabhisha",
  "Purva Bhadrapada",
  "Uttara Bhadrapada",
  "Revati",
] as const;

const NAKSHATRA_LORDS = [
  "Ketu",
  "Venus",
  "Sun",
  "Moon",
  "Mars",
  "Rahu",
  "Jupiter",
  "Saturn",
  "Mercury",
] as const;

export const VIMSHOTTARI_YEARS: Record<string, number> = {
  Ketu: 7,
  Venus: 20,
  Sun: 6,
  Moon: 10,
  Mars: 7,
  Rahu: 18,
  Jupiter: 16,
  Saturn: 19,
  Mercury: 17,
};

const NAKSHATRA_SIZE = 360 / 27;
const PADA_SIZE = NAKSHATRA_SIZE / 4;
const YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;

export const normalizeLongitude = (value: number) =>
  ((value % 360) + 360) % 360;

export function nakshatraFor(longitude: number) {
  const normalized = normalizeLongitude(longitude);
  const index = Math.floor(normalized / NAKSHATRA_SIZE) % 27;
  const offset = normalized - index * NAKSHATRA_SIZE;
  const pada = Math.min(4, Math.floor(offset / PADA_SIZE) + 1);

  return {
    index,
    name: NAKSHATRAS[index]!,
    pada,
    lord: NAKSHATRA_LORDS[index % 9]!,
    progress: offset / NAKSHATRA_SIZE,
  };
}

export function formatDegree(longitude?: number) {
  if (longitude === undefined || !Number.isFinite(longitude)) return "—";
  const normalized = normalizeLongitude(longitude);
  const degree = normalized % 30;
  const d = Math.floor(degree);
  const mFloat = (degree - d) * 60;
  const m = Math.floor(mFloat);
  const s = Math.round((mFloat - m) * 60);
  return `${String(d).padStart(2, "0")}° ${String(m).padStart(2, "0")}' ${String(
    s,
  ).padStart(2, "0")}"`;
}

export function signFor(longitude?: number): string {
  if (longitude === undefined || !Number.isFinite(longitude)) return "—";
  return SIGNS[Math.floor(normalizeLongitude(longitude) / 30)] ?? "—";
}

export interface ChartPlanetLike {
  planet: string;
  longitude?: number | null;
  houseCusp?: number | null;
  houseSign?: string | null;
  direction?: string | null;
}

/**
 * Whole-sign houses: every stored profile satisfies
 * ascSign = planetSign - (house - 1), so the ascendant can be recovered by
 * majority vote even though it is not stored as its own column.
 */
export function wholeSignHouses(planets: ChartPlanetLike[]) {
  const votes = new Map<number, number>();

  for (const planet of planets) {
    if (!planet.houseSign || !planet.houseCusp) continue;
    const signIndex = SIGNS.indexOf(
      planet.houseSign.toUpperCase() as (typeof SIGNS)[number],
    );
    if (signIndex < 0) continue;
    const asc = (signIndex - (planet.houseCusp - 1) + 12) % 12;
    votes.set(asc, (votes.get(asc) ?? 0) + 1);
  }

  const ascIndex =
    [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ??
    (planets[0]?.houseSign
      ? SIGNS.indexOf(
          planets[0].houseSign.toUpperCase() as (typeof SIGNS)[number],
        ) -
        ((planets[0].houseCusp ?? 1) - 1)
      : 0);

  const normalizedAsc = ((ascIndex % 12) + 12) % 12;
  const houseSigns = Array.from(
    { length: 12 },
    (_, index) => SIGNS[(normalizedAsc + index) % 12]!,
  );

  return { ascIndex: normalizedAsc, houseSigns };
}

export interface DashaPeriod {
  lord: string;
  years: number;
  start: Date;
  end: Date;
}

export interface AntardashaPeriod extends DashaPeriod {
  current: boolean;
}

const addYears = (date: Date, years: number) =>
  new Date(date.getTime() + years * YEAR_MS);

export function vimshottariDasha(
  moonLongitude: number,
  birth: Date,
  periods = 9,
): DashaPeriod[] {
  const nakshatra = nakshatraFor(moonLongitude);
  const startLordIndex = nakshatra.index % 9;
  const balance = 1 - nakshatra.progress;
  const result: DashaPeriod[] = [];

  let cursor = new Date(birth);
  for (let i = 0; i < periods; i += 1) {
    const lord = NAKSHATRA_LORDS[(startLordIndex + i) % 9]!;
    const fullYears = VIMSHOTTARI_YEARS[lord]!;
    const years = i === 0 ? fullYears * balance : fullYears;
    const start = cursor;
    const end = addYears(start, years);
    result.push({ lord, years, start, end });
    cursor = end;
  }

  return result;
}

export function antardashas(
  period: DashaPeriod,
  now: Date,
): AntardashaPeriod[] {
  const lords = Object.keys(VIMSHOTTARI_YEARS);
  const startIndex = lords.indexOf(period.lord);
  const totalMs = period.end.getTime() - period.start.getTime();
  const result: AntardashaPeriod[] = [];

  let elapsed = 0;
  for (let i = 0; i < lords.length; i += 1) {
    const lord = lords[(startIndex + i) % lords.length]!;
    const fraction = VIMSHOTTARI_YEARS[lord]! / 120;
    const start = new Date(period.start.getTime() + elapsed * totalMs);
    elapsed += fraction;
    const end = new Date(period.start.getTime() + elapsed * totalMs);

    result.push({
      lord,
      years: period.years * fraction,
      start,
      end,
      current: now >= start && now < end,
    });
  }

  return result;
}

export function formatDashaDate(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatBirthDate(date: Date | string) {
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(value);
}

export function formatBirthTime(date: Date | string) {
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(value);
}

const offsetMinutes = (timezone?: string | null) => {
  if (!timezone) return 0;
  const match = /^([+-])(\d{2}):?(\d{2})$/.exec(timezone.trim());
  if (!match) return 0;
  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3]));
};

const isOffsetZone = (timezone?: string | null) =>
  Boolean(timezone && /^[+-]\d{2}:?\d{2}$/.test(timezone.trim()));

/** Birth date in the chart's stored timezone (IANA name or "+05:30"). */
export function formatChartDate(date: Date | string, timezone?: string | null) {
  const value = typeof date === "string" ? new Date(date) : date;
  const shifted = isOffsetZone(timezone)
    ? new Date(value.getTime() + offsetMinutes(timezone) * 60_000)
    : value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: isOffsetZone(timezone) ? "UTC" : timezone || "UTC",
  }).format(shifted);
}

/** Birth clock time in the chart's stored timezone. */
export function formatChartTime(date: Date | string, timezone?: string | null) {
  const value = typeof date === "string" ? new Date(date) : date;
  const shifted = isOffsetZone(timezone)
    ? new Date(value.getTime() + offsetMinutes(timezone) * 60_000)
    : value;
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: isOffsetZone(timezone) ? "UTC" : timezone || "UTC",
  }).format(shifted);
}
