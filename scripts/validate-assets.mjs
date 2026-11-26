import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, "public");
const MANIFEST = path.join(PUBLIC, "assets/manifest.json");

if (!fs.existsSync(MANIFEST)) {
  console.error(
    "Missing public/assets/manifest.json — run `npm run assets:build`.",
  );
  process.exit(1);
}

const registry = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const entries = Object.entries(registry.assets ?? {});
const errors = [];
const warnings = [];

const seenPaths = new Set();

for (const [key, asset] of entries) {
  if (!asset.path?.startsWith("/")) {
    errors.push(`${key}: path must start with "/"`);
    continue;
  }

  if (/\s/.test(asset.path)) {
    errors.push(`${key}: path contains whitespace`);
  }

  if (!/^[a-z0-9./_-]+$/i.test(asset.path)) {
    warnings.push(`${key}: path has unusual characters`);
  }

  const file = path.join(PUBLIC, asset.path);
  if (!fs.existsSync(file)) {
    errors.push(`${key}: missing file ${asset.path}`);
    continue;
  }

  seenPaths.add(path.resolve(file));

  if (asset.type === "image") {
    const meta = await sharp(file).metadata();

    if (meta.width !== asset.width || meta.height !== asset.height) {
      errors.push(
        `${key}: size ${meta.width}x${meta.height} != manifest ${asset.width}x${asset.height}`,
      );
    }

    if (asset.alpha && !meta.hasAlpha) {
      errors.push(`${key}: expected alpha channel`);
    }

    if (key.includes("house.") || key.includes("planet.")) {
      if (!meta.hasAlpha) errors.push(`${key}: sprites must be transparent`);
    }

    if (key.includes("house.") && !asset.meta?.sign) {
      errors.push(`${key}: house entries need meta.sign`);
    }
  }

  if (asset.type === "model") {
    const stat = fs.statSync(file);
    if (stat.size !== asset.bytes) {
      errors.push(`${key}: byte size changed (${stat.size} != ${asset.bytes})`);
    }
    if (stat.size > 8 * 1024 * 1024) {
      warnings.push(`${key}: model exceeds 8 MB`);
    }
  }

  if (asset.type === "audio") {
    const stat = fs.statSync(file);
    if (stat.size !== asset.bytes) {
      errors.push(`${key}: byte size changed (${stat.size} != ${asset.bytes})`);
    }
  }
}

const monitored = [
  path.join(PUBLIC, "layers/cosmic"),
  path.join(PUBLIC, "models"),
  path.join(PUBLIC, "audio/music"),
];

for (const dir of monitored) {
  if (!fs.existsSync(dir)) continue;
  for (const name of fs.readdirSync(dir)) {
    if (name === "manifest.json" && dir.endsWith("cosmic")) continue;
    const file = path.resolve(dir, name);
    if (fs.statSync(file).isFile() && !seenPaths.has(file)) {
      warnings.push(
        `unregistered asset: ${path.relative(PUBLIC, file).replaceAll("\\", "/")}`,
      );
    }
  }
}

console.log(`checked ${entries.length} assets`);
for (const warning of warnings) console.warn(`warn: ${warning}`);

if (errors.length) {
  for (const error of errors) console.error(`error: ${error}`);
  process.exit(1);
}

console.log("asset registry valid");
