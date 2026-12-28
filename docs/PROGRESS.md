# Build progress and actual verification results

The build was completed in one session following AGENTS.md (stages 1–5), without pauses for approval. The actual command outputs below were recorded on that machine: Node `v26.13.0`, npm `11.20.0`, Docker `29.9.3`, and authenticated `gh` (the owner account, now `l0s33r`). Failed steps were fixed using their logs and retested; no unrun checks were reported as passing.

## Stage 1 — Foundation & Core

- Monorepo: `apps/web`, `apps/bot`, `apps/worker`, `packages/core`, `packages/db`.
- Versions pinned against the registry (`npm view`): Next 15.5.9, React 19.1.0, Prisma 6.19.3, Vitest 3.2.4, grammY 1.36.3, zod 3.24.2, ESLint 9.32.0, and others.
- `npm install` → `added 473 packages`. The `argon2@0.43.0 deprecated` warning was resolved by upgrading to 0.43.1.
- Core: atomic reserve/commit/release, stock movements, status machine, pricing and promo codes, zones/pickup/cdek and demo/cod/invoice/yookassa providers with fallback, DaData, Notifier, rate limiter, scrypt/auth, CSV.
- Seed: 5 categories, 21 products (1–3 variants, nutrition, ingredients, shelf life, batches), 4 promo codes, 7 delivery zones, 4 reviews, 5 FAQs, 3 legal templates (marked for legal review), OWNER/MANAGER. Prisma schema: 17 models.

```
$ npm run build -w @venison/core
> tsc -p tsconfig.json        # OK
```

## Stages 2–3 — Storefront, admin, bot, worker

- Storefront: home (hero, four-step story “From the tundra to your kitchen,” categories, popular items, cold chain, nutrition, reviews, FAQ), catalog (search/filters/sorting/pagination), product page (variants, nutrition, waitlist), cart drawer + `/cart`, checkout (`+7`, promo, ETA, consents, DaData suggestions), success, token tracking, account (Telegram code + dev confirmation), `/info/*`, 404/500, cookie banner, sitemap/robots/OG/JSON-LD.
- Admin: rate-limited login, orders + tracking number + packing slip, inventory (+1/−1, receipts, write-offs, stocktake, CSV import/export, movement history), catalog/nutrition + photo upload (sharp → WebP), settings (OWNER), promo codes, staff, audit, Telegram test.
- Bot (grammY): shopping, login deep link, staff `/orders /stock /today`, demo payment, repeat order; worker: TTL reservations, low-stock alerts with deduplication, back-in-stock alerts.

## Stage 4 — Integrations and hardening

- Providers behind env flags with fallback are covered by contract tests: CDEK/YooKassa without keys fall back to zones/demo; DaData without a key returns `[]`.
- `packages/db`: `reserveStockAtomic` was rewritten as one conditional UPDATE (the first version with a double adjustment was replaced for clarity).
- `prisma validate` → `The schema at packages\db\prisma\schema.prisma is valid`, `prisma generate` → Client v6.19.3 generated.
- Staff passwords: Argon2id for new passwords + scrypt-compatible verifier (see DECISIONS #3).
- CSP and security headers, CSRF on every non-GET admin request (smoke-tested: no token → `401`), rate limiting on login/checkout.
- A11y audit (`node scripts/a11y-audit.mjs`, Chromium, 375px): before fixes, unnamed buttons 0, images without alt 0; small targets: footer links h=32, card headings h=20, breadcrumbs h=17. Fixed to ≥44px. After fixes, the only exception was the native catalog filter checkbox (24px within a 44px label, which is the actual touch target).

## Stage 5 — Verification (actual outputs)

### Unit tests

```
$ npm test
 ✓ packages/core/tests/providers.test.ts (6 tests)
 ✓ packages/core/tests/concurrency.test.ts (3 tests)
 ✓ apps/worker/tests/jobs.test.ts (3 tests)
 ✓ apps/bot/tests/bot.test.ts (5 tests)
 ✓ packages/core/tests/pricing-state.test.ts (7 tests)
 Test Files  5 passed (5)
      Tests  24 passed (24)
```

Key test: 50 concurrent checkouts for 10 units → exactly 10 successes, `reserved=10`, stock never negative, and exactly 10 `RESERVE` log entries.

### Lint / typecheck

- First lint: 4 warnings (unused var, anonymous exports ×2, unnecessary directive) → fixed → `0 errors, 0 warnings`.
- First typecheck failed in the bot (grammY context types and `callback_data` on URL buttons) → `toCtx` adapter with a permissive structural type and optional `callback_data` → `npm run typecheck` passed across all workspaces, including a separate `@venison/db` check.

### Web build

The first `npm run build` failed because client components imported the `@venison/core` barrel with `node:crypto` (`UnhandledSchemeError`). The fix used core subpath exports (`pricing/seed-data/state-machine/types/csv`) and switched client imports (including `CartDrawer`, discovered on the second failed build). Result: build OK, 58 routes (21 products are force-dynamic despite generateStaticParams being defined).

### E2E (Playwright, actual Chromium)

`npx playwright install chromium` exceeded 10 minutes on that machine (headless-shell did not download), so configs learned to use a local Chromium build; CI uses the standard install. First run: 7/8; the checkout test clicked the offer link instead of the checkbox (visible in `error-context.md`: “Нужно принять оферту”); the selector was changed to `getByRole("checkbox")`.

```
$ npm run e2e
  ✓ home: hero, categories, popular products
  ✓ catalog: filter by category and search
  ✓ product -> cart -> checkout -> tracking (demo order)
  ✓ out-of-stock waitlist form
  ✓ admin login shows orders tab
  ✓ account: phone code + dev confirm shows order history section
  ✓ responsive: no horizontal overflow at key widths   (320/375/768/1280/1920)
  ✓ keyboard: tab reaches interactive elements
  8 passed
```

Screenshots (`npm run screenshots`): 8 PNG files in `docs/screenshots` (home/catalog/product/cart × desktop-1280/mobile-375), rendered by the built application.

### API smoke test (built server :3100)

```
health: {"ok":true,"service":"web","products":21,"orders":0}
/ -> 200, /catalog -> 200, /product/steak-medalion -> 200, /checkout -> 200,
/admin -> 200, /no-such-page -> 404   (CSP present everywhere)
promo OLENEVOD10@4000 -> {"ok":true,"discountRub":400}
create order -> 201 {"number":"TG-000001","totalRub":4154}  (2×1980 −10% + 590)
bad phone -> 400, oversell (0 units) -> 409 "Недостаточно товара на складе"
admin login -> 200, cookie+csrf present
admin stock without csrf -> 401
admin csv export -> 200 "sku,onHand,reserved,available\nOL-STEAK-400,25,2,23..."
track page -> 200 contains order number
```

### Clean-clone Docker smoke (copy without node_modules/.next/dist)

```
cp .env.example .env
docker compose up -d --build db web     # db healthy, web healthy
curl localhost:3000/api/health          # {"ok":true,"products":21}
POST /api/orders (v4a ×1, demo)         # 201 TG-000001, totalRub 1880
GET /track/<token>                      # 200, order number present
docker compose up -d --build bot worker # bot: demo-exit 0 (без токена),
                                        # worker: "jobs scheduled ..."
docker compose down -v                  # cleaned up
```

## Known limitations

- Demo storage is in memory: restarting `web`/`bot` resets runtime data; the production path is Postgres + Prisma (migrations: `prisma migrate deploy`; seed: `npm run seed`).
- In demo mode, the bot and worker have their own in-memory core (shared contract with the web app); when the database is connected, both switch to `packages/db`.
- Product photos are branded SVG placeholders; photography plan: `docs/PHOTOS_TODO.md`.
- Legal texts are templates marked “Проверьте у юриста”.
- GitHub publication had not been performed at that point: the repository name was a `<REPO_NAME>` placeholder; see `docs/PUBLISH.md` for commands. No secrets are included in the repository: `.env` is in `.gitignore`; code contains only env placeholders.

## QA pass 13.12.2026 (P0–P3)

Fixes from the QA report included: CSP without `unsafe-eval` in production only (dev hydration verified against `npm run dev`); bot callback deduplication with 8-second TTL (buttons remain responsive, `pay:` is idempotent); Telegram admin alerts for website orders and payments (best-effort, never fail the order); YooKassa webhook verification by refetching payment (no keys means the webhook changes nothing); “Подтвердить демо-оплату” button on the success page via secret order token; login code returned only outside production or with `DEV_CONFIRM_ENABLED`, with a 10-minute TTL; `.dockerignore`, uploads volume and `NEXT_PUBLIC_*` build args; “Повторить заказ” on the website adds items to the cart; `RESERVATION_TTL_MINUTES` seeds the default setting; waitlist/promo/demo-pay/webhook rate limiting, `TRUST_PROXY` for X-Forwarded-For; atomic CSV imports and `RECEIPT` on product creation; `Secure` cookies in production and CSRF tied to server sessions; Metrica domains in CSP; working `maxPrice=0`; health exposes only `{ok, service}`.

**The demo worker is decorative:** it has its own in-memory `Store` and shares no data with the website or bot (explicitly logged at startup). Jobs run on shared data only after Postgres (`packages/db`) is connected for every process.

## Production launch 13.12.2026 — ПСК «Оленевод» (Vorkuta)

All 10 task blocks were completed: stock clamping (UI+API+core), real legal details and pickup locations, 167-city reference + thermal shipping calculator, strict phone validation/sanitization, HoReCa module (from 15 kg, −12/−18/−25%, “Меркурий”, invoice), YooKassa as one gateway + `PAYMENT_MODE`, legal pages under 152-FZ (`/offer /privacy /consent /delivery`, 3 separate consents), Russian social channels (VK/Telegram; MAX/Dzen/Rutube empty slots), SEO (metadata, JSON-LD Organization/Product/Breadcrumb/FAQ, sitemap excluding admin, 167 city pages), bot with image cards.

```
$ npm run lint        # 0 errors, 0 warnings (after fixing unused import in /horeca)
$ npm run typecheck   # all workspaces OK (fixed duplicate freeShippingFromRub in bot, payment tuple type, TOP_CITY_NAMES import)
$ npm test            # Test Files 8 passed, Tests 45 passed (strict phone, cities, delivery, wholesale + INN, clamping, bot photo, contact)
$ npm run build       # OK, routes incl. 167 × /delivery/<city> (SSG), /horeca, /contacts, /offer /privacy /consent
$ npm run e2e         # 15 passed (9.7s)
  ✓ stock clamp: UI caps at available and API rejects oversell with item detail
  ✓ Moscow retail order: city shipping, separate consents, promo, demo pay
  ✓ HoReCa inquiry for 25 kg creates lead and invoice link
  ✓ legal pages, sitemap, robots and JSON-LD carry ПСК requisites
  ✓ delivery city page for Moscow renders ETA and prices
  ✓  + all previous tests (CSP headers, catalog, order, account, responsive 320–1920, keyboard)
```

First E2E run: 11/15. Fixed (a) test clicking the disabled “+”, (b) a promo code below the minimum in the Moscow scenario (quantity increased to 2), (c) header overflow at 768px (navigation now lg-only), (d) decoding the Cyrillic city slug, (e) duplicate ₽ in the wholesale row. Rerun: 15/15.

### Live verification against running services

- Production build on :3100 (Playwright webServer): Moscow order (1 kg × 2, OLENEVOD10 promo, thermal shipping of 1,340 ₽ per kg in a previous 2,390 ₽ order; total with free-shipping threshold calculated by the calculator), demo payment completed to PAID, tracking page shows status and city.
- HoReCa: inquiry “Ресторан Север”, 25 kg → `B2B-00001`, 12% discount, invoice download link returned.
- API oversell: `qty=99` with 2 available → `409`, message “Фарш нежный: запрошено 99 шт., в наличии максимум 2 шт.”, no reservation created.
- Postgres (isolated container, port 55432 because native PG occupied host 5432): `prisma db push` OK, `npm run seed` → `Seed complete: 21 products`; SQL verification: products=21, variants=26, pickup_points=6 (active=3), Setting inn=`1103011461`, staff=2.
- Telegram: sharp generated a product PNG card (18,626 bytes) and category banner (24,365 bytes); Bot API delivery returned `400 Bad Request: chat not found` because the admin had not pressed Start in `@olenevodVRK_bot`. Bot photo delivery is covered by fake-transport tests (10 passing bot tests); live delivery becomes available after Start.

## Production preparation 16.12.2026 — Telegram channel/bot, README, screenshots

- Channel `@olenevod_shop` and bot `@olenevod_shop_bot` were configured via Bot API: descriptions (olenevod.ru site + bot), bot avatar (`InputProfilePhoto` format JSON+`attach://`), channel avatar and description, one introduction post to pin (old posts were removed; pinning requires the bot’s “Закрепление сообщений” permission, `pinMessage` returned `404`).
- Bot: admin composer `/post` (`BOT_ADMIN_IDS=6460171489` locally in `.env`): formatted text (Telegram entities → HTML), optional photos (including photo + caption in one message) and link buttons, preview, channel publishing, `/cancel`. Fixed photo captions being lost on publication; regression covered by `buildChannelPost`.
- README: links to website/channel/bot/VK, pilot mode and `DATA_FILE`, `/post` in the bot description, link to `docs/telegram/POSTS.md`.
- Screenshots in `docs/screenshots` regenerated from a fresh production build (2x); 4 of 8 files changed.

```
$ npm run lint        # exit 0 (web eslint)
$ npm run typecheck   # web + bot + worker OK
$ npm test            # Test Files 11 passed, Tests 71 passed
$ npm run build       # OK (all workspaces, routes incl. 167 cities)
$ npm run e2e         # 16 passed (17.5s) against production :3100
$ npm run screenshots # 8 files, SCREENSHOTS DONE
$ docker compose config --quiet   # exit 0
$ curl :3100/api/health, :3000/api/health   # both 200 {"ok":true,"service":"web"}
Commit CI run: see GitHub Actions (docs/readme + screenshots; presentation unchanged).
```
- Manual steps known to be required before public production (not code): real phone/email in `/admin` (currently placeholders), change `ADMIN_PASSWORD`/`SESSION_SECRET`, VPS in Russia + domain + HTTPS, notification to Roskomnadzor, legal review of `/offer /privacy /consent /delivery`, YooKassa keys for online payment, original photography instead of stock photos.
