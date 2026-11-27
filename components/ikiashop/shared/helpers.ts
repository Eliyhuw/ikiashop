const PLACEHOLDER_TEXT = /lorem|ipsum|pellentesque|donec|phasellus|praesent|vivamus|etiam|cras dapibus|morbi/i;
export function cleanText(value: unknown, max = 160, fallback = "") {
  const text = String(value ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();
  if (!text || PLACEHOLDER_TEXT.test(text)) return fallback;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
export function prettyName(value: unknown, fallback = "Boutique") {
  const raw = String(value ?? "").replace(/\s+/g, " ").trim();
  if (!raw) return fallback;
  const letters = raw.replace(/[^A-Za-zÀ-ÿ]/g, "");
  if (!letters || letters !== letters.toUpperCase()) return raw;
  return raw.toLowerCase().replace(/(^|[\s.\-'’])([a-zà-ÿ])/g, (_m, sep: string, ch: string) => sep + ch.toUpperCase());
}
export const money = (value: number) => `${value.toLocaleString("fr-FR")} DHS`;
export const customerOrders: { id: string; date: string; total: number; status: string }[] = [];
