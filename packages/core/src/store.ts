import { randomUUID, randomInt } from "node:crypto";
import { SnapshotDatabase } from "./snapshot-db.js";
import type {
  HorecaLead, LoginCode, Order, OrderEvent, OrderStatus, PickupPoint, Product, StockMovement, Variant, WaitlistEntry
} from "./types.js";
import { assertTransition } from "./state-machine.js";
import { PRODUCTS, PICKUP_POINTS } from "./seed-data.js";

export interface CreateOrderLineInput { variantId: string; qty: number; }
export interface CreateOrderInput {
  lines: CreateOrderLineInput[];
  subtotalRub: number;
  discountRub: number;
  deliveryRub: number;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  telegramId?: string;
  address: string;
  deliveryZoneId: string;
  deliveryProvider: string;
  paymentProvider: string;
  promoCode?: string;
  comment?: string;
  marketingConsent?: boolean;
  ttlMinutes: number;
  initialStatus?: OrderStatus;
  enforceCurrentPrice?: boolean;
  quotePending?: boolean;
  idempotencyKey?: string;
}

function clone<T>(v: T): T { return JSON.parse(JSON.stringify(v)) as T; }

/** Snapshot schema persisted atomically by SQLite (WAL) in the deployed
 * single-host store. The Prisma package is not part of the runtime. */
export interface StoreSnapshot {
  products: Product[];
  orders: Order[];
  movements: StockMovement[];
  waitlist: WaitlistEntry[];
  loginCodes: LoginCode[];
  pickupPoints: PickupPoint[];
  horecaLeads: HorecaLead[];
  configuration?: unknown;
}

export class Store {
  products: Product[];
  orders: Order[] = [];
  movements: StockMovement[] = [];
  waitlist: WaitlistEntry[] = [];
  loginCodes: LoginCode[] = [];
  pickupPoints: PickupPoint[];
  horecaLeads: HorecaLead[] = [];
  private database?: SnapshotDatabase<StoreSnapshot>;
  private revision = -1;
  private transactionDepth = 0;
  private configuration?: unknown;

  /** In-memory mode is confined to local demos and tests. Set persistFile for
   * every web/bot/worker on a single host: writes are serialized by SQLite.
   */
  constructor(seedProducts: Product[] = PRODUCTS, seedPickupPoints: PickupPoint[] = PICKUP_POINTS, opts?: { persistFile?: string }) {
    this.products = clone(seedProducts);
    this.pickupPoints = clone(seedPickupPoints);
    if (opts?.persistFile) {
      this.database = new SnapshotDatabase(opts.persistFile, this.snapshot());
      this.refreshIfNewer();
    }
  }

  private snapshot(): StoreSnapshot {
    return {
      products: this.products, orders: this.orders, movements: this.movements,
      waitlist: this.waitlist, loginCodes: this.loginCodes, pickupPoints: this.pickupPoints,
      horecaLeads: this.horecaLeads, configuration: this.configuration
    };
  }

  private applySnapshot(snap: StoreSnapshot): void {
    for (const key of ["products", "orders", "movements", "waitlist", "loginCodes", "pickupPoints", "horecaLeads"] as const) {
      if (!Array.isArray(snap[key])) throw new Error(`Invalid store snapshot: ${key}`);
    }
    this.products = snap.products;
    this.orders = snap.orders;
    this.movements = snap.movements;
    this.waitlist = snap.waitlist;
    this.loginCodes = snap.loginCodes;
    this.pickupPoints = snap.pickupPoints;
    this.horecaLeads = snap.horecaLeads;
    this.configuration = snap.configuration;
  }

  refreshIfNewer(): void {
    if (!this.database || this.transactionDepth) return;
    const row = this.database.read();
    if (row.revision !== this.revision) {
      this.applySnapshot(row.payload);
      this.revision = row.revision;
    }
  }

  /** Execute a synchronous mutation atomically across the entire shared store.
   * Never await network or other asynchronous work while this lock is held.
   * A failed operation rolls back both in-memory and persistent state. */
  transaction<T>(operation: () => T): T {
    if (this.transactionDepth) return operation();
    this.refreshIfNewer();
    const before = clone(this.snapshot());
    this.transactionDepth++;
    try {
      const run = () => {
        const value = operation();
        if (value instanceof Promise) throw new Error("Store transaction must be synchronous");
        return value;
      };
      if (!this.database) return run();
      const result = this.database.write((state) => {
        this.applySnapshot(state);
        const value = run();
        return { payload: this.snapshot(), value };
      });
      this.revision = result.revision;
      return result.value;
    } catch (error) {
      this.applySnapshot(before);
      // Force a refresh after another process may have committed.
      this.revision = -1;
      throw error;
    } finally {
      this.transactionDepth--;
    }
  }

  getConfiguration<T>(): T | undefined {
    this.refreshIfNewer();
    return this.configuration === undefined ? undefined : clone(this.configuration) as T;
  }

  setConfiguration(configuration: unknown): void {
    this.transaction(() => { this.configuration = clone(configuration); });
  }

  close(): void { this.database?.close(); }

  activePickupPoints(city?: string): PickupPoint[] {
    this.refreshIfNewer();
    return this.pickupPoints
      .filter((p) => p.active && (!city || p.city.toLowerCase() === city.trim().toLowerCase()))
      .sort((a, b) => a.sort - b.sort)
      .map((p) => clone(p));
  }

  addPickupPoint(input: Omit<PickupPoint, "id">): PickupPoint {
    return this.transaction(() => {
      const point: PickupPoint = { ...input, id: randomUUID() };
      this.pickupPoints.push(point);
      return clone(point);
    });
  }

  setPickupPointActive(id: string, active: boolean): PickupPoint | undefined {
    return this.transaction(() => {
      const point = this.pickupPoints.find((p) => p.id === id);
      if (!point) return undefined;
      point.active = active;
      return clone(point);
    });
  }

  createHorecaLead(input: Omit<HorecaLead, "id" | "number" | "token" | "status" | "createdAt">): HorecaLead {
    return this.transaction(() => {
      const lead: HorecaLead = {
        ...input,
        id: randomUUID(),
        number: "B2B-" + String(this.horecaLeads.length + 1).padStart(5, "0"),
        token: randomUUID().replace(/-/g, ""),
        status: "NEW",
        createdAt: new Date().toISOString()
      };
      this.horecaLeads.push(lead);
      return clone(lead);
    });
  }

  getHorecaLeadByToken(token: string): HorecaLead | undefined {
    this.refreshIfNewer();
    const lead = this.horecaLeads.find((l) => l.token === token);
    return lead ? clone(lead) : undefined;
  }

  findVariant(variantId: string): Variant | undefined {
    this.refreshIfNewer();
    for (const p of this.products) {
      const v = p.variants.find((x) => x.id === variantId);
      if (v) return v;
    }
    return undefined;
  }

  findVariantBySku(sku: string): Variant | undefined {
    this.refreshIfNewer();
    for (const p of this.products) {
      const v = p.variants.find((x) => x.sku === sku);
      if (v) return v;
    }
    return undefined;
  }

  available(variantId: string): number {
    const v = this.findVariant(variantId);
    return v ? v.onHand - v.reserved : 0;
  }

  private logMovement(m: Omit<StockMovement, "id" | "createdAt">): void {
    this.movements.push({ id: randomUUID(), createdAt: new Date().toISOString(), ...m });
  }

  private addEvent(order: Order, actor: string, action: string, toStatus?: OrderStatus): void {
    const ev: OrderEvent = {
      id: randomUUID(), orderId: order.id, actor, action,
      fromStatus: undefined, toStatus, createdAt: new Date().toISOString()
    };
    order.events.push(ev);
  }

  /** Atomic conditional reservation across all lines: either all lines reserve or none does. */
  async createOrder(input: CreateOrderInput): Promise<Order> {
    return this.createOrderAtomic(input);
  }

  createOrderAtomic(input: CreateOrderInput): Order {
    return this.transaction(() => this.createOrderSync(input));
  }

  private createOrderSync(input: CreateOrderInput): Order {
    this.refreshIfNewer();
    if (input.idempotencyKey) {
      const existing = this.orders.find((order) => order.idempotencyKey === input.idempotencyKey);
      if (existing) {
        const expected = JSON.stringify(input.lines.map((line) => [line.variantId, line.qty]).sort());
        const actual = JSON.stringify(existing.lines.map((line) => [line.variantId, line.qty]).sort());
        if (existing.customerPhone !== input.customerPhone || existing.address !== input.address || expected !== actual) {
          throw new Error("Повторный запрос не совпадает с исходным заказом");
        }
        return clone(existing);
      }
    }
    if (input.lines.length === 0) throw new Error("Заказ пуст");
    // Validate all lines first (no partial reservation).
    const resolved: { variant: Variant; qty: number }[] = [];
    const need = new Map<string, number>();
    for (const line of input.lines) {
      if (!Number.isInteger(line.qty) || line.qty <= 0) throw new Error("Некорректное количество товара");
      need.set(line.variantId, (need.get(line.variantId) ?? 0) + line.qty);
    }
    for (const [variantId, qty] of need) {
      const variant = this.findVariant(variantId);
      if (!variant) throw new Error(`Товар не найден: ${variantId}`);
      if (variant.onHand - variant.reserved < qty) {
        throw new Error(`Недостаточно товара на складе: ${variant.sku}`);
      }
      resolved.push({ variant, qty });
    }
    // Conditional update phase.
    const orderId = randomUUID();
    for (const { variant, qty } of resolved) {
      variant.reserved += qty;
      this.logMovement({ variantId: variant.id, type: "RESERVE", qty, orderId, batch: variant.batch });
    }
    const productById = new Map(this.products.map((p) => [p.id, p]));
    const lines = resolved.map(({ variant, qty }) => ({
      variantId: variant.id,
      productName: productById.get(variant.productId)?.name ?? variant.productId,
      label: variant.label,
      qty,
      unitPriceRub: variant.priceRub, batch: variant.batch, expiresAt: variant.expiresAt
    }));
    const currentSubtotal = lines.reduce((total, line) => total + line.qty * line.unitPriceRub, 0);
    if (input.enforceCurrentPrice && currentSubtotal !== input.subtotalRub) {
      throw new Error("Цена изменилась. Обновите корзину и повторите заказ.");
    }
    if (![input.subtotalRub, input.discountRub, input.deliveryRub].every(Number.isSafeInteger) ||
        input.subtotalRub < 0 || input.discountRub < 0 || input.discountRub > input.subtotalRub || input.deliveryRub < 0) {
      throw new Error("Некорректная сумма заказа");
    }
    const totalRub = input.subtotalRub - input.discountRub + input.deliveryRub;
    const order: Order = {
      id: orderId,
      token: randomUUID().replace(/-/g, ""),
      number: "TG-" + String(this.orders.length + 1).padStart(6, "0"),
      status: input.initialStatus ?? "NEW",
      lines,
      subtotalRub: input.subtotalRub,
      discountRub: input.discountRub,
      deliveryRub: input.deliveryRub,
      totalRub,
      promoCode: input.promoCode,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: input.customerEmail,
      telegramId: input.telegramId,
      address: input.address,
      deliveryZoneId: input.deliveryZoneId,
      deliveryProvider: input.deliveryProvider,
      paymentProvider: input.paymentProvider,
      quotePending: input.quotePending ?? false,
      idempotencyKey: input.idempotencyKey,
      comment: input.comment,
      marketingConsent: input.marketingConsent ?? false,
      reservationExpiresAt: new Date(Date.now() + input.ttlMinutes * 60000).toISOString(),
      reservedCommitted: false,
      createdAt: new Date().toISOString(),
      events: []
    };
    this.orders.push(order);
    this.addEvent(order, "system", "Заказ создан, товар зарезервирован", order.status);
    return clone(order);
  }

  getOrderByToken(token: string): Order | undefined {
    this.refreshIfNewer();
    const o = this.orders.find((x) => x.token === token);
    return o ? clone(o) : undefined;
  }

  getOrderById(id: string): Order | undefined {
    this.refreshIfNewer();
    const o = this.orders.find((x) => x.id === id);
    return o ? clone(o) : undefined;
  }

  transitionOrder(orderId: string, to: OrderStatus, actor: string, meta?: string): Order {
    return this.transaction(() => {
      this.refreshIfNewer();
      const order = this.orders.find((x) => x.id === orderId);
      if (!order) throw new Error("Заказ не найден");
      const from = order.status;
      assertTransition(from, to);
      order.status = to;
      const ev: OrderEvent = {
        id: randomUUID(), orderId: order.id, actor,
        action: meta ?? `Статус изменён: ${from} -> ${to}`,
        fromStatus: from, toStatus: to, createdAt: new Date().toISOString()
      };
      order.events.push(ev);
      return clone(order);
    });
  }

  /** Commit reservation after payment / COD confirmation: onHand -= qty, reserved -= qty. */
  commitOrder(orderId: string, actor = "system"): Order {
    return this.transaction(() => {
      this.refreshIfNewer();
      const order = this.orders.find((x) => x.id === orderId);
      if (!order) throw new Error("Заказ не найден");
      if (order.status === "CANCELLED" || order.status === "REFUNDED" || order.quotePending || order.reservationReleased) throw new Error("Заказ нельзя подтвердить");
      if (order.reservedCommitted) return clone(order);
      if (order.reservationExpiresAt && new Date(order.reservationExpiresAt).getTime() <= Date.now()) throw new Error("Истёк срок резерва");
      for (const line of order.lines) {
        const v = this.findVariant(line.variantId);
        if (!v || v.onHand < line.qty || v.reserved < line.qty) throw new Error("Резерв повреждён");
        v.onHand -= line.qty;
        v.reserved -= line.qty;
        this.logMovement({ variantId: v.id, type: "SALE", qty: line.qty, orderId: order.id, batch: v.batch });
      }
      order.reservedCommitted = true;
      order.reservationExpiresAt = undefined;
      this.addEvent(order, actor, "Резерв подтверждён (продажа)");
      return clone(order);
    });
  }

  releaseOrder(orderId: string, actor = "system", reason = "Отмена"): Order {
    return this.transaction(() => {
      this.refreshIfNewer();
      const order = this.orders.find((x) => x.id === orderId);
      if (!order) throw new Error("Заказ не найден");
      if (order.reservedCommitted) return clone(order);
      for (const line of order.lines) {
        const v = this.findVariant(line.variantId);
        if (!v) continue;
        v.reserved = Math.max(0, v.reserved - line.qty);
        this.logMovement({ variantId: v.id, type: "RELEASE", qty: line.qty, orderId: order.id, reason, batch: v.batch });
      }
      order.reservedCommitted = true; // reservation no longer active
      order.reservationReleased = true;
      order.reservationExpiresAt = undefined;
      this.addEvent(order, actor, `Резерв освобождён (${reason})`);
      return clone(order);
    });
  }

  /** Expire unpaid reservations past TTL. Returns affected order ids. */
  expireReservations(now = new Date()): string[] {
    return this.transaction(() => {
      this.refreshIfNewer();
      const affected: string[] = [];
      for (const order of [...this.orders]) {
        if (order.reservedCommitted || !order.reservationExpiresAt) continue;
        if (["PAID", "PACKING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"].includes(order.status)) continue;
        if (new Date(order.reservationExpiresAt) <= now) {
          this.releaseOrder(order.id, "worker", "Истёк срок резерва");
          if (order.status === "NEW" || order.status === "AWAITING_PAYMENT") {
            try { this.transitionOrder(order.id, "CANCELLED", "worker", "Отменён: не оплачен в срок"); } catch { /* already terminal */ }
          }
          affected.push(order.id);
        }
      }
      return affected;
    });
  }

  setPaymentId(orderId: string, paymentId: string): Order {
    return this.transaction(() => {
      const order = this.orders.find((item) => item.id === orderId);
      if (!order) throw new Error("Заказ не найден");
      if (order.paymentId && order.paymentId !== paymentId) throw new Error("Заказ уже связан с другим платежом");
      order.paymentId = paymentId;
      return clone(order);
    });
  }

  confirmPayment(orderId: string, actor: string): Order {
    return this.transaction(() => {
      const order = this.orders.find((item) => item.id === orderId);
      if (!order) throw new Error("Заказ не найден");
      if (["PAID", "PACKING", "SHIPPED", "DELIVERED"].includes(order.status) && order.reservedCommitted) return clone(order);
      if (!["NEW", "AWAITING_PAYMENT"].includes(order.status)) throw new Error("Заказ нельзя оплатить");
      this.commitOrder(orderId, actor);
      return this.transitionOrder(orderId, "PAID", actor);
    });
  }

  updateOrder(orderId: string, change: { toStatus?: OrderStatus; trackingNumber?: string; quoteDeliveryRub?: number; commit?: boolean; release?: boolean }, actor: string): Order {
    return this.transaction(() => {
      let order = this.orders.find((item) => item.id === orderId);
      if (!order) throw new Error("Заказ не найден");
      if (change.trackingNumber !== undefined) order.trackingNumber = change.trackingNumber || undefined;
      if (change.quoteDeliveryRub !== undefined) {
        if (!order.quotePending || !Number.isSafeInteger(change.quoteDeliveryRub) || change.quoteDeliveryRub < 0) throw new Error("Некорректная стоимость доставки");
        order.deliveryRub = change.quoteDeliveryRub;
        order.totalRub = order.subtotalRub - order.discountRub + order.deliveryRub;
        order.quotePending = false;
        this.addEvent(order, actor, "Стоимость доставки согласована");
      }
      if (change.commit && change.release) throw new Error("Несовместимые операции");
      if (change.toStatus === "PAID" || change.commit) {
        if (order.paymentProvider === "yookassa") throw new Error("Онлайн-платёж подтверждается только платёжным шлюзом");
        this.confirmPayment(orderId, actor);
      } else if (change.release || change.toStatus === "CANCELLED") {
        if (!order.reservedCommitted) this.releaseOrder(orderId, actor, "Отмена");
        this.transitionOrder(orderId, "CANCELLED", actor);
      } else if (change.toStatus && change.toStatus !== order.status) {
        if (change.toStatus === "PACKING" && !order.reservedCommitted) throw new Error("Сначала подтвердите оплату или COD");
        this.transitionOrder(orderId, change.toStatus, actor);
      }
      order = this.orders.find((item) => item.id === orderId)!;
      return clone(order);
    });
  }

  // ---- fast stock operations (admin) ----
  receipt(variantId: string, qty: number, batch?: string): Variant {
    return this.transaction(() => {
      this.refreshIfNewer();
      const v = this.mustVariant(variantId);
      if (!Number.isSafeInteger(qty) || qty <= 0) throw new Error("Количество должно быть положительным");
      v.onHand += qty;
      if (batch) v.batch = batch;
      this.logMovement({ variantId, type: "RECEIPT", qty, batch });
      return clone(v);
    });
  }

  writeOff(variantId: string, qty: number, reason = "Списание"): Variant {
    return this.transaction(() => {
      const v = this.mustVariant(variantId);
      if (!Number.isSafeInteger(qty) || qty <= 0 || qty > v.onHand - v.reserved) throw new Error("Нельзя списать больше свободного остатка");
      v.onHand -= qty;
      this.logMovement({ variantId, type: "WRITE_OFF", qty, reason, batch: v.batch });
      return clone(v);
    });
  }

  adjust(variantId: string, delta: number, reason = "Корректировка"): Variant {
    return this.transaction(() => {
      const v = this.mustVariant(variantId);
      if (!Number.isSafeInteger(delta)) throw new Error("Некорректное количество");
      const next = v.onHand + delta;
      if (next < v.reserved) throw new Error("Остаток не может быть меньше зарезервированного");
      v.onHand = next;
      this.logMovement({ variantId, type: "ADJUSTMENT", qty: delta, reason, batch: v.batch });
      return clone(v);
    });
  }

  setCount(variantId: string, countedOnHand: number): Variant {
    return this.transaction(() => {
      const v = this.mustVariant(variantId);
      if (!Number.isSafeInteger(countedOnHand) || countedOnHand < v.reserved) throw new Error("Фактический остаток меньше зарезервированного");
      const delta = countedOnHand - v.onHand;
      v.onHand = countedOnHand;
      this.logMovement({ variantId, type: "ADJUSTMENT", qty: delta, reason: "Инвентаризация", batch: v.batch });
      return clone(v);
    });
  }

  returnStock(variantId: string, qty: number, reason = "Возврат"): Variant {
    return this.transaction(() => {
      const v = this.mustVariant(variantId);
      if (!Number.isSafeInteger(qty) || qty <= 0) throw new Error("Некорректное количество");
      v.onHand += qty;
      this.logMovement({ variantId, type: "RETURN", qty, reason, batch: v.batch });
      return clone(v);
    });
  }

  private mustVariant(variantId: string): Variant {
    const v = this.findVariant(variantId);
    if (!v) throw new Error(`Вариант не найден: ${variantId}`);
    return v;
  }

  addWaitlist(variantId: string, phone: string): WaitlistEntry {
    return this.transaction(() => {
      this.mustVariant(variantId);
      const existing = this.waitlist.find((entry) => entry.variantId === variantId && entry.phone === phone && !entry.notified);
      if (existing) return clone(existing);
      const entry: WaitlistEntry = { id: randomUUID(), variantId, phone, notified: false, createdAt: new Date().toISOString() };
      this.waitlist.push(entry);
      return clone(entry);
    });
  }

  /** Returns pending waitlist phones for a variant and marks them notified. */
  notifyWaitlist(variantId: string): string[] {
    return this.transaction(() => {
      const phones: string[] = [];
      for (const w of this.waitlist) {
        if (w.variantId === variantId && !w.notified) { w.notified = true; phones.push(w.phone); }
      }
      return phones;
    });
  }

  createLoginCode(ttlMinutes = 10): LoginCode {
    return this.transaction(() => {
      this.loginCodes = this.loginCodes.filter((entry) => !this.loginCodeExpired(entry));
      let code = String(randomInt(100000, 1000000));
      while (this.loginCodes.some((entry) => entry.code === code)) code = String(randomInt(100000, 1000000));
      const now = new Date();
      const entry: LoginCode = {
        token: randomUUID().replace(/-/g, ""), code, confirmed: false,
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + ttlMinutes * 60000).toISOString()
      };
      this.loginCodes.push(entry);
      return clone(entry);
    });
  }

  private loginCodeExpired(entry: LoginCode): boolean {
    return Boolean(entry.expiresAt && new Date(entry.expiresAt).getTime() <= Date.now());
  }

  confirmLoginCodeByCode(code: string, telegramId?: string): LoginCode | undefined {
    return this.transaction(() => {
      const entry = this.loginCodes.find((c) => c.code === code && !c.confirmed && !this.loginCodeExpired(c));
      if (!entry) return undefined;
      entry.confirmed = true;
      entry.telegramId = telegramId;
      return clone(entry);
    });
  }

  confirmLoginCodeByToken(token: string, telegramId?: string): LoginCode | undefined {
    return this.transaction(() => {
      const entry = this.loginCodes.find((c) => c.token === token && !c.confirmed && !this.loginCodeExpired(c));
      if (!entry) return undefined;
      entry.confirmed = true;
      entry.telegramId = telegramId;
      return clone(entry);
    });
  }

  getLoginCode(token: string): LoginCode | undefined {
    this.refreshIfNewer();
    const e = this.loginCodes.find((c) => c.token === token && !this.loginCodeExpired(c));
    return e ? clone(e) : undefined;
  }

  lowStockVariants(threshold: number): Variant[] {
    this.refreshIfNewer();
    const out: Variant[] = [];
    for (const p of this.products) for (const v of p.variants) {
      if (v.onHand - v.reserved <= threshold) out.push(clone(v));
    }
    return out;
  }
}

export function createSeededStore(): Store {
  return new Store();
}
