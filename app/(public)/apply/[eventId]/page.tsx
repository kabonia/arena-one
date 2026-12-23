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

export const metadata: Metadata = { title: "Заявка", robots: { index: false } };

export default async function ApplyPage({ params }: { params: Promise<{ eventId: string }> }) {
  const event = await getEventForApply((await params).eventId);
  if (!event) notFound();
  if (new Date(event.startDate) <= today()) return <EmptyState title="Приём заявок закрыт" text="Мероприятие уже началось или прошло." action={<Button asChild><Link href="/events">Выбрать другое</Link></Button>} />;
  const prefills = await getPrefills(await getActor());
  return (
    <>
      {event.free === 0 && <Notice tone="warn" className="mx-auto mb-6 max-w-2xl" title="Мест нет">Заявка попадёт в лист ожидания.</Notice>}
      <ApplyForm event={{ id: event.id, title: event.title, startDate: event.startDate }} prefills={prefills} />
    </>
  );
}
