import { Check, Minus, X } from "lucide-react";
import { Strip } from "@/components/ui/strip";
import { addDays, today } from "@/lib/dates";
import { formatDayMonth, formatWeekday } from "@/lib/format";

/** Дни сбора: значок и подпись, а не только цвет. */
export function AttendanceStrip({ start, length, marks }: { start: Date; length: number; marks: { date: Date; present: boolean }[] }) {
  const now = today().getTime();
  return (
    <Strip as="ol" className="gap-1.5 pt-0" aria-label="Посещаемость по дням" tabIndex={0}>
      {Array.from({ length }, (_, i) => {
        const date = addDays(start, i);
        const mark = marks.find((m) => m.date.getTime() === date.getTime());
        const label = mark ? (mark.present ? "был на тренировке" : "пропуск") : "нет отметки";
        return (
          <li key={i} aria-current={date.getTime() === now ? "date" : undefined} className="flex w-14 shrink-0 flex-col items-center gap-1 border-t-2 border-line pt-2 aria-[current]:border-blue text-center">
            <span className={mark?.present ? "grid size-9 place-items-center bg-blue text-white" : "grid size-9 place-items-center border border-line text-muted"} aria-hidden>{mark ? (mark.present ? <Check className="size-5" /> : <X className="size-5" />) : <Minus className="size-4" />}</span>
            <span className="text-[0.8125rem] text-muted">{formatDayMonth(date)}</span><span className="sr-only">{formatWeekday(date)}: {label}</span>
          </li>
        );
      })}
    </Strip>
  );
}
