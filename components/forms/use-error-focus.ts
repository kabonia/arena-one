import { useEffect, type RefObject } from "react";
import type { AppError } from "@/lib/result";

/** Когда ошибка уже нарисована, ведёт к первому полю с ней. Если поля ни при чём, то к сводке. */
export function useErrorFocus(form: RefObject<HTMLFormElement | null>, error: AppError | null) {
  useEffect(() => {
    if (!error) return;
    const target = form.current?.querySelector<HTMLElement>("[aria-invalid='true']") ?? form.current?.querySelector<HTMLElement>("[data-error-summary]");
    target?.focus();
  }, [form, error]);
}
