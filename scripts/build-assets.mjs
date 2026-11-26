import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, "public");
const COSMIC = path.join(PUBLIC, "layers/cosmic");
const OUT = path.join(PUBLIC, "assets/manifest.json");

const SIGN_NAMES = [
  "aries",
  "taurus",
  "gemini",
  "cancer",
  "leo",
  "virgo",
  "libra",
  "scorpio",
  "sagittarius",
  "capricorn",
  "aquarius",
  "pisces",
];

const assets = {};

function publicPath(file) {
  return "/" + path.relative(PUBLIC, file).split(path.sep).join("/");
}

async function imageEntry(file, config = {}) {
  const meta = await sharp(file).metadata();
  return {
    type: "image",
    path: publicPath(file),
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    alpha: Boolean(meta.hasAlpha),
    ...config,
  };
}

for (const name of fs.readdirSync(COSMIC)) {
  if (!name.endsWith(".webp")) continue;

  const file = path.join(COSMIC, name);
  const key = name.replace(".webp", "");

  const houseMatch = /^house-(\d{1,2})$/.exec(key);
  if (houseMatch) {
    const index = Number(houseMatch[1]) - 1;
    assets[`cosmic.house.${index + 1}`] = await imageEntry(file, {
      meta: { sign: SIGN_NAMES[index] ?? "unknown", house: index + 1 },
    });
    continue;
  }

  if (key === "overlay") {
    assets["cosmic.overlay"] = await imageEntry(file);
    continue;
  }

  if (key.startsWith("planet-")) {
    assets[`cosmic.planet.${key.slice("planet-".length)}`] =
      await imageEntry(file);
    continue;
  }

  assets[`cosmic.layer.${key}`] = await imageEntry(file);
}

for (const name of fs.readdirSync(path.join(PUBLIC, "models"))) {
  if (!name.endsWith(".glb")) continue;
  const file = path.join(PUBLIC, "models", name);
  const key = name.replace(".glb", "");
  assets[`model.${key}`] = {
    type: "model",
    path: publicPath(file),
    bytes: fs.statSync(file).size,
  };
}

for (const name of fs.readdirSync(path.join(PUBLIC, "audio/music"))) {
  if (!name.endsWith(".mp3")) continue;
  const file = path.join(PUBLIC, "audio/music", name);
  const key = name.replace(".mp3", "");
  assets[`audio.${key}`] = {
    type: "audio",
    path: publicPath(file),
    bytes: fs.statSync(file).size,
  };
}

assets["scene.cosmic.manifest"] = {
  type: "manifest",
  path: "/layers/cosmic/manifest.json",
};

const sorted = Object.fromEntries(
  Object.entries(assets).sort(([a], [b]) => a.localeCompare(b)),
);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(
  OUT,
  JSON.stringify(
    { version: 1, generatedAt: new Date().toISOString(), assets: sorted },
    null,
    2,
  ) + "\n",
);

console.log(`registry written: ${Object.keys(sorted).length} assets`);
