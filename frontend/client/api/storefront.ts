import { cache } from "react";
import { catalogCardsPath, type CatalogSnapshot } from "./catalog";
import { catalogProductId, positiveId, type ProductDetailsDto, type SpringPage, type VariantCardDto } from "./contracts";
import { shopApiOrigin } from "./server";

type StoreResult<T> =
  | { kind: "ok"; value: T }
  | { kind: "missing" | "unavailable" };

async function publicJson<T>(resource: string): Promise<StoreResult<T>> {
  try {
    const response = await fetch(new URL(resource, shopApiOrigin()), {
      next: { revalidate: 45 },
      signal: AbortSignal.timeout(4_000),
      headers: { Accept: "application/json" },
    });
    if (response.status === 404 || response.status === 410) return { kind: "missing" };
    if (!response.ok) return { kind: "unavailable" };
    return { kind: "ok", value: await response.json() as T };
  } catch {
    return { kind: "unavailable" };
  }
}

export const getProductDetails = cache(async (id: number): Promise<StoreResult<ProductDetailsDto>> => {
  const result = await publicJson<ProductDetailsDto>(`/api/products/${id}/details`);
  if (result.kind === "ok" && result.value.isActive === false) return { kind: "missing" };
  return result;
});

export function getCatalogPage(url: ReturnType<typeof catalogCardsPath>) {
  return publicJson<SpringPage<VariantCardDto>>(url);
}

export async function getCatalogSnapshot(raw: string, page: number): Promise<CatalogSnapshot | null> {
  const url = catalogCardsPath(raw, page);
  const result = await getCatalogPage(url);
  if (result.kind !== "ok" || !Array.isArray(result.value.content)) return null;

  const ids = new Set<number>();
  for (const card of result.value.content) {
    if (card.isActive !== undefined || card.productIsActive !== undefined) continue;
    const id = catalogProductId(card);
    if (id !== null) ids.add(id);
  }
  const entries = await Promise.all([...ids].map(async (id) => [id, await getProductDetails(id)] as const));
  const activity = new Map(entries.map(([id, detail]) => [id, detail.kind !== "missing"]));

  return {
    url,
    page,
    result: {
      ...result.value,
      content: result.value.content.map((card) => {
        const id = catalogProductId(card);
        return id !== null && activity.has(id) ? { ...card, isActive: activity.get(id) } : card;
      }),
    },
  };
}

export function catalogSearchParams(input: Record<string, string | string[] | undefined>) {
  const output = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    for (const part of Array.isArray(value) ? value : [value]) output.append(key, part);
  }
  return { search: output.toString(), page: positiveId(output.get("page")) ?? 1 };
}
