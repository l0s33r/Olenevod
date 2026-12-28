import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { publicProducts } from "@/lib/store";
import { getSession } from "@/lib/session";
import { uploadsDir } from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^[a-f0-9-]{36}\.webp$/.test(name)) return new NextResponse(null, { status: 404 });
  const attached = publicProducts().some((p)=>p.imageUrl === "/uploads/"+name);
  if (!attached && !await getSession()) return new NextResponse(null,{status:404});
  try {
    const data = await readFile(path.join(uploadsDir(), name));
    return new NextResponse(new Uint8Array(data), { headers: {
      "Content-Type": "image/webp", "Content-Length": String(data.length),
      "Cache-Control": attached ? "public, max-age=300" : "private, no-store", "X-Content-Type-Options": "nosniff"
    } });
  } catch { return new NextResponse(null, { status: 404 }); }
}
