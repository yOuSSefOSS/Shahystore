import { MAX_REVIEW_PHOTO_BYTES } from "@/lib/reviews";

/**
 * Shrinks a phone photo to a JPEG small enough to upload. Redrawing it also drops
 * the hidden location data phones save inside photos.
 */
export async function compressPhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    for (const [maxSide, quality] of [
      [1600, 0.82],
      [1200, 0.7],
      [900, 0.6],
    ]) {
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality)
      );
      if (blob && blob.size <= MAX_REVIEW_PHOTO_BYTES) return blob;
    }
    throw new Error("Photo could not be compressed");
  } finally {
    URL.revokeObjectURL(url);
  }
}
