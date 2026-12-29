import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { CartProvider } from "@/lib/cart";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CookieBanner } from "@/components/CookieBanner";
import { getSettings, getMode, commerceEnabled } from "@/lib/store";
import { safeJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";
export function generateMetadata(): Metadata {
  const s = getSettings();
  const live = commerceEnabled();
  return {
    title: `${s.brand} — оленина из Воркуты`,
    description: "Витрина продукции из оленины. Ассортимент, характеристики и запрос доставки из Воркуты.",
    metadataBase: new URL(process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    robots: { index: live, follow: live },
    openGraph: {
      title: `${s.brand} — оленина из Воркуты`,
      description: "Каталог оленины из Воркуты; доставка по согласованному маршруту.",
      locale: "ru_RU", type: "website",
      images: [{ url: "/concept/hero.webp", width: 1000, height: 563, alt: "Иллюстрация оленины" }]
    },
    icons: { icon: "/favicon.svg", apple: "/icon-192.png" }
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const s = getSettings();
  const mode = getMode();
  const live = commerceEnabled();
  const orgLd = {
    "@context": "https://schema.org", "@type": "Organization", name: s.legalName,
    brand: s.brand, taxID: s.inn, identifier: s.ogrn,
    address: { "@type": "PostalAddress", addressCountry: "RU", streetAddress: s.address },
    email: s.email, telephone: s.phone
  };
  return (
    <html lang="ru">
      <body>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-white focus:p-3">Перейти к содержанию</a>
        {live && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(orgLd) }} />}
        <CartProvider>
          <Header brand={s.brand} />
          {!live && <p className="border-b border-[#c8cfc3] bg-[#e7ecdf] px-4 py-2 text-center text-xs font-medium text-[#29452d]" role="status">
            {mode === "demo" ? "Демо-режим · тестовый каталог и заказы, без реальной оплаты. Не вводите реальные персональные данные." : "Магазин готовится к открытию. Приём заказов начнётся после подтверждения владельцем."}
          </p>}
          <main id="main-content">{children}</main>
          <Footer />
          <CookieBanner metrikaId={mode === "demo" && process.env.DEMO_ANALYTICS_ENABLED === "true" ? s.yandexMetrikaId : ""} googleId={mode === "demo" && process.env.DEMO_ANALYTICS_ENABLED === "true" ? s.googleAnalyticsId : ""} />
        </CartProvider>
      </body>
    </html>
  );
}
