import { getSwissEph } from "~/server/astro/swissEph";

const TITHI_NAMES = [
  "Pratipada",
  "Dwitiya",
  "Tritiya",
  "Chaturthi",
  "Panchami",
  "Shashthi",
  "Saptami",
  "Ashtami",
  "Navami",
  "Dashami",
  "Ekadashi",
  "Dwadashi",
  "Trayodashi",
  "Chaturdashi",
  "Purnima",
];

const NAKSHATRAS = [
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
];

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
];

const YOGAS = [
  "Vishkambha",
  "Priti",
  "Ayushman",
  "Saubhagya",
  "Shobhana",
  "Atiganda",
  "Sukarman",
  "Dhriti",
  "Shula",
  "Ganda",
  "Vriddhi",
  "Dhruva",
  "Vyaghata",
  "Harshana",
  "Vajra",
  "Siddhi",
  "Vyatipata",
  "Variyana",
  "Parigha",
  "Shiva",
  "Siddha",
  "Sadhya",
  "Shubha",
  "Shukla",
  "Brahma",
  "Indra",
  "Vaidhriti",
];

const KARANA_CYCLE = [
  "Bava",
  "Balava",
  "Kaulava",
  "Taitila",
  "Gara",
  "Vanija",
  "Vishti",
];

const VARAS = [
  { name: "Ravivara", lord: "Sun" },
  { name: "Somavara", lord: "Moon" },
  { name: "Mangalavara", lord: "Mars" },
  { name: "Budhavara", lord: "Mercury" },
  { name: "Guruvara", lord: "Jupiter" },
  { name: "Shukravara", lord: "Venus" },
  { name: "Shanivara", lord: "Saturn" },
];

export interface UpcomingSegment {
  name: string;
  endsAt: string;
}

export interface PanchangMoment {
  instant: string;
  tithi: {
    number: number;
    name: string;
    paksha: "Shukla" | "Krishna";
    progress: number;
    startsAt: string;
    endsAt: string;
    upcoming: UpcomingSegment[];
  };
  vara: { index: number; name: string; lord: string };
  nakshatra: {
    index: number;
    name: string;
    pada: number;
    lord: string;
    progress: number;
    startsAt: string;
    endsAt: string;
    upcoming: UpcomingSegment[];
  };
  yoga: {
    number: number;
    name: string;
    progress: number;
    startsAt: string;
    endsAt: string;
    upcoming: UpcomingSegment[];
  };
  karana: {
    number: number;
    name: string;
    progress: number;
    startsAt: string;
    endsAt: string;
    upcoming: UpcomingSegment[];
  };
  sunrise: string | null;
  sunset: string | null;
  moonrise: string | null;
  moonset: string | null;
  dayLengthMinutes: number | null;
  moonPhaseAngle: number;
}

const norm = (value: number) => ((value % 360) + 360) % 360;

const karanaName = (index: number) => {
  if (index === 0) return "Kimstughna";
  if (index >= 57) return ["Shakuni", "Chatushpada", "Naga"][index - 57]!;
  return KARANA_CYCLE[(index - 1) % 7]!;
};

const localDateParts = (date: Date, timezone: string) => {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") parts[part.type] = part.value;
  }
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
  };
};

const jdToDate = (jd: number) => new Date((jd - 2440587.5) * 86_400_000);

const dateToJd = (date: Date) => date.getTime() / 86_400_000 + 2440587.5;

/**
 * Altitude in degrees for an instant and place. Uses the tropical apparent
 * RA/Dec from Swiss Ephemeris; no approximations beyond refraction.
 */
async function bodyAltitude(
  jd: number,
  body: number,
  latitude: number,
  longitude: number,
): Promise<number> {
  const swe = await getSwissEph();
  const result = swe.calc_ut(
    jd,
    body,
    swe.SEFLG_SWIEPH | swe.SEFLG_EQUATORIAL | swe.SEFLG_SPEED,
  );
  const ra = result[0]!;
  const dec = result[1]!;

  const gmst = norm(280.46061837 + 360.98564736629 * (jd - 2451545.0));
  const lst = norm(gmst + longitude);
  const hourAngle = norm(lst - ra);

  const phi = (latitude * Math.PI) / 180;
  const delta = (dec * Math.PI) / 180;
  const h = (hourAngle * Math.PI) / 180;

  const sinAlt =
    Math.sin(phi) * Math.sin(delta) +
    Math.cos(phi) * Math.cos(delta) * Math.cos(h);

  return (Math.asin(Math.max(-1, Math.min(1, sinAlt))) * 180) / Math.PI;
}

const SUN_HORIZON = -0.833;
const MOON_HORIZON = 0.125;

/** Finds rise/set (UTC) of a body for the local calendar date at the place. */
async function riseSet(
  date: Date,
  timezone: string,
  latitude: number,
  longitude: number,
  body: number,
  horizon: number,
) {
  const { year, month, day } = localDateParts(date, timezone);
  const localMidnightUtc =
    Date.UTC(year, month - 1, day, 0, 0, 0) - longitude * 4 * 60 * 1000;

  let rise: Date | null = null;
  let set: Date | null = null;
  let previous = await bodyAltitude(
    dateToJd(new Date(localMidnightUtc)),
    body,
    latitude,
    longitude,
  );

  for (let minutes = 5; minutes <= 24 * 60; minutes += 5) {
    const instant = new Date(localMidnightUtc + minutes * 60_000);
    const altitude = await bodyAltitude(
      dateToJd(instant),
      body,
      latitude,
      longitude,
    );

    const crossedUp = previous < horizon && altitude >= horizon;
    const crossedDown = previous >= horizon && altitude < horizon;

    if (crossedUp || crossedDown) {
      let low = instant.getTime() - 5 * 60_000;
      let high = instant.getTime();

      for (let i = 0; i < 12; i += 1) {
        const mid = (low + high) / 2;
        const midAlt = await bodyAltitude(
          dateToJd(new Date(mid)),
          body,
          latitude,
          longitude,
        );
        if (midAlt >= horizon === crossedUp) high = mid;
        else low = mid;
      }

      const crossing = new Date((low + high) / 2);
      if (crossedUp && !rise) rise = crossing;
      if (crossedDown && !set) set = crossing;
    }

    previous = altitude;
    if (rise && set) break;
  }

  return { rise, set };
}

export async function computePanchang(
  date: Date,
  timezone: string,
  latitude: number,
  longitude: number,
): Promise<PanchangMoment> {
  const swe = await getSwissEph();

  const jd = dateToJd(date);
  const flags = swe.SEFLG_SIDEREAL | swe.SEFLG_SPEED;
  swe.set_sid_mode(swe.SE_SIDM_LAHIRI, 0, 0);

  const sun = swe.calc_ut(jd, swe.SE_SUN, flags);
  const moon = swe.calc_ut(jd, swe.SE_MOON, flags);

  const sunLongitude = norm(sun[0]!);
  const moonLongitude = norm(moon[0]!);
  const phase = norm(moonLongitude - sunLongitude);
  const sunSpeed = sun[3] ?? 0;
  const moonSpeed = moon[3] ?? 0;
  const relativeSpeed = Math.max(0.01, moonSpeed - sunSpeed);
  const nakshatraSpan = 360 / 27;

  const tithiRemaining = 12 - (phase % 12);
  const nakshatraRemaining = nakshatraSpan - (moonLongitude % nakshatraSpan);
  const yogaLongitude = norm(sunLongitude + moonLongitude);
  const yogaRemaining = nakshatraSpan - (yogaLongitude % nakshatraSpan);
  const karanaRemaining = 6 - (phase % 6);

  const dayMs = 86_400_000;
  const tithiDurationMs = (12 / relativeSpeed) * dayMs;
  const nakshatraDurationMs = (nakshatraSpan / moonSpeed) * dayMs;
  const yogaDurationMs = (nakshatraSpan / (sunSpeed + moonSpeed)) * dayMs;
  const karanaDurationMs = (6 / relativeSpeed) * dayMs;

  const endFrom = (remaining: number, ratePerDay: number) =>
    new Date(
      date.getTime() + (remaining / Math.max(0.01, ratePerDay)) * dayMs,
    ).toISOString();

  const tithiNumber = Math.floor(phase / 12) + 1;
  const paksha = tithiNumber <= 15 ? "Shukla" : "Krishna";
  const tithiIndex = (tithiNumber - 1) % 15;
  const tithiName = tithiNumber === 30 ? "Amavasya" : TITHI_NAMES[tithiIndex]!;

  const nakshatraIndex = Math.floor(moonLongitude / (360 / 27)) % 27;
  const pada =
    Math.min(4, Math.floor((moonLongitude % (360 / 27)) / (360 / 108)) + 1) ||
    1;

  const yogaNumber =
    Math.floor(norm(sunLongitude + moonLongitude) / nakshatraSpan) + 1;

  const karanaNumber = Math.floor(phase / 6) + 1;
  const karanaIndex = Math.floor(phase / 6);

  const tithiEnds = endFrom(tithiRemaining, relativeSpeed);
  const nakshatraEnds = endFrom(nakshatraRemaining, moonSpeed);
  const yogaEnds = endFrom(yogaRemaining, sunSpeed + moonSpeed);
  const karanaEnds = endFrom(karanaRemaining, relativeSpeed);

  const addMs = (iso: string, ms: number) =>
    new Date(new Date(iso).getTime() + ms).toISOString();

  const nextTithiNumber = tithiNumber === 30 ? 1 : tithiNumber + 1;
  const nextTithiName =
    nextTithiNumber === 30
      ? "Amavasya"
      : TITHI_NAMES[(nextTithiNumber - 1) % 15]!;
  const nextNakshatraName = NAKSHATRAS[(nakshatraIndex + 1) % 27]!;
  const nextYogaName = YOGAS[yogaNumber % 27]!;
  const nextKaranaName = karanaName((karanaIndex + 1) % 60);
  const nextKaranaName2 = karanaName((karanaIndex + 2) % 60);

  const { year, month, day } = localDateParts(date, timezone);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const vara = VARAS[weekday]!;

  const [sunTimes, moonTimes] = await Promise.all([
    riseSet(date, timezone, latitude, longitude, swe.SE_SUN, SUN_HORIZON),
    riseSet(date, timezone, latitude, longitude, swe.SE_MOON, MOON_HORIZON),
  ]);
  const { rise: sunrise, set: sunset } = sunTimes;
  const { rise: moonrise, set: moonset } = moonTimes;

  return {
    instant: date.toISOString(),
    tithi: {
      number: tithiNumber,
      name: tithiName,
      paksha,
      progress: (phase % 12) / 12,
      startsAt: addMs(tithiEnds, -tithiDurationMs),
      endsAt: tithiEnds,
      upcoming: [
        {
          name: nextTithiName,
          endsAt: addMs(tithiEnds, tithiDurationMs),
        },
      ],
    },
    vara: { index: weekday, name: vara.name, lord: vara.lord },
    nakshatra: {
      index: nakshatraIndex,
      name: NAKSHATRAS[nakshatraIndex]!,
      pada,
      lord: NAKSHATRA_LORDS[nakshatraIndex % 9]!,
      progress: (moonLongitude % nakshatraSpan) / nakshatraSpan,
      startsAt: addMs(nakshatraEnds, -nakshatraDurationMs),
      endsAt: nakshatraEnds,
      upcoming: [
        {
          name: nextNakshatraName,
          endsAt: addMs(nakshatraEnds, nakshatraDurationMs),
        },
      ],
    },
    yoga: {
      number: yogaNumber,
      name: YOGAS[yogaNumber - 1]!,
      progress: (yogaLongitude % nakshatraSpan) / nakshatraSpan,
      startsAt: addMs(yogaEnds, -yogaDurationMs),
      endsAt: yogaEnds,
      upcoming: [
        {
          name: nextYogaName,
          endsAt: addMs(yogaEnds, yogaDurationMs),
        },
      ],
    },
    karana: {
      number: karanaNumber,
      name: karanaName(karanaIndex),
      progress: (phase % 6) / 6,
      startsAt: addMs(karanaEnds, -karanaDurationMs),
      endsAt: karanaEnds,
      upcoming: [
        {
          name: nextKaranaName,
          endsAt: addMs(karanaEnds, karanaDurationMs),
        },
        {
          name: nextKaranaName2,
          endsAt: addMs(karanaEnds, karanaDurationMs * 2),
        },
      ],
    },
    sunrise: sunrise?.toISOString() ?? null,
    sunset: sunset?.toISOString() ?? null,
    moonrise: moonrise?.toISOString() ?? null,
    moonset: moonset?.toISOString() ?? null,
    dayLengthMinutes:
      sunrise && sunset
        ? Math.round((sunset.getTime() - sunrise.getTime()) / 60_000)
        : null,
    moonPhaseAngle: phase,
  };
}
