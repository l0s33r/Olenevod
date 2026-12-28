import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Snowflake, Truck } from "lucide-react";
import { getSettings, publicPickupPoints, commerceEnabled } from "@/lib/store";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
export function generateMetadata(): Metadata { return pageMetadata({title:"Запрос доставки оленины из Воркуты",description:"Условия согласования маршрута, срока и стоимости доставки охлаждённой или замороженной продукции.",path:"/delivery"}); }
export default function DeliveryPage() {
  const settings = getSettings();
  const live = commerceEnabled();
  const points = live ? publicPickupPoints() : [];
  return <div className="mx-auto max-w-container px-4 py-14 md:py-20">
    <p className="eyebrow">Воркута / Россия</p>
    <h1 className="display mt-3 text-4xl md:text-6xl">Доставка — по согласованному маршруту</h1>
    <p className="prose-measure mt-5 text-lg text-ink2">Можно запросить доставку из Воркуты в любой населённый пункт России. Это не гарантия наличия маршрута: возможность, срок, упаковку и стоимость подтверждает менеджер до оплаты.</p>
    <div className="mt-10 grid gap-5 md:grid-cols-3">
      <section className="card p-6"><Truck className="text-accent" aria-hidden/><h2 className="mt-4 font-bold text-xl">01. Запрос</h2><p className="mt-2 text-ink2">Выберите товары и укажите населённый пункт. Для согласования отправки не нужны банковские данные.</p></section>
      <section className="card p-6"><Snowflake className="text-accent" aria-hidden/><h2 className="mt-4 font-bold text-xl">02. Холодовая цепь</h2><p className="mt-2 text-ink2">Перед подтверждением заказа продавец проверяет требования каждой позиции к температуре, упаковке и времени в пути.</p></section>
      <section className="card p-6"><MapPin className="text-accent" aria-hidden/><h2 className="mt-4 font-bold text-xl">03. Согласование</h2><p className="mt-2 text-ink2">Менеджер согласует полную стоимость и вариант оплаты. Если безопасная транспортировка невозможна, заказ не подтверждается.</p></section>
    </div>
    {points.length > 0 && <section className="mt-12"><h2 className="text-xl font-bold">Подтверждённые пункты самовывоза</h2><ul className="mt-4 space-y-3">{points.map((point)=><li key={point.id} className="card p-4">{point.name} — {point.address}</li>)}</ul></section>}
    <section className="mt-12"><h2 className="text-xl font-bold">Условия доставки и возврата</h2>{live && settings.legalDelivery ? <div className="mt-4 prose-measure whitespace-pre-wrap text-ink2">{settings.legalDelivery}</div> : <p className="mt-4 text-ink2">Условия подготавливаются владельцем. Рабочие правила будут доступны перед открытием магазина.</p>}</section>
    <Link href="/catalog" className="btn btn-dark mt-8">К каталогу</Link>
  </div>;
}
