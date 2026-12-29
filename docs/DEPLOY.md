# Single-host deployment

## Prerequisites

A Linux host under the seller's authorized control, Docker Engine with Compose v2, a domain, HTTPS reverse proxy, backups on a different secured destination, and an appropriate jurisdiction/data handling arrangement verified by the seller. Docker port 3000 binds to 127.0.0.1; never expose the raw Node service publicly. Allow SSH only from authorized administrators, firewall other ports, patch host and runtime. This is not a DDoS guarantee.

1. Copy the project to the server. Do not copy any local demo database.
2. Initialize a mode-0600 environment file (the script will not overwrite an existing file):

   ```sh
   node scripts/init-production-env.mjs https://your-domain.ru owner@example.ru
   ```

   Open `.env` on the host and store the generated owner password securely. Do not paste it into chat or commit it. The owner email and password are supplied by environment; rotating them requires restart. Lock the environment file to the authorized deployment operator.
3. Configure HTTPS reverse proxy, then run `./scripts/deploy.sh`. Docker builds the one image and starts web and worker. No outside services are contacted until explicitly configured and approved. Check `docker compose ps`, `curl -fs http://127.0.0.1:3000/api/health` and proxy HTTPS.
4. Sign in at `/admin`, complete the [launch checklist](FACTS_AND_LAUNCH.md) and review the site. Confirm product cards, real pickup points, order conditions, texts and contacts. The production storefront hides unapproved product cards and rejects checkout until the owner approves.
5. The generated server config already uses `APP_MODE=live`. Confirm launch in Settings and publish the actual cards. Checkout opens immediately without restarting or changing modes. To pause sales revoke launch approval in admin; verify that checkout returns 503. For an existing preview installation, set `APP_MODE=live` once and rerun `./scripts/deploy.sh`; the existing commercial volume is retained.

## Reverse proxy example (nginx)

Use your own TLS certificate and domain. The proxy must **overwrite** forwarded headers and redact or omit logs containing query strings and secret tracking paths. Keep admin access additionally restricted where practical. These are example application-side directives, not a complete nginx/TLS configuration.

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header X-Forwarded-For $remote_addr;
    client_max_body_size 11m;
    proxy_read_timeout 30s;
    add_header Strict-Transport-Security "max-age=31536000" always;
}
```

Use a conservative global request limit and stricter limits for login, checkout, webhook and uploads; scope separately so legitimate traffic is not globally blocked. Keep service access local to the proxy. `TRUST_PROXY=true` is safe only when forwarded headers cannot be set by an untrusted direct caller. Review edge rate limiting/firewall, monitoring and restore drills.

## Configuration

| Key | Purpose |
| --- | --- |
| APP_MODE | `live` from first boot. Owner sign-off controls actual orders. Demo/preview are not accepted by deploy.sh. |
| SITE_URL | Exact public HTTPS origin (no path). |
| ADMIN_EMAIL / ADMIN_PASSWORD | Bootstrap owner credentials; strong password. |
| SESSION_SECRET | Random session HMAC secret; rotate to invalidate tokens. |
| STORE_DATABASE / UPLOADS_DIR | Compose fixes these to the persistent volume, do not point to the demo database. |
| PAYMENT_MODE | Default `cod`: negotiated/manual payment outside application. |
| TELEGRAM_BOT_TOKEN / TELEGRAM_BOT_USERNAME / TELEGRAM_ADMIN_CHAT_ID | Optional; set only when the owner's bot and staff chat are confirmed. |
| YOOKASSA_SHOP_ID / YOOKASSA_SECRET_KEY / YOOKASSA_APPROVED | Only after independent merchant, fiscal and sandbox verification; off by default. |
| DADATA_API_KEY / DADATA_APPROVED | Optional after separate personal-data/provider review; local hints work without it. |

To activate the optional Telegram bot after commercial approval, set token and username and start `docker compose --profile telegram up -d`. The bot does not receive real orders or personal delivery addresses. Staff alerts are generic and only enabled in approved live mode. Polling is default; the webhook adapter uses a secret and requires additional deliberately configured proxy routing.

For optional YooKassa, set `PAYMENT_MODE=yookassa`, credentials and `YOOKASSA_APPROVED=true` only after verifying the real merchant setup, fiscal receipts, notifications, reconciliation/refund process and sandbox. Configure provider webhook `/api/webhooks/yookassa` and test failure/retry conditions. No actual payment was tested by this implementation.

## Backups and restoration

The data volume contains SQLite + WAL files, uploads and worker heartbeat. **Never copy only a live SQLite main file;** a WAL may contain committed data. Scripts stop writers during a consistent archive, exclude heartbeats, restrict backup permissions, verify gzip and record SHA-256.

```sh
./scripts/backup.sh
./scripts/restore.sh backups/olenevod-YYYYMMDDTHHMMSSZ.tar.gz --yes
```

The restore script requires explicit confirmation, validates archive paths and checksum, creates a rollback backup, stops services and restores the volume. If restoration fails, do not start the application until recovery is resolved. Protect backups with encryption and an appropriate access/retention policy; test restore on a disposable volume before production. This is planned maintenance downtime, not a high-availability backup service.

## Updates

Run `npm ci`, lint/typecheck/test/build and the dependency audit on each update. Take a backup before updating images. Rebuild only from trusted version-controlled source. Manually confirm service health and test a noncommercial flow in staging; never use real customer data in a demo. Production rollout is intentionally not an automatic SSH GitHub workflow.
