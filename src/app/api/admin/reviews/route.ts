import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  deleteReview,
  getAllReviews,
  updateReviewStatus,
} from "@/lib/reviews-data";
import { ReviewStatus } from "@/lib/types";

const STATUSES: ReviewStatus[] = ["pending", "approved", "hidden"];

function serverError(err: unknown, fallback: string) {
  return NextResponse.json(
    { error: err instanceof Error ? err.message : fallback },
    { status: 500 }
  );
}

/** Ids are made by getReviewId, so anything else can't be a review. */
function readId(value: unknown): string | null {
  return typeof value === "string" && /^[a-f0-9]{32}$/.test(value) ? value : null;
}

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json({ reviews: await getAllReviews() });
  } catch (err) {
    return serverError(err, "Failed to load reviews");
  }
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const id = readId(body?.id);
  if (!id || !STATUSES.includes(body.status)) {
    return NextResponse.json({ error: "Invalid review" }, { status: 400 });
  }
  try {
    const review = await updateReviewStatus(id, body.status);
    if (!review) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ review });
  } catch (err) {
    return serverError(err, "Failed to update review");
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const id = readId(req.nextUrl.searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "Invalid review" }, { status: 400 });
  try {
    if (!(await deleteReview(id))) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return serverError(err, "Failed to delete review");
  }
}
