/**
 * Minimal Telegram Bot API client. The bot token is read from the server
 * environment only: never return it, log it, or put a request URL in an error,
 * because the URL contains it.
 */

const TIMEOUT_MS = 8000;
const MAX_TEXT_LENGTH = 4000; // Telegram rejects messages over 4096 characters

export interface TelegramGroup {
  id: string;
  title: string;
}

interface TelegramResponse<T> {
  ok: boolean;
  result?: T;
  error_code?: number;
  description?: string;
  parameters?: { migrate_to_chat_id?: number; retry_after?: number };
}

interface TelegramChat {
  id: number;
  type: string;
  title?: string;
}

interface TelegramUpdate {
  message?: { chat: TelegramChat; migrate_to_chat_id?: number };
  my_chat_member?: { chat: TelegramChat; new_chat_member: { status: string } };
}

export class TelegramError extends Error {
  constructor(
    message: string,
    readonly code: number,
    readonly retryAfterSeconds?: number,
    readonly migratedChatId?: string
  ) {
    super(message);
  }

  /** Worth another try: no answer, rate limited, or a fault on Telegram's side. */
  get temporary(): boolean {
    return this.code === 0 || this.code === 429 || this.code >= 500;
  }
}

export function isTelegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
}

async function callTelegram<T>(method: string, params: object = {}): Promise<T> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) throw new TelegramError("TELEGRAM_BOT_TOKEN is not set", 401);

  let data: TelegramResponse<T>;
  let status = 0;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    status = res.status;
    data = await res.json();
  } catch {
    throw new TelegramError("Could not reach Telegram", status >= 400 ? status : 0);
  }
  if (!data.ok || data.result === undefined) {
    const migrated = data.parameters?.migrate_to_chat_id;
    throw new TelegramError(
      data.description || "Telegram rejected the request",
      data.error_code ?? status,
      data.parameters?.retry_after,
      migrated === undefined ? undefined : String(migrated)
    );
  }
  return data.result;
}

export async function getBotUsername(): Promise<string> {
  return (await callTelegram<{ username: string }>("getMe")).username;
}

/** Sent as plain text, so nothing a customer types can act as formatting. */
export async function sendTelegramMessage(
  chatId: string,
  text: string,
  button?: { text: string; url: string }
): Promise<void> {
  await callTelegram("sendMessage", {
    chat_id: chatId,
    text: text.slice(0, MAX_TEXT_LENGTH).replace(/\p{Surrogate}/gu, ""),
    link_preview_options: { is_disabled: true },
    ...(button ? { reply_markup: { inline_keyboard: [[button]] } } : {}),
  });
}

/**
 * Groups the bot was added to, or was messaged in, during the last 24 hours
 * (Telegram keeps updates no longer than that).
 */
export async function findTelegramGroups(): Promise<TelegramGroup[]> {
  const updates = await callTelegram<TelegramUpdate[]>("getUpdates", {
    offset: -100,
    allowed_updates: ["message", "my_chat_member"],
  });
  const groups = new Map<string, TelegramGroup>();
  for (const { message, my_chat_member } of updates) {
    const chat = message?.chat ?? my_chat_member?.chat;
    if (!chat || (chat.type !== "group" && chat.type !== "supergroup")) continue;
    const id = String(chat.id);
    const gone =
      message?.migrate_to_chat_id !== undefined ||
      ["left", "kicked"].includes(my_chat_member?.new_chat_member.status ?? "");
    if (gone) groups.delete(id);
    else groups.set(id, { id, title: chat.title || id });
  }
  return [...groups.values()];
}
