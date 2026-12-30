import { Locale, Review } from "./types";

export const MAX_REVIEW_PHOTOS = 3;
/** Vercel rejects requests over 4.5 MB, so all photos together have to stay below it. */
export const MAX_REVIEW_PHOTO_BYTES = 1.2 * 1024 * 1024;
export const MAX_REVIEW_NAME_LENGTH = 40;
export const MAX_REVIEW_COMMENT_LENGTH = 1000;

/** What shoppers see. The order it came from stays private. */
export type PublicReview = Omit<Review, "order_number" | "status">;

export function toPublicReview(review: Review): PublicReview {
  const { order_number: _order, status: _status, ...visible } = review;
  return visible;
}

export function getAverageRating(reviews: { rating: number }[]): number {
  if (reviews.length === 0) return 0;
  return reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
}

export function formatReviewDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    // Fixed zone so the server and the browser print the same day
    timeZone: "Africa/Cairo",
  });
}
