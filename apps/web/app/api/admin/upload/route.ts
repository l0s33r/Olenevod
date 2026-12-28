import { NextResponse } from "next/server";
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { requireAdmin, unauthorized } from "../guard";
import { uploadsDir } from "@/lib/uploads";

const MAX_BYTES = 10 * 1024 * 1024;

/** Whitelist decoded raster formats, cap pixels, strip metadata and never expose an original upload. */
export async function POST(req: Request) {
  const session = await requireAdmin(req);
  if (!session) return unauthorized();
  const length = Number(req.headers.get("content-length") || 0);
  if (length > MAX_BYTES + 64 * 1024) return NextResponse.json({ error: "Файл больше 10 МБ" }, { status: 413 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Файл не выбран" }, { status: 400 });
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > MAX_BYTES || file.size === 0) {
    return NextResponse.json({ error: "Допустимы JPEG, PNG, WebP до 10 МБ" }, { status: 400 });
  }
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24000000, failOn: "error" });
    const meta = await image.metadata();
    if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format) || (meta.pages ?? 1) > 1) throw new Error("unsupported");
    const output = await image.rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
    const dir = uploadsDir();
    await mkdir(dir, { recursive: true, mode: 0o750 });
    const name = `${randomUUID()}.webp`;
    await writeFile(path.join(dir, name), output, { flag: "wx", mode: 0o640 });
    return NextResponse.json({ ok: true, url: `/uploads/${name}` });
  } catch {
    return NextResponse.json({ error: "Не удалось обработать изображение" }, { status: 400 });
  }
}
