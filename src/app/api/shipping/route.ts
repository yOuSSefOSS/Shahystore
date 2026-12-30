import { NextResponse } from "next/server";
import { getGovernorates } from "@/lib/store-data";

export const dynamic = "force-dynamic";

/** Places the store currently delivers to, for the storefront and checkout. */
export async function GET() {
  try {
    const governorates = await getGovernorates();
    return NextResponse.json({ governorates: governorates.filter((g) => g.active) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load shipping zones" },
      { status: 500 }
    );
  }
}
