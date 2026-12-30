"use client";

import React, { useEffect, useState } from "react";
import { Check, CheckCircle2, ClipboardList, Loader2, MessageCircle, Truck, XCircle } from "lucide-react";
import { LAST_ORDER_KEY, useStore } from "./StoreProvider";
import { dict, formatPrice } from "@/lib/i18n";
import { OrderStatus, TrackedOrder } from "@/lib/types";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp";

const STEPS = [
  { status: "new", icon: ClipboardList },
  { status: "confirmed", icon: Check },
  { status: "shipped", icon: Truck },
  { status: "delivered", icon: CheckCircle2 },
] as const satisfies readonly { status: OrderStatus; icon: unknown }[];

type LookupError = "invalid" | "not_found" | "too_many" | "error";

const INPUT_CLASS =
  "w-full px-4 py-3 rounded-xl border border-[#EDD8D7] bg-[#FFFDFC] text-base sm:text-sm focus:border-[#EC0D68] outline-none";

export function TrackOrderClient() {
  const { locale, settings } = useStore();
  const t = dict[locale].track;
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<LookupError | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  // Coming straight from checkout, the customer shouldn't have to retype anything.
  useEffect(() => {
    try {
      const last = JSON.parse(sessionStorage.getItem(LAST_ORDER_KEY) || "null");
      if (typeof last?.order_number === "string") setOrderNumber(last.order_number);
      if (typeof last?.customer_phone === "string") setPhone(last.customer_phone);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_number: orderNumber, phone }),
      });
      const data = await res.json();
      if (res.ok) setOrder(data.order);
      else setError(data.code in t.errors ? data.code : "error");
    } catch {
      setError("error");
    } finally {
      setLoading(false);
    }
  };

  const whatsapp = normalizeWhatsAppPhone(settings.whatsapp_number);

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1A1617]">
          {t.title}
        </h1>
        <p className="mt-3 text-sm text-[#6C6064]">{t.subtitle}</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-white border border-[#EDD8D7] p-6 sm:p-8 space-y-4 shadow-xs"
      >
        <div>
          <label htmlFor="track-number" className="block text-xs font-bold text-[#1A1617] mb-1.5">
            {t.orderNumber}
          </label>
          <input
            id="track-number"
            readOnly={loading}
            required
            dir="ltr"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={60}
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="SHY-261230-A1B2"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="track-phone" className="block text-xs font-bold text-[#1A1617] mb-1.5">
            {t.phone}
          </label>
          <input
            id="track-phone"
            readOnly={loading}
            type="tel"
            required
            dir="ltr"
            autoComplete="tel"
            maxLength={40}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01xxxxxxxxx"
            className={INPUT_CLASS}
          />
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
          >
            {t.errors[error]}
          </p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 rounded-full bg-[#EC0D68] hover:bg-[#C90856] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{loading ? t.searching : t.submit}</span>
        </button>
      </form>

      <div aria-live="polite">{order && <OrderStatusCard order={order} />}</div>

      {whatsapp && (
        <a
          href={`https://wa.me/${whatsapp}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 text-sm font-semibold text-[#1A1617] hover:text-[#EC0D68] transition-colors"
        >
          <MessageCircle className="w-4 h-4 text-[#EC0D68]" />
          <span>{t.help}</span>
        </a>
      )}
    </div>
  );
}

function OrderStatusCard({ order }: { order: TrackedOrder }) {
  const { locale } = useStore();
  const { track: t, cart } = dict[locale];
  const isAr = locale === "ar";
  const currentStep = STEPS.findIndex((s) => s.status === order.status);
  const placedOn = new Date(order.created_at).toLocaleDateString(isAr ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <section className="rounded-3xl bg-[#FBF1F0] border border-[#EDD8D7] p-6 sm:p-8 space-y-6">
      <div>
        <h2 dir="ltr" className="text-lg font-extrabold text-[#EC0D68] rtl:text-right">
          {order.order_number}
        </h2>
        <p className="text-xs text-[#6C6064]">{t.placedOn(placedOn)}</p>
      </div>

      {order.status === "cancelled" ? (
        <div className="flex items-start gap-3">
          <XCircle className="w-6 h-6 shrink-0 text-[#6C6064]" />
          <div>
            <p className="text-sm font-bold text-[#1A1617]">{t.steps.cancelled.title}</p>
            <p className="text-sm text-[#52464A]">{t.steps.cancelled.desc}</p>
          </div>
        </div>
      ) : (
        <ol>
          {STEPS.map(({ status, icon: Icon }, i) => {
            const reached = i <= currentStep;
            const isCurrent = i === currentStep;
            return (
              <li
                key={status}
                aria-current={isCurrent ? "step" : undefined}
                className="relative flex gap-4 pb-6 last:pb-0"
              >
                {i < STEPS.length - 1 && (
                  <span
                    aria-hidden
                    className={`absolute top-9 bottom-0 start-[17px] w-0.5 ${
                      i < currentStep ? "bg-[#EC0D68]" : "bg-[#EDD8D7]"
                    }`}
                  />
                )}
                <span
                  className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center border-2 ${
                    reached
                      ? "bg-[#EC0D68] border-[#EC0D68] text-white"
                      : "bg-white border-[#EDD8D7] text-[#6C6064]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="pt-1.5">
                  <p
                    className={`text-sm ${
                      isCurrent
                        ? "font-extrabold text-[#1A1617]"
                        : reached
                          ? "font-semibold text-[#1A1617]"
                          : "text-[#6C6064]"
                    }`}
                  >
                    {t.steps[status].title}
                  </p>
                  {isCurrent && (
                    <p className="mt-0.5 text-sm text-[#52464A]">{t.steps[status].desc}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div className="pt-5 border-t border-[#EDD8D7] space-y-3">
        {order.items.map((item, i) => {
          const color = isAr ? item.color_ar || item.color_en : item.color_en || item.color_ar;
          return (
            <div key={i} className="flex items-center gap-3">
              <div className="w-12 h-14 rounded-xl overflow-hidden bg-[#F6E2E1] shrink-0 flex items-center justify-center">
                <img
                  src={item.image || "/brand/shahy-logo-mark.svg"}
                  alt=""
                  className={item.image ? "w-full h-full object-cover" : "w-6 h-6 opacity-40"}
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#1A1617]">
                  {isAr ? item.name_ar || item.name_en : item.name_en || item.name_ar}
                </p>
                <p className="text-xs text-[#6C6064]">
                  × {item.quantity}
                  {color ? ` • ${color}` : ""}
                </p>
              </div>
              <span className="text-sm font-semibold text-[#1A1617] shrink-0">
                {formatPrice(item.price * item.quantity, locale)}
              </span>
            </div>
          );
        })}
        <div className="pt-3 border-t border-[#EDD8D7] flex justify-between text-xs text-[#6C6064]">
          <span>{cart.shipping}</span>
          <span className="font-semibold text-[#1A1617]">
            {order.shipping_fee > 0 ? formatPrice(order.shipping_fee, locale) : cart.freeShipping}
          </span>
        </div>
        <div className="flex justify-between text-sm font-extrabold text-[#1A1617]">
          <span>{cart.total}</span>
          <span className="text-[#EC0D68]">{formatPrice(order.total, locale)}</span>
        </div>
      </div>
    </section>
  );
}
