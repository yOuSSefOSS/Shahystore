"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { Product } from "@/lib/types";
import { useStore } from "./StoreProvider";
import { dict, formatPrice, getCategoryLabel } from "@/lib/i18n";

interface ProductCardProps {
  product: Product;
  previewOnly?: boolean;
}

export function ProductCard({ product, previewOnly = false }: ProductCardProps) {
  const { locale, addToCart } = useStore();
  const t = dict[locale];

  const title = locale === "ar" ? product.name_ar : product.name_en || product.name_ar;
  const primaryImage = product.images?.[0];
  const secondaryImage = product.images?.[1];
  const hasSale =
    product.sale_price !== null &&
    product.sale_price > 0 &&
    product.sale_price < product.price;
  const outOfStock = product.is_out_of_stock;

  const CardImage = (
    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#FBF1F0] via-[#F6E2E1] to-[#EFE0DF]">
      {primaryImage ? (
        <>
          <img
            src={primaryImage}
            alt={title}
            className={`w-full h-full object-cover transition-all duration-500 ${
              outOfStock
                ? "grayscale-[75%] brightness-90"
                : secondaryImage
                ? "group-hover:opacity-0 group-hover:scale-105"
                : "group-hover:scale-105"
            }`}
          />
          {secondaryImage && !outOfStock && (
            <img
              src={secondaryImage}
              alt={title}
              className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500"
            />
          )}
        </>
      ) : (
        <div
          className={`w-full h-full flex flex-col items-center justify-center gap-3 p-6 ${
            outOfStock ? "grayscale opacity-60" : ""
          }`}
        >
          <img
            src="/brand/shahy-logo-mark.svg"
            alt="Shahy"
            className="w-14 h-14 opacity-40"
          />
          <span className="text-[11px] tracking-widest uppercase text-[#6C6064]/70">
            {t.product.imagePlaceholder}
          </span>
        </div>
      )}

      {/* Out of Stock Grey Layer Overlay — NO stock numbers shown anywhere */}
      {outOfStock && (
        <div className="absolute inset-0 bg-neutral-700/45 backdrop-blur-[1.5px] flex items-center justify-center p-4">
          <span className="px-4 py-1.5 rounded-full bg-neutral-900/85 text-white text-xs font-semibold tracking-wider shadow-lg border border-white/15">
            {t.shop.outOfStock}
          </span>
        </div>
      )}

      {/* Top Badges (only shown when in stock) */}
      {!outOfStock && (
        <div className="absolute top-3 start-3 flex flex-col gap-1.5">
          {product.is_new && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#1A1617] text-white text-[10px] font-semibold tracking-wide">
              {t.shop.newBadge}
            </span>
          )}
          {hasSale && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#EC0D68] text-white text-[10px] font-semibold tracking-wide">
              {t.shop.saleBadge}
            </span>
          )}
        </div>
      )}

      {/* Hover Quick Add (hidden when out of stock or in preview mode) */}
      {!outOfStock && !previewOnly && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            addToCart(product);
          }}
          className="absolute bottom-3 inset-x-3 py-2.5 rounded-full bg-[#FFFDFC]/95 text-[#1A1617] hover:bg-[#EC0D68] hover:text-white text-xs font-semibold shadow-md backdrop-blur-sm flex items-center justify-center gap-1.5 opacity-100 sm:opacity-0 sm:translate-y-2 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 transition-all duration-300 cursor-pointer"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>{t.shop.quickAdd}</span>
        </button>
      )}
    </div>
  );

  const CardBody = (
    <div className="pt-3.5 px-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-[#6C6064] tracking-wide">
          {getCategoryLabel(product.category, locale)}
        </span>
        {product.colors && product.colors.length > 0 && (
          <div className="flex items-center gap-1">
            {product.colors.slice(0, 4).map((c, idx) => (
              <span
                key={`${c.hex}-${idx}`}
                title={locale === "ar" ? c.name_ar : c.name_en}
                className="w-3 h-3 rounded-full border border-black/15"
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        )}
      </div>

      <h3
        className={`mt-1 text-[13.5px] sm:text-[15px] font-semibold leading-snug line-clamp-2 ${
          outOfStock ? "text-[#6C6064]" : "text-[#1A1617] group-hover:text-[#EC0D68]"
        } transition-colors`}
      >
        {title}
      </h3>

      <div className="mt-1 flex items-center gap-2">
        {hasSale ? (
          <>
            <span className="text-sm font-bold text-[#EC0D68]">
              {formatPrice(product.sale_price!, locale)}
            </span>
            <span className="text-xs text-[#6C6064] line-through">
              {formatPrice(product.price, locale)}
            </span>
          </>
        ) : (
          <span
            className={`text-sm font-bold ${
              outOfStock ? "text-[#6C6064]" : "text-[#1A1617]"
            }`}
          >
            {formatPrice(product.price, locale)}
          </span>
        )}
      </div>
    </div>
  );

  if (previewOnly) {
    return (
      <div className="group shahy-card-hover select-none">
        {CardImage}
        {CardBody}
      </div>
    );
  }

  return (
    <Link href={`/product/${product.id}`} className="group block shahy-card-hover">
      {CardImage}
      {CardBody}
    </Link>
  );
}
