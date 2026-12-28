# OLENEVOD repository conventions

- Keep TypeScript, identifiers, internal documentation and commit messages in English; storefront and staff UI are Russian.
- Follow the user-approved repository design: understated cream paper, forest green, burgundy, typography, original thematic SVG line icons and accessible motion. No generic AI-dashboard styling.
- Never invent business facts, SKUs, prices, nutrition, certificates or delivery guarantees. Demo data is explicitly illustrative. Production cards require source, photo rights and owner approval; legal and company facts require owner confirmation.
- One commercial checkout (web), one SQLite WAL store on a single host; Telegram is optional. Never change stock/order state outside the synchronous transaction.
- Fail closed in preview/live. No secrets, real personal data, sample payments or third-party side effects in tests/preview. Read deployment and security docs before modifying integration code.
- Run `npm ci`, lint, typecheck, tests, build, browser tests and dependency audit before release. State what actually ran and disclose unresolved issues.
