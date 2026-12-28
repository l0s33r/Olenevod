import Link from "next/link";
import { notFound } from "next/navigation";
import { publicProducts, getMode, ordersEnabled, commerceEnabled } from "@/lib/store";
import { ProductCard } from "@/components/ProductCard";
import { ProductArt } from "@/components/Brandmark";
import { getProductPhoto } from "@/lib/productImages";
import { ProductInteractive } from "./ProductInteractive";
import type { Product } from "@venison/core/types";
import type { Metadata } from "next";
import { pageMetadata, safeJsonLd, siteBase } from "@/lib/seo";

export const dynamic = "force-dynamic";


export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = publicProducts().find((p) => p.slug === slug);
  if (!product) return { title: "Товар не найден" };
  return pageMetadata({
    title: `${product.name} | ПСК «Оленевод»`,
    description: `${product.shortDescription}. Характеристики и условия заказа указаны в карточке.`,
    path: `/product/${product.slug}`
  });
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const products = publicProducts();
  const product = products.find((p) => p.slug === slug);
  if (!product) notFound();

  const related = products.filter((p) => p.categorySlug === product.categorySlug && p.id !== product.id).slice(0, 4);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.shortDescription,
    brand: { "@type": "Brand", name: "ПСК «Оленевод»" },
    image: getProductPhoto(product)?.src ? `${siteBase()}${getProductPhoto(product)?.src}` : undefined,
    offers: {
      "@type": "Offer",
      priceCurrency: "RUB",
      price: Math.min(...product.variants.map((v) => v.priceRub)),
      availability: product.variants.some((v) => v.onHand - v.reserved > 0) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock"
    },
    nutrition: {
      "@type": "NutritionInformation",
      calories: `${product.kcalPer100g} kcal`,
      proteinContent: `${product.proteinPer100g} g`,
      fatContent: `${product.fatPer100g} g`,
      carbohydrateContent: `${product.carbsPer100g} g`
    }
  };

  const breadcrumbsLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Главная", item: siteBase() + "/" },
      { "@type": "ListItem", position: 2, name: "Каталог", item: siteBase() + "/catalog" },
      { "@type": "ListItem", position: 3, name: product.name }
    ]
  };
  const photo = getProductPhoto(product);
  const draft = getMode() !== "live" && !product.approvedAt;
  return (
    <div className="mx-auto max-w-container px-4 py-12 md:py-16">
      {commerceEnabled() && product.approvedAt && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />}
      {commerceEnabled() && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbsLd) }} />}
      <nav aria-label="Хлебные крошки" className="text-sm text-ink2">
        <Link href="/" className="inline-flex min-h-[44px] items-center hover:text-ink">Главная</Link>
        <span aria-hidden="true"> / </span>
        <Link href="/catalog" className="inline-flex min-h-[44px] items-center hover:text-ink">Каталог</Link>
        <span aria-hidden="true"> / </span>
        <span aria-current="page" className="font-medium text-ink">{product.name}</span>
      </nav>

      <div className="mt-8 grid gap-10 lg:grid-cols-2">
        <div className="card self-start overflow-hidden">
          <div className="aspect-[400/260]">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo.src} alt={photo.alt} className="h-full w-full object-cover" />
            ) : (
              <ProductArt slug={product.slug} name={product.name} />
            )}
          </div>
          <p className="border-t border-line px-5 py-3 text-sm text-ink2">
            {photo
              ? photo.illustrative ? "Иллюстративное изображение категории (может показывать другой вид мяса); не фотография товара ПСК." : `Фото товара. Внешний вид партии может отличаться.`
              : "Иллюстрация товара. Фотография рабочего товара ещё не предоставлена."}
          </p>
        </div>
        <div>
          {draft && <p className="mb-3 text-sm font-semibold text-accent">Демонстрационная карточка. Цены, наличие, состав и КБЖУ — учебные значения до проверки этикетки владельцем.</p>}
          <h1 className="text-3xl font-bold leading-tight md:text-4xl">{product.name}</h1>
          <p className="prose-measure mt-3 leading-relaxed text-ink2">{product.description}</p>
          <div className="mt-6">
            {ordersEnabled() ? <ProductInteractive product={product as Product} demo={getMode() === "demo"} /> : <p className="rounded border border-line bg-bgalt p-4 text-ink2">Заказы в этой версии отключены.</p>}
          </div>
          <p className="mt-4 rounded-xl bg-bgalt px-4 py-3 text-sm">Для ресторанов: <Link href="/horeca" className="font-semibold text-accent hover:underline">запросить оптовые условия</Link>.</p>

          <dl className="mt-8 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            {[
              ["Калории", `${product.kcalPer100g} ккал`],
              ["Белок", `${product.proteinPer100g} г`],
              ["Жир", `${product.fatPer100g} г`],
              ["Углеводы", `${product.carbsPer100g} г`]
            ].map(([k, v]) => (
              <div key={k} className="card bg-bgalt px-4 py-3 text-center">
                <dt className="text-ink2">{k}</dt>
                <dd className="tnum mt-1 text-base font-bold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-ink2">{draft ? "Примерные значения на 100 г, не данные производителя." : "Значения КБЖУ по подтверждённой этикетке — на 100 г."}</p>

          <dl className="mt-6 space-y-3 text-[15px]">
            <div className="flex gap-3"><dt className="w-36 shrink-0 font-semibold">Состав</dt><dd>{product.composition}</dd></div>
            <div className="flex gap-3"><dt className="w-36 shrink-0 font-semibold">Происхождение</dt><dd>{product.origin}</dd></div>
            <div className="flex gap-3"><dt className="w-36 shrink-0 font-semibold">Срок годности</dt><dd>{product.shelfLifeDays} дн.</dd></div>
            <div className="flex gap-3"><dt className="w-36 shrink-0 font-semibold">Хранение</dt><dd>{product.storageTemp}</dd></div>
          </dl>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-20">
          <h2 className="text-2xl font-bold md:text-3xl">Похожие товары</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
