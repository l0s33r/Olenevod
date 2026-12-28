# Architecture and invariants

## Runtime shape

`apps/web` is a Next.js App Router service and the sole commercial checkout. `packages/core` provides validated domain calculations, order transitions, storage, cryptographic helpers and provider adapters. `apps/worker` handles expiration and staff notifications; `apps/bot` optionally handles Telegram login confirmation, approved catalog links and links to the checkout. Older full-bot checkout handlers remain isolated test/demo fixtures; production does not invoke them.

The three processes share one local SQLite file on the same host. The current implementation persists versioned state snapshots in a one-row SQLite table under an exclusive write transaction. SQLite WAL coordinates concurrent readers/writers and crash consistency. No Postgres service or unused Prisma schema is deployed.

A mutation obtains `BEGIN IMMEDIATE`, loads the latest committed snapshot, validates and applies the change synchronously, and commits one revision. On failure it restores in-memory state and rolls back. No external API calls are made while holding the lock. Readers refresh on revision changes. This design favors simplicity and correctness for a small store. Full-state serialization has O(total state) write cost; benchmark and migrate to normalized transactional tables before large-scale use. Do not run the database over NFS or across multiple hosts.

## Inventory and checkout

- `available = onHand - reserved`; duplicate variant lines are coalesced before checkout.
- Reserve and order creation happen together using current inventory and prices, not browser totals.
- Commercial order validation also excludes inventory with an unknown or expired batch date. One active lot per variant; separate variants are needed for concurrent lots. Every change must maintain nonnegative stock and `reserved <= onHand`.
- Payment confirmation commits reservation exactly once. Expiry/cancellation releases outstanding reservation. Existing reservations cannot be recommitted after release.
- Order creation is idempotent by client-generated UUID, validated against request details.
- Outside confirmed pickup, a live checkout creates a quote request. Delivery cost starts unspecified; the manager confirms a feasible cold-chain route with the customer before recording its cost. No online payment is initiated.
- The worker cleans up expired unpaid reservations every minute. Delayed/failed payment requires reconciliation; money received after expiry does not silently recreate stock.
- Optional gateway payments are verified by querying the provider and matching payment identifier, order metadata, currency, amount and status, never trusting webhook body status.

## Access, settings and data

- The environment selects demo, preview or live. Commercial routes require explicit launch approval and verified legal/contact data.
- Product publication requires a source note and real uploaded photo, label/nutrition and variant data. Edits invalidate approval. Demo products cannot appear in the live catalog by default.
- Staff sessions use random tokens, bound CSRF tokens, expiration, role checks and memory-hard password hashing. A server restart invalidates staff sessions. Only one web process supports this in-memory session/rate-limit state.
- Uploads are decoded as raster images, pixel/size limited, stripped of metadata, converted to WebP and written under random names to the private persistent volume.
- Optional Telegram one-time login proves only control of the Telegram account, not a phone number. A short-lived verified token links new web orders to that account. Guest orders remain accessible only via their high-entropy tracking link.
- Alerts contain SKU/order identifiers, not phone/address. Staff see necessary operational data in the authenticated console. Actual waitlist contact is acknowledged separately; a notification is not delivery proof.
- Production analytics are disabled by design until separate data-governance review.

## Migration

A valid legacy `DATA_FILE` JSON snapshot can be imported once to a sibling SQLite file; the original is not overwritten. Legacy settings can be read once from `state.json`; sample approvals and demo credentials are not retained for commercial launch. Keep an encrypted backup and assess imported data before re-opening. Never migrate a demo store into a live database. The commercial database should normally start fresh in preview mode, then become live only after sign-off.
