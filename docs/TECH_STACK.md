# Tech Stack & Architecture

## Overview

Global Harm Observatory is a **monolithic Node.js application**: one process serves static files, public read APIs, and token-protected moderation APIs. There is no separate frontend build step and no database in the MVP.

```
Browser (public/)
    │  fetch /api/*
    ▼
server.js → src/app.js
    │  read/write
    ▼
data/*.json
```

External services (not bundled):

- **CARTO** basemap tiles (`basemaps.cartocdn.com`)
- **Google Fonts** (optional; page works without if fonts fail to load)

## Backend

| Component | File | Role |
|-----------|------|------|
| Entry | `server.js` | Reads `HOST` / `PORT`, starts HTTP server |
| App | `src/app.js` | Routing, API handlers, static files, moderation |
| Geocoding | `src/geocode.js` | City-level coordinate lookup from `data/city-index.json` |

### Design choices

- **Native `http`** — minimal dependencies, easy to audit and deploy.
- **JSON files** — suitable for MVP/demo; replace with PostgreSQL/SQLite for scale.
- **No session cookies** — public site is anonymous; admin uses header token.
- **City-level precision** — events are normalized to city coordinates, not exact addresses.

### API surface

**Public (GET)**

- `/health`
- `/api/events`, `/api/events/:id`
- `/api/countries`
- `/api/analytics`

**Public write (optional)**

- `POST /api/submissions` — gated by `PUBLIC_SUBMISSIONS`

**Admin (header `x-admin-token`)**

- `GET /api/submissions`
- `PATCH /api/submissions/:id/review`
- `POST /api/submissions/:id/publish`

## Frontend

| Area | Files | Notes |
|------|-------|-------|
| Main map UI | `public/index.html`, `public/app.js`, `public/styles.css` | Filters, heat layer, timeline, trends |
| Shared helpers | `public/shared.js` | Badges, formatting |
| Event page | `public/event.html`, `public/event-page.js` | Shareable archive |
| Country page | `public/country.html`, `public/country-page.js` | Country stats + mini map |
| Static pages | `about.html`, `api.html`, `pricing.html` | Info & placeholders |

### UI stack

- **CSS custom properties** — glassmorphism dark theme in `styles.css`
- **Leaflet 1.9.4** — vendored under `public/vendor/leaflet/`
- **leaflet.heat 0.2.0** — heat overlay
- **No React/Vue** — zero build toolchain

### Map notes

- Tiles loaded from CARTO CDN; assess availability in your region.
- Leaflet assets are local to avoid unpkg blocking.
- `invalidateSize()` + `ResizeObserver` keep the map aligned with flex layout.

## Data model

| File | Purpose |
|------|---------|
| `data/events.json` | Published public records |
| `data/city-index.json` | City name → lat/lon index |
| `data/countries.json` | Country metadata |
| `data/submissions.json` | Moderation queue (starts empty in repo) |

Event fields include: `id`, `title`, `summary`, `type`, `status`, `occurredAt`, `countryCode`, `city`, `lat`, `lon`, `locationPrecision`, `sources[]`, impact scores.

## Testing

```bash
npm test
```

Uses Node.js built-in `node:test` runner:

- `tests/api.test.js` — HTTP API, moderation, validation
- `tests/geocode.test.js` — city coordinate normalization

Tests set `ADMIN_TOKEN=test-admin-token` before loading the app module.

## Deployment options

| Method | Files |
|--------|-------|
| Docker | `Dockerfile`, `docker-compose.yml` |
| PM2 | `ecosystem.config.cjs` |
| Nginx reverse proxy | `deploy/nginx-gho.conf.example` |
| Ubuntu bootstrap | `deploy/install-ubuntu.sh` |

Production checklist: strong `ADMIN_TOKEN`, `NODE_ENV=production`, HTTPS, review public data.

## Extending the project

Reasonable next steps for forks:

1. Replace JSON store with a real database.
2. Add an admin SPA behind authentication.
3. Plug in a geocoding API (keep city-level public precision).
4. Add i18n for UI strings.
5. Self-host map tiles for air-gapped deployments.

## Dependencies (`package.json`)

| Package | Use |
|---------|-----|
| `leaflet` | Copied to `public/vendor/` for the browser |
| `leaflet.heat` | Heat layer plugin |

Runtime production deploy can copy `public/vendor/` without installing dev dependencies if you vendor assets in CI.
