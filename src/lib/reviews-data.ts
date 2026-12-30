import crypto from "crypto";
import { getDb } from "./firebase";
import {
  deleteStoreImages,
  readLocalDb,
  toOrder,
  writeLocalDb,
} from "./store-data";
import { Order, Review, ReviewStatus } from "./types";
import { normalizeWhatsAppPhone } from "./whatsapp";

const FIRESTORE_ALREADY_EXISTS = 6;

/** One review per bag per order: the same pair always gives the same id. */
export function getReviewId(orderId: string, productId: string): string {
  return crypto
    .createHash("sha256")
    .update(`${orderId}:${productId}`)
    .digest("hex")
    .slice(0, 32);
}

function toReview(id: string, data: FirebaseFirestore.DocumentData): Review {
  return {
    id,
    product_id: data.product_id || "",
    product_name_ar: data.product_name_ar || "",
    product_name_en: data.product_name_en || "",
    order_number: data.order_number || "",
    name: data.name || "",
    rating: Number(data.rating || 0),
    comment: data.comment || "",
    photos: Array.isArray(data.photos) ? data.photos : [],
    status:
      data.status === "approved" || data.status === "hidden"
        ? data.status
        : "pending",
    created_at: data.created_at || new Date().toISOString(),
  };
}

function newestFirst(a: Review, b: Review): number {
  return b.created_at.localeCompare(a.created_at);
}

/** Finds an order only when both its number and the phone it was placed with match. */
export async function findOrderForReview(
  orderNumber: string,
  phone: string
): Promise<Order | null> {
  const db = getDb();
  const candidates = db
    ? (
        await db
          .collection("orders")
          .where("order_number", "==", orderNumber)
          .get()
      ).docs.map((d) => toOrder(d.id, d.data()))
    : readLocalDb().orders.filter((o) => o.order_number === orderNumber);
  const wanted = normalizeWhatsAppPhone(phone);
  if (!wanted) return null;
  return (
    candidates.find((o) => normalizeWhatsAppPhone(o.customer_phone) === wanted) ||
    null
  );
}

export async function getAllReviews(): Promise<Review[]> {
  const db = getDb();
  if (db) {
    const snap = await db
      .collection("reviews")
      .orderBy("created_at", "desc")
      .get();
    return snap.docs.map((d) => toReview(d.id, d.data()));
  }
  return [...readLocalDb().reviews].sort(newestFirst);
}

export async function getApprovedReviews(productId: string): Promise<Review[]> {
  const db = getDb();
  if (db) {
    // Sorted here, not in the query, which would need a hand-made Firestore index
    const snap = await db
      .collection("reviews")
      .where("product_id", "==", productId)
      .where("status", "==", "approved")
      .get();
    return snap.docs.map((d) => toReview(d.id, d.data())).sort(newestFirst);
  }
  return readLocalDb()
    .reviews.filter((r) => r.product_id === productId && r.status === "approved")
    .sort(newestFirst);
}

export async function reviewExists(id: string): Promise<boolean> {
  const db = getDb();
  if (db) return (await db.collection("reviews").doc(id).get()).exists;
  return readLocalDb().reviews.some((r) => r.id === id);
}

/** Saves a new review as pending. Returns null when that order already reviewed the bag. */
export async function createReview(
  id: string,
  input: Omit<Review, "id" | "status" | "created_at">
): Promise<Review | null> {
  const review: Review = {
    ...input,
    id,
    status: "pending",
    created_at: new Date().toISOString(),
  };
  const db = getDb();
  if (db) {
    const { id: _id, ...data } = review;
    try {
      await db.collection("reviews").doc(id).create(data);
    } catch (err) {
      if ((err as { code?: number }).code !== FIRESTORE_ALREADY_EXISTS) throw err;
      // Firestore retries by itself, so the review that's already there can be this one
      const saved = await db.collection("reviews").doc(id).get();
      return saved.data()?.created_at === review.created_at ? review : null;
    }
    return review;
  }
  const local = readLocalDb();
  if (local.reviews.some((r) => r.id === id)) return null;
  local.reviews.unshift(review);
  writeLocalDb(local);
  return review;
}

export async function updateReviewStatus(
  id: string,
  status: ReviewStatus
): Promise<Review | null> {
  const db = getDb();
  if (db) {
    const ref = db.collection("reviews").doc(id);
    const existing = await ref.get();
    if (!existing.exists) return null;
    await ref.update({ status });
    return toReview(id, { ...existing.data(), status });
  }
  const local = readLocalDb();
  const review = local.reviews.find((r) => r.id === id);
  if (!review) return null;
  review.status = status;
  writeLocalDb(local);
  return review;
}

/** Photos go first: if that fails, the review is still there to try again. */
export async function deleteReview(id: string): Promise<boolean> {
  const db = getDb();
  if (db) {
    const ref = db.collection("reviews").doc(id);
    const existing = await ref.get();
    if (!existing.exists) return false;
    await deleteStoreImages(toReview(id, existing.data()!).photos);
    await ref.delete();
    return true;
  }
  const review = readLocalDb().reviews.find((r) => r.id === id);
  if (!review) return false;
  await deleteStoreImages(review.photos);
  const local = readLocalDb();
  local.reviews = local.reviews.filter((r) => r.id !== id);
  writeLocalDb(local);
  return true;
}

/** Customer photos stay private until the review they belong to is approved. */
export async function isReviewPhotoPublic(url: string): Promise<boolean> {
  const db = getDb();
  if (db) {
    const snap = await db
      .collection("reviews")
      .where("photos", "array-contains", url)
      .limit(1)
      .get();
    return snap.docs[0]?.data().status === "approved";
  }
  return readLocalDb().reviews.some(
    (r) => r.status === "approved" && r.photos.includes(url)
  );
}
