import type { MetadataRoute } from "next";
import { siteBase } from "@/lib/seo";
import { commerceEnabled } from "@/lib/store";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  if (!commerceEnabled()) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/cart", "/checkout", "/account", "/track"] }], sitemap: `${siteBase()}/sitemap.xml` };
}
