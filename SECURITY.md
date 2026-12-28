# Security

The application is intended for a reviewed, single-host deployment. It is **not** certified, penetration-tested, fault-tolerant or immune to outages/denial-of-service. Do not operate it commercially until the seller completes the documented checklist.

## Security controls

- Fail-closed runtime configuration, explicit launch approval and product publication checks.
- Owner/manager authorization, strong bootstrap credentials, salted scrypt/Argon2id hashes, random time-limited staff sessions, session-bound CSRF, throttled authentication and server-side validation.
- Order and stock reservations serialized by SQLite; current prices, quantities and duplicate lines checked atomically. Verified payment notifications and idempotency protect against repeated effects.
- No card collection, no automatic shipping charge for delivery requests, no demo payment or dev login in preview/live.
- Size/pixel-limited raster uploads, random file names, WebP conversion and metadata stripping. No arbitrary file path or executable upload.
- No third-party analytics in preview/live. Staff notification messages omit contact/address data. Sensitive routes provide no-store/no-referrer/noindex headers. Tracking links are bearer secrets and must not be logged or shared.
- Locked dependencies, audit in CI, least-privilege container, loopback binding and guarded backup/restore. Reverse proxy, network restrictions, TLS, body/request limits and host hardening remain operator responsibilities.

## Boundaries and operations

The seller must arrange lawful data handling, real product specifications, food standards, delivery/temperature control, merchant fiscal processing, refunds, backups and incident response. Provider tokens are environment-only and must never be committed or reused in development. No outside services are called in preview/demo. For scale-out, migrate from snapshot persistence and in-memory sessions/rate limits to appropriate normalized shared storage and session/rate-limit services.

A dependency audit is time-specific, not a proof of safety; inspect new advisories and patch promptly. If a compromise is suspected: pause commerce, restrict proxy access, preserve evidence and private logs under the seller's incident policy, rotate credentials, account for payments/reservations, and restore from a verified backup.

Report security concerns privately to the repository owner. Do not include customer data, secrets or proof-of-concept data dumps in public issues.
