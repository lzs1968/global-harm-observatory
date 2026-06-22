const fs = require("node:fs");
const path = require("node:path");

const DATA_DIR = path.resolve(__dirname, "..", "data");
let cityIndexCache = null;

function readCityIndex() {
  if (cityIndexCache) return cityIndexCache;
  const file = path.join(DATA_DIR, "city-index.json");
  cityIndexCache = JSON.parse(fs.readFileSync(file, "utf8"));
  return cityIndexCache;
}

function normalizeToken(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function cityKey(countryCode, cityName) {
  return `${String(countryCode || "").toUpperCase()}|${normalizeToken(cityName)}`;
}

function resolveCityCoordinates(countryCode, locationText, regionText = "") {
  const index = readCityIndex();
  const country = String(countryCode || "").toUpperCase();
  const candidates = [locationText, regionText]
    .map(normalizeToken)
    .filter(Boolean);

  for (const name of candidates) {
    const hit = index[cityKey(country, name)];
    if (hit) return { ...hit, locationPrecision: "city" };
  }

  for (const name of candidates) {
    const prefix = `${country}|`;
    for (const [key, value] of Object.entries(index)) {
      if (!key.startsWith(prefix)) continue;
      const indexedName = key.slice(prefix.length);
      if (indexedName.includes(name) || name.includes(indexedName)) {
        return { ...value, locationPrecision: "city" };
      }
    }
  }

  const capital = index[`${country}|__capital__`];
  if (capital) {
    return { ...capital, locationPrecision: "country-capital-fallback" };
  }

  return null;
}

function enrichEventLocation(event, countriesByCode = new Map()) {
  const country = countriesByCode.get(event.countryCode);
  const resolved =
    resolveCityCoordinates(event.countryCode, event.city, event.region) ||
    resolveCityCoordinates(event.countryCode, event.region, event.city);

  const hasCoords = Number.isFinite(event.lat) && Number.isFinite(event.lon) && event.lat && event.lon;
  const precision = String(event.locationPrecision || "").toLowerCase();

  if (resolved) {
    return {
      ...event,
      city: resolved.city || event.city || event.region,
      region: resolved.region || event.region || country?.region || "",
      lat: resolved.lat,
      lon: resolved.lon,
      locationPrecision: resolved.locationPrecision === "country-capital-fallback"
        ? "city-approx"
        : "city"
    };
  }

  if (hasCoords && (precision === "city" || precision === "city-approx")) {
    return {
      ...event,
      city: event.city || event.region || "未知城市",
      locationPrecision: precision === "city-approx" ? "city-approx" : "city"
    };
  }

  if (hasCoords) {
    return {
      ...event,
      city: event.city || event.region || "未知城市",
      locationPrecision: "city-approx"
    };
  }

  return {
    ...event,
    city: event.city || event.region || country?.name || event.countryCode,
    lat: country?.lat ?? 0,
    lon: country?.lon ?? 0,
    locationPrecision: "country-fallback"
  };
}

module.exports = {
  readCityIndex,
  normalizeToken,
  cityKey,
  resolveCityCoordinates,
  enrichEventLocation
};
