import { describe, expect, it } from "vitest";
import { validateRuntimeEnvironment, appMode, isCommercialLive, publicationChecklist, isPublished, saleableVariant } from "../src/runtime.js";
import { DEFAULT_SETTINGS, PRODUCTS } from "../src/seed-data.js";
describe("fail-closed runtime and publication",()=>{
  const env={APP_MODE:"preview",STORE_DATABASE:"./private.sqlite",ADMIN_EMAIL:"owner@example.ru",ADMIN_PASSWORD:"random-secure-password-example",SESSION_SECRET:"a".repeat(64),NEXT_PUBLIC_SITE_URL:"https://store.example.ru"};
  it("defaults to live in production",()=>{expect(appMode({NODE_ENV:"production"})).toBe("live");expect(()=>validateRuntimeEnvironment({NODE_ENV:"production"})).toThrow("Unsafe runtime configuration");});
  it("rejects demo defaults and partial payment credentials in commercial mode",()=>{
    expect(()=>validateRuntimeEnvironment({APP_MODE:"live"})).toThrow("Unsafe runtime configuration");
    expect(()=>validateRuntimeEnvironment({...env,YOOKASSA_SHOP_ID:"test"})).toThrow("configured together");
    expect(()=>validateRuntimeEnvironment({...env,DEV_CONFIRM_ENABLED:"true"})).toThrow("forbidden");
    expect(()=>validateRuntimeEnvironment(env)).not.toThrow();
  });
  it("rejects missing, impossible and expired batch dates",()=>{
    const now=new Date("2026-12-28T22:00:00Z");
    expect(saleableVariant({batch:"LOT",expiresAt:"2026-12-29"},now)).toBe(false);
    expect(saleableVariant({batch:"LOT",expiresAt:"2026-12-30"},now)).toBe(true);
    expect(saleableVariant({batch:"LOT",expiresAt:"2027-02-30"},now)).toBe(false);
    expect(saleableVariant({expiresAt:"2027-01-01"},now)).toBe(false);
  });
  it("does not enable commerce with unconfirmed default settings or in preview",()=>{
    expect(isCommercialLive(DEFAULT_SETTINGS,{APP_MODE:"live"})).toBe(false);
    expect(isCommercialLive({...DEFAULT_SETTINGS,launchApproved:true},{APP_MODE:"preview"})).toBe(false);
    expect(PRODUCTS.every(p=>!isPublished(p))).toBe(true);
    expect(publicationChecklist(PRODUCTS[0])).toContain("Загруженная фотография реального товара");
  });
});
