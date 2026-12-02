import { getSwissEph } from "~/server/astro/swissEph";

export type Division = "D9" | "D10";

export const DIVISION_LABELS: Record<Division, string> = {
  D9: "Navamsa",
  D10: "Dashamsa",
};

const SIGNS = [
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

const norm = (value: number) => ((value % 360) + 360) % 360;

/**
 * Standard varga mapping.
 * D9: each sign divided into nine 3°20' parts; the navamsa sign advances
 * continuously from Aries (signIndex * 9 + part).
 * D10: ten 3° parts; odd signs start from themselves, even signs from the 9th.
 */
export function vargaPosition(longitude: number, division: Division) {
  const normalized = norm(longitude);
  const rashiIndex = Math.floor(normalized / 30);
  const degree = normalized % 30;

  if (division === "D9") {
    const span = 30 / 9;
    const part = Math.floor(degree / span);
    const within = ((degree % span) / span) * 30;
    const signIndex = (rashiIndex * 9 + part) % 12;
    return {
      signIndex,
      sign: SIGNS[signIndex]!,
      part: part + 1,
      longitude: signIndex * 30 + within,
    };
  }

  const span = 3;
  const part = Math.floor(degree / span);
  const within = ((degree % span) / span) * 30;
  const start = rashiIndex % 2 === 0 ? rashiIndex : (rashiIndex + 8) % 12;
  const signIndex = (start + part) % 12;

  return {
    signIndex,
    sign: SIGNS[signIndex]!,
    part: part + 1,
    longitude: signIndex * 30 + within,
  };
}

export interface DivisionalPlanet {
  planet: string;
  natalLongitude: number;
  natalSign: string;
  vargaLongitude: number;
  vargaSign: string;
  vargaSignIndex: number;
  house: number;
  retrograde: boolean;
}

export interface DivisionalChart {
  division: Division;
  label: string;
  ascendant: { sign: string; signIndex: number; longitude: number };
  planets: DivisionalPlanet[];
}

export async function computeDivisionalChart(options: {
  birthDateTime: Date;
  latitude: number;
  longitude: number;
  division: Division;
}): Promise<DivisionalChart> {
  const swe = await getSwissEph();
  const date = new Date(options.birthDateTime);

  const jd = swe.julday(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    date.getUTCHours() +
      date.getUTCMinutes() / 60 +
      date.getUTCSeconds() / 3600,
    swe.SE_GREG_CAL,
  );

  swe.set_sid_mode(swe.SE_SIDM_LAHIRI, 0, 0);
  const flags = swe.SEFLG_SIDEREAL | swe.SEFLG_SPEED;

  const houses = swe.houses_ex(
    jd,
    flags,
    options.latitude,
    options.longitude,
    "P",
  );
  const ascLongitude = norm(houses.ascmc[0] ?? 0);
  const ascVarga = vargaPosition(ascLongitude, options.division);

  const bodies = [
    { id: swe.SE_SUN, name: "SUN" },
    { id: swe.SE_MOON, name: "MOON" },
    { id: swe.SE_MERCURY, name: "MERCURY" },
    { id: swe.SE_VENUS, name: "VENUS" },
    { id: swe.SE_MARS, name: "MARS" },
    { id: swe.SE_JUPITER, name: "JUPITER" },
    { id: swe.SE_SATURN, name: "SATURN" },
    { id: swe.SE_URANUS, name: "URANUS" },
    { id: swe.SE_NEPTUNE, name: "NEPTUNE" },
    { id: swe.SE_PLUTO, name: "PLUTO" },
    { id: swe.SE_MEAN_NODE, name: "MEAN_NODE" },
  ];

  const planets: DivisionalPlanet[] = bodies.map(({ id, name }) => {
    const result = swe.calc_ut(jd, id, flags);
    const natalLongitude = norm(result[0]!);
    const varga = vargaPosition(natalLongitude, options.division);
    const house = ((varga.signIndex - ascVarga.signIndex + 12) % 12) + 1;

    return {
      planet: name,
      natalLongitude,
      natalSign: SIGNS[Math.floor(natalLongitude / 30)]!,
      vargaLongitude: varga.longitude,
      vargaSign: varga.sign,
      vargaSignIndex: varga.signIndex,
      house,
      retrograde: (result[3] ?? 0) < 0,
    };
  });

  return {
    division: options.division,
    label: DIVISION_LABELS[options.division],
    ascendant: {
      sign: ascVarga.sign,
      signIndex: ascVarga.signIndex,
      longitude: ascVarga.longitude,
    },
    planets,
  };
}
