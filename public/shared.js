const TYPE_LABELS = {
  "public-space-violence": "Public-space violence",
  "civilian-harm": "Civilian harm",
  "institutional-harm": "Institutional harm",
  "collective-violence": "Collective violence"
};

const STATUS_LABELS = {
  verified: "Verified",
  disputed: "Sources conflict",
  "pending-public": "Pending evidence"
};

const PRECISION_LABELS = {
  city: "City-level",
  "city-approx": "City (approx.)",
  "country-capital-fallback": "Capital (approx.)",
  "country-fallback": "Country-level"
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function api(path) {
  const response = await fetch(path, {
    headers: { "content-type": "application/json" }
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.message || payload.error || "Request failed");
  }
  return payload;
}
