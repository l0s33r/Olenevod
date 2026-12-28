import type { Metadata } from "next";
import { commerceEnabled, getSettings } from "./store";

export function siteBase(): string {
  return (process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
export function citySlug(name: string): string { return name.trim().toLowerCase().replace(/\s+/g, "-"); }
export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
export function pageMetadata(input: { title: string; description: string; path: string; noindex?: boolean }): Metadata {
  const url = `${siteBase()}${input.path}`;
  return {
    title: input.title, description: input.description,
    robots: { index: commerceEnabled() && !input.noindex, follow: commerceEnabled() && !input.noindex },
    alternates: { canonical: url },
    openGraph: { title: input.title, description: input.description, url, siteName: getSettings().brand, locale: "ru_RU", type: "website" },
    twitter: { card: "summary_large_image", title: input.title, description: input.description }
  };
}
