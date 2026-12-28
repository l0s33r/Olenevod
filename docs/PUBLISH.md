# Publishing on GitHub

The repository was created and pushed on 2026-12-14 from the owner's account.
Its current address is:

- **https://github.com/l0s33r/Olenevod** (public, `main` branch)

The code is distributed under the proprietary `LICENSE` (all rights reserved):
public visibility is for inspection and auditing only; commercial use without
written permission from the Olenevod cooperative is prohibited.

To publish again / update:

```bash
git status
git log --oneline -5
git push origin main
gh repo view --json url,visibility,nameWithOwner
```

Checks before pushing:

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

Do not commit `.env` (in `.gitignore` and `.dockerignore`), `node_modules`,
`.next`, `dist`, or `test-results`. Before each push, perform a quick secret scan of the tree.
