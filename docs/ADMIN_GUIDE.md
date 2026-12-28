# Admin panel guide (`/admin`)

Sign-in: demo credentials are displayed on the sign-in screen. Roles: **OWNER** has full
access, including settings and staff; **MANAGER** can manage orders, inventory, and the
catalog, and view promo codes.

> If a default-credentials warning appears at the top, change `ADMIN_PASSWORD`
> in `.env` and recreate the owner (or change the manager's password in the
> "Сотрудники" / Staff section).

## Orders

- Status counters and a list of recent orders.
- Buttons for permitted transitions (`NEW → PAID → PACKING → SHIPPED → DELIVERED`
  and others) come from the state machine; "Подтвердить оплату (COD)" (Confirm payment)
  commits the stock reservation.
- Enter and save the tracking number on the order card.
- "Упаковочный лист" (Packing slip) is a printable form for the packer (Ctrl+P / print button).
- "Ссылка клиента" (Client link) is a tracking page accessed via a secret token.

## Inventory

- Variant table: on hand / reserved / available.
- Quick `+1` / `−1`, receipts with batches, write-offs with a reason, and stocktake
  (actual balance). Every operation is recorded in the stock movement log.
- CSV: "Скачать stock.csv" (Download stock.csv) exports the current data; import
  accepts pasted CSV with the `sku,onHand` header (sets actual balances).
- Rows with available stock ≤ threshold are highlighted; the list also appears on
  the "Заказы" (Orders) tab, with worker alerts sent to Telegram.

## Catalog

- Edit names, nutrition information (per 100 g), and ingredients; set variant prices.
- Create a product: name, slug (Latin characters), price, stock, SKU.
- Upload photos: images are validated, converted to WebP (sharp, up to 1600 px),
  and saved to `public/uploads`.

## Settings (OWNER only)

Brand, legal name, TIN, OGRN, address, phone, email, free delivery threshold,
reservation TTL, low-stock threshold, Yandex Metrica ID (script loads only after cookie consent).
The "Тестовое Telegram-уведомление" (Test Telegram notification) button tests the
bot integration (logs in demo mode).

## Promo codes, staff, audit

- Promo codes: percentage / fixed discount / free delivery, minimum order amount.
- Staff: create OWNER/MANAGER accounts with passwords of at least eight characters (Argon2id).
- "Аудит и остатки" (Audit and inventory) tab: stock movements and staff activity log.
- Legal templates (offer, policy, delivery) at `/info/*` display a "Проверьте у юриста"
  (Have a lawyer review) notice; content is stored in the database/seed (`LEGAL_PAGES`).
