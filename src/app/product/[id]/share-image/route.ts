import { NextRequest, NextResponse } from "next/server";
import { renderShareImage } from "@/lib/share-preview";
import { getProductById, readStoreImage } from "@/lib/store-data";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const photoUrl = (await getProductById(id))?.images[0];
  if (!photoUrl) return new NextResponse("Not found", { status: 404 });

  try {
    const photo = await readStoreImage(photoUrl);
    if (photo) {
      return new NextResponse(new Uint8Array(await renderShareImage(photo)), {
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "public, max-age=86400, s-maxage=604800",
        },
      });
    }
  } catch (err) {
    console.error(
      "[share-image] Could not prepare photo:",
      err instanceof Error ? err.message : "unknown error"
    );
  }
  // A photo we can't redraw is still better than no photo.
  return NextResponse.redirect(new URL(photoUrl, request.url));
}
