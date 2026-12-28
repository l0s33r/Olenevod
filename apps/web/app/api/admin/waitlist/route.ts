import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore, addAudit } from "@/lib/store";
import { requireAdmin, unauthorized } from "../guard";
export async function PATCH(req: Request){
  const admin=await requireAdmin(req);if(!admin)return unauthorized();
  const parsed=z.object({id:z.string().uuid()}).safeParse(await req.json().catch(()=>null));
  if(!parsed.success)return NextResponse.json({error:"Некорректная запись"},{status:400});
  const store=getStore();
  const found=store.transaction(()=>{const entry=store.waitlist.find((item)=>item.id===parsed.data.id);if(!entry)return false;entry.notified=true;return true;});
  if(!found)return NextResponse.json({error:"Запись не найдена"},{status:404});
  addAudit(admin.email,"Подтверждён контакт по списку ожидания",parsed.data.id);
  return NextResponse.json({ok:true});
}
