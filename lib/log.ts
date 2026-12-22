import { maskEmail } from "@/lib/format";

const SECRET_KEYS = /pass|token|secret|phone|email|name|birth|address|contact|comment|payload/i;

export function maskText(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, (m) => maskEmail(m))
    .replace(/(?:\+7|\b8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}\b/g, "[телефон]");
}

/** Персональные данные в логах маскируются. applicationId и прочие id остаются. */
export function mask(value: unknown, key = ""): unknown {
  if (value === null || value === undefined) return value;
  if (SECRET_KEYS.test(key)) return "[скрыто]";
  if (typeof value === "string") return maskText(value);
  if (Array.isArray(value)) return value.map((v) => mask(v));
  if (value instanceof Error) return { name: value.name, message: maskText(value.message) };
  if (typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mask(v, k)]));
  return value;
}

const write = (level: "info" | "warn" | "error") => (event: string, data: Record<string, unknown> = {}) =>
  console[level](JSON.stringify({ level, event, at: new Date().toISOString(), ...(mask(data) as object) }));

export const log = { info: write("info"), warn: write("warn"), error: write("error") };
