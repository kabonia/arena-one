import type { z } from "zod";
import { fail, ok, type Result } from "@/lib/result";

/** Запасной текст, если у поля в схеме нет своего: человек не должен увидеть «Invalid input». */
export const plainError: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case "invalid_type": return issue.expected === "number" ? "Нужно число" : issue.input === undefined ? "Поле не заполнено" : "Значение не подходит";
    case "invalid_value": return "Нужен вариант из списка";
    case "too_small": return issue.origin === "string" ? `Не короче ${issue.minimum} симв.` : `Не меньше ${issue.minimum}`;
    case "too_big": return issue.origin === "string" ? `Не длиннее ${issue.maximum} симв.` : `Не больше ${issue.maximum}`;
    default: return "Значение не подходит";
  }
};

/** Разбор любого входа: первая ошибка каждого поля попадает в fields. */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): Result<z.output<S>> {
  const parsed = schema.safeParse(input, { error: plainError });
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
