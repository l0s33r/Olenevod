# Architecture

## Monorepo (npm workspaces)

| Package | Role |
|---|---|
| `apps/web` | Next.js: storefront, account page, `/admin`, API routes |
| `apps/bot` | grammY Telegram bot (polling in dev, webhook in production) |
| `apps/worker` | node-cron: reservations, low stock, back-in-stock alerts |
| `packages/core` | Shared core: catalog, pricing, promo codes, reservations, status machine, delivery/payment providers, notifications |
| `packages/db` | Prisma PostgreSQL schema, seed, atomic stock reservation via SQL |

## Core and storage

`Store` in `packages/core` implements all rules on top of the data interface.
There are two implementations of the stock reservation contract:

1. **Demo (zero-key, no DB)** — in-memory `Store` seeded from
   `seed-data.ts` (21 products). Reservation is a synchronous conditional operation:
   check `onHand - reserved >= qty` and increment `reserved`, serialized by variant;
   either every order line is reserved or none are.
2. **Production (Postgres)** — `reserveStockAtomic` in `packages/db`:
   one transactional conditional `UPDATE ... WHERE "onHand" - reserved >= qty`
   per row plus a `StockMovement` record. Semantics match demo mode.

Selection is based on `DATABASE_URL`: without a database, the website and bot use
the demo store; with a database, the Prisma schema from `packages/db/prisma/schema.prisma`
applies (models `Product/Variant/StockMovement/Order/OrderEvent/PromoCode/
DeliveryZone/StaffUser/...`).

## Order lifecycle

`NEW → AWAITING_PAYMENT → PAID → PACKING → SHIPPED → DELIVERED`
(plus `CANCELLED` and `REFUNDED` according to the state machine in `state-machine.ts`).
Creating an order reserves stock (TTL from settings, 30 minutes by default).
Payment or COD confirmation commits the reservation (`onHand` and `reserved`
are decremented, generating a `SALE` movement). The worker releases expired
reservations and cancels unpaid orders. Each action is logged in `OrderEvent`.

## Providers (all with fallback)

- Delivery: `zones` (zone-based rates from settings), `pickup`, `cdek`
  (real API with configured `CDEK_*`, otherwise zones).
- Payment: `demo`, `cod`, `invoice`, `yookassa` (real API with
  `YOOKASSA_*`, otherwise demo; webhook confirms order and commits reservation).
- Addresses: DaData suggestions with `DADATA_API_KEY`, otherwise manual input / empty response.
- Notifications: Telegram Bot API with a token, otherwise demo log; SMTP similarly
  marked as demo when `SMTP_HOST` is empty.

## Security

- Staff passwords: Argon2id for new passwords; demo seed accounts use scrypt
  from core (the verifier accepts both formats). Session uses an `httpOnly` cookie,
  `SameSite=Lax`; a CSRF token in a separate cookie is required for all non-GET
  admin requests; login and checkout are rate-limited.
- Input validation: zod in all APIs; CSP/X-Frame-Options/nosniff headers in
  `next.config.ts`; all SQL uses parameterized Prisma queries.
- Roles: `OWNER` (settings, staff, promo codes) and `MANAGER` (orders, inventory, catalog).

## Frontend

Design tokens follow AGENTS.md §4 strictly (palette `#FBFBF9/#0B0B0C/#9B2D3A`,
1200 px container, 52 px header, pill buttons, ≥44 px touch targets, only
`transform/opacity` animations respecting `prefers-reduced-motion`).
Icons use lucide-react only, no emoji in the UI. The font is self-hosted
`@fontsource-variable/inter`. Client components import core only via
`@venison/core/pricing|seed-data|state-machine|types` subpaths, keeping server
modules containing `node:crypto` out of the client bundle.
