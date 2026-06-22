# Security Policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | Yes       |

## Reporting a vulnerability

Please **do not** open a public GitHub issue for security-sensitive reports.

Instead, open a private security advisory on GitHub (if enabled for the repository) or email the maintainers through the contact address listed in the repository profile.

Include:

- Affected component (API, moderation queue, deployment, etc.)
- Steps to reproduce
- Impact assessment
- Suggested fix (optional)

We aim to acknowledge reports within 7 days.

## Deployment reminders

Operators of public instances must:

1. Set a strong `ADMIN_TOKEN` in `.env` (never commit `.env`).
2. Set `PUBLIC_SUBMISSIONS=false` unless a moderation workflow is in place.
3. Serve the site over HTTPS behind a reverse proxy.
4. Review `data/events.json` before publishing — only include information you are allowed to share.
5. Replace placeholder contact addresses in `public/about.html` and `public/pricing.html`.

## Built-in safeguards

- Admin routes require `x-admin-token`.
- Public event payloads omit internal moderation fields.
- Submissions are queued separately from the public map.
- Risk flags route sensitive content to manual review.
