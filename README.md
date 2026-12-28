<div align="center">

<img src="apps/web/public/logo.svg" width="230" alt="Olenevod" />

# OLENEVOD

### A northern food storefront, built around verified products.

<img src="apps/web/public/concept/hero.webp" width="800" alt="Conceptual illustration of a venison cut on stone" />

`Next.js · TypeScript · SQLite/WAL · Telegram · Docker`

</div>

Olenevod is a single-host commerce application for the Vorkuta-based agricultural cooperative PСК «Оленевод». A responsive Russian-language storefront and staff console share one inventory, order and audit model. The editorial design uses cream paper, deep forest green, burgundy accents, restrained motion and original cut-specific line icons.

> **Important:** the supplied assortment, product imagery, prices, composition, nutrition (КБЖУ), pickup points and logistics assumptions are demonstration data, not verified claims about the cooperative. The owner must confirm them before commercial launch. The hero and consistent concept-product photos are original illustrative images, not photographs of actual batches.

## Start locally

Requires Node.js **22.13+** (22 LTS recommended) and npm.

```sh
npm ci
cp .env.example .env
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the storefront or [http://localhost:3000/admin](http://localhost:3000/admin) for the demo console.

| Local demo account | Password |
| --- | --- |
| owner@olenevod.local | change-me-please-123 |
| manager@olenevod.local | manager-change-me-123 |

These credentials, orders and demo payments are **local-test only**, never for a public deployment. Demo, preview and live databases must be separate.

## Operating modes

| Mode | Catalog | Orders | External messages and payments |
| --- | --- | --- | --- |
| `demo` | Example data, visibly labeled | Simulated | Disabled |
| `preview` | Owner edits and verifies drafts | Disabled | Disabled |
| `live` | Confirmed articles only | Enabled **after** owner approval | Explicitly configured; off by default |

Preview and unapproved live pages are excluded from search indexing. This is not an access-control boundary; put preview behind reverse-proxy authentication or an IP allowlist.

## Actual local preview

<img src="docs/screenshots/home-desktop.jpg" width="760" alt="Actual desktop storefront in demo mode" />

[Catalog](docs/screenshots/catalog-desktop.jpg) · [Product detail](docs/screenshots/product-desktop.jpg) · [Mobile](docs/screenshots/home-mobile.jpg)

## Features

- Responsive landing page, category/search filters, product cards, variants, nutritional data, cart, guest checkout and secret-token order tracking.
- The delivery request accepts a Russian destination but does not fabricate carrier rates or arrival dates. Outside confirmed pickup, a manager agrees the actual route and cold-chain conditions, then records the quote. No card is charged during a delivery request.
- Staff console: order lifecycle, packing list, actual stock, reservations, receipts, write-offs, inventory and CSV, product/photo editor, pickup points, staff roles, promotions, waitlist, B2B requests and legal content.
- Publishing requires documented product specifications, real product photography, confirmed price/weight/SKU and stock; only the owner can approve.
- Optional Telegram adapter for confirmed catalog browsing, storefront links and account confirmation. Current real checkout is deliberately on the website, not a duplicated bot checkout.
- SQLite WAL transaction serializes each stock and order update across web and worker processes; a worker expires reservations and optionally sends non-personal staff alerts.
- No public payment by default. Optional YooKassa integration is limited to confirmed pickup and must be separately approved, integrated with the seller's fiscal process and verified before enabling.

## Architecture

```text
                    HTTPS reverse proxy
                            │
                       Next.js web
              storefront / admin / orders
                            │
                shared TypeScript domain
                            │
                   SQLite WAL (one host)
                   ┌────────┴────────┐
                worker        optional Telegram bot
             reservations       account confirmation
              staff alerts

          data/store.sqlite + data/uploads/*.webp
          persistent private volume, consistent backups
```

One Node image, three entry points, one persistent volume. SQLite is used intentionally instead of the previous disconnected PostgreSQL prototype. It is appropriate for a small single-server deployment, not a distributed multi-writer cluster. See [architecture](docs/ARCHITECTURE.md) for transaction and failure semantics.

## Server deployment

Generate a private configuration on the server, then start the application in preview:

```sh
node scripts/init-production-env.mjs https://your-domain.ru owner@example.ru
# Open .env locally on the server; set only tokens you actually intend to use.
./scripts/deploy.sh
```

The web container is bound to loopback. Configure HTTPS, proxy authentication while reviewing, backups, legal documents and verified product data before changing `APP_MODE` to `live`. The optional Telegram bot is a separate Compose profile.

- [Deployment, backup and restore](docs/DEPLOY.md)
- [Business facts, media and required launch sign-off](docs/FACTS_AND_LAUNCH.md)
- [Owner and manager guide](docs/ADMIN_GUIDE.md)
- [Security limits and reporting](SECURITY.md)

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run e2e
npm audit --omit=dev
```

CI verifies Node 22 and 24, the browser flows and a container smoke test. Tests exercise cross-process reservation contention, rollback, migration, demo checkout, pricing, expiry, account confirmation and security headers. Passing tests and a clean dependency audit are not a security certification or evidence of real carrier/payment integration.

## License

Proprietary project. See [LICENSE](LICENSE). Public demo photo rights and attribution are listed in [ATTRIBUTION.md](apps/web/public/demo/ATTRIBUTION.md); those images are illustrative and not product evidence.
