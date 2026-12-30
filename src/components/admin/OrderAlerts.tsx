"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bell, Loader2 } from "lucide-react";
import { useStore } from "@/components/StoreProvider";

interface AlertStatus {
  configured: boolean;
  bot_username: string;
  bot_error: string;
  connected: boolean;
  group_title: string;
  last_error: string;
  last_error_at: string;
}

interface Group {
  id: string;
  title: string;
}

type Action = "find" | "connect" | "test" | "disconnect";

const PRIMARY =
  "px-4 py-2.5 rounded-full bg-[#EC0D68] hover:bg-[#C90856] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer";
const SECONDARY =
  "px-4 py-2.5 rounded-full bg-[#FBF1F0] border border-[#EDD8D7] hover:border-[#EC0D68] disabled:opacity-60 text-xs font-bold text-[#1A1617] cursor-pointer";

/** Connects the store to the Telegram group that hears about each new order. */
export function OrderAlerts() {
  const { locale, showToast } = useStore();
  const isAr = locale === "ar";
  const [status, setStatus] = useState<AlertStatus | null>(null);
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/alerts", { cache: "no-store" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok && data) setStatus(data.status);
    else setError(data?.error || "Failed to load");
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action: Action, group_id?: string) => {
    setBusy(action);
    setError("");
    try {
      const res = await fetch("/api/admin/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, group_id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (action === "find") {
        setGroups(data.groups);
        return;
      }
      setStatus(data.status);
      setGroups(null);
      if (action === "connect") showToast(isAr ? "تم ربط الجروب!" : "Group connected!");
      if (action === "test") showToast(isAr ? "تم إرسال التجربة!" : "Test sent!");
    } catch (err) {
      setError((err instanceof Error && err.message) || "Error");
    } finally {
      setBusy(null);
    }
  };

  const bot = status?.bot_username ? `@${status.bot_username}` : "";

  return (
    <div className="rounded-3xl bg-white border border-[#EDD8D7] p-6 space-y-4 max-w-4xl">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-[#1A1617] inline-flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#EC0D68]" />
          {isAr ? "تنبيهات الطلبات على تيليجرام" : "Order alerts on Telegram"}
        </h2>
        <p className="text-xs text-[#6C6064]">
          {isAr
            ? "كل طلب جديد يوصل في جروب الفريق فوراً."
            : "Every new order is posted in the team's group right away."}
        </p>
      </div>

      {!status && !error && <Loader2 className="w-4 h-4 animate-spin text-[#EC0D68]" />}

      {status && !status.configured && (
        <p className="text-sm text-[#6C6064]">
          {isAr
            ? "التنبيهات لسه مش متفعلة. لازم يتضاف توكن البوت في إعدادات الموقع على Vercel باسم TELEGRAM_BOT_TOKEN."
            : "Alerts aren't switched on yet. The bot's token has to be added in the site's Vercel settings as TELEGRAM_BOT_TOKEN."}
        </p>
      )}

      {status?.bot_error && (
        <p role="alert" className="text-sm text-red-700">
          {isAr ? "تيليجرام رفض البوت: " : "Telegram didn't accept the bot: "}
          <span dir="ltr">{status.bot_error}</span>
        </p>
      )}

      {status?.connected && (
        <div className="space-y-3">
          <p className="text-sm text-[#1A1617]">
            {isAr ? "متصل بجروب: " : "Connected to: "}
            <strong>{status.group_title}</strong>
          </p>
          {status.last_error && (
            <p
              role="alert"
              className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900"
            >
              {isAr ? "آخر تنبيه ما وصلش" : "The last alert wasn't delivered"} (
              {new Date(status.last_error_at).toLocaleString(isAr ? "ar-EG" : "en-US")}
              ): <span dir="ltr">{status.last_error}</span>
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy !== null || !status.configured}
              onClick={() => run("test")}
              className={PRIMARY}
            >
              {busy === "test" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isAr ? "إرسال تجربة" : "Send a test"}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => run("disconnect")}
              className={SECONDARY}
            >
              {isAr ? "إيقاف التنبيهات" : "Turn off alerts"}
            </button>
          </div>
        </div>
      )}

      {status?.configured && !status.connected && bot && (
        <div className="space-y-3">
          <ol className="list-decimal ps-5 space-y-1 text-sm text-[#1A1617]">
            <li>
              {isAr ? "ضيفي البوت " : "Add "}
              <strong dir="ltr">{bot}</strong>
              {isAr ? " لجروب الفريق على تيليجرام." : " to the team's Telegram group."}
            </li>
            <li>
              {isAr ? "ابعتي في الجروب: " : "Send this in the group: "}
              <code dir="ltr">/start{bot}</code>
            </li>
            <li>{isAr ? "دوسي على الزر واختاري الجروب." : "Press the button and pick the group."}</li>
          </ol>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => run("find")}
            className={PRIMARY}
          >
            {busy === "find" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {isAr ? "البحث عن الجروب" : "Find the group"}
          </button>
          {groups?.length === 0 && (
            <p className="text-sm text-[#6C6064]">
              {isAr
                ? "مفيش جروب ظاهر. ابعتي الرسالة في الجروب وجربي تاني."
                : "No group found. Send the message in the group, then try again."}
            </p>
          )}
          {groups && groups.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-[#6C6064]">
                {isAr
                  ? "اختاري جروب فريقك بس، لأن بيانات العميلات هتوصل فيه."
                  : "Pick only your own team's group, because customer details will be posted there."}
              </p>
              <div className="flex flex-wrap gap-2">
                {groups.map((group) => (
                  <button
                    key={group.id}
                    type="button"
                    disabled={busy !== null}
                    onClick={() => run("connect", group.id)}
                    className={SECONDARY}
                  >
                    {group.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {isAr ? "حصلت مشكلة: " : "Something went wrong: "}
          <span dir="ltr">{error}</span>
        </p>
      )}
    </div>
  );
}
