import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { bulkEventsAction } from "@/app/(app)/admin/actions";
import { BulkConfirm } from "@/components/admin/bulk-confirm";
import { bulkSchema, EVENT_DONE, EVENT_OPS, previewEvents } from "@/lib/admin/events";
import { requirePage } from "@/lib/auth/guards";
import { formatDateRange } from "@/lib/format";
import type { SearchParams } from "@/lib/paging";

export const metadata: Metadata = { title: "Подтверждение" };

export default async function ConfirmEventsPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePage("/admin", "ADMIN");
  const raw = await searchParams;
  const input = bulkSchema.safeParse(raw);
  if (!input.success && raw.op !== undefined && raw.ids !== undefined) redirect("/admin");
  const { op, ids } = input.data ?? { op: "publish" as const, ids: [] };
  const events = await previewEvents(ids);
  return <BulkConfirm title={EVENT_OPS[op]} done={EVENT_DONE[op]} op={op} back="/admin" action={bulkEventsAction} danger={op === "delete"} warning={op === "publish" ? undefined : "Страница сразу исчезнет из календаря. Заявки и история останутся."}
    items={events.map((e) => ({ id: e.id, text: e.title, note: `${e.city}, ${formatDateRange(e.startDate, e.endDate)}, участников: ${e._count.bookings}` }))} />;
}
