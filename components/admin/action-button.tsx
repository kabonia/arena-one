"use client";

import { useState, type ReactNode } from "react";
import { ActionForm, SubmitButton } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import type { Result } from "@/lib/result";

type Props = { action: () => Promise<Result<unknown>>; children: ReactNode; success?: string; confirm?: string; danger?: boolean; small?: boolean; label?: string };

/** Кнопка действия. С confirm сначала спрашивает прямо на месте, без модального окна. */
export function ActionButton({ action, children, success, confirm, danger, small, label }: Props) {
  const [asking, setAsking] = useState(false);
  const look = { variant: danger ? "danger" : "outline", size: small ? "sm" : "md" } as const;
  if (confirm && !asking) return <Button {...look} aria-label={label} onClick={() => setAsking(true)}>{children}</Button>;
  return (
    <ActionForm action={() => action()} success={success} onSuccess={() => setAsking(false)} className="space-y-3">
      {confirm && <p className="font-semibold" role="alert">{confirm}</p>}
      <div className="flex flex-wrap gap-2"><SubmitButton {...look} aria-label={confirm ? undefined : label}>{confirm ? "Да, продолжить" : children}</SubmitButton>{confirm && <Button variant="ghost" size={look.size} onClick={() => setAsking(false)}>Отмена</Button>}</div>
    </ActionForm>
  );
}
