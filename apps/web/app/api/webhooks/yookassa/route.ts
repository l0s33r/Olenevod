import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchYooKassaPayment, saleableVariant } from "@venison/core";
import { addAudit, commerceEnabled, getState, getStore, rateAllow } from "@/lib/store";
import { getClientIp } from "@/lib/client-ip";
import { notifyAdmin, orderAlertText } from "@/lib/notify";

const schema = z.object({
  event: z.string().optional(),
  object: z.object({
    id: z.string().min(1).max(100),
    status: z.string().optional(),
    paid: z.boolean().optional(),
    amount: z.object({ value: z.string(), currency: z.string() }).optional(),
    metadata: z.object({ orderId: z.string().optional() }).optional()
  }).optional()
});

/**
 * YooKassa webhook — the POST body is NEVER trusted on its own.
 * A payment is only honored after re-fetching it from the YooKassa API
 * and matching status/amount/currency/metadata against the order.
 * Without configured keys (demo) webhooks change nothing.
 * Always answers 200 quickly (except rate limiting) so YooKassa retries
 * behave, but unverified notifications are ignored + audited.
 */
export async function POST(req: Request) {
  if (!commerceEnabled()) return NextResponse.json({ ok: true });
  if (!rateAllow(getState().webhookAttempts, getClientIp(req), 60, 60000)) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !parsed.data.object) return NextResponse.json({ ok: true });

  const paymentId = parsed.data.object.id;
  const env = process.env as Record<string, string | undefined>;
  const payment = await fetchYooKassaPayment(env, paymentId);
  if (!payment) {
    addAudit("webhook:yookassa", "Вебхук проигнорирован: платёж не верифицирован", paymentId);
    return NextResponse.json({ ok: false }, {status:503});
  }
  if (payment.status !== "succeeded" || payment.currency !== "RUB") {
    addAudit("webhook:yookassa", `Вебхук: платёж не succeeded (${payment.status}/${payment.currency})`, payment.id);
    return NextResponse.json({ ok: true });
  }
  const orderId = payment.orderId;
  if (!orderId) return NextResponse.json({ ok: true });

  const store = getStore();
  const order = store.getOrderById(orderId);
  if (!order || order.paymentProvider !== "yookassa" || payment.id !== paymentId) return NextResponse.json({ ok: true });
  if (!order.paymentId) return NextResponse.json({ok:false},{status:503}); // initiation is not committed yet
  if (order.paymentId !== payment.id) return NextResponse.json({ok:true});
  if (Math.abs(payment.amountRub - order.totalRub) > 0.005) {
    addAudit("webhook:yookassa", "Вебхук: сумма платежа не совпадает с заказом", `${order.number}: ${payment.amountRub} vs ${order.totalRub}`);
    return NextResponse.json({ ok: true });
  }
  try {
    if(order.lines.some(line=>!saleableVariant(line))) throw new Error("Batch expired");
    store.confirmPayment(order.id, "webhook:yookassa");
    addAudit("webhook:yookassa", "Оплата подтверждена (верифицировано)", order.number);
    void notifyAdmin(orderAlertText("paid", order));
  } catch {
    addAudit("webhook:yookassa", "Платёж подтверждён шлюзом, но резерв не может быть списан. Нужна сверка владельцем.", order.number);
  }
  return NextResponse.json({ ok: true });
}
