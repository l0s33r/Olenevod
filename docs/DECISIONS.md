# Design decisions

1. **Zero-key demo by default.** Without keys or a database, everything runs on
   an in-memory `Store` seeded with data. The same provider interfaces
   (`deliveryProviderByName`, `paymentProviderByName`, `Notifier`,
   `suggestAddress`) use real APIs when env keys are configured and fall back
   to demo/zones on network errors. No fake "success" placeholders: fallback
   explicitly returns a demo provider/empty result.
2. **Atomic stock reservation — one contract, two implementations.** Demo:
   synchronous conditional check `onHand - reserved >= qty` and serialization
   by variant. Postgres: conditional transactional UPDATE in `reserveStockAtomic`.
   The "50 parallel attempts for 10 units → exactly 10" test exercises the real demo implementation.
3. **Passwords: Argon2id + scrypt compatibility.** New passwords (staff in
   admin panel, DB seed) use Argon2id; the web admin demo seed initializes
   synchronously on startup using core's scrypt hash. The verifier in
   `lib/passwords.ts` accepts both formats. This supports synchronous bootstrap
   without races; both KDFs are salted.
4. **Client uses only core subpaths.** Importing the entirety of `@venison/core`
   pulled `node:crypto` modules into the client bundle (first build failure).
   Exports `./pricing`, `./seed-data`, `./state-machine`, `./types`, and
   `./csv` were added; client components import only these.
5. **SVG illustrations instead of downloaded photos.** Stable freely licensed
   URLs could not be found without guessing IDs. The explicit fallback from
   AGENTS.md was selected: original SVG branding + `docs/PHOTOS_TODO.md`
   listing photos to capture. Third-party copyrighted photos and AI artifacts
   were prohibited by the project requirements.
6. **Playwright on the local machine.** `playwright install chromium` exceeded
   the 10-minute timeout; headless-shell did not download. The resolver in
   `playwright.config.ts` and `scripts/screenshots.mjs` checks env,
   then the Playwright installation, then any local build from
   `%LOCALAPPDATA%\ms-playwright` (successfully used `chromium-1259`).
   CI uses standard installation. Tests and screenshots ran in real Chromium.
7. **Versions pinned against the registry.** Checked through `npm view`:
   Next 15.5.9, React 19.1.0, Prisma 6.19.3, Vitest 3.2.4, grammY 1.36.3,
   zod 3.24.2, Tailwind 3.4.17, and others — stable releases, not newly published
   versions (Next 16 / Prisma 7 / Vitest 5 were intentionally not used).
8. **Development login confirmation** — explicit opt-in only
   (`DEV_CONFIRM_ENABLED=true` locally), or a non-production environment.
   Disabled in Docker production; sign-in is confirmed through the bot only.
9. **Bot exits with code 0 without a token** and a demo-mode message.
   Otherwise Compose health checks would fail in a clean demo; all logic
   is still covered by handler tests on a simulated transport.
10. **Publishing was not performed automatically at that stage:** the project name
    `<REPO_NAME>` was a placeholder; commands are in `docs/PUBLISH.md` (gh was authorized).
11. **Production branding and Olenevod cooperative details.** Default Settings
    now use actual details: TIN 1103011461, OGRN 1021100812017, KPP 110301001,
    OKPO 00172066, chairperson Pasynkov S.G., production in Vorkuta. Phone/email
    deliberately remain placeholders because actual details were not supplied;
    CUSTOMIZATION lists them as mandatory replacements.
12. **Cities and delivery.** Core includes a directory of 167 cities (region,
    district, postal code, cold-chain ETA from Vorkuta). Cost = thermal box +
    180 RUB × average transit days + RUB/kg × kg (Vorkuta uses a flat city
    rate of 290 RUB), free above the threshold. Rates (box, RUB/kg, threshold)
    are editable in `/admin`; DaData with a key augments built-in address suggestions.
13. **Strict phone validation and sanitization.** `normalizePhone` accepts only
    `+7 [89]XXXXXXXXX` (11 digits), rejects fake repeated-digit numbers, letters,
    and reserved characters; all free text passes through server-side `sanitizeText`.
14. **One payment gateway.** `PAYMENT_MODE` (demo|yookassa) lives in Settings
    (seeded from env) and is editable in `/admin` along with YooKassa keys.
    The server blocks demo payment in live mode. SBP/SberPay/T-Pay are methods
    provided by YooKassa and require no separate integrations.
15. **Federal Law 152-FZ.** Legal pages `/offer /privacy /consent /delivery`
    render templates with details from Settings (`renderLegalBody`), so admin
    edits are immediately visible to customers. Three separate checkout checkboxes:
    personal data consent (required), offer (required), marketing (optional, never preselected).
16. **Bot photos are generated, not external URLs.** Product and category cards
    are sent as real PNG files from sharp (SVG template → PNG, memory cache).
    Telegram reliably renders attachments without external links. Live delivery
    depends on the user pressing Start in the bot conversation.
17. **Host port 5432.** Native PostgreSQL on [::1]:5432 was detected on the build
    machine. Schema/seed checks ran on an isolated container mapped to 55432
    (push + seed + counters confirmed in SQL).
