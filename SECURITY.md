# Security policy

## Supported versions

| Branch | Support |
|---|---|
| `main` | Yes — fixes are published here |
| Tags/releases | As released |

## Reporting a vulnerability

**Do not create public issues with exploit details.** Report privately:

1. GitHub Private Vulnerability Reporting: **Security** tab → **Report a vulnerability** in this repository (preferred).
2. Or email the address configured in the shop settings (site's Contacts section) with the subject "Security: …".

Include: affected endpoint/component, steps to reproduce, impact, and potential fixes.
Use English or Russian if possible.

## Our commitments

- Acknowledge receipt within three working days.
- Assess severity and provide a remediation plan (critical issues are prioritized based on impact).
- Do not publish details until the fix is released; acknowledge the researcher in release notes if they agree.

## Security overview

- Staff passwords use Argon2id/scrypt; sessions are `httpOnly` + `Secure` in production.
  CSRF is tied to the server-side session; login, checkout, and forms are rate-limited.
- The YooKassa webhook does not trust the request body: payments are verified again through
  the YooKassa API (status, amount, currency, orderId).
- Production CSP without `unsafe-eval`, security headers, parameterized Prisma queries,
  sanitization of user text, and strict `+7` phone validation.
- Analytics (Yandex Metrica/Google Analytics) load only after explicit cookie consent.
  Secrets are stored only in `.env`, excluded from Git and Docker via `.dockerignore`.

Thank you for helping keep the store and customers safe.
