import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { parseGovernorateUpdates } from "@/lib/shipping";
import { getGovernorates, updateGovernorates } from "@/lib/store-data";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json({ governorates: await getGovernorates() });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load shipping zones" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const updates = parseGovernorateUpdates(body?.updates);
  if (!updates) {
    return NextResponse.json({ error: "Invalid shipping zones" }, { status: 400 });
  }
  try {
    return NextResponse.json({ governorates: await updateGovernorates(updates) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save shipping zones" },
      { status: 500 }
    );
  }
}
