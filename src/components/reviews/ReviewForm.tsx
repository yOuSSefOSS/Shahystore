"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, ImagePlus, Loader2, Star, X } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { dict } from "@/lib/i18n";
import {
  MAX_REVIEW_COMMENT_LENGTH,
  MAX_REVIEW_NAME_LENGTH,
  MAX_REVIEW_PHOTOS,
} from "@/lib/reviews";
import { compressPhoto } from "./compressPhoto";

const FIELD =
  "w-full rounded-2xl border border-[#EDD8D7] bg-white px-4 py-3 text-base sm:text-sm text-[#1A1617] outline-none focus:border-[#EC0D68]";
const LABEL = "block text-xs font-semibold text-[#1A1617] mb-1.5";

interface Photo {
  blob: Blob;
  preview: string;
}

export function ReviewForm({
  productId,
  initialOrderNumber,
}: {
  productId: string;
  initialOrderNumber: string;
}) {
  const { locale } = useStore();
  const t = dict[locale].reviews;

  const [rating, setRating] = useState(0);
  const [name, setName] = useState("");
  const [comment, setComment] = useState("");
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [phone, setPhone] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [addingPhotos, setAddingPhotos] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(
    () => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.preview)),
    []
  );

  const handleAddPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(
      0,
      MAX_REVIEW_PHOTOS - photos.length
    );
    e.target.value = "";
    if (files.length === 0) return;
    setError("");
    setAddingPhotos(true);
    for (const file of files) {
      try {
        const blob = await compressPhoto(file);
        const preview = URL.createObjectURL(blob);
        setPhotos((prev) => [...prev, { blob, preview }]);
      } catch {
        setError(t.errors.photo);
      }
    }
    setAddingPhotos(false);
  };

  const removePhoto = (photo: Photo) => {
    URL.revokeObjectURL(photo.preview);
    setPhotos((prev) => prev.filter((p) => p !== photo));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === 0) {
      setError(t.errors.rating);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("product_id", productId);
      fd.append("locale", locale);
      fd.append("rating", String(rating));
      fd.append("name", name);
      fd.append("comment", comment);
      fd.append("order_number", orderNumber);
      fd.append("phone", phone);
      photos.forEach((p) => fd.append("photos", p.blob, "photo.jpg"));
      const res = await fetch("/api/reviews", { method: "POST", body: fd });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error || t.errors.failed);
        return;
      }
      setSent(true);
    } catch {
      setError(t.errors.failed);
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <div
        role="status"
        className="rounded-3xl bg-[#FBF1F0] border border-[#EDD8D7] p-8 text-center space-y-2"
      >
        <CheckCircle2 className="w-9 h-9 text-[#EC0D68] mx-auto" />
        <p className="text-base font-bold text-[#1A1617]">{t.sentTitle}</p>
        <p className="text-sm text-[#6C6064]">{t.sentSub}</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl bg-[#FBF1F0] border border-[#EDD8D7] p-5 sm:p-7 space-y-5"
    >
      <fieldset>
        <legend className={LABEL}>{t.yourRating}</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className="p-1 -m-0.5 cursor-pointer rounded-lg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#EC0D68]"
            >
              <input
                type="radio"
                name="rating"
                value={n}
                checked={rating === n}
                onChange={() => {
                  setRating(n);
                  setError("");
                }}
                className="sr-only"
                aria-label={t.starsLabel(n)}
              />
              <Star
                aria-hidden
                className={`w-8 h-8 transition-colors ${
                  n <= rating
                    ? "fill-[#EC0D68] text-[#EC0D68]"
                    : "fill-white text-[#DEC3C2]"
                }`}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="review-comment" className={LABEL}>
          {t.comment}
        </label>
        <textarea
          id="review-comment"
          required
          rows={4}
          maxLength={MAX_REVIEW_COMMENT_LENGTH}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={t.commentPh}
          className={`${FIELD} resize-y`}
        />
      </div>

      <div>
        <p className={LABEL}>{t.photos(MAX_REVIEW_PHOTOS)}</p>
        <div className="flex flex-wrap gap-3">
          {photos.map((p) => (
            <div key={p.preview} className="relative w-20 h-20">
              <img
                src={p.preview}
                alt=""
                className="w-full h-full object-cover rounded-2xl border border-[#EDD8D7]"
              />
              <button
                type="button"
                onClick={() => removePhoto(p)}
                aria-label={t.removePhoto}
                className="absolute -top-2 -end-2 p-1.5 rounded-full bg-[#1A1617] text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          {photos.length < MAX_REVIEW_PHOTOS && (
            <label className="w-20 h-20 rounded-2xl border border-dashed border-[#DEC3C2] bg-white hover:border-[#EC0D68] focus-within:border-[#EC0D68] flex items-center justify-center cursor-pointer">
              {addingPhotos ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#EC0D68]" />
              ) : (
                <ImagePlus className="w-5 h-5 text-[#EC0D68]" />
              )}
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={addingPhotos}
                onChange={handleAddPhotos}
                aria-label={t.addPhotos}
                className="sr-only"
              />
            </label>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="review-name" className={LABEL}>
            {t.name}
          </label>
          <input
            id="review-name"
            required
            autoComplete="given-name"
            maxLength={MAX_REVIEW_NAME_LENGTH}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={FIELD}
          />
        </div>
        <div>
          <label htmlFor="review-order" className={LABEL}>
            {t.orderNumber}
          </label>
          <input
            id="review-order"
            required
            dir="ltr"
            autoCapitalize="characters"
            autoComplete="off"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="SHY-260101-AB12"
            className={FIELD}
          />
        </div>
        <div>
          <label htmlFor="review-phone" className={LABEL}>
            {t.phone}
          </label>
          <input
            id="review-phone"
            required
            type="tel"
            dir="ltr"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01xxxxxxxxx"
            className={FIELD}
          />
        </div>
      </div>
      <p className="text-xs text-[#6C6064]">{t.privacy}</p>

      {error && (
        <p
          role="alert"
          className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting || addingPhotos}
        className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-[#1A1617] hover:bg-[#EC0D68] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
        <span>{submitting ? t.submitting : t.submit}</span>
      </button>
    </form>
  );
}
