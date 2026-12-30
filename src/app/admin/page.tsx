"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  MessageSquareHeart,
  Package,
  Pencil,
  Plus,
  Settings as SettingsIcon,
  ShieldAlert,
  ShoppingBag,
  Star,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { ShahyLogo } from "@/components/ShahyLogo";
import { useStore } from "@/components/StoreProvider";
import {
  CATEGORIES,
  formatPrice,
  getCategoryLabel,
  getOrderStatusLabel,
  PRESET_COLORS,
} from "@/lib/i18n";
import {
  CategoryId,
  Order,
  OrderStatus,
  Product,
  ProductColor,
  Review,
  StoreSettings,
} from "@/lib/types";
import { DEFAULT_EMPTY_SETTINGS } from "@/lib/store-defaults";
import { ImageCropModal } from "@/components/admin/ImageCropModal";
import { SalesSummary } from "@/components/admin/SalesSummary";
import { OrderAlerts } from "@/components/admin/OrderAlerts";
import { ReviewsManager } from "@/components/admin/ReviewsManager";
import { ShippingManager } from "@/components/admin/ShippingManager";
import { formatOrderLocation } from "@/lib/shipping";
import {
  buildAdminOrderWhatsAppUrl,
  isValidWhatsAppPhone,
} from "@/lib/whatsapp";

type AdminTab =
  | "products"
  | "orders"
  | "sales"
  | "reviews"
  | "shipping"
  | "settings";

interface ProductFormState {
  id?: string;
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  price: string;
  sale_price: string;
  category: CategoryId;
  colors: ProductColor[];
  images: string[];
  is_out_of_stock: boolean;
  is_featured: boolean;
  is_new: boolean;
  dimensions: string;
  material: string;
}

const EMPTY_PRODUCT_FORM: ProductFormState = {
  name_ar: "",
  name_en: "",
  description_ar: "",
  description_en: "",
  price: "",
  sale_price: "",
  category: "tote",
  colors: [PRESET_COLORS[0]],
  images: [],
  is_out_of_stock: false,
  is_featured: true,
  is_new: true,
  dimensions: "",
  material: "",
};

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** WhatsApp message that matches the order's current status. */
const WHATSAPP_CURRENT_LABEL: Record<OrderStatus, { ar: string; en: string }> = {
  new: { ar: "اطلبي من العميلة التأكيد", en: "Ask customer to confirm" },
  confirmed: { ar: "إرسال رسالة التأكيد", en: "Send confirmation" },
  shipped: { ar: "إرسال رسالة الشحن", en: "Send shipping update" },
  delivered: { ar: "إرسال رسالة شكر", en: "Send thank-you" },
  cancelled: { ar: "إرسال رسالة الإلغاء", en: "Send cancellation" },
};

/** One click that moves the order forward and opens the matching message. */
const WHATSAPP_NEXT_STEP: Partial<
  Record<OrderStatus, { status: OrderStatus; ar: string; en: string }>
> = {
  new: {
    status: "confirmed",
    ar: "تأكيد الطلب وإبلاغ العميلة",
    en: "Confirm order & message",
  },
  confirmed: {
    status: "shipped",
    ar: "تم الشحن وإبلاغ العميلة",
    en: "Mark shipped & message",
  },
  shipped: {
    status: "delivered",
    ar: "تم التوصيل وإبلاغ العميلة",
    en: "Mark delivered & message",
  },
};

export default function AdminPage() {
  const { locale, toggleLocale, refreshSettings, showToast } = useStore();
  const isAr = locale === "ar";

  // Auth & Rate Limit State
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [lockedSeconds, setLockedSeconds] = useState(0);
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(null);

  // Workspace State
  const [activeTab, setActiveTab] = useState<AdminTab>("products");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsFailed, setReviewsFailed] = useState(false);
  const pendingReviews = reviews.filter((r) => r.status === "pending").length;
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [settingsForm, setSettingsForm] = useState<StoreSettings>(
    DEFAULT_EMPTY_SETTINGS
  );
  const [loadingData, setLoadingData] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Order opened from a Telegram alert (/admin?order=<id>)
  const [linkedOrderId, setLinkedOrderId] = useState("");

  // Product Editor Modal State
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_PRODUCT_FORM);
  const [savingProduct, setSavingProduct] = useState(false);
  const [customColorHex, setCustomColorHex] = useState("#EC0D68");
  const [customColorNameAr, setCustomColorNameAr] = useState("");

  // Image Cropper State
  const [cropTarget, setCropTarget] = useState<{
    src: string;
    mode: "product" | "hero";
  } | null>(null);

  // Countdown ticker for rate limit lockout
  useEffect(() => {
    if (lockedSeconds <= 0) return;
    const interval = setInterval(() => {
      setLockedSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [lockedSeconds]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("order");
    if (!id) return;
    setLinkedOrderId(id);
    setActiveTab("orders");
  }, []);

  useEffect(() => {
    if (!linkedOrderId || loadingData || orders.length === 0) return;
    document
      .getElementById(`order-${linkedOrderId}`)
      ?.scrollIntoView({ block: "center" });
    // Only when the orders first appear, not after each status change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkedOrderId, loadingData]);

  const loadAllData = useCallback(async () => {
    setLoadingData(true);
    setOrdersLoaded(false);
    try {
      const [pRes, oRes, sRes, rRes] = await Promise.all([
        fetch("/api/products", { cache: "no-store" }),
        fetch("/api/orders", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
        // Caught here so a reviews problem can't blank the bags and orders
        fetch("/api/admin/reviews", { cache: "no-store" }).catch(() => null),
      ]);
      if (pRes.ok) {
        const d = await pRes.json();
        setProducts(d.products || []);
      }
      if (oRes.ok) {
        const d = await oRes.json();
        setOrders(d.orders || []);
        setOrdersLoaded(true);
      }
      if (sRes.ok) {
        const d = await sRes.json();
        if (d.settings) setSettingsForm(d.settings);
      }
      setReviewsFailed(!rRes?.ok);
      if (rRes?.ok) {
        const d = await rRes.json();
        setReviews(d.reviews || []);
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/admin/login", { cache: "no-store" });
        const data = await res.json();
        setAuthenticated(Boolean(data.authenticated));
        setCloudConnected(Boolean(data.cloudConnected));
        if (data.rateLimit?.locked) {
          setLockedSeconds(data.rateLimit.retryAfterSeconds || 60);
        }
        if (typeof data.rateLimit?.remainingAttempts === "number") {
          setRemainingAttempts(data.rateLimit.remainingAttempts);
        }
        if (data.authenticated) {
          await loadAllData();
        }
      } finally {
        setCheckingAuth(false);
      }
    })();
  }, [loadAllData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockedSeconds > 0) return;
    setLoggingIn(true);
    setLoginError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 429 || data.locked) {
          setLockedSeconds(data.retryAfterSeconds || 900);
          setRemainingAttempts(0);
          setLoginError(
            isAr
              ? "تم قفل الدخول مؤقتاً بسبب كثرة المحاولات الخاطئة."
              : "Access temporarily locked due to too many failed attempts."
          );
        } else {
          if (typeof data.remainingAttempts === "number") {
            setRemainingAttempts(data.remainingAttempts);
          }
          setLoginError(
            isAr ? "كلمة المرور غير صحيحة" : "Incorrect password"
          );
        }
        return;
      }
      setPassword("");
      setAuthenticated(true);
      setCloudConnected(Boolean(data.cloudConnected));
      await loadAllData();
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/login", { method: "DELETE" });
    setAuthenticated(false);
  };

  // ---------------- PRODUCT ACTIONS ----------------

  const openNewProduct = () => {
    setForm(EMPTY_PRODUCT_FORM);
    setEditorOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setForm({
      id: p.id,
      name_ar: p.name_ar,
      name_en: p.name_en,
      description_ar: p.description_ar,
      description_en: p.description_en,
      price: String(p.price),
      sale_price: p.sale_price ? String(p.sale_price) : "",
      category: p.category,
      colors: p.colors || [],
      images: p.images || [],
      is_out_of_stock: p.is_out_of_stock,
      is_featured: p.is_featured,
      is_new: p.is_new,
      dimensions: p.dimensions || "",
      material: p.material || "",
    });
    setEditorOpen(true);
  };

  const handleFileSelectForCrop = (
    e: React.ChangeEvent<HTMLInputElement>,
    mode: "product" | "hero"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCropTarget({ src: reader.result, mode });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCroppedUpload = async (blob: Blob) => {
    if (!cropTarget) return;
    const fd = new FormData();
    fd.append("file", blob, "cropped.jpg");
    fd.append("folder", cropTarget.mode === "hero" ? "hero" : "products");

    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Upload failed");
      return;
    }

    if (cropTarget.mode === "hero") {
      setSettingsForm((prev) => ({ ...prev, hero_image_url: data.url }));
      showToast(isAr ? "تم رفع صورة الواجهة بنجاح" : "Hero image uploaded");
    } else {
      setForm((prev) => ({ ...prev, images: [...prev.images, data.url] }));
      showToast(isAr ? "تمت إضافة الصورة للمنتج" : "Photo added to product");
    }
    setCropTarget(null);
  };

  const makeCoverImage = (idx: number) => {
    setForm((prev) => {
      const imgs = [...prev.images];
      const [chosen] = imgs.splice(idx, 1);
      imgs.unshift(chosen);
      return { ...prev, images: imgs };
    });
  };

  const removeImage = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }));
  };

  const togglePresetColor = (c: ProductColor) => {
    setForm((prev) => {
      const exists = prev.colors.some((x) => x.hex === c.hex);
      return {
        ...prev,
        colors: exists
          ? prev.colors.filter((x) => x.hex !== c.hex)
          : [...prev.colors, c],
      };
    });
  };

  const addCustomColor = () => {
    const label = customColorNameAr.trim() || customColorHex;
    setForm((prev) => {
      if (prev.colors.some((x) => x.hex.toLowerCase() === customColorHex.toLowerCase())) {
        return prev;
      }
      return {
        ...prev,
        colors: [
          ...prev.colors,
          { name_ar: label, name_en: label, hex: customColorHex },
        ],
      };
    });
    setCustomColorNameAr("");
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const payload = {
        name_ar: form.name_ar,
        name_en: form.name_en,
        description_ar: form.description_ar,
        description_en: form.description_en,
        price: Number(form.price),
        sale_price: form.sale_price ? Number(form.sale_price) : null,
        category: form.category,
        colors: form.colors,
        images: form.images,
        is_out_of_stock: form.is_out_of_stock,
        is_featured: form.is_featured,
        is_new: form.is_new,
        dimensions: form.dimensions,
        material: form.material,
      };

      const url = form.id ? `/api/products/${form.id}` : "/api/products";
      const method = form.id ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Error saving product");
        return;
      }

      if (form.id) {
        setProducts((prev) =>
          prev.map((p) => (p.id === form.id ? data.product : p))
        );
        showToast(isAr ? "تم تحديث الشنطة بنجاح" : "Bag updated");
      } else {
        setProducts((prev) => [data.product, ...prev]);
        showToast(isAr ? "تمت إضافة الشنطة للمتجر!" : "Bag added to store!");
      }
      setEditorOpen(false);
    } finally {
      setSavingProduct(false);
    }
  };

  const handleQuickToggleOutOfStock = async (p: Product) => {
    const nextVal = !p.is_out_of_stock;
    setProducts((prev) =>
      prev.map((x) => (x.id === p.id ? { ...x, is_out_of_stock: nextVal } : x))
    );
    const res = await fetch(`/api/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_out_of_stock: nextVal }),
    });
    if (!res.ok) {
      // revert on error
      setProducts((prev) =>
        prev.map((x) => (x.id === p.id ? { ...x, is_out_of_stock: !nextVal } : x))
      );
      return;
    }
    showToast(
      nextVal
        ? isAr
          ? "تم التحويل إلى: نفذت الكمية"
          : "Marked as Out of Stock"
        : isAr
        ? "تم التحويل إلى: متوفر"
        : "Marked as Available"
    );
  };

  const handleDeleteProduct = async (p: Product) => {
    const confirmed = window.confirm(
      isAr
        ? `هل أنتِ متأكدة من حذف "${p.name_ar}" نهائياً؟`
        : `Delete "${p.name_en || p.name_ar}" permanently?`
    );
    if (!confirmed) return;
    const res = await fetch(`/api/products/${p.id}`, { method: "DELETE" });
    if (res.ok) {
      setProducts((prev) => prev.filter((x) => x.id !== p.id));
      showToast(isAr ? "تم حذف المنتج" : "Product deleted");
    }
  };

  // ---------------- ORDERS & SETTINGS ACTIONS ----------------

  const handleOrderStatusChange = async (
    id: string,
    status: OrderStatus
  ): Promise<boolean> => {
    const res = await fetch("/api/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    }).catch(() => null);
    if (res?.ok) {
      const data = await res.json();
      setOrders((prev) => prev.map((o) => (o.id === id ? data.order : o)));
      showToast(isAr ? "تم تحديث حالة الطلب" : "Order status updated");
    } else {
      showToast(
        isAr ? "فشل تحديث حالة الطلب" : "Failed to update order status"
      );
    }
    return Boolean(res?.ok);
  };

  /** Moves the order forward, then opens the matching message only if that worked. */
  const handleNextStep = async (
    id: string,
    status: OrderStatus,
    whatsappUrl: string
  ) => {
    // Opened before the request: browsers block windows opened later
    const win = window.open("", "_blank");
    if (win) win.opener = null;
    if (await handleOrderStatusChange(id, status)) {
      if (win) win.location.href = whatsappUrl;
    } else {
      win?.close();
    }
  };

  const handleDeleteOrder = async (order: Order) => {
    const confirmed = window.confirm(
      isAr
        ? `هل أنتِ متأكدة من حذف الطلب "${order.order_number}" نهائياً؟`
        : `Delete order "${order.order_number}" permanently?`
    );
    if (!confirmed) return;
    const res = await fetch(
      `/api/orders?id=${encodeURIComponent(order.id)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
      showToast(isAr ? "تم حذف الطلب" : "Order deleted");
    } else {
      const data = await res.json().catch(() => null);
      showToast(data?.error || (isAr ? "فشل حذف الطلب" : "Failed to delete order"));
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsForm),
      });
      if (res.ok) {
        const data = await res.json();
        setSettingsForm(data.settings);
        await refreshSettings();
        showToast(isAr ? "تم حفظ إعدادات المتجر بنجاح!" : "Settings saved!");
      }
    } finally {
      setSavingSettings(false);
    }
  };

  // ---------------- RENDER: LOADING ----------------
  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FBF1F0]">
        <Loader2 className="w-7 h-7 animate-spin text-[#EC0D68]" />
      </div>
    );
  }

  // ---------------- RENDER: RATE-LIMITED LOGIN ----------------
  if (!authenticated) {
    const isLocked = lockedSeconds > 0;
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#F6E2E1] via-[#FBF1F0] to-[#FFFDFC] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md rounded-[28px] bg-white border border-[#EDD8D7] shadow-xl p-8 space-y-6">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="text-xs font-semibold text-[#6C6064] hover:text-[#EC0D68] inline-flex items-center gap-1"
            >
              {isAr ? (
                <ArrowRight className="w-3.5 h-3.5" />
              ) : (
                <ArrowLeft className="w-3.5 h-3.5" />
              )}
              <span>{isAr ? "العودة للمتجر" : "Back to Store"}</span>
            </Link>
            <button
              type="button"
              onClick={toggleLocale}
              className="px-2.5 py-1 rounded-full border border-[#EDD8D7] text-xs font-semibold cursor-pointer"
            >
              {isAr ? "EN" : "عربي"}
            </button>
          </div>

          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <ShahyLogo variant="full" />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1A1617]">
              {isAr ? "لوحة تحكم صاحبة المتجر" : "Store Owner Dashboard"}
            </h1>
            <p className="text-xs text-[#6C6064]">
              {isAr
                ? "أدخلي كلمة المرور لإدارة الشنط والصور والطلبات"
                : "Enter your password to manage bags, photos, and orders"}
            </p>
          </div>

          {isLocked ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-5 text-center space-y-2">
              <ShieldAlert className="w-8 h-8 text-red-600 mx-auto" />
              <p className="text-sm font-bold text-red-800">
                {isAr
                  ? "تم قفل تسجيل الدخول مؤقتاً للحماية"
                  : "Login Temporarily Locked"}
              </p>
              <p className="text-xs text-red-700">
                {isAr
                  ? "حاولي مرة أخرى بعد:"
                  : "Please try again in:"}
              </p>
              <p
                dir="ltr"
                className="text-2xl font-mono font-extrabold text-red-700"
              >
                {formatCountdown(lockedSeconds)}
              </p>
            </div>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1A1617] mb-1.5">
                  {isAr ? "كلمة المرور" : "Password"}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#6C6064] absolute top-1/2 -translate-y-1/2 start-3.5" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full ps-10 pe-4 py-3 rounded-xl border border-[#EDD8D7] bg-[#FFFDFC] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
              </div>

              {loginError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 space-y-0.5">
                  <p className="font-semibold">{loginError}</p>
                  {remainingAttempts !== null && remainingAttempts > 0 && (
                    <p>
                      {isAr
                        ? `المحاولات المتبقية قبل القفل: ${remainingAttempts}`
                        : `Remaining attempts before lockout: ${remainingAttempts}`}
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={loggingIn}
                className="w-full py-3.5 rounded-full bg-[#EC0D68] hover:bg-[#C90856] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-[#EC0D68]/25 cursor-pointer"
              >
                {loggingIn && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{isAr ? "دخول للوحة التحكم" : "Sign In"}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ---------------- RENDER: ADMIN WORKSPACE ----------------
  return (
    <div className="min-h-screen bg-[#FBF1F0]/60 pb-16">
      {/* Top Admin Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#EDD8D7]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ShahyLogo variant="navbar" />
            <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-[#F6E2E1] text-[#EC0D68] text-[11px] font-bold">
              {isAr ? "لوحة الإدارة" : "Admin"}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span
              className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold ${
                cloudConnected
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-amber-50 text-amber-800 border border-amber-200"
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>
                {cloudConnected
                  ? isAr
                    ? "متصل بقاعدة البيانات"
                    : "Cloud Database Connected"
                  : isAr
                  ? "وضع المعاينة المحلية"
                  : "Local Preview Mode"}
              </span>
            </span>

            <Link
              href="/"
              target="_blank"
              className="px-3 py-1.5 rounded-full border border-[#EDD8D7] text-xs font-semibold text-[#1A1617] hover:border-[#EC0D68] inline-flex items-center gap-1.5"
            >
              <span>{isAr ? "معاينة المتجر" : "View Store"}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            <button
              type="button"
              onClick={toggleLocale}
              className="px-2.5 py-1.5 rounded-full border border-[#EDD8D7] text-xs font-semibold cursor-pointer"
            >
              {isAr ? "EN" : "عربي"}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-full text-[#6C6064] hover:text-red-600 hover:bg-red-50 cursor-pointer"
              title={isAr ? "تسجيل الخروج" : "Sign Out"}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Simple Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex flex-wrap p-1 rounded-2xl bg-white border border-[#EDD8D7] shadow-xs">
            {[
              {
                id: "products" as AdminTab,
                icon: ShoppingBag,
                label: isAr
                  ? `الشنط والمنتجات (${products.length})`
                  : `Bags (${products.length})`,
              },
              {
                id: "orders" as AdminTab,
                icon: Package,
                label: isAr
                  ? `الطلبات (${orders.length})`
                  : `Orders (${orders.length})`,
              },
              {
                id: "sales" as AdminTab,
                icon: BarChart3,
                label: isAr ? "المبيعات" : "Sales",
              },
              {
                id: "reviews" as AdminTab,
                icon: MessageSquareHeart,
                label:
                  (isAr ? "التقييمات" : "Reviews") +
                  (pendingReviews > 0
                    ? isAr
                      ? ` (${pendingReviews} جديد)`
                      : ` (${pendingReviews} new)`
                    : ""),
              },
              {
                id: "shipping" as AdminTab,
                icon: Truck,
                label: isAr ? "الشحن" : "Shipping",
              },
              {
                id: "settings" as AdminTab,
                icon: SettingsIcon,
                label: isAr ? "إعدادات المتجر" : "Store Settings",
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-[#EC0D68] text-white shadow-sm"
                    : "text-[#6C6064] hover:text-[#1A1617]"
                }`}
              >
                <tab.icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {activeTab === "products" && (
            <button
              type="button"
              onClick={openNewProduct}
              className="px-5 py-3 rounded-full bg-[#1A1617] hover:bg-[#EC0D68] text-white text-sm font-bold inline-flex items-center gap-2 shadow-md transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? "إضافة شنطة جديدة" : "Add New Bag"}</span>
            </button>
          )}
        </div>

        {loadingData && (
          <div className="py-12 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#EC0D68]" />
          </div>
        )}

        {/* ==================== TAB 1: PRODUCTS ==================== */}
        {!loadingData && activeTab === "products" && (
          <div className="space-y-4">
            {products.length === 0 ? (
              <div className="rounded-3xl bg-white border border-[#EDD8D7] p-14 text-center space-y-4">
                <ShoppingBag className="w-10 h-10 text-[#EC0D68] mx-auto" />
                <h2 className="text-lg font-bold text-[#1A1617]">
                  {isAr ? "لا توجد شنط مضافة بعد" : "No bags added yet"}
                </h2>
                <p className="text-sm text-[#6C6064]">
                  {isAr
                    ? "اضغطي على زر إضافة شنطة جديدة وارفعي صورك بكل سهولة"
                    : "Click Add New Bag to upload your photos and publish"}
                </p>
                <button
                  type="button"
                  onClick={openNewProduct}
                  className="px-6 py-3 rounded-full bg-[#EC0D68] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isAr ? "إضافة أول شنطة" : "Add First Bag"}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {products.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl bg-white border border-[#EDD8D7] overflow-hidden shadow-xs flex flex-col"
                  >
                    <div className="relative aspect-[4/5] bg-[#F6E2E1]">
                      {p.images?.[0] ? (
                        <img
                          src={p.images[0]}
                          alt={p.name_ar}
                          className={`w-full h-full object-cover ${
                            p.is_out_of_stock ? "grayscale-[75%] brightness-90" : ""
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-xs text-[#6C6064] gap-2">
                          <img
                            src="/brand/shahy-logo-mark.svg"
                            alt="Shahy"
                            className="w-10 h-10 opacity-40"
                          />
                          <span>{isAr ? "بدون صورة" : "No photo"}</span>
                        </div>
                      )}

                      {p.is_out_of_stock && (
                        <div className="absolute inset-0 bg-neutral-700/45 flex items-center justify-center">
                          <span className="px-3.5 py-1 rounded-full bg-neutral-900/85 text-white text-xs font-bold">
                            {isAr ? "نفذت الكمية" : "Out of Stock"}
                          </span>
                        </div>
                      )}

                      {p.images.length > 1 && (
                        <span className="absolute bottom-2.5 end-2.5 px-2 py-0.5 rounded-full bg-black/65 text-white text-[11px] font-semibold">
                          {p.images.length} {isAr ? "صور" : "photos"}
                        </span>
                      )}
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <p className="text-[11px] text-[#6C6064]">
                          {getCategoryLabel(p.category, locale)}
                        </p>
                        <h3 className="text-sm font-bold text-[#1A1617] line-clamp-1 mt-0.5">
                          {isAr ? p.name_ar : p.name_en || p.name_ar}
                        </h3>
                        <p className="text-sm font-extrabold text-[#EC0D68] mt-1">
                          {formatPrice(
                            p.sale_price && p.sale_price > 0
                              ? p.sale_price
                              : p.price,
                            locale
                          )}
                        </p>
                      </div>

                      {/* Super Easy 1-Click Controls */}
                      <div className="space-y-2 pt-2 border-t border-[#F6E2E1]">
                        <button
                          type="button"
                          onClick={() => handleQuickToggleOutOfStock(p)}
                          className={`w-full py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            p.is_out_of_stock
                              ? "bg-neutral-200 text-neutral-700 hover:bg-emerald-100 hover:text-emerald-800"
                              : "bg-emerald-50 text-emerald-700 hover:bg-neutral-200 hover:text-neutral-700"
                          }`}
                        >
                          {p.is_out_of_stock
                            ? isAr
                              ? "الحالة: نفذت الكمية (اضغطي للإتاحة)"
                              : "Status: Out of Stock (Click to Restock)"
                            : isAr
                            ? "الحالة: متوفر (اضغطي لنفاد الكمية)"
                            : "Status: Available (Click for Out of Stock)"}
                        </button>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProduct(p)}
                            className="py-2 rounded-xl bg-[#FBF1F0] hover:bg-[#F6E2E1] text-[#1A1617] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 text-[#EC0D68]" />
                            <span>{isAr ? "تعديل" : "Edit"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p)}
                            className="py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isAr ? "حذف" : "Delete"}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 2: ORDERS ==================== */}
        {!loadingData && activeTab === "orders" && (
          <div className="space-y-4">
            {!isValidWhatsAppPhone(settingsForm.whatsapp_number) && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-amber-900">
                  {isAr
                    ? "رقم واتساب المتجر غير مضاف أو غير صحيح، فالعميلات مش هيقدروا يبعتوا طلباتهم على واتساب."
                    : "The store's WhatsApp number is missing or invalid, so customers can't send you their orders on WhatsApp."}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("settings")}
                  className="px-4 py-2 rounded-full bg-[#1A1617] text-white text-xs font-bold cursor-pointer"
                >
                  {isAr ? "إضافة الرقم" : "Add number"}
                </button>
              </div>
            )}
            {orders.length === 0 ? (
              <div className="rounded-3xl bg-white border border-[#EDD8D7] p-14 text-center space-y-2">
                <Package className="w-10 h-10 text-[#EC0D68] mx-auto" />
                <h2 className="text-lg font-bold text-[#1A1617]">
                  {isAr ? "لا توجد طلبات حتى الآن" : "No orders yet"}
                </h2>
                <p className="text-sm text-[#6C6064]">
                  {isAr
                    ? "أي طلب يجي من المتجر هيظهر هنا فوراً بكل تفاصيله."
                    : "Incoming storefront orders will appear here automatically."}
                </p>
              </div>
            ) : (
              orders.map((order) => {
                // Write to the customer in the language they ordered in
                const messageLocale = order.locale || locale;
                const whatsappUrl = buildAdminOrderWhatsAppUrl(
                  order,
                  messageLocale,
                  window.location.origin
                );
                const nextStep = WHATSAPP_NEXT_STEP[order.status];
                const nextStepUrl = nextStep
                  ? buildAdminOrderWhatsAppUrl(
                      { ...order, status: nextStep.status },
                      messageLocale,
                      window.location.origin
                    )
                  : null;
                return (
                <div
                  key={order.id}
                  id={`order-${order.id}`}
                  className={`rounded-2xl bg-white border p-5 sm:p-6 shadow-xs space-y-4 ${
                    order.id === linkedOrderId
                      ? "border-[#EC0D68] ring-2 ring-[#EC0D68]/25"
                      : "border-[#EDD8D7]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F6E2E1]">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        dir="ltr"
                        className="text-sm font-extrabold text-[#EC0D68]"
                      >
                        {order.order_number}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          order.payment_method === "instapay"
                            ? "bg-purple-100 text-purple-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {order.payment_method === "instapay"
                          ? isAr
                            ? "إنستاباي"
                            : "InstaPay"
                          : isAr
                          ? "الدفع عند الاستلام"
                          : "Cash on Delivery"}
                      </span>
                      <span className="text-xs text-[#6C6064]">
                        {new Date(order.created_at).toLocaleString(
                          isAr ? "ar-EG" : "en-US"
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={order.status}
                        onChange={(e) =>
                          handleOrderStatusChange(
                            order.id,
                            e.target.value as OrderStatus
                          )
                        }
                        className="px-3.5 py-1.5 rounded-full border border-[#EDD8D7] bg-[#FBF1F0] text-xs font-bold text-[#1A1617] outline-none focus:border-[#EC0D68] cursor-pointer"
                      >
                        {(
                          [
                            "new",
                            "confirmed",
                            "shipped",
                            "delivered",
                            "cancelled",
                          ] as OrderStatus[]
                        ).map((st) => (
                          <option key={st} value={st}>
                            {getOrderStatusLabel(st, locale)}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => handleDeleteOrder(order)}
                        title={isAr ? "حذف الطلب" : "Delete order"}
                        aria-label={isAr ? "حذف الطلب" : "Delete order"}
                        className="p-2 rounded-full bg-red-50 hover:bg-red-100 text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <p className="font-bold text-[#1A1617]">
                          {order.customer_name} —{" "}
                          <span dir="ltr" className="text-[#EC0D68]">
                            {order.customer_phone}
                          </span>
                        </p>
                        <p className="text-xs text-[#52464A]">
                          {formatOrderLocation(order)} — {order.address}
                        </p>
                        {order.notes && (
                          <p className="text-xs text-[#6C6064]">
                            {isAr ? "ملاحظات:" : "Notes:"} {order.notes}
                          </p>
                        )}
                        {order.instapay_reference && (
                          <p className="text-xs text-purple-800 font-semibold">
                            {isAr ? "مرجع إنستاباي:" : "InstaPay Ref:"}{" "}
                            {order.instapay_reference}
                          </p>
                        )}
                        {order.instapay_receipt_url && (
                          <a
                            href={order.instapay_receipt_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#EC0D68] underline"
                          >
                            {isAr ? "عرض صورة إيصال إنستاباي" : "View InstaPay Receipt"}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>

                      {whatsappUrl && (
                        <div className="pt-1 flex flex-wrap gap-2">
                          {nextStep && nextStepUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                handleNextStep(
                                  order.id,
                                  nextStep.status,
                                  nextStepUrl
                                )
                              }
                              className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-[#1A1617] text-xs font-bold transition-colors shadow-xs"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{isAr ? nextStep.ar : nextStep.en}</span>
                            </button>
                          )}
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#25D366] hover:bg-[#E9FBF0] text-[#1A1617] text-xs font-bold transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>
                              {isAr
                                ? WHATSAPP_CURRENT_LABEL[order.status].ar
                                : WHATSAPP_CURRENT_LABEL[order.status].en}
                            </span>
                          </a>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 bg-[#FBF1F0]/70 rounded-xl p-3.5">
                      {order.items.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex justify-between gap-2 text-xs text-[#1A1617]"
                        >
                          <span>
                            {isAr ? item.name_ar : item.name_en || item.name_ar} ×{" "}
                            {item.quantity}
                            {(isAr ? item.color_ar : item.color_en || item.color_ar)
                              ? ` (${
                                  isAr
                                    ? item.color_ar
                                    : item.color_en || item.color_ar
                                })`
                              : ""}
                          </span>
                          <span className="font-bold shrink-0">
                            {formatPrice(item.price * item.quantity, locale)}
                          </span>
                        </div>
                      ))}
                      {order.shipping_fee > 0 && (
                        <div className="pt-1 flex justify-between text-xs text-[#6C6064]">
                          <span>{isAr ? "الشحن" : "Shipping"}</span>
                          <span className="font-semibold text-[#1A1617]">
                            {formatPrice(order.shipping_fee, locale)}
                          </span>
                        </div>
                      )}
                      <div className="pt-2 border-t border-[#EDD8D7] flex justify-between text-sm font-extrabold text-[#EC0D68]">
                        <span>{isAr ? "الإجمالي" : "Total"}</span>
                        <span>{formatPrice(order.total, locale)}</span>
                      </div>
                    </div>
                  </div>
                </div>
                );
              })
            )}
          </div>
        )}

        {/* ==================== SALES SUMMARY ==================== */}
        {!loadingData && activeTab === "sales" && (
          <SalesSummary orders={orders} loadFailed={!ordersLoaded} />
        )}

        {/* ==================== SHIPPING ZONES ==================== */}
        {!loadingData && activeTab === "reviews" && (
          <ReviewsManager
            reviews={reviews}
            loadFailed={reviewsFailed}
            onChange={setReviews}
          />
        )}

        {!loadingData && activeTab === "shipping" && <ShippingManager />}

        {/* ==================== TAB 3: STORE SETTINGS ==================== */}
        {!loadingData && activeTab === "settings" && (
          <div className="space-y-6">
          <OrderAlerts />
          <form onSubmit={handleSaveSettings} className="space-y-6 max-w-4xl">
            {/* Upgraded Logo Download Card */}
            <div className="rounded-3xl bg-white border border-[#EDD8D7] p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src="/brand/shahy-pfp-hd.svg"
                  alt="Upgraded Shahy PFP"
                  className="w-16 h-16 rounded-2xl border border-[#EDD8D7] shadow-xs"
                />
                <div>
                  <h3 className="text-sm font-bold text-[#1A1617]">
                    {isAr
                      ? "اللوجو المطور عالي الجودة (لإنستجرام والمتجر)"
                      : "Upgraded HD Vector Logo (For Instagram & Store)"}
                  </h3>
                  <p className="text-xs text-[#6C6064]">
                    {isAr
                      ? "نسخة نقية وعالية الدقة من شعار شاهي جاهزة للاستخدام"
                      : "Crisp, high-resolution vector upgrade of Shahy Bags Store"}
                  </p>
                </div>
              </div>
              <a
                href="/brand/shahy-pfp-hd.svg"
                download="shahy-bags-logo-hd.svg"
                className="px-4 py-2.5 rounded-full bg-[#FBF1F0] border border-[#EDD8D7] hover:border-[#EC0D68] text-xs font-bold text-[#1A1617] inline-flex items-center gap-2 shrink-0"
              >
                <Download className="w-4 h-4 text-[#EC0D68]" />
                <span>{isAr ? "تحميل اللوجو HD" : "Download HD Logo"}</span>
              </a>
            </div>

            {/* Contact & Social */}
            <div className="rounded-3xl bg-white border border-[#EDD8D7] p-6 space-y-4">
              <h2 className="text-base font-bold text-[#1A1617]">
                {isAr ? "بيانات التواصل والسوشيال ميديا" : "Contact & Social Links"}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "رابط أو حساب إنستجرام" : "Instagram URL or @handle"}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={settingsForm.instagram_url}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, instagram_url: e.target.value })
                    }
                    placeholder="https://instagram.com/..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr
                      ? "رقم واتساب (بكود الدولة مثال: 2010xxxxxxxx)"
                      : "WhatsApp Number (with country code e.g. 2010...)"}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={settingsForm.whatsapp_number}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        whatsapp_number: e.target.value,
                      })
                    }
                    placeholder="2010xxxxxxxx"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "رقم الهاتف" : "Phone Number"}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={settingsForm.phone_number}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, phone_number: e.target.value })
                    }
                    placeholder="01xxxxxxxxx"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "البريد الإلكتروني" : "Email"}
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    value={settingsForm.email}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, email: e.target.value })
                    }
                    placeholder="hello@shahy.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
              </div>
            </div>

            {/* InstaPay & Shipping */}
            <div className="rounded-3xl bg-white border border-[#EDD8D7] p-6 space-y-4">
              <h2 className="text-base font-bold text-[#1A1617]">
                {isAr ? "إعدادات إنستاباي والشحن (بالجنيه المصري)" : "InstaPay & Shipping (EGP)"}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "عنوان أو رقم إنستاباي (InstaPay)" : "InstaPay Handle / Phone"}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={settingsForm.instapay_handle}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        instapay_handle: e.target.value,
                      })
                    }
                    placeholder="shahy@instapay"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "الاسم المسجل على إنستاباي" : "InstaPay Account Name"}
                  </label>
                  <input
                    type="text"
                    value={settingsForm.instapay_name}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, instapay_name: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr
                      ? "شحن مجاني للطلبات فوق (ج.م - اختياري)"
                      : "Free Shipping Above (EGP - Optional)"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm.free_shipping_threshold ?? ""}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        free_shipping_threshold: e.target.value
                          ? Number(e.target.value)
                          : null,
                      })
                    }
                    placeholder="2000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
              </div>
            </div>

            {/* Hero Banner Image & Copy */}
            <div className="rounded-3xl bg-white border border-[#EDD8D7] p-6 space-y-4">
              <h2 className="text-base font-bold text-[#1A1617]">
                {isAr ? "صورة ونصوص الواجهة الرئيسية" : "Homepage Hero Banner & Text"}
              </h2>

              <div className="flex flex-wrap items-center gap-4">
                {settingsForm.hero_image_url && (
                  <div className="relative w-24 h-28 rounded-xl overflow-hidden border border-[#EDD8D7]">
                    <img
                      src={settingsForm.hero_image_url}
                      alt="Hero"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setSettingsForm({ ...settingsForm, hero_image_url: "" })
                      }
                      className="absolute top-1 end-1 p-1 rounded-full bg-black/70 text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
                <label className="px-4 py-3 rounded-2xl border border-dashed border-[#EC0D68]/60 bg-[#FBF1F0] hover:bg-[#F6E2E1] text-xs font-bold text-[#EC0D68] inline-flex items-center gap-2 cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  <span>
                    {isAr
                      ? "اختاري وقصّي صورة الواجهة الرئيسية"
                      : "Upload & Crop Hero Photo"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileSelectForCrop(e, "hero")}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "العنوان الرئيسي (عربي)" : "Hero Title (Arabic)"}
                  </label>
                  <input
                    type="text"
                    value={settingsForm.hero_title_ar}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, hero_title_ar: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "العنوان الرئيسي (إنجليزي)" : "Hero Title (English)"}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={settingsForm.hero_title_en}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, hero_title_en: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="px-8 py-3.5 rounded-full bg-[#EC0D68] hover:bg-[#C90856] text-white text-sm font-bold inline-flex items-center gap-2 shadow-lg shadow-[#EC0D68]/25 cursor-pointer"
            >
              {savingSettings ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>{isAr ? "حفظ كل الإعدادات" : "Save All Settings"}</span>
            </button>
          </form>
          </div>
        )}
      </div>

      {/* ==================== ADD / EDIT PRODUCT MODAL ==================== */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
          <div
            className="absolute inset-0 bg-[#1A1617]/55 backdrop-blur-xs"
            onClick={() => setEditorOpen(false)}
          />
          <div className="relative z-10 w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white border border-[#EDD8D7] shadow-2xl">
            <div className="sticky top-0 z-10 bg-white px-6 py-4 border-b border-[#EDD8D7] flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-[#1A1617]">
                {form.id
                  ? isAr
                    ? "تعديل بيانات الشنطة"
                    : "Edit Bag"
                  : isAr
                  ? "إضافة شنطة جديدة"
                  : "Add New Bag"}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#F6E2E1] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-6">
              {/* 1. Multi-Image Upload with Crop & Live Preview */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-bold text-[#1A1617]">
                    {isAr
                      ? "صور الشنطة (يمكنك إضافة أكثر من صورة)"
                      : "Bag Photos (Multiple images supported)"}
                  </label>
                  <span className="text-[11px] text-[#6C6064]">
                    {isAr ? "الصورة الأولى هي الغلاف" : "First photo is cover"}
                  </span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                  {form.images.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative aspect-[4/5] rounded-2xl overflow-hidden border border-[#EDD8D7] group bg-[#FBF1F0]"
                    >
                      <img
                        src={url}
                        alt={`Photo ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      {idx === 0 && (
                        <span className="absolute top-1.5 start-1.5 px-2 py-0.5 rounded-full bg-[#EC0D68] text-white text-[10px] font-bold">
                          {isAr ? "الغلاف" : "Cover"}
                        </span>
                      )}
                      <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => makeCoverImage(idx)}
                            title={isAr ? "تعيين كغلاف" : "Set as cover"}
                            className="p-1.5 rounded-full bg-white/90 text-[#1A1617] hover:text-[#EC0D68] shadow cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          title={isAr ? "حذف الصورة" : "Remove"}
                          className="ms-auto p-1.5 rounded-full bg-red-600 text-white shadow cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Add Photo Tile */}
                  <label className="aspect-[4/5] rounded-2xl border-2 border-dashed border-[#EC0D68]/50 bg-[#FBF1F0] hover:bg-[#F6E2E1] flex flex-col items-center justify-center gap-2 text-center p-3 cursor-pointer transition-colors">
                    <ImagePlus className="w-6 h-6 text-[#EC0D68]" />
                    <span className="text-xs font-bold text-[#EC0D68]">
                      {isAr ? "أضيفي صورة" : "Add Photo"}
                    </span>
                    <span className="text-[10px] text-[#6C6064]">
                      {isAr ? "قص ومعاينة مباشرة" : "Crop & Preview"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileSelectForCrop(e, "product")}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* 2. Basic Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "اسم الشنطة (بالعربي) *" : "Bag Name (Arabic) *"}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name_ar}
                    onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
                    placeholder={isAr ? "مثال: شنطة توت لونا" : "Arabic name"}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "اسم الشنطة (بالإنجليزي - اختياري)" : "Bag Name (English)"}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.name_en}
                    onChange={(e) => setForm({ ...form, name_en: e.target.value })}
                    placeholder="e.g. Luna Tote Bag"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
              </div>

              {/* 3. Price & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "السعر (ج.م) *" : "Price (EGP) *"}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="1200"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "سعر الخصم (اختياري)" : "Sale Price (Optional)"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.sale_price}
                    onChange={(e) =>
                      setForm({ ...form, sale_price: e.target.value })
                    }
                    placeholder="950"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "القسم" : "Category"}
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as CategoryId })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68] bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isAr ? c.ar : c.en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 4. Colors Picker */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold">
                  {isAr ? "الألوان المتوفرة" : "Available Colors"}
                </label>
                <div className="flex flex-wrap gap-2">
                  {PRESET_COLORS.map((c) => {
                    const selected = form.colors.some((x) => x.hex === c.hex);
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => togglePresetColor(c)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer ${
                          selected
                            ? "border-[#EC0D68] bg-[#FBF1F0] text-[#1A1617]"
                            : "border-[#EDD8D7] bg-white text-[#6C6064]"
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/20"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span>{isAr ? c.name_ar : c.name_en}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="color"
                    value={customColorHex}
                    onChange={(e) => setCustomColorHex(e.target.value)}
                    className="w-9 h-9 rounded-lg border border-[#EDD8D7] cursor-pointer"
                  />
                  <input
                    type="text"
                    value={customColorNameAr}
                    onChange={(e) => setCustomColorNameAr(e.target.value)}
                    placeholder={isAr ? "اسم لون مخصص..." : "Custom color name..."}
                    className="px-3 py-1.5 rounded-xl border border-[#EDD8D7] text-xs outline-none focus:border-[#EC0D68]"
                  />
                  <button
                    type="button"
                    onClick={addCustomColor}
                    className="px-3 py-1.5 rounded-xl bg-[#1A1617] text-white text-xs font-semibold cursor-pointer"
                  >
                    {isAr ? "إضافة لون" : "Add Color"}
                  </button>
                </div>
              </div>

              {/* 5. Status Toggles (Strictly Out of Stock toggle, no stock counts!) */}
              <div className="flex flex-wrap gap-4 p-4 rounded-2xl bg-[#FBF1F0] border border-[#EDD8D7]">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#1A1617] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_out_of_stock}
                    onChange={(e) =>
                      setForm({ ...form, is_out_of_stock: e.target.checked })
                    }
                    className="accent-neutral-700 w-4 h-4"
                  />
                  <span>
                    {isAr
                      ? "نفذت الكمية (يظهر عليها طبقة رمادية)"
                      : "Out of Stock (shows grey layer)"}
                  </span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#1A1617] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_featured}
                    onChange={(e) =>
                      setForm({ ...form, is_featured: e.target.checked })
                    }
                    className="accent-[#EC0D68] w-4 h-4"
                  />
                  <span>{isAr ? "عرض في الرئيسية" : "Featured on Home"}</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#1A1617] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_new}
                    onChange={(e) =>
                      setForm({ ...form, is_new: e.target.checked })
                    }
                    className="accent-[#EC0D68] w-4 h-4"
                  />
                  <span>{isAr ? "شارة جديد" : "New Badge"}</span>
                </label>
              </div>

              {/* 6. Description & Optional Specs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "الوصف (عربي)" : "Description (Arabic)"}
                  </label>
                  <textarea
                    rows={3}
                    value={form.description_ar}
                    onChange={(e) =>
                      setForm({ ...form, description_ar: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68] resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "الوصف (إنجليزي - اختياري)" : "Description (English)"}
                  </label>
                  <textarea
                    rows={3}
                    dir="ltr"
                    value={form.description_en}
                    onChange={(e) =>
                      setForm({ ...form, description_en: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68] resize-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "الأبعاد (اختياري)" : "Dimensions (Optional)"}
                  </label>
                  <input
                    type="text"
                    value={form.dimensions}
                    onChange={(e) =>
                      setForm({ ...form, dimensions: e.target.value })
                    }
                    placeholder="30 × 22 × 12 cm"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? "الخامة (اختياري)" : "Material (Optional)"}
                  </label>
                  <input
                    type="text"
                    value={form.material}
                    onChange={(e) =>
                      setForm({ ...form, material: e.target.value })
                    }
                    placeholder={isAr ? "جلد فاخر" : "Vegan Leather"}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EDD8D7] text-sm outline-none focus:border-[#EC0D68]"
                  />
                </div>
              </div>

              {/* Save Footer */}
              <div className="pt-4 border-t border-[#EDD8D7] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-5 py-2.5 rounded-full border border-[#EDD8D7] text-sm font-semibold text-[#1A1617] cursor-pointer"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-7 py-2.5 rounded-full bg-[#EC0D68] hover:bg-[#C90856] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 shadow-md shadow-[#EC0D68]/25 cursor-pointer"
                >
                  {savingProduct && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {form.id
                      ? isAr
                        ? "حفظ التعديلات"
                        : "Save Changes"
                      : isAr
                      ? "نشر الشنطة في المتجر"
                      : "Publish Bag"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== INTERACTIVE IMAGE CROP & LIVE PREVIEW MODAL ==================== */}
      {cropTarget && (
        <ImageCropModal
          imageSrc={cropTarget.src}
          locale={locale}
          aspect={cropTarget.mode === "hero" ? 4 / 4.6 : 4 / 5}
          previewMode={cropTarget.mode}
          previewMeta={{
            title: isAr ? form.name_ar : form.name_en || form.name_ar,
            price: Number(form.price || 1200),
            categoryLabel: getCategoryLabel(form.category, locale),
            isOutOfStock: form.is_out_of_stock,
          }}
          onCancel={() => setCropTarget(null)}
          onComplete={handleCroppedUpload}
        />
      )}
    </div>
  );
}
