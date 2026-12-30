"use client";

import React, { useRef, useState } from "react";
import { BadgeCheck, X } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { dict } from "@/lib/i18n";
import { formatReviewDate, getAverageRating, PublicReview } from "@/lib/reviews";
import { ReviewForm } from "./ReviewForm";
import { Stars } from "./Stars";

export function ProductReviews({
  productId,
  reviews,
  reviewOrder,
}: {
  productId: string;
  reviews: PublicReview[];
  /** Order number from a review link. Opens the form with it filled in. */
  reviewOrder: string;
}) {
  const { locale } = useStore();
  const t = dict[locale].reviews;
  const [formOpen, setFormOpen] = useState(Boolean(reviewOrder));
  const [openPhoto, setOpenPhoto] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const average = getAverageRating(reviews);

  const showPhoto = (url: string) => {
    setOpenPhoto(url);
    dialogRef.current?.showModal();
  };

  return (
    <section
      id="reviews"
      className="scroll-mt-20 mt-20 pt-12 border-t border-[#EDD8D7] space-y-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1A1617]">
            {t.title}
          </h2>
          {reviews.length > 0 ? (
            <p className="mt-2 flex items-center gap-2 text-sm text-[#6C6064]">
              <Stars rating={average} label={t.averageLabel(average.toFixed(1))} />
              <strong className="text-[#1A1617]">{average.toFixed(1)}</strong>
              <span>{t.count(reviews.length)}</span>
            </p>
          ) : (
            <p className="mt-2 text-sm text-[#6C6064]">{t.empty}</p>
          )}
        </div>
        {!formOpen && (
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="px-6 py-3 rounded-full border border-[#1A1617] hover:border-[#EC0D68] hover:text-[#EC0D68] text-[#1A1617] text-sm font-bold transition-colors cursor-pointer"
          >
            {t.write}
          </button>
        )}
      </div>

      {formOpen && (
        <ReviewForm productId={productId} initialOrderNumber={reviewOrder} />
      )}

      {reviews.length > 0 && (
        <ul className="divide-y divide-[#EDD8D7]">
          {reviews.map((review) => (
            <li key={review.id} className="py-6 first:pt-0 space-y-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Stars rating={review.rating} label={t.starsLabel(review.rating)} />
                <bdi className="text-sm font-bold text-[#1A1617]">{review.name}</bdi>
                <span className="inline-flex items-center gap-1 text-xs text-[#6C6064]">
                  <BadgeCheck className="w-3.5 h-3.5 text-[#EC0D68]" />
                  {t.verified}
                </span>
                <span className="text-xs text-[#6C6064]">
                  {formatReviewDate(review.created_at, locale)}
                </span>
              </div>
              <p
                dir="auto"
                className="max-w-3xl text-sm sm:text-base text-[#52464A] leading-relaxed whitespace-pre-line break-words"
              >
                {review.comment}
              </p>
              {review.photos.length > 0 && (
                <div className="flex flex-wrap gap-3">
                  {review.photos.map((url, idx) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => showPhoto(url)}
                      className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border border-[#EDD8D7] cursor-pointer"
                    >
                      <img
                        src={url}
                        alt={t.photoAlt(review.name, idx + 1)}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialogRef}
        onClick={() => dialogRef.current?.close()}
        className="m-auto max-w-[94vw] max-h-[92vh] bg-transparent backdrop:bg-black/80"
      >
        {openPhoto && (
          <img
            src={openPhoto}
            alt=""
            className="max-w-full max-h-[88vh] rounded-2xl object-contain"
          />
        )}
        <button
          type="button"
          aria-label={t.closePhoto}
          className="absolute top-3 end-3 p-2 rounded-full bg-black/70 text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </dialog>
    </section>
  );
}
