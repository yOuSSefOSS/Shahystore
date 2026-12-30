"use client";

import React, { useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { formatPrice } from "@/lib/i18n";
import { SalesPeriod, summarizeSales } from "@/lib/sales-summary";
import { Order } from "@/lib/types";

const COLLAPSED_ROWS = 5;

const PERIODS: { value: SalesPeriod; ar: string; en: string }[] = [
  { value: 7, ar: "آخر 7 أيام", en: "Last 7 days" },
  { value: 30, ar: "آخر 30 يوم", en: "Last 30 days" },
  { value: 90, ar: "آخر 90 يوم", en: "Last 90 days" },
  { value: null, ar: "كل الفترات", en: "All time" },
];

const CARD = "rounded-2xl bg-white border border-[#EDD8D7] p-5 sm:p-6 shadow-xs";

interface RankedRow {
  key: string;
  name: string;
  count: number;
  revenue: number;
  /** Undefined hides the photo slot. Null shows an empty one. */
  image?: string | null;
}

function RankedTable({
  title,
  nameHeader,
  countHeader,
  rows,
}: {
  title: string;
  nameHeader: string;
  countHeader: string;
  rows: RankedRow[];
}) {
  const { locale } = useStore();
  const isAr = locale === "ar";
  const [showAll, setShowAll] = useState(false);
  const max = Math.max(...rows.map((r) => r.count), 1);
  const visible = showAll ? rows : rows.slice(0, COLLAPSED_ROWS);

  return (
    <section className={CARD}>
      <h3 className="text-sm font-bold text-[#1A1617]">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-[#6C6064]">
          {isAr ? "لا توجد مبيعات في الفترة دي." : "No sales in this period."}
        </p>
      ) : (
        <table className="mt-3 w-full text-sm">
          <thead className="text-xs text-[#6C6064]">
            <tr>
              <th className="pb-2 text-start font-semibold">{nameHeader}</th>
              <th className="pb-2 ps-3 text-end font-semibold">{countHeader}</th>
              <th className="pb-2 ps-3 text-end font-semibold">
                {isAr ? "المبيعات" : "Sales"}
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.key} className="border-t border-[#F6E2E1]">
                <td className="w-full py-3">
                  <div className="flex items-center gap-3">
                    {row.image !== undefined && (
                      <div className="w-10 h-12 shrink-0 rounded-lg overflow-hidden bg-[#F6E2E1]">
                        {row.image && (
                          <img
                            src={row.image}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="font-semibold text-[#1A1617] break-words">
                        <bdi>{row.name}</bdi>
                      </p>
                      <div
                        aria-hidden="true"
                        className="h-2 rounded-e-[4px] bg-[#EC0D68]"
                        style={{ width: `${(row.count / max) * 100}%` }}
                      />
                    </div>
                  </div>
                </td>
                <td className="py-3 ps-3 text-end font-bold text-[#1A1617] tabular-nums">
                  {row.count}
                </td>
                <td className="py-3 ps-3 text-end text-[#6C6064] tabular-nums whitespace-nowrap">
                  {formatPrice(row.revenue, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {rows.length > COLLAPSED_ROWS && (
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => setShowAll((v) => !v)}
          className="mt-2 py-2 text-xs font-bold text-[#C90856] hover:underline cursor-pointer"
        >
          {showAll
            ? isAr
              ? "عرض أقل"
              : "Show less"
            : isAr
            ? `عرض الكل (${rows.length})`
            : `Show all (${rows.length})`}
        </button>
      )}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-[#6C6064]">{label}</dt>
      <dd className="mt-1 text-base sm:text-xl font-bold text-[#1A1617] whitespace-nowrap">{value}</dd>
    </div>
  );
}

export function SalesSummary({
  orders,
  loadFailed,
}: {
  orders: Order[];
  loadFailed: boolean;
}) {
  const { locale } = useStore();
  const isAr = locale === "ar";
  const [period, setPeriod] = useState<SalesPeriod>(30);
  const [showAllCancelled, setShowAllCancelled] = useState(false);
  const summary = useMemo(() => summarizeSales(orders, period), [orders, period]);

  if (loadFailed) {
    return (
      <div
        role="alert"
        className="rounded-xl border px-4 py-3 text-sm font-semibold bg-red-50 border-red-200 text-red-700"
      >
        {isAr
          ? "تعذر تحميل الطلبات. حدّثي الصفحة وجربي تاني."
          : "Could not load orders. Refresh the page to try again."}
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="rounded-3xl bg-white border border-[#EDD8D7] p-14 text-center space-y-2">
        <BarChart3 className="w-10 h-10 text-[#EC0D68] mx-auto" />
        <h2 className="text-lg font-bold text-[#1A1617]">
          {isAr ? "لا توجد مبيعات حتى الآن" : "No sales yet"}
        </h2>
        <p className="text-sm text-[#6C6064]">
          {isAr
            ? "أول ما يوصل طلب، هتلاقي هنا المبيعات وأكتر الشنط طلباً."
            : "Once orders come in, your sales and best-selling bags will show here."}
        </p>
      </div>
    );
  }

  const { previousRevenue } = summary;
  const daysAr = period === 7 ? "7 أيام" : `${period} يوم`;
  const change = previousRevenue
    ? Math.round(((summary.revenue - previousRevenue) / previousRevenue) * 100)
    : null;
  const cancelledTotal = summary.cancelled.length;
  const visibleCancelled = showAllCancelled
    ? summary.cancelled
    : summary.cancelled.slice(0, COLLAPSED_ROWS);

  return (
    <div className="space-y-5">
      <div
        role="group"
        aria-label={isAr ? "الفترة" : "Period"}
        className="flex flex-wrap gap-2"
      >
        {PERIODS.map((p) => (
          <button
            key={p.en}
            type="button"
            aria-pressed={period === p.value}
            onClick={() => setPeriod(p.value)}
            className={`px-4 py-2 rounded-full border text-xs font-bold cursor-pointer ${
              period === p.value
                ? "bg-[#1A1617] border-[#1A1617] text-white"
                : "bg-white border-[#EDD8D7] text-[#6C6064] hover:text-[#1A1617]"
            }`}
          >
            {isAr ? p.ar : p.en}
          </button>
        ))}
      </div>

      <section
        className={`${CARD} flex flex-wrap items-end justify-between gap-x-12 gap-y-6`}
      >
        <div>
          <h2 className="text-sm font-semibold text-[#6C6064]">
            {isAr ? "المبيعات" : "Sales"}
          </h2>
          <p className="mt-1 text-4xl sm:text-5xl leading-tight sm:leading-tight font-bold text-[#1A1617]">
            {formatPrice(summary.revenue, locale)}
          </p>
          {period !== null && (
            <p className="mt-2 text-sm text-[#6C6064]">
              {change === null ? (
                isAr ? (
                  `لا توجد مبيعات في الـ ${daysAr} اللي قبلهم`
                ) : (
                  `No sales in the ${period} days before`
                )
              ) : (
                <>
                  <bdi
                    dir="ltr"
                    className={`font-bold ${
                      change > 0
                        ? "text-emerald-700"
                        : change < 0
                        ? "text-red-700"
                        : "text-[#1A1617]"
                    }`}
                  >
                    {change > 0 ? "+" : ""}
                    {change}%
                  </bdi>{" "}
                  {isAr
                    ? `مقارنة بالـ ${daysAr} اللي قبلهم`
                    : `compared with the ${period} days before`}
                </>
              )}
            </p>
          )}
          <p className="mt-2 text-xs text-[#6C6064]">
            {isAr
              ? "سعر الشنط بس، من غير الشحن والطلبات الملغية."
              : "Bag prices only, without shipping or cancelled orders."}
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-x-5 sm:gap-x-10">
          <Stat label={isAr ? "الطلبات" : "Orders"} value={String(summary.orders)} />
          <Stat label={isAr ? "شنط مباعة" : "Bags sold"} value={String(summary.units)} />
          <Stat
            label={isAr ? "متوسط الطلب" : "Average order"}
            value={formatPrice(summary.averageOrder, locale)}
          />
        </dl>
      </section>

      <div className="grid lg:grid-cols-2 gap-5 items-start">
        <RankedTable
          title={isAr ? "أكتر الشنط مبيعاً" : "Best-selling bags"}
          nameHeader={isAr ? "الشنطة" : "Bag"}
          countHeader={isAr ? "العدد" : "Sold"}
          rows={summary.bags.map((b) => ({
            key: b.productId,
            name: isAr ? b.name_ar || b.name_en : b.name_en || b.name_ar,
            count: b.units,
            revenue: b.revenue,
            image: b.image || null,
          }))}
        />
        <RankedTable
          title={isAr ? "أكتر المحافظات طلباً" : "Top governorates"}
          nameHeader={isAr ? "المحافظة" : "Governorate"}
          countHeader={isAr ? "الطلبات" : "Orders"}
          rows={summary.governorates.map((g) => ({
            key: g.key,
            name: isAr ? g.name_ar : g.name_en,
            count: g.orders,
            revenue: g.revenue,
          }))}
        />
      </div>

      <section className={CARD}>
        <h3 className="text-sm font-bold text-[#1A1617]">
          {isAr ? "الطلبات الملغية" : "Cancelled orders"}
        </h3>
        {cancelledTotal === 0 ? (
          <p className="mt-4 text-sm text-[#6C6064]">
            {isAr
              ? "لا توجد طلبات ملغية في الفترة دي."
              : "No cancelled orders in this period."}
          </p>
        ) : (
          <>
            <dl className="mt-4 grid grid-cols-3 gap-x-5 sm:max-w-lg">
              <Stat
                label={isAr ? "عدد الطلبات" : "Orders"}
                value={String(cancelledTotal)}
              />
              <Stat
                label={isAr ? "من كل الطلبات" : "Of all orders"}
                value={`${Math.round(summary.cancelledRate * 100)}%`}
              />
              <Stat
                label={isAr ? "قيمتها" : "Value"}
                value={formatPrice(summary.cancelledValue, locale)}
              />
            </dl>
            <ul className="mt-5">
              {visibleCancelled.map((o) => (
                <li
                  key={o.id}
                  className="border-t border-[#F6E2E1] py-3 flex items-center justify-between gap-4 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#1A1617] break-words">
                      <bdi>{o.customer_name}</bdi>
                    </p>
                    <p className="text-xs text-[#6C6064]">
                      <bdi dir="ltr">{o.order_number}</bdi>
                      {" · "}
                      {new Date(o.created_at).toLocaleDateString(
                        isAr ? "ar-EG" : "en-US",
                        { timeZone: "Africa/Cairo", day: "numeric", month: "short", year: "numeric" }
                      )}
                    </p>
                  </div>
                  <span className="shrink-0 text-[#6C6064] tabular-nums">
                    {formatPrice(o.subtotal, locale)}
                  </span>
                </li>
              ))}
            </ul>
            {cancelledTotal > COLLAPSED_ROWS && (
              <button
                type="button"
                aria-expanded={showAllCancelled}
                onClick={() => setShowAllCancelled((v) => !v)}
                className="mt-2 py-2 text-xs font-bold text-[#C90856] hover:underline cursor-pointer"
              >
                {showAllCancelled
                  ? isAr
                    ? "عرض أقل"
                    : "Show less"
                  : isAr
                  ? `عرض الكل (${cancelledTotal})`
                  : `Show all (${cancelledTotal})`}
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
