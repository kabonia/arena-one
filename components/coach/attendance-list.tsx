"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { attendanceAction } from "@/app/(app)/coach/actions";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

type Row = { bookingId: string; athleteId: string; name: string; note: string; present: boolean | null };

/** Одно касание: сразу видно результат, при сбое отметка откатывается. */
export function AttendanceList({ rows, date }: { rows: Row[]; date: string }) {
  const [, start] = useTransition();
  const toast = useToast();
  const [shown, patch] = useOptimistic(rows, (state, next: { bookingId: string; present: boolean }) => state.map((r) => (r.bookingId === next.bookingId ? { ...r, present: next.present } : r)));
  const mark = (bookingId: string, present: boolean) => start(async () => {
    patch({ bookingId, present });
    const result = await attendanceAction({ bookingId, date, present: String(present) }).catch(() => null);
    if (!result?.ok) toast({ tone: "error", text: result?.error.message ?? "Отметка не сохранилась: нет связи", retry: () => mark(bookingId, present) });
  });
  const done = shown.filter((r) => r.present !== null).length;
  return (
    <>
      <p className="mb-3 text-muted" aria-live="polite">Отмечено {done} из {shown.length}</p>
      <ul>{shown.map((r) => (
        <li key={r.bookingId} className="flex items-center justify-between gap-3 border-t border-line py-2.5">
          <Link href={`/coach/athlete/${r.athleteId}`} className="min-w-0 hover:text-accent"><span className="block truncate font-bold">{r.name}</span><span className="text-[0.9375rem] text-muted">{r.note}</span></Link>
          <div className="flex shrink-0 gap-2" role="group" aria-label={`Посещение: ${r.name}`}>
            {([[true, "Был", Check], [false, "Не был", X]] as const).map(([value, label, Icon]) => (
              <button key={label} type="button" aria-pressed={r.present === value} onClick={() => mark(r.bookingId, value)} className={cn("flex min-h-12 items-center gap-1 border-2 px-3 font-semibold", r.present === value ? (value ? "border-blue bg-blue text-white" : "border-fg bg-fg text-bg") : "border-line")}><Icon className="size-5" aria-hidden />{label}</button>
            ))}
          </div>
        </li>
      ))}</ul>
    </>
  );
}
