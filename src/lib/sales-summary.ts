import { DEFAULT_GOVERNORATES } from "./shipping";
import { Order } from "./types";

/** Days to look back, today included. Null means every order ever placed. */
export type SalesPeriod = 7 | 30 | 90 | null;

export interface BagSales {
  productId: string;
  name_ar: string;
  name_en: string;
  image?: string;
  units: number;
  revenue: number;
}

export interface GovernorateSales {
  key: string;
  name_ar: string;
  name_en: string;
  orders: number;
  revenue: number;
}

export interface SalesSummary {
  /** Bag prices only: delivery fees and cancelled orders are left out. */
  revenue: number;
  /** Same figure for the period just before. Null when looking at all time. */
  previousRevenue: number | null;
  orders: number;
  units: number;
  averageOrder: number;
  bags: BagSales[];
  governorates: GovernorateSales[];
  cancelled: Order[];
  cancelledValue: number;
  /** Share of all orders in the period that were cancelled, from 0 to 1. */
  cancelledRate: number;
}

const cairoDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Calendar day in Egypt as YYYY-MM-DD, so days compare as plain text. */
function toCairoDay(date: Date): string {
  return Number.isNaN(date.getTime()) ? "" : cairoDay.format(date);
}

function shiftDay(day: string, by: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + by);
  return date.toISOString().slice(0, 10);
}

function sumRevenue(orders: Order[]): number {
  return orders.reduce((sum, o) => sum + o.subtotal, 0);
}

function rankBags(orders: Order[]): BagSales[] {
  const bags = new Map<string, BagSales>();
  for (const order of orders) {
    for (const item of order.items) {
      const bag = bags.get(item.productId) ?? {
        // Orders come newest first, so a renamed bag shows its latest name
        productId: item.productId,
        name_ar: item.name_ar,
        name_en: item.name_en,
        image: item.image,
        units: 0,
        revenue: 0,
      };
      bag.units += item.quantity;
      bag.revenue += item.price * item.quantity;
      bags.set(item.productId, bag);
    }
  }
  return [...bags.values()].sort(
    (a, b) => b.units - a.units || b.revenue - a.revenue
  );
}

function findGovernorate({ governorate_code, governorate }: Order) {
  if (governorate_code) {
    return DEFAULT_GOVERNORATES.find((g) => g.code === governorate_code);
  }
  // Orders placed before shipping zones existed only have a name, in either
  // language, and some of those names were shorter ("Matrouh")
  if (!governorate) return undefined;
  return DEFAULT_GOVERNORATES.find(
    (g) => g.name_ar.startsWith(governorate) || g.name_en.startsWith(governorate)
  );
}

function rankGovernorates(orders: Order[]): GovernorateSales[] {
  const places = new Map<string, GovernorateSales>();
  for (const order of orders) {
    const known = findGovernorate(order);
    const key = known?.code ?? order.governorate;
    const place = places.get(key) ?? {
      key,
      name_ar: known?.name_ar ?? (order.governorate || "غير محدد"),
      name_en: known?.name_en ?? (order.governorate || "Not recorded"),
      orders: 0,
      revenue: 0,
    };
    place.orders += 1;
    place.revenue += order.subtotal;
    places.set(key, place);
  }
  return [...places.values()].sort(
    (a, b) => b.orders - a.orders || b.revenue - a.revenue
  );
}

/** Expects orders newest first, as the orders API returns them. */
export function summarizeSales(
  orders: Order[],
  period: SalesPeriod,
  now: Date = new Date()
): SalesSummary {
  let current = orders;
  let previousRevenue: number | null = null;

  if (period !== null) {
    const start = shiftDay(toCairoDay(now), 1 - period);
    const previousStart = shiftDay(start, -period);
    const dayOf = new Map(orders.map((o) => [o, toCairoDay(new Date(o.created_at))]));
    current = orders.filter((o) => dayOf.get(o)! >= start);
    previousRevenue = sumRevenue(
      orders.filter(
        (o) =>
          o.status !== "cancelled" &&
          dayOf.get(o)! >= previousStart &&
          dayOf.get(o)! < start
      )
    );
  }

  const cancelled = current.filter((o) => o.status === "cancelled");
  const sold = current.filter((o) => o.status !== "cancelled");
  const revenue = sumRevenue(sold);
  const bags = rankBags(sold);

  return {
    revenue,
    previousRevenue,
    orders: sold.length,
    units: bags.reduce((sum, b) => sum + b.units, 0),
    averageOrder: sold.length ? revenue / sold.length : 0,
    bags,
    governorates: rankGovernorates(sold),
    cancelled,
    cancelledValue: sumRevenue(cancelled),
    cancelledRate: current.length ? cancelled.length / current.length : 0,
  };
}
