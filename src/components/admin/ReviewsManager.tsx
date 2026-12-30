"use client";

import React, { useState } from "react";
import { Check, EyeOff, MessageSquareHeart, Trash2 } from "lucide-react";
import { Stars } from "@/components/reviews/Stars";
import { useStore } from "@/components/StoreProvider";
import { dict } from "@/lib/i18n";
import { formatReviewDate } from "@/lib/reviews";
import { Review, ReviewStatus } from "@/lib/types";

const STATUS_STYLE: Record<ReviewStatus, { ar: string; en: string; badge: string }> = {
  pending: {
    ar: "في انتظار موافقتك",
    en: "Waiting for approval",
    badge: "bg-amber-100 text-amber-800",
  },
  approved: {
    ar: "ظاهر في المتجر",
    en: "Showing in store",
    badge: "bg-emerald-100 text-emerald-800",
  },
  hidden: { ar: "مخفي", en: "Hidden", badge: "bg-neutral-200 text-neutral-700" },
};

const BUTTON =
  "px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer";

export function ReviewsManager({
  reviews,
  loadFailed,
  onChange,
}: {
  reviews: Review[];
  loadFailed: boolean;
  onChange: (update: (prev: Review[]) => Review[]) => void;
}) {
  const { locale, showToast } = useStore();
  const isAr = locale === "ar";
  const [busyId, setBusyId] = useState<string | null>(null);

  const failed = () =>
    showToast(isAr ? "حصلت مشكلة، جربي تاني" : "Something went wrong, please try again");

  const setStatus = async (review: Review, status: ReviewStatus) => {
    setBusyId(review.id);
    try {
      const res = await fetch("/api/admin/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: review.id, status }),
      });
      if (!res.ok) throw new Error();
      onChange((prev) => prev.map((r) => (r.id === review.id ? { ...r, status } : r)));
      showToast(
        status === "approved"
          ? isAr
            ? "التقييم ظاهر دلوقتي في المتجر"
            : "Review is now showing in the store"
          : isAr
          ? "تم إخفاء التقييم"
          : "Review hidden"
      );
    } catch {
      failed();
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (review: Review) => {
    const confirmed = window.confirm(
      isAr
        ? `حذف تقييم "${review.name}" وصوره نهائياً؟`
        : `Delete the review by "${review.name}" and its photos permanently?`
    );
    if (!confirmed) return;
    setBusyId(review.id);
    try {
      const res = await fetch(`/api/admin/reviews?id=${review.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      onChange((prev) => prev.filter((r) => r.id !== review.id));
      showToast(isAr ? "تم حذف التقييم" : "Review deleted");
    } catch {
      failed();
    } finally {
      setBusyId(null);
    }
  };

  if (loadFailed) {
    return (
      <div
        role="alert"
        className="rounded-xl border bg-red-50 border-red-200 text-red-700 px-4 py-3 text-sm font-semibold"
      >
        {isAr
          ? "تعذر تحميل التقييمات. حدّثي الصفحة وجربي تاني."
          : "Could not load reviews. Refresh the page to try again."}
      </div>
    );
  }

  if (reviews.length === 0) {
    return (
      <div className="rounded-3xl bg-white border border-[#EDD8D7] p-14 text-center space-y-2">
        <MessageSquareHeart className="w-10 h-10 text-[#EC0D68] mx-auto" />
        <h2 className="text-lg font-bold text-[#1A1617]">
          {isAr ? "لا توجد تقييمات حتى الآن" : "No reviews yet"}
        </h2>
        <p className="text-sm text-[#6C6064]">
          {isAr
            ? "لما تعلّمي على طلب إنه اتوصّل، رسالة الشكر على واتساب فيها لينك التقييم. أي تقييم جديد هيستنى موافقتك هنا."
            : "When you mark an order delivered, the WhatsApp thank-you message includes a review link. New reviews wait here for your approval."}
        </p>
      </div>
    );
  }

  const sorted = [
    ...reviews.filter((r) => r.status === "pending"),
    ...reviews.filter((r) => r.status !== "pending"),
  ];

  return (
    <div className="space-y-4">
      {sorted.map((review) => {
        const busy = busyId === review.id;
        const status = STATUS_STYLE[review.status];
        return (
          <article
            key={review.id}
            className="rounded-2xl bg-white border border-[#EDD8D7] p-5 sm:p-6 shadow-xs space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <Stars
                  rating={review.rating}
                  label={dict[locale].reviews.starsLabel(review.rating)}
                />
                <bdi className="text-sm font-bold text-[#1A1617]">{review.name}</bdi>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${status.badge}`}
                >
                  {status[locale]}
                </span>
              </div>
              <span className="text-xs text-[#6C6064]">
                {formatReviewDate(review.created_at, locale)}
              </span>
            </div>

            <p className="text-xs text-[#6C6064]">
              <a
                href={`/product/${review.product_id}#reviews`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#EC0D68] underline"
              >
                {isAr
                  ? review.product_name_ar || review.product_name_en
                  : review.product_name_en || review.product_name_ar}
              </a>{" "}
              · {isAr ? "طلب" : "Order"} <bdi>{review.order_number}</bdi>
            </p>

            <p
              dir="auto"
              className="text-sm text-[#1A1617] leading-relaxed whitespace-pre-line break-words"
            >
              {review.comment}
            </p>

            {review.photos.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {review.photos.map((url, idx) => (
                  <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                    <img
                      src={url}
                      alt={dict[locale].reviews.photoAlt(review.name, idx + 1)}
                      className="w-28 h-28 object-cover rounded-xl border border-[#EDD8D7]"
                    />
                  </a>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {review.status !== "approved" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setStatus(review, "approved")}
                  className={`${BUTTON} bg-[#EC0D68] hover:bg-[#C90856] text-white`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isAr ? "موافقة وإظهار" : "Approve & show"}</span>
                </button>
              )}
              {review.status !== "hidden" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setStatus(review, "hidden")}
                  className={`${BUTTON} bg-[#FBF1F0] hover:bg-[#F6E2E1] text-[#1A1617]`}
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>{isAr ? "إخفاء" : "Hide"}</span>
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => remove(review)}
                className={`${BUTTON} bg-red-50 hover:bg-red-100 text-red-600`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isAr ? "حذف" : "Delete"}</span>
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
