import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getEventForApply } from "@/lib/events/queries";
import { formatDateRange, formatMoney } from "@/lib/format";

/** Шапка отдельно от страницы: она видна сразу, а скелетон закрывает только форму. */
export default async function ApplyLayout({ children, params }: { children: ReactNode; params: Promise<{ eventId: string }> }) {
  const event = await getEventForApply((await params).eventId);
  if (!event) notFound();
  return (
    <>
      <div className="on-dark bg-navy"><div className="shell py-8"><p className="caps text-muted">Заявка</p><h1 className="display mt-2 text-5xl md:text-6xl">{event.title}</h1><p className="mt-3">{event.city}, {formatDateRange(new Date(event.startDate), new Date(event.endDate))}, {formatMoney(event.price)}</p></div></div>
      <div className="shell min-h-svh py-8">{children}</div>
    </>
  );
}
