"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MessageCircle,
  Ruler,
  Share2,
  ShoppingBag,
  Sparkles,
  Truck,
} from "lucide-react";
import { Product, ProductColor } from "@/lib/types";
import { useStore } from "./StoreProvider";
import { dict, formatPrice, getCategoryLabel } from "@/lib/i18n";
import { getCoverageText } from "@/lib/shipping";
import { ProductCard } from "./ProductCard";
import { ProductReviews } from "./reviews/ProductReviews";
import { Stars } from "./reviews/Stars";
import { getAverageRating, PublicReview } from "@/lib/reviews";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp";

export function ProductDetailClient({
  product,
  related,
  reviews,
  reviewOrder,
}: {
  product: Product;
  related: Product[];
  reviews: PublicReview[];
  reviewOrder: string;
}) {
  const { locale, addToCart, settings, governorates } = useStore();
  const t = dict[locale];
  const BackArrow = locale === "ar" ? ArrowRight : ArrowLeft;

  const [activeImg, setActiveImg] = useState(0);
  const [selectedColor, setSelectedColor] = useState<ProductColor | undefined>(
    product.colors?.[0]
  );
  const [justAdded, setJustAdded] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [manualLink, setManualLink] = useState("");

  const title =
    locale === "ar" ? product.name_ar : product.name_en || product.name_ar;
  const description =
    locale === "ar"
      ? product.description_ar || product.description_en
      : product.description_en || product.description_ar;
  const hasSale =
    product.sale_price !== null &&
    product.sale_price > 0 &&
    product.sale_price < product.price;
  const effectivePrice = hasSale ? product.sale_price! : product.price;
  const outOfStock = product.is_out_of_stock;
  const images = product.images || [];
  const cleanWhatsapp = normalizeWhatsAppPhone(settings.whatsapp_number);

  const handleAdd = () => {
    if (outOfStock) return;
    addToCart(product, selectedColor, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  // Phones open their own share sheet; otherwise copy the link, and if that fails too,
  // show it so it can be copied by hand.
  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (err) {
        // Closing the share sheet isn't a failure.
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      setManualLink(url);
    }
  };

  const whatsappText = encodeURIComponent(
    locale === "ar"
      ? `مرحباً شاهي باجز، حابة أطلب: ${product.name_ar}${
          selectedColor ? ` (${selectedColor.name_ar})` : ""
        } - السعر: ${formatPrice(effectivePrice, "ar")}`
      : `Hi Shahy Bags, I'd like to order: ${product.name_en || product.name_ar}${
          selectedColor ? ` (${selectedColor.name_en})` : ""
        } - Price: ${formatPrice(effectivePrice, "en")}`
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Breadcrumb Back */}
      <Link
        href="/shop"
        className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#6C6064] hover:text-[#EC0D68] transition-colors mb-6"
      >
        <BackArrow className="w-4 h-4" />
        <span>{t.product.backToShop}</span>
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Multi-image Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative aspect-[4/5] w-full rounded-[28px] overflow-hidden bg-gradient-to-br from-[#FBF1F0] via-[#F6E2E1] to-[#EFE0DF] border border-[#EDD8D7]/60">
            {images.length > 0 ? (
              <img
                src={images[activeImg] || images[0]}
                alt={title}
                className={`w-full h-full object-cover ${
                  outOfStock ? "grayscale-[75%] brightness-90" : ""
                }`}
              />
            ) : (
              <div
                className={`w-full h-full flex flex-col items-center justify-center gap-3 ${
                  outOfStock ? "grayscale opacity-60" : ""
                }`}
              >
                <img
                  src="/brand/shahy-logo-mark.svg"
                  alt="Shahy"
                  className="w-20 h-20 opacity-40"
                />
                <span className="text-xs tracking-widest uppercase text-[#6C6064]/70">
                  {t.product.imagePlaceholder}
                </span>
              </div>
            )}

            {/* Out of Stock Grey Layer Overlay */}
            {outOfStock && (
              <div className="absolute inset-0 bg-neutral-700/45 backdrop-blur-[1.5px] flex items-center justify-center">
                <span className="px-6 py-2.5 rounded-full bg-neutral-900/85 text-white text-sm font-semibold tracking-wider shadow-xl border border-white/15">
                  {t.shop.outOfStock}
                </span>
              </div>
            )}
          </div>

          {/* Thumbnails when multiple images exist */}
          {images.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
              {images.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImg(idx)}
                  className={`aspect-[4/5] rounded-2xl overflow-hidden border-2 transition-all cursor-pointer ${
                    activeImg === idx
                      ? "border-[#EC0D68] shadow-md"
                      : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`${title} ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Details Column */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-20">
          <div>
            <div className="flex items-center gap-2">
              <span className="eyebrow text-[#EC0D68]">
                {getCategoryLabel(product.category, locale)}
              </span>
              {product.is_new && !outOfStock && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#1A1617] text-white text-[10px] font-semibold">
                  {t.shop.newBadge}
                </span>
              )}
            </div>

            <h1 className="font-display mt-2 text-3xl sm:text-4xl font-semibold text-[#1A1617] leading-tight">
              {title}
            </h1>

            {reviews.length > 0 && (
              <a
                href="#reviews"
                className="mt-2.5 inline-flex items-center gap-2 text-xs sm:text-sm text-[#6C6064] hover:text-[#EC0D68]"
              >
                <Stars
                  rating={getAverageRating(reviews)}
                  label={t.reviews.averageLabel(getAverageRating(reviews).toFixed(1))}
                />
                <span className="underline">{t.reviews.count(reviews.length)}</span>
              </a>
            )}

            <div className="mt-3 flex items-center gap-3">
              <span className="text-2xl font-bold text-[#EC0D68]">
                {formatPrice(effectivePrice, locale)}
              </span>
              {hasSale && (
                <span className="text-base text-[#6C6064] line-through">
                  {formatPrice(product.price, locale)}
                </span>
              )}
            </div>
          </div>

          {description && (
            <p className="text-sm sm:text-base text-[#52464A] leading-relaxed">
              {description}
            </p>
          )}

          {/* Color Selector */}
          {product.colors && product.colors.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <p className="text-xs font-semibold text-[#1A1617]">
                {t.product.selectColor}:{" "}
                <span className="text-[#EC0D68]">
                  {selectedColor
                    ? locale === "ar"
                      ? selectedColor.name_ar
                      : selectedColor.name_en
                    : ""}
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                {product.colors.map((c, i) => {
                  const active = selectedColor?.hex === c.hex;
                  return (
                    <button
                      key={`${c.hex}-${i}`}
                      type="button"
                      onClick={() => setSelectedColor(c)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium transition-all cursor-pointer ${
                        active
                          ? "border-[#EC0D68] bg-[#FBF1F0] text-[#1A1617]"
                          : "border-[#EDD8D7] bg-white text-[#6C6064] hover:border-[#1A1617]"
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{locale === "ar" ? c.name_ar : c.name_en}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-3 pt-2">
            {outOfStock ? (
              <button
                type="button"
                disabled
                className="w-full py-4 rounded-full bg-neutral-300 text-neutral-600 text-sm font-bold cursor-not-allowed"
              >
                {t.product.outOfStockBtn}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleAdd}
                  className="w-full py-4 rounded-full bg-[#1A1617] hover:bg-[#EC0D68] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#1A1617]/15 cursor-pointer"
                >
                  {justAdded ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{t.product.addedToCart}</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>{t.product.addToCart}</span>
                    </>
                  )}
                </button>

                {cleanWhatsapp && (
                  <a
                    href={`https://wa.me/${cleanWhatsapp}?text=${whatsappText}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3.5 rounded-full border border-[#EDD8D7] bg-[#FBF1F0] hover:border-[#EC0D68] text-[#1A1617] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 text-[#EC0D68]" />
                    <span>{t.product.orderWhatsapp}</span>
                  </a>
                )}
              </>
            )}

            <button
              type="button"
              onClick={handleShare}
              className="w-full py-3.5 rounded-full border border-[#EDD8D7] bg-white hover:border-[#EC0D68] text-[#1A1617] text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {linkCopied ? (
                <Check className="w-4 h-4 text-[#EC0D68]" />
              ) : (
                <Share2 className="w-4 h-4 text-[#EC0D68]" />
              )}
              <span>{linkCopied ? t.product.linkCopied : t.product.share}</span>
            </button>

            {manualLink && (
              <div role="alert" className="text-center text-xs text-[#6C6064] space-y-1">
                <p>{t.product.copyFailed}</p>
                <p dir="ltr" className="break-all select-all">{manualLink}</p>
              </div>
            )}
          </div>

          {/* Specs & Shipping Note */}
          <div className="pt-5 border-t border-[#EDD8D7] space-y-3 text-xs sm:text-sm text-[#52464A]">
            {product.dimensions && (
              <div className="flex items-center gap-2.5">
                <Ruler className="w-4 h-4 text-[#EC0D68] shrink-0" />
                <span>
                  <strong className="text-[#1A1617]">
                    {t.product.dimensions}:
                  </strong>{" "}
                  {product.dimensions}
                </span>
              </div>
            )}
            {product.material && (
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-[#EC0D68] shrink-0" />
                <span>
                  <strong className="text-[#1A1617]">
                    {t.product.material}:
                  </strong>{" "}
                  {product.material}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-[#EC0D68] shrink-0" />
              <span>
                {getCoverageText(governorates, locale)} — {t.product.shippingInfo}
              </span>
            </div>
          </div>
        </div>
      </div>

      <ProductReviews
        productId={product.id}
        reviews={reviews}
        reviewOrder={reviewOrder}
      />

      {/* Related Bags */}
      {related.length > 0 && (
        <section className="mt-20 pt-12 border-t border-[#EDD8D7]">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1A1617] mb-7">
            {t.product.relatedTitle}
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
