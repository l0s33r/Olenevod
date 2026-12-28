import { chmodSync, existsSync, mkdirSync, openSync, readSync, closeSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

/** Single-host, multi-process state repository. SQLite owns locking and crash
 * recovery; the application never performs competing JSON renames. A JSON
 * snapshot from the previous release can be imported once without deleting it.
 */
export class SnapshotDatabase<T> {
  private db: DatabaseSync;
  readonly filename: string;

  constructor(file: string, initial: T) {
    let legacy: T | undefined;
    // Keep existing legacy data untouched; migrate to a sibling database.
    if (existsSync(file)) {
      const fd = openSync(file, "r");
      const magic = Buffer.alloc(16);
      try { readSync(fd, magic); } finally { closeSync(fd); }
      if (magic.toString("ascii") !== "SQLite format 3\0") {
        legacy = JSON.parse(readFileSync(file, "utf-8")) as T;
        file += ".sqlite";
      }
    }
    this.filename = file;
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(file);
    if (process.platform !== "win32") chmodSync(file, 0o600);
    this.db.exec("PRAGMA busy_timeout = 15000; PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;");
    this.db.exec("CREATE TABLE IF NOT EXISTS snapshot (id INTEGER PRIMARY KEY CHECK (id=1), revision INTEGER NOT NULL, payload TEXT NOT NULL)");
    this.db.prepare("INSERT OR IGNORE INTO snapshot(id, revision, payload) VALUES (1, 0, ?)").run(JSON.stringify(legacy ?? initial));
  }

  read(): { revision: number; payload: T } {
    const row = this.db.prepare("SELECT revision, payload FROM snapshot WHERE id=1").get();
    if (!row || typeof row.payload !== "string" || typeof row.revision !== "number") {
      throw new Error("Store database snapshot is missing or invalid");
    }
    return { revision: row.revision, payload: JSON.parse(row.payload) as T };
  }

  write<R>(operation: (state: T) => { payload: T; value: R }): { revision: number; payload: T; value: R } {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const current = this.read();
      const result = operation(current.payload);
      const revision = current.revision + 1;
      this.db.prepare("UPDATE snapshot SET revision=?, payload=? WHERE id=1").run(revision, JSON.stringify(result.payload));
      this.db.exec("COMMIT");
      return { revision, ...result };
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  close(): void { this.db.close(); }
}
