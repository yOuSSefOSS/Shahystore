import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getStoreSettings, updateStoreSettings } from "@/lib/store-data";

export async function GET() {
  try {
    const settings = await getStoreSettings();
    return NextResponse.json({ settings });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load settings" },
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
    const updates: Record<string, unknown> = {};
    const textKeys = [
      "instagram_url",
      "whatsapp_number",
      "phone_number",
      "email",
      "instapay_handle",
      "instapay_name",
      "instapay_instructions_ar",
      "instapay_instructions_en",
      "hero_image_url",
      "hero_title_ar",
      "hero_title_en",
      "hero_subtitle_ar",
      "hero_subtitle_en",
      "about_ar",
      "about_en",
    ];
    for (const k of textKeys) {
      if (body[k] !== undefined) updates[k] = String(body[k]).trim();
    }
    if (body.shipping_fee !== undefined) {
      const fee = Number(body.shipping_fee);
      updates.shipping_fee = Number.isFinite(fee) && fee >= 0 ? fee : 0;
    }
    if (body.free_shipping_threshold !== undefined) {
      if (
        body.free_shipping_threshold === null ||
        body.free_shipping_threshold === ""
      ) {
        updates.free_shipping_threshold = null;
      } else {
        const t = Number(body.free_shipping_threshold);
        updates.free_shipping_threshold = Number.isFinite(t) && t > 0 ? t : null;
      }
    }

    const settings = await updateStoreSettings(updates);
    return NextResponse.json({ settings });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 500 }
    );
  }
}
