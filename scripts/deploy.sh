#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ -f .env ]] || { echo "Initialize .env with scripts/init-production-env.mjs first."; exit 1; }
! grep -Eq '^APP_MODE=demo$' .env || { echo "Refusing to expose demo mode."; exit 1; }
docker compose up -d --build --wait
echo "Application ready behind the configured HTTPS reverse proxy. Commerce remains gated."
