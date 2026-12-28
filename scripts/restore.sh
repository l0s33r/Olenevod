#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
file="${1:?usage: restore.sh backups/olenevod-*.tar.gz --yes}"
[[ "${2:-}" == --yes ]] || { echo "Restore replaces the store. Pass --yes after reviewing the archive."; exit 1; }
sha256sum -c "$file.sha256"
python3 - "$file" <<'PY'
import sys, tarfile
from pathlib import PurePosixPath
with tarfile.open(sys.argv[1],"r:gz") as archive:
    names=set()
    for item in archive:
        path=PurePosixPath(item.name)
        if path.is_absolute() or ".." in path.parts or not (item.isfile() or item.isdir()):
            raise SystemExit("Unsafe archive member")
        names.add(str(path))
    if "store.sqlite" not in names:
        raise SystemExit("No store.sqlite in the archive")
PY
./scripts/backup.sh
mapfile -t running < <(docker compose --profile telegram ps --status running --services)
docker compose --profile telegram stop
# Restore only after a verified fresh rollback archive and stopping all writers.
docker compose run --rm --no-deps -T --entrypoint sh web -c 'set -eu; find /app/data -mindepth 1 -maxdepth 1 -exec rm -rf {} +; tar -xzf - -C /app/data' < "$file"
if (("${#running[@]}")); then docker compose --profile telegram start "${running[@]}"; fi
echo "Restore complete; verify health and inventory before accepting orders."
