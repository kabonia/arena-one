import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ApplyForm } from "@/components/apply/apply-form";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/status";
import { getPrefills } from "@/lib/applications/prefill";
import { getActor } from "@/lib/auth/guards";
import { today } from "@/lib/dates";
import { getEventForApply } from "@/lib/events/queries";
import { formatDateRange, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Заявка", robots: { index: false } };

export default async function ApplyPage({ params }: { params: Promise<{ eventId: string }> }) {
  const event = await getEventForApply((await params).eventId);
  if (!event) notFound();
  const start = new Date(event.startDate);
  const prefills = await getPrefills(await getActor());
  return (
    <>
      <div className="on-dark bg-navy"><div className="shell py-8"><p className="caps text-muted">Заявка</p><h1 className="display mt-2 text-5xl md:text-6xl">{event.title}</h1><p className="mt-3">{event.city}, {formatDateRange(start, new Date(event.endDate))}, {formatMoney(event.price)}</p></div></div>
      <div className="shell py-8">
        {start <= today() ? <EmptyState title="Приём заявок закрыт" text="Мероприятие уже началось или прошло." action={<Button asChild><Link href="/events">Выбрать другое</Link></Button>} /> : <>
          {event.free === 0 && <Notice tone="warn" className="mx-auto mb-6 max-w-2xl" title="Мест нет">Заявка попадёт в лист ожидания.</Notice>}
          <ApplyForm event={{ id: event.id, title: event.title, startDate: event.startDate }} prefills={prefills} />
        </>}
      </div>
    </>
  );
}
