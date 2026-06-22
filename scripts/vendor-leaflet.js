#!/usr/bin/env node
/**
 * Copy Leaflet assets into public/vendor/ after npm install.
 * Keeps the browser independent of node_modules paths.
 */
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const leafletDist = path.join(root, "node_modules", "leaflet", "dist");
const heatFile = path.join(root, "node_modules", "leaflet.heat", "dist", "leaflet-heat.js");
const vendorLeaflet = path.join(root, "public", "vendor", "leaflet");
const vendorHeat = path.join(root, "public", "vendor", "leaflet-heat.js");

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

if (!fs.existsSync(leafletDist)) {
  console.warn("[vendor-leaflet] leaflet not installed; skip");
  process.exit(0);
}

copyDir(leafletDist, vendorLeaflet);
if (fs.existsSync(heatFile)) fs.copyFileSync(heatFile, vendorHeat);
console.log("[vendor-leaflet] synced public/vendor/leaflet");
