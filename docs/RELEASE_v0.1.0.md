# Release v0.1.0 — Global Harm Observatory

Copy the sections below into the GitHub **Release** form when publishing `v0.1.0`.

---

## Release title

```
v0.1.0 — First open-source release
```

## Release description

```markdown
## Global Harm Observatory v0.1.0

The first public release of an **ethics-first, city-level harm incident map** — open source under MIT.

### What you get

- Interactive world map with optional heat layer
- Glassmorphism dark UI with filters, timeline, and trends
- Shareable event archive URLs (`/events/EVT-…`)
- Country roll-up pages
- Public REST API + token-protected moderation hooks
- Zero-database MVP (JSON files + Node.js 18+)
- Docker / PM2 / Nginx recipes

### Quick start

```bash
git clone https://github.com/<your-username>/global-harm-observatory.git
cd global-harm-observatory
npm install
cp .env.example .env
npm start
# → http://127.0.0.1:4173
```

### Important notes

- Shipped sample data is for **demonstration only**
- Set a strong `ADMIN_TOKEN` before production
- Not a real-time monitoring system — a restrained public archive

### Docs

- [README](https://github.com/<your-username>/global-harm-observatory#readme)
- [Tech stack](docs/TECH_STACK.md)
- [中文概览](docs/OVERVIEW.zh-CN.md)

### Full changelog

See [CHANGELOG.md](CHANGELOG.md).
```

Replace `<your-username>` with your GitHub account before publishing.
