import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  createOrder,
  getOrders,
  getStoreSettings,
  updateOrderStatus,
} from "@/lib/store-data";
import { OrderItem, OrderStatus, PaymentMethod } from "@/lib/types";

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
    const customer_name = String(body.customer_name || "").trim();
    const customer_phone = String(body.customer_phone || "").trim();
    const governorate = String(body.governorate || "").trim();
    const address = String(body.address || "").trim();
    const payment_method: PaymentMethod =
      body.payment_method === "instapay" ? "instapay" : "cod";
    const items: OrderItem[] = Array.isArray(body.items) ? body.items : [];

    if (!customer_name || !customer_phone || !governorate || !address) {
      return NextResponse.json(
        { error: "Please complete all required delivery fields" },
        { status: 400 }
      );
    }
    if (items.length === 0) {
      return NextResponse.json(
        { error: "Your shopping bag is empty" },
        { status: 400 }
      );
    }

    const subtotal = items.reduce(
      (sum, item) => sum + Number(item.price || 0) * Math.max(1, Number(item.quantity || 1)),
      0
    );
    const settings = await getStoreSettings();
    const freeThreshold = settings.free_shipping_threshold;
    const shipping_fee =
      freeThreshold && subtotal >= freeThreshold ? 0 : Number(settings.shipping_fee || 0);
    const total = subtotal + shipping_fee;

    const order = await createOrder({
      customer_name,
      customer_phone,
      governorate,
      address,
      notes: String(body.notes || "").trim(),
      payment_method,
      instapay_reference: String(body.instapay_reference || "").trim(),
      instapay_receipt_url: String(body.instapay_receipt_url || "").trim(),
      items,
      subtotal,
      shipping_fee,
      total,
    });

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
