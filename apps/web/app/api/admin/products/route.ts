import { NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { isPublished, publicationChecklist, saleableVariant } from "@venison/core";
import { getStore, addAudit, CATEGORIES } from "@/lib/store";
import { uploadName, uploadsDir } from "@/lib/uploads";
import { requireAdmin, unauthorized } from "../guard";

const patchSchema = z.object({
  productId: z.string().min(1).max(100),
  name: z.string().min(2).max(160).optional(),
  shortDescription: z.string().max(300).optional(),
  description: z.string().max(4000).optional(),
  composition: z.string().max(1000).optional(),
  origin: z.string().max(300).optional(),
  storageTemp: z.string().max(100).optional(),
  shelfLifeDays: z.number().int().min(1).max(3650).optional(),
  kcalPer100g: z.number().min(0).max(1000).optional(),
  proteinPer100g: z.number().min(0).max(100).optional(),
  fatPer100g: z.number().min(0).max(100).optional(),
  carbsPer100g: z.number().min(0).max(100).optional(),
  sourceNote: z.string().max(1000).optional(),
  imageUrl: z.string().max(150).optional(),
  imageSource: z.string().max(1000).optional(),
  popular: z.boolean().optional(),
  categorySlug: z.string().max(50).optional(),
  variantId: z.string().max(100).optional(),
  priceRub: z.number().int().min(1).max(10000000).optional(),
  variants: z.array(z.object({
    id: z.string().max(100), label: z.string().min(1).max(100), sku: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{1,39}$/),
    weightGrams: z.number().int().min(1).max(1000000), priceRub: z.number().int().min(1).max(10000000),
    confirmedOnHand: z.number().int().min(0).max(10000000).optional(),
    batch: z.string().max(60).optional(), expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
  })).max(20).optional(),
  approve: z.boolean().optional()
});

export async function PATCH(req: Request) {
  const session = await requireAdmin(req);
  if (!session) return unauthorized();
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Некорректные характеристики товара" }, { status: 400 });
  if (parsed.data.approve && session.role !== "OWNER") return NextResponse.json({ error: "Публикацию подтверждает владелец." }, { status: 403 });
  const store = getStore();
  try {
    const product = store.transaction(() => {
      const p = store.products.find((entry) => entry.id === parsed.data.productId);
      if (!p) throw new Error("Товар не найден");
      const { productId, variantId, priceRub, variants, approve, ...fields } = parsed.data;
      void productId;
      if (fields.categorySlug && !CATEGORIES.some((c) => c.slug === fields.categorySlug)) throw new Error("Категория не найдена");
      if (fields.imageUrl) {
        const name = uploadName(fields.imageUrl);
        if (!name || !existsSync(path.join(uploadsDir(), name))) throw new Error("Сначала загрузите собственное фото");
      }
      // Editing factual fields invalidates prior approval. An owner must
      // explicitly approve the resulting label, source, price and stock.
      const changed = Object.keys(fields).some((key) => p[key as keyof typeof p] !== fields[key as keyof typeof fields]);
      if (changed || variants || priceRub !== undefined || approve === false) {
        p.approvedAt = undefined;
        p.approvedBy = undefined;
      }
      Object.assign(p, fields);
      if (variantId && priceRub !== undefined) {
        const variant = p.variants.find((v) => v.id === variantId);
        if (!variant) throw new Error("Фасовка не найдена");
        variant.priceRub = priceRub;
      }
      if (variants) {
        if (new Set(variants.map((v) => v.id)).size !== variants.length) throw new Error("Повторная фасовка");
        for (const update of variants) {
          const variant = p.variants.find((v) => v.id === update.id);
          if (!variant) throw new Error("Фасовка не найдена");
          if (store.products.flatMap((item) => item.variants).some((v) => v.id !== variant.id && v.sku.toLowerCase() === update.sku.toLowerCase())) throw new Error("Артикул уже используется");
          const { confirmedOnHand, ...values } = update;
          if(variant.reserved>0 && ((update.batch !== undefined && update.batch !== variant.batch) || (update.expiresAt !== undefined && update.expiresAt !== variant.expiresAt)))throw new Error("Партия уже зарезервирована. Нельзя менять срок или номер до исполнения заказа.");
          Object.assign(variant, values);
          delete variant.oldPriceRub;
          if (confirmedOnHand !== undefined) store.setCount(variant.id, confirmedOnHand);
        }
      }
      if (approve) {
        const missing = publicationChecklist(p);
        if (p.sourceNote?.startsWith("Demo values")) missing.push("Замените исходный демонстрационный источник");
        if (!variants || variants.length !== p.variants.length || variants.some((v) => v.confirmedOnHand === undefined)) missing.push("Подтвердите фактические остатки всех фасовок");
        if (p.variants.some((v)=>v.onHand>0 && !saleableVariant(v))) missing.push("Для имеющегося товара укажите действующую партию и дату годности");
        if (missing.length) throw new Error(`Для публикации: ${missing.join("; ")}`);
        p.approvedAt = new Date().toISOString();
        p.approvedBy = session.email;
      }
      return structuredClone(p);
    });
    addAudit(session.email, isPublished(product) ? "Карточка проверена и опубликована" : "Черновик товара сохранён", product.slug);
    return NextResponse.json({ ok: true, product });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ошибка сохранения" }, { status: 400 });
  }
}

const createSchema = z.object({
  name: z.string().min(2).max(160), slug: z.string().regex(/^[a-z0-9-]+$/).max(80),
  categorySlug: z.string().min(1).max(50), shortDescription: z.string().max(300).default(""),
  priceRub: z.number().int().min(1).max(10000000), onHand: z.number().int().min(0).max(10000000).default(0),
  label: z.string().min(1).max(100).default("500 г"),
  weightGrams: z.number().int().min(1).max(1000000).default(500),
  sku: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{1,39}$/)
});

export async function POST(req: Request) {
  const session = await requireAdmin(req);
  if (!session) return unauthorized();
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !CATEGORIES.some((c) => c.slug === parsed.data.categorySlug)) return NextResponse.json({ error: "Проверьте параметры товара" }, { status: 400 });
  const store = getStore();
  try {
    const productId = store.transaction(() => {
      const data = parsed.data;
      if (store.products.some((p) => p.slug === data.slug) || store.findVariantBySku(data.sku)) throw new Error("Slug или артикул уже существует");
      const id = randomUUID();
      const variantId = randomUUID();
      store.products.push({
        id, slug: data.slug, name: data.name, categorySlug: data.categorySlug,
        shortDescription: data.shortDescription, description: "", composition: "", origin: "",
        shelfLifeDays: 0, storageTemp: "", kcalPer100g: 0, proteinPer100g: 0, fatPer100g: 0, carbsPer100g: 0,
        variants: [{ id: variantId, productId: id, label: data.label, weightGrams: data.weightGrams, priceRub: data.priceRub,
          sku: data.sku, onHand: 0, reserved: 0 }]
      });
      if (data.onHand > 0) store.receipt(variantId, data.onHand, "Начальный остаток");
      return id;
    });
    addAudit(session.email, "Черновик товара создан", parsed.data.slug);
    return NextResponse.json({ ok: true, productId }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ошибка создания" }, { status: 409 });
  }
}
