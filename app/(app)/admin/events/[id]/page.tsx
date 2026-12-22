import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { completeEventAction } from "@/app/(app)/admin/actions";
import { EventForm } from "@/components/admin/event-form";
import { ProgramEditor } from "@/components/admin/program-editor";
import { SectionTitle } from "@/components/brand/section-title";
import { ActionForm, SubmitButton } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Status } from "@/components/ui/status";
import { activeCoaches, COVER_OPTIONS, getAdminEvent } from "@/lib/admin/events";
import { requirePage } from "@/lib/auth/guards";
import { daysBetween, isoDay, today } from "@/lib/dates";
import { formatDateRange, fullName } from "@/lib/format";
import { PROGRAM_KIND_LABELS } from "@/lib/judo/program";

export const metadata: Metadata = { title: "Мероприятие" };

export default async function AdminEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePage(`/admin/events/${id}`, "ADMIN");
  const [event, coaches] = await Promise.all([getAdminEvent(id), activeCoaches()]);
  if (!event) notFound();
  const active = event.bookings.filter((b) => b.status === "CONFIRMED");
  const waiting = event.bookings.filter((b) => b.status === "WAITLIST");
  return (
    <div className="space-y-14">
      <div>
        <SectionTitle as="h1" lead={`${event.city}, ${formatDateRange(event.startDate, event.endDate)}`}>{event.title}</SectionTitle>
        <div className="flex flex-wrap items-center gap-3">
          {event.published ? <Status tone="ok">Опубликовано</Status> : <Status tone="info">Черновик, на сайте не видно</Status>}
          <Button asChild variant="outline" size="sm"><Link href={`/admin/events/confirm?op=${event.published ? "unpublish" : "publish"}&ids=${event.id}`}>{event.published ? "Снять с публикации" : "Опубликовать"}</Link></Button>
          {event.published && <Button asChild variant="ghost" size="sm"><Link href={`/events/${event.slug}`}>Открыть на сайте</Link></Button>}
          <Button asChild variant="ghost" size="sm"><Link href={`/coach/events/${event.id}`}>Посещаемость</Link></Button>
        </div>
      </div>
      <section><SectionTitle number="01">Данные</SectionTitle>
        <EventForm id={event.id} covers={COVER_OPTIONS} coaches={coaches.map((c) => ({ id: c.id, name: fullName(c) }))} values={{
          type: event.type, title: event.title, city: event.city, address: event.address, lat: event.lat, lng: event.lng, startDate: isoDay(event.startDate), endDate: isoDay(event.endDate), price: event.price, lodgingPrice: event.lodgingPrice, capacity: event.capacity, level: event.level,
          ageGroup: event.ageGroup?.code ?? "", gender: event.gender, description: event.description, included: event.included.join("\n"), coverImage: event.coverImage, coachIds: event.coaches.map((c) => c.coachId),
        }} />
      </section>
      <section className="max-w-3xl"><SectionTitle number="02">Программа</SectionTitle><ProgramEditor eventId={event.id} days={daysBetween(event.startDate, event.endDate) + 1} items={event.program} kinds={Object.entries(PROGRAM_KIND_LABELS).map(([value, label]) => ({ value, label }))} /></section>
      <section className="max-w-3xl"><SectionTitle number="03" lead={`Подтверждено ${event.bookings.length - waiting.length} из ${event.capacity}${waiting.length ? `, в листе ожидания ${waiting.length}` : ""}`}>Участники</SectionTitle>
        {event.endDate <= today() && active.length > 0 ? (
          <ActionForm action={completeEventAction.bind(null, event.id)} success="Итоги подведены, XP начислен" label="Итоги">
            <p>Отметьте победителей турнира. Кто был хотя бы на половине отмеченных дней, получит XP за завершённый сбор.</p>
            <ul>{active.map((b) => <li key={b.id} className="border-t border-line"><label className="flex min-h-12 items-center gap-3"><input type="checkbox" name="winnerIds" value={b.athlete.id} className="size-6 accent-blue" />{fullName(b.athlete)}</label></li>)}</ul>
            <SubmitButton>Подвести итоги</SubmitButton>
          </ActionForm>
        ) : event.bookings.length ? <ul>{event.bookings.map((b) => <li key={b.id} className="flex min-h-12 items-center justify-between gap-3 border-t border-line"><Link href={`/admin/users/${b.athlete.id}`} className="font-semibold hover:text-accent">{fullName(b.athlete)}</Link>{b.status === "WAITLIST" ? <Status tone="warn">Лист ожидания</Status> : b.status === "COMPLETED" ? <Status tone="info">Завершил</Status> : <Status tone="ok">Участвует</Status>}</li>)}</ul> : <p className="text-muted">Пока никого.</p>}
      </section>
      <section className="border-t border-line pt-6"><Button asChild variant="danger"><Link href={`/admin/events/confirm?op=delete&ids=${event.id}`}>Удалить мероприятие</Link></Button></section>
    </div>
  );
}
