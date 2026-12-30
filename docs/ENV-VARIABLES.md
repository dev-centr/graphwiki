# Environment Variables Registry

Names only. Never commit secret values.

| Variable | Scope | Required | Purpose |
| --- | --- | --- | --- |
| `PORT` | Runtime | No | HTTP listen port for demo/node server. |
| `GRAPHWIKI_SITE_NAME` | Runtime | No | Default display name shown in shell & federation descriptor. |
| `GRAPHWIKI_PUBLIC_URL` | Runtime | No | Canonical public origin for sitemap, JSON-LD, and callbacks. |
| `GRAPHWIKI_DB_PATH` | Runtime | No | Explicit SQLite DB file path (local Node adapter). |
| `GRAPHWIKI_DATA_DIR` | Runtime | No | Directory for local SQLite data files. |
| `GRAPHWIKI_API_TOKEN` | Secret | No | Bootstrap admin bearer token for automation and tests. |
| `GRAPHWIKI_DEMO_MODE` | Runtime | No | Enables ephemeral per-user Demo Admin sessions & overlay (`1` / `true`). |
| `CONFIG_SIGNING_SECRET` | Secret | No | Optional HMAC secret for instance-verified Config Digests. |
| `SESSION_SECRET` | Secret | Prod | Session cookie signing secret. |
| `ADMIN_WEBHOOK_URL` | Secret | No | Zero-DNS webhook URL for federation notifications. |
| `ADMIN_NOTIFY_EMAIL` | Runtime | No | Admin email address for federation alerts. |
| `FEDERATION_NOTIFY_RELAY_URL` | Runtime | No | Hosted email relay URL. |
| `FEDERATION_NOTIFY_RELAY_TOKEN` | Secret | No | Bearer token for email relay. |
| `SMTP_URL` | Secret | No | Personal SMTP-587 connection URI. |
| `MAIL_API_KEY` | Secret | No | Transactional email API key. |
| `MAIL_FROM` | Runtime | No | Verified sender address. |
| `VITE_DEMO_URL` | Build | No | URL of the live Demo Wiki linked from the marketing site. |
