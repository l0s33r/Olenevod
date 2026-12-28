import { AccountClient } from "./AccountClient";
import { getMode, ordersEnabled } from "@/lib/store";
export const dynamic = "force-dynamic";
export const metadata = {robots:{index:false,follow:false}};
export default function AccountPage(){
  const demo = getMode()==="demo";
  const username = process.env.TELEGRAM_BOT_USERNAME || process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || (demo ? "olenevod_shop_bot" : "");
  const enabled = ordersEnabled() && (demo || Boolean(username && process.env.TELEGRAM_BOT_TOKEN));
  return <div className="mx-auto max-w-container px-4 py-14 md:py-20">
    <h1 className="mb-3 text-3xl font-bold md:text-4xl">Личный кабинет</h1>
    <p className="prose-measure mb-8 text-ink2">{demo ? "Учебный вход по номеру телефона." : "Вход через Telegram подтверждает ваш аккаунт, не номер телефона. После входа новые заказы связываются с этим аккаунтом; гостевые заказы доступны по секретной ссылке."}</p>
    {enabled ? <AccountClient botUsername={username} demo={demo}/> : <p className="card p-5 text-ink2">Вход пока не подключён. Гостевые заказы можно отслеживать по ссылке из подтверждения.</p>}
  </div>;
}
