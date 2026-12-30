import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { sendTestAlert } from "@/lib/order-alerts";
import { getAlertSettings, updateAlertSettings } from "@/lib/store-data";
import {
  findTelegramGroups,
  getBotUsername,
  isTelegramConfigured,
  sendTelegramMessage,
} from "@/lib/telegram";

async function getStatus() {
  const saved = await getAlertSettings();
  const configured = isTelegramConfigured();
  let bot_username = "";
  let bot_error = "";
  if (configured) {
    try {
      bot_username = await getBotUsername();
    } catch (err) {
      bot_error = err instanceof Error ? err.message : "Could not reach Telegram";
    }
  }
  return {
    configured,
    bot_username,
    bot_error,
    connected: Boolean(saved.telegram_chat_id),
    group_title: saved.telegram_chat_title,
    last_error: saved.last_error,
    last_error_at: saved.last_error_at,
  };
}

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json({ status: await getStatus() });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load alerts" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  try {
    switch (body?.action) {
      case "find":
        return NextResponse.json({ groups: await findTelegramGroups() });
      case "connect": {
        const group = (await findTelegramGroups()).find((g) => g.id === body.group_id);
        if (!group) {
          return NextResponse.json({ error: "Group not found" }, { status: 404 });
        }
        // Save only once a message really arrives in the group
        await sendTelegramMessage(
          group.id,
          "✅ تم الربط. أي طلب جديد من متجر شاهي هيوصل هنا."
        );
        await updateAlertSettings({
          telegram_chat_id: group.id,
          telegram_chat_title: group.title,
          last_error: "",
          last_error_at: "",
        });
        break;
      }
      case "test":
        await sendTestAlert();
        break;
      case "disconnect":
        await updateAlertSettings({
          telegram_chat_id: "",
          telegram_chat_title: "",
          last_error: "",
          last_error_at: "",
        });
        break;
      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
    return NextResponse.json({ status: await getStatus() });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Alert action failed" },
      { status: 502 }
    );
  }
}
