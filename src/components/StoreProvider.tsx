"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { CartItem, Governorate, Locale, Product, ProductColor, StoreSettings } from "@/lib/types";
import { DEFAULT_EMPTY_SETTINGS } from "@/lib/store-defaults";

interface StoreContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  toggleLocale: () => void;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (product: Product, color?: ProductColor, qty?: number) => void;
  updateQuantity: (key: string, qty: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  settings: StoreSettings;
  refreshSettings: () => Promise<void>;
  /** Places the store currently delivers to. */
  governorates: Governorate[];
  refreshGovernorates: () => Promise<void>;
  toast: string | null;
  showToast: (msg: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_STORAGE_KEY = "shahy_cart_v1";
/**
 * Set when checkout sends this tab to WhatsApp. The bag was just ordered, so the
 * next page load in this tab discards it, even if emptying it wasn't saved in time.
 */
export const LEFT_FOR_WHATSAPP_KEY = "shahy_left_for_whatsapp";
/** The order just placed in this tab, so checkout and tracking can pick it up again. */
export const LAST_ORDER_KEY = "shahy_last_order_v1";
const LOCALE_STORAGE_KEY = "shahy_locale_v2";

export function StoreProvider({
  children,
  initialSettings,
  initialGovernorates = [],
}: {
  children: React.ReactNode;
  initialSettings?: StoreSettings;
  initialGovernorates?: Governorate[];
}) {
  const [locale, setLocaleState] = useState<Locale>("en");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [settings, setSettings] = useState<StoreSettings>(
    initialSettings || DEFAULT_EMPTY_SETTINGS
  );
  const [governorates, setGovernorates] =
    useState<Governorate[]>(initialGovernorates);
  const [toast, setToast] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const savedLocale = localStorage.getItem(LOCALE_STORAGE_KEY);
      if (savedLocale === "ar" || savedLocale === "en") {
        setLocaleState(savedLocale);
      }
      if (sessionStorage.getItem(LEFT_FOR_WHATSAPP_KEY)) {
        sessionStorage.removeItem(LEFT_FOR_WHATSAPP_KEY);
        localStorage.setItem(CART_STORAGE_KEY, "[]");
      }
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
  }, []);

  // Back from WhatsApp with the page still in memory: the bag is already empty,
  // so drop the flag before it can discard a later one.
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      try {
        sessionStorage.removeItem(LEFT_FOR_WHATSAPP_KEY);
      } catch {
        // ignore
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    if (hydrated) {
      try {
        localStorage.setItem(LOCALE_STORAGE_KEY, locale);
      } catch {
        // ignore
      }
    }
  }, [locale, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart, hydrated]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.settings) setSettings(data.settings);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshGovernorates = useCallback(async () => {
    try {
      const res = await fetch("/api/shipping", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.governorates)) setGovernorates(data.governorates);
      }
    } catch {
      // ignore
    }
  }, []);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => (prev === "ar" ? "en" : "ar"));
  }, []);

  const addToCart = useCallback(
    (product: Product, color?: ProductColor, qty = 1) => {
      if (product.is_out_of_stock) return;
      const chosenColor = color || product.colors?.[0];
      const key = `${product.id}::${chosenColor?.hex || "default"}`;
      const effectivePrice =
        product.sale_price && product.sale_price > 0
          ? product.sale_price
          : product.price;

      setCart((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          return prev.map((i) =>
            i.key === key ? { ...i, quantity: i.quantity + qty } : i
          );
        }
        return [
          ...prev,
          {
            key,
            productId: product.id,
            name_ar: product.name_ar,
            name_en: product.name_en,
            price: effectivePrice,
            quantity: qty,
            color: chosenColor,
            image: product.images?.[0],
          },
        ];
      });
      setIsCartOpen(true);
    },
    []
  );

  const updateQuantity = useCallback((key: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.key !== key));
      return;
    }
    setCart((prev) =>
      prev.map((i) => (i.key === key ? { ...i, quantity: qty } : i))
    );
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    // Save now, not in the effect: checkout may leave for WhatsApp right away,
    // and coming back to a full bag invites a duplicate order.
    try {
      localStorage.setItem(CART_STORAGE_KEY, "[]");
    } catch {
      // ignore
    }
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  return (
    <StoreContext.Provider
      value={{
        locale,
        setLocale,
        toggleLocale,
        cart,
        cartCount,
        cartSubtotal,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        settings,
        refreshSettings,
        governorates,
        refreshGovernorates,
        toast,
        showToast,
      }}
    >
      <div className={locale === "ar" ? "font-arabic" : "font-sans-en"}>
        {children}
      </div>

      {/* Subtle Floating Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-5 py-2.5 rounded-full bg-[#1A1617] text-[#FFFDFC] text-sm shadow-xl border border-[#EC0D68]/30 animate-fade-in">
          {toast}
        </div>
      )}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
