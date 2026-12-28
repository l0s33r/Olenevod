# Deployment

## Local, without Docker (demo)

```bash
cp .env.example .env
npm install
npm run build -w @venison/core
npm run dev            # http://localhost:3000
npm run dev:bot        # optional; demo mode without a token
npm run dev:worker     # optional
```

## Docker Compose (recommended)

```bash
cp .env.example .env   # set your own ADMIN_PASSWORD and SESSION_SECRET
docker compose up -d --build
docker compose ps      # web and db — healthy
curl http://localhost:3000/api/health
```

Services: `db` (Postgres 16, volume `db-data`), `web` (:3000),
`bot`, `worker`. Without `TELEGRAM_BOT_TOKEN`, the bot exits with code 0
and a demo-mode message — this is expected. After starting the web app,
apply migrations and seed data:

```bash
npm run seed           # or scripts/seed.sh in a clean environment
```

## Scripts

| Script | Purpose |
|---|---|
| `scripts/deploy.sh` | `docker compose up -d --build` + wait for health |
| `scripts/backup.sh` | Postgres dump to `backups/venison-<date>.sql` |
| `scripts/restore.sh <file>` | restore a dump |
| `scripts/seed.sh` | install, migrations/push, seed |
| `Makefile` | same targets via `make` |

## Production notes

- Environment variables via `.env` only (see `.env.example`): keys
  for YooKassa/CDEK/DaData/Telegram enable real providers, empty values
  fall back to demo/zones.
- Production bot: `BOT_MODE=webhook`, set `BOT_WEBHOOK_SECRET`,
  configure HTTPS termination before `BOT_WEBHOOK_PORT` (8443).
- `DEV_CONFIRM_ENABLED=false` in production (already set in
  `docker-compose.yml`): sign-in is confirmed only through the bot.
- Uploaded photos are in `apps/web/public/uploads`; the Compose
  `web-uploads` volume preserves them across container recreation.
- In demo mode the worker uses its own in-memory store and does **not**
  see web/bot orders or inventory. Jobs become meaningful only after all
  web/bot/worker processes use shared Postgres (`packages/db`). The
  worker's startup log explicitly warns about this.
- CI: `.github/workflows/ci.yml` — lint, typecheck, tests, build,
  and `prisma validate`.

## Production launch checklist (Olenevod cooperative)

1. **Russian data localization (Federal Law 152-FZ)**: VPS/hosting physically in Russia, databases only within Russia, cross-border transfer of personal data disabled (no external CDNs/fonts; fonts are self-hosted, analytics only after cookie consent).
2. **Roskomnadzor**: submit personal data operator notification via [pd.rkn.gov.ru](https://pd.rkn.gov.ru/operators-registry/notification/form/) before public launch. The `/privacy` and `/consent` pages are published and draw details from settings. See [PERSONAL_DATA.md](PERSONAL_DATA.md) for the internal data map (collected data, recipients, retention).
3. **Payment**: use `PAYMENT_MODE=demo` for keyless testing; in production configure `PAYMENT_MODE=yookassa` plus YooKassa keys in `.env` (or `/admin` → Payment). SBP, Russian cards, SberPay, and T-Pay are methods of the one YooKassa integration and are enabled in the YooKassa account.
4. **Bot**: set `TELEGRAM_BOT_TOKEN`; the admin must press Start in the bot; fill in `TELEGRAM_ADMIN_CHAT_ID` and `BOT_ADMIN_IDS` (use `/id` in the bot to find the ID).
5. **Database**: `docker compose up -d db` (volume `db-data`), `prisma db push` (or `migrate deploy` after migrations are created), `npm run seed`. Note: if native PostgreSQL occupies host port 5432, use a separate port/container for testing. For a local database-free pilot, the web app persists orders/stock in `DATA_FILE` (in Compose — `/app/data/store.json` + `web-data` volume). This survives one web process restart, but isolated bot/worker stores limit the pilot until a shared Postgres is connected.
6. **`/admin` settings**: cooperative details, city pickup points, thermal-box/per-kg rates, free-delivery threshold, HoReCa wholesale discounts, and social accounts (empty MAX/Dzen/Rutube slots are automatically hidden).

## One-step production launch (Vorkuta pilot)

Compose is already configured: pilot mode enabled (`LOCAL_PILOT=true`);
the web app, bot, and worker share `DATA_FILE` on the `web-data` volume
(orders and inventory survive restarts and are visible to bot/worker);
pilot checkout uses only payment on receipt or invoice, with demo payment
blocked server-side; all services have health checks and `unless-stopped` restarts.

```bash
cp .env.example .env
# Fill in: ADMIN_PASSWORD, SESSION_SECRET, TELEGRAM_BOT_TOKEN,
# TELEGRAM_ADMIN_CHAT_ID, BOT_ADMIN_IDS (your ID from the bot's /id command)
make prod                 # = scripts/deploy.sh: compose up --build + wait for health
curl http://localhost:3000/api/health
```

Before accepting customers, verify: open website → add product → check out using
pickup in Vorkuta → order appears in `/admin` and Telegram alert arrives;
in the bot: catalog → product photo → order (visible in the same admin panel after
refreshing the store file). Cron backup:
`0 3 * * * cd /opt/olenevod && bash scripts/backup.sh >> backups/backup.log 2>&1`
(Postgres dump + JSON store snapshot).

The only manual tasks remaining are those that code cannot handle: domain + HTTPS
on a Russian VPS, Roskomnadzor notification (pd.rkn.gov.ru), YooKassa keys
when online payment is ready (until then the pilot supports payment on receipt and
HoReCa invoices), and actual phone/email details in settings.
