import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  Store as CoreStore, hashPassword, randomToken,
  CATEGORIES, DELIVERY_ZONES, FAQ_ITEMS, LEGAL_PAGES, PROMO_CODES, REVIEWS,
  DEFAULT_SETTINGS, appMode, isCommercialLive, isPublished, persistentStorePath, validateRuntimeEnvironment, launchChecklist,
  saleableVariant, type PromoCode, type Settings, type Store
} from "@venison/core";

export interface AdminUser { email: string; name: string; role: "OWNER" | "MANAGER"; passwordHash: string; }
export interface Session { token: string; email: string; role: "OWNER" | "MANAGER"; createdAt: number; }
export interface AuditEntry { id: string; actor: string; action: string; meta?: string; createdAt: string; }

interface ServerState {
  store: Store;
  settings: Settings;
  admins: AdminUser[];
  sessions: Map<string, Session>;
  audit: AuditEntry[];
  loginAttempts: Map<string, number[]>;
  checkoutAttempts: Map<string, number[]>;
  promoAttempts: Map<string, number[]>;
  waitlistAttempts: Map<string, number[]>;
  webhookAttempts: Map<string, number[]>;
  demoPayAttempts: Map<string, number[]>;
  loginCodesPhone: Map<string, string>;
  customerAddresses: Map<string, string[]>;
  accountAttempts: Map<string, number[]>;
}

declare global {
  var __venisonState: ServerState | undefined;
}

function seedState(): ServerState {
  const mode = appMode();
  validateRuntimeEnvironment();
  if (mode !== "demo") PROMO_CODES.length = 0;
  const ownerEmail = process.env.ADMIN_EMAIL ?? "owner@olenevod.local";
  const ownerPassword = process.env.ADMIN_PASSWORD ?? "change-me-please-123";
  return {
    store: new CoreStore(undefined, undefined, { persistFile: persistentStorePath() }),
    settings: {
      ...DEFAULT_SETTINGS,
      // RESERVATION_TTL_MINUTES env seeds the default; /admin can override later.
      reservationTtlMinutes: (() => {
        const fromEnv = Number(process.env.RESERVATION_TTL_MINUTES ?? "");
        return Number.isFinite(fromEnv) && fromEnv > 0 ? Math.trunc(fromEnv) : DEFAULT_SETTINGS.reservationTtlMinutes;
      })(),
      // PAYMENT_MODE / YOOKASSA_* seed the runtime payment settings; /admin can override without redeploy.
      paymentMode: mode === "demo" ? "demo" : process.env.PAYMENT_MODE === "yookassa" ? "yookassa" : "cod",
      localPilot: process.env.LOCAL_PILOT === "true" ? true : DEFAULT_SETTINGS.localPilot,
      yookassaShopId: "",
      yookassaSecretKey: ""
    },
    admins: [
      { email: ownerEmail, name: "Владелец", role: "OWNER", passwordHash: hashPassword(ownerPassword) },
      ...(mode === "demo" ? [{ email: "manager@olenevod.local", name: "Менеджер", role: "MANAGER" as const, passwordHash: hashPassword("manager-change-me-123") }] : [])
    ],
    sessions: new Map(),
    audit: [],
    loginAttempts: new Map(),
    checkoutAttempts: new Map(),
    promoAttempts: new Map(),
    waitlistAttempts: new Map(),
    webhookAttempts: new Map(),
    demoPayAttempts: new Map(),
    loginCodesPhone: new Map(),
    customerAddresses: new Map(),
    accountAttempts: new Map()
  };
}

function serverStateFile(): string | undefined {
  const dataFile = process.env.DATA_FILE;
  if (!dataFile) return undefined;
  return join(dirname(dataFile), "state.json");
}

interface PersistedServerState {
  modeFamily?: "demo" | "commercial";
  settings?: Settings;
  admins?: AdminUser[];
  audit?: AuditEntry[];
  loginCodesPhone?: Array<[string, string]>;
  customerAddresses?: Array<[string, string[]]>;
  promos?: PromoCode[];
}

function loadServerState(state: ServerState): void {
  let saved = state.store.getConfiguration<PersistedServerState>();
  // Previous single-host installations used state.json. Read it once on
  // migration, keep the original file untouched, then use SQLite exclusively.
  const legacyFile = serverStateFile();
  if (!saved && legacyFile && existsSync(legacyFile)) {
    saved = JSON.parse(readFileSync(legacyFile, "utf-8")) as PersistedServerState;
  }
  if (!saved) return;
  const family = appMode() === "demo" ? "demo" : "commercial";
  if (saved.modeFamily && saved.modeFamily !== family) throw new Error("Demo and commercial databases must be separate");
  if (!saved.modeFamily && family === "commercial") state.settings.launchApproved = false;
  if (saved.settings) Object.assign(state.settings, saved.settings);
  if (!saved.modeFamily && family === "commercial") {state.settings.launchApproved=false;state.settings.socialVk="";state.settings.socialTelegramChannel="";state.settings.socialTelegramBot="";}
  // Actual provider secrets live in the environment, never in browser payloads.
  state.settings.yookassaSecretKey = "";
  state.settings.yookassaShopId = "";
  const mode = appMode();
  if (mode !== "demo") state.settings.paymentMode = process.env.PAYMENT_MODE === "yookassa" ? "yookassa" : "cod";
  if (Array.isArray(saved.admins) && saved.admins.length > 0) {
    const enabled = saved.admins.filter((admin) => mode === "demo" || (Boolean(saved.modeFamily) && !admin.email.endsWith("@olenevod.local") && admin.role === "MANAGER"));
    // In preview/live the configured bootstrap owner remains available;
    // default demo credentials and persisted demo managers cannot survive migration.
    const owner = state.admins[0];
    state.admins = [owner, ...enabled.filter((admin) => admin.email.toLowerCase() !== owner.email.toLowerCase())];
  }
  if (Array.isArray(saved.audit)) state.audit = saved.audit;
  if (Array.isArray(saved.loginCodesPhone) && mode === "demo") state.loginCodesPhone = new Map(saved.loginCodesPhone);
  if (Array.isArray(saved.customerAddresses)) state.customerAddresses = new Map(saved.customerAddresses);
  if (Array.isArray(saved.promos)) {
    PROMO_CODES.length = 0;
    PROMO_CODES.push(...saved.promos.filter((promo) => mode === "demo" || promo.confirmed === true));
  }
}

export function saveServerState(): void {
  const state = getState();
  const payload: PersistedServerState = {
    modeFamily: appMode() === "demo" ? "demo" : "commercial",
    settings: { ...state.settings, yookassaSecretKey: "", yookassaShopId: "" },
    admins: state.admins,
    audit: state.audit.slice(0, 1000),
    loginCodesPhone: [...state.loginCodesPhone.entries()].slice(-1000),
    customerAddresses: [...state.customerAddresses.entries()],
    promos: PROMO_CODES
  };
  state.store.setConfiguration(payload);
}

export function getState(): ServerState {
  if (!globalThis.__venisonState) {
    const seeded = seedState();
    loadServerState(seeded);
    globalThis.__venisonState = seeded;
    saveServerState();
  }
  return globalThis.__venisonState;
}

export function getStore(): Store { const store = getState().store; store.refreshIfNewer(); return store; }
export function getSettings(): Settings { return getState().settings; }
export function getMode() { return appMode(); }
export function commerceEnabled(): boolean { return isCommercialLive(getSettings()); }
export function ordersEnabled(): boolean { return getMode() === "demo" || commerceEnabled(); }
export function publicProducts() {
  const products = getStore().products;
  return (getMode() === "live" ? products.filter(isPublished) : products).map((product) => {
    const copy = structuredClone(product);
    delete copy.approvedBy;
    delete copy.sourceNote;
    delete copy.imageSource;
    if (getMode() !== "demo") for (const variant of copy.variants) {delete variant.oldPriceRub; if (!saleableVariant(variant)) variant.onHand = variant.reserved;}
    return copy;
  });
}
export function publicPickupPoints() { return getStore().activePickupPoints().filter((point) => getMode() === "demo" || point.approved === true); }
export function publicSettings(): Settings { return { ...getSettings(), yookassaSecretKey: "", yookassaShopId: "" }; }
export function getLaunchChecklist() { return launchChecklist(getSettings()); }

export function addAudit(actor: string, action: string, meta?: string): void {
  getState().audit.unshift({
    id: randomToken(8), actor, action, meta, createdAt: new Date().toISOString()
  });
  saveServerState();
}

export function isUsingDefaultCredentials(): boolean {
  const email = process.env.ADMIN_EMAIL ?? "owner@olenevod.local";
  const pass = process.env.ADMIN_PASSWORD ?? "change-me-please-123";
  return email === "owner@olenevod.local" || pass === "change-me-please-123";
}

/** Simple fixed-window rate limit. Returns false when limit exceeded. */
export function rateAllow(map: Map<string, number[]>, key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  if (map.size > 10000) {
    for (const [entryKey, timestamps] of map) if (timestamps.every((t) => now - t >= windowMs)) map.delete(entryKey);
    if (map.size > 10000 && !map.has(key)) return false;
  }
  const arr = (map.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { map.set(key, arr); return false; }
  arr.push(now);
  map.set(key, arr);
  return true;
}

export { CATEGORIES, DELIVERY_ZONES, FAQ_ITEMS, LEGAL_PAGES, PROMO_CODES, REVIEWS };
