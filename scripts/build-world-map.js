const fs = require("fs");
const path = require("path");
const iso = require("i18n-iso-countries");
const topojson = require("topojson-client");
const world = require("world-atlas/countries-110m.json");

const WIDTH = 1000;
const HEIGHT = 500;

function project(lon, lat) {
  return [
    ((lon + 180) / 360) * WIDTH,
    ((90 - lat) / 180) * HEIGHT
  ];
}

function ringToPath(ring) {
  if (!ring.length) return "";
  const [first, ...rest] = ring;
  const [x0, y0] = project(first[0], first[1]);
  let d = `M${x0.toFixed(2)},${y0.toFixed(2)}`;
  for (const [lon, lat] of rest) {
    const [x, y] = project(lon, lat);
    d += `L${x.toFixed(2)},${y.toFixed(2)}`;
  }
  return `${d}Z`;
}

function geometryToPaths(geometry) {
  if (geometry.type === "Polygon") {
    return geometry.coordinates.map(ringToPath);
  }
  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.flatMap(polygon => polygon.map(ringToPath));
  }
  return [];
}

const countries = topojson.feature(world, world.objects.countries);
const paths = [];

for (const feature of countries.features) {
  const id = feature.id || feature.properties?.name || "unknown";
  for (const d of geometryToPaths(feature.geometry)) {
    if (d) paths.push({ id: String(id), d });
  }
}

const isoNumeric = {};
for (const alpha2 of Object.keys(iso.getAlpha2Codes())) {
  const numeric = iso.alpha2ToNumeric(alpha2);
  if (numeric) isoNumeric[alpha2] = String(Number(numeric));
}

const out = `// Auto-generated from Natural Earth 110m via world-atlas. Run: node scripts/build-world-map.js
window.WORLD_MAP = {
  width: ${WIDTH},
  height: ${HEIGHT},
  paths: ${JSON.stringify(paths)},
  isoNumeric: ${JSON.stringify(isoNumeric)}
};
`;

const target = path.join(__dirname, "..", "public", "world-map-data.js");
fs.writeFileSync(target, out, "utf8");
console.log(`Wrote ${paths.length} paths to ${target}`);
