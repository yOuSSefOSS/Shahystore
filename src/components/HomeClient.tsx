"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  Gift,
  Sparkles,
  Truck,
} from "lucide-react";
import { Product } from "@/lib/types";
import { useStore } from "./StoreProvider";
import { CATEGORIES, dict } from "@/lib/i18n";
import { getCoverageText } from "@/lib/shipping";
import { ProductCard } from "./ProductCard";
import { ShahyLogo } from "./ShahyLogo";

export function HomeClient({ products }: { products: Product[] }) {
  const { locale, settings, governorates } = useStore();
  const t = dict[locale];
  const coverageText = getCoverageText(governorates, locale);
  const ArrowIcon = locale === "ar" ? ArrowLeft : ArrowRight;

  const heroTitle =
    (locale === "ar" ? settings.hero_title_ar : settings.hero_title_en) ||
    t.hero.defaultTitle;
  const heroSubtitle =
    (locale === "ar" ? settings.hero_subtitle_ar : settings.hero_subtitle_en) ||
    t.hero.defaultSubtitle;
  const storyText =
    (locale === "ar" ? settings.about_ar : settings.about_en) ||
    t.home.defaultStory;

  const featuredProducts = products.filter((p) => p.is_featured).slice(0, 8);
  const displayProducts =
    featuredProducts.length > 0 ? featuredProducts : products.slice(0, 8);

  const trustHighlights =
    locale === "ar"
      ? ["الدفع عند الاستلام", "إنستاباي", coverageText]
      : ["Cash on Delivery", "InstaPay Accepted", coverageText];

  return (
    <div className="overflow-hidden">
      {/* 1. INVITING BOUTIQUE HERO — Single clear "Shop Now" CTA */}
      <section className="relative bg-gradient-to-b from-[#F6E2E1]/90 via-[#FAF0EF] to-[#FFFDFC]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 end-0 w-[440px] h-[440px] rounded-full bg-[#EC0D68]/8 blur-3xl"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Copy Column */}
          <div className="lg:col-span-6 space-y-6 text-center lg:text-start">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/85 border border-[#EDD8D7] text-[#EC0D68] shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="eyebrow">{t.hero.eyebrow}</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-bold text-[#1A1617] leading-[1.12]">
              {heroTitle}
            </h1>

            <p className="text-[15px] sm:text-base text-[#5B4F53] leading-relaxed max-w-lg mx-auto lg:mx-0">
              {heroSubtitle}
            </p>

            {/* Single Unmistakable Primary Action */}
            <div className="pt-1 flex justify-center lg:justify-start">
              <Link
                href="/shop"
                className="group inline-flex items-center gap-3 px-9 py-4 rounded-full bg-[#EC0D68] hover:bg-[#C90856] text-white text-sm sm:text-[15px] font-semibold transition-all duration-300 shadow-lg shadow-[#EC0D68]/25 hover:shadow-xl hover:shadow-[#EC0D68]/30 hover:-translate-y-0.5"
              >
                <span>{t.hero.shopNow}</span>
                <ArrowIcon className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
              </Link>
            </div>

            {/* Instant Reassurance Strip */}
            <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 text-xs text-[#6C6064]">
              {trustHighlights.map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#EC0D68]" strokeWidth={2.25} />
                  <span>{item}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Visual Editorial Showcase */}
          <div className="lg:col-span-6">
            <div className="relative mx-auto max-w-md lg:max-w-lg">
              <div className="relative aspect-[4/4.5] rounded-[32px] overflow-hidden bg-gradient-to-br from-[#FBF1F0] via-[#F6E2E1] to-[#EED3D1] border border-white/90 shadow-2xl shadow-[#5B1230]/10">
                {settings.hero_image_url ? (
                  <img
                    src={settings.hero_image_url}
                    alt="Shahy Bags Store"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center relative">
                    <div className="absolute inset-5 rounded-[24px] border border-[#EC0D68]/15 pointer-events-none" />
                    <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-white/75 backdrop-blur-sm flex items-center justify-center shadow-inner mb-6">
                      <img
                        src="/brand/shahy-logo-mark.svg"
                        alt="Shahy Emblem"
                        className="w-24 h-24 sm:w-28 sm:h-28 drop-shadow-md"
                      />
                    </div>
                    <ShahyLogo variant="full" />
                    <p className="mt-4 eyebrow text-[#6C6064]">
                      {locale === "ar"
                        ? `مجموعة مختارة • ${coverageText}`
                        : "CURATED BOUTIQUE • EGYPT"}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED / CURATED PICKS */}
      <section id="featured" className="max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-10">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <p className="eyebrow text-[#EC0D68]">{t.home.featuredEyebrow}</p>
            <h2 className="font-display mt-1 text-2xl sm:text-3xl font-bold text-[#1A1617]">
              {t.home.featuredTitle}
            </h2>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#EC0D68] hover:text-[#1A1617] transition-colors"
          >
            <span>{t.home.viewAll}</span>
            <ArrowIcon className="w-4 h-4" />
          </Link>
        </div>

        {displayProducts.length === 0 ? (
          <div className="rounded-3xl bg-[#FBF1F0] border border-[#EDD8D7] p-12 text-center">
            <img
              src="/brand/shahy-logo-mark.svg"
              alt="Shahy"
              className="w-12 h-12 mx-auto opacity-50 mb-3"
            />
            <h3 className="font-display text-2xl font-semibold text-[#1A1617]">
              {t.home.noProductsYet}
            </h3>
            <p className="text-sm text-[#6C6064] mt-1">
              {t.home.noProductsSub}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-7">
            {displayProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* 3. SHOP BY CATEGORY (Underneath the Collection) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="mb-8">
          <p className="eyebrow text-[#EC0D68]">{t.home.categoriesEyebrow}</p>
          <h2 className="font-display mt-1 text-2xl sm:text-3xl font-bold text-[#1A1617]">
            {t.home.categoriesTitle}
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 sm:gap-4">
          {CATEGORIES.map((cat, idx) => (
            <Link
              key={cat.id}
              href={`/shop?category=${cat.id}`}
              className="group relative overflow-hidden rounded-2xl p-5 bg-[#FBF1F0]/85 border border-[#EDD8D7] hover:border-[#EC0D68] hover:bg-[#F6E2E1] hover:shadow-md hover:shadow-[#EC0D68]/8 transition-all duration-300 flex flex-col justify-between min-h-[110px]"
            >
              <span className="text-[11px] font-medium text-[#EC0D68]/70">
                0{idx + 1}
              </span>
              <div className="flex items-center justify-between gap-2 mt-4">
                <span className="text-sm sm:text-[15px] font-bold text-[#1A1617] group-hover:text-[#EC0D68] transition-colors leading-snug">
                  {locale === "ar" ? cat.ar : cat.en}
                </span>
                <ArrowIcon className="w-4 h-4 shrink-0 text-[#6C6064] group-hover:text-[#EC0D68] transition-transform duration-300 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. BRAND STORY & BOUTIQUE PROMISES */}
      <section id="story" className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="rounded-[32px] bg-[#F6E2E1]/65 border border-[#EDD8D7] p-8 sm:p-12 lg:p-16">
          <div className="max-w-2xl mx-auto text-center">
            <p className="eyebrow text-[#EC0D68]">{t.home.storyEyebrow}</p>
            <h2 className="font-display mt-2 text-2xl sm:text-4xl font-bold text-[#1A1617] leading-tight">
              {t.home.storyTitle}
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#52464A] leading-relaxed">
              {storyText}
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: Gift,
                title: t.home.promise1Title,
                desc: t.home.promise1Desc,
              },
              {
                icon: Truck,
                title: coverageText,
                desc: t.home.promise2Desc,
              },
              {
                icon: CreditCard,
                title: t.home.promise3Title,
                desc: t.home.promise3Desc,
              },
            ].map((item, i) => (
              <div
                key={i}
                className="rounded-2xl bg-[#FFFDFC]/95 p-6 border border-white text-center space-y-2.5 shadow-2xs"
              >
                <div className="w-11 h-11 rounded-full bg-[#F6E2E1] text-[#EC0D68] flex items-center justify-center mx-auto">
                  <item.icon className="w-5 h-5" strokeWidth={1.75} />
                </div>
                <h3 className="text-base font-bold text-[#1A1617]">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#6C6064] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. FINAL INVITING CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-8">
        <div className="rounded-[28px] bg-[#1A1617] text-white px-8 py-12 sm:py-16 text-center relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 start-1/2 -translate-x-1/2 w-96 h-60 rounded-full bg-[#EC0D68]/30 blur-3xl"
          />
          <div className="relative z-10 max-w-xl mx-auto space-y-4">
            <h2 className="font-display text-2xl sm:text-4xl font-bold">
              {t.home.ctaTitle}
            </h2>
            <p className="text-sm text-[#F6E2E1]/80">{t.home.ctaDesc}</p>
            <div className="pt-2">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 px-9 py-3.5 rounded-full bg-[#EC0D68] text-white text-sm font-semibold hover:bg-[#F52279] transition-colors shadow-lg shadow-[#EC0D68]/30"
              >
                <span>{t.hero.shopNow}</span>
                <ArrowIcon className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
