"use client";

import { useRef, useState, useTransition } from "react";
import { recordMetricsAction } from "@/app/(app)/coach/actions";
import { callAction } from "@/components/forms/call-action";
import { useErrorFocus } from "@/components/forms/use-error-focus";
import { Button } from "@/components/ui/button";
import { ErrorSummary, FieldError } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { METRIC_TYPES, METRICS } from "@/lib/judo/metrics";
import type { AppError } from "@/lib/result";

const FIRST = ["WEIGHT", "RESTING_PULSE", "UCHIKOMI", "RANDORI_ROUNDS", "GRIP", "NEWAZA_HOLD"] as const;
const REST = METRIC_TYPES.filter((t) => !(FIRST as readonly string[]).includes(t));

/** Крупные числовые поля, одно сохранение на всё, что заполнено. */
export function MetricsForm({ athleteId }: { athleteId: string }) {
  const [error, setError] = useState<AppError | null>(null);
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const toast = useToast();
  useErrorFocus(form, error);

  const save = () => start(async () => {
    const result = await callAction(() => recordMetricsAction(athleteId, new FormData(form.current!)));
    if (result === null || result === "moved") return toast({ tone: "error", text: "Не сохранилось: нет связи. Числа на месте.", retry: save });
    if (!result.ok) return setError(result.error);
    setError(null);
    form.current!.reset();
    const { records, unlocked } = result.data;
    toast({ tone: "ok", text: ["Метрики сохранены", records.length && `рекорд: ${records.map((r) => METRICS[r].label.toLowerCase()).join(", ")}`, unlocked.length && `открыто: ${unlocked.join(", ")}`].filter(Boolean).join(". ") });
  });

  const field = (type: (typeof METRIC_TYPES)[number]) => {
    const spec = METRICS[type];
    const problem = error?.fields?.[type];
    return (
      <div key={type} className="min-w-0">
        <label htmlFor={type} className="block font-semibold leading-snug">{spec.label}, {spec.unit}</label>
        <input id={type} name={type} type="number" step={spec.step} min={spec.min} max={spec.max} inputMode="decimal" aria-invalid={!!problem || undefined} aria-describedby={problem ? `${type}-error` : `${type}-hint`}
          className="mt-1.5 h-16 w-full border border-field bg-card px-3 text-3xl font-extrabold tabular-nums aria-invalid:border-2 aria-invalid:border-error" />
        <p id={`${type}-hint`} className="mt-1 text-[0.8125rem] leading-snug text-muted">{spec.hint}</p>
        <FieldError id={type} error={problem} />
      </div>
    );
  };
  return (
    <form ref={form} noValidate aria-label="Ввод метрик" className="space-y-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
      {error && <ErrorSummary message={error.fields?.form ?? error.message} />}
      <div className="grid grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-3">{FIRST.map(field)}</div>
      <details open={REST.some((type) => error?.fields?.[type]) || undefined}><summary className="flex min-h-11 items-center font-semibold text-accent">Схватки и готовность</summary><div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-4">{REST.map(field)}</div></details>
      <Button type="submit" size="full" loading={pending}>Сохранить метрики</Button>
    </form>
  );
}
