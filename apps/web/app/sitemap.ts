import type { MetadataRoute } from "next";
import { commerceEnabled, publicProducts } from "@/lib/store";
import { siteBase } from "@/lib/seo";
export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  if (!commerceEnabled()) return [];
  const base = siteBase();
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/catalog`, changeFrequency: "daily", priority: 0.9 },
    ...publicProducts().map((p) => ({ url: `${base}/product/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...["horeca", "contacts", "delivery", "offer", "privacy", "consent"].map((path) => ({ url: `${base}/${path}`, changeFrequency: "monthly" as const, priority: 0.6 }))
  ];
}
