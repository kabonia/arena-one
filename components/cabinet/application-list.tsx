import type { ApplicationStatus } from "@prisma/client";
import { Status } from "@/components/ui/status";
import { APPLICATION_STATUS } from "@/lib/applications/schema";
import { formatDateRange } from "@/lib/format";

/** Семье не нужно знать, решил агент или человек: показываем итог. */
const PUBLIC: Partial<Record<ApplicationStatus, string>> = { AUTO_CONFIRMED: "Подтверждена", NEEDS_REVIEW: "На проверке", PROCESSING: "На проверке" };
type Item = { id: string; status: ApplicationStatus; statusReasons: string[]; event: { title: string; startDate: Date; endDate: Date } };

export function ApplicationList({ items }: { items: Item[] }) {
  return (
    <ul>{items.map((a) => (
      <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3">
        <span><span className="font-semibold">{a.event.title}</span><span className="block text-muted">{formatDateRange(a.event.startDate, a.event.endDate)}</span>{a.status === "REJECTED" && <span className="block">{a.statusReasons.join(". ")}</span>}</span>
        <Status tone={APPLICATION_STATUS[a.status]!.tone}>{PUBLIC[a.status] ?? APPLICATION_STATUS[a.status]!.label}</Status>
      </li>
    ))}</ul>
  );
}
