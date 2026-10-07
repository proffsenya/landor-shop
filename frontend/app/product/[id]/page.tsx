import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Product from "@/pages/Product";
import { positiveId } from "@/api/contracts";
import { getProductDetails } from "@/api/storefront";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = positiveId((await params).id);
  if (!id) return { title: "Товар не найден", robots: { index: false } };
  const product = await getProductDetails(id);
  if (product.kind !== "ok") return { title: "Товар", robots: { index: false } };

  const description = product.value.description?.trim().slice(0, 160) || undefined;
  const image = product.value.imageUrl ?? product.value.productImageDTOs?.[0]?.url ?? "/korm1.svg";
  return {
    title: product.value.name,
    description,
    alternates: { canonical: `/product/${id}` },
    openGraph: { title: product.value.name, description, images: [image] },
  };
}

export default async function ProductPage({ params }: Props) {
  const id = positiveId((await params).id);
  if (!id) notFound();
  const product = await getProductDetails(id);
  if (product.kind === "missing") notFound();
  return <Product key={id} initialProduct={product.kind === "ok" ? product.value : null} />;
}
