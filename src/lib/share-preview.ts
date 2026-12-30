import type { Metadata } from "next";
import sharp from "sharp";
import { dict, formatPrice } from "./i18n";
import { Product } from "./types";

// The large link-card shape. A centred square crop still shows a whole 4:5 bag photo.
const WIDTH = 1200;
const HEIGHT = 630;
const MAX_DESCRIPTION = 200;

export function getProductShareMetadata(product: Product): Metadata {
  const hasSale =
    product.sale_price !== null &&
    product.sale_price > 0 &&
    product.sale_price < product.price;
  const price = hasSale ? product.sale_price! : product.price;
  const nameEn = product.name_en || product.name_ar;
  const nameAr = product.name_ar || product.name_en;

  // The link can't know who opens it, so the title is English and the text Arabic.
  const title = `${nameEn} – ${formatPrice(price, "en")}`;
  const priceAr = hasSale
    ? `${formatPrice(price, "ar")} بدلاً من ${formatPrice(product.price, "ar")}`
    : formatPrice(price, "ar");
  const text = [
    `${nameAr} – ${priceAr}`,
    product.is_out_of_stock ? dict.ar.shop.outOfStock : "",
    product.description_ar || product.description_en,
  ]
    .filter(Boolean)
    .join(". ")
    .replace(/\s+/g, " ")
    .trim();
  const description =
    text.length > MAX_DESCRIPTION
      ? `${text.slice(0, MAX_DESCRIPTION - 1).trimEnd()}…`
      : text;

  // Apps cache a preview image by its address, so an edited bag needs a new one.
  const version = Date.parse(product.updated_at || product.created_at) || 0;
  const path = `/product/${encodeURIComponent(product.id)}`;
  const images = product.images?.[0]
    ? [
        {
          url: `${path}/share-image?v=${version}`,
          width: WIDTH,
          height: HEIGHT,
          type: "image/jpeg",
          alt: nameEn,
        },
      ]
    : undefined;

  return {
    title: `${nameEn} | Shahy Bags Store`,
    description,
    openGraph: {
      type: "website",
      siteName: "Shahy Bags Store",
      title,
      description,
      images,
    },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title,
      description,
      images,
    },
  };
}

/** The whole photo, centred over a blurred copy of itself, as a JPEG every app accepts. */
export async function renderShareImage(photo: Buffer): Promise<Buffer> {
  const [backdrop, bag] = await Promise.all([
    sharp(photo)
      .autoOrient()
      .flatten({ background: "#FBF1F0" })
      .resize(WIDTH, HEIGHT, { fit: "cover" })
      .blur(40)
      .modulate({ brightness: 1.08 })
      .toBuffer(),
    sharp(photo)
      .autoOrient()
      .flatten({ background: "#FBF1F0" })
      .resize(WIDTH, HEIGHT, { fit: "inside" })
      .toBuffer(),
  ]);
  return sharp(backdrop)
    .composite([{ input: bag, gravity: "centre" }])
    .jpeg({ quality: 82 })
    .toBuffer();
}
