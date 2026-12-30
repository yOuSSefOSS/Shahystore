import React from "react";
import { getProducts } from "@/lib/store-data";
import { HomeClient } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ look?: string }>;
}) {
  const [products, { look }] = await Promise.all([getProducts(), searchParams]);
  return <HomeClient products={products} look={look === "color" ? "color" : "rail"} />;
}
