import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizePhone, isPublished } from "@venison/core";
import { getStore, getState, rateAllow, getMode, ordersEnabled } from "@/lib/store";
import { getClientIp } from "@/lib/client-ip";

const schema = z.object({ variantId: z.string().min(1), phone: z.string().min(10).max(30), agreePd: z.boolean().optional() });

export async function POST(req: Request) {
  if (!ordersEnabled()) return NextResponse.json({ error: "Приём заявок пока закрыт." }, { status: 503 });
  if (!rateAllow(getState().waitlistAttempts, getClientIp(req), 10, 60000)) {
    return NextResponse.json({ error: "Слишком много попыток. Подождите минуту." }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  if (getMode() !== "demo" && !parsed.data.agreePd) return NextResponse.json({ error: "Нужно согласие на обработку данных." }, { status: 400 });
  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return NextResponse.json({ error: "Телефон должен быть в формате +7" }, { status: 400 });
  try {
    if (getMode() !== "demo" && !getStore().products.some((p) => isPublished(p) && p.variants.some((v) => v.id === parsed.data.variantId))) return NextResponse.json({ error: "Товар недоступен" }, { status: 404 });
    const entry = getStore().addWaitlist(parsed.data.variantId, phone);
    return NextResponse.json({ ok: true, id: entry.id }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Товар не найден" }, { status: 404 });
  }
}
