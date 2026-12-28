# Telegram bot

Shopping, website sign-in, and staff operations are available from Telegram.
Implementation: `apps/bot/src/handlers.ts` (all logic on top of `@venison/core`),
`apps/bot/src/index.ts` (grammY: polling or webhook).

## Run

```bash
# .env: TELEGRAM_BOT_TOKEN=..., optionally TELEGRAM_ADMIN_CHAT_ID=..., BOT_ADMIN_IDS=123,456
npm run dev:bot
```

Without a token, the bot logs a demo-mode warning and exits. All logic
is covered by tests with a simulated Bot API transport
(`apps/bot/tests/bot.test.ts`: start, catalog, basket, checkout, payment,
stale buttons, idempotency). In Docker the bot also starts without a token
(exit 0, demo message in logs).

Modes: polling by default; webhook — `BOT_MODE=webhook` + `BOT_WEBHOOK_SECRET`
(port `BOT_WEBHOOK_PORT`, grammY secret token validation). Additional features:
throttling at 5 updates/sec per user, deduplication of repeated taps with an
8-second TTL (navigation buttons work again after a pause; `pay:` is idempotent),
graceful shutdown on SIGINT/SIGTERM, and stale buttons respond with
"Откройте /start заново" without crashing the process.

## Customer flows

- `/start` — menu; `/start login_<token>` — confirm website sign-in.
- Browse catalog categories → product (nutrition information, variants) → add to basket / waiting list.
- Basket → checkout: name → `+7` phone → region → address → order;
  "Оплатить (демо)" (Pay in demo mode) confirms payment and commits the reservation.
- "Мои заказы" (My orders) — statuses, payment, and reordering into the basket.
- Free text outside checkout is relayed to the manager (if an admin chat is configured).

## Staff (`BOT_ADMIN_IDS`)

- `/id` — bot sends your Telegram ID (for `TELEGRAM_ADMIN_CHAT_ID` and `BOT_ADMIN_IDS`).
- `/orders` — active orders with buttons; tapping advances status according to the state machine.
- `/stock` — stock ≤ 3; `/today` — today's orders.
- `/post` — compose a channel post (`TELEGRAM_CHANNEL`, default `@olenevod_shop`):
  text preserves formatting (bold/italic/links/quotes converted from Telegram entities),
  optional photo (a single message with photo and caption is supported), optional link buttons
  (up to three "Текст | https://…" lines), preview, then publish with a button. Cancel via `/cancel`.
  Drafts live only in bot process memory.
- New order and payment notifications are sent to `TELEGRAM_ADMIN_CHAT_ID`.

## Sign-in deep link from the website

The account area creates a one-time code and a link
`t.me/<bot>?start=login_<token>`. The bot confirms the code once; tapping again returns
"Код входа недействителен" (Invalid sign-in code). Development confirmation
without Telegram is available only when `DEV_CONFIRM_ENABLED=true` (locally).
