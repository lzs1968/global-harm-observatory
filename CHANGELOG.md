# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-06-22

### Added

- City-level incident map with Leaflet heat layer and dark glassmorphism UI
- Event archive pages with verification status and source tiers
- Country archive pages with mini-map and trend charts
- Timeline scrubber, multi-filter sidebar, and trends panel
- Public read API (`/api/events`, `/api/countries`, `/api/analytics`)
- Moderation API with `x-admin-token` and risk-flag pipeline
- JSON file datastore (no database required for MVP)
- Sample dataset in `data/events.json`
- Docker, PM2, and Nginx deployment examples
- Node.js test suite (`npm test`)
- MIT license and open-source documentation

### Security

- Admin token required in production (`NODE_ENV=production`)
- Public API strips internal moderation fields
- Submissions queue ships empty in the repository

[0.1.0]: https://github.com/global-harm-observatory/global-harm-observatory/releases/tag/v0.1.0
