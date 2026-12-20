"use client";

import React, { useCallback, useEffect, useState } from "react";
import Cropper, { Area } from "react-easy-crop";
import {
  Check,
  Loader2,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";
import { Locale } from "@/lib/types";
import { formatPrice } from "@/lib/i18n";

interface ImageCropModalProps {
  imageSrc: string;
  locale: Locale;
  aspect?: number; // 4/5 for products, 4/4.6 for hero
  previewMode?: "product" | "hero";
  previewMeta?: {
    title?: string;
    price?: number;
    categoryLabel?: string;
    isOutOfStock?: boolean;
  };
  onCancel: () => void;
  onComplete: (croppedBlob: Blob) => Promise<void> | void;
}

function createImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.addEventListener("load", () => resolve(img));
    img.addEventListener("error", (err) => reject(err));
    img.setAttribute("crossOrigin", "anonymous");
    img.src = url;
  });
}

async function renderCroppedCanvas(
  imageSrc: string,
  pixelCrop: Area,
  rotation = 0,
  targetWidth = 960
): Promise<HTMLCanvasElement> {
  const image = await createImage(imageSrc);
  const rotRad = (rotation * Math.PI) / 180;

  // Compute rotated bounding box
  const sin = Math.abs(Math.sin(rotRad));
  const cos = Math.abs(Math.cos(rotRad));
  const bBoxWidth = image.width * cos + image.height * sin;
  const bBoxHeight = image.width * sin + image.height * cos;

  const tempCanvas = document.createElement("canvas");
  tempCanvas.width = bBoxWidth;
  tempCanvas.height = bBoxHeight;
  const tempCtx = tempCanvas.getContext("2d")!;

  tempCtx.translate(bBoxWidth / 2, bBoxHeight / 2);
  tempCtx.rotate(rotRad);
  tempCtx.translate(-image.width / 2, -image.height / 2);
  tempCtx.drawImage(image, 0, 0);

  // Compute output dimensions preserving aspect ratio
  const ratio = pixelCrop.height / Math.max(1, pixelCrop.width);
  const outW = Math.min(targetWidth, Math.max(480, Math.round(pixelCrop.width)));
  const outH = Math.round(outW * ratio);

  const outCanvas = document.createElement("canvas");
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext("2d")!;

  // Fill soft blush background in case transparent PNG is cropped
  outCtx.fillStyle = "#FBF1F0";
  outCtx.fillRect(0, 0, outW, outH);

  outCtx.drawImage(
    tempCanvas,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    outW,
    outH
  );

  return outCanvas;
}

export function ImageCropModal({
  imageSrc,
  locale,
  aspect = 4 / 5,
  previewMode = "product",
  previewMeta,
  onCancel,
  onComplete,
}: ImageCropModalProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const isAr = locale === "ar";

  const onCropComplete = useCallback((_area: Area, pixels: Area) => {
    setCroppedAreaPixels(pixels);
  }, []);

  // Update live storefront preview whenever crop/zoom/rotation settles
  useEffect(() => {
    if (!croppedAreaPixels) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const canvas = await renderCroppedCanvas(
          imageSrc,
          croppedAreaPixels,
          rotation,
          420
        );
        if (active) {
          setPreviewDataUrl(canvas.toDataURL("image/jpeg", 0.85));
        }
      } catch {
        // ignore preview render error
      }
    }, 80);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [imageSrc, croppedAreaPixels, rotation]);

  const handleSave = async () => {
    if (!croppedAreaPixels) return;
    setSaving(true);
    try {
      const canvas = await renderCroppedCanvas(
        imageSrc,
        croppedAreaPixels,
        rotation,
        previewMode === "hero" ? 1200 : 960
      );
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Canvas export failed"))),
          "image/jpeg",
          0.9
        );
      });
      await onComplete(blob);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6">
      <div
        className="absolute inset-0 bg-[#1A1617]/70 backdrop-blur-sm"
        onClick={onCancel}
      />

      <div className="relative z-10 w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#FFFDFC] shadow-2xl border border-[#EDD8D7]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#EDD8D7] flex items-center justify-between">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#1A1617]">
              {isAr
                ? "قص وتعديل حجم الصورة + معاينة المتجر"
                : "Crop, Resize & Live Store Preview"}
            </h3>
            <p className="text-xs text-[#6C6064]">
              {isAr
                ? "اسحبي الصورة أو كبّريها وشوفي شكلها الحقيقي في المتجر قبل الحفظ"
                : "Drag and zoom your photo — see exactly how it looks in your store before saving"}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-full hover:bg-[#F6E2E1] text-[#1A1617] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body: Cropper + Live Storefront Card Preview */}
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Cropper */}
          <div className="lg:col-span-7 space-y-4">
            <div className="relative w-full h-[340px] sm:h-[400px] rounded-2xl overflow-hidden bg-[#1A1617]">
              <Cropper
                image={imageSrc}
                crop={crop}
                zoom={zoom}
                rotation={rotation}
                aspect={aspect}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
              />
            </div>

            {/* Simple Zoom & Rotate Controls */}
            <div className="rounded-2xl bg-[#FBF1F0] border border-[#EDD8D7] p-4 space-y-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))}
                  className="p-1.5 rounded-full bg-white border border-[#EDD8D7] hover:border-[#EC0D68] cursor-pointer"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="w-4 h-4 text-[#1A1617]" />
                </button>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.02}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="flex-1 accent-[#EC0D68] cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
                  className="p-1.5 rounded-full bg-white border border-[#EDD8D7] hover:border-[#EC0D68] cursor-pointer"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="w-4 h-4 text-[#1A1617]" />
                </button>
                <span className="text-xs font-mono font-semibold text-[#1A1617] w-11 text-center">
                  {Math.round(zoom * 100)}%
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#EDD8D7] text-xs font-semibold text-[#1A1617] hover:border-[#EC0D68] cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#EC0D68]" />
                  <span>{isAr ? "تدوير 90°" : "Rotate 90°"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCrop({ x: 0, y: 0 });
                    setZoom(1);
                    setRotation(0);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#EDD8D7] text-xs font-semibold text-[#6C6064] hover:text-[#1A1617] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isAr ? "إعادة ضبط" : "Reset"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Live Storefront Preview */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#EC0D68]">
                {isAr ? "معاينة مباشرة في المتجر" : "Live Storefront Preview"}
              </span>
              <span className="text-[11px] text-[#6C6064]">
                {previewMode === "hero" ? "Hero Banner" : "4:5 Card"}
              </span>
            </div>

            <div className="rounded-2xl bg-[#FFFDFC] border border-[#EDD8D7] p-4 shadow-sm">
              {previewMode === "product" ? (
                <div className="max-w-[230px] mx-auto">
                  <div className="relative aspect-[4/5] w-full rounded-2xl overflow-hidden bg-[#F6E2E1]">
                    {previewDataUrl ? (
                      <img
                        src={previewDataUrl}
                        alt="Live preview"
                        className={`w-full h-full object-cover ${
                          previewMeta?.isOutOfStock
                            ? "grayscale-[75%] brightness-90"
                            : ""
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-[#6C6064]">
                        ...
                      </div>
                    )}
                    {previewMeta?.isOutOfStock && (
                      <div className="absolute inset-0 bg-neutral-700/45 flex items-center justify-center">
                        <span className="px-3 py-1 rounded-full bg-neutral-900/85 text-white text-[11px] font-semibold">
                          {isAr ? "نفذت الكمية" : "Out of Stock"}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="pt-3 px-0.5">
                    <p className="text-[11px] text-[#6C6064]">
                      {previewMeta?.categoryLabel || (isAr ? "شنط توت" : "Tote Bags")}
                    </p>
                    <p className="text-sm font-semibold text-[#1A1617] line-clamp-2 mt-0.5">
                      {previewMeta?.title || (isAr ? "اسم الشنطة" : "Bag Name")}
                    </p>
                    <p className="text-sm font-bold text-[#EC0D68] mt-0.5">
                      {formatPrice(previewMeta?.price || 1200, locale)}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="aspect-[4/4.6] max-w-[260px] mx-auto rounded-2xl overflow-hidden bg-[#F6E2E1] border border-[#EDD8D7]">
                  {previewDataUrl && (
                    <img
                      src={previewDataUrl}
                      alt="Hero live preview"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[#EDD8D7] bg-[#FBF1F0]/60 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 rounded-full border border-[#EDD8D7] bg-white text-xs sm:text-sm font-semibold text-[#1A1617] hover:bg-[#F6E2E1]/50 cursor-pointer"
          >
            {isAr ? "إلغاء" : "Cancel"}
          </button>
          <button
            type="button"
            disabled={saving || !croppedAreaPixels}
            onClick={handleSave}
            className="px-6 py-2.5 rounded-full bg-[#EC0D68] hover:bg-[#C90856] disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-md shadow-[#EC0D68]/25 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            <span>
              {saving
                ? isAr
                  ? "جاري الرفع..."
                  : "Uploading..."
                : isAr
                ? "اعتماد ورفع الصورة"
                : "Save & Upload Photo"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
