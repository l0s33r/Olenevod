import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizePhone } from "@venison/core";
import { getMode, ordersEnabled, getState, getStore, saveServerState, rateAllow } from "@/lib/store";

import { getClientIp } from "@/lib/client-ip";

const schema = z.object({ phone: z.string().min(10).max(30).optional() });

export async function POST(req: Request) {
  if (!ordersEnabled()) return NextResponse.json({ error: "Личный кабинет пока закрыт." }, { status: 503 });
  if (!rateAllow(getState().accountAttempts, `login:${getClientIp(req)}`, 5, 60000)) return NextResponse.json({ error: "Повторите позднее." }, { status: 429 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  const demo = getMode() === "demo";
  if (!demo && !(process.env.TELEGRAM_BOT_TOKEN && (process.env.TELEGRAM_BOT_USERNAME || process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME))) return NextResponse.json({error:"Вход через Telegram ещё не подключён."},{status:503});
  const phone = demo ? normalizePhone(parsed.data.phone ?? "") : undefined;
  if (demo && !phone) return NextResponse.json({ error: "Телефон должен быть в формате +7" }, { status: 400 });
  const entry = getStore().createLoginCode();
  if (demo && phone) { getState().loginCodesPhone.set(entry.token, phone); saveServerState(); }
  // The one-time code is delivered only inside the Telegram bot via the
  // login_<token> deep link. It is echoed to the client ONLY for local
  // demo/testing (non-production NODE_ENV or explicit DEV_CONFIRM opt-in);
  // a production deployment must never leak it in the API response.
  const showCode = getMode() === "demo" && process.env.DEV_CONFIRM_ENABLED !== "false";
  return NextResponse.json({ token: entry.token, phone, ...(showCode ? { code: entry.code } : {}) });
}
