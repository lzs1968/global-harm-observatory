const assert = require("node:assert/strict");
const test = require("node:test");
const { resolveCityCoordinates, enrichEventLocation } = require("../src/geocode");

test("resolveCityCoordinates returns city-level coordinates", () => {
  const berlin = resolveCityCoordinates("DE", "Berlin");
  assert.ok(berlin);
  assert.equal(berlin.city, "Berlin");
  assert.equal(berlin.locationPrecision, "city");
  assert.ok(Math.abs(berlin.lat - 52.52) < 0.1);

  const la = resolveCityCoordinates("US", "Los Angeles");
  assert.ok(la);
  assert.ok(Math.abs(la.lat - 34.05) < 0.1);
});

test("enrichEventLocation normalizes events to city precision", () => {
  const enriched = enrichEventLocation(
    {
      countryCode: "NG",
      city: "Kaduna",
      region: "Kaduna",
      lat: 0,
      lon: 0,
      locationPrecision: "region"
    },
    new Map([["NG", { code: "NG", name: "尼日利亚", lat: 9.1, lon: 7.5 }]])
  );

  assert.equal(enriched.locationPrecision, "city");
  assert.ok(enriched.lat > 10 && enriched.lat < 11);
  assert.ok(enriched.lon > 7 && enriched.lon < 8);
});
