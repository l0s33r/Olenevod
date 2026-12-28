import { NextResponse } from "next/server";
import { z } from "zod";
import { validateCartStock, stockIssueMessage } from "@venison/core";
import { getStore, publicProducts, ordersEnabled } from "@/lib/store";

const schema = z.object({
  lines: z.array(z.object({ variantId: z.string().min(1), qty: z.number().int().min(1).max(999) })).min(1).max(100)
});

/** Live stock re-validation before checkout (stock may have dropped while browsing). */
export async function POST(req: Request) {
  if (!ordersEnabled()) return NextResponse.json({ok:false,error:"Магазин закрыт"},{status:503});
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Некорректная корзина" }, { status: 400 });
  const store = getStore();
  const counts = new Map<string,number>();
  for(const entry of parsed.data.lines) counts.set(entry.variantId,(counts.get(entry.variantId)??0)+entry.qty);
  const products=publicProducts();
  const lines = [...counts].map(([variantId,qty])=>({variantId,qty})).map((l) => {
    const variant = store.findVariant(l.variantId);
    const product = variant ? products.find((p) => p.id === variant.productId) : undefined;
    return {
      variantId: l.variantId,
      qty: l.qty,
      name: product?.name ?? l.variantId,
      available: variant && product ? Math.max(0, (product.variants.find(v=>v.id===variant.id)?.onHand ?? 0) - variant.reserved) : 0
    };
  });
  const issues = validateCartStock(lines);
  return NextResponse.json({
    ok: issues.length === 0,
    issues,
    messages: issues.map(stockIssueMessage)
  });
}
