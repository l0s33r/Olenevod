import { NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { getStore, addAudit } from "@/lib/store";
import { requireAdmin, unauthorized } from "../guard";

const schema=z.object({productId:z.string().min(1).max(100),label:z.string().min(1).max(100),sku:z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{1,39}$/),weightGrams:z.number().int().min(1).max(1000000),priceRub:z.number().int().min(1).max(10000000)});
export async function POST(req:Request){
  const admin=await requireAdmin(req);if(!admin)return unauthorized();
  const parsed=schema.safeParse(await req.json().catch(()=>null));
  if(!parsed.success)return NextResponse.json({error:"Проверьте фасовку и артикул"},{status:400});
  const store=getStore();
  try{
    const id=store.transaction(()=>{
      const p=store.products.find(entry=>entry.id===parsed.data.productId);
      if(!p||p.variants.length>=20)throw new Error("Товар не найден или достигнут лимит фасовок");
      if(store.products.some(item=>item.variants.some(v=>v.sku.toLowerCase()===parsed.data.sku.toLowerCase())))throw new Error("Артикул уже используется");
      const id=randomUUID();p.variants.push({...parsed.data,id,onHand:0,reserved:0});p.approvedAt=undefined;p.approvedBy=undefined;return id;
    });
    addAudit(admin.email,"Черновая фасовка добавлена",parsed.data.sku);
    return NextResponse.json({ok:true,id},{status:201});
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Ошибка"},{status:400});}
}
