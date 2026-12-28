import { NextResponse } from "next/server";
import { z } from "zod";
import {
  calcColdChainShipping, deliveryPrice, normalizePhone, paymentProviderByName,
  sanitizeText, stockIssueMessage, validateCartStock, validatePromo, DELIVERY_ZONES, isPublished, saleableVariant
} from "@venison/core";
import { getMode, ordersEnabled, publicPickupPoints, getSettings, getState, getStore, PROMO_CODES, rateAllow } from "@/lib/store";
import { getClientIp } from "@/lib/client-ip";
import { notifyAdmin, orderAlertText } from "@/lib/notify";

const schema = z.object({
  lines: z.array(z.object({ variantId: z.string().min(1).max(100), qty: z.number().int().min(1).max(99) })).min(1).max(50),
  customerName: z.string().min(2).max(100),
  customerPhone: z.string().min(10).max(30),
  customerEmail: z.string().email().max(254).optional().or(z.literal("")),
  address: z.string().min(5).max(300),
  cityName: z.string().max(100).optional(),
  deliveryZoneId: z.string().min(1).max(100).optional(),
  deliveryProvider: z.enum(["zones", "pickup", "cdek"]).default("zones"),
  pickupPointId: z.string().max(100).optional(),
  paymentProvider: z.enum(["demo", "yookassa", "cod", "invoice"]).default("demo"),
  promoCode: z.string().max(40).optional(),
  comment: z.string().max(1000).optional(),
  marketingConsent: z.boolean().optional(),
  agreePd: z.boolean().optional(),
  agreeOffer: z.boolean().optional(),
  accountToken: z.string().max(150).optional(),
  idempotencyKey: z.string().uuid().optional()
});

export async function POST(req: Request) {
  if (!ordersEnabled()) return NextResponse.json({ error: "Витрина готовится к открытию. Заказы и оплата пока отключены." }, { status: 503 });
  if (!rateAllow(getState().checkoutAttempts, getClientIp(req), 10, 60000)) {
    return NextResponse.json({ error: "Слишком много попыток. Подождите минуту." }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Проверьте данные заказа: имя, телефон +7, адрес и товары." }, { status: 400 });
  const body = parsed.data;
  const demo = getMode() === "demo";
  if (!demo && (!body.agreePd || !body.agreeOffer || !body.idempotencyKey)) {
    return NextResponse.json({ error: "Требуется согласие с условиями заказа и обработкой данных." }, { status: 400 });
  }
  const phone = normalizePhone(body.customerPhone);
  const customerName = sanitizeText(body.customerName, 100);
  const address = sanitizeText(body.address, 300);
  const cityName = sanitizeText(body.cityName ?? "", 100);
  if (!phone || customerName.length < 2 || address.length < 5 || (!demo && cityName.length < 2)) {
    return NextResponse.json({ error: "Проверьте имя, российский телефон и адрес." }, { status: 400 });
  }
  const store = getStore();
  const settings = getSettings();

  // Coalesce duplicate SKU lines before all stock and price checks.
  const needed = new Map<string, number>();
  for (const line of body.lines) needed.set(line.variantId, (needed.get(line.variantId) ?? 0) + line.qty);
  const lines = [...needed.entries()].map(([variantId, qty]) => ({ variantId, qty }));
  if (lines.some((line) => line.qty > 99)) return NextResponse.json({ error: "Не более 99 единиц одной позиции." }, { status: 400 });

  let paymentName: "demo" | "yookassa" | "cod" | "invoice" = body.paymentProvider;
  let deliveryZoneId = body.deliveryZoneId ?? "manual";
  let finalAddress = address;
  const quotePending = !demo && body.deliveryProvider !== "pickup";
  if (!demo && body.paymentProvider === "demo") return NextResponse.json({ error: "Демо-оплата выключена." }, { status: 400 });
  if (settings.localPilot && cityName.toLowerCase() !== "воркута") {
    return NextResponse.json({ error: "На пилотном этапе доступны заявки только в Воркуте." }, { status: 400 });
  }

  const point = body.deliveryProvider === "pickup"
    ? publicPickupPoints().find((p) => p.id === body.pickupPointId && (!cityName || p.city.toLowerCase() === cityName.toLowerCase()))
    : undefined;
  if (body.deliveryProvider === "pickup") {
    if (!point) return NextResponse.json({ error: "Выберите подтверждённый пункт выдачи в вашем городе." }, { status: 400 });
    finalAddress = `${address} · Самовывоз: ${point.address}`;
    deliveryZoneId = "pickup";
  }
  if (quotePending) {
    // A parcel's cold-chain capability, cost and route must be confirmed by
    // a manager. A request is not a transport promise and initiates no charge.
    paymentName = "cod";
    deliveryZoneId = "manual";
  } else if (!demo && paymentName === "yookassa" && settings.paymentMode !== "yookassa") {
    return NextResponse.json({ error: "Онлайн-оплата ещё не подключена." }, { status: 400 });
  }
  if (demo && !["demo", "cod", "invoice"].includes(paymentName)) {
    return NextResponse.json({ error: "Демо-витрина не проводит реальные платежи." }, { status: 400 });
  }

  try {
    const order = store.transaction(() => {
      const account = !demo && body.accountToken ? store.getLoginCode(body.accountToken) : undefined;
      const telegramId = account?.confirmed ? account.telegramId : undefined;
      const previous = body.idempotencyKey && store.orders.find((o) => o.idempotencyKey === body.idempotencyKey);
      if (previous) {
        const expected = JSON.stringify(lines.map((line) => [line.variantId, line.qty]).sort());
        const actual = JSON.stringify(previous.lines.map((line) => [line.variantId, line.qty]).sort());
        if (previous.customerPhone !== phone || previous.address !== finalAddress || expected !== actual || previous.paymentProvider !== paymentName) throw new Error("Повторный запрос не совпадает с исходным заказом");
        if (previous.reservationReleased || previous.status === "CANCELLED" || previous.status === "REFUNDED") throw new Error("Исходный заказ завершён. Создайте новую заявку.");
        return previous;
      }
      let subtotalRub = 0;
      let totalWeightGrams = 0;
      const stockLines = lines.map((line) => {
        const variant = store.findVariant(line.variantId);
        const product = variant ? store.products.find((p) => p.id === variant.productId) : undefined;
        const published = product && (demo || (isPublished(product) && variant && saleableVariant(variant)));
        if (variant && published) {
          subtotalRub += variant.priceRub * line.qty;
          totalWeightGrams += variant.weightGrams * line.qty;
        }
        return {
          variantId: line.variantId, qty: line.qty, name: product?.name ?? line.variantId,
          available: published && variant ? Math.max(0, variant.onHand - variant.reserved) : 0
        };
      });
      const issues = validateCartStock(stockLines);
      if (issues.length) throw new Error(issues.map(stockIssueMessage).join("; "));
      // Only owner-created promos are valid outside the sample catalog.
      let discountRub = 0;
      let promoFreeShipping = false;
      if (body.promoCode) {
        const promo = validatePromo(body.promoCode, PROMO_CODES, subtotalRub);
        if (!promo.ok) throw new Error(promo.reason ?? "Промокод не подошёл");
        discountRub = promo.discountRub;
        promoFreeShipping = promo.freeShipping;
      }
      let deliveryRub = 0;
      if (demo && body.deliveryProvider !== "pickup") {
        if (cityName) {
          const quote = calcColdChainShipping({ cityName, weightGrams: totalWeightGrams, subtotalRub: subtotalRub - discountRub,
            freeFromRub: settings.freeShippingFromRub, boxRub: settings.shippingBoxRub, perKgRub: settings.shippingPerKgRub });
          deliveryRub = promoFreeShipping ? 0 : quote.priceRub;
          deliveryZoneId = quote.city?.name ?? "manual";
        } else {
          deliveryRub = deliveryPrice(DELIVERY_ZONES.find((z) => z.id === body.deliveryZoneId), subtotalRub - discountRub,
            settings.freeShippingFromRub, promoFreeShipping);
        }
      }
      // Synchronous core transaction: quote, payment choice and stock are
      // resolved within the same SQLite write lock.
      return store.createOrderAtomic({
        lines, subtotalRub, discountRub, deliveryRub, customerName, customerPhone: phone,
        customerEmail: body.customerEmail || undefined, address: finalAddress, deliveryZoneId,
        deliveryProvider: quotePending ? "request" : body.deliveryProvider,
        paymentProvider: paymentName, promoCode: body.promoCode?.toUpperCase(),
        comment: body.comment ? sanitizeText(body.comment, 1000) : undefined,
        marketingConsent: body.marketingConsent ?? false, telegramId,
        ttlMinutes: quotePending ? Math.max(settings.reservationTtlMinutes, 1440) : settings.reservationTtlMinutes,
        initialStatus: paymentName === "demo" || paymentName === "yookassa" ? "AWAITING_PAYMENT" : "NEW",
        quotePending, idempotencyKey: body.idempotencyKey, enforceCurrentPrice: true
      });
    });

    let paymentUrl: string | undefined;
    if (paymentName === "yookassa" && order.status === "AWAITING_PAYMENT") {
      if (order.totalRub <= 0 || order.reservationReleased || Date.parse(order.reservationExpiresAt ?? "") <= Date.now()) throw new Error("Заказ нельзя оплатить: сумма или резерв требуют уточнения.");
      const payment = await paymentProviderByName(paymentName, { ...process.env, APP_MODE: "live" }).createPayment({
        orderId: order.id, amountRub: order.totalRub, description: `Заказ ${order.number} — ${settings.brand}`,
        returnUrl: `${(process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL)?.replace(/\/$/, "")}/track/${order.token}`, idempotenceKey: order.id
      });
      store.setPaymentId(order.id, payment.paymentId);
      paymentUrl = payment.confirmationUrl;
    }
    void notifyAdmin(orderAlertText("created", order));
    return NextResponse.json({
      ok: true, orderId: order.id, number: order.number, token: order.token,
      totalRub: order.totalRub, paymentProvider: paymentName, paymentUrl,
      quotePending: order.quotePending === true
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Не удалось оформить заказ" }, { status: 409 });
  }
}
