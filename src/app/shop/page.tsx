import React, { Suspense } from "react";
import { getProducts } from "@/lib/store-data";
import { ShopClient } from "@/components/ShopClient";

export const dynamic = "force-dynamic";

export default async function ShopPage() {
  const products = await getProducts();
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <ShopClient products={products} />
    </Suspense>
  );
}
