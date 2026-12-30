/** Trims and caps text without leaving half of an emoji, which breaks WhatsApp links. */
export function cleanText(value: unknown, maxLength: number): string {
  return String(value || "")
    .trim()
    .slice(0, maxLength)
    .replace(/\p{Surrogate}/gu, "");
}
