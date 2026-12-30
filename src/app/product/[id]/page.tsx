import React from "react";
import { notFound } from "next/navigation";
import { getProductById, getProducts } from "@/lib/store-data";
import { toPublicReview } from "@/lib/reviews";
import { getApprovedReviews } from "@/lib/reviews-data";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export const dynamic = "force-dynamic";

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ order?: string | string[] }>;
}) {
  const { id } = await params;
  const { order } = await searchParams;
  const [product, allProducts, reviews] = await Promise.all([
    getProductById(id),
    getProducts(),
    // The bag can still be bought when its reviews don't load
    getApprovedReviews(id).catch((err) => {
      console.error("[reviews] Failed to load reviews:", err);
      return [];
    }),
  ]);

  if (!product) {
    notFound();
  }

  const related = allProducts
    .filter((p) => p.id !== product.id)
    .slice(0, 4);

  return (
    <ProductDetailClient
      product={product}
      related={related}
      reviews={reviews.map(toPublicReview)}
      reviewOrder={typeof order === "string" ? order : ""}
    />
  );
}
