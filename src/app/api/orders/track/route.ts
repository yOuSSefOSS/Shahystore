import { NextRequest, NextResponse } from "next/server";
import { normalizeOrderNumber, reserveLookup, toTrackedOrder } from "@/lib/order-tracking";
import { getOrdersByNumber } from "@/lib/store-data";
import { isValidWhatsAppPhone, normalizeWhatsAppPhone } from "@/lib/whatsapp";

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * Public order lookup. Needs the order number and the phone it was placed with, and
 * answers a wrong number and a wrong phone identically. POST keeps both out of URLs and logs.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const orderNumber =
    typeof body?.order_number === "string"
      ? normalizeOrderNumber(body.order_number.slice(0, 60))
      : "";
  const phoneRaw = typeof body?.phone === "string" ? body.phone.slice(0, 40) : "";
  if (!orderNumber || !isValidWhatsAppPhone(phoneRaw)) {
    return NextResponse.json({ code: "invalid" }, { status: 400, headers: NO_STORE });
  }
  const phone = normalizeWhatsAppPhone(phoneRaw);

  try {
    const lookup = await reserveLookup(req, phone);
    if (!lookup.allowed) {
      return NextResponse.json(
        { code: "too_many" },
        {
          status: 429,
          headers: { ...NO_STORE, "Retry-After": String(lookup.retryAfterSeconds) },
        }
      );
    }

    // Two orders can share a number by chance; the phone decides which one is theirs.
    const order = (await getOrdersByNumber(orderNumber)).find(
      (o) => normalizeWhatsAppPhone(o.customer_phone) === phone
    );
    if (!order) {
      return NextResponse.json({ code: "not_found" }, { status: 404, headers: NO_STORE });
    }
    // The order was found: a failed refund only leaves the caps slightly stricter.
    await lookup.refund().catch((err) => {
      console.error("[track] Refund failed:", err instanceof Error ? err.message : "unknown error");
    });
    return NextResponse.json({ order: toTrackedOrder(order) }, { headers: NO_STORE });
  } catch (err) {
    console.error("[track] Lookup failed:", err instanceof Error ? err.message : "unknown error");
    return NextResponse.json({ code: "error" }, { status: 500, headers: NO_STORE });
  }
}
