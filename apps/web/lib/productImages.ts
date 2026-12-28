import type { Product } from "@venison/core/types";

export type PhotoKind = "raw" | "serving" | "ready";

export interface ProductPhoto { src: string; kind: PhotoKind; alt: string; illustrative: boolean; }

const KIND_LABEL: Record<PhotoKind, string> = {
  raw: "сырая разделка",
  serving: "готовое блюдо, сервировка",
  ready: "готовый продукт, нарезка"
};

const ENTRIES: Array<[string, PhotoKind]> = [
  ["steak-medalion", "serving"],
  ["fillet-thick", "raw"],
  ["rump-steak", "raw"],
  ["ground-venison", "raw"],
  ["stew-cuts", "raw"],
  ["shoulder-roast", "raw"],
  ["sausage-smoked", "ready"],
  ["jerky", "ready"],
  ["prosciutto", "ready"],
  ["tongue", "ready"],
  ["liver", "raw"],
  ["gift-family", "ready"],
  ["gift-grill", "serving"],
  ["gift-tasting", "ready"],
  ["ribeye-edge", "raw"],
  ["mince-fine", "raw"],
  ["smoked-ribs", "ready"],
  ["kidney", "raw"],
  ["steak-mini", "raw"]
];

const MAP = new Map(ENTRIES.map(([slug, kind]) => [slug, kind]));
const concept: Record<string, [string, PhotoKind]> = {
  "steak-medalion": ["medallions", "raw"], "steak-mini": ["medallions", "raw"],
  "fillet-thick": ["hero", "raw"], "ground-venison": ["ground", "raw"],
  "mince-fine": ["ground", "raw"], "sausage-smoked": ["sausage", "ready"],
  "stew-cuts": ["stew", "raw"], "gift-family": ["gift", "ready"],
  "gift-grill": ["gift", "ready"], "gift-tasting": ["gift", "ready"], "liver": ["liver", "raw"]
};

export function getProductPhoto(product: Product): ProductPhoto | undefined {
  if (product.imageUrl && /^\/uploads\/[a-f0-9-]{36}\.webp$/.test(product.imageUrl)) {
    return { src: product.imageUrl, kind: "raw", alt: product.name, illustrative: !product.approvedAt };
  }
  const example=concept[product.slug];
  if(example)return {src:"/concept/"+example[0]+".webp", kind:example[1], alt:"Концептуальная иллюстрация категории; не фотография товара ПСК", illustrative:true};
  const kind = MAP.get(product.slug);
  if (!kind) return undefined;
  return {
    src: `/demo/${product.slug}.jpg`,
    kind,
    alt: `Иллюстрация категории: ${product.name}; не фото товара ПСК`,
    illustrative: true
  };
}

export function photoKindLabel(kind: PhotoKind): string {
  return KIND_LABEL[kind];
}
