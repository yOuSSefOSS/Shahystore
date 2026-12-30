import { formatPrice, getOrderStatusLabel } from "./i18n";
import { formatOrderLocation } from "./shipping";
import { Locale, Order } from "./types";

/** Arabic (٠-٩) and Persian (۰-۹) keyboard digits -> 0-9 */
export function toWesternDigits(raw: string): string {
  return String(raw || "")
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/**
 * Normalizes a phone number for https://wa.me/<digits>.
 * Handles Egyptian local numbers (e.g. "01012345678" -> "201012345678"),
 * "0020..." prefixes, spaces, dashes, and "+".
 */
export function normalizeWhatsAppPhone(raw: string): string {
  let digits = toWesternDigits(raw).replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }
  // Egyptian mobile numbers entered locally (e.g. 010/011/012/015 + 8 digits)
  if (/^01[0125]\d{8}$/.test(digits)) {
    digits = `20${digits.slice(1)}`;
  } else if (/^1[0125]\d{8}$/.test(digits)) {
    digits = `20${digits}`;
  } else if (/^2001[0125]\d{8}$/.test(digits)) {
    // "+20 010..." — country code typed without dropping the leading zero
    digits = `20${digits.slice(3)}`;
  }
  return digits;
}

/** True when the number can be opened as a WhatsApp chat (mobile, or full international). */
export function isValidWhatsAppPhone(raw: string): boolean {
  const digits = normalizeWhatsAppPhone(raw);
  if (digits.startsWith("20")) return /^201[0125]\d{8}$/.test(digits);
  return /^[1-9]\d{9,14}$/.test(digits);
}

function buildWhatsAppUrl(phone: string, lines: string[]): string {
  // Half an emoji (e.g. from a cut-off name) would make encodeURIComponent throw
  const text = lines
    .join("\n")
    .replace(
      /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,
      ""
    );
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function formatOrderItemsLines(order: Order, locale: Locale): string {
  return order.items
    .map((item, idx) => {
      const name =
        locale === "ar"
          ? item.name_ar || item.name_en
          : item.name_en || item.name_ar;
      const color =
        locale === "ar"
          ? item.color_ar || item.color_en
          : item.color_en || item.color_ar;
      const colorPart = color ? ` (${color})` : "";
      const lineTotal = formatPrice(item.price * item.quantity, locale);
      return `${idx + 1}. ${name}${colorPart} × ${item.quantity} — ${lineTotal}`;
    })
    .join("\n");
}

export function formatPaymentLabel(order: Order, locale: Locale): string {
  if (order.payment_method === "instapay") {
    return locale === "ar" ? "إنستاباي (InstaPay)" : "InstaPay";
  }
  return locale === "ar" ? "الدفع عند الاستلام" : "Cash on Delivery";
}

export function formatShippingLabel(order: Order, locale: Locale): string {
  if (order.shipping_fee > 0) {
    return formatPrice(order.shipping_fee, locale);
  }
  return locale === "ar" ? "مجاني" : "Free";
}

/**
 * Builds the WhatsApp URL for a customer to send their full order details
 * (cart items, prices, total, payment method, and delivery location) to the store.
 */
export function buildCustomerOrderWhatsAppUrl(
  storeWhatsappRaw: string,
  order: Order,
  locale: Locale
): string | null {
  if (!isValidWhatsAppPhone(storeWhatsappRaw)) return null;
  const phone = normalizeWhatsAppPhone(storeWhatsappRaw);

  const itemsText = formatOrderItemsLines(order, locale);
  const payment = formatPaymentLabel(order, locale);
  const shipping = formatShippingLabel(order, locale);
  const subtotal = formatPrice(order.subtotal, locale);
  const total = formatPrice(order.total, locale);

  const lines =
    locale === "ar"
      ? [
          `مرحباً شاهي باجز ستور!`,
          `تم تسجيل طلبي على الموقع وهذه التفاصيل الكاملة:`,
          ``,
          `رقم الطلب: ${order.order_number}`,
          `الاسم: ${order.customer_name}`,
          `رقم الموبايل: ${order.customer_phone}`,
          ``,
          `المنتجات المطلوبة:`,
          itemsText,
          ``,
          `المجموع الفرعي: ${subtotal}`,
          `الشحن: ${shipping}`,
          `الإجمالي: ${total}`,
          `طريقة الدفع: ${payment}`,
          ...(order.instapay_reference
            ? [`مرجع إنستاباي: ${order.instapay_reference}`]
            : []),
          ...(order.instapay_receipt_url
            ? [`(تم إرفاق صورة إيصال التحويل على الموقع)`]
            : []),
          ``,
          `عنوان التوصيل:`,
          `${formatOrderLocation(order)} - ${order.address}`,
          ...(order.notes ? [`ملاحظات: ${order.notes}`] : []),
        ]
      : [
          `Hi Shahy Bags Store!`,
          `I just placed an order on your website. Here are the full details:`,
          ``,
          `Order #: ${order.order_number}`,
          `Name: ${order.customer_name}`,
          `Phone: ${order.customer_phone}`,
          ``,
          `Items:`,
          itemsText,
          ``,
          `Subtotal: ${subtotal}`,
          `Shipping: ${shipping}`,
          `Total: ${total}`,
          `Payment: ${payment}`,
          ...(order.instapay_reference
            ? [`InstaPay Ref: ${order.instapay_reference}`]
            : []),
          ...(order.instapay_receipt_url
            ? [`(Transfer receipt screenshot uploaded on the website)`]
            : []),
          ``,
          `Delivery Location:`,
          `${formatOrderLocation(order)} - ${order.address}`,
          ...(order.notes ? [`Notes: ${order.notes}`] : []),
        ];

  return buildWhatsAppUrl(phone, lines);
}

/** A review link for each different bag in a delivered order, with its number filled in. */
function buildReviewLines(order: Order, locale: Locale, siteOrigin: string): string[] {
  if (order.status !== "delivered") return [];
  const bags = new Map(order.items.map((item) => [item.productId, item]));
  return [
    ``,
    locale === "ar"
      ? "يهمنا رأيك! قيّمي شنطتك وابعتي لنا صورها من هنا:"
      : "We'd love your opinion! Review your bag and add photos here:",
    ...[...bags.values()].flatMap((item) => {
      const name =
        locale === "ar"
          ? item.name_ar || item.name_en
          : item.name_en || item.name_ar;
      const url = `${siteOrigin}/product/${item.productId}?order=${order.order_number}#reviews`;
      return bags.size > 1 ? [`${name}:`, url] : [url];
    }),
  ];
}

/**
 * Builds the WhatsApp URL for the admin to message a customer directly from an order card
 * with a ready-made status update, full order items, prices, total, and delivery address.
 * Pass `{ ...order, status }` to write the message for a status the order is about to move to.
 * `siteOrigin` (e.g. "https://example.com") is where the review links point.
 */
export function buildAdminOrderWhatsAppUrl(
  order: Order,
  locale: Locale,
  siteOrigin: string
): string | null {
  const phone = normalizeWhatsAppPhone(order.customer_phone);
  if (!phone) return null;

  const statusLabel = getOrderStatusLabel(order.status, locale);
  const itemsText = formatOrderItemsLines(order, locale);
  const payment = formatPaymentLabel(order, locale);
  const shipping = formatShippingLabel(order, locale);
  const subtotal = formatPrice(order.subtotal, locale);
  const total = formatPrice(order.total, locale);

  const closingAr: Record<Order["status"], string> = {
    new: "ممكن تأكدي لنا صحة العنوان والتفاصيل عشان نبدأ نجهز طلبك؟",
    confirmed: "تم تأكيد طلبك وجاري تجهيزه للشحن!",
    shipped: "طلبك خرج للشحن دلوقتي وهيتواصل معاكي المندوب قريباً.",
    delivered: "نتمنى تكون شنطتك عجبتك! شكراً لاختيارك شاهي باجز ستور.",
    cancelled: "تم إلغاء الطلب. لو محتاجة أي مساعدة احنا موجودين دايماً.",
  };

  const closingEn: Record<Order["status"], string> = {
    new: "Could you please confirm your delivery details so we can prepare your order?",
    confirmed: "Your order is confirmed and being prepared for shipping!",
    shipped: "Your order is on the way! Our courier will contact you shortly.",
    delivered: "We hope you love your new bag! Thank you for shopping with Shahy Bags Store.",
    cancelled: "Your order has been cancelled. Let us know if you need any help!",
  };

  const lines =
    locale === "ar"
      ? [
          `مرحباً ${order.customer_name}! معاكي شاهي باجز ستور`,
          `بخصوص طلبك رقم: ${order.order_number}`,
          `حالة الطلب: ${statusLabel}`,
          ``,
          `المنتجات:`,
          itemsText,
          ``,
          `المجموع الفرعي: ${subtotal}`,
          `الشحن: ${shipping}`,
          `الإجمالي: ${total}`,
          `طريقة الدفع: ${payment}`,
          ...(order.instapay_reference
            ? [`مرجع إنستاباي: ${order.instapay_reference}`]
            : []),
          ``,
          `عنوان التوصيل: ${formatOrderLocation(order)} - ${order.address}`,
          ...(order.notes ? [`ملاحظات: ${order.notes}`] : []),
          ``,
          closingAr[order.status],
          ...buildReviewLines(order, locale, siteOrigin),
        ]
      : [
          `Hi ${order.customer_name}! This is Shahy Bags Store`,
          `Regarding your order: ${order.order_number}`,
          `Status: ${statusLabel}`,
          ``,
          `Items:`,
          itemsText,
          ``,
          `Subtotal: ${subtotal}`,
          `Shipping: ${shipping}`,
          `Total: ${total}`,
          `Payment: ${payment}`,
          ...(order.instapay_reference
            ? [`InstaPay Ref: ${order.instapay_reference}`]
            : []),
          ``,
          `Delivery Location: ${formatOrderLocation(order)} - ${order.address}`,
          ...(order.notes ? [`Notes: ${order.notes}`] : []),
          ``,
          closingEn[order.status],
          ...buildReviewLines(order, locale, siteOrigin),
        ];

  return buildWhatsAppUrl(phone, lines);
}
