import crypto from "crypto";
import { NextRequest } from "next/server";
import { getDb } from "./firebase";
import { Order, TrackedOrder } from "./types";
import { toWesternDigits } from "./whatsapp";

/**
 * Accepts the order number however it was typed or pasted ("#shy 261230 a1b2",
 * Arabic digits, no dashes). Returns "" when it can't be one of ours.
 */
export function normalizeOrderNumber(raw: string): string {
  const compact = toWesternDigits(raw)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/^SHY/, "");
  const match = /^(\d{6})([0-9A-F]{4})$/.exec(compact);
  return match ? `SHY-${match[1]}-${match[2]}` : "";
}

/**
 * The only order fields the public tracking page may receive. Name, phone, address,
 * notes and payment references stay out, so a guessed lookup never reveals them.
 */
export function toTrackedOrder(order: Order): TrackedOrder {
  return {
    order_number: order.order_number,
    status: order.status,
    created_at: order.created_at,
    items: order.items.map((item) => ({
      name_ar: item.name_ar,
      name_en: item.name_en,
      color_ar: item.color_ar,
      color_en: item.color_en,
      quantity: item.quantity,
      price: item.price,
      image: item.image,
    })),
    shipping_fee: order.shipping_fee,
    total: order.total,
  };
}

// ---------------- LOOKUP LIMITS ----------------
// Order numbers have only 65,536 endings per day, so guesses have to be capped both
// per visitor and per phone number (which holds even if the guesser changes IPs).

const COLLECTION = "order_tracking_attempts";
const IP_LIMIT = { max: 10, windowMs: 15 * 60 * 1000 };
const PHONE_LIMIT = { max: 20, windowMs: 6 * 60 * 60 * 1000 };

interface AttemptRecord {
  count: number;
  window_start: number;
}

const localAttempts = new Map<string, AttemptRecord>();

function hashKey(kind: "ip" | "phone", value: string): string {
  const hash = crypto.createHash("sha256").update(`track:${kind}:${value}`).digest("hex");
  return `${kind}-${hash.slice(0, 32)}`;
}

/** Vercel overwrites these headers, so unlike other request headers they can't be faked. */
function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

/**
 * Counts this lookup as failed up front, so parallel guesses can't slip past the cap.
 * Call `refund` when the lookup succeeds: only wrong guesses use up the allowance.
 */
export async function reserveLookup(
  req: NextRequest,
  phone: string
): Promise<{ allowed: true; refund: () => Promise<void> } | { allowed: false; retryAfterSeconds: number }> {
  const limits = [
    { key: hashKey("ip", getClientIp(req)), ...IP_LIMIT },
    { key: hashKey("phone", phone), ...PHONE_LIMIT },
  ];
  const now = Date.now();

  /** Next records to store, or the wait in ms when a cap is already reached. */
  const plan = (current: (AttemptRecord | undefined)[]): AttemptRecord[] | number => {
    let waitMs = 0;
    const next = limits.map(({ max, windowMs }, i) => {
      const rec = current[i];
      if (!rec || now - rec.window_start >= windowMs) {
        return { count: 1, window_start: now };
      }
      if (rec.count >= max) {
        waitMs = Math.max(waitMs, rec.window_start + windowMs - now);
      }
      return { count: rec.count + 1, window_start: rec.window_start };
    });
    return waitMs > 0 ? waitMs : next;
  };

  const db = getDb();
  if (db) {
    const refs = limits.map(({ key }) => db.collection(COLLECTION).doc(key));
    const result = await db.runTransaction(async (tx) => {
      const docs = await tx.getAll(...refs);
      const next = plan(docs.map((d) => d.data() as AttemptRecord | undefined));
      if (typeof next !== "number") next.forEach((rec, i) => tx.set(refs[i], rec));
      return next;
    });
    if (typeof result === "number") {
      return { allowed: false, retryAfterSeconds: Math.ceil(result / 1000) };
    }
    return {
      allowed: true,
      refund: async () => {
        await db.runTransaction(async (tx) => {
          const docs = await tx.getAll(...refs);
          docs.forEach((doc, i) => {
            const rec = doc.data() as AttemptRecord | undefined;
            // A window that restarted meanwhile never counted this lookup.
            if (rec?.window_start === result[i].window_start) {
              tx.update(refs[i], { count: rec.count - 1 });
            }
          });
        });
      },
    };
  }

  const result = plan(limits.map(({ key }) => localAttempts.get(key)));
  if (typeof result === "number") {
    return { allowed: false, retryAfterSeconds: Math.ceil(result / 1000) };
  }
  result.forEach((rec, i) => localAttempts.set(limits[i].key, rec));
  return {
    allowed: true,
    refund: async () => {
      limits.forEach(({ key }, i) => {
        const rec = localAttempts.get(key);
        if (rec?.window_start === result[i].window_start) rec.count -= 1;
      });
    },
  };
}
