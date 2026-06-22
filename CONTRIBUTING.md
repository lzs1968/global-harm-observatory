# Contributing

Thank you for considering a contribution to **Global Harm Observatory**.

## Before you start

- Read [README.md](README.md) and [docs/TECH_STACK.md](docs/TECH_STACK.md).
- Review the product ethics in [docs/PRODUCT_DESIGN.zh-CN.md](docs/PRODUCT_DESIGN.zh-CN.md).
- Do not commit real incident data, API keys, or `.env` files.

## Development setup

```bash
npm install
cp .env.example .env
npm test
npm start
```

Windows users can double-click `start.bat`.

## Pull requests

1. Fork the repository and create a feature branch.
2. Keep changes focused — one concern per PR.
3. Run `npm test` before opening the PR.
4. Describe user-visible changes and any deployment impact.

## Code style

- Match existing patterns in `src/` and `public/`.
- Prefer small, readable diffs over large refactors.
- Comments only where business logic is non-obvious.

## Data and ethics

- Sample data in `data/events.json` must remain fictional or clearly licensed for redistribution.
- Never add graphic descriptions, personal identifiers, or unverified accusations to public datasets.
- UI copy should stay restrained and factual.

## Questions

Open a GitHub Discussion or Issue for design questions. Use the security policy for vulnerability reports.
