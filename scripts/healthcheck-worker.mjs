// Worker healthcheck: heartbeat file must be fresh (< 3 minutes).
import { statSync } from "node:fs";
import { dirname } from "node:path";

const database = process.env.STORE_DATABASE || process.env.DATA_FILE;
const file = process.env.WORKER_HEARTBEAT_FILE
  || (database ? `${dirname(database)}/worker-heartbeat` : "");
if (!file) {
  console.error("WORKER_HEARTBEAT_FILE/STORE_DATABASE not set");
  process.exit(1);
}
try {
  const ageMs = Date.now() - statSync(file).mtimeMs;
  process.exit(ageMs < 180000 ? 0 : 1);
} catch {
  process.exit(1);
}
