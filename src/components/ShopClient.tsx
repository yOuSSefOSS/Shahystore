"use client";

import React, { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { CategoryId, Product } from "@/lib/types";
import { useStore } from "./StoreProvider";
import { CATEGORIES, dict } from "@/lib/i18n";
import { ProductCard } from "./ProductCard";

type SortOption = "newest" | "price_asc" | "price_desc";

export function ShopClient({ products }: { products: Product[] }) {
  const { locale } = useStore();
  const t = dict[locale];
  const searchParams = useSearchParams();
  const initialCategory = (searchParams.get("category") || "all") as
    | CategoryId
    | "all";

  const [selectedCategory, setSelectedCategory] = useState<CategoryId | "all">(
    initialCategory
  );
  const [selectedColorHex, setSelectedColorHex] = useState<string>("all");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("newest");

  // Collect distinct colors present across products
  const availableColors = useMemo(() => {
    const map = new Map<string, { hex: string; ar: string; en: string }>();
    for (const p of products) {
      for (const c of p.colors || []) {
        if (!map.has(c.hex)) {
          map.set(c.hex, { hex: c.hex, ar: c.name_ar, en: c.name_en });
        }
      }
    }
    return Array.from(map.values());
  }, [products]);

  const filtered = useMemo(() => {
    let list = [...products];
    if (selectedCategory !== "all") {
      list = list.filter((p) => p.category === selectedCategory);
    }
    if (selectedColorHex !== "all") {
      list = list.filter((p) =>
        (p.colors || []).some((c) => c.hex === selectedColorHex)
      );
    }
    if (onlyAvailable) {
      list = list.filter((p) => !p.is_out_of_stock);
    }

    const effectivePrice = (p: Product) =>
      p.sale_price && p.sale_price > 0 ? p.sale_price : p.price;

    if (sortBy === "price_asc") {
      list.sort((a, b) => effectivePrice(a) - effectivePrice(b));
    } else if (sortBy === "price_desc") {
      list.sort((a, b) => effectivePrice(b) - effectivePrice(a));
    } else {
      list.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }
    return list;
  }, [products, selectedCategory, selectedColorHex, onlyAvailable, sortBy]);

  const resetFilters = () => {
    setSelectedCategory("all");
    setSelectedColorHex("all");
    setOnlyAvailable(false);
    setSortBy("newest");
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      {/* Header */}
      <div className="text-center max-w-xl mx-auto mb-10">
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#1A1617]">
          {t.shop.title}
        </h1>
        <p className="mt-2 text-sm sm:text-[15px] text-[#6C6064]">
          {t.shop.subtitle}
        </p>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
        <button
          type="button"
          onClick={() => setSelectedCategory("all")}
          className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            selectedCategory === "all"
              ? "bg-[#1A1617] text-white shadow-sm"
              : "bg-[#FBF1F0] text-[#1A1617] border border-[#EDD8D7] hover:border-[#EC0D68]"
          }`}
        >
          {t.shop.allCategories}
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.id)}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              selectedCategory === cat.id
                ? "bg-[#EC0D68] text-white shadow-sm"
                : "bg-[#FBF1F0] text-[#1A1617] border border-[#EDD8D7] hover:border-[#EC0D68]"
            }`}
          >
            {locale === "ar" ? cat.ar : cat.en}
          </button>
        ))}
      </div>

      {/* Secondary Filter Bar (Colors, Available Only, Sort) */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-4 px-5 rounded-2xl bg-[#FBF1F0]/70 border border-[#EDD8D7]/80 mb-8">
        <div className="flex flex-wrap items-center gap-4">
          {/* Color Swatches */}
          {availableColors.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#6C6064]">
                {t.shop.filterColor}:
              </span>
              <button
                type="button"
                onClick={() => setSelectedColorHex("all")}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                  selectedColorHex === "all"
                    ? "bg-[#1A1617] text-white"
                    : "bg-white border border-[#EDD8D7] text-[#1A1617]"
                }`}
              >
                {t.shop.allColors}
              </button>
              <div className="flex items-center gap-1.5">
                {availableColors.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() =>
                      setSelectedColorHex(
                        selectedColorHex === c.hex ? "all" : c.hex
                      )
                    }
                    title={locale === "ar" ? c.ar : c.en}
                    className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                      selectedColorHex === c.hex
                        ? "ring-2 ring-[#EC0D68] ring-offset-2 scale-110"
                        : "border-black/20 hover:scale-105"
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Available Only Checkbox */}
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1A1617] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="accent-[#EC0D68] w-4 h-4 rounded"
            />
            <span>{t.shop.onlyAvailable}</span>
          </label>
        </div>

        <div className="flex items-center gap-3 ms-auto">
          <span className="text-xs text-[#6C6064]">
            {t.shop.showingCount(filtered.length)}
          </span>
          <div className="inline-flex items-center gap-1.5 bg-white border border-[#EDD8D7] rounded-full px-3 py-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#EC0D68]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="text-xs font-semibold text-[#1A1617] bg-transparent outline-none cursor-pointer"
            >
              <option value="newest">{t.shop.sortNewest}</option>
              <option value="price_asc">{t.shop.sortPriceAsc}</option>
              <option value="price_desc">{t.shop.sortPriceDesc}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-[#FBF1F0] border border-[#EDD8D7] p-14 text-center space-y-3">
          <p className="text-lg font-bold text-[#1A1617]">
            {t.shop.emptyTitle}
          </p>
          <p className="text-sm text-[#6C6064]">{t.shop.emptyDesc}</p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-2 px-6 py-2.5 rounded-full bg-[#1A1617] text-white text-xs font-semibold hover:bg-[#EC0D68] transition-colors cursor-pointer"
          >
            {t.shop.resetFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
