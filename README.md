![Olenevod — venison from Vorkuta](docs/banner.png)

# Olenevod Agricultural Production Cooperative — venison shop (website + Telegram bot)

The official storefront of the Olenevod agricultural production cooperative (Vorkuta): TIN 1103011461, OGRN 1021100812017.

![Next.js](https://img.shields.io/badge/Next.js-15.5-black) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue) ![Telegram](https://img.shields.io/badge/Telegram-grammY-2AABEE) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Prisma-336791) ![License](https://img.shields.io/badge/License-Proprietary-red)

> **NOTICE — public but proprietary code.** The repository is open for inspection, auditing, and recruitment, but **is not open source**: all rights reserved. Use, copying, modification, distribution, commercial deployment, creation of derivative products, and resale of the code or services based on it without written permission from the Olenevod cooperative are prohibited. See [LICENSE](LICENSE) for details. The Olenevod name, logo, and branding are trademarks of the cooperative. Forks are permitted only for studying the code; public forks must not represent themselves as official cooperative stores.

An online venison store delivering across Russia: frozen meat in insulated boxes,
delicacies, and gift sets. The website, Telegram bot, and admin panel share
the same catalog, basket, and orders via the common `packages/core` package.

**Demo mode requires no keys:** YooKassa, CDEK, DaData, SMTP, and Telegram
gracefully disable when their keys are not configured; the shop, basket,
checkout, and demo payment continue to work locally.

**Shop for venison:** website — [olenevod.ru](https://olenevod.ru), Telegram bot — [@olenevod_shop_bot](https://t.me/olenevod_shop_bot). Cooperative channel: [@olenevod_shop](https://t.me/olenevod_shop), VK community — `vk.com/public98396481`.

**Pilot launch:** `LOCAL_PILOT=true` restricts sales to Vorkuta (pickup and local courier delivery, payment on receipt, with demo payment disabled server-side). The web app, bot, and worker on a single host share a state snapshot via `DATA_FILE` (refresh-if-newer, shared volume in Compose). The full pre-launch checklist for shipping nationwide is in [docs/DEPLOY.md](docs/DEPLOY.md).

## Quick start

```bash
cp .env.example .env        # defaults are suitable for a local demo
npm install
npm run build -w @venison/core
npm run dev                 # website: http://localhost:3000
```

Demo credentials for the admin panel (`/admin`):

| Role | Email | Password |
|---|---|---|
| OWNER | `owner@olenevod.local` | `change-me-please-123` |
| MANAGER | `manager@olenevod.local` | `manager-change-me-123` |

> Change the passwords in production (`ADMIN_PASSWORD` and
> `SESSION_SECRET` variables in `.env`). The admin panel displays a warning
> as long as the default values are in use.

Docker (Postgres + web + bot + worker):

```bash
cp .env.example .env
docker compose up -d --build
curl http://localhost:3000/api/health
```

## What's inside

```mermaid
flowchart LR
  Web["apps/web<br/>Next.js — storefront and /admin"] --> Core["packages/core<br/>catalog, prices, reservations, orders"]
  Bot["apps/bot<br/>grammY"] --> Core
  Worker["apps/worker<br/>node-cron"] --> Core
  Core --> DB["packages/db<br/>Prisma + PostgreSQL"]
  Core --> Demo["Demo store<br/>(no database, zero-key)"]
  Core --> Ext["YooKassa / CDEK / DaData<br/>(keys, with fallback)"]
```

- **Storefront:** a homepage telling the story "From tundra to your kitchen", a city selector in the header (167 cities), a catalog with filters and search, product cards with nutritional information, a basket (panel + page), checkout with `+7` phone validation, promo codes, delivery and ETA calculation, order tracking via a secret link, and an account area with Telegram-code sign-in.
- **Inventory and orders:** atomic stock reservation upon order creation (30-minute TTL), confirmation on payment, worker-driven TTL expiry, stock movement log (`RECEIPT/SALE/RESERVE/RELEASE/WRITE_OFF/ADJUSTMENT/RETURN`) and order events. Concurrency test: 50 simultaneous checkouts for 10 units — exactly 10 succeed.
- **Admin panel `/admin`:** orders with status changes and tracking numbers, printable packing slips, quick inventory adjustments (+1/−1, receipt, write-off, stocktake, CSV import/export), catalog and nutritional information, photo uploads (WebP), promo codes, shop settings and legal details, staff roles, and auditing.
- **Geography and delivery:** built-in directory of 167 Russian cities, city selector in the header, cold-chain delivery calculator (−18 °C thermal box based on weight and transit time), multiple pickup points, and city-specific delivery pages.
- **HoReCa:** wholesale rates starting at 15 kg (−12/−18/−25%), inquiry form with TIN validation, instant invoice, Mercury veterinary certification system and universal transfer documents.
- **Consent-based analytics:** Yandex Metrica and Google Analytics load only after explicit consent in the cookie banner (IDs are configured in `/admin`); before consent, there are zero analytics requests.
- **Product photos:** freely licensed photos (Wikimedia Commons/Pexels, attribution in `apps/web/public/demo/ATTRIBUTION.md`) on the site and photo cards in the bot.
- **Telegram bot:** catalog with photos, variants, basket, checkout, demo payment, orders and reordering, waiting list, site sign-in via the `login_<token>` deep link; for staff — `/orders`, `/stock`, `/today`, status-change buttons, and `/post` for composing posts in @olenevod_shop with preserved formatting, optional photos and link buttons (preview before publishing).
- **Worker:** expired reservations every minute, deduplicated low-stock alerts every 15 minutes, back-in-stock notifications every 5 minutes.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | website in development |
| `npm run dev:bot` / `dev:worker` | bot / worker |
| `npm run lint` | ESLint for the web app |
| `npm run typecheck` | TypeScript across all workspaces |
| `npm test` | unit tests for core, bot, and worker (Vitest) |
| `npm run build` | build core → bot → worker → web |
| `npm run e2e` | Playwright: shopping, account, admin panel, responsive layout 320–1920 |
| `npm run screenshots` | storefront screenshots in `docs/screenshots` |
| `make docker-up` | full Docker Compose stack |

## Screenshots

| Desktop 1280 | Desktop 1280 |
|---|---|
| ![Homepage](docs/screenshots/home-desktop-1280.png) | ![Catalog](docs/screenshots/catalog-desktop-1280.png) |
| ![Product page](docs/screenshots/product-desktop-1280.png) | ![Basket](docs/screenshots/cart-desktop-1280.png) |

| Mobile 375 | Mobile 375 |
|---|---|
| ![Mobile homepage](docs/screenshots/home-mobile-375.png) | ![Mobile product page](docs/screenshots/product-mobile-375.png) |

Screenshots are generated from the built application using `npm run screenshots`.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Personal data: transfer and storage](docs/PERSONAL_DATA.md)
- [Deployment](docs/DEPLOY.md)
- [Admin panel guide](docs/ADMIN_GUIDE.md)
- [Telegram bot](docs/BOT.md) · [Telegram channel: posts and publishing script](docs/telegram/POSTS.md)
- [Customizing owner details](docs/CUSTOMIZATION.md)
- [Design decisions](docs/DECISIONS.md) · [Progress and checks](docs/PROGRESS.md) · [Publishing](docs/PUBLISH.md)

## Stack

Next.js 15 (App Router, TypeScript strict) · Tailwind CSS · motion ·
grammY · node-cron · Prisma + PostgreSQL · zod · react-hook-form ·
lucide-react · sharp · Vitest · Playwright. Inter Variable font (Cyrillic)
is self-hosted without external CDNs.

## License and protection

**Proprietary / All rights reserved © 2026 Olenevod Agricultural Production Cooperative.** Public repository visibility does not grant rights to use the code. Commercial use, deployment, and partnership inquiries should go through the cooperative's contact details on the website. Report vulnerabilities according to [SECURITY.md](SECURITY.md); please do not publish exploits in public issues.
