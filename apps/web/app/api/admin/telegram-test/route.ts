import { NextResponse } from "next/server";
import { notifyAdmin } from "@/lib/notify";
import { requireAdmin, unauthorized } from "../guard";

export async function POST(req: Request) {
  const session = await requireAdmin(req);
  if (!session) return unauthorized();
  const sent = await notifyAdmin("Тестовое сообщение из админки «Оленевод».");
  return NextResponse.json({ ok: true, sentToTelegram: sent });
}
