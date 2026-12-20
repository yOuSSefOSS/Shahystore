import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  deleteProduct,
  getProductById,
  updateProduct,
} from "@/lib/store-data";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const product = await getProductById(id);
  if (!product) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ product });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  try {
    const body = await req.json();
    const updates: Record<string, unknown> = {};

    const stringFields = [
      "name_ar",
      "name_en",
      "description_ar",
      "description_en",
      "category",
      "dimensions",
      "material",
    ];
    for (const f of stringFields) {
      if (body[f] !== undefined) updates[f] = String(body[f]).trim();
    }
    if (body.price !== undefined) {
      const p = Number(body.price);
      if (Number.isFinite(p) && p >= 0) updates.price = p;
    }
    if (body.sale_price !== undefined) {
      if (body.sale_price === null || body.sale_price === "") {
        updates.sale_price = null;
      } else {
        const sp = Number(body.sale_price);
        updates.sale_price = Number.isFinite(sp) && sp > 0 ? sp : null;
      }
    }
    if (body.colors !== undefined && Array.isArray(body.colors)) {
      updates.colors = body.colors;
    }
    if (body.images !== undefined && Array.isArray(body.images)) {
      updates.images = body.images.filter(
        (x: unknown) => typeof x === "string" && x.length > 0
      );
    }
    if (body.is_out_of_stock !== undefined) {
      updates.is_out_of_stock = Boolean(body.is_out_of_stock);
    }
    if (body.is_featured !== undefined) {
      updates.is_featured = Boolean(body.is_featured);
    }
    if (body.is_new !== undefined) {
      updates.is_new = Boolean(body.is_new);
    }

    const updated = await updateProduct(id, updates);
    if (!updated) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ product: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update product" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  try {
    const ok = await deleteProduct(id);
    if (!ok) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete product" },
      { status: 500 }
    );
  }
}
