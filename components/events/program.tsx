import type { ProgramKind } from "@prisma/client";
import { addDays } from "@/lib/dates";
import { formatDayMonth, formatWeekday } from "@/lib/format";
import { PROGRAM_KIND_LABELS } from "@/lib/judo/program";

type Item = { id: string; dayNumber: number; timeStart: string; timeEnd: string; title: string; description: string | null; kind: ProgramKind };

/** Программа по дням: открыт нужный день, остальные свёрнуты. */
export function Program({ items, startDate, openDay = 1 }: { items: Item[]; startDate: Date; openDay?: number }) {
  const days = [...new Set(items.map((i) => i.dayNumber))];
  return (
    <div className="border-t border-line">
      {days.map((day) => {
        const date = addDays(startDate, day - 1);
        return (
          <details key={day} open={day === openDay} className="group border-b border-line">
            <summary className="flex min-h-14 list-none items-center gap-4 [&::-webkit-details-marker]:hidden">
              <span className="display w-20 text-2xl text-accent">День {day}</span>
              <span className="text-muted">{formatWeekday(date)}, {formatDayMonth(date)}</span>
              <span className="ml-auto text-2xl leading-none text-accent transition-transform group-open:rotate-45" aria-hidden>+</span>
            </summary>
            <ol className="pb-4">
              {items.filter((i) => i.dayNumber === day).map((i) => (
                <li key={i.id} className="grid grid-cols-[5rem_1fr] gap-4 py-2">
                  <span className="font-semibold tabular-nums">{i.timeStart}<span className="block text-[0.9375rem] font-normal text-muted">{i.timeEnd}</span></span>
                  <span><span className="font-semibold">{i.title}</span>{(i.description || i.title !== PROGRAM_KIND_LABELS[i.kind]) && <span className="block text-[0.9375rem] text-muted">{i.description ?? PROGRAM_KIND_LABELS[i.kind]}</span>}</span>
                </li>
              ))}
            </ol>
          </details>
        );
      })}
    </div>
  );
}
