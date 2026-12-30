import { NextRequest, NextResponse } from "next/server";
import { dict } from "@/lib/i18n";
import {
  MAX_REVIEW_COMMENT_LENGTH,
  MAX_REVIEW_NAME_LENGTH,
  MAX_REVIEW_PHOTO_BYTES,
  MAX_REVIEW_PHOTOS,
} from "@/lib/reviews";
import {
  createReview,
  findOrderForReview,
  getReviewId,
  reviewExists,
} from "@/lib/reviews-data";
import { deleteStoreImages, uploadStoreImage } from "@/lib/store-data";
import { cleanText } from "@/lib/text";
import { Locale } from "@/lib/types";

/** The form always converts photos to JPEG, so anything else didn't come from it. */
function isJpeg(buffer: Buffer): boolean {
  return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

/** A leftover photo is harmless (never public), so it shouldn't change the answer. */
async function discardPhotos(photos: string[]): Promise<void> {
  await deleteStoreImages(photos).catch((err) =>
    console.error("[reviews] Failed to delete unused photos:", err)
  );
}

export async function POST(req: NextRequest) {
  let locale: Locale = "en";
  const fail = (error: keyof typeof dict.en.reviews.errors, status: number) =>
    NextResponse.json(
      { code: error, error: dict[locale].reviews.errors[error] },
      { status }
    );

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("failed", 400);
  }
  if (form.get("locale") === "ar") locale = "ar";

  const product_id = cleanText(form.get("product_id"), 120);
  const name = cleanText(form.get("name"), MAX_REVIEW_NAME_LENGTH);
  const comment = cleanText(form.get("comment"), MAX_REVIEW_COMMENT_LENGTH);
  const rating = Number(form.get("rating"));
  const orderNumber = cleanText(form.get("order_number"), 40)
    .replace(/[\s#]/g, "")
    .toUpperCase();
  const phone = cleanText(form.get("phone"), 30);

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return fail("rating", 400);
  }
  if (!product_id || !name || !comment || !orderNumber || !phone) {
    return fail("missing", 400);
  }

  const files = form.getAll("photos");
  if (files.length > MAX_REVIEW_PHOTOS) return fail("photo", 400);
  const photoBuffers: Buffer[] = [];
  for (const file of files) {
    if (!(file instanceof File) || file.size > MAX_REVIEW_PHOTO_BYTES) {
      return fail("photo", 400);
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    if (!isJpeg(buffer)) return fail("photo", 400);
    photoBuffers.push(buffer);
  }

  const photos: string[] = [];
  let saving = false;
  try {
    const order = await findOrderForReview(orderNumber, phone);
    if (!order) return fail("orderNotFound", 404);
    const item = order.items.find((i) => i.productId === product_id);
    if (!item) return fail("notInOrder", 403);
    if (order.status !== "delivered") return fail("notDelivered", 403);

    const id = getReviewId(order.id, product_id);
    if (await reviewExists(id)) return fail("alreadyReviewed", 409);

    // Nothing is stored until the order checks out, so strangers can't fill the storage
    for (const buffer of photoBuffers) {
      photos.push(await uploadStoreImage(buffer, "image/jpeg", "reviews"));
    }
    saving = true;
    const review = await createReview(id, {
      product_id,
      product_name_ar: item.name_ar,
      product_name_en: item.name_en,
      order_number: order.order_number,
      name,
      rating,
      comment,
      photos,
    });
    if (!review) {
      await discardPhotos(photos);
      return fail("alreadyReviewed", 409);
    }
    return NextResponse.json({ received: true }, { status: 201 });
  } catch (err) {
    console.error("[reviews] Failed to save review:", err);
    // Once saving started the review may exist despite the error, so keep its photos
    if (!saving) await discardPhotos(photos);
    return fail("failed", 500);
  }
}
