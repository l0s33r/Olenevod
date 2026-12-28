import Link from "next/link";
import { notFound } from "next/navigation";
import { CITIES } from "@venison/core";
import { citySlug } from "@/lib/seo";
import { publicPickupPoints, commerceEnabled } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Запрос доставки", robots: { index: false, follow: true } };
export default async function CityDeliveryPage({params}: {params: Promise<{city:string}>}) {
  const {city: slug} = await params;
  let decoded=slug;
  try {decoded=decodeURIComponent(slug);} catch { /* invalid slug falls through */ }
  const city = CITIES.find((entry) => citySlug(entry.name) === citySlug(decoded));
  if (!city) notFound();
  const points = commerceEnabled() ? publicPickupPoints().filter((point) => point.city === city.name) : [];
  return <div className="mx-auto max-w-container px-4 py-14 md:py-20">
    <h1 className="display text-4xl">Доставка оленины: {city.name}</h1>
    <p className="mt-5 prose-measure text-ink2">Запросите доставку из Воркуты. Возможность маршрута, условия хранения в пути и стоимость подтверждаются индивидуально до оплаты.</p>
    {points.length > 0 && <ul className="mt-6">{points.map((point) => <li key={point.id}>{point.name} — {point.address}</li>)}</ul>}
    <div className="mt-6 flex gap-3"><Link href="/catalog" className="btn btn-dark">Каталог</Link><Link href="/delivery" className="btn btn-ghost">Об условиях доставки</Link></div>
  </div>;
}
