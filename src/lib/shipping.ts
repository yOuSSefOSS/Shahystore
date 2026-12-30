import { Governorate, Locale } from "./types";

type GovernorateSeed = [
  code: string,
  name_en: string,
  name_ar: string,
  zone: string,
  fee: number,
  active: boolean,
];

const ZONE_ETA: Record<string, { en: string; ar: string }> = {
  "Greater Cairo": { en: "2–3 days", ar: "2–3 أيام" },
  "Alexandria & Coast": { en: "3–4 days", ar: "3–4 أيام" },
  Delta: { en: "3–4 days", ar: "3–4 أيام" },
  Canal: { en: "3–4 days", ar: "3–4 أيام" },
  "Sinai & Red Sea": { en: "5–7 days", ar: "5–7 أيام" },
  "Upper Egypt": { en: "4–6 days", ar: "4–6 أيام" },
};

const ZONE_AR: Record<string, string> = {
  "Greater Cairo": "القاهرة الكبرى",
  "Alexandria & Coast": "الإسكندرية والساحل",
  Delta: "الدلتا",
  Canal: "مدن القناة",
  "Sinai & Red Sea": "سيناء والبحر الأحمر",
  "Upper Egypt": "الصعيد",
};

/** Starting fees and coverage. The owner's saved changes are layered on top. */
const SEED: GovernorateSeed[] = [
  ["CAI", "Cairo", "القاهرة", "Greater Cairo", 70, true],
  ["GIZ", "Giza", "الجيزة", "Greater Cairo", 70, true],
  ["QAL", "Qalyubia", "القليوبية", "Greater Cairo", 75, true],
  ["ALX", "Alexandria", "الإسكندرية", "Alexandria & Coast", 85, true],
  ["BEH", "Beheira", "البحيرة", "Delta", 85, true],
  ["KFS", "Kafr El Sheikh", "كفر الشيخ", "Delta", 85, true],
  ["DAK", "Dakahlia", "الدقهلية", "Delta", 85, true],
  ["DAM", "Damietta", "دمياط", "Delta", 85, true],
  ["GHA", "Gharbia", "الغربية", "Delta", 85, true],
  ["MNF", "Monufia", "المنوفية", "Delta", 85, true],
  ["SHR", "Sharqia", "الشرقية", "Delta", 85, true],
  ["PTS", "Port Said", "بورسعيد", "Canal", 90, true],
  ["ISM", "Ismailia", "الإسماعيلية", "Canal", 90, true],
  ["SUZ", "Suez", "السويس", "Canal", 90, true],
  ["MAT", "Matrouh (North Coast)", "مطروح (الساحل الشمالي)", "Alexandria & Coast", 120, true],
  ["NSI", "North Sinai", "شمال سيناء", "Sinai & Red Sea", 150, false],
  ["SSI", "South Sinai", "جنوب سيناء", "Sinai & Red Sea", 150, false],
  ["RED", "Red Sea", "البحر الأحمر", "Sinai & Red Sea", 150, false],
  ["FAY", "Fayoum", "الفيوم", "Upper Egypt", 110, false],
  ["BNS", "Beni Suef", "بني سويف", "Upper Egypt", 110, false],
  ["MIN", "Minya", "المنيا", "Upper Egypt", 120, false],
  ["AST", "Asyut", "أسيوط", "Upper Egypt", 130, false],
  ["SOH", "Sohag", "سوهاج", "Upper Egypt", 130, false],
  ["QEN", "Qena", "قنا", "Upper Egypt", 140, false],
  ["LUX", "Luxor", "الأقصر", "Upper Egypt", 140, false],
  ["ASN", "Aswan", "أسوان", "Upper Egypt", 150, false],
  ["WAD", "New Valley", "الوادي الجديد", "Upper Egypt", 160, false],
];

export const DEFAULT_GOVERNORATES: Governorate[] = SEED.map(
  ([code, name_en, name_ar, zone, fee, active]) => ({
    code,
    name_en,
    name_ar,
    zone,
    fee,
    eta_en: ZONE_ETA[zone].en,
    eta_ar: ZONE_ETA[zone].ar,
    active,
  })
);

export const MAX_SHIPPING_FEE = 10000;
export const MAX_ETA_LENGTH = 80;

/** The parts of a governorate the owner can edit. Names and zones are fixed. */
export type GovernorateUpdate = Pick<
  Governorate,
  "code" | "fee" | "eta_en" | "eta_ar" | "active"
>;

/** Validates untrusted input. Returns null when any row is invalid. */
export function parseGovernorateUpdates(input: unknown): GovernorateUpdate[] | null {
  if (
    !Array.isArray(input) ||
    input.length === 0 ||
    input.length > DEFAULT_GOVERNORATES.length
  ) {
    return null;
  }
  const updates: GovernorateUpdate[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== "object") return null;
    const { code, fee, eta_en, eta_ar, active } = raw as Record<string, unknown>;
    if (
      typeof code !== "string" ||
      !DEFAULT_GOVERNORATES.some((g) => g.code === code) ||
      updates.some((u) => u.code === code) ||
      typeof fee !== "number" ||
      !Number.isInteger(fee) ||
      fee < 0 ||
      fee > MAX_SHIPPING_FEE ||
      typeof eta_en !== "string" ||
      eta_en.trim().length > MAX_ETA_LENGTH ||
      typeof eta_ar !== "string" ||
      eta_ar.trim().length > MAX_ETA_LENGTH ||
      typeof active !== "boolean"
    ) {
      return null;
    }
    updates.push({ code, fee, eta_en: eta_en.trim(), eta_ar: eta_ar.trim(), active });
  }
  return updates;
}

export function applyGovernorateUpdates(
  base: Governorate[],
  updates: GovernorateUpdate[]
): Governorate[] {
  const byCode = new Map(updates.map((u) => [u.code, u]));
  return base.map((g) => ({ ...g, ...byCode.get(g.code) }));
}

export function isFreeShipping(subtotal: number, threshold: number | null): boolean {
  return Boolean(threshold && threshold > 0 && subtotal > 0 && subtotal >= threshold);
}

/** Null means there is no governorate to deliver to, so no fee can be quoted. */
export function getShippingFee(
  subtotal: number,
  threshold: number | null,
  governorate: Governorate | null | undefined
): number | null {
  if (!governorate?.active) return null;
  return isFreeShipping(subtotal, threshold) ? 0 : governorate.fee;
}

export function groupByZone(governorates: Governorate[]): [string, Governorate[]][] {
  const groups = new Map<string, Governorate[]>();
  for (const g of governorates) {
    groups.set(g.zone, [...(groups.get(g.zone) ?? []), g]);
  }
  return Array.from(groups.entries());
}

export function formatZoneLabel(zone: string, locale: Locale): string {
  return locale === "ar" ? ZONE_AR[zone] ?? zone : zone;
}

/** Storefront wording that follows whichever zones are switched on. */
export function getCoverageText(governorates: Governorate[], locale: Locale): string {
  const active = governorates.filter((g) => g.active);
  if (active.length === 0) {
    return locale === "ar" ? "التوصيل متوقف حالياً" : "Delivery currently unavailable";
  }
  if (active.length === DEFAULT_GOVERNORATES.length) {
    return locale === "ar" ? "توصيل لكل محافظات مصر" : "Delivery across Egypt";
  }
  if (active.some((g) => g.zone === "Upper Egypt" || g.zone === "Sinai & Red Sea")) {
    return locale === "ar" ? "توصيل لمحافظات مختارة" : "Delivery to selected governorates";
  }
  return locale === "ar" ? "توصيل لمحافظات شمال مصر" : "Delivery across North Egypt";
}

/** Orders placed before cities were collected have an empty city. */
export function formatOrderLocation(order: { governorate: string; city: string }): string {
  return [order.governorate, order.city].filter(Boolean).join(" - ");
}
