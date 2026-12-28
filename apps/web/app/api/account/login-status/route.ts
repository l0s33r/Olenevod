import { NextResponse } from "next/server";
import { getMode, ordersEnabled, getState, getStore } from "@/lib/store";

export async function GET(req: Request) {
  if (!ordersEnabled()) return NextResponse.json({ error: "Личный кабинет закрыт." }, { status: 503 });
  const token = new URL(req.url).searchParams.get("token") ?? "";
  const store = getStore();
  const entry = store.getLoginCode(token);
  if (!entry) return NextResponse.json({ error: "Код не найден" }, { status: 404 });
  const phone = getMode() === "demo" ? getState().loginCodesPhone.get(token) : undefined;
  const orders = entry.confirmed && getMode() === "demo" && phone
    ? store.orders.filter((o) => o.customerPhone === phone)
    : entry.confirmed && entry.telegramId
      ? store.orders.filter((o) => o.telegramId === entry.telegramId)
      : [];
  return NextResponse.json({ confirmed: entry.confirmed, phone: entry.confirmed ? phone : undefined, orders }, { headers: { "Cache-Control": "no-store" } });
}
