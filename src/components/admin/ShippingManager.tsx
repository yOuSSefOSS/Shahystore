"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import {
  formatZoneLabel,
  groupByZone,
  MAX_ETA_LENGTH,
  MAX_SHIPPING_FEE,
} from "@/lib/shipping";
import { Governorate } from "@/lib/types";

const FIELD =
  "rounded-lg border border-[#EDD8D7] bg-[#FFFDFC] px-2.5 py-1.5 text-[#1A1617] outline-none focus:border-[#EC0D68]";

export function ShippingManager() {
  const { locale, refreshGovernorates } = useStore();
  const isAr = locale === "ar";
  const [rows, setRows] = useState<Governorate[] | null>(null);
  const [savedRows, setSavedRows] = useState<Governorate[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<"saved" | "saveFailed" | "loadFailed" | null>(
    null
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/shipping", { cache: "no-store" });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!cancelled) {
          setRows(data.governorates);
          setSavedRows(data.governorates);
        }
      } catch {
        if (!cancelled) setFeedback("loadFailed");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const updateRow = (code: string, patch: Partial<Governorate>) => {
    setFeedback(null);
    setRows((prev) => prev && prev.map((r) => (r.code === code ? { ...r, ...patch } : r)));
  };

  // Only edited rows are sent, so an older open tab can't undo someone else's save.
  const editedRows = (rows ?? []).filter((r) => {
    const saved = savedRows.find((s) => s.code === r.code);
    return (
      !saved ||
      r.fee !== saved.fee ||
      r.eta_en !== saved.eta_en ||
      r.eta_ar !== saved.eta_ar ||
      r.active !== saved.active
    );
  });

  const handleSave = async () => {
    if (editedRows.length === 0) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/shipping", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          updates: editedRows.map(({ code, fee, eta_en, eta_ar, active }) => ({
            code,
            fee,
            eta_en,
            eta_ar,
            active,
          })),
        }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setRows(data.governorates);
      setSavedRows(data.governorates);
      setFeedback("saved");
      await refreshGovernorates();
    } catch {
      setFeedback("saveFailed");
    } finally {
      setSaving(false);
    }
  };

  const messages = {
    saved: isAr ? "تم حفظ مناطق الشحن." : "Shipping zones saved.",
    saveFailed: isAr ? "تعذر حفظ مناطق الشحن." : "Could not save shipping zones.",
    loadFailed: isAr
      ? "تعذر تحميل مناطق الشحن. حدّثي الصفحة وجربي تاني."
      : "Could not load shipping zones. Refresh the page to try again.",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#1A1617]">
            {isAr ? "مناطق الشحن" : "Shipping Zones"}
          </h2>
          <p className="text-xs text-[#6C6064]">
            {isAr
              ? "حددي سعر الشحن ومدة التوصيل لكل محافظة. العملاء يقدروا يطلبوا للمحافظات المفعّلة بس."
              : "Set the fee and delivery time for each governorate. Customers can only order to the active ones."}
          </p>
        </div>
        <button
          type="button"
          disabled={saving || editedRows.length === 0}
          onClick={handleSave}
          className="px-6 py-3 rounded-full bg-[#EC0D68] hover:bg-[#C90856] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CheckCircle2 className="w-4 h-4" />
          )}
          <span>{isAr ? "حفظ كل التغييرات" : "Save All Changes"}</span>
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
            feedback === "saved"
              ? "bg-green-50 border-green-200 text-green-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {messages[feedback]}
        </div>
      )}

      {!rows && !feedback && (
        <div className="py-12 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#EC0D68]" />
        </div>
      )}

      <fieldset disabled={saving} className="min-w-0 space-y-6">
        {groupByZone(rows ?? []).map(([zone, govs]) => (
          <section
            key={zone}
            className="rounded-3xl bg-white border border-[#EDD8D7] overflow-hidden"
          >
            <div className="bg-[#FBF1F0] px-5 py-3.5 border-b border-[#EDD8D7] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1A1617]">
                {formatZoneLabel(zone, locale)}
              </h3>
              <span className="text-xs font-bold text-[#6C6064]">
                {govs.filter((g) => g.active).length} / {govs.length}{" "}
                {isAr ? "مفعّلة" : "active"}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] table-fixed text-xs">
                <thead className="border-b border-[#EDD8D7] text-[#6C6064]">
                  <tr>
                    <th className="w-20 px-4 py-2.5 text-start">{isAr ? "مفعّلة" : "Active"}</th>
                    <th className="px-4 py-2.5 text-start">{isAr ? "المحافظة" : "Governorate"}</th>
                    <th className="w-32 px-4 py-2.5 text-start">
                      {isAr ? "السعر (ج.م)" : "Fee (EGP)"}
                    </th>
                    <th className="w-40 px-4 py-2.5 text-start">
                      {isAr ? "المدة (إنجليزي)" : "ETA (EN)"}
                    </th>
                    <th className="w-40 px-4 py-2.5 text-start">
                      {isAr ? "المدة (عربي)" : "ETA (AR)"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDD8D7]/70">
                  {govs.map((g) => {
                    const name = isAr ? g.name_ar : g.name_en;
                    return (
                      <tr key={g.code} className={g.active ? "" : "opacity-60"}>
                        <td className="px-4 py-2.5">
                          <input
                            type="checkbox"
                            aria-label={`${isAr ? "تفعيل" : "Active"}: ${name}`}
                            checked={g.active}
                            onChange={(e) => updateRow(g.code, { active: e.target.checked })}
                            className="h-4 w-4 accent-[#EC0D68] cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-2.5 font-bold text-[#1A1617]">
                          {name}{" "}
                          <span className="font-normal text-[#6C6064]">
                            (<bdi>{isAr ? g.name_en : g.name_ar}</bdi>)
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <input
                            type="number"
                            min={0}
                            max={MAX_SHIPPING_FEE}
                            aria-label={`${isAr ? "سعر الشحن" : "Fee"}: ${name}`}
                            value={g.fee}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) =>
                              updateRow(g.code, {
                                fee: Math.min(
                                  MAX_SHIPPING_FEE,
                                  Math.max(0, Math.round(Number(e.target.value) || 0))
                                ),
                              })
                            }
                            className={`w-full font-bold ${FIELD}`}
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <input
                            dir="ltr"
                            maxLength={MAX_ETA_LENGTH}
                            aria-label={`${isAr ? "المدة بالإنجليزي" : "ETA in English"}: ${name}`}
                            value={g.eta_en}
                            onChange={(e) => updateRow(g.code, { eta_en: e.target.value })}
                            className={`w-full ${FIELD}`}
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <input
                            dir="rtl"
                            maxLength={MAX_ETA_LENGTH}
                            aria-label={`${isAr ? "المدة بالعربي" : "ETA in Arabic"}: ${name}`}
                            value={g.eta_ar}
                            onChange={(e) => updateRow(g.code, { eta_ar: e.target.value })}
                            className={`w-full ${FIELD}`}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </fieldset>
    </div>
  );
}
