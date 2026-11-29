import type { Metadata } from "next";
import Catalog from "@/pages/Catalog";
import { catalogSearchParams, getCatalogSnapshot } from "@/api/storefront";

export const metadata: Metadata = {
  title: "Каталог",
  alternates: { canonical: "/catalog" },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function CatalogPage({ searchParams }: Props) {
  const { search, page } = catalogSearchParams(await searchParams);
  const initialCatalog = await getCatalogSnapshot(search, page);
  return <Catalog initialCatalog={initialCatalog} />;
}
