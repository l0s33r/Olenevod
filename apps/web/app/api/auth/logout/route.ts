import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { checkCsrf, destroySession, CSRF_COOKIE, SESSION_COOKIE } from "@/lib/session";

export async function POST(req: Request) {
  if (!await checkCsrf(req)) return NextResponse.json({error:"CSRF"},{status:401});
  await destroySession();
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(CSRF_COOKIE);
  return NextResponse.json({ ok: true });
}
