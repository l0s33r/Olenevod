import { describe, expect, it } from "vitest";
import { Store } from "@venison/core";
import { createWorkerJobs, expireReservationsJob } from "../src/jobs.js";

describe("worker jobs",()=>{
  it("expires unpaid reservations and frees stock",async()=>{
    const store=new Store();const v=store.products[0].variants[0];
    const order=await store.createOrder({lines:[{variantId:v.id,qty:2}],subtotalRub:200,discountRub:0,deliveryRub:0,customerName:"A",customerPhone:"+79000000000",address:"Москва",deliveryZoneId:"moscow",deliveryProvider:"zones",paymentProvider:"demo",ttlMinutes:-1});
    expect(expireReservationsJob(store)).toContain(order.id);expect(store.findVariant(v.id)!.reserved).toBe(0);
  });
  it("retries a failed staff alert, deduplicates successful alerts, resets on recovery",async()=>{
    const store=new Store();const v=store.products.flatMap(p=>p.variants).find(v=>v.onHand-v.reserved<=3)!;
    let succeed=false;const sent:string[]=[];
    const jobs=createWorkerJobs(store,async(_chat,text)=>{sent.push(text);return succeed;},"staff");
    await jobs.runNotifications(3);const first=sent.length;expect(first).toBeGreaterThan(0);
    succeed=true;await jobs.runNotifications(3);expect(sent.length).toBe(first*2);
    await jobs.runNotifications(3);expect(sent.length).toBe(first*2);
    store.receipt(v.id,50);await jobs.runNotifications(3);store.setCount(v.id,1);await jobs.runNotifications(3);expect(sent.length).toBe(first*2+1);
  });
  it("alerts staff without sending phone data; keeps waitlist pending until actual acknowledgment",async()=>{
    const store=new Store();const v=store.products.flatMap(p=>p.variants).find(v=>v.onHand===0)!;
    store.addWaitlist(v.id,"+79001112233");const sent:string[]=[];
    const jobs=createWorkerJobs(store,async(_chat,text)=>{sent.push(text);return true;},"staff");
    await jobs.runNotifications(0);
    expect(sent.some(text=>text.includes("снова в наличии"))).toBe(false);
    store.receipt(v.id,5);await jobs.runNotifications(0);
    expect(sent.some(text=>text.includes("снова в наличии"))).toBe(true);
    expect(sent.join(" ")).not.toContain("+79001112233");
    expect(store.waitlist[0].notified).toBe(false);
    const count=sent.length;await jobs.runNotifications(0);expect(sent.length).toBe(count);
  });
});
