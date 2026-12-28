import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore, publicProducts, ordersEnabled } from "@/lib/store";

const schema = z.object({ variantId: z.string().min(1) });

export async function POST(req: Request) {
  if (!ordersEnabled()) return NextResponse.json({error:"Каталог закрыт."},{status:503});
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  const variant = getStore().findVariant(parsed.data.variantId);
  if (!variant || variant.onHand - variant.reserved <= 0) {
    return NextResponse.json({ error: "Товар недоступен" }, { status: 404 });
  }
  const product = publicProducts().find((p) => p.id === variant.productId);
  if (!product || (product.variants.find(v=>v.id===variant.id)?.onHand ?? 0) <= variant.reserved) return NextResponse.json({error:"Товар недоступен"},{status:404});
  return NextResponse.json({ variantId: variant.id, priceRub: variant.priceRub, sku: variant.sku, label: variant.label, weightGrams: variant.weightGrams, available: variant.onHand - variant.reserved, productSlug: product?.slug ?? "", productName: product?.name ?? "" });
}
