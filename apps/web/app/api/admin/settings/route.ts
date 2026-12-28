import { NextResponse } from "next/server";
import { z } from "zod";
import { getSettings, publicSettings, getMode, addAudit, saveServerState } from "@/lib/store";
import { requireAdmin, unauthorized } from "../guard";

import { launchChecklist } from "@venison/core";

const social = z.string().max(200).refine((url) => {
  if (!url) return true;
  try { return new URL(url).protocol === "https:"; } catch { return false; }
});
const schema = z.object({
  brand: z.string().min(1).max(60).optional(),
  legalName: z.string().max(200).optional(),
  inn: z.string().max(20).optional(),
  ogrn: z.string().max(20).optional(),
  kpp: z.string().max(20).optional(),
  okpo: z.string().max(20).optional(),
  chairman: z.string().max(160).optional(),
  sellerMode: z.enum(["psk", "self-employed"]).optional(),
  address: z.string().max(300).optional(),
  phone: z.string().max(40).optional(),
  email: z.string().max(120).optional(),
  freeShippingFromRub: z.number().int().min(0).optional(),
  reservationTtlMinutes: z.number().int().min(1).max(1440).optional(),
  lowStockThreshold: z.number().int().min(0).max(999).optional(),
  yandexMetrikaId: z.string().max(30).optional(),
  googleAnalyticsId: z.string().regex(/^(G-[A-Z0-9]+)?$/).max(30).optional(),
  socialVk: social.optional(),
  socialTelegramChannel: social.optional(),
  socialTelegramBot: social.optional(),
  socialMax: social.optional(),
  socialDzen: social.optional(),
  socialRutube: social.optional(),

  shippingBoxRub: z.number().int().min(0).max(100000).optional(),
  shippingPerKgRub: z.number().int().min(0).max(100000).optional(),
  wholesaleMinKg: z.number().int().min(1).max(100000).optional(),
  wholesaleTier1Percent: z.number().int().min(0).max(90).optional(),
  wholesaleTier2Percent: z.number().int().min(0).max(90).optional(),
  wholesaleTier3Percent: z.number().int().min(0).max(90).optional(),
  localPilot: z.boolean().optional(),
  launchApproved: z.boolean().optional(),
  legalOffer: z.string().max(30000).optional(),
  legalPrivacy: z.string().max(30000).optional(),
  legalConsent: z.string().max(30000).optional(),
  legalDelivery: z.string().max(30000).optional(),
  deliveryPolicy: z.string().max(2000).optional()
});

export async function PATCH(req: Request) {
  const session = await requireAdmin(req, ["OWNER"]);
  if (!session) return unauthorized();
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Некорректные настройки" }, { status: 400 });
  const next = { ...getSettings(), ...parsed.data };
  if (next.launchApproved && getMode() !== "demo" && Object.keys(parsed.data).some((key) => key !== "launchApproved") && parsed.data.launchApproved !== true) next.launchApproved = false;
  if (next.launchApproved && getMode() !== "demo") {
    const missing = launchChecklist(next);
    if (next.sellerMode !== "psk") missing.push("Для продукции ПСК требуется корректный продавец.");
    if (missing.length) return NextResponse.json({ error: missing.join("; ") }, { status: 400 });
  }
  Object.assign(getSettings(), next);
  saveServerState();
  addAudit(session.email, "Настройки магазина обновлены");
  return NextResponse.json({ ok: true, settings: publicSettings() });
}
