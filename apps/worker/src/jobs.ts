import type { Store, Product } from "@venison/core";
export type NotifyFn = (chatId: string, text: string) => Promise<boolean>;
export function expireReservationsJob(store: Store, now = new Date()): string[] {return store.expireReservations(now);}

/** Staff notifications are best-effort, non-PII, and retry on transport failure.
 * A waitlist entry remains pending until a staff member confirms contact. */
export function createWorkerJobs(store: Store, notify: NotifyFn, adminChatId: string, productFilter:(p:Product)=>boolean=()=>true, stockAvailable:(v:Product["variants"][number])=>number=v=>v.onHand-v.reserved) {
  const low = new Set<string>();
  const restocked = new Set<string>();
  let busy=false;
  return {
    runExpire: () => expireReservationsJob(store),
    async runNotifications(threshold:number): Promise<number> {
      if(busy)return 0;
      busy=true;
      let sent=0;
      try {
        store.refreshIfNewer();
        for(const product of store.products.filter(productFilter)) for(const variant of product.variants){
          const available=stockAvailable(variant);
          if(available > threshold)low.delete(variant.id);
          else if(!low.has(variant.id) && await notify(adminChatId,"Низкий остаток: "+variant.sku+". Проверьте склад в панели управления.")){low.add(variant.id);sent++;}
          const pending=store.waitlist.some((entry)=>entry.variantId===variant.id&&!entry.notified);
          if(!pending||available<=0)restocked.delete(variant.id);
          else if(!restocked.has(variant.id)&&await notify(adminChatId,"Товар "+variant.sku+" снова в наличии. Проверьте список ожидания в панели управления.")){restocked.add(variant.id);sent++;}
        }
      } finally {busy=false;}
      return sent;
    }
  };
}
