import { catalogProductId, positiveId } from "./contracts";
import type { SpringPage, VariantCardDto } from "./contracts";

export const CATALOG_PAGE_SIZE = 12;

export type CatalogSnapshot = {
  url: ReturnType<typeof catalogCardsPath>;
  page: number;
  result: SpringPage<VariantCardDto>;
};

export function catalogCardsPath(raw: string, page: number, size = CATALOG_PAGE_SIZE) {
  const filters = new URLSearchParams(raw);
  filters.delete("page");
  filters.sort();
  const search = new URLSearchParams({
    filtersUrl: "catalog?" + filters.toString(),
    page: String((positiveId(page) ?? 1) - 1),
    size: String(size),
    sort: "id,asc",
  });
  return `/api/products/cards/search-by-url?${search}` as const;
}

export function catalogCard(item: VariantCardDto) {
  const variantId = positiveId(item.id);
  const productId = catalogProductId(item);
  const imageUrl = item.imageUrl || "/korm1.svg";
  return {
    cardId: `p-${productId ?? "unknown"}-v-${variantId}`,
    id: variantId,
    parentId: productId,
    productId,
    variantId,
    title: item.displayName || "Товар",
    displayName: item.displayName || "Товар",
    image: imageUrl,
    imageUrl,
    price: Number(item.price) || 0,
    stock: Number(item.stock) || 0,
    weight: item.weight || null,
    weightLabel: item.weightLabel || (item.weight ? `${item.weight} кг` : null),
    isActive: item.isActive ?? item.productIsActive ?? null,
  };
}
