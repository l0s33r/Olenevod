import { NextResponse } from "next/server";
import { z } from "zod";
import { saleableVariant } from "@venison/core";
import { getStore, addAudit, getMode } from "@/lib/store";
import { requireAdmin, unauthorized } from "../guard";

const schema = z.object({
  variantId: z.string().min(1),
  op: z.enum(["adjust", "receipt", "writeoff", "setCount", "return"]),
  qty: z.number().int().min(-1000000).max(1000000),
  batch: z.string().max(60).optional(),
  expiresAt:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  reason: z.string().max(200).optional()
});

export async function POST(req: Request) {
  const session = await requireAdmin(req);
  if (!session) return unauthorized();
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  const { variantId, op, qty, batch, expiresAt, reason } = parsed.data;
  const store = getStore();
  try {
    const variant=store.transaction(()=>{
    const previous=store.products.flatMap(p=>p.variants).find(v=>v.id===variantId);
    if(!previous)throw new Error("Фасовка не найдена");
    if(getMode()!=="demo"){
      if(op==="receipt"){
        const next={...previous,batch:batch||previous.batch,expiresAt:expiresAt||previous.expiresAt};
        if(!saleableVariant(next))throw new Error("Подтвердите действующую партию и срок годности.");
        if(previous.onHand>0 && (previous.batch!==next.batch || previous.expiresAt!==next.expiresAt))throw new Error("Не смешивайте партии. Сначала учтите остаток прежней партии.");
        previous.batch=next.batch;previous.expiresAt=next.expiresAt;
      }else if((op==="adjust"&&qty>0)||(op==="setCount"&&qty>previous.onHand)||op==="return"){
        if(!saleableVariant(previous))throw new Error("Не добавляйте товар с неизвестным или истекшим сроком.");
      }
    }
    switch (op) {
      case "adjust": return store.adjust(variantId, qty, reason ?? "Быстрая корректировка ±");
      case "receipt": return store.receipt(variantId, qty, batch);
      case "writeoff": return store.writeOff(variantId, qty, reason ?? "Списание");
      case "setCount": return store.setCount(variantId, qty);
      case "return": return store.returnStock(variantId, qty, reason ?? "Возврат");
    }
    });
    addAudit(session.email, `Склад: ${op}`, `${variant.sku} qty=${qty}`);
    return NextResponse.json({ ok: true, variant });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Ошибка склада" }, { status: 400 });
  }
}
