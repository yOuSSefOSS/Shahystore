export type Locale = "ar" | "en";

export type CategoryId =
  | "tote"
  | "crossbody"
  | "shoulder"
  | "clutch"
  | "mini"
  | "wallet"
  | "charms";

export interface ProductColor {
  name_ar: string;
  name_en: string;
  hex: string;
}

export interface Product {
  id: string;
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  price: number;
  sale_price: number | null;
  category: CategoryId;
  colors: ProductColor[];
  images: string[];
  is_out_of_stock: boolean;
  is_featured: boolean;
  is_new: boolean;
  dimensions: string;
  material: string;
  created_at: string;
  updated_at?: string;
}

export interface StoreSettings {
  instagram_url: string;
  whatsapp_number: string;
  phone_number: string;
  email: string;
  instapay_handle: string;
  instapay_name: string;
  instapay_instructions_ar: string;
  instapay_instructions_en: string;
  free_shipping_threshold: number | null;
  hero_image_url: string;
  hero_title_ar: string;
  hero_title_en: string;
  hero_subtitle_ar: string;
  hero_subtitle_en: string;
  about_ar: string;
  about_en: string;
}

/** Where new-order alerts go. Kept apart from StoreSettings, which is public. */
export interface AlertSettings {
  telegram_chat_id: string;
  telegram_chat_title: string;
  /** Why the last alert failed. Empty when it was delivered. */
  last_error: string;
  last_error_at: string;
}

/** A place the store can deliver to, with its own fee and delivery time. */
export interface Governorate {
  code: string;
  name_ar: string;
  name_en: string;
  zone: string;
  fee: number;
  eta_ar: string;
  eta_en: string;
  active: boolean;
}

export type PaymentMethod = "cod" | "instapay";

export type OrderStatus =
  | "new"
  | "confirmed"
  | "shipped"
  | "delivered"
  | "cancelled";

export interface OrderItem {
  productId: string;
  name_ar: string;
  name_en: string;
  price: number;
  quantity: number;
  color_ar?: string;
  color_en?: string;
  color_hex?: string;
  image?: string;
}

export interface Order {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  governorate: string;
  governorate_code: string;
  city: string;
  address: string;
  notes: string;
  payment_method: PaymentMethod;
  instapay_reference: string;
  instapay_receipt_url: string;
  items: OrderItem[];
  subtotal: number;
  shipping_fee: number;
  total: number;
  status: OrderStatus;
  /** Language the customer ordered in. Missing on orders placed before it was recorded. */
  locale?: Locale;
  created_at: string;
}

export type ReviewStatus = "pending" | "approved" | "hidden";

/** A customer's review of a bag they received. Shown only once approved. */
export interface Review {
  id: string;
  product_id: string;
  product_name_ar: string;
  product_name_en: string;
  order_number: string;
  name: string;
  rating: number;
  comment: string;
  photos: string[];
  status: ReviewStatus;
  created_at: string;
}

/** What a customer sees on the public tracking page. Holds no personal details. */
export interface TrackedOrder
  extends Pick<Order, "order_number" | "status" | "created_at" | "shipping_fee" | "total"> {
  items: Omit<OrderItem, "productId" | "color_hex">[];
}

export interface CartItem {
  key: string; // productId + color hex
  productId: string;
  name_ar: string;
  name_en: string;
  price: number;
  quantity: number;
  color?: ProductColor;
  image?: string;
}
