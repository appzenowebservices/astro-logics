import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, "public");
const MANIFEST = path.join(PUBLIC, "assets/manifest.json");
const OUT_DIR = path.join(ROOT, "reports");
const OUT = path.join(OUT_DIR, "assets.html");

if (!fs.existsSync(MANIFEST)) {
  console.error(
    "Missing public/assets/manifest.json — run `npm run assets:build`.",
  );
  process.exit(1);
}

const registry = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const entries = Object.entries(registry.assets ?? {});
const checks = new Map();
const issues = [];

function assetUrl(asset) {
  return `../public${asset.path}`;
}

function formatBytes(bytes) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function check(asset) {
  const file = path.join(PUBLIC, asset.path);
  const result = { ok: true, notes: [] };

  if (!fs.existsSync(file)) {
    result.ok = false;
    result.notes.push("missing file");
    return result;
  }

  if (asset.type === "image") {
    const meta = await sharp(file).metadata();
    if (meta.width !== asset.width || meta.height !== asset.height) {
      result.ok = false;
      result.notes.push(
        `size ${meta.width}x${meta.height} ≠ ${asset.width}x${asset.height}`,
      );
    }
    if (asset.alpha && !meta.hasAlpha) {
      result.ok = false;
      result.notes.push("missing alpha");
    }
    if (
      (asset.path.includes("house-") || asset.path.includes("planet-")) &&
      !meta.hasAlpha
    ) {
      result.ok = false;
      result.notes.push("sprite needs alpha");
    }
  }

  if (asset.type === "model" || asset.type === "audio") {
    const size = fs.statSync(file).size;
    if (asset.bytes && size !== asset.bytes) {
      result.ok = false;
      result.notes.push(`size drift ${size} ≠ ${asset.bytes}`);
    }
  }

  return result;
}

for (const [key, asset] of entries) {
  const result = await check(asset);
  checks.set(key, result);
  if (!result.ok) issues.push({ key, notes: result.notes });
}

const typeCounts = entries.reduce((counts, [, asset]) => {
  counts[asset.type] = (counts[asset.type] ?? 0) + 1;
  return counts;
}, {});

const layerKeys = entries
  .filter(([key]) => key.startsWith("cosmic.layer."))
  .map(([key]) => key);
const overlayKey = registry.assets["cosmic.overlay"] ? "cosmic.overlay" : null;
const planetKeys = entries
  .filter(([key]) => key.startsWith("cosmic.planet."))
  .map(([key]) => key);
const houseKeys = entries
  .filter(([key]) => key.startsWith("cosmic.house."))
  .map(([key]) => key);
const mediaKeys = entries
  .filter(
    ([key]) =>
      !key.startsWith("cosmic.layer.") &&
      key !== "cosmic.overlay" &&
      !key.startsWith("cosmic.planet.") &&
      !key.startsWith("cosmic.house."),
  )
  .map(([key]) => key);

const GROUPS = [
  {
    id: "layers",
    title: "Cosmic layers",
    keys: [...layerKeys, ...(overlayKey ? [overlayKey] : [])],
  },
  { id: "planets", title: "Planets", keys: planetKeys },
  { id: "houses", title: "Houses", keys: houseKeys },
  { id: "media", title: "Models & audio", keys: mediaKeys },
].filter((group) => group.keys.length > 0);

const STACK = [
  "cosmic.layer.sky",
  "cosmic.layer.zodiac",
  "cosmic.layer.clouds",
  "cosmic.layer.figure",
  "cosmic.layer.orbit",
  ...planetKeys,
  "cosmic.layer.horizon",
  "cosmic.layer.ground",
  ...houseKeys,
  "cosmic.layer.trees",
  "cosmic.layer.rocks",
  "cosmic.layer.frame",
  ...(overlayKey ? [overlayKey] : []),
].filter((key) => registry.assets[key]);

function card(key, asset) {
  const result = checks.get(key) ?? { ok: true, notes: [] };
  const status = result.ok ? "pass" : "fail";
  const meta = asset.meta ?? {};

  let thumb = "";
  if (asset.type === "image") {
    thumb = `<div class="thumb"><img loading="lazy" src="${assetUrl(asset)}" alt="${key}" /></div>`;
  } else if (asset.type === "audio") {
    thumb = `<div class="thumb audio"><span>AUDIO</span><audio controls preload="none" src="${assetUrl(asset)}"></audio></div>`;
  } else if (asset.type === "model") {
    thumb = `<div class="thumb model"><span>3D MODEL</span><small>${formatBytes(asset.bytes)}</small></div>`;
  } else {
    thumb = `<div class="thumb other"><span>${asset.type.toUpperCase()}</span></div>`;
  }

  const chips = [
    asset.width
      ? `<span class="chip">${asset.width}×${asset.height}</span>`
      : "",
    asset.type === "image"
      ? `<span class="chip ${asset.alpha ? "good" : ""}">alpha ${asset.alpha ? "yes" : "no"}</span>`
      : "",
    meta.sign ? `<span class="chip">${meta.sign}</span>` : "",
    meta.house ? `<span class="chip">house ${meta.house}</span>` : "",
    formatBytes(asset.bytes),
  ]
    .filter(Boolean)
    .join("");

  return `
    <article class="card ${status}" data-type="${asset.type}" data-key="${key}">
      ${thumb}
      <div class="body">
        <div class="row">
          <code>${key}</code>
          <span class="badge ${status}">${status}</span>
        </div>
        <div class="chips">${chips}</div>
        <div class="pathrow">
          <p class="path">${asset.path}</p>
          <button class="copy" data-copy="${asset.path}" title="Copy path">copy</button>
        </div>
        ${result.notes.length ? `<p class="note">${result.notes.join(" · ")}</p>` : ""}
      </div>
    </article>`;
}

const layerStack = STACK.map((key, index) => {
  const asset = registry.assets[key];
  const result = checks.get(key) ?? { ok: true };
  return `<li class="${result.ok ? "" : "fail"}">
      <span class="order">${String(index + 1).padStart(2, "0")}</span>
      ${asset.type === "image" ? `<img src="${assetUrl(asset)}" alt="${key}" />` : ""}
      <code>${key}</code>
      <span class="muted">${asset.path}</span>
    </li>`;
}).join("");

const groupsHtml = GROUPS.map(
  (group) => `
  <section class="group" data-section="${group.id}">
    <div class="grouphead">
      <h2>${group.title}</h2>
      <span class="count">${group.keys.length}</span>
    </div>
    <div class="grid">
      ${group.keys.map((key) => card(key, registry.assets[key])).join("")}
    </div>
  </section>`,
).join("");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Kaalvanta — asset report</title>
<style>
  :root {
    --cream: #efe6d2;
    --paper: #f6efe0;
    --navy: #22365d;
    --ink: #16233d;
    --orange: #d17a38;
    --bronze: #c59b7d;
    --good: #2f7d4f;
    --bad: #a33a2f;
  }
  * { box-sizing: border-box; }
  html { scroll-padding-top: 84px; }
  body {
    margin: 0;
    background: var(--cream);
    color: var(--ink);
    font-family: "Poppins", "Segoe UI", system-ui, sans-serif;
    padding: 26px;
  }
  header { border-bottom: 2px solid var(--ink); padding-bottom: 16px; }
  .eyebrow { font-family: monospace; font-size: 11px; letter-spacing: 0.24em; text-transform: uppercase; color: var(--orange); }
  h1 { margin: 6px 0 4px; font-size: 30px; text-transform: uppercase; letter-spacing: -0.02em; }
  .sub { color: #4a5a73; font-size: 12px; }
  .stats { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 0; }
  .stat { background: white; border: 1px solid rgba(22,35,61,0.16); border-radius: 10px; padding: 8px 12px; min-width: 92px; }
  .stat b { display: block; font-size: 20px; }
  .stat span { font-size: 9px; text-transform: uppercase; letter-spacing: 0.12em; color: #5c6b82; }
  .jump { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0 0; }
  .jump a { font-size: 10px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: var(--navy); text-decoration: none; border-bottom: 2px solid var(--bronze); padding-bottom: 1px; }
  .controls {
    position: sticky;
    top: 0;
    z-index: 20;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    padding: 10px 0;
    margin: 14px 0 6px;
    background: var(--cream);
    border-bottom: 1px solid rgba(22,35,61,0.12);
  }
  input[type="search"] { flex: 1 1 240px; padding: 10px 12px; border-radius: 10px; border: 1px solid rgba(22,35,61,0.25); background: white; font: inherit; }
  .filter { border: 1px solid rgba(22,35,61,0.25); background: white; border-radius: 999px; padding: 8px 13px; font: inherit; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; cursor: pointer; }
  .filter.active { background: var(--navy); color: var(--cream); border-color: var(--navy); }
  h2 { margin: 0; font-size: 13px; text-transform: uppercase; letter-spacing: 0.18em; }
  .group { margin: 18px 0 0; }
  .grouphead { display: flex; align-items: center; gap: 10px; margin: 0 0 10px; }
  .count { font-family: monospace; font-size: 10px; background: white; border: 1px solid rgba(22,35,61,0.16); border-radius: 999px; padding: 2px 8px; color: #5c6b82; }
  .stack { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 12px; }
  .stack li { display: flex; align-items: center; gap: 9px; background: white; border: 1px solid rgba(22,35,61,0.12); border-radius: 8px; padding: 5px 9px; font-size: 11px; min-width: 0; }
  .stack li.fail { border-color: var(--bad); }
  .stack img { width: 28px; height: 28px; object-fit: cover; border-radius: 4px; background: #e6dcc6; flex-shrink: 0; }
  .stack code { flex-shrink: 0; }
  .order { font-family: monospace; color: var(--orange); font-weight: 700; }
  .muted { color: #7a8699; margin-left: auto; font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 12px; }
  .card { background: white; border: 1px solid rgba(22,35,61,0.14); border-radius: 12px; overflow: hidden; display: flex; flex-direction: column; transition: transform 120ms ease, box-shadow 120ms ease; }
  .card:hover { transform: translateY(-2px); box-shadow: 0 6px 18px rgba(22,35,61,0.1); }
  .card.fail { border-color: var(--bad); box-shadow: 0 0 0 2px rgba(163,58,47,0.12); }
  .thumb { aspect-ratio: 1; display: grid; place-items: center; background: linear-gradient(45deg, #ded3bd 25%, #e9e0cc 25%, #e9e0cc 50%, #ded3bd 50%, #ded3bd 75%, #e9e0cc 75%); background-size: 16px 16px; }
  .thumb img { max-width: 94%; max-height: 94%; object-fit: contain; }
  .thumb.audio, .thumb.model, .thumb.other { background: var(--navy); color: var(--cream); font-family: monospace; letter-spacing: 0.2em; gap: 8px; display: flex; flex-direction: column; justify-content: center; }
  .thumb audio { width: 88%; }
  .body { padding: 10px; display: flex; flex-direction: column; gap: 7px; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  code { font-family: "Geist Mono", monospace; font-size: 10px; }
  .badge { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; padding: 3px 7px; border-radius: 999px; }
  .badge.pass { background: rgba(47,125,79,0.12); color: var(--good); }
  .badge.fail { background: rgba(163,58,47,0.12); color: var(--bad); }
  .chips { display: flex; flex-wrap: wrap; gap: 4px; font-size: 10px; color: #5c6b82; }
  .chip { background: var(--paper); border-radius: 999px; padding: 2px 7px; }
  .chip.good { background: rgba(47,125,79,0.12); color: var(--good); }
  .pathrow { display: flex; align-items: center; gap: 6px; }
  .path { margin: 0; font-family: monospace; font-size: 9px; color: #7a8699; word-break: break-all; flex: 1; }
  .copy { border: 1px solid rgba(22,35,61,0.2); background: var(--paper); border-radius: 6px; font: inherit; font-size: 8px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; padding: 3px 6px; cursor: pointer; color: #4a5a73; }
  .copy:hover { background: var(--navy); color: var(--cream); }
  .note { margin: 0; font-size: 10px; font-weight: 700; color: var(--bad); }
  footer { margin-top: 28px; border-top: 1px solid rgba(22,35,61,0.18); padding-top: 12px; font-family: monospace; font-size: 10px; color: #7a8699; }
  .hidden { display: none !important; }
  @media (max-width: 760px) {
    body { padding: 16px; }
    .stack { grid-template-columns: 1fr; }
    .grid { grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); }
  }
</style>
</head>
<body>
<header>
  <div class="eyebrow">Kaalvanta // asset board</div>
  <h1>Asset report</h1>
  <p class="sub">Generated ${registry.generatedAt ?? "—"} · manifest v${registry.version ?? "—"} · regenerate with <code>npm run assets:report</code>.</p>
  <div class="stats">
    <div class="stat"><b>${entries.length}</b><span>assets</span></div>
    <div class="stat"><b>${typeCounts.image ?? 0}</b><span>images</span></div>
    <div class="stat"><b>${typeCounts.model ?? 0}</b><span>models</span></div>
    <div class="stat"><b>${typeCounts.audio ?? 0}</b><span>audio</span></div>
    <div class="stat"><b style="color:${issues.length ? "var(--bad)" : "var(--good)"}">${issues.length}</b><span>issues</span></div>
  </div>
  <nav class="jump">
    ${GROUPS.map((group) => `<a href="#${group.id}">${group.title}</a>`).join("")}
  </nav>
</header>

<div class="controls">
  <input id="search" type="search" placeholder="Filter by key or path… (press /)" />
  <button class="filter active" data-filter="all">All</button>
  <button class="filter" data-filter="image">Images</button>
  <button class="filter" data-filter="model">Models</button>
  <button class="filter" data-filter="audio">Audio</button>
</div>

<div class="group">
  <div class="grouphead"><h2>Draw order — back to front</h2><span class="count">${STACK.length}</span></div>
  <ol class="stack">${layerStack}</ol>
</div>

${groupsHtml}

<footer>Kaalvanta asset pipeline · ${new Date().toISOString()}</footer>

<script>
  const cards = [...document.querySelectorAll(".card")];
  const sections = [...document.querySelectorAll("[data-section]")];
  const search = document.getElementById("search");
  const filters = [...document.querySelectorAll(".filter")];
  let activeType = "all";

  function apply() {
    const query = search.value.trim().toLowerCase();
    for (const card of cards) {
      const matchType = activeType === "all" || card.dataset.type === activeType;
      const matchQuery =
        !query ||
        card.dataset.key.toLowerCase().includes(query) ||
        card.textContent.toLowerCase().includes(query);
      card.classList.toggle("hidden", !(matchType && matchQuery));
    }
    for (const section of sections) {
      const visible = section.querySelectorAll(".card:not(.hidden)").length;
      section.classList.toggle("hidden", visible === 0);
    }
  }

  for (const button of filters) {
    button.addEventListener("click", () => {
      activeType = button.dataset.filter;
      filters.forEach((item) => item.classList.toggle("active", item === button));
      apply();
    });
  }

  search.addEventListener("input", apply);
  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && document.activeElement !== search) {
      event.preventDefault();
      search.focus();
    }
  });

  for (const button of document.querySelectorAll(".copy")) {
    button.addEventListener("click", () => {
      navigator.clipboard?.writeText(button.dataset.copy).then(() => {
        const previous = button.textContent;
        button.textContent = "copied";
        setTimeout(() => (button.textContent = previous), 900);
      });
    });
  }
</script>
</body>
</html>
`;

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT, html);
console.log(`report written: ${path.relative(ROOT, OUT)}`);
console.log(`open: file:///${OUT.replaceAll("\\", "/")}`);
if (issues.length)
  console.log(`${issues.length} issue(s) flagged on the board`);
