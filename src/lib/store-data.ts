import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getDb, isBlobConfigured } from "./firebase";
import {
  applyGovernorateUpdates,
  DEFAULT_GOVERNORATES,
  GovernorateUpdate,
} from "./shipping";
import {
  AlertSettings,
  Governorate,
  Order,
  OrderStatus,
  Product,
  Review,
  StoreSettings,
} from "./types";

const LOCAL_DATA_DIR = path.join(process.cwd(), ".local-data");
const LOCAL_DB_FILE = path.join(LOCAL_DATA_DIR, "store-db.json");
const LOCAL_UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");

interface LocalDatabase {
  products: Product[];
  orders: Order[];
  settings: StoreSettings;
  shipping?: GovernorateUpdate[];
  reviews: Review[];
  alerts?: Partial<AlertSettings>;
}

export const DEFAULT_EMPTY_SETTINGS: StoreSettings = {
  instagram_url: "",
  whatsapp_number: "",
  phone_number: "",
  email: "",
  instapay_handle: "",
  instapay_name: "",
  instapay_instructions_ar: "",
  instapay_instructions_en: "",
  free_shipping_threshold: null,
  hero_image_url: "",
  hero_title_ar: "",
  hero_title_en: "",
  hero_subtitle_ar: "",
  hero_subtitle_en: "",
  about_ar: "",
  about_en: "",
};

const SEED_DEMO_PRODUCTS: Product[] = [
  {
    id: "demo-1",
    name_ar: "شنطة توت لونا كلاسيك",
    name_en: "Luna Classic Tote",
    description_ar:
      "شنطة توت أنيقة بمساحة عملية واسعة تناسب الجامعة والعمل والخروجات اليومية، مبطنة من الداخل بجيب سحاب آمن.",
    description_en:
      "Structured everyday tote with generous interior space, soft lining, and a secure zippered inner pocket.",
    price: 1250,
    sale_price: null,
    category: "tote",
    colors: [
      { name_ar: "أسود", name_en: "Black", hex: "#1A1617" },
      { name_ar: "فوشيا شاهي", name_en: "Shahy Pink", hex: "#EC0D68" },
      { name_ar: "بيج", name_en: "Beige", hex: "#D6C0A8" },
    ],
    images: [],
    is_out_of_stock: false,
    is_featured: true,
    is_new: true,
    dimensions: "34 × 26 × 13 cm",
    material: "جلد نباتي فاخر / Premium Vegan Leather",
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
  },
  {
    id: "demo-2",
    name_ar: "شنطة كروس روزيتا",
    name_en: "Rosetta Crossbody",
    description_ar:
      "تصميم أنثوي ناعم بحزام قابل للتعديل وإكسسوار معدني راقٍ، مثالية لخروجات المساء والنهار.",
    description_en:
      "Refined crossbody silhouette with an adjustable strap and polished hardware for day-to-evening versatility.",
    price: 980,
    sale_price: 850,
    category: "crossbody",
    colors: [
      { name_ar: "وردي ناعم", name_en: "Blush", hex: "#F6E2E1" },
      { name_ar: "برجندي", name_en: "Burgundy", hex: "#6D1B30" },
    ],
    images: [],
    is_out_of_stock: false,
    is_featured: true,
    is_new: true,
    dimensions: "23 × 16 × 8 cm",
    material: "جلد ناعم مبطن / Soft Grain Leatherette",
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
  },
  {
    id: "demo-3",
    name_ar: "شنطة كتف بيلا",
    name_en: "Bella Shoulder Bag",
    description_ar:
      "شنطة كتف بتصميم منحني عصري يجمع بين البساطة والفخامة، خفيفة الوزن ومريحة طوال اليوم.",
    description_en:
      "Modern curved shoulder bag balancing minimalism and luxury, featherlight for effortless all-day wear.",
    price: 1100,
    sale_price: null,
    category: "shoulder",
    colors: [
      { name_ar: "أبيض كريمي", name_en: "Cream", hex: "#F4EFE6" },
      { name_ar: "بني شوكولاتة", name_en: "Espresso", hex: "#4E342E" },
    ],
    images: [],
    is_out_of_stock: false,
    is_featured: true,
    is_new: false,
    dimensions: "26 × 15 × 7 cm",
    material: "جلد نباتي ناعم / Smooth Vegan Leather",
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
  },
  {
    id: "demo-4",
    name_ar: "ميني باج سيلين",
    name_en: "Celine Mini Bag",
    description_ar:
      "ميني باج ساحرة للمناسبات والسهرات بإغلاق مغناطيسي محكم وسلسلة أنيقة.",
    description_en:
      "Statement mini bag designed for evenings and occasions with magnetic closure and delicate chain strap.",
    price: 890,
    sale_price: null,
    category: "mini",
    colors: [
      { name_ar: "فوشيا شاهي", name_en: "Shahy Pink", hex: "#EC0D68" },
      { name_ar: "أسود", name_en: "Black", hex: "#1A1617" },
    ],
    images: [],
    is_out_of_stock: true,
    is_featured: true,
    is_new: false,
    dimensions: "18 × 13 × 6 cm",
    material: "جلد ساتان فاخر / Satin-Finish Leatherette",
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
  },
];

export function readLocalDb(): LocalDatabase {
  try {
    if (!fs.existsSync(LOCAL_DB_FILE)) {
      const initial: LocalDatabase = {
        products: SEED_DEMO_PRODUCTS,
        orders: [],
        settings: DEFAULT_EMPTY_SETTINGS,
        reviews: [],
      };
      writeLocalDb(initial);
      return initial;
    }
    const raw = JSON.parse(fs.readFileSync(LOCAL_DB_FILE, "utf-8"));
    return {
      products: Array.isArray(raw.products) ? raw.products : SEED_DEMO_PRODUCTS,
      orders: Array.isArray(raw.orders) ? raw.orders : [],
      settings: { ...DEFAULT_EMPTY_SETTINGS, ...(raw.settings || {}) },
      shipping: Array.isArray(raw.shipping) ? raw.shipping : [],
      reviews: Array.isArray(raw.reviews) ? raw.reviews : [],
      alerts: raw.alerts || {},
    };
  } catch {
    return {
      products: SEED_DEMO_PRODUCTS,
      orders: [],
      settings: DEFAULT_EMPTY_SETTINGS,
      reviews: [],
    };
  }
}

export function writeLocalDb(db: LocalDatabase): void {
  if (process.env.VERCEL) {
    throw new Error(
      "Database not connected on Vercel. Please check FIREBASE_SERVICE_ACCOUNT_JSON in Vercel Environment Variables."
    );
  }
  if (!fs.existsSync(LOCAL_DATA_DIR)) {
    fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(LOCAL_DB_FILE, JSON.stringify(db, null, 2), "utf-8");
}


// ---------------- HELPERS ----------------

function toProduct(id: string, data: FirebaseFirestore.DocumentData): Product {
  return {
    id,
    name_ar: data.name_ar || "",
    name_en: data.name_en || "",
    description_ar: data.description_ar || "",
    description_en: data.description_en || "",
    price: Number(data.price || 0),
    sale_price:
      data.sale_price !== null && data.sale_price !== undefined
        ? Number(data.sale_price)
        : null,
    category: data.category || "tote",
    colors: Array.isArray(data.colors) ? data.colors : [],
    images: Array.isArray(data.images) ? data.images : [],
    is_out_of_stock: Boolean(data.is_out_of_stock),
    is_featured: Boolean(data.is_featured),
    is_new: Boolean(data.is_new),
    dimensions: data.dimensions || "",
    material: data.material || "",
    created_at: data.created_at || new Date().toISOString(),
    updated_at: data.updated_at,
  };
}

function toOrder(id: string, data: FirebaseFirestore.DocumentData): Order {
  return {
    id,
    order_number: data.order_number || "",
    customer_name: data.customer_name || "",
    customer_phone: data.customer_phone || "",
    governorate: data.governorate || "",
    governorate_code: data.governorate_code || "",
    city: data.city || "",
    address: data.address || "",
    notes: data.notes || "",
    payment_method: data.payment_method === "instapay" ? "instapay" : "cod",
    instapay_reference: data.instapay_reference || "",
    instapay_receipt_url: data.instapay_receipt_url || "",
    items: Array.isArray(data.items) ? data.items : [],
    subtotal: Number(data.subtotal || 0),
    shipping_fee: Number(data.shipping_fee || 0),
    total: Number(data.total || 0),
    status: data.status || "new",
    locale: data.locale === "ar" || data.locale === "en" ? data.locale : undefined,
    created_at: data.created_at || new Date().toISOString(),
  };
}

function toSettings(data: FirebaseFirestore.DocumentData | undefined): StoreSettings {
  const merged = { ...DEFAULT_EMPTY_SETTINGS, ...(data || {}) } as StoreSettings;
  merged.free_shipping_threshold =
    merged.free_shipping_threshold !== null &&
    merged.free_shipping_threshold !== undefined
      ? Number(merged.free_shipping_threshold)
      : null;
  return merged;
}

// ---------------- PRODUCTS ----------------

export async function getProducts(): Promise<Product[]> {
  const db = getDb();
  if (db) {
    const snap = await db
      .collection("products")
      .orderBy("created_at", "desc")
      .get();
    return snap.docs.map((d) => toProduct(d.id, d.data()));
  }
  return readLocalDb().products;
}

export async function getProductById(id: string): Promise<Product | null> {
  const db = getDb();
  if (db) {
    const doc = await db.collection("products").doc(id).get();
    if (!doc.exists) return null;
    return toProduct(doc.id, doc.data()!);
  }
  return readLocalDb().products.find((p) => p.id === id) || null;
}

export async function createProduct(
  input: Omit<Product, "id" | "created_at" | "updated_at">
): Promise<Product> {
  const now = new Date().toISOString();
  const db = getDb();
  if (db) {
    const ref = db.collection("products").doc();
    const data = { ...input, created_at: now, updated_at: now };
    await ref.set(data);
    return toProduct(ref.id, data);
  }
  const local = readLocalDb();
  const created: Product = {
    ...input,
    id: crypto.randomUUID(),
    created_at: now,
    updated_at: now,
  };
  local.products.unshift(created);
  writeLocalDb(local);
  return created;
}

export async function updateProduct(
  id: string,
  updates: Partial<Omit<Product, "id" | "created_at">>
): Promise<Product | null> {
  const db = getDb();
  if (db) {
    const ref = db.collection("products").doc(id);
    const existing = await ref.get();
    if (!existing.exists) return null;
    await ref.update({ ...updates, updated_at: new Date().toISOString() });
    const fresh = await ref.get();
    return toProduct(fresh.id, fresh.data()!);
  }
  const local = readLocalDb();
  const idx = local.products.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  local.products[idx] = {
    ...local.products[idx],
    ...updates,
    updated_at: new Date().toISOString(),
  };
  writeLocalDb(local);
  return local.products[idx];
}

export async function deleteProduct(id: string): Promise<boolean> {
  const db = getDb();
  if (db) {
    const ref = db.collection("products").doc(id);
    const existing = await ref.get();
    if (!existing.exists) return false;
    await ref.delete();
    return true;
  }
  const local = readLocalDb();
  const before = local.products.length;
  local.products = local.products.filter((p) => p.id !== id);
  writeLocalDb(local);
  return local.products.length < before;
}

// ---------------- SETTINGS ----------------

export async function getStoreSettings(): Promise<StoreSettings> {
  const db = getDb();
  if (db) {
    const doc = await db.collection("settings").doc("store").get();
    return toSettings(doc.exists ? doc.data() : undefined);
  }
  return readLocalDb().settings;
}

export async function updateStoreSettings(
  updates: Partial<StoreSettings>
): Promise<StoreSettings> {
  const db = getDb();
  if (db) {
    const ref = db.collection("settings").doc("store");
    await ref.set(
      { ...updates, updated_at: new Date().toISOString() },
      { merge: true }
    );
    const fresh = await ref.get();
    return toSettings(fresh.data());
  }
  const local = readLocalDb();
  local.settings = { ...local.settings, ...updates };
  writeLocalDb(local);
  return local.settings;
}

// ---------------- ORDER ALERTS ----------------

const EMPTY_ALERT_SETTINGS: AlertSettings = {
  telegram_chat_id: "",
  telegram_chat_title: "",
  last_error: "",
  last_error_at: "",
};

export async function getAlertSettings(): Promise<AlertSettings> {
  const db = getDb();
  if (db) {
    const doc = await db.collection("settings").doc("alerts").get();
    return { ...EMPTY_ALERT_SETTINGS, ...doc.data() };
  }
  return { ...EMPTY_ALERT_SETTINGS, ...readLocalDb().alerts };
}

/**
 * Saves the updates. With `onlyIf`, saves only while the stored values still
 * match it, and returns false when something else changed them first.
 */
export async function updateAlertSettings(
  updates: Partial<AlertSettings>,
  onlyIf: Partial<AlertSettings> = {}
): Promise<boolean> {
  const matches = (saved: Partial<AlertSettings> | undefined) => {
    const current = { ...EMPTY_ALERT_SETTINGS, ...saved };
    return (Object.keys(onlyIf) as (keyof AlertSettings)[]).every(
      (key) => current[key] === onlyIf[key]
    );
  };

  const db = getDb();
  if (db) {
    const ref = db.collection("settings").doc("alerts");
    return db.runTransaction(async (tx) => {
      if (!matches((await tx.get(ref)).data())) return false;
      tx.set(ref, updates, { merge: true });
      return true;
    });
  }
  const local = readLocalDb();
  if (!matches(local.alerts)) return false;
  writeLocalDb({ ...local, alerts: { ...local.alerts, ...updates } });
  return true;
}

// ---------------- SHIPPING ZONES ----------------

/** Every governorate, active or not, with the owner's saved edits applied. */
export async function getGovernorates(): Promise<Governorate[]> {
  const db = getDb();
  if (db) {
    const doc = await db.collection("settings").doc("shipping").get();
    const saved = doc.data()?.governorates;
    return applyGovernorateUpdates(
      DEFAULT_GOVERNORATES,
      Array.isArray(saved) ? saved : []
    );
  }
  return applyGovernorateUpdates(DEFAULT_GOVERNORATES, readLocalDb().shipping ?? []);
}

/** Merges the given rows into what is stored, leaving every other row untouched. */
export async function updateGovernorates(
  updates: GovernorateUpdate[]
): Promise<Governorate[]> {
  const merge = (saved: unknown) => {
    const governorates = applyGovernorateUpdates(
      applyGovernorateUpdates(DEFAULT_GOVERNORATES, Array.isArray(saved) ? saved : []),
      updates
    );
    const rows: GovernorateUpdate[] = governorates.map(
      ({ code, fee, eta_en, eta_ar, active }) => ({ code, fee, eta_en, eta_ar, active })
    );
    return { governorates, rows };
  };

  const db = getDb();
  if (db) {
    const ref = db.collection("settings").doc("shipping");
    return db.runTransaction(async (tx) => {
      const doc = await tx.get(ref);
      const { governorates, rows } = merge(doc.data()?.governorates);
      tx.set(ref, { governorates: rows, updated_at: new Date().toISOString() });
      return governorates;
    });
  }
  const local = readLocalDb();
  const { governorates, rows } = merge(local.shipping);
  writeLocalDb({ ...local, shipping: rows });
  return governorates;
}

// ---------------- ORDERS ----------------

export async function getOrders(): Promise<Order[]> {
  const db = getDb();
  if (db) {
    const snap = await db
      .collection("orders")
      .orderBy("created_at", "desc")
      .get();
    return snap.docs.map((d) => toOrder(d.id, d.data()));
  }
  return readLocalDb().orders;
}

/** Usually one order. The number's random part is short, so two can match by chance. */
export async function getOrdersByNumber(orderNumber: string): Promise<Order[]> {
  const db = getDb();
  if (db) {
    const snap = await db
      .collection("orders")
      .where("order_number", "==", orderNumber)
      .get();
    return snap.docs.map((d) => toOrder(d.id, d.data()));
  }
  return readLocalDb().orders.filter((o) => o.order_number === orderNumber);
}

export async function createOrder(
  input: Omit<Order, "id" | "order_number" | "status" | "created_at">
): Promise<Order> {
  const shortCode = crypto.randomBytes(2).toString("hex").toUpperCase();
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  const order_number = `SHY-${datePart}-${shortCode}`;
  const created_at = new Date().toISOString();

  const db = getDb();
  if (db) {
    const ref = db.collection("orders").doc();
    const data = { ...input, order_number, status: "new", created_at };
    await ref.set(data);
    return toOrder(ref.id, data);
  }

  const local = readLocalDb();
  const created: Order = {
    ...input,
    id: crypto.randomUUID(),
    order_number,
    status: "new",
    created_at,
  };
  local.orders.unshift(created);
  writeLocalDb(local);
  return created;
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus
): Promise<Order | null> {
  const db = getDb();
  if (db) {
    const ref = db.collection("orders").doc(id);
    const existing = await ref.get();
    if (!existing.exists) return null;
    await ref.update({ status });
    const fresh = await ref.get();
    return toOrder(fresh.id, fresh.data()!);
  }
  const local = readLocalDb();
  const idx = local.orders.findIndex((o) => o.id === id);
  if (idx === -1) return null;
  local.orders[idx] = { ...local.orders[idx], status };
  writeLocalDb(local);
  return local.orders[idx];
}

export async function deleteOrder(id: string): Promise<boolean> {
  const db = getDb();
  if (db) {
    const ref = db.collection("orders").doc(id);
    const existing = await ref.get();
    if (!existing.exists) return false;
    await ref.delete();
    return true;
  }
  const local = readLocalDb();
  const before = local.orders.length;
  local.orders = local.orders.filter((o) => o.id !== id);
  writeLocalDb(local);
  return local.orders.length < before;
}

// ---------------- IMAGE UPLOADS (Vercel Blob, local fallback) ----------------

export async function uploadStoreImage(
  buffer: Buffer,
  contentType: string,
  folder: "products" | "hero" | "receipts" | "reviews"
): Promise<string> {
  const extMap: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif",
  };
  const ext = extMap[contentType] || "jpg";
  const fileName = `${folder}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;

  if (isBlobConfigured()) {
    const { put } = await import("@vercel/blob");
    await put(fileName, buffer, {
      access: "private",
      contentType,
      addRandomSuffix: false,
    });
    return `/api/media?pathname=${encodeURIComponent(fileName)}`;
  }

  // Local fallback saves to public/uploads so images render immediately on localhost
  const targetDir = path.join(LOCAL_UPLOADS_DIR, folder);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  const localFileName = path.basename(fileName);
  fs.writeFileSync(path.join(targetDir, localFileName), buffer);
  return `/uploads/${folder}/${localFileName}`;
}

const STORED_IMAGE_NAME = /^(products|hero)\/[a-zA-Z0-9._-]+$/;

/** Reads back a product or hero photo saved by uploadStoreImage. Null for anything else. */
export async function readStoreImage(url: string): Promise<Buffer | null> {
  const { pathname, searchParams } = new URL(url, "https://store.invalid");
  const fileName =
    pathname === "/api/media"
      ? searchParams.get("pathname") || ""
      : pathname.replace(/^\/uploads\//, "");
  if (!STORED_IMAGE_NAME.test(fileName)) return null;

  if (pathname === "/api/media") {
    if (!isBlobConfigured()) return null;
    const { get } = await import("@vercel/blob");
    const result = await get(fileName, { access: "private" });
    if (!result || result.statusCode !== 200) return null;
    return Buffer.from(await new Response(result.stream).arrayBuffer());
  }

  const filePath = path.join(LOCAL_UPLOADS_DIR, fileName);
  return fs.existsSync(filePath) ? fs.readFileSync(filePath) : null;
}

export async function deleteStoreImages(urls: string[]): Promise<void> {
  if (urls.length === 0) return;
  if (isBlobConfigured()) {
    const { del } = await import("@vercel/blob");
    await del(
      urls.map((url) => new URL(url, "https://store.invalid").searchParams.get("pathname")!)
    );
    return;
  }
  for (const url of urls) {
    fs.rmSync(path.join(process.cwd(), "public", url), { force: true });
  }
}
