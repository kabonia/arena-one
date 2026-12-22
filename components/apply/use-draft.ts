"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { ApplicationInput, ApplicationPayload } from "@/lib/applications/schema";

const TTL_MS = 7 * 86_400_000;
type Draft = { at: number; step: number; values: Partial<ApplicationInput> };

/** Черновик в localStorage на 7 дней. Согласия не храним: их дают заново. */
export function useDraft(eventId: string, form: UseFormReturn<ApplicationInput, unknown, ApplicationPayload>, step: number, setStep: (n: number) => void) {
  const key = `arena-one:apply:${eventId}`;
  /** Шаг, на котором нашли черновик: там и предлагаем начать заново. */
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const ready = useRef(false);
  const currentStep = useRef(step);

  const save = useCallback(() => {
    if (!ready.current) return;
    const { consentData, consentParent, ...values } = form.getValues();
    void consentData; void consentParent;
    try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), step: currentStep.current, values } satisfies Draft)); } catch { /* хранилище недоступно: форма работает и без черновика */ }
  }, [form, key]);

  useEffect(() => {
    try {
      const draft = JSON.parse(localStorage.getItem(key) ?? "null") as Draft | null;
      if (draft && Date.now() - draft.at < TTL_MS) {
        form.reset(draft.values as ApplicationInput);
        const at = Math.min(3, Math.max(0, draft.step));
        setStep(at);
        setRestoredAt(at);
      } else localStorage.removeItem(key);
    } catch { localStorage.removeItem(key); }
    ready.current = true;
    const sub = form.watch(save);
    return () => sub.unsubscribe();
  }, [form, key, save, setStep]);

  useEffect(() => { currentStep.current = step; if (step > 0) save(); }, [step, save]);

  const clear = useCallback(() => {
    ready.current = false;
    localStorage.removeItem(key);
    setRestoredAt(null);
    setStep(0);
    setTimeout(() => { ready.current = true; }, 0);
  }, [key, setStep]);
  return { restoredAt, clear };
}
