import { NextRequest, NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { isBlobConfigured } from "@/lib/firebase";
import { isReviewPhotoPublic } from "@/lib/reviews-data";

const ALLOWED_PATHNAME = /^(products|hero|receipts|reviews)\/[a-zA-Z0-9._-]+$/;
const INLINE_IMAGE_TYPES = /^image\/(jpeg|jpg|png|webp|avif)$/i;

function isValidPathname(pathname: string | null): pathname is string {
  if (!pathname) return false;
  if (/%|^https?:|\\/.test(pathname)) return false;
  if (!ALLOWED_PATHNAME.test(pathname)) return false;
  try {
    const parsed = new URL("https://blob.invalid/" + pathname);
    return decodeURIComponent(parsed.pathname) === "/" + pathname;
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  const pathname = request.nextUrl.searchParams.get("pathname");

  // Reject values fetch()/URL would rewrite so access checks match what get() reads.
  if (!isValidPathname(pathname)) {
    return NextResponse.json({ error: "Invalid pathname" }, { status: 400 });
  }

  const isPrivateReceipt = pathname.startsWith("receipts/");

  // Product & hero images are public storefront assets; InstaPay receipts are admin-only.
  if (isPrivateReceipt) {
    const isAdmin = await isAdminAuthenticated();
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  // Customer review photos become public once the review is approved.
  let isPendingReviewPhoto = false;
  const isReviewPhoto = pathname.startsWith("reviews/");
  if (isReviewPhoto) {
    const url = `/api/media?pathname=${encodeURIComponent(pathname)}`;
    isPendingReviewPhoto = !(await isReviewPhotoPublic(url).catch(() => false));
    if (isPendingReviewPhoto && !(await isAdminAuthenticated())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  if (!isBlobConfigured()) {
    return new NextResponse("Blob storage not configured", { status: 404 });
  }

  try {
    const result = await get(pathname, {
      access: "private",
    });

    if (!result || result.statusCode !== 200) {
      return new NextResponse("Not found", { status: 404 });
    }

    const contentType = result.blob.contentType || "application/octet-stream";
    let contentDisposition = result.blob.contentDisposition || "attachment";

    // Open only passive image types inline in the browser. Download everything else.
    if (!INLINE_IMAGE_TYPES.test(contentType)) {
      contentDisposition = contentDisposition.replace(/^inline/i, "attachment");
    } else {
      contentDisposition = contentDisposition.replace(/^attachment/i, "inline");
    }

    return new NextResponse(result.stream, {
      headers: {
        "Cache-Control": isPrivateReceipt || isPendingReviewPhoto
          ? "private, no-cache, no-store"
          : isReviewPhoto
          ? "public, max-age=3600" // short, so hiding a review also hides its photos
          : "public, max-age=31536000, immutable",
        "Content-Type": contentType,
        "Content-Disposition": contentDisposition,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
