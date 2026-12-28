import { NextResponse } from "next/server";
import { getStore, getSettings } from "@/lib/store";
export const dynamic="force-dynamic";
export async function GET(){
  try {getStore().refreshIfNewer();getSettings();return NextResponse.json({ok:true,service:"web"},{headers:{"Cache-Control":"no-store"}});}
  catch {return NextResponse.json({ok:false},{status:503,headers:{"Cache-Control":"no-store"}});}
}
