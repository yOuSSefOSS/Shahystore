"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PRESET_COLORS } from "@/lib/i18n";
import { Product, ProductColor } from "@/lib/types";
import { useStore } from "../StoreProvider";
import { HangingBag } from "./HangingBag";
import { useSwing } from "./useSwing";

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(hex: string, target: number, amount: number): string {
  return `rgb(${channels(hex)
    .map((c) => Math.round(c + (target - c) * amount))
    .join(",")})`;
}

/** One oversized bag. Picking a colour dyes the bag and the room around it. */
export function ColorHero({
  title,
  subtitle,
  cta,
  products,
}: {
  title: string;
  subtitle: string;
  cta: string;
  products: Product[];
}) {
  const { locale } = useStore();
  const { bind, push } = useSwing(1);

  const colors = useMemo(() => {
    const seen = new Map<string, ProductColor>();
    [...PRESET_COLORS.slice(1, 2), ...products.flatMap((p) => p.colors || [])].forEach((c) => {
      if (/^#[0-9a-f]{6}$/i.test(c.hex) && !seen.has(c.hex)) seen.set(c.hex, c);
    });
    return [...seen.values()].slice(0, 6);
  }, [products]);

  const [hex, setHex] = useState(colors[0].hex);
  const [r, g, b] = channels(hex);
  const isLight = 0.299 * r + 0.587 * g + 0.114 * b > 170;
  const room = isLight ? mix(hex, 0, 0.16) : mix(hex, 255, 0.62);

  useEffect(() => {
    const timer = window.setTimeout(() => push(0, 2.4), 200);
    return () => window.clearTimeout(timer);
  }, [push]);

  return (
    <section
      className="color-hero relative flex flex-col overflow-hidden transition-colors duration-700"
      style={{ backgroundColor: room }}
    >
      <div aria-hidden="true" className="absolute inset-x-0 top-[34px] h-[9px] bg-[#1A1617]" />
      <div className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 items-end gap-4 px-5 sm:px-6 lg:grid-cols-2 lg:items-center">
        <div
          className="flex justify-center self-start pt-[38px] lg:order-2"
          onPointerMove={(e) => push(0, -e.movementX * 0.03)}
        >
          <div ref={bind(0)} className="origin-top w-[min(56vw,28svh)] lg:w-[min(38vw,50svh)] touch-pan-y">
            <HangingBag category="mini" color={hex} className="color-bag block w-full h-auto" />
          </div>
        </div>
        <div className="pb-8 lg:pb-0">
          <h1 className="font-display text-[clamp(2.3rem,5vw,4.6rem)] leading-[1.16] text-[#1A1617] text-balance">
            {title}
          </h1>
          <p className="mt-4 max-w-md text-[15px] sm:text-base leading-relaxed text-[#1A1617]/80">{subtitle}</p>
          <div className="mt-6 flex flex-wrap gap-3" role="group" aria-label={locale === "ar" ? "اللون" : "Color"}>
            {colors.map((c) => (
              <button
                key={c.hex}
                type="button"
                aria-pressed={c.hex === hex}
                aria-label={locale === "ar" ? c.name_ar : c.name_en}
                onClick={() => {
                  setHex(c.hex);
                  push(0, 2.6);
                }}
                className={`h-11 w-11 cursor-pointer rounded-full border-2 border-white ring-offset-2 ring-offset-transparent ${
                  c.hex === hex ? "ring-2 ring-[#1A1617]" : ""
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
          <Link
            href="/shop"
            className="mt-7 inline-flex rounded-full bg-[#1A1617] px-9 py-4 text-[15px] font-semibold text-white hover:bg-[#C90856]"
          >
            {cta}
          </Link>
        </div>
      </div>
    </section>
  );
}
