import type { ReactNode } from "react";
import { Mark } from "@/components/brand/mark";

/** Пустое состояние с одним действием. */
export function EmptyState({ title, text, action }: { title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 bg-surface px-6 py-10">
      <Mark className="h-10 opacity-40" />
      <div><h3 className="display text-3xl">{title}</h3>{text && <p className="mt-2 max-w-[50ch] text-muted">{text}</p>}</div>
      {action}
    </div>
  );
}
