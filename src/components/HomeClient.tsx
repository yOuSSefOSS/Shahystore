"use client";

import React from "react";
import Link from "next/link";
import { Product } from "@/lib/types";
import { useStore } from "./StoreProvider";
import { dict } from "@/lib/i18n";
import { getCoverageText } from "@/lib/shipping";
import { ProductCard } from "./ProductCard";
import { RailHero } from "./home/RailHero";
import { ColorHero } from "./home/ColorHero";

export function HomeClient({
  products,
  look = "rail",
}: {
  products: Product[];
  look?: "rail" | "color";
}) {
  const { locale, settings, governorates } = useStore();
  const t = dict[locale];
  const coverageText = getCoverageText(governorates, locale);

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

  // A young catalogue should still fill the row, so few bags are shown larger.
  const gridColumns =
    displayProducts.length <= 2
      ? "grid-cols-2 max-w-4xl"
      : displayProducts.length === 3
      ? "grid-cols-2 md:grid-cols-3"
      : "grid-cols-2 md:grid-cols-3 lg:grid-cols-4";

  const promises = [
    { title: t.home.promise1Title, desc: t.home.promise1Desc },
    { title: coverageText, desc: t.home.promise2Desc },
    { title: t.home.promise3Title, desc: t.home.promise3Desc },
  ];

  const heroProps = {
    title: heroTitle,
    subtitle: heroSubtitle,
    cta: t.hero.shopNow,
  };

  return (
    <div className="overflow-hidden">
      {look === "color" ? (
        <ColorHero {...heroProps} products={products} />
      ) : (
        <RailHero {...heroProps} />
      )}

      <section id="featured" className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 lg:pt-24">
        <div className="flex items-baseline justify-between gap-4 mb-8">
          <h2 className="font-display text-3xl sm:text-4xl text-[#1A1617]">
            {t.home.featuredTitle}
          </h2>
          <Link
            href="/shop"
            className="shrink-0 text-[15px] font-semibold text-[#C90856] underline underline-offset-4 decoration-2 decoration-[#F9C6D3] hover:decoration-[#C90856] transition-colors"
          >
            {t.home.viewAll}
          </Link>
        </div>

        {displayProducts.length === 0 ? (
          <div className="rounded-2xl bg-[#FBF1F0] px-6 py-16 text-center">
            <h3 className="font-display text-2xl text-[#1A1617]">{t.home.noProductsYet}</h3>
          </div>
        ) : (
          <div className={`grid gap-4 sm:gap-7 ${gridColumns}`}>
            {displayProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <section id="story" className="scroll-mt-14 max-w-7xl mx-auto px-4 sm:px-6 pt-20 lg:pt-32 pb-6">
        <div className={settings.hero_image_url ? "grid gap-10 lg:grid-cols-[5fr_7fr] lg:items-center" : ""}>
          {settings.hero_image_url && (
            <img
              src={settings.hero_image_url}
              alt=""
              loading="lazy"
              className="w-full max-h-[620px] rounded-2xl object-cover"
            />
          )}
          <div>
            <h2 className="font-display max-w-[16ch] text-[clamp(2rem,4.6vw,4rem)] leading-[1.2] text-[#1A1617] text-balance">
              {t.home.storyTitle}
            </h2>
            <p className="mt-6 max-w-[62ch] text-base sm:text-lg leading-loose text-[#52464A]">
              {storyText}
            </p>
          </div>
        </div>

        <dl className="mt-14 grid gap-8 md:grid-cols-3 md:gap-10">
          {promises.map((item) => (
            <div key={item.title} className="border-t-[3px] border-[#1A1617] pt-4">
              <dt className="text-lg font-bold text-[#1A1617]">{item.title}</dt>
              <dd className="mt-1.5 text-[15px] leading-relaxed text-[#6C6064]">{item.desc}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
