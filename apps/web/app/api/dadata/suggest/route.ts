import { NextResponse } from "next/server";
import { z } from "zod";
import { suggestAddress } from "@venison/core";

import { commerceEnabled } from "@/lib/store";

const schema = z.object({ query: z.string().min(3).max(200) });

export async function POST(req: Request) {
  if (process.env.DADATA_APPROVED !== "true" || !commerceEnabled()) return NextResponse.json({ suggestions: [] });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ suggestions: [] });
  const suggestions = await suggestAddress(parsed.data.query, process.env as Record<string, string | undefined>);
  return NextResponse.json({ suggestions });
}
