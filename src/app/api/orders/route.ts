import { after, NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { dict } from "@/lib/i18n";
import { notifyNewOrder } from "@/lib/order-alerts";
import {
  createOrder,
  deleteOrder,
  getGovernorates,
  getOrders,
  getProductById,
  getStoreSettings,
  updateOrderStatus,
} from "@/lib/store-data";
import { getShippingFee } from "@/lib/shipping";
import { isValidWhatsAppPhone } from "@/lib/whatsapp";
import { Locale, OrderItem, OrderStatus, PaymentMethod } from "@/lib/types";

// Leaves the order alert time for two tries and the wait between them
export const maxDuration = 60;

const MAX_ORDER_ITEMS = 50;
const MAX_QTY_PER_ITEM = 10;
const SAFE_RECEIPT_URL =
  /^(\/api\/media\?pathname=receipts(%2F|\/)[a-zA-Z0-9._-]+|\/uploads\/receipts\/[a-zA-Z0-9._-]+)$/;

/** Trims and caps text without leaving half of an emoji, which breaks WhatsApp links. */
function cleanText(value: unknown, maxLength: number): string {
  return String(value || "")
    .trim()
    .slice(0, maxLength)
    .replace(/\p{Surrogate}/gu, "");
}

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const orders = await getOrders();
    return NextResponse.json({ orders });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load orders" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const customer_name = cleanText(body.customer_name, 120);
    const customer_phone = cleanText(body.customer_phone, 30);
    const governorate_code = String(body.governorate_code || "").trim().toUpperCase();
    const city = cleanText(body.city, 120);
    const address = cleanText(body.address, 500);
    const notes = cleanText(body.notes, 500);
    const payment_method: PaymentMethod =
      body.payment_method === "instapay" ? "instapay" : "cod";
    const locale: Locale = body.locale === "ar" ? "ar" : "en";
    const rawItems: unknown[] = Array.isArray(body.items) ? body.items : [];

    if (!customer_name || !customer_phone || !governorate_code || !city || !address) {
      return NextResponse.json(
        { error: "Please complete all required delivery fields" },
        { status: 400 }
      );
    }
    // The team confirms every order on WhatsApp, so the number has to be reachable.
    if (!isValidWhatsAppPhone(customer_phone)) {
      return NextResponse.json(
        { error: dict[locale].checkout.invalidPhone },
        { status: 400 }
      );
    }
    if (rawItems.length === 0) {
      return NextResponse.json(
        { error: "Your shopping bag is empty" },
        { status: 400 }
      );
    }
    if (rawItems.length > MAX_ORDER_ITEMS) {
      return NextResponse.json(
        { error: "Too many items in one order" },
        { status: 400 }
      );
    }

    // Re-read every product from the database so prices, names, and stock
    // status can NEVER be forged by the client.
    const verifiedItems: OrderItem[] = [];
    for (const raw of rawItems) {
      if (!raw || typeof raw !== "object") {
        return NextResponse.json({ error: "Invalid order item" }, { status: 400 });
      }
      const entry = raw as Record<string, unknown>;
      const productId = String(entry.productId || "").trim();
      const qtyRaw = Number(entry.quantity);
      const quantity = Number.isFinite(qtyRaw)
        ? Math.min(MAX_QTY_PER_ITEM, Math.max(1, Math.floor(qtyRaw)))
        : 1;

      if (!productId) {
        return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
      }

      const product = await getProductById(productId);
      if (!product) {
        return NextResponse.json(
          { error: "One or more items in your bag are no longer available." },
          { status: 400 }
        );
      }
      if (product.is_out_of_stock) {
        return NextResponse.json(
          { error: `Sorry, "${product.name_en || product.name_ar}" is currently out of stock.` },
          { status: 409 }
        );
      }

      const hasValidSale =
        product.sale_price !== null &&
        product.sale_price > 0 &&
        product.sale_price < product.price;
      const authoritativePrice = hasValidSale ? product.sale_price! : product.price;

      const requestedHex =
        typeof entry.color_hex === "string" ? entry.color_hex.trim() : "";
      const matchedColor = requestedHex
        ? product.colors.find(
            (c) => c.hex.toLowerCase() === requestedHex.toLowerCase()
          )
        : undefined;

      verifiedItems.push({
        productId: product.id,
        name_ar: product.name_ar,
        name_en: product.name_en,
        price: authoritativePrice,
        quantity,
        color_ar: matchedColor?.name_ar,
        color_en: matchedColor?.name_en,
        color_hex: matchedColor?.hex,
        image: product.images?.[0],
      });
    }

    const subtotal = verifiedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    const [settings, governorates] = await Promise.all([
      getStoreSettings(),
      getGovernorates(),
    ]);
    const governorate = governorates.find((g) => g.code === governorate_code);
    const shipping_fee = getShippingFee(
      subtotal,
      settings.free_shipping_threshold,
      governorate
    );
    if (!governorate || shipping_fee === null) {
      return NextResponse.json(
        {
          code: "invalid_governorate",
          error: "We don't deliver to this governorate yet.",
        },
        { status: 400 }
      );
    }
    const total = subtotal + shipping_fee;

    const rawReceiptUrl = String(body.instapay_receipt_url || "").trim();
    const safeReceiptUrl =
      payment_method === "instapay" && SAFE_RECEIPT_URL.test(rawReceiptUrl)
        ? rawReceiptUrl
        : "";

    const order = await createOrder({
      customer_name,
      customer_phone,
      governorate: locale === "ar" ? governorate.name_ar : governorate.name_en,
      governorate_code: governorate.code,
      city,
      address,
      notes,
      payment_method,
      instapay_reference:
        payment_method === "instapay"
          ? cleanText(body.instapay_reference, 120)
          : "",
      instapay_receipt_url: safeReceiptUrl,
      items: verifiedItems,
      subtotal,
      shipping_fee,
      total,
      locale,
    });

    // Runs once the customer has their answer, so Telegram can't slow checkout down
    after(() => notifyNewOrder(order));

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create order" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const id = String(body.id || "");
    const status = String(body.status || "") as OrderStatus;
    const validStatuses: OrderStatus[] = [
      "new",
      "confirmed",
      "shipped",
      "delivered",
      "cancelled",
    ];
    if (!id || !validStatuses.includes(status)) {
      return NextResponse.json({ error: "Invalid order update" }, { status: 400 });
    }
    const order = await updateOrderStatus(id, status);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update order" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    let id = req.nextUrl.searchParams.get("id") || "";
    if (!id) {
      const body = await req.json().catch(() => null);
      id = typeof body?.id === "string" ? body.id : "";
    }
    id = id.trim();
    if (!id) {
      return NextResponse.json({ error: "Order ID is required" }, { status: 400 });
    }
    const deleted = await deleteOrder(id);
    if (!deleted) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete order" },
      { status: 500 }
    );
  }
}
