"use client";

import React from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useStore } from "./StoreProvider";
import { dict, formatPrice } from "@/lib/i18n";
import { isFreeShipping } from "@/lib/shipping";

export function CartDrawer() {
  const {
    locale,
    cart,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    updateQuantity,
    removeFromCart,
    settings,
  } = useStore();
  const t = dict[locale];

  if (!isCartOpen) return null;

  const freeThreshold = settings.free_shipping_threshold;
  const freeShipping = isFreeShipping(cartSubtotal, freeThreshold);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-[#1A1617]/45 backdrop-blur-xs"
        onClick={() => setIsCartOpen(false)}
      />

      {/* Panel */}
      <aside className="relative z-10 w-full max-w-md h-full bg-[#FFFDFC] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#EDD8D7] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#EC0D68]" strokeWidth={1.75} />
            <h2 className="font-display text-xl font-semibold text-[#1A1617]">
              {t.cart.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="p-1.5 rounded-full hover:bg-[#F6E2E1]/60 text-[#1A1617] cursor-pointer"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-16 h-16 rounded-full bg-[#F6E2E1]/70 flex items-center justify-center mb-4">
                <ShoppingBag className="w-7 h-7 text-[#EC0D68]" strokeWidth={1.5} />
              </div>
              <p className="text-base font-semibold text-[#1A1617]">
                {t.cart.empty}
              </p>
              <p className="text-sm text-[#6C6064] mt-1 max-w-xs">
                {t.cart.emptySub}
              </p>
              <Link
                href="/shop"
                onClick={() => setIsCartOpen(false)}
                className="mt-6 px-6 py-2.5 rounded-full bg-[#1A1617] text-white text-sm font-medium hover:bg-[#EC0D68] transition-colors"
              >
                {t.cart.browseShop}
              </Link>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.key}
                className="flex gap-4 p-3 rounded-2xl bg-[#FBF1F0]/60 border border-[#EDD8D7]/60"
              >
                <div className="w-20 h-24 rounded-xl overflow-hidden bg-[#F6E2E1] shrink-0 flex items-center justify-center">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={locale === "ar" ? item.name_ar : item.name_en}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src="/brand/shahy-logo-mark.svg"
                      alt="Shahy"
                      className="w-9 h-9 opacity-45"
                    />
                  )}
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#1A1617] truncate">
                        {locale === "ar" ? item.name_ar : item.name_en}
                      </h3>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.key)}
                        className="text-[#6C6064] hover:text-[#EC0D68] p-0.5 cursor-pointer"
                        aria-label={t.cart.remove}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    {item.color && (
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ backgroundColor: item.color.hex }}
                        />
                        <span className="text-xs text-[#6C6064]">
                          {locale === "ar"
                            ? item.color.name_ar
                            : item.color.name_en}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <span className="text-sm font-bold text-[#EC0D68]">
                      {formatPrice(item.price * item.quantity, locale)}
                    </span>
                    <div className="inline-flex items-center rounded-full border border-[#EDD8D7] bg-white">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.key, item.quantity - 1)
                        }
                        className="p-1.5 hover:text-[#EC0D68] cursor-pointer"
                        aria-label="Decrease"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.key, item.quantity + 1)
                        }
                        className="p-1.5 hover:text-[#EC0D68] cursor-pointer"
                        aria-label="Increase"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Summary */}
        {cart.length > 0 && (
          <div className="p-6 border-t border-[#EDD8D7] bg-[#FBF1F0]/50 space-y-3">
            {freeThreshold !== null && freeThreshold > 0 && (
              <p
                className={`text-xs font-bold ${
                  freeShipping ? "text-[#EC0D68]" : "text-[#6C6064]"
                }`}
              >
                {freeShipping
                  ? t.cart.freeShippingUnlocked
                  : t.cart.freeShippingProgress(
                      formatPrice(freeThreshold - cartSubtotal, locale)
                    )}
              </p>
            )}
            <div className="flex items-center justify-between text-sm text-[#6C6064]">
              <span>{t.cart.subtotal}</span>
              <span className="font-medium text-[#1A1617]">
                {formatPrice(cartSubtotal, locale)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm text-[#6C6064]">
              <span>{t.cart.shipping}</span>
              <span className="font-medium text-[#1A1617]">
                {freeShipping ? t.cart.freeShipping : t.cart.calculatedAtCheckout}
              </span>
            </div>
            <div className="pt-2 border-t border-[#EDD8D7] flex items-center justify-between text-base font-bold text-[#1A1617]">
              <span>{t.cart.total}</span>
              <span className="text-[#EC0D68]">
                {formatPrice(cartSubtotal, locale)}
              </span>
            </div>

            <Link
              href="/checkout"
              onClick={() => setIsCartOpen(false)}
              className="mt-2 w-full py-3.5 rounded-full bg-[#EC0D68] text-white text-sm font-semibold flex items-center justify-center hover:bg-[#C90856] transition-colors shadow-md shadow-[#EC0D68]/20"
            >
              {t.cart.checkout}
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
