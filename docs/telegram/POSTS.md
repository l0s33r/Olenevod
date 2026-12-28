# Telegram bot and channel — branding content pack

Website: https://olenevod.ru · Channel: https://t.me/olenevod_shop · Store bot: https://t.me/olenevod_shop_bot · VK: https://vk.com/public98396481

Company: ПСК «Оленевод», 169905, Воркута, ул. Оленьсовхозная, д. 8.

All customer-facing copy is in Russian with no emoji (project rule: zero emoji in the interface).
Prices and figures match the catalog seed. The bot token is never committed: the script
reads it from `.env` and does not print it.

## How to apply

Script: `scripts/telegram-design.mjs` (Node 18+, global `fetch`/`FormData`).

```bash
# read-only: bot permissions in the channel and the plan (default, no changes)
node scripts/telegram-design.mjs

# apply the bot profile and, if the bot administers the channel, its description/photo
node scripts/telegram-design.mjs --apply

# same, plus introductory post and pinning
node scripts/telegram-design.mjs --post
```

The token is obtained from the `TELEGRAM_BOT_TOKEN` environment variable or root
`.env` (same pattern as `scripts/env-loader.mjs`). The token is never printed or committed.

## Bot profile (Bot API)

- Short description (`setMyShortDescription`, ≤120 characters):
  «Оленина из Воркуты с доставкой по России в термобоксах. Сайт: olenevod.ru. Каталог, корзина и заказы — в боте.»
- Full description (`setMyDescription`, ≤512 characters):

  > Оленина из Воркуты с доставкой по всей России в термобоксах.
  >
  > Купить в магазине: https://olenevod.ru
  > Купить в боте: https://t.me/olenevod_shop_bot
  > Канал: https://t.me/olenevod_shop
  > ВКонтакте: https://vk.com/public98396481

- Commands (`setMyCommands`) — public handlers only from `apps/bot/src/index.ts`
  (`/start`, `/orders`; `/orders` shows customers their own orders and staff new orders):

  | Command | Menu description |
  |---|---|
  | `/start` | Открыть магазин |
  | `/orders` | Мои заказы |

  Staff-only `/stock`, `/today`, `/id` are omitted from the public menu.
  Customers open the catalog through buttons after `/start`; no separate catalog command is provided.
- Bot avatar: attempt `setMyProfilePhoto` with `assets/avatar-1024.png`.
  If unavailable, upload manually through `@BotFather` → `/setuserpic` → `@olenevod_shop_bot`.

Bot greeting on `/start` (already in the bot code, unchanged here): «Здравствуйте! Это ПСК «Оленевод» — оленина из Воркуты с доставкой по России. Выберите раздел ниже: каталог, корзина или ваши заказы.»

## Channel (only if the bot is an administrator)

- Description (`setChatDescription`, ≤255 characters):
  «Оленина из Воркуты с доставкой по всей России в термобоксах. Купить в магазине: https://olenevod.ru · Купить в боте: https://t.me/olenevod_shop_bot»
- Channel photo (`setChatPhoto`, requires `can_change_info`): `assets/avatar-1024.png`
  contains the brand's own logo from `apps/web/public`, flattened onto the dark
  brand color `#0B0B0C`. A 512-pixel version is alongside it at `assets/avatar-512.png`.

## Posts (only with `can_post_messages`)

Captions use HTML (`parse_mode`), links via `<a href>`, length ≤1024 characters.
The channel has one introductory post (INTRO, message_id 8, published 2026-12-15);
four previous posts were removed at the owner's request. INTRO is pinned silently
(`pinMessage`) when `can_pin_messages` is granted.

### INTRO — introductory post, intended for pinning (photo: `apps/web/public/demo/gift-grill.jpg`)

> **Оленина из тундры — к вашей кухне**
> Магазин ПСК «Оленевод»: оленина из Воркуты — стейки, фарш и деликатесы из северного оленя.
>
> Постное мясо: белок 20–22 г, жир 5–6 г на 100 г. КБЖУ указано на каждый товар.
> Доставляем в термобоксах при −18 °C по всей России за 1–7 дней. Бесплатно от 7 000 ₽.
>
> **Купить оленину:**
> В магазине: https://olenevod.ru
> В Telegram-боте: https://t.me/olenevod_shop_bot
>
> **Мы на связи:**
> Канал: https://t.me/olenevod_shop
> ВКонтакте: https://vk.com/public98396481
>
> Пришло тёплым? Напишите нам в день доставки — заменим или вернём деньги.

## Photo sources and licenses

Product photos in the channel are freely licensed and are not claimed as original.
The complete table is in `apps/web/public/demo/ATTRIBUTION.md`. Used here:

| Post | File | Source | Author | License |
|---|---|---|---|---|
| INTRO | `apps/web/public/demo/gift-grill.jpg` | https://www.pexels.com/photo/photograph-of-roasted-potatoes-and-beef-7491904/ | Minche Photo | Pexels License |

The channel/bot avatar (`assets/avatar-1024.png`, `assets/avatar-512.png`) is the
brand's own logo from `apps/web/public/icon-512.png`, flattened onto `#0B0B0C` with
sharp; no third-party photos are included.

Other available assets for future posts, not sent now: `apps/web/public/demo/steak-medalion.jpg`, `apps/web/public/demo/jerky.jpg`, `apps/web/public/demo/gift-family.jpg`,
`docs/banner.png` (1200×320), and screenshots `docs/screenshots/home-mobile-375.png`,
`catalog-mobile-375.png`, `product-mobile-375.png`.

## Owner checklist (manual steps outside the API)

- [x] **Bot made a channel administrator** (2026-12-15): posting, changing info, and deleting messages are granted.
- [ ] **Grant the bot permission to pin messages** ("Закрепление сообщений"): @olenevod_shop → Manage channel → Administrators → @olenevod_shop_bot → Pin messages. Currently `pinMessage` returns 404 and `can_pin_messages` is absent; after granting permission, pin INTRO (message_id 8) with a single `pinMessage` call.
- [ ] **Press Start in the bot** (`https://t.me/olenevod_shop_bot`); without this, the bot cannot message owners/customers (staff notifications, code-based sign-in). Also check the greeting and catalog button.
- [ ] **Bot avatar through BotFather**, if `setMyProfilePhoto` fails: `@BotFather` → `/setuserpic` → choose `@olenevod_shop_bot` → upload `docs/telegram/assets/avatar-1024.png`. Optionally update the bot's name there too (`/setname`).
- [ ] **Before running `--post` again, inspect the channel feed manually**: Bot API does not return channel history, so the script cannot see previously published posts. A re-run creates duplicates. If posts have already been sent (the script printed `message_id`), do not run again.
- [ ] **Replace contact placeholders**: the phone and email in store settings are administrative placeholders. They are not published in posts or descriptions; add real contact details only in `/admin` → Settings and on the website.
- [ ] **Replace stock photos with original photos** as photography becomes available (`docs/PHOTOS_TODO.md`, upload through `/admin`): storefront product photos, hero, and thermal box shots. Update the table above.
- [ ] **Legal review**: the personal data notice was removed from channel/bot descriptions at the owner's request (2026-12-15). Consent is still collected in the bot during checkout; the full text is on the site's `/privacy` page. Restore wording if needed after legal review.

## Known discrepancies and limits

- The shop's official pilot mode is limited to Vorkuta, but the site and channel copy
  already advertise nationwide shipping. The wording above reproduces the site's wording
  unchanged. If there is a mismatch, store settings in `/admin` are authoritative.
- Bot API cannot read channel history or previously sent posts except for `message_id`
  from responses: already published content can only be inspected in the channel itself.
- Not all Bot API versions support `setMyProfilePhoto`: the script attempts the method,
  prints a BotFather hint on error, and continues.

## Run log 2026-12-15 (actual result)

Preflight: `getMe` — ok (@olenevod_shop_bot; `short_description` and `description`
empty — bot profile was unconfigured before the run). `getChat @olenevod_shop` — ok
("Оленевод", empty description, no photo). `getChatMember` for the bot in the channel
failed: "Bad Request: member list is inaccessible". Channel administrator permissions
were not verified, so `setChatDescription`, `setChatPhoto`, posting, and pinning were
intentionally not attempted (the project required not attempting them without verified
administrator status).

Applied (`node scripts/telegram-design.mjs --apply`, one attempt per method):

| Call | Result |
|---|---|
| `setMyShortDescription` | ok |
| `setMyDescription` | ok |
| `setMyCommands` (start, orders) | ok; verified via `getMyCommands` |
| `setMyProfilePhoto` (avatar-1024.png) | fail: "Bad Request: photo isn't specified" — upload manually through @BotFather `/setuserpic` |
| Channel: description/photo, posts P1–P4, pin | skipped: bot administrator status not confirmed |

Post-application verification: `getMyCommands` shows both commands. `getMe` still returns
empty `description`/`short_description`; the API accepted the write but those texts
cannot be read via `getMe` (visually verify the @olenevod_shop_bot profile in Telegram).
`getChat` still shows an empty channel description and no photo (the channel was not modified).

Post message IDs: none (no posts sent). Once the bot has channel administrator rights,
run `node scripts/telegram-design.mjs --post` — the script verifies permissions and
sends P1–P4 with P1 pinned (historical planned behavior).

## Log 2026-12-15 (evening): admin rights granted, one introductory post

The bot became a channel administrator. `--apply`/`--post`: channel description and photo,
bot avatar (`InputProfilePhoto` JSON + `attach://` format, confirmed with
`getUserProfilePhotos` total=1), posts P1–P4 (message_id 3–6). Then at the owner's request:
post captions were edited (two links "Купить в магазине / Купить в боте", the site olenevod.ru
throughout, photo credit and personal data lines removed), then all previous posts
were deleted (message_id 2–6; Telegram does not allow deleting service message No. 1).
A single introductory post INTRO was published (message_id 8, photo `gift-grill.jpg`,
699-character caption). Pinning: `pinMessage` returned `404 Not Found` twice —
the bot lacks `can_pin_messages`. When the owner grants "Закрепление сообщений",
INTRO (8) can be pinned in one call.
