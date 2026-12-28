# Customizing owner details (checklist)

Everything below is stored in settings/database, not in code. After replacing
the details, restart `web` (and reseed the demo data if necessary).

## Legal details and contacts (`/admin` → Settings or `Setting` table)

- [x] Brand (`brand`) — "Оленевод" (Olenevod agricultural production cooperative, Vorkuta)
- [ ] Legal name (`legalName`)
- [x] TIN 1103011461, OGRN 1021100812017, KPP 110301001, OKPO 00172066 (Olenevod cooperative)
- [x] Production address: 169905, Республика Коми, г. Воркута, ул. Оленьсовхозная, д. 8
- [ ] Phone and email — **placeholders** `+7 (800) 000-00-00`, `hello@olenevod.example`: replace with actual details in `/admin` → Settings
- [ ] Free delivery threshold, reservation TTL, low-stock threshold
- [ ] Yandex Metrica ID (empty — no analytics; loaded after consent)

## External service keys (`.env`)

- [ ] `YOOKASSA_SHOP_ID` / `YOOKASSA_SECRET_KEY` / `YOOKASSA_RETURN_URL`
- [ ] `CDEK_API_URL` / `CDEK_CLIENT_ID` / `CDEK_CLIENT_SECRET`
- [ ] `DADATA_API_KEY`
- [ ] `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_CHAT_ID`, `BOT_ADMIN_IDS`, `BOT_WEBHOOK_SECRET`
- [ ] `ADMIN_EMAIL` / `ADMIN_PASSWORD`, `SESSION_SECRET` — must change
- [ ] `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME`

## Catalog and content

- [ ] Products, prices, SKUs, nutritional information — `/admin` → Catalog (or seed `packages/core/src/seed-data.ts` + `npm run seed`)
- [ ] Product photos — see `docs/PHOTOS_TODO.md`, upload in `/admin` (WebP in `public/uploads`)
- [ ] Promo codes — `/admin` → Promo codes (demo: `OLENEVOD10`, `FIRST500`, `FREESHIP`)
- [ ] Delivery zones and rates — `DeliveryZone` / `DELIVERY_ZONES` seed
- [ ] Reviews and FAQ — `REVIEWS` / `FAQ_ITEMS` seed, then the `Review`/`FaqItem` table
- [ ] Legal pages — **have a lawyer review** (`/info/offer` and others, notice on the pages)

## After replacement

- [ ] `npm run lint && npm run typecheck && npm test && npm run build`
- [ ] `npm run e2e` and `npm run screenshots` (update README screenshots)
- [ ] Test order: website → payment → admin panel → staff bot

## Production launch: completed and pending

- [x] Olenevod cooperative legal details, production address, three Vorkuta pickup points plus inactive templates (Syktyvkar/Moscow/St. Petersburg) — `/admin` → Settings → Pickup points
- [x] Social accounts: VK `vk.com/public98396481`, Telegram channel `t.me/olenevod_shop`, bot `t.me/olenevod_shop_bot`; MAX/Dzen/Rutube are empty slots (hidden until filled)
- [ ] Actual phone and email (see above)
- [ ] Personal data operator notification to Roskomnadzor: **pd.rkn.gov.ru** — submit before public launch
- [ ] YooKassa: `PAYMENT_MODE=yookassa` + `YOOKASSA_SHOP_ID/SECRET_KEY` in `.env` or `/admin`; SBP/SberPay/T-Pay methods are enabled in the YooKassa account
- [ ] Press Start in `@olenevodVRK_bot` from the admin account (otherwise Telegram will not let the bot message first — "chat not found")
- [ ] Product photos per `docs/PHOTOS_TODO.md`
- [ ] Lawyer review: `/offer`, `/privacy`, `/consent`, `/delivery`
