import type { Metadata } from "next";
import { FileCheck2, Truck, ShieldCheck } from "lucide-react";
import { ordersEnabled, getMode } from "@/lib/store";
import { pageMetadata } from "@/lib/seo";
import { HorecaForm } from "./HorecaForm";
export const dynamic = "force-dynamic";
export function generateMetadata(): Metadata { return pageMetadata({title:"Оленина для ресторанов и опта",description:"Запрос условий оптовой поставки, документов и маршрута.",path:"/horeca"}); }
export default function HorecaPage() {
  return <div className="mx-auto max-w-container px-4 py-14 md:py-20">
    <p className="eyebrow">Для профессиональной кухни / B2B</p>
    <h1 className="display mt-3 max-w-[25ch] text-4xl md:text-6xl">Оленина для ресторанов и закупщиков</h1>
    <p className="prose-measure mt-5 text-lg text-ink2">Запросите нужный объём, отруб и требования к поставке. Ассортимент, цена, документы и безопасный маршрут согласовываются с продавцом индивидуально.</p>
    <div className="mt-10 grid gap-5 md:grid-cols-3">
      <section className="card p-6"><ShieldCheck className="text-accent" aria-hidden/><h2 className="mt-4 text-xl font-bold">Маркировка и документы</h2><p className="mt-2 text-ink2">Укажите документы и параметры партии, необходимые вашему предприятию. Наличие подтверждается до отгрузки.</p></section>
      <section className="card p-6"><FileCheck2 className="text-accent" aria-hidden/><h2 className="mt-4 text-xl font-bold">Условия поставки</h2><p className="mt-2 text-ink2">Согласуйте спецификацию и стоимость. Предварительная заявка — не счёт к оплате.</p></section>
      <section className="card p-6"><Truck className="text-accent" aria-hidden/><h2 className="mt-4 text-xl font-bold">Холодовая цепь</h2><p className="mt-2 text-ink2">Маршрут и температурный режим проверяются для каждого заказа.</p></section>
    </div>
    <section className="mt-12"><h2 className="text-2xl font-bold">Запрос коммерческого предложения</h2>{ordersEnabled() ? <div className="mt-5"><HorecaForm demo={getMode()==="demo"}/></div> : <p className="mt-4 text-ink2">Приём заявок пока закрыт.</p>}</section>
  </div>;
}
