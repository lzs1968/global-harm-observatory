const state = {
  countries: [],
  events: [],
  selectedCountryCode: "",
  activeEventId: "",
  sortMode: "newest",
  map: null,
  baseLayer: null,
  heatLayer: null,
  markerLayer: null,
  focusLayer: null,
  showHeatLayer: true,
  loading: false,
  panelView: "records",
  timelineMonths: [],
  timelineCounts: new Map(),
  timelineInited: false
};

const HEAT_GRADIENT = {
  0.0: "#1e3a5f",
  0.25: "#2b6cb0",
  0.42: "#4fd1c5",
  0.58: "#ecc94b",
  0.72: "#ed8936",
  0.88: "#c05621",
  1.0: "#9b2c2c"
};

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

const STATUS_SHORT = {
  verified: "Verified",
  disputed: "Conflict",
  "pending-public": "Pending"
};

const PRECISION_LABELS = {
  city: "City-level",
  "city-approx": "City (approx.)",
  "country-capital-fallback": "Capital (approx.)",
  "country-fallback": "Country-level"
};

const COLORS = {
  accent: "#6ee7c8",
  ink: "#f3f6f9",
  muted: "#6b7785"
};

const qs = selector => document.querySelector(selector);
const qsa = selector => document.querySelectorAll(selector);

function groupCount(events, keyFn) {
  const map = new Map();
  for (const event of events) {
    const key = keyFn(event);
    if (!key) continue;
    map.set(key, (map.get(key) || 0) + 1);
  }
  return map;
}

function monthsBetween(minMonth, maxMonth) {
  const months = [];
  if (!minMonth || !maxMonth) return months;
  let [y, m] = minMonth.split("-").map(Number);
  const [maxY, maxM] = maxMonth.split("-").map(Number);
  while (y < maxY || (y === maxY && m <= maxM)) {
    months.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return months;
}

function lastDayOfMonth(month) {
  const [y, m] = month.split("-").map(Number);
  const day = new Date(y, m, 0).getDate();
  return `${month}-${String(day).padStart(2, "0")}`;
}

function heatLayerEnabled() {
  const toggle = qs("#heatLayerToggle");
  return toggle ? toggle.checked : state.showHeatLayer;
}

function cityLevelEvents() {
  return state.events.filter(event =>
    ["city", "city-approx"].includes(event.locationPrecision)
  );
}

function heatSettingsForZoom(zoom) {
  return {
    radius: Math.max(6, Math.round(5 + zoom * 1.4)),
    blur: Math.max(4, Math.round(4 + zoom * 1.0))
  };
}

function buildHeatPoints() {
  const events = cityLevelEvents();
  if (!events.length) return [];
  const maxImpact = Math.max(...events.map(event => event.humanImpactIndex), 1);
  return events.map(event => {
    const weight = 0.25 + (event.humanImpactIndex / maxImpact) * 0.75;
    return [event.lat, event.lon, weight];
  });
}

function refreshHeatLayer() {
  if (!state.map) return;
  if (typeof L.heatLayer !== "function") {
    console.warn("leaflet-heat not loaded; heat layer skipped");
    return;
  }
  const enabled = heatLayerEnabled();
  state.showHeatLayer = enabled;
  localStorage.setItem("gho-heat-layer", enabled ? "1" : "0");
  qs("#heatLegend")?.classList.toggle("is-hidden", !enabled);

  if (state.heatLayer && state.map.hasLayer(state.heatLayer)) {
    state.map.removeLayer(state.heatLayer);
  }

  if (!enabled) return;

  const zoom = state.map.getZoom();
  const { radius, blur } = heatSettingsForZoom(zoom);
  state.heatLayer = L.heatLayer(buildHeatPoints(), {
    radius,
    blur,
    minOpacity: 0.35,
    maxZoom: 18,
    max: 1,
    gradient: HEAT_GRADIENT
  });
  state.heatLayer.addTo(state.map);
}

function markerStyleFor(event) {
  const verified = event.status === "verified";
  const impact = Math.max(0, Math.min(1, (event.humanImpactIndex || 0) / 100));
  const radius = 4 + impact * 5;
  return {
    radius,
    weight: verified ? 1.5 : 1.5,
    color: verified ? "#bdfaea" : COLORS.muted,
    fillColor: COLORS.accent,
    fillOpacity: verified ? 0.9 : 0.12,
    className: "gho-marker"
  };
}

function renderMarkers() {
  if (!state.map) return;
  if (!state.markerLayer) {
    state.markerLayer = L.layerGroup().addTo(state.map);
  }
  state.markerLayer.clearLayers();

  cityLevelEvents().forEach(event => {
    const marker = L.circleMarker([event.lat, event.lon], markerStyleFor(event));
    marker.bindPopup(
      `<div class="map-popup">
        <strong>${escapeHtml(event.title)}</strong>
        <div class="map-popup-meta">${escapeHtml(event.city || event.region)} · ${escapeHtml(STATUS_SHORT[event.status] || event.status)}</div>
        <button type="button" data-open-event="${escapeHtml(event.id)}">Open archive →</button>
      </div>`,
      { closeButton: false, offset: [0, -2] }
    );
    marker.on("click", () => focusMapOnEvent(event, { skipFly: true }));
    state.markerLayer.addLayer(marker);
  });
}

function clearFocusMarker() {
  if (state.focusLayer && state.map) {
    state.map.removeLayer(state.focusLayer);
    state.focusLayer = null;
  }
}

function focusMapOnEvent(event, { animate = true, skipFly = false } = {}) {
  if (!state.map || !event?.lat || !event?.lon) return;

  state.activeEventId = event.id;
  qsa(".record-card").forEach(card => {
    card.classList.toggle("is-active", card.dataset.eventId === event.id);
  });
  const activeCard = qs(`.record-card[data-event-id="${cssEscape(event.id)}"]`);
  activeCard?.scrollIntoView({ block: "nearest", behavior: "smooth" });

  clearFocusMarker();
  state.focusLayer = L.circleMarker([event.lat, event.lon], {
    radius: 11,
    color: COLORS.accent,
    weight: 2,
    fillColor: COLORS.accent,
    fillOpacity: 0.15,
    className: "gho-marker"
  }).addTo(state.map);

  if (!skipFly) {
    state.map.flyTo([event.lat, event.lon], Math.max(state.map.getZoom(), 9), {
      animate,
      duration: 0.65
    });
  }

  const city = event.city || event.region || "";
  qs("#mapStatusText").textContent = `${city} · ${countryName(event.countryCode)}`;
}

function cssEscape(value) {
  return String(value).replace(/["\\]/g, "\\$&");
}

function fitMapToCityEvents() {
  if (!state.map) return;
  const code = state.selectedCountryCode || qs("#countryFilter")?.value;
  const events = cityLevelEvents().filter(event => !code || event.countryCode === code);
  clearFocusMarker();
  state.activeEventId = "";

  if (!events.length) {
    qs("#mapStatusText").textContent = "No city-level coordinates for current filter";
    return;
  }

  if (events.length === 1) {
    focusMapOnEvent(events[0], { animate: false });
    return;
  }

  const bounds = L.latLngBounds(events.map(event => [event.lat, event.lon]));
  if (!bounds.isValid()) return;

  state.map.fitBounds(bounds.pad(0.35), {
    padding: [44, 44],
    maxZoom: code ? 10 : 5,
    duration: 0.7
  });
  qs("#mapStatusText").textContent = `${events.length} city-level records`;
}

function scheduleMapResize() {
  if (!state.map) return;
  state.map.invalidateSize({ animate: false, pan: false });
}

let mapResizeObserver = null;

function bindMapResizeObserver() {
  const host = qs("#worldMap");
  if (!host || mapResizeObserver || typeof ResizeObserver === "undefined") return;
  mapResizeObserver = new ResizeObserver(() => scheduleMapResize());
  mapResizeObserver.observe(host);
}

function initLeafletMap() {
  const host = qs("#leafletMap");
  if (!host || state.map || typeof L === "undefined") return;

  const saved = localStorage.getItem("gho-heat-layer");
  const toggle = qs("#heatLayerToggle");
  if (toggle && saved !== null) toggle.checked = saved === "1";

  state.map = L.map(host, {
    center: [20, 10],
    zoom: 2,
    minZoom: 2,
    maxZoom: 16,
    worldCopyJump: true,
    zoomControl: true,
    attributionControl: true
  });

  state.baseLayer = L.tileLayer(
    "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    {
      subdomains: "abcd",
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>',
      maxZoom: 19
    }
  ).addTo(state.map);

  state.map.on("zoomend", () => refreshHeatLayer());
  state.baseLayer.on("load", () => scheduleMapResize());

  state.map.on("popupopen", popupEvent => {
    const button = popupEvent.popup?.getElement()?.querySelector("[data-open-event]");
    button?.addEventListener("click", () => {
      const id = button.getAttribute("data-open-event");
      state.map.closePopup();
      showEvent(id).catch(showLoadError);
    });
  });

  refreshHeatLayer();
  scheduleMapResize();
  requestAnimationFrame(() => {
    scheduleMapResize();
    requestAnimationFrame(scheduleMapResize);
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function countryName(code) {
  return state.countries.find(country => country.code === code)?.name || code;
}

function eventPagePath(id) {
  return `/events/${encodeURIComponent(id)}`;
}

function copyShareLink(id, button) {
  const url = `${location.origin}${eventPagePath(id)}`;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(url).then(() => {
      if (button) {
        const original = button.textContent;
        button.textContent = "Copied ✓";
        setTimeout(() => (button.textContent = original), 1600);
      }
    }).catch(() => {});
  }
}

function buildQuery() {
  const params = new URLSearchParams();
  const q = qs("#searchInput").value.trim();
  const type = qs("#typeFilter").value;
  const status = qs("#statusFilter").value;
  const country = qs("#countryFilter").value;
  const from = qs("#dateFrom")?.value;
  const to = qs("#dateTo")?.value;
  if (q) params.set("q", q);
  if (type) params.set("type", type);
  if (status) params.set("status", status);
  if (country) params.set("country", country);
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  return params.toString();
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

function setLoading(loading) {
  state.loading = loading;
  const overlay = qs("#mapLoading");
  const shell = qs(".app-shell");
  if (overlay) {
    overlay.classList.toggle("is-visible", loading);
    overlay.hidden = !loading;
    overlay.setAttribute("aria-hidden", loading ? "false" : "true");
  }
  if (shell) shell.classList.toggle("is-loading", loading);
  if (loading) renderSkeletons();
  if (!loading && state.map) {
    scheduleMapResize();
  }
}

function renderSkeletons() {
  if (state.panelView === "records") {
    const list = qs("#eventTable");
    if (list && !list.querySelector(".skel-card")) {
      list.innerHTML = Array.from({ length: 4 })
        .map(() => `<div class="skeleton skel-card" aria-hidden="true"></div>`)
        .join("");
    }
  }
  const bar = qs("#statBar");
  if (bar && !bar.children.length) {
    bar.innerHTML = Array.from({ length: 4 })
      .map(
        () => `<div class="stat-cell is-skeleton"><span class="stat-cell-num">00</span><span class="stat-cell-label">loading</span></div>`
      )
      .join("");
  }
}

function sortedEvents() {
  const events = [...state.events];
  if (state.sortMode === "oldest") {
    return events.sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  }
  if (state.sortMode === "impact") {
    return events.sort((a, b) => (b.humanImpactIndex || 0) - (a.humanImpactIndex || 0));
  }
  return events.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

async function loadData() {
  setLoading(true);
  try {
    const query = buildQuery();
    const suffix = query ? `?${query}` : "";
    const [countries, events] = await Promise.all([
      api(`/api/countries${suffix}`),
      api(`/api/events${suffix}`)
    ]);
    state.countries = countries;
    state.events = events;
    fillCountryFilter();
    render();
    handleDeepLink();
  } finally {
    setLoading(false);
  }
}

function fillCountryFilter() {
  const filter = qs("#countryFilter");
  const selected = filter.value;
  if (filter.options.length <= 1) {
    const options = state.countries
      .map(country => `<option value="${country.code}">${escapeHtml(country.name)}</option>`)
      .join("");
    filter.insertAdjacentHTML("beforeend", options);
  }
  filter.value = selected;
}

function render() {
  renderMap();
  renderStatBar();
  renderEventRecords();
  renderTrendsPanel();
  updateCountryArchiveLink();
}

function setPanelView(view) {
  state.panelView = view;
  qsa(".panel-tab").forEach(tab => {
    const active = tab.dataset.view === view;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", active ? "true" : "false");
  });
  const isRecords = view === "records";
  qs("#eventTable").hidden = !isRecords;
  qs("#trendsView").hidden = isRecords;
  qs("#recordsHint").style.display = isRecords ? "" : "none";
  qs("#sortSelect").style.display = isRecords ? "" : "none";
}

function barRow(label, count, max, tone = "", href = "") {
  const width = Math.round((count / Math.max(max, 1)) * 100);
  const inner = `
      <span class="bar-label">${escapeHtml(label)}</span>
      <span class="bar-track"><span class="bar-fill" data-tone="${tone}" style="width:${width}%"></span></span>
      <span class="bar-value">${count}</span>`;
  return href
    ? `<a class="bar-row" href="${escapeHtml(href)}">${inner}</a>`
    : `<div class="bar-row">${inner}</div>`;
}

function renderTrendsPanel() {
  const view = qs("#trendsView");
  if (!view) return;
  const events = state.events;
  if (!events.length) {
    view.innerHTML = `<p class="empty-records">No data for current filters.</p>`;
    return;
  }

  const byCountry = [...groupCount(events, e => e.countryCode).entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const byType = [...groupCount(events, e => e.type).entries()].sort((a, b) => b[1] - a[1]);
  const byStatus = [...groupCount(events, e => e.status).entries()].sort((a, b) => b[1] - a[1]);

  const statusTone = { verified: "verified", disputed: "disputed", "pending-public": "pending" };
  const maxC = Math.max(...byCountry.map(([, c]) => c), 1);
  const maxT = Math.max(...byType.map(([, c]) => c), 1);
  const maxS = Math.max(...byStatus.map(([, c]) => c), 1);

  view.innerHTML = `
    <div class="trend-block">
      <h3>Top countries</h3>
      <div class="bar-list">${byCountry
        .map(([code, count]) => barRow(countryName(code), count, maxC, "", `/country/${encodeURIComponent(code)}`))
        .join("")}</div>
    </div>
    <div class="trend-block">
      <h3>By type</h3>
      <div class="bar-list">${byType
        .map(([type, count]) => barRow(TYPE_LABELS[type] || type, count, maxT))
        .join("")}</div>
    </div>
    <div class="trend-block">
      <h3>By status</h3>
      <div class="bar-list">${byStatus
        .map(([status, count]) => barRow(STATUS_LABELS[status] || status, count, maxS, statusTone[status] || ""))
        .join("")}</div>
    </div>
  `;
}

function updateCountryArchiveLink() {
  const link = qs("#countryArchiveLink");
  if (!link) return;
  const code = qs("#countryFilter")?.value;
  if (code) {
    link.href = `/country/${encodeURIComponent(code)}`;
    link.textContent = `View ${countryName(code)} archive →`;
    link.hidden = false;
  } else {
    link.hidden = true;
  }
}

function renderMap() {
  if (!state.map) initLeafletMap();
  if (!state.map) return;
  refreshHeatLayer();
  renderMarkers();
  fitMapToCityEvents();
  scheduleMapResize();
}

function renderStatBar() {
  const bar = qs("#statBar");
  if (!bar) return;
  const total = state.events.length;
  const count = status => state.events.filter(event => event.status === status).length;
  const pct = value => (total ? `${((value / total) * 100).toFixed(1)}%` : "—");
  const verified = count("verified");
  const disputed = count("disputed");
  const pending = count("pending-public");

  bar.innerHTML = `
    <div class="stat-cell">
      <span class="stat-cell-num">${total}</span>
      <span class="stat-cell-label">Total records</span>
    </div>
    <div class="stat-cell" data-tone="verified">
      <span class="stat-cell-num">${verified}</span>
      <span class="stat-cell-label">Verified</span>
      <span class="stat-cell-sub">${pct(verified)}</span>
    </div>
    <div class="stat-cell" data-tone="disputed">
      <span class="stat-cell-num">${disputed}</span>
      <span class="stat-cell-label">Sources conflict</span>
      <span class="stat-cell-sub">${pct(disputed)}</span>
    </div>
    <div class="stat-cell" data-tone="pending">
      <span class="stat-cell-num">${pending}</span>
      <span class="stat-cell-label">Pending evidence</span>
      <span class="stat-cell-sub">${pct(pending)}</span>
    </div>
  `;
}

function renderEventRecords() {
  const list = qs("#eventTable");
  const count = state.events.length;
  qs("#eventCountLabel").textContent = count ? String(count) : "0";
  qs("#recordsHint").textContent = count
    ? "Click to locate · double-click to open"
    : "Adjust filters to view records";

  if (!count) {
    list.innerHTML = `<p class="empty-records">No public records match the current filters.</p>`;
    return;
  }

  list.innerHTML = sortedEvents()
    .map(event => {
      const active = event.id === state.activeEventId ? " is-active" : "";
      return `
    <article class="record-card${active}" role="listitem" tabindex="0" data-event-id="${escapeHtml(event.id)}" aria-label="${escapeHtml(event.title)}">
      <h3 class="record-title">${escapeHtml(event.title)}</h3>
      <p class="record-meta">
        <span>${escapeHtml(event.city || event.region)}</span>
        <span class="meta-sep">·</span>
        <span>${escapeHtml(countryName(event.countryCode))}</span>
        <span class="meta-sep">·</span>
        <time>${escapeHtml(event.occurredAt)}</time>
      </p>
      <p class="record-summary">${escapeHtml(event.summary.slice(0, 104))}${event.summary.length > 104 ? "…" : ""}</p>
      <div class="record-badges">
        <span class="status-badge ${event.status}">${STATUS_LABELS[event.status] || event.status}</span>
        <span class="type-badge">${TYPE_LABELS[event.type] || event.type}</span>
      </div>
    </article>
  `;
    })
    .join("");

  bindRecordCardInteractions(list);
}

function bindRecordCardInteractions(list) {
  let clickTimer = null;

  list.querySelectorAll(".record-card").forEach(card => {
    const item = () => state.events.find(row => row.id === card.dataset.eventId);

    card.addEventListener("click", () => {
      const event = item();
      if (!event) return;
      if (clickTimer) clearTimeout(clickTimer);
      clickTimer = window.setTimeout(() => {
        clickTimer = null;
        focusMapOnEvent(event);
      }, 220);
    });

    card.addEventListener("dblclick", () => {
      const event = item();
      if (!event) return;
      if (clickTimer) {
        clearTimeout(clickTimer);
        clickTimer = null;
      }
      showEvent(event.id).catch(showLoadError);
    });

    card.addEventListener("keydown", keyEvent => {
      if (keyEvent.key !== "Enter" && keyEvent.key !== " ") return;
      keyEvent.preventDefault();
      const event = item();
      if (event) showEvent(event.id).catch(showLoadError);
    });
  });
}

function handleDeepLink() {
  const queryId = new URLSearchParams(location.search).get("event");
  if (!queryId) return;
  const id = decodeURIComponent(queryId);
  const item = state.events.find(row => row.id === id);
  if (!item) return;
  focusMapOnEvent(item);
  showEvent(id, { skipHistory: true }).catch(showLoadError);
}

function timelineHtml(event) {
  const rows = [];
  if (event.occurredAt) rows.push(["Occurred", event.occurredAt, false]);
  if (event.createdAt) rows.push(["First indexed", event.createdAt.slice(0, 10), false]);
  if (event.updatedAt) rows.push(["Last updated", event.updatedAt.slice(0, 10), true]);
  if (!rows.length) return "";
  return `
    <section class="dialog-section">
      <h2>Timeline</h2>
      <ul class="timeline">
        ${rows
          .map(
            ([label, time, now]) => `
          <li class="tl-item${now ? " is-now" : ""}">
            <span class="tl-time">${escapeHtml(time)}</span>
            <p class="tl-text">${escapeHtml(label)}</p>
          </li>`
          )
          .join("")}
      </ul>
    </section>
  `;
}

function evidenceChainHtml(event) {
  const sources = event.sources || [];
  if (!sources.length) {
    return `<div class="source-list"><div class="source-item"><span class="muted">No public source links available.</span></div></div>`;
  }
  return `
    <div class="source-list">
      ${sources
        .map(
          source => `
        <div class="source-item">
          <div class="source-row-top">
            <strong>${escapeHtml(source.name)}</strong>
            ${source.tier ? `<span class="tier-badge" data-tier="${escapeHtml(source.tier)}">Tier ${escapeHtml(source.tier)}</span>` : ""}
            <span class="source-type">${escapeHtml(source.type || "source")}${source.language ? ` · ${escapeHtml(source.language)}` : ""}</span>
          </div>
          ${source.url ? `<a href="${escapeHtml(source.url)}" target="_blank" rel="noreferrer">${escapeHtml(source.url)}</a>` : ""}
        </div>`
        )
        .join("")}
    </div>
  `;
}

function dossierHtml(event, id, sharePath) {
  const casualties = `${event.casualtiesMin ?? 0}–${event.casualtiesMax ?? 0}`;
  const injuries = `${event.injuriesMin ?? 0}–${event.injuriesMax ?? 0}`;
  return `
    <span class="archive-id">${escapeHtml(event.id)}</span>
    <header class="dialog-header">
      <h1>${escapeHtml(event.title)}</h1>
      <p class="dialog-lead">
        ${escapeHtml(event.city || event.region)} · ${escapeHtml(countryName(event.countryCode))} · ${escapeHtml(event.occurredAt)}
      </p>
    </header>
    <div class="dialog-badges">
      <span class="status-badge ${event.status}">${STATUS_LABELS[event.status] || event.status}</span>
      <span class="type-badge">${TYPE_LABELS[event.type] || event.type}</span>
      <span class="precision-badge">${escapeHtml(PRECISION_LABELS[event.locationPrecision] || event.locationPrecision)}</span>
    </div>
    <div class="dialog-body">
      <p>${escapeHtml(event.summary)}</p>
    </div>
    <dl class="stat-grid">
      <div><dt>Casualties</dt><dd>${escapeHtml(casualties)}</dd></div>
      <div><dt>Injuries</dt><dd>${escapeHtml(injuries)}</dd></div>
      <div><dt>Sources</dt><dd>${event.sourceCount ?? (event.sources || []).length}</dd></div>
      <div><dt>Impact index</dt><dd>${event.humanImpactIndex ?? "—"}</dd></div>
      <div><dt>Confidence</dt><dd>${event.confidenceScore ?? "—"}</dd></div>
      <div><dt>Precision</dt><dd style="font-size:13px">${escapeHtml(PRECISION_LABELS[event.locationPrecision] || event.locationPrecision)}</dd></div>
    </dl>
    <section class="dialog-section">
      <h2>Evidence chain</h2>
      ${evidenceChainHtml(event)}
    </section>
    ${timelineHtml(event)}
    <div class="safety-note">
      <span>Location shown at city level. This public archive contains no graphic imagery or identifiable victim information.</span>
    </div>
    <div class="dialog-footnote">
      <button type="button" class="text-button" id="copyShareLink">Copy share link</button>
      <span class="meta-sep">·</span>
      <a class="text-button" href="/country/${escapeHtml(event.countryCode)}">${escapeHtml(countryName(event.countryCode))} archive</a>
      <span class="meta-sep">·</span>
      <a class="text-button" href="${escapeHtml(sharePath)}" target="_blank" rel="noreferrer">Standalone page ↗</a>
    </div>
  `;
}

async function showEvent(id, { skipHistory = false } = {}) {
  const event = await api(`/api/events/${encodeURIComponent(id)}`);
  focusMapOnEvent(event, { skipFly: true });
  const sharePath = eventPagePath(id);
  if (!skipHistory && location.pathname !== sharePath) {
    history.pushState({ eventId: id }, "", sharePath);
  }
  const content = qs("#eventDialogContent");
  content.innerHTML = dossierHtml(event, id, sharePath);
  qs("#copyShareLink")?.addEventListener("click", evt => copyShareLink(id, evt.currentTarget));
  const dialog = qs("#eventDialog");
  if (!dialog.open) dialog.showModal();
}

async function initTimeline() {
  if (state.timelineInited) return;
  let all;
  try {
    all = await api("/api/events");
  } catch {
    return;
  }
  const dated = all.filter(e => e.occurredAt);
  if (!dated.length) return;
  const counts = groupCount(dated, e => e.occurredAt.slice(0, 7));
  const keys = [...counts.keys()].sort();
  const months = monthsBetween(keys[0], keys[keys.length - 1]);
  if (!months.length) return;

  state.timelineMonths = months;
  state.timelineCounts = counts;
  state.timelineInited = true;

  const start = qs("#timeStart");
  const end = qs("#timeEnd");
  const max = months.length - 1;
  [start, end].forEach(input => {
    input.min = "0";
    input.max = String(max);
  });
  start.value = "0";
  end.value = String(max);

  renderTimelineHist();
  updateTimelineUI();
  qs("#timeline").hidden = false;
}

function renderTimelineHist() {
  const host = qs("#timelineHist");
  if (!host) return;
  const max = Math.max(...state.timelineMonths.map(m => state.timelineCounts.get(m) || 0), 1);
  host.innerHTML = state.timelineMonths
    .map(month => {
      const count = state.timelineCounts.get(month) || 0;
      const height = count ? Math.max(12, Math.round((count / max) * 100)) : 4;
      return `<span class="th-bar" data-month="${month}" style="height:${height}%" title="${month}: ${count}"></span>`;
    })
    .join("");
}

function updateTimelineUI() {
  const months = state.timelineMonths;
  if (!months.length) return;
  let s = Number(qs("#timeStart").value);
  let e = Number(qs("#timeEnd").value);
  if (s > e) [s, e] = [e, s];
  const max = months.length - 1;

  const window = qs("#timelineWindow");
  if (window) {
    const left = max ? (s / max) * 100 : 0;
    const width = max ? ((e - s) / max) * 100 : 100;
    window.style.left = `${left}%`;
    window.style.width = `${width}%`;
  }

  qsa("#timelineHist .th-bar").forEach((bar, index) => {
    bar.classList.toggle("in-range", index >= s && index <= e);
  });

  const label = qs("#timelineRange");
  if (label) {
    label.textContent = s === 0 && e === max ? "All time" : `${months[s]} → ${months[e]}`;
  }
}

function applyTimelineFilter() {
  const months = state.timelineMonths;
  let s = Number(qs("#timeStart").value);
  let e = Number(qs("#timeEnd").value);
  if (s > e) [s, e] = [e, s];
  const max = months.length - 1;
  if (s === 0 && e === max) {
    qs("#dateFrom").value = "";
    qs("#dateTo").value = "";
  } else {
    qs("#dateFrom").value = `${months[s]}-01`;
    qs("#dateTo").value = lastDayOfMonth(months[e]);
  }
  loadData().catch(showLoadError);
}

function bindEvents() {
  ["#searchInput", "#typeFilter", "#statusFilter", "#countryFilter", "#dateFrom", "#dateTo"].forEach(
    selector => {
      const node = qs(selector);
      if (!node) return;
      node.addEventListener("input", () => {
        if (selector === "#countryFilter") {
          state.selectedCountryCode = qs(selector).value;
        }
        loadData().catch(showLoadError);
      });
    }
  );

  qs("#sortSelect")?.addEventListener("change", evt => {
    state.sortMode = evt.target.value;
    renderEventRecords();
  });

  qsa(".panel-tab").forEach(tab => {
    tab.addEventListener("click", () => setPanelView(tab.dataset.view));
  });

  ["#timeStart", "#timeEnd"].forEach(selector => {
    const node = qs(selector);
    if (!node) return;
    node.addEventListener("input", updateTimelineUI);
    node.addEventListener("change", applyTimelineFilter);
  });

  qs("#timelineReset")?.addEventListener("click", () => {
    const max = state.timelineMonths.length - 1;
    qs("#timeStart").value = "0";
    qs("#timeEnd").value = String(max);
    updateTimelineUI();
    applyTimelineFilter();
  });

  qs("#resetFilters")?.addEventListener("click", () => {
    ["#searchInput", "#typeFilter", "#statusFilter", "#countryFilter", "#dateFrom", "#dateTo"].forEach(
      selector => {
        const node = qs(selector);
        if (node) node.value = "";
      }
    );
    state.selectedCountryCode = "";
    loadData().catch(showLoadError);
  });

  qs("#refreshButton")?.addEventListener("click", () => loadData().catch(showLoadError));
  qs("#heatLayerToggle")?.addEventListener("change", refreshHeatLayer);
  qs("#closeDialog")?.addEventListener("click", () => {
    qs("#eventDialog").close();
    if (location.pathname.startsWith("/events/")) {
      history.pushState({}, "", "/");
    }
  });
  qs("#eventDialog")?.addEventListener("click", evt => {
    if (evt.target === qs("#eventDialog")) {
      qs("#eventDialog").close();
      if (location.pathname.startsWith("/events/")) {
        history.pushState({}, "", "/");
      }
    }
  });
  window.addEventListener("popstate", () => {
    if (!location.pathname.startsWith("/events/")) {
      qs("#eventDialog")?.close();
    }
  });
}

function showLoadError(error) {
  setLoading(false);
  qs("#mapStatusText").textContent = "Failed to load";
  let banner = qs("#loadError");
  if (!banner) {
    document.body.insertAdjacentHTML(
      "afterbegin",
      `<div id="loadError" class="load-error" role="alert"></div>`
    );
    banner = qs("#loadError");
  }
  banner.textContent = error.message;
  banner.hidden = false;
}

bindEvents();
setPanelView("records");

function bootMapAndData() {
  initLeafletMap();
  bindMapResizeObserver();
  window.addEventListener("resize", scheduleMapResize);
  scheduleMapResize();
  [50, 250, 800].forEach(ms => window.setTimeout(scheduleMapResize, ms));
  loadData()
    .then(() => {
      initTimeline();
      scheduleMapResize();
    })
    .catch(showLoadError);
}

if (document.readyState === "complete") {
  bootMapAndData();
} else {
  window.addEventListener("load", bootMapAndData, { once: true });
}
