import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { createProduct, getProducts } from "@/lib/store-data";
import { CategoryId, ProductColor } from "@/lib/types";

export async function GET() {
  try {
    const products = await getProducts();
    return NextResponse.json({ products });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load products" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const name_ar = String(body.name_ar || "").trim();
    const name_en = String(body.name_en || "").trim();
    const price = Number(body.price);

    if (!name_ar && !name_en) {
      return NextResponse.json(
        { error: "Product name is required" },
        { status: 400 }
      );
    }
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { error: "Valid price is required" },
        { status: 400 }
      );
    }

    const salePriceRaw =
      body.sale_price !== undefined &&
      body.sale_price !== null &&
      body.sale_price !== ""
        ? Number(body.sale_price)
        : null;

    const product = await createProduct({
      name_ar: name_ar || name_en,
      name_en: name_en || name_ar,
      description_ar: String(body.description_ar || "").trim(),
      description_en: String(body.description_en || "").trim(),
      price,
      sale_price:
        salePriceRaw !== null && Number.isFinite(salePriceRaw) && salePriceRaw > 0
          ? salePriceRaw
          : null,
      category: (body.category || "tote") as CategoryId,
      colors: Array.isArray(body.colors) ? (body.colors as ProductColor[]) : [],
      images: Array.isArray(body.images)
        ? body.images.filter((x: unknown) => typeof x === "string" && x.length > 0)
        : [],
      is_out_of_stock: Boolean(body.is_out_of_stock),
      is_featured: Boolean(body.is_featured),
      is_new: Boolean(body.is_new),
      dimensions: String(body.dimensions || "").trim(),
      material: String(body.material || "").trim(),
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create product" },
      { status: 500 }
    );
  }
}
