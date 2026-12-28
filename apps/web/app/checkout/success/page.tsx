import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { getStore, getMode } from "@/lib/store";
import { DemoPayButton } from "./DemoPayButton";

export default async function CheckoutSuccessPage({
  searchParams
}: {
  searchParams: Promise<{ token?: string; demo?: string; order?: string }>;
}) {
  const sp = await searchParams;
  const order = sp.token ? getStore().getOrderByToken(sp.token) : undefined;
  const demo = getMode() === "demo";
  return (
    <div className="mx-auto max-w-container px-4 py-20 md:py-28">
      <div className="card mx-auto max-w-[640px] p-10 text-center">
        <CheckCircle2 size={52} strokeWidth={1.5} aria-hidden className="mx-auto text-success" />
        <h1 className="mt-5 text-3xl font-bold">{order?.quotePending ? "Запрос доставки получен" : order ? "Заказ принят" : "Заказ не найден"}</h1>
        <p className="prose-measure mx-auto mt-3 leading-relaxed text-ink2">
          {order?.quotePending ? "Менеджер уточнит маршрут, срок, режим хранения и стоимость. Оплата не проводилась." : order ? "Сохраните секретную ссылку на отслеживание статуса заказа." : "Вернитесь в каталог или откройте сохранённую ссылку заказа."}
        </p>
        {order && sp.token && (
          <div className="mt-6">
            {demo && order.paymentProvider === "demo" && <DemoPayButton token={sp.token} />}
            <p className="mt-5">
              <Link href={`/track/${sp.token}`} className="btn btn-accent">Отследить заказ</Link>
            </p>
          </div>
        )}
        <p className="mt-6 text-sm"><Link href="/catalog" className="inline-flex min-h-[44px] items-center font-semibold text-accent hover:underline">Вернуться в каталог</Link></p>
      </div>
    </div>
  );
}
