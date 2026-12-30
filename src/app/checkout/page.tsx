"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Banknote,
  CheckCircle2,
  Copy,
  Loader2,
  MessageCircle,
  Smartphone,
  Upload,
} from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { dict, formatPrice } from "@/lib/i18n";
import {
  formatOrderLocation,
  formatZoneLabel,
  getShippingFee,
  groupByZone,
} from "@/lib/shipping";
import { Order, PaymentMethod } from "@/lib/types";
import {
  buildCustomerOrderWhatsAppUrl,
  isValidWhatsAppPhone,
} from "@/lib/whatsapp";

const LAST_ORDER_KEY = "shahy_last_order_v1";
/** Set when this tab itself went to WhatsApp, so the bag is emptied on return. */
const LEFT_FOR_WHATSAPP_KEY = "shahy_left_for_whatsapp";

/** Keeps the finished order for this tab, so coming back from WhatsApp still shows it. */
function rememberOrder(order: Order | null) {
  try {
    if (order) sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order));
    else sessionStorage.removeItem(LAST_ORDER_KEY);
  } catch {
    // ignore storage errors
  }
}

function openWhatsApp(url: string) {
  const win = window.open(url, "_blank");
  if (win) win.opener = null;
  else {
    // Popup blocked: use this tab instead. The order is restored on return.
    try {
      sessionStorage.setItem(LEFT_FOR_WHATSAPP_KEY, "1");
    } catch {
      // ignore storage errors
    }
    window.location.assign(url);
  }
}

export default function CheckoutPage() {
  const { locale, cart, cartSubtotal, clearCart, settings, showToast, governorates, refreshGovernorates } =
    useStore();
  const t = dict[locale];

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [governorateCode, setGovernorateCode] = useState(
    governorates[0]?.code ?? ""
  );
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [instapayReference, setInstapayReference] = useState("");
  const [instapayReceiptUrl, setInstapayReceiptUrl] = useState("");
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(LAST_ORDER_KEY);
      if (saved) setCompletedOrder(JSON.parse(saved));
      if (sessionStorage.getItem(LEFT_FOR_WHATSAPP_KEY)) {
        sessionStorage.removeItem(LEFT_FOR_WHATSAPP_KEY);
        clearCart();
      }
    } catch {
      // ignore storage errors
    }
  }, [clearCart]);

  // A restored order gives way once the customer starts a new bag.
  const showCompleted = completedOrder !== null && cart.length === 0;

  // The submit button sits at the bottom of the form on phones; bring the
  // WhatsApp step into view instead of leaving the customer at the footer.
  useEffect(() => {
    if (showCompleted) window.scrollTo({ top: 0, behavior: "instant" });
  }, [showCompleted]);

  const freeThreshold = settings.free_shipping_threshold;
  const selectedGov = governorates.find((g) => g.code === governorateCode);
  const shippingFee = getShippingFee(cartSubtotal, freeThreshold, selectedGov);
  const total = cartSubtotal + (shippingFee ?? 0);

  // Fees and coverage may have changed since the site was first opened.
  useEffect(() => {
    refreshGovernorates();
  }, [refreshGovernorates]);

  const handleReceiptUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReceipt(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "receipts");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setInstapayReceiptUrl(data.url);
      showToast(t.checkout.receiptUploaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleCopyHandle = () => {
    if (!settings.instapay_handle) return;
    navigator.clipboard?.writeText(settings.instapay_handle);
    showToast(locale === "ar" ? "تم نسخ عنوان إنستاباي" : "InstaPay handle copied");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!isValidWhatsAppPhone(customerPhone)) {
      setError(t.checkout.invalidPhone);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName,
          customer_phone: customerPhone,
          governorate_code: governorateCode,
          city,
          locale,
          address,
          notes,
          payment_method: paymentMethod,
          instapay_reference:
            paymentMethod === "instapay" ? instapayReference : "",
          instapay_receipt_url:
            paymentMethod === "instapay" ? instapayReceiptUrl : "",
          items: cart.map((i) => ({
            productId: i.productId,
            name_ar: i.name_ar,
            name_en: i.name_en,
            price: i.price,
            quantity: i.quantity,
            color_ar: i.color?.name_ar,
            color_en: i.color?.name_en,
            color_hex: i.color?.hex,
            image: i.image,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "invalid_governorate") {
          await refreshGovernorates();
          throw new Error(t.checkout.governorateUnavailable);
        }
        throw new Error(data.error || "Order failed");
      }
      setCompletedOrder(data.order);
      rememberOrder(data.order);
      clearCart();
      const url = buildCustomerOrderWhatsAppUrl(
        settings.whatsapp_number,
        data.order,
        locale
      );
      if (url) openWhatsApp(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Order failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (showCompleted) {
    const waUrl = buildCustomerOrderWhatsAppUrl(
      settings.whatsapp_number,
      completedOrder,
      locale
    );

    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-6">
        <div className="w-20 h-20 rounded-full bg-[#F6E2E1] text-[#EC0D68] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-10 h-10" strokeWidth={1.75} />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1A1617]">
            {t.checkout.successTitle}
          </h1>
          {!waUrl && (
            <p className="text-sm text-[#6C6064]">{t.checkout.successSub}</p>
          )}
        </div>

        {waUrl && (
          <div className="rounded-2xl bg-[#E9FBF0] border border-[#25D366]/40 p-6 space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-[#1A1617]">
                {t.checkout.whatsappStepTitle}
              </h2>
              <p className="text-sm text-[#52464A]">
                {t.checkout.whatsappStepSub}
              </p>
            </div>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full px-6 py-3.5 rounded-full bg-[#25D366] text-[#1A1617] text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[#1EBE5D] transition-colors shadow-sm"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t.checkout.confirmWhatsapp}</span>
            </a>
          </div>
        )}

        <div className="rounded-2xl bg-[#FBF1F0] border border-[#EDD8D7] p-6 space-y-3 text-start">
          <div className="text-center space-y-1 pb-3 border-b border-[#EDD8D7]">
            <p className="text-xs uppercase tracking-widest text-[#6C6064]">
              {t.checkout.orderNumber}
            </p>
            <p dir="ltr" className="text-xl font-extrabold text-[#EC0D68]">
              {completedOrder.order_number}
            </p>
          </div>

          <div className="space-y-1.5 text-xs sm:text-sm">
            {completedOrder.items.map((item, idx) => (
              <div
                key={`${item.productId}-${idx}`}
                className="flex justify-between gap-3 text-[#1A1617]"
              >
                <span>
                  {locale === "ar"
                    ? item.name_ar || item.name_en
                    : item.name_en || item.name_ar}{" "}
                  × {item.quantity}
                  {(locale === "ar" ? item.color_ar : item.color_en)
                    ? ` (${locale === "ar" ? item.color_ar : item.color_en})`
                    : ""}
                </span>
                <span className="font-semibold shrink-0">
                  {formatPrice(item.price * item.quantity, locale)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[#EDD8D7] flex justify-between text-xs text-[#6C6064]">
            <span>{t.cart.shipping}</span>
            <span className="font-semibold text-[#1A1617]">
              {completedOrder.shipping_fee > 0
                ? formatPrice(completedOrder.shipping_fee, locale)
                : t.cart.freeShipping}
            </span>
          </div>

          <div className="flex justify-between text-sm font-extrabold text-[#1A1617]">
            <span>{t.cart.total}</span>
            <span className="text-[#EC0D68]">
              {formatPrice(completedOrder.total, locale)}
            </span>
          </div>

          <div className="pt-2 border-t border-[#EDD8D7] text-xs text-[#52464A]">
            <span className="font-semibold text-[#1A1617]">
              {locale === "ar" ? "عنوان التوصيل: " : "Delivery Location: "}
            </span>
            {formatOrderLocation(completedOrder)} — {completedOrder.address}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            onClick={() => rememberOrder(null)}
            className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#1A1617] text-white text-sm font-semibold hover:bg-[#342B2D] transition-colors"
          >
            {t.checkout.backHome}
          </Link>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#1A1617]">{t.cart.empty}</h1>
        <p className="text-sm text-[#6C6064]">{t.cart.emptySub}</p>
        <Link
          href="/shop"
          className="inline-block mt-2 px-7 py-3 rounded-full bg-[#EC0D68] text-white text-sm font-semibold"
        >
          {t.cart.browseShop}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1A1617]">
          {t.checkout.title}
        </h1>
        <p className="mt-1 text-sm text-[#6C6064]">{t.checkout.subtitle}</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        {/* Left/Main Form */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-3xl bg-white border border-[#EDD8D7] p-6 sm:p-8 space-y-4 shadow-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#1A1617] mb-1.5">
                  {t.checkout.fullName} *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t.checkout.fullNamePh}
                  className="w-full px-4 py-3 rounded-xl border border-[#EDD8D7] bg-[#FFFDFC] text-sm focus:border-[#EC0D68] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1A1617] mb-1.5">
                  {t.checkout.phone} *
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={t.checkout.phonePh}
                  className="w-full px-4 py-3 rounded-xl border border-[#EDD8D7] bg-[#FFFDFC] text-sm focus:border-[#EC0D68] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="governorate"
                  className="block text-xs font-bold text-[#1A1617] mb-1.5"
                >
                  {t.checkout.governorate} *
                </label>
                <select
                  id="governorate"
                  required
                  value={selectedGov ? governorateCode : ""}
                  onChange={(e) => setGovernorateCode(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[#EDD8D7] bg-[#FFFDFC] text-sm focus:border-[#EC0D68] outline-none"
                >
                  <option value="">{t.checkout.selectGovernorate}</option>
                  {groupByZone(governorates).map(([zone, govs]) => (
                    <optgroup key={zone} label={formatZoneLabel(zone, locale)}>
                      {govs.map((g) => (
                        <option key={g.code} value={g.code}>
                          {locale === "ar" ? g.name_ar : g.name_en} —{" "}
                          {formatPrice(g.fee, locale)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                {selectedGov && (locale === "ar" ? selectedGov.eta_ar : selectedGov.eta_en) && (
                  <p className="mt-1.5 text-xs font-semibold text-[#EC0D68]">
                    {t.checkout.eta(
                      locale === "ar" ? selectedGov.eta_ar : selectedGov.eta_en
                    )}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="city"
                  className="block text-xs font-bold text-[#1A1617] mb-1.5"
                >
                  {t.checkout.city} *
                </label>
                <input
                  id="city"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  autoComplete="address-level2"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[#EDD8D7] bg-[#FFFDFC] text-sm focus:border-[#EC0D68] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1A1617] mb-1.5">
                {t.checkout.address} *
              </label>
              <textarea
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t.checkout.addressPh}
                className="w-full px-4 py-3 rounded-xl border border-[#EDD8D7] bg-[#FFFDFC] text-sm focus:border-[#EC0D68] outline-none resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1A1617] mb-1.5">
                {t.checkout.notes}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.checkout.notesPh}
                className="w-full px-4 py-3 rounded-xl border border-[#EDD8D7] bg-[#FFFDFC] text-sm focus:border-[#EC0D68] outline-none"
              />
            </div>
          </div>

          {/* Payment Method: Cash on Delivery & InstaPay */}
          <div className="rounded-3xl bg-white border border-[#EDD8D7] p-6 sm:p-8 space-y-4 shadow-xs">
            <h2 className="text-base font-bold text-[#1A1617]">
              {t.checkout.paymentTitle}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Cash on Delivery */}
              <button
                type="button"
                onClick={() => setPaymentMethod("cod")}
                className={`p-4 rounded-2xl border-2 text-start transition-all cursor-pointer ${
                  paymentMethod === "cod"
                    ? "border-[#EC0D68] bg-[#FBF1F0]"
                    : "border-[#EDD8D7] bg-white hover:border-[#1A1617]/40"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Banknote className="w-5 h-5 text-[#EC0D68]" />
                  <span className="text-sm font-bold text-[#1A1617]">
                    {t.checkout.cod}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#6C6064]">
                  {t.checkout.codDesc}
                </p>
              </button>

              {/* InstaPay */}
              <button
                type="button"
                onClick={() => setPaymentMethod("instapay")}
                className={`p-4 rounded-2xl border-2 text-start transition-all cursor-pointer ${
                  paymentMethod === "instapay"
                    ? "border-[#EC0D68] bg-[#FBF1F0]"
                    : "border-[#EDD8D7] bg-white hover:border-[#1A1617]/40"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Smartphone className="w-5 h-5 text-[#EC0D68]" />
                  <span className="text-sm font-bold text-[#1A1617]">
                    {t.checkout.instapay}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#6C6064]">
                  {t.checkout.instapayDesc}
                </p>
              </button>
            </div>

            {/* InstaPay Details Box */}
            {paymentMethod === "instapay" && (
              <div className="mt-4 rounded-2xl bg-[#FBF1F0] border border-[#EC0D68]/30 p-5 space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#EC0D68]">
                  {t.checkout.instapayBoxTitle}
                </p>

                {settings.instapay_handle ? (
                  <div className="space-y-2 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl px-4 py-3 border border-[#EDD8D7]">
                      <div>
                        <span className="text-xs text-[#6C6064] block">
                          {t.checkout.instapayHandleLabel}
                        </span>
                        <span
                          dir="ltr"
                          className="font-bold text-[#1A1617] text-base"
                        >
                          {settings.instapay_handle}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyHandle}
                        className="px-3 py-1.5 rounded-full bg-[#F6E2E1] text-[#EC0D68] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#EC0D68] hover:text-white transition-colors cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{locale === "ar" ? "نسخ" : "Copy"}</span>
                      </button>
                    </div>
                    {settings.instapay_name && (
                      <p className="text-xs text-[#52464A]">
                        <strong>{t.checkout.instapayNameLabel}</strong>{" "}
                        {settings.instapay_name}
                      </p>
                    )}
                    {(locale === "ar"
                      ? settings.instapay_instructions_ar
                      : settings.instapay_instructions_en) && (
                      <p className="text-xs text-[#52464A]">
                        {locale === "ar"
                          ? settings.instapay_instructions_ar
                          : settings.instapay_instructions_en}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#52464A]">
                    {t.checkout.instapayNotConfigured}
                  </p>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#1A1617] mb-1">
                    {t.checkout.instapayRefLabel}
                  </label>
                  <input
                    type="text"
                    value={instapayReference}
                    onChange={(e) => setInstapayReference(e.target.value)}
                    placeholder={t.checkout.instapayRefPh}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] bg-white text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1A1617] mb-1.5">
                    {t.checkout.instapayReceiptLabel}
                  </label>
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-dashed border-[#EC0D68]/50 text-xs font-semibold text-[#EC0D68] hover:bg-[#F6E2E1]/40 cursor-pointer">
                    {uploadingReceipt ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>
                      {instapayReceiptUrl
                        ? t.checkout.receiptUploaded
                        : t.checkout.uploadReceipt}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleReceiptUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
        </div>

        {/* Right/Order Summary */}
        <div className="lg:col-span-5 rounded-3xl bg-[#FBF1F0] border border-[#EDD8D7] p-6 sm:p-8 space-y-5 lg:sticky lg:top-20">
          <h2 className="text-base font-bold text-[#1A1617]">
            {t.checkout.summaryTitle}
          </h2>

          <div className="space-y-3 max-h-72 overflow-y-auto pe-1">
            {cart.map((item) => (
              <div key={item.key} className="flex items-center gap-3">
                <div className="w-14 h-16 rounded-xl overflow-hidden bg-[#F6E2E1] shrink-0 flex items-center justify-center">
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
                      className="w-7 h-7 opacity-40"
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#1A1617] truncate">
                    {locale === "ar" ? item.name_ar : item.name_en}
                  </p>
                  <p className="text-xs text-[#6C6064]">
                    × {item.quantity}
                    {item.color
                      ? ` • ${
                          locale === "ar"
                            ? item.color.name_ar
                            : item.color.name_en
                        }`
                      : ""}
                  </p>
                </div>
                <span className="text-sm font-bold text-[#1A1617]">
                  {formatPrice(item.price * item.quantity, locale)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#EDD8D7] space-y-2 text-sm">
            <div className="flex justify-between text-[#6C6064]">
              <span>{t.cart.subtotal}</span>
              <span className="font-semibold text-[#1A1617]">
                {formatPrice(cartSubtotal, locale)}
              </span>
            </div>
            <div className="flex justify-between text-[#6C6064]">
              <span>
                {selectedGov
                  ? t.checkout.shippingTo(
                      locale === "ar" ? selectedGov.name_ar : selectedGov.name_en
                    )
                  : t.cart.shipping}
              </span>
              <span className="font-semibold text-[#1A1617]">
                {shippingFee === null
                  ? "—"
                  : shippingFee === 0
                  ? t.cart.freeShipping
                  : formatPrice(shippingFee, locale)}
              </span>
            </div>
            <div className="pt-2 border-t border-[#EDD8D7] flex justify-between text-base font-extrabold text-[#1A1617]">
              <span>{t.cart.total}</span>
              <span className="text-[#EC0D68]">{formatPrice(total, locale)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 rounded-full bg-[#EC0D68] hover:bg-[#C90856] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#EC0D68]/25 cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {submitting ? t.checkout.submitting : t.checkout.placeOrder}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
