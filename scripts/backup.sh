#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
mkdir -p backups
stamp=$(date -u +%Y%m%dT%H%M%SZ)
file="backups/olenevod-$stamp.tar.gz"
mapfile -t running < <(docker compose --profile telegram ps --status running --services)
restart() { if (("${#running[@]}")); then docker compose --profile telegram start "${running[@]}" >/dev/null; fi; }
trap restart EXIT
docker compose --profile telegram stop >/dev/null
tmp="$file.tmp"
trap 'rm -f "$tmp"; restart' EXIT
docker compose run --rm --no-deps -T --entrypoint tar web -C /app/data --exclude=./worker-heartbeat -czf - . > "$tmp"
gzip -t "$tmp"
mv "$tmp" "$file"
sha256sum "$file" > "$file.sha256"
echo "Private, consistent data and image backup: $file"
