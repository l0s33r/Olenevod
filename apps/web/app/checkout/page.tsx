import { CheckoutForm } from "./CheckoutForm";
import { getSettings, publicPickupPoints, ordersEnabled, getMode } from "@/lib/store";

export default function CheckoutPage() {
  const settings = getSettings();
  return (
    <div className="mx-auto max-w-container px-4 py-14 md:py-20">
      <h1 className="mb-8 text-3xl font-bold md:text-4xl">Оформление заказа</h1>
      {ordersEnabled() ? <CheckoutForm
        freeShippingFromRub={settings.freeShippingFromRub}
        paymentMode={settings.paymentMode}
        shippingBoxRub={settings.shippingBoxRub}
        shippingPerKgRub={settings.shippingPerKgRub}
        pickupPoints={publicPickupPoints()}
        localPilot={settings.localPilot}
        demo={getMode() === "demo"}
      /> : <p className="card p-6 text-ink2">Продажи пока закрыты. Каталог доступен для ознакомления.</p>}
    </div>
  );
}
