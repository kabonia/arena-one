import type { z } from "zod";
import { fail, ok, type Result } from "@/lib/result";

/** Разбор любого входа: первая ошибка каждого поля попадает в fields. */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): Result<z.output<S>> {
  const parsed = schema.safeParse(input);
  if (parsed.success) return ok(parsed.data);
  const fields: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path.join(".") || "form";
    fields[key] ??= issue.message;
  }
  return fail("VALIDATION", "Проверьте поля формы", fields);
}

/** FormData в объект: пустые строки становятся undefined, повторы массивом. */
export function formToObject(form: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of new Set(form.keys())) {
    if (key.startsWith("$ACTION")) continue;
    const values = form.getAll(key).map((v) => (v === "" ? undefined : v));
    out[key] = values.length > 1 ? values.filter((v) => v !== undefined) : values[0];
  }
  return out;
}
