# Personal data: collection, transfer, and storage

Controller: Olenevod Agricultural Production Cooperative (ПСК «Оленевод»),
TIN 1103011461, OGRN 1021100812017, 169905, Республика Коми, г. Воркута,
ул. Оленьсовхозная, д. 8. Full customer-facing texts: [Personal data processing policy](/privacy)
and [Consent to personal data processing](/consent). Legal details are inserted from
settings (`/admin`); texts are stored in core's `LEGAL_PAGES`.

## Data collected and consent points

| Channel | Data | Consent shown at |
|---|---|---|
| Website — checkout | Name, `+7` phone, email (if provided), delivery address, comment, marketing opt-in | "Передача и хранение персональных данных" section and separately unchecked consent checkbox (152-FZ), separate offer checkbox, and third optional marketing checkbox |
| Website — HoReCa (`/horeca`) | Company, TIN, city, contact person, phone, email, volume/cuts | Text beneath submit button with policy and consent links |
| Website — account | Phone for one-time sign-in code | Caption beneath account phone input |
| Website — waiting list | Phone | Caption below the "Сообщить о появлении" form |
| Telegram bot | Name, phone (`request_contact` button or manual input), address, Telegram ID | Consent notice in `/start` plus separate "Соглашаюсь / Не соглашаюсь" gate before checkout; checkout does not proceed without consent |

## Data recipients (only to fulfil an order)

- Couriers and pickup points — name, phone, delivery address/city.
- Payment provider YooKassa — order amount and payment details (not delivery address).
- DaData service (only when `DADATA_API_KEY` is set) — address entered for autocomplete.
- Telegram Bot API — phone number and messages within the bot technically pass through
  Telegram infrastructure (note: the bot uses Telegram servers, not solely Russian infrastructure).

Data is not sold to third parties. Marketing messages require separate consent.

## Storage and retention

- Databases and application servers are located within the Russian Federation
  (production hosting is in Russia; see `docs/DEPLOY.md`).
- Order data is retained for the duration of order fulfilment, accounting and tax
  requirements, and applicable limitation periods; then deleted or anonymized.
- One-time login codes remain valid for 10 minutes and cannot be reused.
- Analytics cookies (Yandex Metrica and Google Analytics) are loaded **only after**
  accepting the cookie banner ("Принять всё"). Before consent, only technically
  necessary cookies are active and counters are not even loaded (no preconnect or
  scripts in the page). IDs are named "Яндекс.Метрика ID" and "Google Analytics ID"
  in `/admin` → Settings → Store. No external CDNs or fonts (the font is self-hosted);
  visitor IP addresses are not exposed to third-party services until analytics consent is given.

## Withdrawal of consent and data subject rights

Consent can be withdrawn and data requested, corrected, or deleted at any time.
The controller's address, phone, and email appear on the `/privacy` page and
in the footer. After withdrawal, data is deleted or anonymized unless required
otherwise by law (order-related accounting records retained in anonymized/mandatory form).

## Roskomnadzor

Before public launch, the controller submits a notification of intent to process
personal data to Roskomnadzor at https://pd.rkn.gov.ru — a persistent reminder
banner is displayed in the admin panel. The legal texts at `/privacy` and
`/consent` are templates and must be reviewed by a lawyer before publishing.
