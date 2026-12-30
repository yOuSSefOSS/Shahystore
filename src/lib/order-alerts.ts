import { formatPrice } from "./i18n";
import { formatOrderLocation } from "./shipping";
import { getAlertSettings, updateAlertSettings } from "./store-data";
import { isTelegramConfigured, sendTelegramMessage, TelegramError } from "./telegram";
import { Order } from "./types";
import {
  formatOrderItemsLines,
  formatPaymentLabel,
  formatShippingLabel,
} from "./whatsapp";

const MAX_ITEMS_SHOWN = 15;
const MAX_RETRY_WAIT_SECONDS = 35;

/**
 * Address of the live site. It must not come from the request, whose Host header
 * a customer could forge to put a fake admin link in the team's group.
 */
function getAdminOrderUrl(orderId: string): string | null {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return host ? `https://${host}/admin?order=${encodeURIComponent(orderId)}` : null;
}

function buildOrderAlertText(order: Order): string {
  const hidden = order.items.length - MAX_ITEMS_SHOWN;
  const shown = { ...order, items: order.items.slice(0, MAX_ITEMS_SHOWN) };
  return [
    `🛍️ طلب جديد: ${order.order_number}`,
    ``,
    `الاسم: ${order.customer_name}`,
    `الموبايل: ${order.customer_phone}`,
    `المكان: ${formatOrderLocation(order)}`,
    `العنوان: ${order.address}`,
    ``,
    `الإجمالي: ${formatPrice(order.total, "ar")} (الشحن: ${formatShippingLabel(order, "ar")})`,
    `الدفع: ${formatPaymentLabel(order, "ar")}`,
    ...(order.instapay_reference ? [`مرجع إنستاباي: ${order.instapay_reference}`] : []),
    ...(order.instapay_receipt_url ? [`إيصال التحويل مرفوع في لوحة التحكم`] : []),
    ...(order.notes ? [`ملاحظات: ${order.notes}`] : []),
    ``,
    `المنتجات:`,
    formatOrderItemsLines(shown, "ar"),
    ...(hidden > 0 ? [`+ ${hidden} منتجات أخرى`] : []),
  ].join("\n");
}

/** Sends to the connected group, following it if Telegram gave the group a new id. */
async function sendToTeam(
  text: string,
  button?: { text: string; url: string }
): Promise<void> {
  const { telegram_chat_id: chatId } = await getAlertSettings();
  if (!chatId) throw new Error("No Telegram group is connected");
  try {
    await sendTelegramMessage(chatId, text, button);
  } catch (err) {
    if (!(err instanceof TelegramError)) throw err;
    if (err.migratedChatId) {
      const saved = await updateAlertSettings(
        { telegram_chat_id: err.migratedChatId },
        { telegram_chat_id: chatId }
      );
      // Unless another alert already saved the same move, the admin has just
      // disconnected or changed the group, so nothing more may go to this one
      if (
        !saved &&
        (await getAlertSettings()).telegram_chat_id !== err.migratedChatId
      ) {
        return;
      }
      await sendTelegramMessage(err.migratedChatId, text, button);
    } else if (
      err.temporary &&
      (err.retryAfterSeconds ?? 0) <= MAX_RETRY_WAIT_SECONDS
    ) {
      const wait = err.retryAfterSeconds ?? 1;
      await new Promise((resolve) => setTimeout(resolve, wait * 1000));
      await sendTelegramMessage(chatId, text, button);
    } else {
      throw err;
    }
  }
}

/** Sends and records the outcome, so the admin panel can show that alerts are failing. */
async function sendAndRecord(
  text: string,
  button?: { text: string; url: string }
): Promise<void> {
  const { last_error_at } = await getAlertSettings();
  try {
    await sendToTeam(text, button);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    await updateAlertSettings({
      last_error: message,
      last_error_at: new Date().toISOString(),
    });
    throw err;
  }
  // Keep an error that another alert recorded while this one was being sent
  if (last_error_at) {
    await updateAlertSettings({ last_error: "", last_error_at: "" }, { last_error_at });
  }
}

/**
 * Tells the team about a new order. Never throws: the order is already saved,
 * so a failed alert must not affect the customer.
 * To alert by email instead, swap the `sendAndRecord` call here.
 */
export async function notifyNewOrder(order: Order): Promise<void> {
  try {
    if (!isTelegramConfigured()) return;
    if (!(await getAlertSettings()).telegram_chat_id) return;
    const url = getAdminOrderUrl(order.id);
    await sendAndRecord(
      buildOrderAlertText(order),
      url ? { text: "افتح الطلب", url } : undefined
    );
  } catch (err) {
    console.error(
      `[order-alerts] Alert for ${order.order_number} failed:`,
      err instanceof Error ? err.message : "unknown error"
    );
  }
}

export async function sendTestAlert(): Promise<void> {
  await sendAndRecord("✅ تجربة: تنبيهات طلبات شاهي شغالة.");
}
