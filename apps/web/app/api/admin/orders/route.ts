import { NextResponse } from "next/server";
import { z } from "zod";
import { saleableVariant, type OrderStatus } from "@venison/core";
import { getStore, addAudit, getMode } from "@/lib/store";
import { notifyAdmin, orderAlertText } from "@/lib/notify";
import { requireAdmin, unauthorized } from "../guard";

const schema = z.object({
  orderId: z.string().min(1),
  toStatus: z.enum(["NEW", "AWAITING_PAYMENT", "PAID", "PACKING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"]).optional(),
  trackingNumber: z.string().max(80).optional(),
  commit: z.boolean().optional(),
  release: z.boolean().optional(),
  quoteDeliveryRub: z.number().int().min(0).max(1000000).optional()
});

export async function POST(req: Request) {
  const session = await requireAdmin(req);
  if (!session) return unauthorized();
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  const store = getStore();
  const { orderId, toStatus, trackingNumber, commit, release } = parsed.data;
  try {
    const before=store.getOrderById(orderId);
    if (!before) return NextResponse.json({ error: "Заказ не найден" }, { status: 404 });
    if(getMode()!=="demo" && (commit || toStatus==="PAID" || toStatus==="PACKING" || toStatus==="SHIPPED") && before.lines.some(line=>!saleableVariant(line))) return NextResponse.json({error:"Проверьте срок годности зарезервированной партии; исполнение заблокировано."},{status:409});
    const order = store.updateOrder(orderId, { toStatus: toStatus as OrderStatus | undefined, trackingNumber, commit, release, quoteDeliveryRub: parsed.data.quoteDeliveryRub }, session.email);
    addAudit(session.email, "Заказ обновлён", `${order.number} -> ${order.status}`);
    if (commit || toStatus === "PAID") void notifyAdmin(orderAlertText("paid", order));
    return NextResponse.json({ ok: true, order: store.getOrderById(orderId) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Ошибка обновления заказа" }, { status: 400 });
  }
}
