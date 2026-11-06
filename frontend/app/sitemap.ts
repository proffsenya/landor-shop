import type { MetadataRoute } from "next";
import { catalogCardsPath } from "@/api/catalog";
import { catalogProductId } from "@/api/contracts";
import { shopSiteOrigin } from "@/api/server";
import { getCatalogPage } from "@/api/storefront";

export const dynamic = "force-dynamic";

const pages = ["", "/catalog", "/about", "/cooperation", "/breeders", "/howtoorder",
  "/deliverypayment", "/exchangereturn", "/licenses", "/privacy-policy"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = shopSiteOrigin();
  const urls = pages.map((path) => ({ url: origin + path }));
  const ids = new Set<number>();
  const first = await getCatalogPage(catalogCardsPath("", 1, 100));
  if (first.kind !== "ok") return urls;

  const addProducts = (result: typeof first.value) => {
    if (!Array.isArray(result.content)) return;
    for (const card of result.content) {
      if (card.isActive === false || card.productIsActive === false) continue;
      const id = catalogProductId(card);
      if (id !== null) ids.add(id);
    }
  };

  addProducts(first.value);
  const total = Math.min(first.value.totalPages || 1, 100);
  for (let page = 2; page <= total; page += 5) {
    const pagesLeft = Math.min(5, total - page + 1);
    const results = await Promise.all(Array.from({ length: pagesLeft }, (_, index) => (
      getCatalogPage(catalogCardsPath("", page + index, 100))
    )));
    for (const result of results) if (result.kind === "ok") addProducts(result.value);
  }
  for (const id of ids) urls.push({ url: `${origin}/product/${id}` });
  return urls;
}
