function getCountryCodeFromPath() {
  const match = location.pathname.match(/^\/country\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]).toUpperCase() : "";
}

const STATUS_TONE = {
  verified: "verified",
  disputed: "disputed",
  "pending-public": "pending"
};

const COLORS = { accent: "#6ee7c8", muted: "#6b7785" };

function monthKey(dateStr) {
  return String(dateStr || "").slice(0, 7);
}

function groupCount(events, keyFn) {
  const map = new Map();
  for (const event of events) {
    const key = keyFn(event);
    if (!key) continue;
    map.set(key, (map.get(key) || 0) + 1);
  }
  return map;
}

function renderStats(events, container) {
  const total = events.length;
  const verified = events.filter(e => e.status === "verified").length;
  const cities = new Set(events.map(e => `${e.city || e.region}`)).size;
  const lastUpdated = events
    .map(e => e.updatedAt || e.occurredAt)
    .sort()
    .slice(-1)[0];
  const pct = v => (total ? `${((v / total) * 100).toFixed(0)}%` : "—");

  container.innerHTML = `
    <div class="stat-cell"><span class="stat-cell-num">${total}</span><span class="stat-cell-label">Total records</span></div>
    <div class="stat-cell" data-tone="verified"><span class="stat-cell-num">${verified}</span><span class="stat-cell-label">Verified</span><span class="stat-cell-sub">${pct(verified)}</span></div>
    <div class="stat-cell"><span class="stat-cell-num">${cities}</span><span class="stat-cell-label">Cities</span></div>
    <div class="stat-cell"><span class="stat-cell-num" style="font-size:14px">${escapeHtml((lastUpdated || "—").slice(0, 10))}</span><span class="stat-cell-label">Last updated</span></div>
  `;
}

function barRows(entries, total, toneFn, labelFn) {
  if (!entries.length) return `<p class="muted">No data.</p>`;
  const max = Math.max(...entries.map(([, count]) => count), 1);
  return entries
    .map(([key, count]) => {
      const tone = toneFn ? toneFn(key) : "";
      const width = Math.round((count / max) * 100);
      return `
      <div class="bar-row">
        <span class="bar-label">${escapeHtml(labelFn ? labelFn(key) : key)}</span>
        <span class="bar-track"><span class="bar-fill" data-tone="${tone}" style="width:${width}%"></span></span>
        <span class="bar-value">${count}</span>
      </div>`;
    })
    .join("");
}

function monthColumns(events) {
  const byMonth = groupCount(events, e => monthKey(e.occurredAt));
  const keys = [...byMonth.keys()].sort();
  if (!keys.length) return `<p class="muted">No dated records.</p>`;
  const max = Math.max(...byMonth.values(), 1);
  return `
    <div class="month-chart">
      ${keys
        .map(key => {
          const count = byMonth.get(key);
          const height = Math.max(6, Math.round((count / max) * 100));
          return `
        <div class="month-col" title="${escapeHtml(key)}: ${count}">
          <span class="month-bar" style="height:${height}%"></span>
          <span class="month-tick">${escapeHtml(key.slice(2))}</span>
        </div>`;
        })
        .join("")}
    </div>`;
}

function renderTrends(events, container) {
  const byType = [...groupCount(events, e => e.type).entries()].sort((a, b) => b[1] - a[1]);
  const byStatus = [...groupCount(events, e => e.status).entries()].sort((a, b) => b[1] - a[1]);
  const total = events.length;

  container.innerHTML = `
    <div class="trend-card">
      <h3 class="trend-title">By month</h3>
      ${monthColumns(events)}
    </div>
    <div class="trend-card">
      <h3 class="trend-title">By type</h3>
      <div class="bar-list">${barRows(byType, total, null, k => TYPE_LABELS[k] || k)}</div>
    </div>
    <div class="trend-card">
      <h3 class="trend-title">By status</h3>
      <div class="bar-list">${barRows(byStatus, total, k => STATUS_TONE[k] || "", k => STATUS_LABELS[k] || k)}</div>
    </div>
  `;
}

function renderRecords(events, container, countryName) {
  if (!events.length) {
    container.innerHTML = `<p class="empty-records">No public records for ${escapeHtml(countryName)}.</p>`;
    return;
  }
  const sorted = [...events].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  container.innerHTML = sorted
    .map(
      event => `
    <a class="record-card record-card--link" href="/events/${encodeURIComponent(event.id)}">
      <h3 class="record-title">${escapeHtml(event.title)}</h3>
      <p class="record-meta">
        <span>${escapeHtml(event.city || event.region)}</span>
        <span class="meta-sep">·</span>
        <time>${escapeHtml(event.occurredAt)}</time>
      </p>
      <p class="record-summary">${escapeHtml(event.summary.slice(0, 120))}${event.summary.length > 120 ? "…" : ""}</p>
      <div class="record-badges">
        <span class="status-badge ${event.status}">${STATUS_LABELS[event.status] || event.status}</span>
        <span class="type-badge">${TYPE_LABELS[event.type] || event.type}</span>
      </div>
    </a>`
    )
    .join("");
}

function renderCountryMap(events) {
  const host = document.querySelector("#countryMapHost");
  if (!host || typeof L === "undefined") return;
  const cityEvents = events.filter(e => ["city", "city-approx"].includes(e.locationPrecision) && e.lat && e.lon);

  const map = L.map(host, {
    center: cityEvents.length ? [cityEvents[0].lat, cityEvents[0].lon] : [20, 10],
    zoom: 4,
    minZoom: 2,
    maxZoom: 12,
    zoomControl: true,
    attributionControl: true
  });

  L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
    subdomains: "abcd",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>',
    maxZoom: 19
  }).addTo(map);

  cityEvents.forEach(event => {
    const verified = event.status === "verified";
    L.circleMarker([event.lat, event.lon], {
      radius: 5 + Math.min(1, (event.humanImpactIndex || 0) / 100) * 5,
      color: verified ? "#bdfaea" : COLORS.muted,
      weight: 1.5,
      fillColor: COLORS.accent,
      fillOpacity: verified ? 0.9 : 0.12,
      className: "gho-marker"
    })
      .bindPopup(`<div class="map-popup"><strong>${escapeHtml(event.title)}</strong><div class="map-popup-meta">${escapeHtml(event.city || event.region)}</div></div>`, { closeButton: false })
      .addTo(map);
  });

  if (cityEvents.length > 1) {
    const bounds = L.latLngBounds(cityEvents.map(e => [e.lat, e.lon]));
    if (bounds.isValid()) map.fitBounds(bounds.pad(0.4), { maxZoom: 9 });
  }

  const resize = () => map.invalidateSize({ animate: false, pan: false });
  resize();
  requestAnimationFrame(() => {
    resize();
    requestAnimationFrame(resize);
  });
  window.setTimeout(resize, 100);

  if (typeof ResizeObserver !== "undefined") {
    const container = document.querySelector("#countryMap");
    if (container) new ResizeObserver(resize).observe(container);
  }
}

async function loadCountryPage() {
  const code = getCountryCodeFromPath();
  const titleEl = document.querySelector("#countryTitle");
  const leadEl = document.querySelector("#countryLead");

  if (!code) {
    titleEl.textContent = "Country not found";
    return;
  }

  try {
    const [events, countries] = await Promise.all([
      api(`/api/events?country=${encodeURIComponent(code)}`),
      api("/api/countries")
    ]);
    const country = countries.find(item => item.code === code);
    const name = country?.name || code;

    document.title = `${name} · Country archive · Global Harm Observatory`;
    titleEl.textContent = name;
    leadEl.textContent = `${events.length} public record${events.length === 1 ? "" : "s"} · code ${code}`;

    renderStats(events, document.querySelector("#countryStats"));
    renderCountryMap(events);
    renderTrends(events, document.querySelector("#trendGrid"));
    renderRecords(events, document.querySelector("#countryRecords"), name);

    document.querySelector("#coverageNote").textContent =
      "Location is shown at city level. Sparse data may reflect limited reporting coverage rather than absence of events.";
  } catch (error) {
    titleEl.textContent = "Unable to load country archive";
    leadEl.textContent = error.message;
  }
}

loadCountryPage();
