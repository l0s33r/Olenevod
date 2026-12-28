import type { Product, Settings, Variant } from "./types.js";

export type AppMode = "demo" | "preview" | "live";
export type RuntimeEnvironment = Record<string, string | undefined>;

export function appMode(env: RuntimeEnvironment = process.env): AppMode {
  const raw = env.APP_MODE ?? (env.NODE_ENV === "production" ? "preview" : "demo");
  if (raw !== "demo" && raw !== "preview" && raw !== "live") throw new Error("APP_MODE must be demo, preview or live");
  return raw;
}

export function persistentStorePath(env: RuntimeEnvironment = process.env): string | undefined {
  return env.STORE_DATABASE || env.DATA_FILE || undefined;
}

export function validateRuntimeEnvironment(env: RuntimeEnvironment = process.env): void {
  const mode = appMode(env);
  if (mode === "demo") return;
  const errors: string[] = [];
  if (!persistentStorePath(env)) errors.push("STORE_DATABASE is required");
  if (!env.ADMIN_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.ADMIN_EMAIL) || env.ADMIN_EMAIL.endsWith("@olenevod.local")) errors.push("ADMIN_EMAIL must be the owner's real email");
  if (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 16 || /change-me|password123/i.test(env.ADMIN_PASSWORD)) errors.push("ADMIN_PASSWORD must contain at least 16 characters and not be a demo value");
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32 || /change-me/i.test(env.SESSION_SECRET)) errors.push("SESSION_SECRET must be at least 32 characters and not be a demo value");
  if (env.DEV_CONFIRM_ENABLED === "true") errors.push("DEV_CONFIRM_ENABLED is forbidden outside demo");
  const url = env.SITE_URL || env.NEXT_PUBLIC_SITE_URL;
  try {
    const site = new URL(url || "");
    const loopback = site.hostname === "localhost" || site.hostname === "127.0.0.1";
    if (site.protocol !== "https:" && !(mode === "preview" && loopback)) errors.push("SITE_URL must be HTTPS");
    if (site.username || site.password || site.search || site.hash || site.pathname !== "/") errors.push("SITE_URL must be the site's origin");
  } catch { errors.push("SITE_URL must be a valid origin"); }
  if (Boolean(env.YOOKASSA_SHOP_ID) !== Boolean(env.YOOKASSA_SECRET_KEY)) errors.push("YooKassa credentials must be configured together");
  if (env.PAYMENT_MODE === "yookassa" && env.YOOKASSA_APPROVED !== "true") errors.push("Online payment requires seller approval, fiscal setup and sandbox verification");
  if (env.PAYMENT_MODE === "yookassa" && !(env.YOOKASSA_SHOP_ID && env.YOOKASSA_SECRET_KEY)) errors.push("PAYMENT_MODE=yookassa needs both credentials");
  if (env.BOT_MODE === "webhook" && (!env.BOT_WEBHOOK_SECRET || env.BOT_WEBHOOK_SECRET.length < 32)) errors.push("BOT_WEBHOOK_SECRET must be at least 32 characters in webhook mode");
  if (errors.length) throw new Error(`Unsafe runtime configuration: ${errors.join("; ")}`);
}

/** Runtime launch gate: admin can prepare and review a preview, but changing
 * environment variables alone never activates commerce or third-party calls. */
export function launchChecklist(settings: Settings): string[] {
  const missing: string[] = [];
  if (!settings.launchApproved) missing.push("Владелец не подтвердил данные магазина");
  if (!settings.phone || !/^\+7\d{10}$/.test(settings.phone.replace(/[\s()-]/g, ""))) missing.push("Уточните телефон для заказов");
  if (!settings.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.email) || /\.example$/i.test(settings.email)) missing.push("Уточните рабочую почту");
  if (!settings.legalName.trim() || !settings.inn.trim() || !settings.ogrn.trim() || !settings.address.trim()) missing.push("Заполните реквизиты продавца");
  if (![settings.legalOffer, settings.legalPrivacy, settings.legalConsent, settings.legalDelivery].every((value) => value && value.trim().length >= 100)) missing.push("Загрузите четыре проверенных юридических текста");
  if (!settings.deliveryPolicy?.trim()) missing.push("Подтвердите порядок согласования доставки и холодовой цепи");
  return missing;
}

export function isCommercialLive(settings: Settings, env: RuntimeEnvironment = process.env): boolean {
  return appMode(env) === "live" && launchChecklist(settings).length === 0;
}

export function publicationChecklist(product: Product): string[] {
  const missing: string[] = [];
  if (![product.name, product.description, product.composition, product.origin, product.storageTemp].every((value) => value.trim().length > 0)) missing.push("Описание, состав, происхождение и хранение");
  if (product.shelfLifeDays <= 0 || !Number.isInteger(product.shelfLifeDays)) missing.push("Срок годности");
  const nutrition = [product.kcalPer100g, product.proteinPer100g, product.fatPer100g, product.carbsPer100g];
  if (!nutrition.every((value) => Number.isFinite(value) && value >= 0) || product.kcalPer100g <= 0 || product.proteinPer100g + product.fatPer100g + product.carbsPer100g > 100.1) missing.push("КБЖУ по этикетке");
  if (!product.sourceNote?.trim() || product.sourceNote.trim().length < 8) missing.push("Источник данных: этикетка/спецификация, партия, дата");
  if (!product.imageUrl || !/^\/uploads\/[a-f0-9-]+\.webp$/.test(product.imageUrl)) missing.push("Загруженная фотография реального товара");
  if (!product.imageSource?.trim() || product.imageSource.trim().length < 8) missing.push("Происхождение фото и разрешение на использование");
  if (!product.variants.length || !product.variants.every((variant) => variant.weightGrams > 0 && Number.isSafeInteger(variant.weightGrams) && variant.priceRub > 0 && Number.isSafeInteger(variant.priceRub) && variant.sku.trim().length > 0)) missing.push("Подтверждённые фасовки, SKU и цены");
  return missing;
}

export function isPublished(product: Product): boolean {
  return Boolean(product.approvedAt && product.approvedBy && publicationChecklist(product).length === 0);
}

/** Stock with unknown/expired batch date remains visible to staff but cannot
 * be sold online. Expiry uses the seller local calendar; the stated expiry day is conservatively excluded. */
export function saleableVariant(variant:Pick<Variant,"batch"|"expiresAt">, now = new Date()):boolean {
  const date=variant.expiresAt;
  if(!variant.batch?.trim() || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
  const timestamp=Date.parse(date+"T00:00:00Z");
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0,10)===date && date>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Moscow",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
}
