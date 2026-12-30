"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { CATEGORIES } from "@/lib/i18n";
import { CategoryId } from "@/lib/types";
import { useStore } from "../StoreProvider";
import { HangingBag } from "./HangingBag";
import { useSwing } from "./useSwing";

const BAG_COLORS: Record<CategoryId, string> = {
  tote: "#1A1617",
  crossbody: "#EC0D68",
  shoulder: "#FBF3E7",
  clutch: "#6D1B30",
  mini: "#C99A6B",
  wallet: "#EC0D68",
  charms: "#EC0D68",
};

const DRAG_THRESHOLD = 6;

/** The shop rail: every category is a bag you can swing, slide along, and open. */
export function RailHero({
  title,
  subtitle,
  cta,
}: {
  title: string;
  subtitle: string;
  cta: string;
}) {
  const { locale } = useStore();
  const { bind, push, pushAll } = useSwing(CATEGORIES.length);
  const scroller = useRef<HTMLDivElement>(null);
  const lastScroll = useRef(0);
  const drag = useRef<{ x: number; start: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  // The rail rolls in once (CSS); the bags swing as it comes to a stop.
  useEffect(() => {
    lastScroll.current = scroller.current?.scrollLeft ?? 0;
    const towardStart = document.documentElement.dir === "rtl" ? -1 : 1;
    const timer = window.setTimeout(() => pushAll(1.9 * towardStart), 260);
    return () => window.clearTimeout(timer);
  }, [pushAll]);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || !scroller.current) return;
      const dx = e.clientX - d.x;
      if (Math.abs(dx) > DRAG_THRESHOLD) d.moved = true;
      if (d.moved) scroller.current.scrollLeft = d.start - dx;
    };
    const up = () => {
      suppressClick.current = Boolean(drag.current?.moved);
      drag.current = null;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  return (
    <section className="rail-hero relative flex flex-col bg-[#F9C6D3] overflow-hidden">
      <div className="relative">
        <div aria-hidden="true" className="absolute inset-x-0 top-[34px] h-[9px] bg-[#1A1617]" />
        <div
          ref={scroller}
          onScroll={(e) => {
            const x = e.currentTarget.scrollLeft;
            pushAll(-(x - lastScroll.current) * 0.022);
            lastScroll.current = x;
          }}
          onPointerDown={(e) => {
            suppressClick.current = false;
            if (e.pointerType !== "mouse" || e.button !== 0) return;
            drag.current = { x: e.clientX, start: e.currentTarget.scrollLeft, moved: false };
          }}
          onClickCapture={(e) => {
            if (!suppressClick.current) return;
            suppressClick.current = false;
            e.preventDefault();
            e.stopPropagation();
          }}
          className="rail-scroller relative overflow-x-auto overflow-y-hidden"
        >
          <nav
            aria-label={locale === "ar" ? "الأقسام" : "Categories"}
            className="rail-track flex w-max min-w-full justify-between gap-2 sm:gap-4 px-6 sm:px-10 pt-[38px] pb-4"
          >
            {CATEGORIES.map((cat, i) => (
              <Link
                key={cat.id}
                href={`/shop?category=${cat.id}`}
                draggable={false}
                ref={bind(i)}
                onPointerMove={(e) => {
                  if (e.pointerType === "mouse" && !drag.current) push(i, -e.movementX * 0.05);
                }}
                onFocus={(e) => {
                  if (e.currentTarget.matches(":focus-visible")) push(i, 1.4);
                }}
                className="rail-item group block shrink-0 origin-top select-none text-center"
              >
                <HangingBag category={cat.id} color={BAG_COLORS[cat.id]} className="block w-full h-auto" />
                <span className="mt-3 inline-block rounded-md px-2.5 py-1 text-sm sm:text-[15px] font-semibold text-[#1A1617] transition-colors group-hover:bg-[#1A1617] group-hover:text-white group-focus-visible:bg-[#1A1617] group-focus-visible:text-white">
                  {locale === "ar" ? cat.ar : cat.en}
                </span>
              </Link>
            ))}
          </nav>
        </div>
      </div>

      <div className="mt-auto w-full max-w-7xl mx-auto px-5 sm:px-6 pt-6 pb-9 lg:pb-12 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
        <h1 className="font-display text-[clamp(2.3rem,5.6vw,5rem)] leading-[1.16] text-[#1A1617] max-w-[15ch] text-balance">
          {title}
        </h1>
        <div className="lg:max-w-sm lg:pb-3">
          <p className="text-[15px] sm:text-base leading-relaxed text-[#4A2F38]">{subtitle}</p>
          <Link
            href="/shop"
            className="mt-5 inline-flex rounded-full bg-[#1A1617] px-9 py-4 text-[15px] font-semibold text-white transition-colors hover:bg-[#C90856]"
          >
            {cta}
          </Link>
        </div>
      </div>
    </section>
  );
}
