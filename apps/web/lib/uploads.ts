import path from "node:path";

export function uploadsDir(): string {
  return process.env.UPLOADS_DIR || path.join(process.cwd(), "data", "uploads");
}
export function uploadName(url: string): string | undefined {
  return /^\/uploads\/([a-f0-9-]{36}\.webp)$/.exec(url)?.[1];
}
