function getEventIdFromPath() {
  const match = location.pathname.match(/^\/events\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : "";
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

async function loadEventPage() {
  const id = getEventIdFromPath();
  const titleEl = document.querySelector("#eventTitle");
  const leadEl = document.querySelector("#eventLead");
  const bodyEl = document.querySelector("#eventBody");
  const mapLink = document.querySelector("#mapLink");
  const archiveIdEl = document.querySelector("#eventArchiveId");

  if (!id) {
    titleEl.textContent = "Archive not found";
    bodyEl.innerHTML = `<p class="muted">Invalid link.</p>`;
    return;
  }

  mapLink.href = `/?event=${encodeURIComponent(id)}`;

  try {
    const [event, countries] = await Promise.all([
      api(`/api/events/${encodeURIComponent(id)}`),
      api("/api/countries")
    ]);
    const country = countries.find(item => item.code === event.countryCode);

    document.title = `${event.title} · Global Harm Observatory`;
    if (archiveIdEl) archiveIdEl.textContent = event.id;
    titleEl.textContent = event.title;
    leadEl.textContent = `${event.city || event.region} · ${country?.name || event.countryCode} · ${event.occurredAt}`;

    const casualties = `${event.casualtiesMin ?? 0}–${event.casualtiesMax ?? 0}`;
    const injuries = `${event.injuriesMin ?? 0}–${event.injuriesMax ?? 0}`;

    bodyEl.innerHTML = `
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
        <a class="text-button" href="/country/${escapeHtml(event.countryCode)}">${escapeHtml(country?.name || event.countryCode)} archive →</a>
        <span class="meta-sep">·</span>
        Share: <code>${escapeHtml(location.origin)}/events/${escapeHtml(id)}</code>
      </div>
    `;
  } catch (error) {
    titleEl.textContent = "Unable to load archive";
    bodyEl.innerHTML = `<p class="muted">${escapeHtml(error.message)}</p>`;
  }
}

loadEventPage();
