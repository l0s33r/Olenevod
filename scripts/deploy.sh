#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ -f .env ]] || { echo "Initialize .env with scripts/init-production-env.mjs first."; exit 1; }
grep -Eq '^APP_MODE=live$' .env || { echo "Set APP_MODE=live in the server .env; demo/preview are not deployable by this script."; exit 1; }
docker compose up -d --build --wait
echo "Application ready behind the configured HTTPS reverse proxy. Open /admin to confirm shop details and publish products; no redeployment is needed."
